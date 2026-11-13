import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { ok } from "../services/api.mjs";
import { assertDeadlineResponse } from "./deadline-assertions.mjs";
import {
  hash,
  safeFailure,
  terminalMutation,
} from "../../scripts/hosted-diagnostic-control.mjs";

const relations = [
  "public.appointments",
  "public.appointment_revisions",
  "public.appointment_resources",
  "public.appointment_addons",
  "public.deposit_obligations",
  "public.deposit_attempts",
  "public.appointment_history",
  "maw3ady_private.booking_command_receipts",
  "maw3ady_private.booking_audit",
  "maw3ady_private.booking_notification_intents",
];

export async function runReadDiagnostic(g, options, control, query) {
  const gate = await options.connect();
  let waiting, result;
  const startEvent = g.f.events.length;
  try {
    await gate.query("begin");
    await gate.query("lock table public.services in access exclusive mode");
    const pid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
    const began = Date.now();
    waiting = g.call(null, "bookable_availability", query, g.context.date);
    // Attach rejection handling immediately while independently observing the
    // original four-second barrier. Never infer completion from idle snapshots.
    const response = waiting.then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
    const until = Date.now() + 4000;
    let blocked = false;
    do {
      blocked = (
        await g.f.db.query(
          "select count(*)>=1 value from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
          [pid],
        )
      ).rows[0].value;
      if (!blocked) await new Promise((resolve) => setTimeout(resolve, 250));
    } while (!blocked && Date.now() < until);
    assert(
      blocked,
      "Genuine REST request did not reach the observed SQL lock barrier",
    );
    const outcome = await response;
    if (outcome.error) throw outcome.error;
    const elapsedMs = Date.now() - began;
    assertDeadlineResponse(outcome.value, elapsedMs, "read");
    result = {
      phase: "read_diagnostic",
      responseAssertion: "passed",
      elapsedMs,
      blockedObserved: true,
    };
  } catch (error) {
    result = {
      phase: "read_diagnostic",
      responseAssertion: "failed",
      failure: safeFailure(error),
    };
  } finally {
    await gate.query("rollback");
    await gate.end();
    if (waiting) await waiting.catch(() => {});
  }
  await control.record({
    ...result,
    request:
      g.f.events
        .slice(startEvent)
        .findLast((e) => e.path === "/rest/v1/rpc/bookable_availability") ??
      null,
    readLockReleased: true,
    backendDrain: "not_established",
  });
  return result;
}

export async function run(options, control) {
  const g = await setupGenuine(options);
  return runPreparedDiagnostic(g, options, control);
}

// Exercise the actual lane offline with inert database/HTTP doubles, without
// replacing its ordering, trigger SQL, assertion or cleanup implementation.
export async function runPreparedDiagnostic(g, options, control) {
  const { f, customer, context: c } = g;
  try {
    const query = {
      shop_id: c.shop.id,
      service_id: c.service,
      addon_ids: c.addonIds,
      staff_id: null,
      local_date: c.date,
    };
    const configs = (
      await f.db.query(
        "select proname,array(select x from unnest(proconfig) x where x ~ '^(statement_timeout|lock_timeout)=') limits from pg_proc where oid in('public.bookable_availability(jsonb)'::regprocedure,'public.booking_command(jsonb)'::regprocedure) order by proname",
      )
    ).rows;
    const roles = (
      await f.db.query(
        "select rolname,array(select x from unnest(rolconfig) x where x ~ '^(statement_timeout|lock_timeout)=') limits from pg_roles where rolname in('anon','authenticated','authenticator') order by rolname",
      )
    ).rows;
    await control.record({
      phase: "configured_deadlines",
      functions: configs,
      roles,
      effectivePostgrestRequestDeadline: "not_established_by_catalog_read",
    });
    await runReadDiagnostic(g, options, control, query);
    // One ordinary positive read, not a retry of the failed request or a drain
    // certificate. Failure stops the plan before the selected mutation.
    await g.refreshActor(customer);
    const fresh = ok(
      await g.call(customer, "bookable_availability", query, c.date, {
        refreshSession: false,
      }),
      "fresh timeout offering",
    );
    const input = {
      operation: "create",
      request_id: randomUUID(),
      shop_id: c.shop.id,
      service_id: c.service,
      addon_ids: c.addonIds,
      staff_id: null,
      starts_at: fresh.slots[0].starts_at,
      quote_fingerprint: fresh.quote.fingerprint,
      customer_notes: "Fictional browser/API appointment",
    };
    const before = {};
    for (const relation of relations) {
      const rows = (
        await f.db.query(
          `select to_jsonb(t) value from ${relation} t where shop_id=$1 order by to_jsonb(t)::text`,
          [c.shop.id],
        )
      ).rows;
      before[relation] = {
        rows: rows.length,
        sha256: hash(JSON.stringify(rows)),
      };
    }
    await control.record({
      phase: "mutation_pre_state",
      relations: before,
      terminalComparison: "pending",
    });
    const observer = await options.connect();
    await observer.query("set statement_timeout='1s'"); // observer only, not RPC/role limits
    const startEvent = f.events.length;
    try {
      return await terminalMutation(control, {
        install: async () => {
          assert(/^[0-9a-f-]{36}$/i.test(input.request_id));
          assert(/^[0-9a-f-]{36}$/i.test(customer.id));
          await f.db.query("begin");
          try {
            await f.db.query(
              "create function maw3ady_private.booking_acceptance_delay() returns trigger language plpgsql set search_path='' as $fn$ begin perform pg_catalog.pg_sleep(12);return new;end $fn$",
            );
            await f.db.query(
              `create trigger booking_acceptance_delay after insert on maw3ady_private.booking_command_receipts for each row when (new.request_id='${input.request_id}'::uuid and new.actor_user_id='${customer.id}'::uuid) execute function maw3ady_private.booking_acceptance_delay()`,
            );
            await f.db.query("commit");
          } catch (error) {
            await f.db.query("rollback");
            throw error;
          }
          await control.record({
            phase: "fault_committed",
            kind: "request_scoped_after_receipt_insert_sleep12s",
            removal: "project_disposal_only",
          });
        },
        dispatch: () =>
          g.call(customer, "booking_command", input, c.date, {
            refreshSession: false,
          }),
        verify: (response, elapsed) =>
          assertDeadlineResponse(response, elapsed, "mutation"),
        observe: async () =>
          (
            await observer.query({
              text: "select pid,state,wait_event_type,wait_event,extract(epoch from clock_timestamp()-query_start)::float8 query_age_seconds from pg_stat_activity where pid<>pg_backend_pid() and application_name like 'PostgREST%' and query ilike '%booking_command%' order by pid limit 20",
              query_timeout: 1500,
            })
          ).rows,
      });
    } finally {
      await control.record({
        phase: "mutation_request",
        request:
          f.events
            .slice(startEvent)
            .findLast((e) => e.path === "/rest/v1/rpc/booking_command") ?? null,
      });
      await observer.end();
      // No DROP, state-after assertion, retry, cancel or other acceptance here.
    }
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
