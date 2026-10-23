import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { adminFixture } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, ok, denied } from "../services/api.mjs";
import { claims, hoursModules } from "./api.mjs";
import { hoursTables } from "./acceptance.mjs";

// Explicitly authorized disposable setup, separate from ordinary RPC assertions.
// Accounts/sessions/claims come from the provider. Only the exact owned fixture's
// confirmation timestamp or session deadline is changed and restored; no Auth
// insert/delete, provider trigger, production hook or manufactured JWT is used.
export async function runOwnerHoursAuthBoundaryTests(options) {
  const f = await adminFixture(options),
    checks = [],
    barriers = [];
  const { p, cal } = await hoursModules();
  const waitUntil = async (predicate, label) => {
    const end = Date.now() + 4300;
    while (Date.now() < end) {
      if (await predicate()) return;
      await new Promise((resolve) => setTimeout(resolve, 15));
    }
    throw Error("Hours Auth boundary: " + label);
  };
  const waiting = async (pid) =>
    (
      await f.db.query(
        "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
        [pid],
      )
    ).rows[0].n > 0;
  const snapshot = async (shop) => {
    const result = {};
    for (const table of hoursTables)
      result[table] = (
        await f.db.query(
          `select to_jsonb(t) data from ${table} t where shop_id=$1 order by to_jsonb(t)::text`,
          [shop.id],
        )
      ).rows;
    result.audit = (
      await f.db.query(
        "select to_jsonb(t) data from public.audit_log t where entity_id=$1 order by to_jsonb(t)::text",
        [shop.id],
      )
    ).rows;
    return result;
  };
  try {
    const reviewer = await reviewActor(f);
    const today = (
      await f.db.query(
        "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') date",
      )
    ).rows[0].date;
    for (const kind of ["session_not_after", "unconfirmation"]) {
      for (const point of ["before_authorization", "after_authorization"]) {
        const actor = await f.account();
        const shop = await approvedServiceShop(f, reviewer, actor);
        const token = actor.session.access_token,
          claim = claims(actor.session);
        assert.equal(claim.sub, actor.id);
        assert(claim.amr.some((entry) => entry.method === "password"));
        assert(/@example\.test$/.test(actor.email));
        const fixture = (
          await f.db.query(
            "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
            [actor.id, claim.session_id],
          )
        ).rows;
        assert.equal(fixture.length, 1);
        assert.equal(fixture[0].email, actor.email);
        assert(fixture[0].confirmed);
        const original = fixture[0];
        const restoreFixture = async () => {
          const restored =
            kind === "unconfirmation"
              ? await f.db.query(
                  "update auth.users set email_confirmed_at=$2::timestamptz where id=$1 and email=$3",
                  [actor.id, original.confirmed, actor.email],
                )
              : await f.db.query(
                  "update auth.sessions set not_after=$3::timestamptz where id=$1 and user_id=$2",
                  [claim.session_id, actor.id, original.not_after],
                );
          assert.equal(restored.rowCount, 1);
          const actual = (
            await f.db.query(
              "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
              [actor.id, claim.session_id],
            )
          ).rows;
          assert.deepEqual(
            actual,
            [original],
            "Exact original Auth timestamps restored",
          );
        };
        const days = p.emptyWeek();
        days[1] = { weekday: 1, state: "closed", intervals: [] };
        const nextDays = structuredClone(days);
        nextDays[2] = { weekday: 2, state: "closed", intervals: [] };
        const firstKey = randomUUID(),
          key = randomUUID();
        const save = (request, version, value) =>
          f.rpc(actor.session, "replace_owner_shop_hours", {
            request_id: request,
            shop_id: shop.id,
            expected_version: version,
            days: value,
          });
        const initialReceipt = ok(
          await save(firstKey, 0, days),
          "initial week",
        );
        const fields = {
          kind: "all_day",
          start_date: cal.calendarAdd(today, 2),
          end_date: cal.calendarAdd(today, 2),
          reason: null,
        };
        const closure = ok(
          await f.rpc(actor.session, "create_owner_shop_closure", {
            request_id: randomUUID(),
            shop_id: shop.id,
            fields,
          }),
          "initial closure",
        );
        const before = await snapshot(shop);
        const observe = async () =>
          (
            await f.db.query(
              `with observation as materialized(select clock_timestamp() t)
           select observation.t::text observed_at,s.not_after::text not_after,
             s.not_after is null or observation.t<s.not_after before_end,
             u.email_confirmed_at is not null confirmed,
             extract(epoch from observation.t)<$3::numeric jwt_live
           from auth.sessions s join auth.users u on u.id=s.user_id cross join observation
           where s.id=$1 and u.id=$2`,
              [claim.session_id, actor.id, claim.exp],
            )
          ).rows[0];
        const gate = await options.connect();
        let pending,
          postFunction = false,
          postTrigger = false,
          settled = false;
        try {
          if (kind === "session_not_after") {
            const changed = await f.db.query(
              "update auth.sessions set not_after=clock_timestamp()+interval '3 seconds' where id=$1 and user_id=$2 returning not_after::text",
              [claim.session_id, actor.id],
            );
            assert.equal(changed.rowCount, 1);
          }
          const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
            .pid;
          if (point === "before_authorization") {
            await gate.query("begin");
            await gate.query(
              "select id from public.shops where id=$1 for update",
              [shop.id],
            );
          } else {
            await gate.query("select pg_advisory_lock(941423)");
            await f.db.query(
              "create function maw3ady_private.hours_auth_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941423); return new; end $$",
            );
            postFunction = true;
            await f.db.query(
              "create trigger hours_auth_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.hours_auth_fixture_barrier()",
            );
            postTrigger = true;
          }
          pending = save(key, 1, nextDays);
          void pending.then(
            () => {
              settled = true;
            },
            () => {
              settled = true;
            },
          );
          await waitUntil(() => waiting(pid), "actual command wait");
          const initial = await observe();
          assert(initial.confirmed && initial.before_end && initial.jwt_live);
          assert.equal(settled, false);
          if (kind === "unconfirmation") {
            const changed = await f.db.query(
              "update auth.users set email_confirmed_at=null where id=$1 and email=$2",
              [actor.id, actor.email],
            );
            assert.equal(changed.rowCount, 1);
          } else {
            await waitUntil(
              async () => !(await observe()).before_end,
              "fixed session deadline crossed",
            );
          }
          const after = await observe();
          assert(
            after.jwt_live,
            "Unchanged JWT remains valid across the tested boundary",
          );
          assert.equal(after.not_after, initial.not_after);
          assert.equal(
            kind === "unconfirmation" ? after.confirmed : after.before_end,
            false,
          );
          assert(
            await waiting(pid),
            "Command remains observed blocked after the change",
          );
          assert.equal(settled, false);
          if (point === "before_authorization") await gate.query("commit");
          else await gate.query("select pg_advisory_unlock(941423)");
          const response = await pending;
          let receiptEvidence = null,
            committedReceipt;
          if (point === "before_authorization") {
            denied(response, 403, "not_authorized");
            assert.deepEqual(await snapshot(shop), before);
          } else {
            const receipt = ok(
              response,
              "authorized commit despite later Auth change",
            );
            committedReceipt = receipt;
            assert.equal(receipt.version, 2);
            receiptEvidence = (
              await f.db.query(
                `select changed_at::text changed_at, changed_at<$3::timestamptz before_boundary,
                  changed_at<$4::timestamptz before_wait_observation
               from maw3ady_private.hours_mutations where actor_user_id=$1 and request_id=$2`,
                [
                  actor.id,
                  key,
                  kind === "session_not_after"
                    ? initial.not_after
                    : after.observed_at,
                  initial.observed_at,
                ],
              )
            ).rows[0];
            assert(
              receiptEvidence?.before_boundary &&
                receiptEvidence.before_wait_observation,
            );
            const current = await snapshot(shop);
            assert.equal(
              current["public.shop_weekly_hours"][0].data.version,
              2,
            );
            assert.deepEqual(
              current["public.shop_weekly_hours"][0].data.days,
              nextDays,
            );
            for (const table of [
              "maw3ady_private.hours_mutations",
              "maw3ady_private.shop_hours_history",
              "audit",
            ]) {
              assert.equal(current[table].length, before[table].length + 1);
              for (const previous of before[table])
                assert(
                  current[table].some(
                    (row) => JSON.stringify(row) === JSON.stringify(previous),
                  ),
                  "Prior immutable facts preserved",
                );
            }
            for (const table of [
              "public.shop_closures",
              "maw3ady_private.shop_closure_history",
            ])
              assert.deepEqual(current[table], before[table]);
          }
          if (postTrigger) {
            await f.db.query(
              "drop trigger hours_auth_fixture_barrier on public.audit_log",
            );
            postTrigger = false;
            await f.db.query(
              "drop function maw3ady_private.hours_auth_fixture_barrier()",
            );
            postFunction = false;
          }
          const committed = await snapshot(shop);
          for (const call of [
            () =>
              f.rpc(actor.session, "owner_shop_hours", { shop_id: shop.id }),
            () =>
              f.rpc(actor.session, "owner_shop_closures", {
                shop_id: shop.id,
                from_date: today,
                through_date: cal.calendarAdd(today, 30),
              }),
            () =>
              f.rpc(actor.session, "owner_shop_closure_detail", {
                shop_id: shop.id,
                closure_id: closure.closure_id,
              }),
            () =>
              save(
                randomUUID(),
                point === "after_authorization" ? 2 : 1,
                p.emptyWeek(),
              ),
            () =>
              f.rpc(actor.session, "create_owner_shop_closure", {
                shop_id: shop.id,
                request_id: randomUUID(),
                fields,
              }),
            () =>
              f.rpc(actor.session, "change_owner_shop_closure", {
                shop_id: shop.id,
                request_id: randomUUID(),
                closure_id: closure.closure_id,
                expected_version: 1,
                change: { operation: "cancel" },
              }),
            () => save(firstKey, 0, days),
          ])
            denied(await call(), 403, "not_authorized");
          if (committedReceipt)
            denied(await save(key, 1, nextDays), 403, "not_authorized");
          assert.deepEqual(await snapshot(shop), committed);
          assert.equal(actor.session.access_token, token);
          await restoreFixture();
          const restored = await observe();
          assert(restored.confirmed && restored.jwt_live);
          assert.equal(restored.not_after, original.not_after);
          ok(
            await f.rpc(actor.session, "owner_shop_hours", {
              shop_id: shop.id,
            }),
            "restored exact session read",
          );
          const recovered = ok(
            await save(firstKey, 0, days),
            "restored exact receipt",
          );
          assert.deepEqual(recovered, { ...initialReceipt, replayed: true });
          if (committedReceipt)
            assert.deepEqual(
              ok(await save(key, 1, nextDays), "restored post-point receipt"),
              { ...committedReceipt, replayed: true },
            );
          assert.deepEqual(await snapshot(shop), committed);
          barriers.push({
            kind,
            point,
            blockedObserved: true,
            unchangedJwt: true,
            before: initial,
            after,
            receipt: receiptEvidence,
            allSixDenied: true,
            exactReplayDenied: true,
            restoredExactReceipt: true,
          });
          checks.push(
            kind +
              ": " +
              point +
              "; six RPC denials, immutable state, exact restored receipt",
          );
          console.log("Owner hours Auth boundary: " + checks.at(-1));
        } finally {
          const cleanupFailures = [];
          const cleanup = async (name, operation) => {
            try {
              await operation();
            } catch {
              cleanupFailures.push(name);
            }
          };
          await cleanup("gate rollback", () => gate.query("rollback"));
          await cleanup("gate unlock", () =>
            gate.query("select pg_advisory_unlock_all()"),
          );
          if (pending) await Promise.allSettled([pending]);
          await cleanup("gate close", () => gate.end());
          if (postTrigger) {
            await cleanup("fixture trigger drop", () =>
              f.db.query(
                "drop trigger if exists hours_auth_fixture_barrier on public.audit_log",
              ),
            );
          }
          if (postFunction) {
            await cleanup("fixture function drop", () =>
              f.db.query(
                "drop function if exists maw3ady_private.hours_auth_fixture_barrier()",
              ),
            );
          }
          await cleanup("exact Auth fixture restoration", restoreFixture);
          assert.deepEqual(
            cleanupFailures,
            [],
            "Owned fixture cleanup failed; raw diagnostics suppressed",
          );
        }
      }
    }
    options.assertCleanDiagnostics(f.secrets);
    return {
      at: new Date().toISOString(),
      fixtureScope:
        "Provider-created fictional users/password sessions; authorized isolated timestamp setup restored exactly; no Auth insert/delete or provider triggers",
      checks,
      barriers,
    };
  } finally {
    await f.db.end();
  }
}
