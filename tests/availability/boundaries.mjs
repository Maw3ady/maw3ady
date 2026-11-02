import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {
  setup,
  install,
  fixture,
  input,
  rpc,
  http,
  assertError,
  refresh,
  diagnostic,
  claims,
  makeContext,
  insertPeriod,
} from "./fixtures.mjs";
import { week, person, A, period, vectors } from "./vectors.mjs";
import { liveCalendarFromDatabase } from "./live-calendar.mjs";
import { ok } from "../services/api.mjs";

export async function run(options) {
  const { f, reviewer, owner, context: c, cal } = await setup(options),
    checks = [],
    barriers = [],
    plans = [],
    observations = [];
  let stage = "pure edges";
  const check = (s) => {
    stage = s;
    checks.push(s);
    console.log("Availability boundaries: " + s);
  };
  const pure = async (v, stamp = "2026-01-01T00:00:00Z") =>
    fixture(
      f,
      async (db) =>
        (
          await db.query(
            "select maw3ady_private.preview_fit($1,$2,$3,$4,$5,$6,$7,$8) v",
            [
              v.date,
              stamp,
              v.d,
              v.b,
              JSON.stringify(week(v.shop)),
              JSON.stringify(v.people),
              JSON.stringify(v.closures ?? []),
              await cal.calendarProof(v.date),
            ],
          )
        ).rows[0].v,
    );
  const wait = async (predicate, label, ms = 4000) => {
    const until = Date.now() + ms;
    let note = Date.now();
    while (Date.now() < until) {
      const v = await predicate();
      if (v) {
        observations.push({ label, observed: v, at: new Date().toISOString() });
        return v;
      }
      if (Date.now() - note > 20000) {
        console.log("Observed-deadline wait: " + label);
        note = Date.now();
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    throw Error("Observed barrier deadline: " + label);
  };
  const historicalBase = {
    name: "race fixture",
    date: "2026-11-02",
    d: 30,
    b: 0,
    shop: { 1: [["09:00", "10:00"]] },
    people: [person(A, { 1: [["09:00", "12:00"]] })],
  };
  const referenceStarts = (...times) =>
    times.map((t) => `2026-11-02T${t}:00.000Z`);
  try {
    const edge = vectors[2];
    for (const [p, fits] of [
      [period("2026-11-02T06:00:00Z", "2026-11-02T07:15:00Z"), true],
      [period("2026-11-02T08:00:00Z", "2026-11-02T09:00:00Z"), true],
      [period("2026-11-02T07:59:00Z", "2026-11-02T08:00:00Z"), false],
      [period("2026-11-02T07:30:00Z", "2026-11-02T07:31:00Z"), false],
      [period("2026-11-01T00:00:00Z", "2026-11-04T00:00:00Z"), false],
    ])
      assert.deepEqual(
        (await pure({ ...edge, closures: [p] })).candidates.map(
          (c) => c.starts_at,
        ),
        fits ? referenceStarts("07:15") : [],
      );
    assert.deepEqual(
      (await pure(edge, "2026-11-02T07:15:00.000000Z")).candidates,
      [],
    );
    assert.deepEqual(
      (await pure(edge, "2026-11-02T07:14:59.999999Z")).candidates.map(
        (c) => c.starts_at,
      ),
      referenceStarts("07:15"),
    );
    assert.deepEqual((await pure({ ...edge, people: [] })).candidates, []);
    assert.deepEqual(
      (await pure({ ...edge, people: [person(A, {})] })).candidates,
      [],
    );
    const seam = vectors[4];
    assert.deepEqual(
      (
        await pure({
          ...seam,
          closures: [period("2026-11-07T22:00:00Z", "2026-11-08T22:00:00Z")],
        })
      ).candidates.map((c) => c.starts_at),
      ["2026-11-07T20:00:00.000Z"],
    );
    assert.deepEqual(
      (
        await pure({
          ...seam,
          people: [person(A, { 6: [["22:00", "24:00"]] })],
          closures: [],
        })
      ).candidates.map((c) => c.starts_at),
      ["2026-11-07T20:00:00.000Z"],
    );
    const full = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [i, [["00:00", "24:00"]]]),
    );
    const lead = {
      date: "2026-11-02",
      d: 5,
      b: 0,
      shop: full,
      people: [person(A, full)],
    };
    assert.equal(
      (await pure(lead, "2026-11-02T07:00:00Z")).candidates[0].starts_at,
      "2026-11-02T07:15:00.000Z",
    );
    assert.equal(
      (await pure(lead, "2026-11-02T06:59:59.999Z")).candidates[0].starts_at,
      "2026-11-02T07:00:00.000Z",
    );
    const overlaps = [
      period("2026-11-02T07:30:00Z", "2026-11-02T07:45:00Z"),
      period("2026-11-02T07:40:00Z", "2026-11-02T07:50:00Z"),
    ];
    assert.deepEqual(
      (await pure({ ...edge, closures: overlaps })).candidates,
      [],
    );
    assert.deepEqual(
      (await pure({ ...edge, closures: overlaps.slice(1) })).candidates,
      [],
      "removing one overlap does not remove the other exclusion",
    );
    for (const [d, b] of [
      [5, 0],
      [720, 60],
    ]) {
      const r = await pure({
        date: "2026-12-31",
        d,
        b,
        shop: full,
        people: [person(A, full)],
      });
      assert.deepEqual(
        r.candidates.map((c) => c.starts_at),
        Array.from({ length: 96 }, (_, i) =>
          new Date(
            Date.parse("2026-12-30T22:00:00Z") + i * 900000,
          ).toISOString(),
        ),
      );
      assert.equal(
        r.candidates.at(-1).required_ends_at,
        d === 720 ? "2027-01-01T10:45:00.000Z" : "2026-12-31T21:50:00.000Z",
      );
    }
    check(
      "pure strict microsecond lead, all overlap relations, enclosing exceptions, unknown weeks, maximum buffer/year/week seams",
    );
    const live = await liveCalendarFromDatabase(f.db),
      base = live.vector(historicalBase);
    const starts = (...times) => referenceStarts(...times).map(live.instant);
    await install(f, c, base);
    await refresh(f, owner);
    const dates = (
      await f.db.query(
        "select to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+30,'YYYY-MM-DD') last,to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+31,'YYYY-MM-DD') beyond",
      )
    ).rows[0];
    ok(await rpc(f, owner, input(c, dates.last)), "inclusive 30-day horizon");
    assertError(
      await rpc(f, owner, input(c, dates.beyond)),
      400,
      "invalid_request",
    );
    assertError(
      await http(options, owner, input(c, dates.beyond)),
      400,
      "invalid_request",
      true,
    );
    check(
      "live database-clock horizon: 31 selectable dates, following day rejected at both boundaries",
    );

    // Bounded retrieval: fifty eligible people including full independent weeks.
    const bulk = await fixture(f, async (db) => {
      const ids = (
        await db.query(
          "insert into public.staff(id,shop_id,name,display_order,is_active,created_by,updated_by,created_at,updated_at) select gen_random_uuid(),$1,'Fictional bounded staff',2,true,$2,$2,clock_timestamp(),clock_timestamp() from generate_series(1,49) returning id",
          [c.shop.id, owner.id],
        )
      ).rows.map((r) => r.id);
      await db.query(
        "insert into public.staff_services(shop_id,staff_id,service_id) select $1,unnest($2::uuid[]),$3",
        [c.shop.id, ids, c.service],
      );
      await db.query(
        "insert into public.staff_weekly_hours(shop_id,staff_id,version,timezone,days,updated_by,updated_at) select $1,unnest($2::uuid[]),1,'Asia/Beirut',$3,$4,clock_timestamp()",
        [c.shop.id, ids, JSON.stringify(week(full, true)), owner.id],
      );
      return ids;
    });
    const q = input(c, base.date); // One original assignee + 49 = 50.
    let begin = Date.now();
    const fifty = ok(await rpc(f, owner, q), "50 eligible assignees");
    assert.equal(fifty.staff.length, 50);
    const maxPeople = [c.staff[0], ...bulk].map((id) => ({
      ...person(id, full),
      display_order: 0,
    }));
    const worst = await pure({
      date: "2026-10-24",
      d: 5,
      b: 0,
      shop: full,
      people: maxPeople,
    });
    assert.equal(worst.candidates.length, 100);
    assert.equal(worst.staff.length, 50);
    assert.deepEqual(
      worst.staff.map((s) => s.staff_id),
      maxPeople.map((p) => p.staff_id).sort(),
    );
    assert.equal(
      worst.candidates.reduce((n, c) => n + c.qualifying_staff_ids.length, 0),
      5000,
    );
    plans.push({
      case: "50 staff",
      elapsedMs: Date.now() - begin,
      returnedStaff: fifty.staff.length,
      pureFoldStarts: worst.candidates.length,
      pureFoldStaff: worst.staff.length,
      observedFitWitnesses: worst.candidates.reduce(
        (n, c) => n + c.qualifying_staff_ids.length,
        0,
      ),
      workProof:
        "Every one of the 50 by 100 loop pairs fits and is observed; sentinel/loop bounds separately inspected in source",
    });
    const extra = await fixture(f, async (db) => {
      const id = (
        await db.query(
          "insert into public.staff(shop_id,name,is_active,created_by,updated_by,created_at,updated_at) values($1,'Fictional fifty first',true,$2,$2,clock_timestamp(),clock_timestamp()) returning id",
          [c.shop.id, owner.id],
        )
      ).rows[0].id;
      await db.query(
        "insert into public.staff_services(shop_id,staff_id,service_id) values($1,$2,$3)",
        [c.shop.id, id, c.service],
      );
      return id;
    });
    assertError(await rpc(f, owner, q), 422, "preview_limit_exceeded");
    assertError(
      await http(options, owner, q),
      422,
      "preview_limit_exceeded",
      true,
    );
    ok(
      await http(options, owner, { ...q, staff_id: c.staff[0] }),
      "explicit-staff escape",
    );
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_services where shop_id=$1 and staff_id=any($2)",
        [c.shop.id, [...bulk, extra]],
      ),
    );
    check(
      "50/51 eligible staff sentinel and explicit-staff escape, measured bounded calculation",
    );

    const seed = async (ctx, n, first, staff = null) =>
      fixture(f, (db) =>
        db.query(
          `insert into public.${staff ? "staff_time_off" : "shop_closures"}(id,shop_id,${staff ? "staff_id," : ""}version,timezone,fields,starts_at,ends_at,resolution_version,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
      select gen_random_uuid(),$1,${staff ? "$5," : ""}1,'Asia/Beirut',jsonb_build_object('kind','timed','start_local',to_char(t at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI'),'end_local',to_char((t+interval '1 minute') at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI'),'start_offset',maw3ady_private.hours_offset(t),'end_offset',maw3ady_private.hours_offset(t+interval '1 minute'),'reason','PRIVATE_PREVIEW_REASON'),t,t+interval '1 minute',1,maw3ady_private.hours_offset(t),maw3ady_private.hours_offset(t+interval '1 minute'),$2,$2,clock_timestamp(),clock_timestamp()
      from (select $3::timestamptz+g*interval '1 minute' t from generate_series(0,$4::integer-1) g) x returning id`,
          [ctx.shop.id, ctx.owner.id, first, n, ...(staff ? [staff] : [])],
        ),
      );
    const dense = await seed(c, 1001, live.instant("2026-11-01T22:00:00Z"));
    assertError(await rpc(f, owner, q), 422, "preview_limit_exceeded");
    await fixture(f, (db) =>
      db.query(
        "update public.shop_closures set cancelled_at=clock_timestamp(),cancelled_by=$2 where id=$1",
        [dense.rows[0].id, owner.id],
      ),
    );
    ok(await http(options, owner, q), "1000 exceptions exact");
    await fixture(f, (db) =>
      db.query(
        "update public.shop_closures set cancelled_at=null,cancelled_by=null where id=$1",
        [dense.rows[0].id],
      ),
    );
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_services where shop_id=$1 and service_id=$2",
        [c.shop.id, c.service],
      ),
    );
    assert.deepEqual(
      ok(await rpc(f, owner, q), "zero assignees skips irrelevant density")
        .candidates,
      [],
    );
    await install(f, c, base);
    check(
      "1000/1001 overlapping-record sentinel, cancellation count, zero-assignee empty result despite dense closures",
    );
    await seed(c, 500, live.instant("2026-11-01T22:00:00Z"));
    const mixed = await seed(
      c,
      501,
      live.instant("2026-11-01T22:00:00Z"),
      c.staff[0],
    );
    assertError(await rpc(f, owner, q), 422, "preview_limit_exceeded");
    await fixture(f, (db) =>
      db.query(
        "update public.staff_time_off set cancelled_at=clock_timestamp(),cancelled_by=$2 where id=$1",
        [mixed.rows[0].id, owner.id],
      ),
    );
    ok(await rpc(f, owner, q), "500 closures plus 500 person exceptions");
    await seed(c, 1001, live.instant("2026-11-01T22:00:00Z"), c.staff[1]);
    ok(
      await rpc(f, owner, { ...q, staff_id: c.staff[0] }),
      "unselected/unassigned person exceptions do not count",
    );
    await install(f, c, base);
    check(
      "combined closure/time-off 1000/1001 sentinel and selected-person exception scope",
    );
    const otherOwner = await f.account(),
      other = await makeContext(f, reviewer, otherOwner);
    await seed(other, 20000, live.instant("2026-11-01T22:00:00Z"));
    const distant = new Date(
      Date.parse(live.monday) + 730 * 86400000,
    ).toISOString();
    await seed(c, 20000, distant);
    await seed(
      other,
      20000,
      live.instant("2026-11-01T22:00:00Z"),
      other.staff[0],
    );
    await seed(c, 20000, distant, c.staff[0]);
    await f.db.query("analyze public.shop_closures");
    await f.db.query("analyze public.staff_time_off");
    await refresh(f, owner);
    begin = Date.now();
    const large = ok(
      await rpc(f, owner, q),
      "large unrelated/out-of-range rows",
    );
    assert.deepEqual(
      large.candidates.map((c) => c.starts_at),
      starts("07:00", "07:15", "07:30"),
    );
    const plan = await fixture(f, async (db) => {
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      await db.query("set local role maw3ady_preview_read");
      try {
        return await db.query(
          "explain (analyze,buffers,format json) select starts_at,ends_at from public.shop_closures where shop_id=$1 and cancelled_at is null and tstzrange(starts_at,ends_at,'[)') && tstzrange($2,$3,'[)') limit 1001",
          [
            c.shop.id,
            live.instant("2026-11-01T22:00:00Z"),
            live.instant("2026-11-03T11:00:00Z"),
          ],
        );
      } finally {
        await db.query("reset role");
      }
    });
    const offPlan = await fixture(f, async (db) => {
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      await db.query("set local role maw3ady_preview_read");
      try {
        return await db.query(
          "explain (analyze,buffers,format json) select staff_id,starts_at,ends_at from public.staff_time_off where shop_id=$1 and staff_id=any($4::uuid[]) and cancelled_at is null and tstzrange(starts_at,ends_at,'[)') && tstzrange($2,$3,'[)') limit 1001",
          [
            c.shop.id,
            live.instant("2026-11-01T22:00:00Z"),
            live.instant("2026-11-03T11:00:00Z"),
            [c.staff[0]],
          ],
        );
      } finally {
        await db.query("reset role");
      }
    });
    plans.push({
      case: "80000 irrelevant records, both exception tables under preview role and RLS",
      elapsedMs: Date.now() - begin,
      plan: plan.rows[0]["QUERY PLAN"],
      timeOffPlan: offPlan.rows[0]["QUERY PLAN"],
    });
    assert(
      JSON.stringify(plan.rows).includes("Index"),
      "large-fixture overlap uses an index",
    );
    assert(Date.now() - begin < 10000);
    await install(f, c, base);
    check(
      "large foreign-tenant/out-of-range fixtures: indexed overlap plan and bounded response time",
    );

    // A real relation-lock wait makes the RPC's database timeout observable.
    const gate = await options.connect();
    let pending;
    try {
      await gate.query("begin");
      await gate.query(
        "lock table public.staff_time_off in access exclusive mode",
      );
      const pid = (await gate.query("select pg_backend_pid() v")).rows[0].v;
      begin = Date.now();
      pending = http(options, owner, q);
      const observed = await wait(
        async () =>
          (
            await f.db.query(
              "select pid,state,wait_event_type,query_start::text from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
              [pid],
            )
          ).rows[0],
        "database statement is blocked",
      );
      const denied = await pending;
      assertError(denied, 503, "preview_unavailable", true);
      const elapsedMs = Date.now() - begin;
      assert(
        elapsedMs >= 4500 && elapsedMs < 8500,
        "real five-second database timeout",
      );
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
            [pid],
          )
        ).rows[0].n,
        0,
      );
      barriers.push({
        kind: "statement_timeout",
        observed,
        elapsedMs,
        workEnded: true,
      });
    } finally {
      await gate.query("rollback");
      await pending?.catch(() => {});
      await gate.end();
    }
    check(
      "PostgREST hoisted five-second timeout cancels actual database work and maps to safe 503",
    );

    const cases = [
      [
        "duration",
        "update public.services set duration_minutes=60 where id=$1",
        [c.service],
        starts("07:00"),
      ],
      [
        "buffer",
        "update public.services set buffer_minutes=15 where id=$1",
        [c.service],
        starts("07:00", "07:15"),
      ],
      [
        "service lifecycle",
        "update public.services set is_active=false where id=$1",
        [c.service],
        "selection_unavailable",
      ],
      [
        "assignment",
        "delete from public.staff_services where shop_id=$1 and service_id=$2",
        [c.shop.id, c.service],
        [],
      ],
      [
        "staff lifecycle",
        "update public.staff set is_active=false where id=$1",
        [c.staff[0]],
        [],
      ],
      [
        "shop week",
        "update public.shop_weekly_hours set days=$2 where shop_id=$1",
        [c.shop.id, JSON.stringify(week({ 1: [["10:00", "11:00"]] }))],
        starts("08:00", "08:15", "08:30"),
      ],
      [
        "staff week",
        "update public.staff_weekly_hours set days=$2 where staff_id=$1",
        [c.staff[0], JSON.stringify(week({ 1: [["09:00", "09:30"]] }, true))],
        starts("07:00"),
      ],
      [
        "paired service and week",
        null,
        null,
        starts("07:00", "07:15", "07:30", "07:45", "08:00"),
      ],
    ];
    for (const [kind, sql, values, expected] of cases) {
      stage = "snapshot " + kind;
      await install(f, c, base);
      await refresh(f, owner);
      const g = await options.connect();
      let task;
      try {
        await g.query("begin");
        await g.query(
          "grant maw3ady_hours_command,maw3ady_staff_schedule_command to postgres with inherit true,set true",
        );
        await g.query(
          "lock table public.staff_time_off in access exclusive mode",
        );
        const pid = (await g.query("select pg_backend_pid() v")).rows[0].v;
        task = rpc(f, owner, q);
        const observed = await wait(
          async () =>
            (
              await f.db.query(
                "select pid,state,wait_event_type,query_start::text,clock_timestamp()::text observed_at from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
                [pid],
              )
            ).rows[0],
          kind,
        );
        if (sql) await g.query(sql, values);
        else {
          await g.query(
            "update public.services set duration_minutes=60 where id=$1",
            [c.service],
          );
          await g.query(
            "update public.shop_weekly_hours set days=$2 where shop_id=$1",
            [c.shop.id, JSON.stringify(week({ 1: [["09:00", "11:00"]] }))],
          );
        }
        await g.query(
          "revoke maw3ady_hours_command,maw3ady_staff_schedule_command from postgres",
        );
        await g.query("commit");
        assert.deepEqual(
          ok(await task, kind + " old snapshot").candidates.map(
            (c) => c.starts_at,
          ),
          starts("07:00", "07:15", "07:30"),
        );
        const next = await rpc(f, owner, q);
        if (typeof expected === "string") assertError(next, 404, expected);
        else
          assert.deepEqual(
            ok(next, kind + " new snapshot").candidates.map((c) => c.starts_at),
            expected,
          );
        barriers.push({
          kind,
          observed,
          oldSnapshot: true,
          nextSnapshot: true,
        });
      } finally {
        await g.query("rollback").catch(() => {});
        await task?.catch(() => {});
        await g.end();
      }
    }
    check(
      "observed service/buffer/lifecycle/assignment/both-week races and atomic paired change have no hybrid snapshot",
    );
    for (const kind of [
      "closure create",
      "closure correct",
      "closure cancel",
      "time off create",
      "time off correct",
      "time off cancel",
    ]) {
      stage = "snapshot " + kind;
      await install(f, c, base);
      await refresh(f, owner);
      const staff = kind.startsWith("time off") ? c.staff[0] : null,
        table = staff ? "staff_time_off" : "shop_closures";
      const beforeStarts = kind.endsWith("cancel")
        ? starts("07:00")
        : kind.endsWith("correct")
          ? starts("07:00", "07:15")
          : starts("07:00", "07:15", "07:30");
      let id;
      if (!kind.endsWith("create"))
        id = (
          await fixture(f, (db) =>
            insertPeriod(
              db,
              c,
              period(
                live.instant(
                  kind.endsWith("cancel")
                    ? "2026-11-02T07:30:00Z"
                    : "2026-11-02T07:45:00Z",
                ),
                live.instant("2026-11-02T08:00:00Z"),
              ),
              staff,
            ),
          )
        ).rows[0].id;
      const g = await options.connect();
      let task;
      try {
        await g.query("begin");
        await g.query(
          "grant maw3ady_hours_command,maw3ady_staff_schedule_command to postgres with inherit true,set true",
        );
        await g.query(
          "lock table public.staff_time_off in access exclusive mode",
        );
        const pid = (await g.query("select pg_backend_pid() v")).rows[0].v;
        task = rpc(f, owner, q);
        const observed = await wait(
          async () =>
            (
              await f.db.query(
                "select pid,wait_event_type,query_start::text from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
                [pid],
              )
            ).rows[0],
          kind,
        );
        if (kind.endsWith("create"))
          await insertPeriod(
            g,
            c,
            period(
              live.instant("2026-11-02T07:30:00Z"),
              live.instant("2026-11-02T08:00:00Z"),
            ),
            staff,
          );
        else if (kind.endsWith("cancel"))
          await g.query(
            `update public.${table} set cancelled_at=clock_timestamp(),cancelled_by=$2 where id=$1 and shop_id=$3`,
            [id, owner.id, c.shop.id],
          );
        else
          await g.query(
            `update public.${table} set starts_at=$3,fields=jsonb_set(fields,'{start_local}',to_jsonb($4::text)) where id=$1 and shop_id=$2`,
            [
              id,
              c.shop.id,
              live.instant("2026-11-02T07:30:00Z"),
              live.wall("2026-11-02T09:30"),
            ],
          );
        await g.query(
          "revoke maw3ady_hours_command,maw3ady_staff_schedule_command from postgres",
        );
        await g.query("commit");
        assert.deepEqual(
          ok(await task, kind + " old snapshot").candidates.map(
            (c) => c.starts_at,
          ),
          beforeStarts,
        );
        assert.deepEqual(
          ok(await rpc(f, owner, q), kind + " new snapshot").candidates.map(
            (c) => c.starts_at,
          ),
          kind.endsWith("cancel")
            ? starts("07:00", "07:15", "07:30")
            : starts("07:00"),
        );
        barriers.push({
          kind,
          observed,
          oldSnapshot: true,
          nextSnapshot: true,
        });
      } finally {
        await g.query("rollback").catch(() => {});
        await task?.catch(() => {});
        await g.end();
      }
    }
    check(
      "observed closure/time-off create/correct/cancel commits preserve one old snapshot and refresh reflects the new state",
    );

    for (const kind of [
      "membership",
      "shop",
      "unconfirmation",
      "session_not_after",
      "logout",
      "jwt_expiry",
    ]) {
      stage = "authority " + kind;
      await install(f, c, base);
      await refresh(f, owner);
      const claim = claims(owner.session),
        token = owner.session.access_token;
      const original = (
        await f.db.query(
          "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
          [owner.id, claim.session_id],
        )
      ).rows[0];
      assert(original.confirmed && original.email === owner.email);
      const restore = async () => {
        if (kind === "membership")
          await f.db.query(
            "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
            [c.shop.id, owner.id],
          );
        if (kind === "shop")
          await f.db.query(
            "update public.shops set status='active' where id=$1",
            [c.shop.id],
          );
        if (kind === "unconfirmation")
          await f.db.query(
            "update auth.users set email_confirmed_at=$2 where id=$1 and email=$3",
            [owner.id, original.confirmed, owner.email],
          );
        if (kind === "session_not_after")
          await f.db.query(
            "update auth.sessions set not_after=$3 where id=$1 and user_id=$2",
            [claim.session_id, owner.id, original.not_after],
          );
        if (["logout", "jwt_expiry"].includes(kind))
          owner.session = await f.login(owner);
      };
      const change = async (db) => {
        if (kind === "membership")
          await db.query(
            "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
            [c.shop.id, owner.id],
          );
        if (kind === "shop")
          await db.query(
            "update public.shops set status='suspended' where id=$1",
            [c.shop.id],
          );
        if (kind === "unconfirmation")
          await db.query(
            "update auth.users set email_confirmed_at=null where id=$1 and email=$2",
            [owner.id, owner.email],
          );
      };
      const g = await options.connect();
      let task;
      try {
        // A genuine exp claim is never edited. Wait on observed database time,
        // outside a transaction, then cross the deadline behind an observed gate.
        if (kind === "jwt_expiry")
          await wait(
            async () =>
              (
                await f.db.query(
                  "select extract(epoch from clock_timestamp()) >= $1-2.5 v",
                  [claim.exp],
                )
              ).rows[0].v,
            "real JWT approaches expiry",
            160000,
          );
        if (kind === "session_not_after")
          await f.db.query(
            "update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1 and user_id=$2",
            [claim.session_id, owner.id],
          );
        await g.query("begin");
        await g.query(
          "lock table public.staff_time_off in access exclusive mode",
        );
        const pid = (await g.query("select pg_backend_pid() v")).rows[0].v;
        task = rpc(f, owner, q);
        const observed = await wait(
          async () =>
            (
              await f.db.query(
                "select pid,wait_event_type,query_start::text,clock_timestamp()::text observed_at from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
                [pid],
              )
            ).rows[0],
          kind,
        );
        await change(g);
        if (kind === "logout") {
          const r = await f.request("/auth/v1/logout?scope=local", {
            method: "POST",
            token,
          });
          assert.equal(r.status, 204);
        }
        let expiry;
        if (kind === "jwt_expiry")
          expiry = await wait(async () => {
            const r = (
              await f.db.query(
                "select clock_timestamp()::text observed_at,extract(epoch from clock_timestamp()) >= $1 expired",
                [claim.exp],
              )
            ).rows[0];
            return r.expired ? r : false;
          }, "genuine JWT is expired");
        if (kind === "session_not_after")
          expiry = await wait(async () => {
            const r = (
              await f.db.query(
                "select clock_timestamp()::text observed_at,clock_timestamp()>=not_after expired from auth.sessions where id=$1 and user_id=$2",
                [claim.session_id, owner.id],
              )
            ).rows[0];
            return r.expired ? r : false;
          }, "real session deadline crossed");
        await g.query("commit");
        assert.deepEqual(
          ok(await task, "already-authorized " + kind).candidates.map(
            (c) => c.starts_at,
          ),
          starts("07:00", "07:15", "07:30"),
        );
        const next = await rpc(f, owner, q),
          status = ["membership", "shop"].includes(kind) ? 403 : 401;
        assert.equal(next.status, status);
        assert(!next.data.candidates);
        assertError(
          await http(options, owner, q),
          status,
          status === 403 ? "preview_denied" : "authentication_required",
          true,
        );
        assert.equal(owner.session.access_token, token);
        barriers.push({
          kind,
          observed,
          expiry,
          authorizedSnapshotMayFinish: true,
          committedBeforeNextSnapshotDenied: true,
          unchangedBearer: true,
        });
      } finally {
        await g.query("rollback").catch(() => {});
        await task?.catch(() => {});
        await g.end();
        await restore();
        if (["unconfirmation", "session_not_after"].includes(kind))
          assert.deepEqual(
            (
              await f.db.query(
                "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
                [owner.id, claim.session_id],
              )
            ).rows[0],
            original,
          );
      }
    }
    check(
      "observed membership/shop/Auth/session/JWT timing: authorized stale response allowed, next snapshot denies, exact fixture restoration",
    );
    const repeatable = await options.connect();
    try {
      await repeatable.query("begin isolation level repeatable read");
      await repeatable.query("select count(*) from public.shops");
      await repeatable.query("set local role authenticated");
      await repeatable.query(
        "select set_config('request.jwt.claims',$1,true),set_config('request.headers',$2,true)",
        [
          JSON.stringify(claims(owner.session)),
          JSON.stringify({
            "x-maw3ady-calendar": await cal.calendarProof(q.local_date),
          }),
        ],
      );
      const refused = (
        await repeatable.query("select public.owner_schedule_fit($1::json) v", [
          JSON.stringify(q),
        ])
      ).rows[0].v;
      assert.deepEqual(refused, { error: { code: "preview_unavailable" } });
    } finally {
      await repeatable.query("rollback");
      await repeatable.end();
    }
    check(
      "direct SQL entrypoint rejects an older repeatable-read transaction snapshot",
    );
    await install(f, c, base);
    return {
      checks,
      barriers,
      plans,
      observations,
      liveCalendar: live.evidence,
      at: new Date().toISOString(),
    };
  } catch (e) {
    await fs.writeFile(
      path.join(options.artifactDir, "availability-boundaries-progress.json"),
      JSON.stringify({ checks, barriers, plans, observations }, null, 2),
    );
    await diagnostic(options, "boundaries", stage, checks, f, e);
    throw e;
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
