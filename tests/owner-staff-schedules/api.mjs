import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import {
  fixtureCleanup,
  closeFixtureClient,
} from "../owner-staff/fixture-cleanup.mjs";
import { formatInTimeZone } from "date-fns-tz";
import { adminFixture } from "../admin/acceptance.mjs";
import {
  reviewActor,
  reviewApplication,
  assertProjection,
} from "../shop-review/acceptance.mjs";
import {
  approvedServiceShop,
  ok,
  denied,
  sampleService,
} from "../services/api.mjs";
import { scheduleTables, scheduleRpcs } from "./acceptance.mjs";
import {
  modules,
  makeStaff,
  snapshot,
  operations,
  fixtureQuery,
  claims,
} from "./fixtures.mjs";

export async function run(options) {
  const hostedPending = [];
  const f = await adminFixture(options),
    { p, cal } = await modules(),
    o = operations(f),
    checks = [];
  let stage = "setup",
    primaryFailure;
  const ownedShopIds = [];
  const retainedScheduleState = async (excluded = []) => {
    const state = {};
    for (const table of scheduleTables)
      state[table] = (
        await f.db.query(
          `select to_jsonb(t) data from ${table} t where not (shop_id=any($1::uuid[])) order by to_jsonb(t)::text`,
          [excluded],
        )
      ).rows;
    state.audit = (
      await f.db.query(
        "select to_jsonb(a) data from public.audit_log a where action in ('staff.hours_replaced','staff.time_off_created','staff.time_off_corrected','staff.time_off_cancelled') and not (entity_id=any($1::uuid[])) order by to_jsonb(a)::text",
        [excluded],
      )
    ).rows;
    return state;
  };
  const check = (s) => {
    checks.push(s);
    stage = s;
    console.log("Staff schedules API: " + s);
  };
  const refresh = async (a) => {
    if (claims(a.session).exp * 1000 < Date.now() + 25000)
      a.session = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: a.session.refresh_token },
          }),
          "refresh existing fixture assurance",
        ),
      );
  };
  try {
    const retainedBefore = await retainedScheduleState();
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner),
      second = await approvedServiceShop(f, reviewer, owner),
      other = await approvedServiceShop(f, reviewer, foreign);
    ownedShopIds.push(shop.id, second.id, other.id);
    const id = await makeStaff(f, owner, shop),
      sibling = await makeStaff(f, owner, shop),
      secondId = await makeStaff(f, owner, second),
      otherId = await makeStaff(f, foreign, other);
    const today = (
      await f.db.query(
        "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') value",
      )
    ).rows[0].value;
    const provenance = {
      at: new Date().toISOString(),
      today,
      node: process.versions.node,
      icu: process.versions.icu,
      tz: process.versions.tz,
      postgres: (await f.db.query("select version() value")).rows[0].value,
    };
    const day = (delta = 2, count = 1, reason = null) => ({
      kind: "all_day",
      start_date: cal.calendarAdd(today, delta),
      end_date: cal.calendarAdd(today, delta + count - 1),
      reason,
    });
    const timed = (a, b) => ({
      kind: "timed",
      start_local: formatInTimeZone(a, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
      end_local: formatInTimeZone(b, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
      start_offset: formatInTimeZone(a, "Asia/Beirut", "xxx"),
      end_offset: formatInTimeZone(b, "Asia/Beirut", "xxx"),
      reason: null,
    });
    const list = (a = owner, s = shop, person = id, extra = {}) =>
      o.list(a, s, person, today, cal.calendarAdd(today, 365), extra);
    const unchanged = async (before) =>
      assert.deepEqual(
        await snapshot(f, shop),
        before,
        "complete persisted snapshot unchanged",
      );
    const identities = async () =>
      (
        await f.db.query(
          "select (select count(*)::int from auth.users) users,(select count(*)::int from auth.sessions) sessions,(select count(*)::int from public.shop_members) memberships",
        )
      ).rows[0];
    const identitiesBefore = await identities();
    let before = await snapshot(f, shop);
    const empty = ok(await o.week(owner, shop, id), "virtual independent week");
    assertProjection(p.weeklySchema, empty, "week projection");
    assert.equal(empty.weekly_hours.version, 0);
    assert.deepEqual(empty.weekly_hours.days, p.emptyWeek());
    assert.equal(empty.context.staff.is_active, false);
    assert.equal(empty.context.access.can_write, true);
    await unchanged(before);
    denied(
      await o.save(owner, shop, id, p.emptyWeek()),
      409,
      "schedule_unchanged",
    );
    await unchanged(before);
    const days = p.emptyWeek();
    days[0] = {
      weekday: 0,
      state: "working",
      intervals: [
        { start: "01:00", end: "02:07" },
        { start: "00:00", end: "01:00" },
      ],
    };
    days[1] = { weekday: 1, state: "non_working", intervals: [] };
    days[6] = {
      weekday: 6,
      state: "working",
      intervals: [{ start: "22:19", end: "24:00" }],
    };
    const weekKey = randomUUID(),
      first = ok(
        await o.save(owner, shop, id, days, 0, weekKey),
        "inactive staff week",
      );
    assertProjection(p.receiptSchema, first, "week receipt");
    assert.deepEqual(
      ok(await o.week(owner, shop, id), "normalized week").weekly_hours.days,
      p.daysSchema.parse(days),
    );
    before = await snapshot(f, shop);
    assert.deepEqual(
      ok(
        await o.save(owner, shop, id, p.daysSchema.parse(days), 0, weekKey),
        "canonical exact replay",
      ),
      { ...first, replayed: true },
    );
    denied(
      await o.save(owner, shop, id, p.emptyWeek(), 0),
      409,
      "schedule_changed",
    );
    denied(await o.save(owner, shop, id, days, 1), 409, "schedule_unchanged");
    denied(
      await o.save(owner, shop, sibling, days, 0, weekKey),
      409,
      "schedule_key_reused",
    );
    denied(
      await o.save(owner, second, secondId, days, 0, weekKey),
      409,
      "schedule_key_reused",
    );
    for (const bad of [
      null,
      [],
      days.slice(1),
      [...days].reverse(),
      days.map((d, i) => (i ? d : { ...d, state: "open" })),
      days.map((d, i) =>
        i ? d : { ...d, intervals: [{ start: "24:00", end: "24:00" }] },
      ),
      days.map((d, i) =>
        i ? d : { ...d, intervals: [{ start: "22:00", end: "02:00" }] },
      ),
      days.map((d, i) =>
        i
          ? d
          : {
              ...d,
              intervals: [
                { start: "09:00", end: "12:00" },
                { start: "11:59", end: "13:00" },
              ],
            },
      ),
      days.map((d, i) =>
        i
          ? d
          : {
              ...d,
              intervals: Array.from({ length: 4 }, (_, n) => ({
                start: `0${n}:00`,
                end: `0${n + 1}:00`,
              })),
            },
      ),
    ])
      denied(
        await o.save(owner, shop, id, bad, 1),
        400,
        "invalid_staff_schedule_request",
      );
    const raw = {
      operation: "replace_week",
      request_id: randomUUID(),
      shop_id: shop.id,
      staff_id: id,
      expected_version: 1,
      days: p.emptyWeek(),
    };
    for (const extra of [
      { actor_user_id: owner.id },
      { catalog_version: 1 },
      { timezone: "Asia/Beirut" },
      { is_active: true },
      { expected_version: 1.1 },
      { expected_version: 2147483648 },
      { staff_id: id.toUpperCase() },
      { request_id: " " + raw.request_id },
      { operation: "unknown" },
    ])
      denied(
        await o.send(owner, { ...raw, ...extra }),
        400,
        "invalid_staff_schedule_request",
      );
    await unchanged(before);
    assert.equal(
      ok(await o.week(owner, shop, sibling), "sibling independent").weekly_hours
        .version,
      0,
    );
    assert.deepEqual(
      await identities(),
      identitiesBefore,
      "schedule configuration grants no account or membership",
    );
    check(
      "virtual GET without insert; inactive independent whole-week normalization, split week boundary, strict inputs, no-ops/conflicts, no account grants and canonical actor/request replay",
    );
    const three = p.emptyWeek();
    three[3] = {
      weekday: 3,
      state: "working",
      intervals: [
        { start: "00:00", end: "01:00" },
        { start: "02:00", end: "03:00" },
        { start: "04:00", end: "24:00" },
      ],
    };
    ok(
      await o.save(owner, shop, sibling, three),
      "three explicit intervals accepted",
    );
    const full = p.emptyWeek();
    full[3] = {
      weekday: 3,
      state: "working",
      intervals: [{ start: "00:00", end: "24:00" }],
    };
    ok(
      await o.save(owner, shop, sibling, full, 1),
      "full day explicit endpoints",
    );
    ok(
      await o.save(owner, shop, sibling, p.emptyWeek(), 2),
      "return to unconfigured",
    );
    assert.equal(
      ok(await o.week(owner, shop, sibling), "persisted unknown week")
        .weekly_hours.version,
      3,
    );

    const key = randomUUID(),
      fields = day(10, 2, "  Fictional private reason  ");
    f.secrets.push("Fictional private reason", "Corrected private");
    const initial = ok(
      await o.create(owner, shop, id, fields, key),
      "all-day creation",
    );
    assertProjection(p.receiptSchema, initial, "time-off receipt");
    const d = ok(
      await o.detail(owner, shop, id, initial.time_off_id),
      "time-off detail",
    );
    assertProjection(p.detailSchema, d, "detail projection");
    assert.equal(d.time_off.reason, "Fictional private reason");
    assert.equal(
      Date.parse(d.time_off.starts_at),
      Date.parse(cal.dayBoundary(fields.start_date)),
    );
    assert.equal(
      Date.parse(d.time_off.ends_at),
      Date.parse(cal.dayBoundary(cal.calendarAdd(fields.end_date, 1))),
    );
    const overlap = ok(
        await o.create(owner, shop, id, day(11, 2)),
        "overlap allowed",
      ),
      adjacent = ok(
        await o.create(owner, shop, id, day(13)),
        "adjacent allowed",
      );
    ok(
      await o.create(owner, shop, sibling, day(10, 2)),
      "same bounds other staff",
    );
    before = await snapshot(f, shop);
    denied(
      await o.create(owner, shop, id, day(10, 2, "Different reason")),
      409,
      "time_off_duplicate",
    );
    denied(
      await o.create(
        owner,
        shop,
        id,
        timed(Date.parse(d.time_off.starts_at), Date.parse(d.time_off.ends_at)),
      ),
      409,
      "time_off_duplicate",
    );
    for (const invalid of [
      day(0),
      day(-1),
      day(2, 32),
      day(367),
      day(366, 2),
      { ...day(2), start_date: "2026-02-30" },
      { ...day(2), start_date: "2100-01-01" },
      { ...day(2), reason: "a\nb" },
      { ...day(2), reason: "\u0080" },
      { ...day(2), reason: "x".repeat(201) },
      { ...day(2), is_paid: true },
      { ...day(2), reason: 3 },
    ])
      denied(
        await o.create(owner, shop, id, invalid),
        400,
        "invalid_staff_schedule_request",
      );
    const instant =
      Date.parse(cal.dayBoundary(cal.calendarAdd(today, 40))) + 3600000;
    for (const [a, b] of [
      [instant, instant],
      [instant, instant - 60000],
      [instant, instant + 168 * 3600000 + 60000],
    ])
      denied(
        await o.create(owner, shop, id, timed(a, b)),
        400,
        "invalid_staff_schedule_request",
      );
    for (const extra of [
      { start_local: cal.calendarAdd(today, 40) + "T24:00" },
      { start_offset: "+15:00" },
      { start_offset: "+14:01" },
      { start_local: cal.calendarAdd(today, 40) + "T10:00:00" },
    ])
      denied(
        await o.create(owner, shop, id, {
          ...timed(instant, instant + 60000),
          ...extra,
        }),
        400,
        "invalid_staff_schedule_request",
      );
    await unchanged(before);
    ok(await o.create(owner, shop, id, day(366)), "366-day boundary");
    ok(await o.create(owner, shop, id, day(50, 31)), "31 inclusive dates");
    ok(
      await o.create(owner, shop, id, timed(instant, instant + 60000)),
      "one minute",
    );
    ok(
      await o.create(
        owner,
        shop,
        id,
        timed(instant + 120000, instant + 120000 + 168 * 3600000),
      ),
      "168 elapsed hours",
    );
    const correctionKey = randomUUID(),
      correction = ok(
        await o.correct(
          owner,
          shop,
          id,
          initial.time_off_id,
          1,
          day(15, 1, "Corrected private"),
          correctionKey,
        ),
        "correction",
      ),
      cancelKey = randomUUID(),
      cancellation = ok(
        await o.cancel(owner, shop, id, initial.time_off_id, 2, cancelKey),
        "cancel",
      );
    assert.equal(correction.version, 2);
    assert.equal(cancellation.version, 3);
    before = await snapshot(f, shop);
    denied(
      await o.cancel(owner, shop, id, initial.time_off_id, 2),
      409,
      "schedule_changed",
    );
    denied(
      await o.cancel(owner, shop, id, initial.time_off_id, 3),
      409,
      "time_off_cancelled",
    );
    denied(
      await o.correct(owner, shop, id, initial.time_off_id, 3, day(16)),
      409,
      "time_off_cancelled",
    );
    assert.deepEqual(
      ok(
        await o.create(owner, shop, id, fields, key),
        "create replay after correction/cancel",
      ),
      { ...initial, replayed: true },
    );
    assert.deepEqual(
      ok(
        await o.correct(
          owner,
          shop,
          id,
          initial.time_off_id,
          1,
          day(15, 1, "Corrected private"),
          correctionKey,
        ),
        "correction replay",
      ),
      { ...correction, replayed: true },
    );
    assert.deepEqual(
      ok(
        await o.cancel(owner, shop, id, initial.time_off_id, 2, cancelKey),
        "cancel replay",
      ),
      { ...cancellation, replayed: true },
    );
    await unchanged(before);
    const pg1 = ok(
        await list(owner, shop, id, { page_size: 1, filter: "all" }),
        "page one",
      ),
      pg2 = ok(
        await list(owner, shop, id, {
          page_size: 1,
          filter: "all",
          cursor: pg1.next_cursor,
        }),
        "page two",
      ),
      cancelled = ok(
        await list(owner, shop, id, { filter: "cancelled" }),
        "cancelled list",
      );
    for (const data of [pg1, pg2, cancelled]) {
      assertProjection(p.listSchema, data, "strict list");
      assert(!JSON.stringify(data.items).includes('"reason"'));
      assert(!JSON.stringify(data).includes("Corrected private"));
    }
    assert.notEqual(pg1.items[0].time_off_id, pg2.items[0].time_off_id);
    assert(cancelled.items.some((t) => t.time_off_id === initial.time_off_id));
    for (const extra of [
      { filter: null },
      { page_size: null },
      { page_size: 51 },
      { from_date: today, through_date: cal.calendarAdd(today, 366) },
      {
        cursor: {
          starts_at: "2026-02-30T00:00:00Z",
          time_off_id: overlap.time_off_id,
        },
      },
      {
        cursor: {
          starts_at: "2026-01-01T24:00:00Z",
          time_off_id: overlap.time_off_id,
        },
      },
      {
        cursor: {
          starts_at: "2026-01-01T00:00:00.1234567Z",
          time_off_id: overlap.time_off_id,
        },
      },
      {
        cursor: {
          starts_at: "2026-01-01T00:00:00+00:00",
          time_off_id: overlap.time_off_id,
        },
      },
    ])
      denied(
        await list(owner, shop, id, extra),
        400,
        "invalid_staff_schedule_request",
      );
    const exactWindow = ok(
      await o.list(
        owner,
        shop,
        id,
        cal.calendarAdd(today, 12),
        cal.calendarAdd(today, 12),
      ),
      "half-open overlap window",
    );
    assert(
      exactWindow.items.some((t) => t.time_off_id === overlap.time_off_id),
    );
    assert(
      !exactWindow.items.some((t) => t.time_off_id === adjacent.time_off_id),
    );
    check(
      "future-only all-day/timed bounds, UTC facts, private detail/list, staff-specific duplicate versus overlap rules, correction/cancellation/replay and strict keyset windows",
    );
    const reasonOnly = ok(
      await o.correct(
        owner,
        shop,
        id,
        overlap.time_off_id,
        1,
        day(11, 2, "Reason only"),
      ),
      "reason-only correction",
    );
    const reasonHistory = (
      await f.db.query(
        "select before_state,after_state from maw3ady_private.staff_time_off_history where time_off_id=$1 and version=$2",
        [overlap.time_off_id, reasonOnly.version],
      )
    ).rows[0];
    assert.equal(
      reasonHistory.before_state.starts_at,
      reasonHistory.after_state.starts_at,
    );
    assert.equal(
      reasonHistory.before_state.ends_at,
      reasonHistory.after_state.ends_at,
    );
    const adjacentStart = Date.parse(
      cal.dayBoundary(cal.calendarAdd(today, 13)),
    );
    ok(
      await o.correct(
        owner,
        shop,
        id,
        adjacent.time_off_id,
        1,
        timed(adjacentStart, adjacentStart + 3600000),
      ),
      "kind correction with complete replacement",
    );

    const transitions = [];
    for (let n = 1; n <= 366; n++) {
      const date = cal.calendarAdd(today, n),
        h =
          (Date.parse(cal.dayBoundary(cal.calendarAdd(date, 1))) -
            Date.parse(cal.dayBoundary(date))) /
          3600000;
      if (h !== 24) transitions.push({ date, hours: h });
    }
    await refresh(owner);
    for (const t of transitions) {
      const r = ok(
        await o.create(owner, shop, id, {
          kind: "all_day",
          start_date: t.date,
          end_date: t.date,
          reason: null,
        }),
        "future DST day",
      );
      const detail = ok(
        await o.detail(owner, shop, id, r.time_off_id),
        "future DST stored",
      ).time_off;
      assert.equal(
        (Date.parse(detail.ends_at) - Date.parse(detail.starts_at)) / 3600000,
        t.hours,
      );
      if (t.hours === 25) {
        const choices = cal.timeChoices(t.date + "T23:30");
        assert.equal(choices.length, 2);
        ok(
          await o.create(owner, shop, id, {
            kind: "timed",
            start_local: t.date + "T23:30",
            end_local: t.date + "T23:15",
            start_offset: choices[0].offset,
            end_offset: choices[1].offset,
            reason: null,
          }),
          "fold reverse wall labels real future interval",
        );
      } else
        for (const offset of ["+02:00", "+03:00"])
          denied(
            await o.create(owner, shop, id, {
              kind: "timed",
              start_local: t.date + "T00:30",
              end_local: t.date + "T02:30",
              start_offset: offset,
              end_offset: "+03:00",
              reason: null,
            }),
            400,
            "invalid_local_time",
          );
    }
    assert(
      transitions.some((t) => t.hours === 23) &&
        transitions.some((t) => t.hours === 25),
    );
    provenance.futureTransitions = transitions;
    const processZones = [];
    for (const TZ of ["UTC", "America/New_York", "Asia/Tokyo"]) {
      const result = await promisify(execFile)(
        process.execPath,
        [fileURLToPath(new URL("./calendar-probe.mjs", import.meta.url))],
        { env: { ...process.env, TZ }, timeout: 30000 },
      );
      processZones.push({ TZ, result: JSON.parse(result.stdout) });
    }
    assert.deepEqual(processZones[1].result, processZones[0].result);
    assert.deepEqual(processZones[2].result, processZones[0].result);
    for (const [day, utc] of processZones[0].result.days) {
      await f.db.query("begin");
      try {
        await f.db.query(
          "grant maw3ady_hours_read to postgres with inherit true,set true",
        );
        assert.equal(
          (
            await f.db.query(
              "select maw3ady_private.hours_day_boundary($1) value",
              [day],
            )
          ).rows[0].value.toISOString(),
          new Date(utc).toISOString(),
        );
      } finally {
        await f.db.query("rollback");
      }
    }
    provenance.processZoneChecks = processZones.map(({ TZ }) => TZ);
    await refresh(owner);
    assert.equal(
      ok(
        await o.list(owner, shop, id, "2099-12-31", "2099-12-31"),
        "derived 2100 read boundary",
      ).items.length,
      0,
    );
    check(
      "current Node/ICU/tz and PostgreSQL provenance; genuine future DST calendar days, gap rejection and explicit fold choices without weakened dates",
    );

    await refresh(owner);
    await refresh(foreign);
    await refresh(reviewer);
    const deniedAll = async (a, s, person, status, message) => {
      for (const call of [
        () => o.week(a, s, person),
        () => list(a, s, person),
        () => o.detail(a, s, person, initial.time_off_id),
        () => o.save(a, s, person, days, 0, weekKey),
        () => o.create(a, s, person, fields, key),
        () =>
          o.correct(
            a,
            s,
            person,
            initial.time_off_id,
            1,
            day(15, 1, "Corrected private"),
            correctionKey,
          ),
        () => o.cancel(a, s, person, initial.time_off_id, 2, cancelKey),
      ])
        denied(await call(), status, message);
    };
    before = await snapshot(f, shop);
    await deniedAll(foreign, shop, id, 404, "staff_schedule_unavailable");
    await deniedAll(reviewer, shop, id, 404, "staff_schedule_unavailable");
    await deniedAll(owner, other, otherId, 404, "staff_schedule_unavailable");
    await deniedAll(owner, second, id, 404, "staff_schedule_unavailable");
    denied(
      await o.detail(owner, shop, sibling, overlap.time_off_id),
      404,
      "staff_schedule_unavailable",
    );
    for (const patch of [
      "role='manager'",
      "role='staff'",
      "is_active=false",
      "accepted_at=null",
    ]) {
      const originalMember = (
        await f.db.query(
          "select role,is_active,accepted_at::text accepted_at from public.shop_members where shop_id=$1 and user_id=$2",
          [shop.id, owner.id],
        )
      ).rows[0];
      try {
        await f.db.query(
          `update public.shop_members set ${patch} where shop_id=$1 and user_id=$2`,
          [shop.id, owner.id],
        );
        await deniedAll(owner, shop, id, 404, "staff_schedule_unavailable");
      } finally {
        await f.db.query(
          "update public.shop_members set role=$3,is_active=$4,accepted_at=$5 where shop_id=$1 and user_id=$2",
          [
            shop.id,
            owner.id,
            originalMember.role,
            originalMember.is_active,
            originalMember.accepted_at,
          ],
        );
      }
    }
    const attribution = (
      await f.db.query(
        "select approved_at::text approved_at,approved_by from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0];
    for (const patch of [
      "status='suspended'",
      "deleted_at=clock_timestamp()",
      "approved_at=approved_at+interval '1 second'",
      "approved_by=null",
    ]) {
      try {
        await f.db.query(`update public.shops set ${patch} where id=$1`, [
          shop.id,
        ]);
        await deniedAll(owner, shop, id, 404, "staff_schedule_unavailable");
      } finally {
        await f.db.query(
          "update public.shops set status='active',deleted_at=null,approved_at=$2,approved_by=$3 where id=$1",
          [shop.id, attribution.approved_at, attribution.approved_by],
        );
      }
    }
    await options.providerUser(owner, "ban");
    try {
      await deniedAll(owner, shop, id, 403, "not_authorized");
    } finally {
      await options.providerUser(owner, "unban");
    }
    const deleted = await f.account(),
      deletedShop = await approvedServiceShop(f, reviewer, deleted),
      deletedId = await makeStaff(f, deleted, deletedShop);
    ownedShopIds.push(deletedShop.id);
    await options.providerUser(deleted, "soft_delete");
    await deniedAll(deleted, deletedShop, deletedId, 403, "not_authorized");
    const pending = await reviewApplication(f, owner);
    ownedShopIds.push(pending.id);
    await deniedAll(owner, pending, id, 404, "staff_schedule_unavailable");
    await unchanged(before);
    for (const table of scheduleTables.map((t) => t.split(".")[1]))
      for (const session of [null, owner.session, foreign.session])
        for (const method of ["GET", "POST", "PATCH", "DELETE"])
          assert(
            (
              await f.request("/rest/v1/" + table, {
                token: session?.access_token,
                method,
                ...(["POST", "PATCH"].includes(method)
                  ? { body: { shop_id: shop.id, staff_id: id } }
                  : {}),
              })
            ).status >= 400,
          );
    for (const name of scheduleRpcs)
      assert((await f.rpc(null, name, {})).status >= 400);
    for (const name of [
      "staff_schedule_context",
      "staff_schedule_days",
      "staff_schedule_time_off_snapshot",
      "book_appointment",
      "available_slots",
      "publish_shop",
    ])
      assert.equal((await f.rpc(owner.session, name, {})).status, 404);
    assert((await f.request("/auth/v1/signup", { body: {} })).status >= 400);
    check(
      "all schedule capabilities and replay deny cross-shop/staff/admin/delegated/approval/account anomalies; direct DML, helper access and excluded public/booking surfaces remain closed",
    );

    const catalog = async (change) =>
      ok(
        await f.rpc(owner.session, "change_owner_staff", {
          request_id: randomUUID(),
          shop_id: shop.id,
          staff_id: id,
          expected_version: ok(
            await f.rpc(owner.session, "owner_staff_detail", {
              shop_id: shop.id,
              staff_id: id,
            }),
            "catalog current",
          ).staff.version,
          change,
        }),
        "catalog change",
      );
    const scheduleFacts = async () =>
      Object.fromEntries(
        Object.entries(await snapshot(f, shop)).filter(([k]) =>
          scheduleTables.includes(k),
        ),
      );
    let retained = await scheduleFacts();
    await catalog({ operation: "set_active", is_active: true });
    await catalog({ operation: "set_active", is_active: false });
    await catalog({ operation: "set_active", is_active: true });
    assert.deepEqual(await scheduleFacts(), retained);
    const shopWeek = p.emptyWeek().map((d) => ({ ...d, state: "closed" }));
    const shopHoursKey = randomUUID(),
      shopHours = ok(
        await f.rpc(owner.session, "replace_owner_shop_hours", {
          request_id: shopHoursKey,
          shop_id: shop.id,
          expected_version: 0,
          days: shopWeek,
        }),
        "shop closed independently",
      );
    assert.deepEqual(await scheduleFacts(), retained);
    assert.deepEqual(
      ok(await o.week(owner, shop, id), "outside-shop retained").weekly_hours
        .days,
      p.daysSchema.parse(days),
    );
    ok(
      await f.rpc(owner.session, "create_owner_shop_closure", {
        request_id: randomUUID(),
        shop_id: shop.id,
        fields: day(11, 2),
      }),
      "shop closure may match staff bounds",
    );
    assert.deepEqual(await scheduleFacts(), retained);
    const svc = ok(
      await f.rpc(owner.session, "create_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        fields: sampleService({
          name: "Fictional schedule regression service",
        }),
      }),
      "service regression create",
    );
    await catalog({
      operation: "update",
      fields: { name: "Fictional renamed schedule staff", display_order: 0 },
      service_ids: [svc.service_id],
    });
    ok(
      await f.rpc(owner.session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: svc.service_id,
        expected_version: 1,
        change: { operation: "set_active", is_active: true },
      }),
      "service activate",
    );
    assert.equal(
      ok(
        await f.rpc(owner.session, "owner_staff_detail", {
          shop_id: shop.id,
          staff_id: id,
        }),
        "eligibility regression",
      ).staff.assignments[0].catalog_eligible,
      true,
    );
    ok(
      await f.rpc(owner.session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: svc.service_id,
        expected_version: 2,
        change: { operation: "archive" },
      }),
      "service archive",
    );
    assert.deepEqual(await scheduleFacts(), retained);
    await catalog({ operation: "archive" });
    assert.deepEqual(await scheduleFacts(), retained);
    const archived = ok(await o.week(owner, shop, id), "archived reads");
    assert.equal(archived.context.access.reason, "staff_archived");
    for (const call of [
      () => o.save(owner, shop, id, p.emptyWeek(), 1),
      () => o.create(owner, shop, id, day(89)),
      () => o.correct(owner, shop, id, overlap.time_off_id, 1, day(90)),
      () => o.cancel(owner, shop, id, overlap.time_off_id, 1),
    ])
      denied(await call(), 409, "staff_archived");
    before = await snapshot(f, shop);
    assert.deepEqual(
      ok(
        await o.save(owner, shop, id, days, 0, weekKey),
        "archived week replay",
      ),
      { ...first, replayed: true },
    );
    assert.deepEqual(
      ok(
        await o.create(owner, shop, id, fields, key),
        "archived time off replay",
      ),
      { ...initial, replayed: true },
    );
    await unchanged(before);
    const replacement = await makeStaff(
      f,
      owner,
      shop,
      "Fictional renamed schedule staff",
    );
    assert.equal(
      ok(await o.week(owner, shop, replacement), "same name independent")
        .weekly_hours.version,
      0,
    );
    assert.equal(
      ok(await list(owner, shop, replacement), "same name empty time off").items
        .length,
      0,
    );
    const catalogVersion = ok(
      await f.rpc(owner.session, "owner_staff_detail", {
        shop_id: shop.id,
        staff_id: replacement,
      }),
      "version before week",
    ).staff.version;
    ok(await o.save(owner, shop, replacement, days), "replacement week");
    assert.equal(
      ok(
        await f.rpc(owner.session, "owner_staff_detail", {
          shop_id: shop.id,
          staff_id: replacement,
        }),
        "catalog version unchanged",
      ).staff.version,
      catalogVersion,
    );
    assert.deepEqual(
      ok(
        await f.rpc(owner.session, "replace_owner_shop_hours", {
          request_id: shopHoursKey,
          shop_id: shop.id,
          expected_version: 0,
          days: shopWeek,
        }),
        "unaffected hours replay",
      ),
      { ...shopHours, replayed: true },
    );
    check(
      "separate catalog/week/period versions, inactive configuration, reactivation retention, terminal archive read/replay, same-name independence and fresh staff/service/shop-hours regressions",
    );

    const live = await makeStaff(f, owner, shop),
      trialKey = randomUUID(),
      trial = ok(
        await o.create(owner, shop, live, day(100), trialKey),
        "entitlement fixture",
      );
    const savedShop = (
      await f.db.query(
        "select created_at::text value from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0].value;
    const savedSub = (
      await f.db.query(
        "select to_jsonb(s) data from public.subscriptions s where shop_id=$1",
        [shop.id],
      )
    ).rows[0].data;
    const restoreSub = async () => {
      await f.db.query("update public.shops set created_at=$2 where id=$1", [
        shop.id,
        savedShop,
      ]);
      await f.db.query(
        `update public.subscriptions s set (status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at)=(r.status,r.trial_started_at,r.trial_ends_at,r.current_period_start,r.current_period_end,r.cancel_at_period_end,r.cancelled_at,r.cancellation_reason,r.suspended_at,r.suspended_by,r.suspension_reason,r.grace_period_ends_at,r.annual_refund_used,r.annual_refund_used_at) from jsonb_populate_record(null::public.subscriptions,$2::jsonb) r where s.shop_id=$1`,
        [shop.id, JSON.stringify(savedSub)],
      );
    };
    for (const patch of [
      "status='expired'",
      "status='active'",
      "status='cancelled'",
      "status='suspended'",
      "current_period_start=clock_timestamp()",
      "grace_period_ends_at=clock_timestamp()+interval '1 day'",
      "cancel_at_period_end=true",
      "annual_refund_used=true",
      "trial_started_at=trial_started_at+interval '1 minute',trial_ends_at=trial_ends_at+interval '1 minute'",
    ]) {
      try {
        await f.db.query(
          `update public.subscriptions set ${patch} where shop_id=$1`,
          [shop.id],
        );
        before = await snapshot(f, shop);
        assert.equal(
          ok(await o.week(owner, shop, live), "unavailable entitlement read")
            .context.access.reason,
          "entitlement_unavailable",
        );
        denied(
          await o.cancel(owner, shop, live, trial.time_off_id, 1),
          503,
          "entitlement_unavailable",
        );
        assert.deepEqual(
          ok(
            await o.create(owner, shop, live, day(100), trialKey),
            "unavailable exact replay",
          ),
          { ...trial, replayed: true },
        );
        await unchanged(before);
      } finally {
        await restoreSub();
      }
    }
    try {
      await f.db.query(
        "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
        [shop.id],
      );
      await f.db.query(
        "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
        [shop.id],
      );
      before = await snapshot(f, shop);
      assert.equal(
        ok(await o.week(owner, shop, live), "expired read").context.access
          .reason,
        "trial_expired",
      );
      for (const call of [
        () => o.save(owner, shop, live, days),
        () => o.create(owner, shop, live, day(100)),
        () => o.correct(owner, shop, live, trial.time_off_id, 1, day(101)),
        () => o.cancel(owner, shop, live, trial.time_off_id, 1),
      ])
        denied(await call(), 403, "trial_expired");
      for (const [call, receipt] of [
        [() => o.save(owner, shop, id, days, 0, weekKey), first],
        [() => o.create(owner, shop, id, fields, key), initial],
        [
          () =>
            o.correct(
              owner,
              shop,
              id,
              initial.time_off_id,
              1,
              day(15, 1, "Corrected private"),
              correctionKey,
            ),
          correction,
        ],
        [
          () => o.cancel(owner, shop, id, initial.time_off_id, 2, cancelKey),
          cancellation,
        ],
      ])
        assert.deepEqual(ok(await call(), "expired exact operation replay"), {
          ...receipt,
          replayed: true,
        });
      await unchanged(before);
    } finally {
      await restoreSub();
    }
    const subHistory = (
      await f.db.query(
        "select to_jsonb(h) data from public.subscription_history h where shop_id=$1 order by id",
        [shop.id],
      )
    ).rows.map((r) => r.data);
    let subscriptionDeleted = false,
      subscriptionFailure;
    try {
      await f.db.query("begin");
      await f.db.query(
        "delete from public.subscription_history where shop_id=$1",
        [shop.id],
      );
      await f.db.query("delete from public.subscriptions where shop_id=$1", [
        shop.id,
      ]);
      await f.db.query("commit");
      subscriptionDeleted = true;
      before = await snapshot(f, shop);
      assert.equal(
        ok(await o.week(owner, shop, live), "missing entitlement read").context
          .access.reason,
        "entitlement_unavailable",
      );
      denied(
        await o.create(owner, shop, live, day(101)),
        503,
        "entitlement_unavailable",
      );
      assert.deepEqual(
        ok(
          await o.create(owner, shop, live, day(100), trialKey),
          "missing subscription replay",
        ),
        { ...trial, replayed: true },
      );
      await unchanged(before);
    } catch (error) {
      subscriptionFailure = error;
      throw error;
    } finally {
      await fixtureCleanup(
        [
          ["rollback subscription fixture", () => f.db.query("rollback")],
          [
            "restore committed subscription deletion",
            async () => {
              if (!subscriptionDeleted) return;
              await f.db.query("begin");
              try {
                await f.db.query(
                  "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1::jsonb)",
                  [JSON.stringify(savedSub)],
                );
                for (const row of subHistory)
                  await f.db.query(
                    "insert into public.subscription_history select * from jsonb_populate_record(null::public.subscription_history,$1::jsonb)",
                    [JSON.stringify(row)],
                  );
                await f.db.query("commit");
              } catch (error) {
                await f.db.query("rollback");
                throw error;
              }
            },
          ],
        ],
        subscriptionFailure,
      );
    }
    assert.deepEqual(
      (
        await f.db.query(
          "select to_jsonb(s) data from public.subscriptions s where shop_id=$1",
          [shop.id],
        )
      ).rows[0].data,
      savedSub,
    );
    assert.deepEqual(
      (
        await f.db.query(
          "select to_jsonb(h) data from public.subscription_history h where shop_id=$1 order by id",
          [shop.id],
        )
      ).rows.map((r) => r.data),
      subHistory,
    );
    const zoneDefinition = (
      await f.db.query(
        "select pg_get_functiondef('maw3ady_private.hours_zone()'::regprocedure) value",
      )
    ).rows[0].value;
    await f.db.query(
      "grant maw3ady_hours_read to postgres with inherit true,set true",
    );
    try {
      await f.db.query(
        "create or replace function maw3ady_private.hours_zone() returns boolean language sql stable set search_path='' return false",
      );
      before = await snapshot(f, shop);
      assert.equal(
        ok(await o.week(owner, shop, live), "zone unavailable week").context
          .timezone_status,
        "unavailable",
      );
      ok(
        await o.detail(owner, shop, live, trial.time_off_id),
        "zone unavailable stored detail",
      );
      denied(await list(owner, shop, live), 503, "timezone_unavailable");
      denied(
        await o.cancel(owner, shop, live, trial.time_off_id, 1),
        503,
        "timezone_unavailable",
      );
      assert.deepEqual(
        ok(
          await o.create(owner, shop, live, day(100), trialKey),
          "replay before conversion",
        ),
        { ...trial, replayed: true },
      );
      await unchanged(before);
    } finally {
      await f.db.query(zoneDefinition);
      await f.db.query("revoke maw3ady_hours_read from postgres");
    }
    assert.equal(
      (
        await f.db.query(
          "select pg_get_functiondef('maw3ady_private.hours_zone()'::regprocedure) value",
        )
      ).rows[0].value,
      zoneDefinition,
    );
    check(
      "original-trial-only all writes including cancellation, malformed/missing entitlement and unavailable zone, authorized exact recovery before archive/conversion/expiry checks and full snapshot equality",
    );

    await refresh(owner);
    await refresh(reviewer);
    const faultStaff = await makeStaff(f, owner, shop);
    ok(await o.save(owner, shop, faultStaff, days), "fault week");
    const fault = ok(
      await o.create(owner, shop, faultStaff, day(120)),
      "fault time off",
    );
    const commands = [
      {
        resource: "weekly",
        run: () => o.save(owner, shop, faultStaff, p.emptyWeek(), 1),
      },
      {
        resource: "time_off",
        run: () => o.create(owner, shop, faultStaff, day(121)),
      },
      {
        resource: "time_off",
        run: () =>
          o.correct(owner, shop, faultStaff, fault.time_off_id, 1, day(122)),
      },
      {
        resource: "time_off",
        run: () => o.cancel(owner, shop, faultStaff, fault.time_off_id, 1),
      },
    ];
    for (const table of [...scheduleTables, "public.audit_log"]) {
      await f.db.query(
        "create function maw3ady_private.staff_schedule_fixture_fail() returns trigger language plpgsql as $$ begin raise exception 'owned schedule fault'; end $$",
      );
      await f.db.query(
        `create trigger staff_schedule_fixture_fail after insert or update on ${table} for each row execute function maw3ady_private.staff_schedule_fixture_fail()`,
      );
      try {
        before = await snapshot(f, shop);
        for (const command of commands) {
          if (table.includes("weekly_hours") && command.resource !== "weekly")
            continue;
          if (
            table.includes("staff_time_off") &&
            command.resource !== "time_off"
          )
            continue;
          // Independent rollback faults must reach the intended persistence
          // boundary; natural-expiry and revoked-session cases stay separate.
          await refresh(owner);
          denied(await command.run(), 503, "temporarily_unavailable");
          await unchanged(before);
        }
      } finally {
        await f.db.query(
          `drop trigger staff_schedule_fixture_fail on ${table}`,
        );
        await f.db.query(
          "drop function maw3ady_private.staff_schedule_fixture_fail()",
        );
      }
    }
    before = await snapshot(f, shop);
    for (const table of scheduleTables.slice(2))
      for (const sql of [
        `update ${table} set changed_at=changed_at`,
        `delete from ${table}`,
        `truncate ${table} cascade`,
      ]) {
        await f.db.query("begin");
        try {
          await assert.rejects(f.db.query(sql), (e) => e.code === "42501");
        } finally {
          await f.db.query("rollback");
        }
        await unchanged(before);
      }
    for (const [table, column, item, run] of [
      [
        "public.staff_weekly_hours",
        "staff_id",
        faultStaff,
        () => o.save(owner, shop, faultStaff, p.emptyWeek(), 2147483647),
      ],
      [
        "public.staff_time_off",
        "id",
        fault.time_off_id,
        () => o.cancel(owner, shop, faultStaff, fault.time_off_id, 2147483647),
      ],
    ]) {
      await fixtureQuery(
        f,
        `update ${table} set version=2147483647 where ${column}=$1`,
        [item],
      );
      try {
        before = await snapshot(f, shop);
        if (table === "public.staff_weekly_hours")
          denied(
            await o.save(owner, shop, faultStaff, days, 2147483647),
            409,
            "schedule_unchanged",
          );
        else
          denied(
            await o.correct(
              owner,
              shop,
              faultStaff,
              fault.time_off_id,
              2147483647,
              day(120),
            ),
            409,
            "schedule_unchanged",
          );
        denied(await run(), 409, "schedule_version_exhausted");
        await unchanged(before);
      } finally {
        await fixtureQuery(
          f,
          `update ${table} set version=1 where ${column}=$1`,
          [item],
        );
      }
    }
    // Structural constraints: malformed state, tenant mismatches and receipt history versions.
    for (const sql of [
      "update public.staff_weekly_hours set version=0 where staff_id=$1",
      "update public.staff_weekly_hours set shop_id='00000000-0000-0000-0000-000000000000' where staff_id=$1",
    ]) {
      await f.db.query("begin");
      try {
        await f.db.query(
          "grant maw3ady_staff_schedule_command to postgres with inherit true,set true",
        );
        await assert.rejects(f.db.query(sql, [faultStaff]), (e) =>
          ["23514", "23503"].includes(e.code),
        );
      } finally {
        await f.db.query("rollback");
      }
    }
    check(
      "rollback at every current-state/history/receipt/audit stage for all relevant operations, immutable update/delete/truncate denial, version exhaustion and tenant constraints",
    );

    // Genuine Auth fixtures, never manufactured tokens or provider triggers.
    const spoof = await f.account();
    ok(
      await f.request("/auth/v1/user", {
        method: "PUT",
        token: spoof.session.access_token,
        body: { data: { role: "owner", shop_id: shop.id, is_admin: true } },
      }),
      "metadata fixture",
    );
    spoof.session = await f.login(spoof);
    await deniedAll(spoof, shop, id, 404, "staff_schedule_unavailable");
    const aal2 = await reviewActor(f, null),
      aal2shop = await approvedServiceShop(f, reviewer, aal2),
      aal2id = await makeStaff(f, aal2, aal2shop);
    ownedShopIds.push(aal2shop.id);
    assert.equal(claims(aal2.session).aal, "aal2");
    ok(await o.save(aal2, aal2shop, aal2id, days), "ordinary AAL2 owner");
    if (!options.hostedTarget) {
      const otp = {
        email: `fictional-schedule-otp-${randomUUID()}@example.test`,
        password: `Fixture!9${randomUUID()}`,
      };
      f.secrets.push(otp.password);
      const signup = ok(
        await f.request("/auth/v1/signup", { body: otp }),
        "signup fixture",
      );
      otp.id = signup.id;
      const unconfirmedLogin = await f.request(
        "/auth/v1/token?grant_type=password",
        { body: otp },
      );
      assert(unconfirmedLogin.status >= 400);
      const confirmation = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "signup",
              email: otp.email,
              token: await f.mailCode(otp),
            },
          }),
          "confirmation session",
        ),
      );
      otp.session = await f.login(otp);
      const otpShop = await approvedServiceShop(f, reviewer, otp),
        otpId = await makeStaff(f, otp, otpShop);
      ownedShopIds.push(otpShop.id);
      await deniedAll(
        { ...otp, session: confirmation },
        otpShop,
        otpId,
        403,
        "not_authorized",
      );
      ok(
        await f.request("/auth/v1/recover", { body: { email: otp.email } }),
        "recovery fixture",
      );
      const recovery = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: otp.email,
              token: await f.mailCode(otp, "recovery"),
            },
          }),
          "recovery session",
        ),
      );
      const recovered = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: recovery.refresh_token },
          }),
          "recovery refresh",
        ),
      );
      for (const session of [recovery, recovered])
        await deniedAll(
          { ...otp, session },
          otpShop,
          otpId,
          403,
          "not_authorized",
        );
    } else
      hostedPending.push(
        "unverified signup and confirmation/recovery/refreshed recovery denials require email provider",
      );
    check(
      options.hostedTarget
        ? "genuine verified AAL1/AAL2 password owners and metadata non-authority; email cases pending"
        : "genuine verified AAL1/AAL2 password owners, metadata non-authority, unconfirmed login and confirmation-only/recovery/refreshed-recovery denials",
    );

    await refresh(reviewer);
    const lateOwner = await f.account(),
      lateShop = await reviewApplication(f, lateOwner, {
        categories: ["barber"],
      });
    ownedShopIds.push(lateShop.id);
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
      [lateShop.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [lateShop.id],
    );
    const lateDates = () =>
      f.db.query(
        "select trial_started_at::text start,trial_ends_at::text finish from public.subscriptions where shop_id=$1",
        [lateShop.id],
      );
    const datesBefore = (await lateDates()).rows;
    const review = ok(
      await f.rpc(reviewer.session, "admin_shop_application_detail", {
        shop_id: lateShop.id,
      }),
      "late review eligibility",
    );
    const decision = {
      request_id: randomUUID(),
      shop_id: lateShop.id,
      expected_review_token: review.review_token,
      decision: "approve",
      rejection_reason: null,
    };
    ok(
      await f.rpc(reviewer.session, "decide_shop_application", decision),
      "genuine approval after original trial",
    );
    assert.deepEqual((await lateDates()).rows, datesBefore);
    // Privileged application fixture supplies an existing profile solely to expose
    // the schedule context of a late-approved shop; no Auth rows are manufactured.
    const lateId = randomUUID();
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_staff_command to postgres with inherit true,set true",
      );
      await f.db.query(
        "insert into public.staff(id,shop_id,name,created_by,updated_by,created_at,updated_at) values($1,$2,'Fictional existing late profile',$3,$3,clock_timestamp(),clock_timestamp())",
        [lateId, lateShop.id, lateOwner.id],
      );
      await f.db.query("revoke maw3ady_staff_command from postgres");
      await f.db.query("commit");
    } catch (e) {
      await f.db.query("rollback");
      throw e;
    }
    assert.equal(
      ok(await o.week(lateOwner, lateShop, lateId), "late approved read")
        .context.access.reason,
      "trial_expired",
    );
    denied(
      await o.save(lateOwner, lateShop, lateId, days),
      403,
      "trial_expired",
    );
    denied(
      await o.create(lateOwner, lateShop, lateId, day(2)),
      403,
      "trial_expired",
    );
    denied(
      await f.rpc(lateOwner.session, "create_owner_staff", {
        request_id: randomUUID(),
        shop_id: lateShop.id,
        fields: { name: "Fictional denied late profile" },
        service_ids: [],
      }),
      403,
      "trial_expired",
    );
    assert.deepEqual((await lateDates()).rows, datesBefore);
    check(
      "genuine late shop approval preserves original trial timestamps; existing-profile schedule reads remain authorized and new schedule/catalog writes remain expired",
    );
    stage = "complete histories for this run's explicitly recorded shops";
    assert.equal(new Set(ownedShopIds).size, ownedShopIds.length);
    const histories = {
      weekly: (
        await f.db.query(
          "select * from maw3ady_private.staff_weekly_hours_history where shop_id=any($1::uuid[]) order by staff_id,version",
          [ownedShopIds],
        )
      ).rows,
      time_off: (
        await f.db.query(
          "select * from maw3ady_private.staff_time_off_history where shop_id=any($1::uuid[]) order by time_off_id,version",
          [ownedShopIds],
        )
      ).rows,
    };
    for (const [kind, rows] of Object.entries(histories)) {
      const latest = new Map();
      for (const row of rows) {
        const identity = kind === "weekly" ? row.staff_id : row.time_off_id,
          prior = latest.get(identity);
        assert.equal(row.version, (prior?.version ?? 0) + 1);
        if (prior) assert.deepEqual(row.before_state, prior.after_state);
        else if (kind === "weekly") {
          assert.equal(row.before_state.version, 0);
          assert.deepEqual(row.before_state.days, p.emptyWeek());
        } else assert.equal(row.before_state, null);
        assert.equal(row.after_state.shop_id, row.shop_id);
        assert.equal(row.after_state.staff_id, row.staff_id);
        latest.set(identity, row);
      }
      for (const [identity, row] of latest) {
        const query =
          kind === "weekly"
            ? `select to_jsonb(w)||jsonb_build_object('updated_at',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) value from public.staff_weekly_hours w where staff_id=$1`
            : `select (to_jsonb(t)-'id')||jsonb_build_object('time_off_id',id,'starts_at',to_char(starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ends_at',to_char(ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_at',to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'updated_at',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'cancelled_at',to_char(cancelled_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) value from public.staff_time_off t where id=$1`;
        assert.deepEqual(
          (await f.db.query(query, [identity])).rows[0].value,
          row.after_state,
          "full current snapshot equals last immutable history",
        );
      }
    }
    const audits = (
      await f.db.query(
        "select * from public.audit_log where action in ('staff.hours_replaced','staff.time_off_created','staff.time_off_corrected','staff.time_off_cancelled') and entity_id=any($1::uuid[])",
        [ownedShopIds],
      )
    ).rows;
    const receipts = (
      await f.db.query(
        "select * from maw3ady_private.staff_schedule_mutations where shop_id=any($1::uuid[])",
        [ownedShopIds],
      )
    ).rows;
    assert.equal(audits.length, receipts.length);
    assert.equal(
      histories.weekly.length + histories.time_off.length,
      receipts.length,
    );
    for (const r of receipts) {
      const a = audits.filter(
        (a) =>
          a.details.request_id === r.request_id &&
          a.actor_user_id === r.actor_user_id,
      );
      assert.equal(a.length, 1);
      assert.deepEqual(
        Object.keys(a[0].details).sort(),
        [
          "staff_id",
          "resource_kind",
          "time_off_id",
          "request_id",
          "before_version",
          "after_version",
          "changed_fields",
        ].sort(),
      );
      assert.equal(a[0].details.staff_id, r.staff_id);
      assert.equal(a[0].entity_id, r.shop_id);
      assert.equal(a[0].actor_type, "user");
      assert.equal(a[0].actor_admin_id, null);
      const history = histories[r.resource_kind].filter(
        (h) =>
          h.staff_id === r.staff_id &&
          h.version === r.version &&
          (r.resource_kind === "weekly" || h.time_off_id === r.time_off_id),
      );
      assert.equal(history.length, 1);
      assert.equal(history[0].actor_user_id, r.actor_user_id);
      assert.equal(
        a[0].action,
        {
          replace_week: "staff.hours_replaced",
          create_time_off: "staff.time_off_created",
          correct_time_off: "staff.time_off_corrected",
          cancel_time_off: "staff.time_off_cancelled",
        }[r.operation],
      );
      assert.equal(a[0].details.resource_kind, r.resource_kind);
      assert.equal(a[0].details.time_off_id, r.time_off_id);
      assert.equal(
        a[0].details.before_version,
        history[0].before_state?.version ?? null,
      );
      assert.equal(a[0].details.after_version, history[0].after_state.version);
      const actualFields =
        r.operation === "replace_week"
          ? ["days"]
          : r.operation === "cancel_time_off"
            ? ["status"]
            : [
                ...new Set([
                  ...Object.keys(history[0].before_state?.fields ?? {}),
                  ...Object.keys(history[0].after_state.fields),
                ]),
              ]
                .filter(
                  (key) =>
                    JSON.stringify(history[0].before_state?.fields[key]) !==
                    JSON.stringify(history[0].after_state.fields[key]),
                )
                .sort();
      assert.deepEqual(a[0].details.changed_fields, actualFields);
      assert.equal(
        history[0].changed_at.toISOString(),
        r.changed_at.toISOString(),
      );
      assert.equal(a[0].created_at.toISOString(), r.changed_at.toISOString());
      assert.deepEqual(
        a[0].details.changed_fields,
        [...a[0].details.changed_fields].sort(),
      );
      if (r.operation === "cancel_time_off")
        assert.deepEqual(a[0].details.changed_fields, ["status"]);
    }
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.staff_schedule_mutations r join public.audit_log a on a.details->>'request_id'=r.request_id::text and a.actor_user_id=r.actor_user_id where r.shop_id=any($1::uuid[]) and a.created_at<>r.changed_at",
          [ownedShopIds],
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await f.db.query(
          `with h as (
      select staff_id,shop_id,'weekly' resource_kind,null::uuid time_off_id,version,actor_user_id,changed_at,after_state from maw3ady_private.staff_weekly_hours_history
      union all select staff_id,shop_id,'time_off',time_off_id,version,actor_user_id,changed_at,after_state from maw3ady_private.staff_time_off_history
    ) select count(*)::int n from maw3ady_private.staff_schedule_mutations r join h on h.staff_id=r.staff_id and h.shop_id=r.shop_id and h.resource_kind=r.resource_kind and h.time_off_id is not distinct from r.time_off_id and h.version=r.version
      where r.shop_id=any($1::uuid[]) and (h.changed_at<>r.changed_at or (h.after_state->>'updated_at')::timestamptz<>r.changed_at
        or (r.operation='create_time_off' and (h.after_state->>'created_at')::timestamptz<>r.changed_at)
        or (r.operation='cancel_time_off' and (h.after_state->>'cancelled_at')::timestamptz<>r.changed_at))`,
          [ownedShopIds],
        )
      ).rows[0].n,
      0,
      "exact PostgreSQL microseconds in history, receipt and full snapshot",
    );
    assert.equal(
      (
        await f.db.query(
          `select count(*)::int n from public.staff_weekly_hours w join maw3ady_private.staff_weekly_hours_history h on h.staff_id=w.staff_id and h.shop_id=w.shop_id and h.version=w.version where w.shop_id=any($1::uuid[]) and w.updated_at<>h.changed_at`,
          [ownedShopIds],
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await f.db.query(
          `select count(*)::int n from public.staff_time_off t join maw3ady_private.staff_time_off_history h on h.time_off_id=t.id and h.staff_id=t.staff_id and h.shop_id=t.shop_id and h.version=t.version where t.shop_id=any($1::uuid[]) and t.updated_at<>h.changed_at`,
          [ownedShopIds],
        )
      ).rows[0].n,
      0,
    );
    check(
      "complete before/after chains and current snapshots, one-to-one receipts/audits/history, same actor/tenant/version/stamp and redacted sorted audit fields",
    );
    const stateHash = (state) =>
      createHash("sha256").update(JSON.stringify(state)).digest("hex");
    const retainedAfter = await retainedScheduleState(ownedShopIds);
    provenance.retainedScheduleState = {
      beforeSha256: stateHash(retainedBefore),
      afterSha256: stateHash(retainedAfter),
      rowsByTable: Object.fromEntries(
        Object.entries(retainedBefore).map(([table, rows]) => [
          table,
          rows.length,
        ]),
      ),
      ownedShopCount: ownedShopIds.length,
    };
    assert.equal(
      provenance.retainedScheduleState.afterSha256,
      provenance.retainedScheduleState.beforeSha256,
      "every preexisting schedule, history, receipt and related audit row is unchanged",
    );
    check(
      "earlier fixture rows remain exactly unchanged while this run's complete histories are verified",
    );
    await options.assertCleanDiagnostics(f.secrets);
    return { pending: hostedPending, checks, provenance, events: f.events };
  } catch (error) {
    primaryFailure = error;
    await fs.writeFile(
      path.join(options.artifactDir, "owner-staff-schedules-api-failure.json"),
      JSON.stringify(
        {
          at: new Date().toISOString(),
          stage,
          checks,
          error: { name: error.name, code: error.code ?? null },
          events: f.events,
        },
        null,
        2,
      ),
    );
    throw error;
  } finally {
    await fixtureCleanup(
      [["close schedule API fixture", () => closeFixtureClient(f.db)]],
      primaryFailure,
    );
  }
}
