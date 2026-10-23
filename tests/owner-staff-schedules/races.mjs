import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { formatInTimeZone } from "date-fns-tz";
import { reviewActor } from "../shop-review/acceptance.mjs";
import {
  approvedServiceShop,
  ok,
  denied,
  sampleService,
} from "../services/api.mjs";
import {
  fixtureCleanup,
  closeFixtureClient,
} from "../owner-staff/fixture-cleanup.mjs";
import {
  modules,
  operations,
  makeStaff,
  claims,
  snapshot,
} from "./fixtures.mjs";

export async function scheduleRaces(f, options) {
  const { p, cal } = await modules(),
    o = operations(f),
    checks = [],
    barriers = [];
  const waitUntil = async (test, label, timeout = 4400) => {
    const end = Date.now() + timeout;
    while (Date.now() < end) {
      if (await test()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw Error("Schedule observed barrier: " + label);
  };
  const waiting = async (pid) =>
    (
      await f.db.query(
        "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
        [pid],
      )
    ).rows[0].n > 0;
  const auth = async (db, a) => {
    await db.query("begin");
    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify(claims(a.session)),
    ]);
  };
  const reviewer = await reviewActor(f);
  const days = p.emptyWeek();
  days[0] = {
    weekday: 0,
    state: "working",
    intervals: [{ start: "07:03", end: "17:49" }],
  };
  const today = (
    await f.db.query(
      "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') value",
    )
  ).rows[0].value;
  const day = (n) => ({
    kind: "all_day",
    start_date: cal.calendarAdd(today, n),
    end_date: cal.calendarAdd(today, n),
    reason: null,
  });
  const initial = (shop, id, op, more) => ({
    operation: op,
    request_id: randomUUID(),
    shop_id: shop.id,
    staff_id: id,
    ...more,
  });
  for (const kind of [
    "same_key_week",
    "first_week",
    "same_key_time_off",
    "duplicate_period",
    "correction_cancel",
    "cancel_correct",
    "correct_correct",
    "cancel_cancel",
    "different_aggregate",
  ]) {
    console.log("Staff schedule races: " + kind);
    const a = await f.account(),
      shop = await approvedServiceShop(f, reviewer, a),
      id = await makeStaff(f, a, shop),
      gate = await options.connect();
    let pending, primary;
    let one = initial(shop, id, "replace_week", { expected_version: 0, days }),
      two;
    if (kind.includes("time_off") || kind === "duplicate_period")
      one = initial(shop, id, "create_time_off", { fields: day(5) });
    if (
      [
        "correction_cancel",
        "cancel_correct",
        "correct_correct",
        "cancel_cancel",
      ].includes(kind)
    ) {
      const r = ok(await o.create(a, shop, id, day(6)), "race period");
      one = initial(shop, id, "correct_time_off", {
        time_off_id: r.time_off_id,
        expected_version: 1,
        fields: day(7),
      });
      two = initial(shop, id, "cancel_time_off", {
        time_off_id: r.time_off_id,
        expected_version: 1,
      });
      if (kind.startsWith("cancel"))
        one = { ...two, request_id: one.request_id };
      if (kind.endsWith("correct"))
        two = initial(shop, id, "correct_time_off", {
          time_off_id: r.time_off_id,
          expected_version: 1,
          fields: day(8),
        });
    }
    if (kind === "different_aggregate")
      two = initial(shop, id, "create_time_off", { fields: day(8) });
    two ??= kind.startsWith("same_key")
      ? one
      : { ...one, request_id: randomUUID() };
    try {
      const pid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
      await auth(gate, a);
      const winner = (
        await gate.query(
          "select public.mutate_owner_staff_schedule($1) value",
          [JSON.stringify(one)],
        )
      ).rows[0].value;
      pending = o.send(a, two);
      await waitUntil(() => waiting(pid), kind + " actual blocked graph");
      await gate.query("commit");
      if (kind.startsWith("same_key"))
        assert.deepEqual(ok(await pending, "same key replay"), {
          ...winner,
          replayed: true,
        });
      else if (kind === "different_aggregate")
        ok(await pending, "separate aggregate commit");
      else
        denied(
          await pending,
          409,
          kind === "duplicate_period"
            ? "time_off_duplicate"
            : "schedule_changed",
        );
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int n from maw3ady_private.staff_schedule_mutations where shop_id=$1 and request_id=any($2::uuid[])",
            [shop.id, [one.request_id, two.request_id]],
          )
        ).rows[0].n,
        kind === "different_aggregate" ? 2 : 1,
      );
      barriers.push({
        kind,
        blockedObserved: true,
        commits: kind === "different_aggregate" ? 2 : 1,
      });
    } catch (e) {
      primary = e;
      throw e;
    } finally {
      await fixtureCleanup(
        [
          ["rollback race", () => gate.query("rollback")],
          ["close race", () => closeFixtureClient(gate)],
          [
            "settle race",
            async () => {
              if (pending) await pending;
            },
          ],
        ],
        primary,
      );
    }
  }
  checks.push(
    "observed same-key week/period single commits, first-week/version, duplicate period and correction/cancellation serialization",
  );

  for (const resource of ["weekly", "time_off"])
    for (const kind of [
      "archive",
      "deactivate",
      "reactivate",
      "shop_hours",
      "service",
    ])
      for (const first of ["catalog", "schedule"]) {
        console.log(`Staff schedule races: ${kind} ${resource} first=${first}`);
        const a = await f.account(),
          shop = await approvedServiceShop(f, reviewer, a),
          id = await makeStaff(f, a, shop),
          gate = await options.connect();
        let pending, primary;
        const request =
          resource === "weekly"
            ? initial(shop, id, "replace_week", {
                expected_version: 0,
                days,
              })
            : initial(shop, id, "create_time_off", { fields: day(9) });
        let catalogSql, catalogArgs, catalogCall;
        if (["archive", "deactivate", "reactivate"].includes(kind)) {
          let expected = 1;
          if (kind === "deactivate") {
            ok(
              await f.rpc(a.session, "change_owner_staff", {
                request_id: randomUUID(),
                shop_id: shop.id,
                staff_id: id,
                expected_version: 1,
                change: { operation: "set_active", is_active: true },
              }),
              "active fixture",
            );
            expected = 2;
          }
          const args = {
            request_id: randomUUID(),
            shop_id: shop.id,
            staff_id: id,
            expected_version: expected,
            change:
              kind === "archive"
                ? { operation: "archive" }
                : { operation: "set_active", is_active: kind === "reactivate" },
          };
          catalogSql = "select public.change_owner_staff($1,$2,$3,$4,$5) value";
          catalogArgs = [
            args.request_id,
            shop.id,
            id,
            expected,
            JSON.stringify(args.change),
          ];
          catalogCall = () => f.rpc(a.session, "change_owner_staff", args);
        } else if (kind === "shop_hours") {
          const args = {
            request_id: randomUUID(),
            shop_id: shop.id,
            expected_version: 0,
            days: p.emptyWeek().map((d) => ({ ...d, state: "closed" })),
          };
          catalogSql =
            "select public.replace_owner_shop_hours($1,$2,$3,$4) value";
          catalogArgs = [
            args.request_id,
            shop.id,
            0,
            JSON.stringify(args.days),
          ];
          catalogCall = () =>
            f.rpc(a.session, "replace_owner_shop_hours", args);
        } else {
          const service = ok(
            await f.rpc(a.session, "create_owner_service", {
              request_id: randomUUID(),
              shop_id: shop.id,
              fields: sampleService({ name: "Fictional serialized service" }),
            }),
            "race service",
          );
          const args = {
            request_id: randomUUID(),
            shop_id: shop.id,
            service_id: service.service_id,
            expected_version: 1,
            change: { operation: "archive" },
          };
          catalogSql =
            "select public.change_owner_service($1,$2,$3,$4,$5) value";
          catalogArgs = [
            args.request_id,
            shop.id,
            args.service_id,
            1,
            JSON.stringify(args.change),
          ];
          catalogCall = () => f.rpc(a.session, "change_owner_service", args);
        }
        try {
          const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
            .pid;
          await auth(gate, a);
          if (first === "catalog") await gate.query(catalogSql, catalogArgs);
          else
            await gate.query("select public.mutate_owner_staff_schedule($1)", [
              JSON.stringify(request),
            ]);
          pending = first === "catalog" ? o.send(a, request) : catalogCall();
          await waitUntil(() => waiting(pid), "compatible writer wait");
          await gate.query("commit");
          if (kind === "archive" && first === "catalog")
            denied(await pending, 409, "staff_archived");
          else ok(await pending, "serialized writer");
          const result = ok(
            await o.week(a, shop, id),
            "serialized retained read",
          );
          assert.equal(
            result.weekly_hours.version,
            resource === "time_off" ||
              (kind === "archive" && first === "catalog")
              ? 0
              : 1,
          );
          if (result.weekly_hours.version)
            assert.deepEqual(
              result.weekly_hours.days,
              p.daysSchema.parse(days),
            );
          if (resource === "time_off") {
            const periods = ok(
              await o.list(a, shop, id, today, cal.calendarAdd(today, 20)),
              "serialized time off",
            );
            assert.equal(
              periods.items.length,
              kind === "archive" && first === "catalog" ? 0 : 1,
            );
            if (periods.items.length)
              assert.deepEqual(periods.items[0].period, {
                start_date: day(9).start_date,
                end_date: day(9).end_date,
              });
          }
          barriers.push({
            kind,
            resource,
            first,
            blockedObserved: true,
            retainedIntent: true,
          });
        } catch (e) {
          primary = e;
          throw e;
        } finally {
          await fixtureCleanup(
            [
              ["rollback writer", () => gate.query("rollback")],
              ["close writer", () => closeFixtureClient(gate)],
              [
                "settle writer",
                async () => {
                  if (pending) await pending;
                },
              ],
            ],
            primary,
          );
        }
      }
  checks.push(
    "staff archive/deactivation and existing shop-hours/service writers serialize in both orders without clipping, catalog version coupling or deadlock",
  );

  for (const operation of ["correct_time_off", "cancel_time_off"])
    for (const point of ["before_authorization", "after_authorization"]) {
      console.log(`Staff schedule cutoff: ${operation} ${point}`);
      const a = await f.account(),
        shop = await approvedServiceShop(f, reviewer, a),
        id = await makeStaff(f, a, shop),
        gate = await options.connect();
      let pending,
        primary,
        fn = false,
        trigger = false;
      const now = Number(
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp())*1000 value",
            )
          ).rows[0].value,
        ),
        start = Math.ceil((now + 20000) / 60000) * 60000,
        end = start + 60000;
      const fields = {
        kind: "timed",
        start_local: formatInTimeZone(
          start,
          "Asia/Beirut",
          "yyyy-MM-dd'T'HH:mm",
        ),
        end_local: formatInTimeZone(end, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
        start_offset: formatInTimeZone(start, "Asia/Beirut", "xxx"),
        end_offset: formatInTimeZone(end, "Asia/Beirut", "xxx"),
        reason: null,
      };
      const createKey = randomUUID(),
        created = ok(
          await o.create(a, shop, id, fields, createKey),
          "genuine future period before cutoff",
        );
      const request = initial(shop, id, operation, {
        time_off_id: created.time_off_id,
        expected_version: 1,
        ...(operation === "correct_time_off" ? { fields: day(3) } : {}),
      });
      const observe = async () =>
        (
          await f.db.query(
            "with t as materialized(select clock_timestamp() at) select t.at::text observed_at,t.at<s.starts_at before_start,s.starts_at::text starts_at from public.staff_time_off s cross join t where id=$1",
            [created.time_off_id],
          )
        ).rows[0];
      const before = await snapshot(f, shop);
      try {
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        // All connections and DDL are ready before the narrow minute boundary.
        if (point === "after_authorization") {
          await gate.query("select pg_advisory_lock(941454)");
          await f.db.query(
            "create function maw3ady_private.staff_schedule_cutoff_fixture() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941454); return new; end $$",
          );
          fn = true;
          await f.db.query(
            "create trigger staff_schedule_cutoff_fixture before insert on public.audit_log for each row execute function maw3ady_private.staff_schedule_cutoff_fixture()",
          );
          trigger = true;
        }
        console.log(
          "Staff schedule cutoff: waiting for actual future minute; connection ready",
        );
        await waitUntil(
          async () =>
            Number(
              (
                await gate.query(
                  "select extract(epoch from clock_timestamp())*1000 value",
                )
              ).rows[0].value,
            ) >=
            start - 2300,
          "approach real start",
          85000,
        );
        if (point === "before_authorization") {
          await gate.query("begin");
          await gate.query(
            "select id from public.shops where id=$1 for update",
            [shop.id],
          );
        }
        pending = o.send(a, request);
        await waitUntil(() => waiting(pid), "cutoff command actual wait");
        const observed = await observe();
        assert(observed.before_start);
        await waitUntil(
          async () => !(await observe()).before_start,
          "stored start crossed",
        );
        const crossed = await observe();
        assert(await waiting(pid));
        if (point === "before_authorization") await gate.query("commit");
        else await gate.query("select pg_advisory_unlock(941454)");
        let receipt;
        if (point === "before_authorization") {
          denied(await pending, 409, "time_off_started");
          assert.deepEqual(await snapshot(f, shop), before);
        } else {
          receipt = ok(await pending, "post-point cutoff commit");
          assert(
            (
              await f.db.query(
                "select changed_at<$3::timestamptz before_start from maw3ady_private.staff_schedule_mutations where actor_user_id=$1 and request_id=$2",
                [a.id, request.request_id, observed.starts_at],
              )
            ).rows[0].before_start,
          );
        }
        if (trigger) {
          await f.db.query(
            "drop trigger staff_schedule_cutoff_fixture on public.audit_log",
          );
          trigger = false;
          await f.db.query(
            "drop function maw3ady_private.staff_schedule_cutoff_fixture()",
          );
          fn = false;
        }
        const after = await snapshot(f, shop);
        assert.deepEqual(
          ok(
            await o.create(a, shop, id, fields, createKey),
            "create receipt after start",
          ),
          { ...created, replayed: true },
        );
        if (receipt)
          assert.deepEqual(
            ok(await o.send(a, request), "exact post-start mutation recovery"),
            { ...receipt, replayed: true },
          );
        assert.deepEqual(await snapshot(f, shop), after);
        if (point === "before_authorization") {
          denied(
            await o.cancel(a, shop, id, created.time_off_id, 1),
            409,
            "time_off_started",
          );
          denied(
            await o.correct(a, shop, id, created.time_off_id, 1, {
              ...fields,
              reason: "Reason only",
            }),
            409,
            "time_off_started",
          );
        }
        barriers.push({
          kind: "stored_time_off_start",
          operation,
          point,
          blockedObserved: true,
          before: observed,
          after: crossed,
          authorizedCommit: !!receipt,
        });
      } catch (e) {
        primary = e;
        throw e;
      } finally {
        await fixtureCleanup(
          [
            ["rollback cutoff", () => gate.query("rollback")],
            [
              "unlock cutoff",
              () => gate.query("select pg_advisory_unlock_all()"),
            ],
            ["close cutoff", () => closeFixtureClient(gate)],
            [
              "settle cutoff",
              async () => {
                if (pending) await pending;
              },
            ],
            [
              "drop cutoff trigger",
              async () => {
                if (trigger)
                  await f.db.query(
                    "drop trigger staff_schedule_cutoff_fixture on public.audit_log",
                  );
              },
            ],
            [
              "drop cutoff function",
              async () => {
                if (fn)
                  await f.db.query(
                    "drop function maw3ady_private.staff_schedule_cutoff_fixture()",
                  );
              },
            ],
          ],
          primary,
        );
      }
    }
  checks.push(
    "genuine future-only minute starts cross observed correction/cancellation barriers before and after authorization; later-cutoff limitation and exact replay retained",
  );
  const a = await f.account(),
    shop = await approvedServiceShop(f, reviewer, a),
    id = await makeStaff(f, a, shop),
    db = await options.connect();
  try {
    for (const isolation of ["repeatable read", "serializable"]) {
      await db.query("begin isolation level " + isolation);
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(a.session)),
      ]);
      await assert.rejects(
        db.query("select public.mutate_owner_staff_schedule($1)", [
          JSON.stringify(
            initial(shop, id, "replace_week", { expected_version: 0, days }),
          ),
        ]),
        (e) => e.code === "PT503" && e.message === "temporarily_unavailable",
      );
      await db.query("rollback");
    }
  } finally {
    await db.query("rollback");
    await db.end();
  }
  assert.equal(
    ok(await o.week(a, shop, id), "strong isolation no write").weekly_hours
      .version,
    0,
  );
  checks.push(
    "stronger isolation denied without a write; authorization protocol explicitly requires READ COMMITTED",
  );
  return { checks, barriers };
}
