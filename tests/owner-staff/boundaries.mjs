import { fixtureCleanup, closeFixtureClient } from "./fixture-cleanup.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { adminFixture } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import {
  approvedServiceShop,
  ok,
  denied,
  sampleService,
} from "../services/api.mjs";
import { claims, snapshot } from "./api.mjs";

export async function runOwnerStaffBoundaryTests(options) {
  let suiteFailure;
  const f = await adminFixture(options),
    checks = [],
    attempts = [],
    gateDiagnostics = [],
    barriers = [];
  const waitUntil = async (predicate, label, timeout = 4400) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await predicate()) return;
      await new Promise((r) => setTimeout(r, 15));
    }
    throw Error("Staff barrier: " + label);
  };
  const waiting = async (pid) =>
    (
      await f.db.query(
        "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
        [pid],
      )
    ).rows[0].n > 0;
  const create = (actor, shop, key = randomUUID()) =>
    f.rpc(actor.session, "create_owner_staff", {
      request_id: key,
      shop_id: shop.id,
      fields: { name: "Fictional boundary staff" },
      service_ids: [],
    });
  const modify = (actor, shop, id, key = randomUUID(), expected = 1) =>
    f.rpc(actor.session, "change_owner_staff", {
      request_id: key,
      shop_id: shop.id,
      staff_id: id,
      expected_version: expected,
      change: { operation: "set_active", is_active: true },
    });
  const read = (actor, shop) =>
    f.rpc(actor.session, "owner_staff_catalog", { shop_id: shop.id });
  const allDenied = async (
    actor,
    shop,
    id,
    initialKey,
    writeKey,
    status,
    message,
  ) => {
    for (const request of [
      () => read(actor, shop),
      () =>
        f.rpc(actor.session, "owner_staff_detail", {
          shop_id: shop.id,
          staff_id: id,
        }),
      () =>
        f.rpc(actor.session, "owner_staff_service_options", {
          shop_id: shop.id,
        }),
      () => create(actor, shop),
      () => modify(actor, shop, id),
      () => create(actor, shop, initialKey),
      () => modify(actor, shop, id, writeKey),
    ])
      denied(await request(), status, message);
  };
  try {
    const reviewer = await reviewActor(f);
    for (const kind of [
      "session_not_after",
      "unconfirmation",
      "logout",
      "jwt_expiry",
    ])
      for (const point of ["before_authorization", "after_authorization"]) {
        console.log(`Owner staff barriers: ${kind} ${point}`);
        const actor = await f.account(),
          shop = await approvedServiceShop(f, reviewer, actor),
          claim = claims(actor.session),
          token = actor.session.access_token;
        assert.equal(claim.sub, actor.id);
        assert(claim.amr.some((a) => a.method === "password"));
        assert(/@example\.test$/.test(actor.email));
        const initialKey = randomUUID(),
          initial = ok(
            await create(actor, shop, initialKey),
            "boundary initial",
          ),
          writeKey = randomUUID();
        const original = (
          await f.db.query(
            "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
            [actor.id, claim.session_id],
          )
        ).rows[0];
        assert(original.confirmed && original.email === actor.email);
        const restore = async () => {
          if (kind === "unconfirmation")
            assert.equal(
              (
                await f.db.query(
                  "update auth.users set email_confirmed_at=$2::timestamptz where id=$1 and email=$3",
                  [actor.id, original.confirmed, actor.email],
                )
              ).rowCount,
              1,
            );
          if (kind === "session_not_after")
            assert.equal(
              (
                await f.db.query(
                  "update auth.sessions set not_after=$3::timestamptz where id=$1 and user_id=$2",
                  [claim.session_id, actor.id, original.not_after],
                )
              ).rowCount,
              1,
            );
          if (["unconfirmation", "session_not_after"].includes(kind))
            assert.deepEqual(
              (
                await f.db.query(
                  "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
                  [actor.id, claim.session_id],
                )
              ).rows,
              [original],
            );
        };
        const observe = async () =>
          (
            await f.db.query(
              `with t as materialized(select clock_timestamp() at)
        select t.at::text observed_at,extract(epoch from t.at)<$2 jwt_live,s.id is not null session_live,
        s.not_after::text not_after,s.not_after is null or t.at<s.not_after before_end,u.email_confirmed_at is not null confirmed
        from auth.users u cross join t left join auth.sessions s on s.id=$3 and s.user_id=u.id where u.id=$1`,
              [actor.id, claim.exp, claim.session_id],
            )
          ).rows[0];
        const gate = await options.connect();
        const gateFacts = {
          kind,
          point,
          openedAt: new Date().toISOString(),
          errors: [],
        };
        gateDiagnostics.push(gateFacts);
        gate.on("error", (error) =>
          gateFacts.errors.push({
            at: new Date().toISOString(),
            code: error.code ?? "unknown",
          }),
        );
        let pending,
          trigger = false,
          fn = false,
          settled = false,
          primaryFailure,
          committedReceipt;
        const before = await snapshot(f, shop);
        try {
          gateFacts.timeouts = (
            await gate.query(
              "select current_setting('idle_in_transaction_session_timeout') idle_transaction,current_setting('idle_session_timeout') idle_session",
            )
          ).rows[0];
          // Open the ownership-verified connection before the deadline window,
          // but do not hold an idle transaction while waiting for that window.
          if (kind === "jwt_expiry") {
            console.log(
              "Owner staff barriers: awaiting genuine JWT deadline (connection ready, no transaction held)",
            );
            await waitUntil(
              async () =>
                (
                  await gate.query(
                    "select extract(epoch from clock_timestamp())>=$1-2.5 near",
                    [claim.exp],
                  )
                ).rows[0].near,
              "real JWT approaches expiry",
              180000,
            );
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
            await gate.query("select pg_advisory_lock(941431)");
            await f.db.query(
              "create function maw3ady_private.staff_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941431); return new; end $$",
            );
            fn = true;
            await f.db.query(
              "create trigger staff_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.staff_fixture_barrier()",
            );
            trigger = true;
          }
          if (kind === "session_not_after")
            assert.equal(
              (
                await f.db.query(
                  "update auth.sessions set not_after=clock_timestamp()+interval '3 seconds' where id=$1 and user_id=$2",
                  [claim.session_id, actor.id],
                )
              ).rowCount,
              1,
            );
          const attempt = {
            kind,
            point,
            stage: "prepared",
            beforeDispatch: await observe(),
            expiryEpoch: claim.exp,
          };
          attempts.push(attempt);
          assert(
            attempt.beforeDispatch.jwt_live,
            "genuine token live at command dispatch",
          );
          pending = modify(actor, shop, initial.staff_id, writeKey);
          void pending.then(
            (response) => {
              settled = true;
              attempt.response = {
                at: new Date().toISOString(),
                status: response.status,
                code: response.data?.code ?? null,
              };
            },
            () => {
              settled = true;
            },
          );
          await waitUntil(() => waiting(pid), "command actually waits");
          attempt.stage = "wait_observed";
          const beforeBoundary = await observe();
          assert(
            beforeBoundary.jwt_live &&
              beforeBoundary.session_live &&
              beforeBoundary.confirmed &&
              beforeBoundary.before_end,
          );
          assert.equal(settled, false);
          if (kind === "unconfirmation")
            assert.equal(
              (
                await f.db.query(
                  "update auth.users set email_confirmed_at=null where id=$1 and email=$2",
                  [actor.id, actor.email],
                )
              ).rowCount,
              1,
            );
          if (kind === "logout")
            assert.equal(
              (
                await f.request("/auth/v1/logout?scope=local", {
                  token,
                  method: "POST",
                })
              ).status,
              204,
            );
          if (kind === "session_not_after")
            await waitUntil(
              async () => !(await observe()).before_end,
              "fixed session deadline crossed",
            );
          if (kind === "jwt_expiry")
            await waitUntil(
              async () => !(await observe()).jwt_live,
              "genuine JWT expired",
            );
          const afterBoundary = await observe();
          assert.equal(settled, false);
          assert(await waiting(pid));
          assert.equal(actor.session.access_token, token);
          if (kind !== "jwt_expiry") assert(afterBoundary.jwt_live);
          if (kind === "session_not_after") {
            assert.equal(afterBoundary.not_after, beforeBoundary.not_after);
            assert.equal(afterBoundary.before_end, false);
          }
          if (kind === "unconfirmation")
            assert.equal(afterBoundary.confirmed, false);
          if (kind === "logout")
            assert.equal(afterBoundary.session_live, false);
          if (point === "before_authorization") await gate.query("commit");
          else await gate.query("select pg_advisory_unlock(941431)");
          const response = await pending;
          let stamp = null;
          if (point === "before_authorization") {
            denied(response, 403, "not_authorized");
            assert.deepEqual(await snapshot(f, shop), before);
          } else {
            const result = ok(response, "post-authorization commit");
            committedReceipt = result;
            assert.equal(result.version, 2);
            stamp = (
              await f.db.query(
                "select changed_at::text changed_at,changed_at<$3::timestamptz before_wait from maw3ady_private.staff_mutations where actor_user_id=$1 and request_id=$2",
                [actor.id, writeKey, beforeBoundary.observed_at],
              )
            ).rows[0];
            assert(stamp.before_wait);
            const after = await snapshot(f, shop);
            assert.equal(after["public.staff"][0].data.version, 2);
            assert.equal(after["public.staff"][0].data.is_active, true);
            for (const table of [
              "maw3ady_private.staff_history",
              "maw3ady_private.staff_mutations",
              "audit",
            ])
              assert.equal(after[table].length, before[table].length + 1);
          }
          if (trigger) {
            await f.db.query(
              "drop trigger staff_fixture_barrier on public.audit_log",
            );
            trigger = false;
            await f.db.query(
              "drop function maw3ady_private.staff_fixture_barrier()",
            );
            fn = false;
          }
          const committed = await snapshot(f, shop);
          if (kind === "jwt_expiry") {
            for (const request of [
              () => read(actor, shop),
              () => create(actor, shop, initialKey),
              () => modify(actor, shop, initial.staff_id, writeKey),
            ])
              assert(
                (await request()).status >= 400,
                "gateway rejects subsequent expired JWT",
              );
          } else
            await allDenied(
              actor,
              shop,
              initial.staff_id,
              initialKey,
              writeKey,
              403,
              "not_authorized",
            );
          assert.deepEqual(await snapshot(f, shop), committed);
          await restore();
          if (["session_not_after", "unconfirmation"].includes(kind)) {
            ok(await read(actor, shop), "exact restored session read");
            assert.deepEqual(
              ok(await create(actor, shop, initialKey), "restored receipt"),
              { ...initial, replayed: true },
            );
            if (committedReceipt)
              assert.deepEqual(
                ok(
                  await modify(actor, shop, initial.staff_id, writeKey),
                  "restored post-point receipt",
                ),
                { ...committedReceipt, replayed: true },
              );
            assert.deepEqual(await snapshot(f, shop), committed);
          }
          barriers.push({
            kind,
            point,
            blockedObserved: true,
            unchangedJwt: true,
            before: beforeBoundary,
            after: afterBoundary,
            stamp,
            result:
              point === "before_authorization"
                ? "denied_no_change"
                : "authorized_commit_then_denial",
          });
          attempt.stage = "assertions_passed";
        } catch (error) {
          primaryFailure = error;
          throw error;
        } finally {
          await fixtureCleanup(
            [
              ["rollback gate", () => gate.query("rollback")],
              [
                "unlock gate",
                () => gate.query("select pg_advisory_unlock_all()"),
              ],
              ["close gate", () => closeFixtureClient(gate)],
              [
                "settle command",
                async () => {
                  if (pending) await pending;
                },
              ],
              [
                "drop trigger",
                async () => {
                  if (trigger)
                    await f.db.query(
                      "drop trigger staff_fixture_barrier on public.audit_log",
                    );
                },
              ],
              [
                "drop function",
                async () => {
                  if (fn)
                    await f.db.query(
                      "drop function maw3ady_private.staff_fixture_barrier()",
                    );
                },
              ],
              ["restore exact Auth fixture", restore],
            ],
            primaryFailure,
          );
        }
      }
    checks.push(
      "observed pre/post authorization boundaries for genuine session not_after, email unconfirmation, provider local logout and real JWT expiry; exact fixture restoration and subsequent read/write/replay denial",
    );
    for (const point of ["before_authorization", "after_authorization"]) {
      console.log("Owner staff barriers: original trial deadline " + point);
      const actor = await f.account(),
        shop = await approvedServiceShop(f, reviewer, actor),
        initialKey = randomUUID();
      const initial = ok(
          await create(actor, shop, initialKey),
          "trial clock initial",
        ),
        key = randomUUID();
      const observe = async () =>
        (
          await f.db.query(
            "with t as materialized(select clock_timestamp() at) select t.at::text observed_at,trial_ends_at::text ends_at,t.at<trial_ends_at live from public.subscriptions cross join t where shop_id=$1",
            [shop.id],
          )
        ).rows[0];
      const gate = await options.connect();
      let pending,
        primaryFailure,
        fn = false,
        trigger = false;
      const before = await snapshot(f, shop);
      try {
        if (point === "after_authorization") {
          await gate.query("select pg_advisory_lock(941433)");
          await f.db.query(
            "create function maw3ady_private.staff_trial_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941433); return new; end $$",
          );
          fn = true;
          await f.db.query(
            "create trigger staff_trial_barrier before insert on public.audit_log for each row execute function maw3ady_private.staff_trial_barrier()",
          );
          trigger = true;
        }
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        await f.db.query(
          "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '3 seconds' where id=$1",
          [shop.id],
        );
        await f.db.query(
          "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
          [shop.id],
        );
        if (point === "before_authorization") {
          await gate.query("begin");
          await gate.query(
            "select id from public.shops where id=$1 for update",
            [shop.id],
          );
        }
        const trialAttempt = {
          kind: "original_trial_deadline",
          point,
          beforeDispatch: await observe(),
        };
        attempts.push(trialAttempt);
        pending = modify(actor, shop, initial.staff_id, key);
        await waitUntil(() => waiting(pid), "trial command wait");
        const initialObservation = await observe();
        trialAttempt.waitObserved = initialObservation;
        assert(initialObservation.live);
        await waitUntil(
          async () => !(await observe()).live,
          "original trial real deadline",
        );
        const expired = await observe();
        assert(await waiting(pid));
        if (point === "before_authorization") await gate.query("commit");
        else await gate.query("select pg_advisory_unlock(941433)");
        if (point === "before_authorization") {
          denied(await pending, 403, "trial_expired");
          assert.deepEqual(await snapshot(f, shop), before);
        } else {
          ok(await pending, "already authorized trial commit");
          assert(
            (
              await f.db.query(
                "select changed_at<$3::timestamptz authorized_before_end from maw3ady_private.staff_mutations where actor_user_id=$1 and request_id=$2",
                [actor.id, key, initialObservation.ends_at],
              )
            ).rows[0].authorized_before_end,
          );
        }
        assert.equal(
          ok(await read(actor, shop), "expired retained read").context.access
            .reason,
          "trial_expired",
        );
        assert.deepEqual(
          ok(await create(actor, shop, initialKey), "expired exact receipt"),
          { ...initial, replayed: true },
        );
        denied(await create(actor, shop), 403, "trial_expired");
        barriers.push({
          kind: "original_trial_deadline",
          point,
          blockedObserved: true,
          before: initialObservation,
          after: expired,
        });
      } catch (error) {
        primaryFailure = error;
        throw error;
      } finally {
        await fixtureCleanup(
          [
            ["rollback gate", () => gate.query("rollback")],
            [
              "unlock gate",
              () => gate.query("select pg_advisory_unlock_all()"),
            ],
            ["close gate", () => closeFixtureClient(gate)],
            [
              "settle command",
              async () => {
                if (pending) await pending;
              },
            ],
            [
              "drop trigger",
              async () => {
                if (trigger)
                  await f.db.query(
                    "drop trigger staff_trial_barrier on public.audit_log",
                  );
              },
            ],
            [
              "drop function",
              async () => {
                if (fn)
                  await f.db.query(
                    "drop function maw3ady_private.staff_trial_barrier()",
                  );
              },
            ],
          ],
          primaryFailure,
        );
      }
    }
    checks.push(
      "observed original trial expiry before and after the authorization point, retained reads/exact replay and subsequent write denial",
    );
    for (const kind of ["membership", "shop", "trial"])
      for (const point of ["before_authorization", "after_authorization"]) {
        console.log(`Owner staff barriers: ${kind} ${point}`);
        const actor = await f.account(),
          shop = await approvedServiceShop(f, reviewer, actor),
          key = randomUUID();
        const initial = ok(
            await create(actor, shop, key),
            "business barrier setup",
          ),
          writeKey = randomUUID(),
          gate = await options.connect();
        let pending,
          revoke,
          revokeDb,
          revokePid,
          primaryFailure,
          fn = false,
          trigger = false;
        const statement =
          kind === "membership"
            ? "update public.shop_members set is_active=false where shop_id=$1"
            : kind === "shop"
              ? "update public.shops set status='suspended' where id=$1"
              : "update public.subscriptions set status='expired' where shop_id=$1";
        try {
          if (point === "after_authorization") {
            revokeDb = await options.connect();
            revokePid = (await revokeDb.query("select pg_backend_pid() pid"))
              .rows[0].pid;
          }
          if (point === "before_authorization") {
            await gate.query("begin");
            await gate.query(
              "select id from public.shops where id=$1 for update",
              [shop.id],
            );
            await gate.query(statement, [shop.id]);
          } else {
            await gate.query("select pg_advisory_lock(941432)");
            await f.db.query(
              "create function maw3ady_private.staff_business_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941432); return new; end $$",
            );
            fn = true;
            await f.db.query(
              "create trigger staff_business_barrier before insert on public.audit_log for each row execute function maw3ady_private.staff_business_barrier()",
            );
            trigger = true;
          }
          const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
            .pid;
          pending = modify(actor, shop, initial.staff_id, writeKey);
          await waitUntil(() => waiting(pid), "business command wait");
          if (point === "after_authorization") {
            {
              revoke = revokeDb.query(statement, [shop.id]);
              await waitUntil(
                async () =>
                  (
                    await f.db.query(
                      "select cardinality(pg_blocking_pids($1))>0 blocked",
                      [revokePid],
                    )
                  ).rows[0].blocked,
                "business revocation serialized by held locks",
              );
              await gate.query("select pg_advisory_unlock(941432)");
              ok(await pending, "authorized business commit");
              await revoke;
            }
          } else {
            await gate.query("commit");
            denied(
              await pending,
              kind === "trial" ? 503 : 404,
              kind === "trial"
                ? "entitlement_unavailable"
                : "staff_unavailable",
            );
          }
          barriers.push({
            kind,
            point,
            blockedObserved: true,
            revocationSerialized: point === "after_authorization",
          });
          if (kind === "trial") {
            ok(await read(actor, shop), "trial-state authorized reads");
            ok(await create(actor, shop, key), "trial-state exact replay");
            denied(await create(actor, shop), 503, "entitlement_unavailable");
          } else
            await allDenied(
              actor,
              shop,
              initial.staff_id,
              key,
              writeKey,
              404,
              "staff_unavailable",
            );
        } catch (error) {
          primaryFailure = error;
          throw error;
        } finally {
          await fixtureCleanup(
            [
              ["rollback gate", () => gate.query("rollback")],
              [
                "unlock gate",
                () => gate.query("select pg_advisory_unlock_all()"),
              ],
              ["close gate", () => closeFixtureClient(gate)],
              [
                "settle command",
                async () => {
                  if (pending) await pending;
                },
              ],
              [
                "settle revocation",
                async () => {
                  if (revoke) await revoke;
                },
              ],
              ["close revocation client", () => closeFixtureClient(revokeDb)],
              [
                "drop trigger",
                async () => {
                  if (trigger)
                    await f.db.query(
                      "drop trigger staff_business_barrier on public.audit_log",
                    );
                },
              ],
              [
                "drop function",
                async () => {
                  if (fn)
                    await f.db.query(
                      "drop function maw3ady_private.staff_business_barrier()",
                    );
                },
              ],
            ],
            primaryFailure,
          );
        }
      }
    checks.push(
      "observed membership/shop/subscription revocation ordering before authorization and serialized revocation after held-row authorization",
    );
    // Observe the loser blocked behind an uncommitted genuine-user command.
    for (const pair of ["profile_set", "activity_update", "archive_update"])
      for (const reverse of [false, true]) {
        console.log("Owner staff barriers: " + pair + " reverse=" + reverse);
        const actor = await f.account(),
          shop = await approvedServiceShop(f, reviewer, actor),
          gate = await options.connect();
        let pending, primaryFailure;
        const svc = ok(
          await f.rpc(actor.session, "create_owner_service", {
            request_id: randomUUID(),
            shop_id: shop.id,
            fields: sampleService(),
          }),
          "staff race service",
        );
        const staff = ok(await create(actor, shop), "staff race initial");
        const profile = {
          operation: "update",
          fields: { name: "Changed profile", display_order: 1 },
          service_ids: [],
        };
        const assignment = {
          operation: "update",
          fields: { name: "Fictional boundary staff", display_order: 0 },
          service_ids: [svc.service_id],
        };
        const operations =
          pair === "profile_set"
            ? [profile, assignment]
            : pair === "activity_update"
              ? [{ operation: "set_active", is_active: true }, profile]
              : [{ operation: "archive" }, profile];
        if (reverse) operations.reverse();
        try {
          await gate.query("begin");
          await gate.query("set local role authenticated");
          await gate.query("select set_config('request.jwt.claims',$1,true)", [
            JSON.stringify(claims(actor.session)),
          ]);
          await gate.query("select public.change_owner_staff($1,$2,$3,1,$4)", [
            randomUUID(),
            shop.id,
            staff.staff_id,
            JSON.stringify(operations[0]),
          ]);
          const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
            .pid;
          pending = f.rpc(actor.session, "change_owner_staff", {
            request_id: randomUUID(),
            shop_id: shop.id,
            staff_id: staff.staff_id,
            expected_version: 1,
            change: operations[1],
          });
          await waitUntil(
            () => waiting(pid),
            "profile/set/lifecycle actual wait",
          );
          await gate.query("commit");
          denied(
            await pending,
            409,
            operations[0].operation === "archive"
              ? "staff_archived"
              : "staff_changed",
          );
          const current = ok(
            await f.rpc(actor.session, "owner_staff_detail", {
              shop_id: shop.id,
              staff_id: staff.staff_id,
            }),
            "race current",
          ).staff;
          assert.equal(current.version, 2);
          assert.equal(
            current.name,
            operations[0].fields?.name ?? "Fictional boundary staff",
          );
          assert.deepEqual(
            current.assignments.map((x) => x.service_id),
            operations[0].service_ids ?? [],
          );
          assert.equal(
            current.is_active,
            operations[0].operation === "set_active",
          );
          assert.equal(
            !!current.archived_at,
            operations[0].operation === "archive",
          );
          assert.equal(
            (
              await f.db.query(
                "select count(*)::int n from maw3ady_private.staff_history where staff_id=$1",
                [staff.staff_id],
              )
            ).rows[0].n,
            2,
          );
          barriers.push({
            kind: pair,
            reverse,
            blockedObserved: true,
            result: "one aggregate version; stale loser denied",
          });
        } catch (error) {
          primaryFailure = error;
          throw error;
        } finally {
          await fixtureCleanup(
            [
              ["rollback gate", () => gate.query("rollback")],
              ["close gate", () => closeFixtureClient(gate)],
              [
                "settle command",
                async () => {
                  if (pending) await pending;
                },
              ],
            ],
            primaryFailure,
          );
        }
      }
    checks.push(
      "observed profile-only versus assignment-only, activity versus update and archive versus update races in both orders; one full aggregate winner without partial memberships",
    );
    // Service commands share the same shop-first lock order; inactivity is retained.
    for (const lifecycle of ["archive", "deactivate"])
      for (const first of ["service", "assignment"]) {
        console.log(
          "Owner staff barriers: service " + lifecycle + " first=" + first,
        );
        const owner = await f.account(),
          shop = await approvedServiceShop(f, reviewer, owner),
          gate = await options.connect();
        let pending, primaryFailure;
        const service = ok(
          await f.rpc(owner.session, "create_owner_service", {
            request_id: randomUUID(),
            shop_id: shop.id,
            fields: sampleService(),
          }),
          "service race setup",
        );
        ok(
          await f.rpc(owner.session, "change_owner_service", {
            request_id: randomUUID(),
            shop_id: shop.id,
            service_id: service.service_id,
            expected_version: 1,
            change: { operation: "set_active", is_active: true },
          }),
          "service race active",
        );
        const staff = ok(await create(owner, shop), "assignment race setup");
        const serviceChange =
          lifecycle === "archive"
            ? { operation: "archive" }
            : { operation: "set_active", is_active: false };
        const staffChange = {
          operation: "update",
          fields: { name: "Fictional boundary staff", display_order: 0 },
          service_ids: [service.service_id],
        };
        try {
          await gate.query("begin");
          await gate.query("set local role authenticated");
          await gate.query("select set_config('request.jwt.claims',$1,true)", [
            JSON.stringify(claims(owner.session)),
          ]);
          if (first === "service")
            await gate.query(
              "select public.change_owner_service($1,$2,$3,2,$4)",
              [
                randomUUID(),
                shop.id,
                service.service_id,
                JSON.stringify(serviceChange),
              ],
            );
          else
            await gate.query(
              "select public.change_owner_staff($1,$2,$3,1,$4)",
              [
                randomUUID(),
                shop.id,
                staff.staff_id,
                JSON.stringify(staffChange),
              ],
            );
          const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
            .pid;
          pending =
            first === "service"
              ? f.rpc(owner.session, "change_owner_staff", {
                  request_id: randomUUID(),
                  shop_id: shop.id,
                  staff_id: staff.staff_id,
                  expected_version: 1,
                  change: staffChange,
                })
              : f.rpc(owner.session, "change_owner_service", {
                  request_id: randomUUID(),
                  shop_id: shop.id,
                  service_id: service.service_id,
                  expected_version: 2,
                  change: serviceChange,
                });
          await waitUntil(() => waiting(pid), "service/assignment actual wait");
          await gate.query("commit");
          const rejected = first === "service" && lifecycle === "archive";
          if (rejected) denied(await pending, 409, "assignment_unavailable");
          else ok(await pending, "serialized service/assignment commit");
          const detail = ok(
            await f.rpc(owner.session, "owner_staff_detail", {
              shop_id: shop.id,
              staff_id: staff.staff_id,
            }),
            "serialized state",
          ).staff;
          assert.equal(detail.assignments.length, rejected ? 0 : 1);
          assert.equal(detail.version, rejected ? 1 : 2);
          assert(
            detail.assignments.every(
              (x) => !x.catalog_eligible && !x.service_is_active,
            ),
          );
          barriers.push({
            kind: "service_" + lifecycle + "_assignment",
            first,
            blockedObserved: true,
            retainedLinks: detail.assignments.length,
          });
        } catch (error) {
          primaryFailure = error;
          throw error;
        } finally {
          await fixtureCleanup(
            [
              ["rollback gate", () => gate.query("rollback")],
              ["close gate", () => closeFixtureClient(gate)],
              [
                "settle command",
                async () => {
                  if (pending) await pending;
                },
              ],
            ],
            primaryFailure,
          );
        }
      }
    checks.push(
      "observed service deactivation/archive versus assignment in both serial orders, retained inactive links and no archived addition",
    );
    {
      const actor = await f.account(),
        shop = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect();
      let pending, primaryFailure;
      const before = await snapshot(f, shop);
      try {
        await gate.query("begin");
        await gate.query("select id from public.shops where id=$1 for update", [
          shop.id,
        ]);
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        pending = create(actor, shop);
        await waitUntil(() => waiting(pid), "timeout command actual wait");
        denied(await pending, 503, "temporarily_unavailable");
        assert.deepEqual(await snapshot(f, shop), before);
        barriers.push({
          kind: "bounded_lock_timeout",
          blockedObserved: true,
          noWrites: true,
        });
      } catch (error) {
        primaryFailure = error;
        throw error;
      } finally {
        await fixtureCleanup(
          [
            ["rollback gate", () => gate.query("rollback")],
            ["close gate", () => closeFixtureClient(gate)],
            [
              "settle command",
              async () => {
                if (pending) await pending;
              },
            ],
          ],
          primaryFailure,
        );
      }
    }
    checks.push(
      "five-second lock timeout fails closed after observed wait and preserves the complete aggregate",
    );
    options.assertCleanDiagnostics(f.secrets);
    return { checks, barriers, attempts, gateDiagnostics, events: f.events };
  } catch (error) {
    suiteFailure = error;
    if (options.artifactDir)
      await fs.writeFile(
        path.join(options.artifactDir, "staff-boundary-failure.json"),
        JSON.stringify(
          {
            at: new Date().toISOString(),
            checks,
            barriers,
            attempts,
            gateDiagnostics,
            events: f.events,
          },
          null,
          2,
        ) + "\n",
      );
    throw error;
  } finally {
    await fixtureCleanup(
      [["close main fixture client", () => closeFixtureClient(f.db)]],
      suiteFailure,
    );
  }
}
