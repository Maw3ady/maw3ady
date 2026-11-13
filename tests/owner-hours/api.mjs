import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { formatInTimeZone } from "date-fns-tz";
import { adminFixture } from "../admin/acceptance.mjs";
import {
  reviewActor,
  reviewApplication as baseReviewApplication,
  assertProjection,
} from "../shop-review/acceptance.mjs";
import {
  approvedServiceShop as baseApprovedServiceShop,
  ok,
  denied,
  sampleService,
} from "../services/api.mjs";
import { hoursTables, hoursRpcs } from "./acceptance.mjs";
export const claims = (s) =>
  JSON.parse(Buffer.from(s.access_token.split(".")[1], "base64url"));
let loaded;
export function hoursModules() {
  return (loaded ??= (async () => {
    const modules = {};
    for (const [name, file] of [
      ["./calendar", "lib/owner-hours/calendar.ts"],
      ["policy", "lib/owner-hours/policy.ts"],
    ]) {
      const code = ts.transpileModule(
        await fs.readFile(new URL("../../" + file, import.meta.url), "utf8"),
        {
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        },
      ).outputText;
      const linked = code.replace(/from (["'])([^"']+)\1/g, (_m, _q, s) => {
        const url =
          modules[s] ??
          (["zod", "date-fns", "date-fns-tz"].includes(s)
            ? import.meta.resolve(s)
            : null);
        assert(url);
        return "from " + JSON.stringify(url);
      });
      modules[name] =
        "data:text/javascript;base64," + Buffer.from(linked).toString("base64");
    }
    return {
      p: await import(modules.policy),
      cal: await import(modules["./calendar"]),
    };
  })());
}
export async function runOwnerHoursApiTests(options) {
  const hostedPending = [];
  const f = await adminFixture(options),
    checks = [],
    barriers = [];
  let activeTiming;
  const ownedShopIds = [];
  const approvedServiceShop = async (...args) => {
    const shop = await baseApprovedServiceShop(...args);
    ownedShopIds.push(shop.id);
    return shop;
  };
  const reviewApplication = async (...args) => {
    const shop = await baseReviewApplication(...args);
    ownedShopIds.push(shop.id);
    return shop;
  };
  const retainedHoursState = async (excluded = []) => {
    const state = {};
    for (const table of hoursTables)
      state[table] = (
        await f.db.query(
          `select to_jsonb(t) data from ${table} t where not (shop_id=any($1::uuid[])) order by to_jsonb(t)::text`,
          [excluded],
        )
      ).rows;
    state.audit = (
      await f.db.query(
        "select to_jsonb(a) data from public.audit_log a where action in ('shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled') and not (entity_id=any($1::uuid[])) order by to_jsonb(a)::text",
        [excluded],
      )
    ).rows;
    return state;
  };
  f.secrets.push("Fictional private reason", "Corrected private");
  const { p, cal } = await hoursModules();
  const check = (s) => {
    checks.push(s);
    console.log("Owner hours API: " + s);
  };
  const week = (actor, shop) =>
    f.rpc(actor.session, "owner_shop_hours", { shop_id: shop.id });
  const save = (actor, shop, days, expected = 0, key = randomUUID()) =>
    f.rpc(actor.session, "replace_owner_shop_hours", {
      request_id: key,
      shop_id: shop.id,
      expected_version: expected,
      days,
    });
  const create = (actor, shop, fields, key = randomUUID()) =>
    f.rpc(actor.session, "create_owner_shop_closure", {
      request_id: key,
      shop_id: shop.id,
      fields,
    });
  const change = (actor, shop, id, version, change, key = randomUUID()) =>
    f.rpc(actor.session, "change_owner_shop_closure", {
      request_id: key,
      shop_id: shop.id,
      closure_id: id,
      expected_version: version,
      change,
    });
  const detail = (actor, shop, id) =>
    f.rpc(actor.session, "owner_shop_closure_detail", {
      shop_id: shop.id,
      closure_id: id,
    });
  let today;
  const day = (delta = 2, count = 1, reason = null) => ({
    kind: "all_day",
    start_date: cal.calendarAdd(today, delta),
    end_date: cal.calendarAdd(today, delta + count - 1),
    reason,
  });
  const timed = (start, end) => ({
    kind: "timed",
    start_local: formatInTimeZone(start, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
    end_local: formatInTimeZone(end, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
    start_offset: formatInTimeZone(start, "Asia/Beirut", "xxx"),
    end_offset: formatInTimeZone(end, "Asia/Beirut", "xxx"),
    reason: null,
  });
  const list = (actor, shop, extra = {}) =>
    f.rpc(actor.session, "owner_shop_closures", {
      shop_id: shop.id,
      from_date: today,
      through_date: cal.calendarAdd(today, 365),
      ...extra,
    });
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
        "select to_jsonb(a) data from public.audit_log a where entity_id=$1 order by to_jsonb(a)::text",
        [shop.id],
      )
    ).rows;
    return result;
  };
  const unchanged = async (shop, before) =>
    assert.deepEqual(
      await snapshot(shop),
      before,
      "Persisted state must be unchanged",
    );
  const hoursFixtureQuery = async (sql, values) => {
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_hours_command to postgres with inherit true,set true",
      );
      const result = await f.db.query(sql, values);
      await f.db.query("revoke maw3ady_hours_command from postgres");
      await f.db.query("commit");
      return result;
    } catch (error) {
      await f.db.query("rollback");
      throw error;
    }
  };
  const refresh = async (actor) => {
    if (claims(actor.session).exp * 1000 < Date.now() + 20000)
      actor.session = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: actor.session.refresh_token },
          }),
          "refresh existing fixture assurance",
        ),
      );
  };
  const deniedAll = async (
    actor,
    shop,
    fields,
    key,
    closure,
    status,
    message,
  ) => {
    for (const call of [
      () => week(actor, shop),
      () => list(actor, shop),
      () => detail(actor, shop, closure),
      () => save(actor, shop, p.emptyWeek()),
      () => create(actor, shop, fields, key),
      () => change(actor, shop, closure, 1, { operation: "cancel" }),
    ])
      denied(await call(), status, message);
  };
  const waitUntil = async (predicate, label, ms = 4300) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (await predicate()) return;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw Error("Hours observed barrier: " + label);
  };
  const blocked = (pid) =>
    waitUntil(
      async () =>
        (
          await f.db.query(
            "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
            [pid],
          )
        ).rows[0].n > 0,
      "wait graph",
    );
  const observeTrial = async (shopId) =>
    (
      await f.db.query(
        `with observation as materialized(select clock_timestamp() t)
         select observation.t::text observed_at,u.trial_ends_at::text trial_ends_at,
           observation.t<u.trial_ends_at before_end
         from public.subscriptions u cross join observation where u.shop_id=$1`,
        [shopId],
      )
    ).rows[0];
  try {
    const retainedBefore = await retainedHoursState();
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner),
      other = await approvedServiceShop(f, reviewer, foreign);
    today = (
      await f.db.query(
        "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') today",
      )
    ).rows[0].today;
    const provenance = {
      at: new Date().toISOString(),
      today,
      node: process.versions.node,
      icu: process.versions.icu,
      tz: process.versions.tz,
    };
    const original = (
      await f.db.query(
        "select s.created_at::text created_at,u.trial_started_at::text start,u.trial_ends_at::text finish from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows[0];
    let before = await snapshot(shop);
    const empty = ok(await week(owner, shop), "AAL1 week");
    assertProjection(p.weeklySchema, empty, "exact week");
    assert.equal(empty.weekly_hours.version, 0);
    assert.deepEqual(empty.weekly_hours.days, p.emptyWeek());
    await unchanged(shop, before);
    denied(await save(owner, shop, p.emptyWeek()), 409, "hours_unchanged");
    await unchanged(shop, before);
    const days = p.emptyWeek();
    days[0] = {
      weekday: 0,
      state: "open",
      intervals: [{ start: "00:00", end: "02:00" }],
    };
    days[6] = {
      weekday: 6,
      state: "open",
      intervals: [{ start: "22:00", end: "24:00" }],
    };
    days[1] = { weekday: 1, state: "closed", intervals: [] };
    days[2] = {
      weekday: 2,
      state: "open",
      intervals: [
        { start: "12:00", end: "14:00" },
        { start: "09:00", end: "12:00" },
      ],
    };
    days[3] = {
      weekday: 3,
      state: "open",
      intervals: [{ start: "00:00", end: "24:00" }],
    };
    days[4] = {
      weekday: 4,
      state: "open",
      intervals: [
        { start: "12:00", end: "12:01" },
        { start: "13:00", end: "13:01" },
        { start: "14:00", end: "14:01" },
      ],
    };
    const weekKey = randomUUID();
    const first = ok(await save(owner, shop, days, 0, weekKey), "first week");
    assertProjection(p.receiptSchema, first, "week receipt");
    assert.equal(first.version, 1);
    assert.equal(first.closure_id, null);
    const canonical = p.daysSchema.parse(days);
    assert.deepEqual(
      ok(await week(owner, shop), "canonical").weekly_hours.days,
      canonical,
    );
    before = await snapshot(shop);
    assert(
      ok(await save(owner, shop, canonical, 0, weekKey), "normalized replay")
        .replayed,
    );
    denied(await save(owner, shop, days, 1), 409, "hours_unchanged");
    denied(await save(owner, shop, p.emptyWeek(), 0), 409, "hours_changed");
    await unchanged(shop, before);
    for (const bad of [
      days.slice(1),
      days.toReversed(),
      days.map((d, i) => (i ? d : { ...d, actor: owner.id })),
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
                { start: "11:00", end: "13:00" },
              ],
            },
      ),
      days.map((d, i) =>
        i
          ? d
          : {
              ...d,
              intervals: Array.from({ length: 4 }, (_, j) => ({
                start: `0${j}:00`,
                end: `0${j}:30`,
              })),
            },
      ),
    ])
      denied(await save(owner, shop, bad, 1), 400, "invalid_hours_request");
    await unchanged(shop, before);
    check(
      "version-zero read has no writes; whole-week explicit states, split week seam, minute/full-day/three intervals, normalization, no-op and strict nested denials",
    );
    const fields = day(2, 1, "  Fictional private reason  "),
      key = randomUUID();
    const initial = ok(
      await create(owner, shop, fields, key),
      "future all-day create",
    );
    assertProjection(p.receiptSchema, initial, "closure receipt");
    const current = ok(await detail(owner, shop, initial.closure_id), "detail");
    assertProjection(p.detailSchema, current, "exact detail");
    assert.equal(current.closure.reason, "Fictional private reason");
    assert.equal(
      Date.parse(current.closure.starts_at),
      Date.parse(cal.dayBoundary(fields.start_date)),
    );
    assert.equal(
      Date.parse(current.closure.ends_at),
      Date.parse(cal.dayBoundary(cal.calendarAdd(fields.end_date, 1))),
    );
    assertProjection(
      p.listSchema,
      ok(await list(owner, shop), "list"),
      "exact reason-free list",
    );
    before = await snapshot(shop);
    assert(
      ok(
        await create(
          owner,
          shop,
          { ...fields, reason: "Fictional private reason" },
          key,
        ),
        "canonical replay",
      ).replayed,
    );
    denied(
      await create(owner, shop, { ...fields, reason: "different" }),
      409,
      "closure_duplicate",
    );
    denied(await create(owner, shop, day(3), key), 409, "hours_key_reused");
    denied(await save(owner, shop, days, 1, key), 409, "hours_key_reused");
    await unchanged(shop, before);
    for (const bad of [
      { ...day(), starts_at: current.closure.starts_at },
      { ...day(), timezone: "UTC" },
      { ...day(), reason: "x\ny" },
      { ...day(), reason: "🪷".repeat(201) },
      { ...day(), start_date: "2026-02-30" },
      day(2, 32),
      day(367),
      day(366, 2),
      day(-1),
    ])
      denied(await create(owner, shop, bad), 400, "invalid_hours_request");
    const max = ok(
      await create(owner, shop, day(335, 31, "🪷".repeat(200))),
      "31 day and horizon max",
    );
    assert.equal(
      ok(await detail(owner, shop, max.closure_id), "max reason").closure.reason
        .length,
      400,
    );
    const boundary = ok(
      await create(owner, shop, day(366)),
      "inclusive 366 horizon",
    );
    assert(boundary.closure_id);
    const start =
      Date.parse(cal.dayBoundary(cal.calendarAdd(today, 10))) + 3600000;
    const minute = ok(
      await create(owner, shop, timed(start, start + 60000)),
      "one minute timed",
    );
    ok(
      await create(
        owner,
        shop,
        timed(start + 60000, start + 60000 + 168 * 3600000),
      ),
      "168h timed",
    );
    for (const [a, b] of [
      [start, start],
      [start, start - 60000],
      [start, start + 168 * 3600000 + 60000],
    ])
      denied(
        await create(owner, shop, timed(a, b)),
        400,
        "invalid_hours_request",
      );
    denied(
      await create(owner, shop, {
        ...timed(start, start + 60000),
        start_offset: "+04:00",
      }),
      400,
      "invalid_local_time",
    );
    const overlap = ok(
      await create(owner, shop, day(2, 2)),
      "overlap accepted",
    );
    const correctionKey = randomUUID();
    ok(
      await change(
        owner,
        shop,
        initial.closure_id,
        1,
        { operation: "correct", fields: day(4, 1, "Corrected private") },
        correctionKey,
      ),
      "full correction",
    );
    const cancelKey = randomUUID();
    ok(
      await change(
        owner,
        shop,
        initial.closure_id,
        2,
        { operation: "cancel" },
        cancelKey,
      ),
      "terminal cancellation",
    );
    before = await snapshot(shop);
    denied(
      await change(owner, shop, initial.closure_id, 3, {
        operation: "correct",
        fields: day(5),
      }),
      409,
      "closure_cancelled",
    );
    assert.equal(
      ok(
        await create(owner, shop, fields, key),
        "replay before cancellation checks",
      ).version,
      1,
    );
    assert.equal(
      ok(
        await change(
          owner,
          shop,
          initial.closure_id,
          1,
          { operation: "correct", fields: day(4, 1, "Corrected private") },
          correctionKey,
        ),
        "old correction receipt",
      ).version,
      2,
    );
    assert(
      ok(
        await change(
          owner,
          shop,
          initial.closure_id,
          2,
          { operation: "cancel" },
          cancelKey,
        ),
        "cancel replay",
      ).replayed,
    );
    await unchanged(shop, before);
    ok(await create(owner, shop, day(4)), "cancelled period reusable");
    assert.equal(
      ok(await detail(owner, shop, overlap.closure_id), "overlap retained")
        .closure.status,
      "scheduled",
    );
    const pg1 = ok(await list(owner, shop, { page_size: 1 }), "page1"),
      pg2 = ok(
        await list(owner, shop, { page_size: 1, cursor: pg1.next_cursor }),
        "page2",
      );
    assert.notEqual(pg1.items[0].closure_id, pg2.items[0].closure_id);
    const cancelledPage = ok(
      await list(owner, shop, { filter: "cancelled" }),
      "cancelled list",
    );
    assert(
      cancelledPage.items.some((x) => x.closure_id === initial.closure_id),
    );
    for (const page of [pg1, pg2, cancelledPage]) {
      assert(p.listSchema.safeParse(page).success);
      // context.access.reason is the documented capability status. Private
      // closure reasons must be absent from every item and from the response.
      assert(!JSON.stringify(page.items).includes('"reason"'));
      for (const privateReason of [
        "Fictional private reason",
        "Corrected private",
      ])
        assert(!JSON.stringify(page).includes(privateReason));
    }
    for (const extra of [
      { page_size: 51 },
      { filter: "past" },
      { cursor: { starts_at: current.closure.starts_at } },
      { from_date: today, through_date: cal.calendarAdd(today, 366) },
    ])
      denied(await list(owner, shop, extra), 400, "invalid_hours_request");
    // Half-open range: the timed one-minute record is absent before/after its date.
    const absent = ok(
      await list(owner, shop, {
        from_date: cal.calendarAdd(today, 11),
        through_date: cal.calendarAdd(today, 11),
      }),
      "half open list",
    );
    assert(!absent.items.some((x) => x.closure_id === minute.closure_id));
    check(
      "future calendar/elapsed bounds, UTC round trips, private projection, independent overlaps, correction/cancellation/replay, keyset and half-open windows",
    );
    // Real future transitions are discovered from runtime offsets, not historical mutation vectors.
    const transitions = [],
      timedFoldDates = [];
    for (let n = 1; n <= 366; n++) {
      const date = cal.calendarAdd(today, n);
      const duration =
        Date.parse(cal.dayBoundary(cal.calendarAdd(date, 1))) -
        Date.parse(cal.dayBoundary(date));
      if (duration !== 86400000)
        transitions.push({ date, hours: duration / 3600000 });
    }
    for (const t of transitions) {
      const receipt = ok(
        await create(owner, shop, {
          kind: "all_day",
          start_date: t.date,
          end_date: t.date,
          reason: null,
        }),
        "future DST day",
      );
      const d = ok(
        await detail(owner, shop, receipt.closure_id),
        "future DST detail",
      ).closure;
      assert.equal(
        (Date.parse(d.ends_at) - Date.parse(d.starts_at)) / 3600000,
        t.hours,
      );
      assert.equal(
        Date.parse(d.starts_at),
        Date.parse(cal.dayBoundary(t.date)),
      );
      if (t.hours === 25) {
        const label = t.date + "T23:30",
          choices = cal.timeChoices(label);
        assert.equal(choices.length, 2);
        ok(
          await create(owner, shop, {
            kind: "timed",
            start_local: label,
            end_local: label,
            start_offset: choices[0].offset,
            end_offset: choices[1].offset,
            reason: null,
          }),
          "future fold explicit occurrences",
        );
        timedFoldDates.push(t.date);
      } else if (t.hours === 23) {
        const label = t.date + "T00:30";
        assert.equal(cal.timeChoices(label).length, 0);
        for (const offset of ["+02:00", "+03:00"])
          denied(
            await create(owner, shop, {
              kind: "timed",
              start_local: label,
              end_local: t.date + "T02:30",
              start_offset: offset,
              end_offset: "+03:00",
              reason: null,
            }),
            400,
            "invalid_local_time",
          );
      }
    }
    // Both transition types do not always fit the approved future write horizon.
    // On a fold date, today's full-day period has already started and next year's
    // fold can be more than 366 days away. Never fake the clock or widen policy.
    assert(transitions.length > 0);
    assert(transitions.every((t) => t.hours === 23 || t.hours === 25));
    const currentFoldLabel = today + "T23:30";
    const currentFoldChoices = cal.timeChoices(currentFoldLabel);
    if (currentFoldChoices.length === 2) {
      assert.deepEqual(
        currentFoldChoices.map((choice) => choice.offset),
        ["+03:00", "+02:00"],
      );
      const expectedStart = new Date(
        currentFoldLabel + ":00+03:00",
      ).toISOString();
      const expectedEnd = new Date(
        currentFoldLabel + ":00+02:00",
      ).toISOString();
      await refresh(owner);
      const guard = (await f.db.query("select clock_timestamp() as stamp"))
        .rows[0].stamp;
      const reachable = Date.parse(expectedStart) > new Date(guard).getTime();
      provenance.currentDateTimedFold = {
        date: today,
        guard: new Date(guard).toISOString(),
        reachable,
      };
      if (reachable) {
        const receipt = ok(
          await create(owner, shop, {
            kind: "timed",
            start_local: currentFoldLabel,
            end_local: currentFoldLabel,
            start_offset: "+03:00",
            end_offset: "+02:00",
            reason: null,
          }),
          "today's still-future explicit fold",
        );
        const stored = ok(
          await detail(owner, shop, receipt.closure_id),
          "today's fold detail",
        ).closure;
        assert.equal(new Date(stored.starts_at).toISOString(), expectedStart);
        assert.equal(new Date(stored.ends_at).toISOString(), expectedEnd);
        assert.equal(
          Date.parse(stored.ends_at) - Date.parse(stored.starts_at),
          3600000,
        );
        timedFoldDates.push(today);
        provenance.currentDateTimedFold = {
          ...provenance.currentDateTimedFold,
          starts_at: expectedStart,
          ends_at: expectedEnd,
        };
      }
    }
    provenance.futureTransitions = transitions;
    provenance.futureAllDayDurations = [
      ...new Set(transitions.map((t) => t.hours)),
    ].sort();
    provenance.missingFutureAllDayDurations = [23, 25].filter(
      (hours) => !provenance.futureAllDayDurations.includes(hours),
    );
    provenance.timedFoldDates = timedFoldDates;
    check(
      `genuine future-only all-day DST writes: ${provenance.futureAllDayDurations.join("/")} hours; gap rejection: ${transitions.some((t) => t.hours === 23)}; explicit timed folds: ${timedFoldDates.length}; unavailable all-day types are separate historical coverage`,
    );
    await refresh(owner);
    await refresh(foreign);
    before = await snapshot(shop);
    await deniedAll(
      foreign,
      shop,
      fields,
      key,
      initial.closure_id,
      404,
      "hours_unavailable",
    );
    denied(
      await detail(owner, other, initial.closure_id),
      404,
      "hours_unavailable",
    );
    await deniedAll(
      reviewer,
      shop,
      fields,
      key,
      initial.closure_id,
      404,
      "hours_unavailable",
    );
    for (const patch of [
      "role='manager'",
      "role='staff'",
      "is_active=false",
      "accepted_at=null",
    ]) {
      await f.db.query(
        "update public.shop_members set " +
          patch +
          " where shop_id=$1 and user_id=$2",
        [shop.id, owner.id],
      );
      await deniedAll(
        owner,
        shop,
        fields,
        key,
        initial.closure_id,
        404,
        "hours_unavailable",
      );
      await f.db.query(
        "update public.shop_members set role='owner',is_active=true,accepted_at=clock_timestamp() where shop_id=$1 and user_id=$2",
        [shop.id, owner.id],
      );
    }
    const attribution = (
      await f.db.query(
        "select approved_at::text at,approved_by from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0];
    for (const patch of [
      "status='suspended'",
      "deleted_at=clock_timestamp()",
      "approved_at=approved_at+interval '1 second'",
      "approved_by=null",
    ]) {
      await f.db.query("update public.shops set " + patch + " where id=$1", [
        shop.id,
      ]);
      await deniedAll(
        owner,
        shop,
        fields,
        key,
        initial.closure_id,
        404,
        "hours_unavailable",
      );
      await f.db.query(
        "update public.shops set status='active',deleted_at=null,approved_at=$2,approved_by=$3 where id=$1",
        [shop.id, attribution.at, attribution.approved_by],
      );
    }
    await options.providerUser(owner, "ban");
    try {
      await deniedAll(
        owner,
        shop,
        fields,
        key,
        initial.closure_id,
        403,
        "not_authorized",
      );
    } finally {
      await options.providerUser(owner, "unban");
    }
    const deletedOwner = await f.account(),
      deletedShop = await approvedServiceShop(f, reviewer, deletedOwner);
    await options.providerUser(deletedOwner, "soft_delete");
    await deniedAll(
      deletedOwner,
      deletedShop,
      fields,
      randomUUID(),
      randomUUID(),
      403,
      "not_authorized",
    );
    assert(
      (await f.request("/auth/v1/signup", { body: {} })).status >= 400,
      "Anonymous signup stays disabled",
    );
    const pending = await reviewApplication(f);
    await deniedAll(
      pending.owner,
      pending,
      fields,
      key,
      initial.closure_id,
      404,
      "hours_unavailable",
    );
    await unchanged(shop, before);
    for (const table of [
      "shop_weekly_hours",
      "shop_closures",
      "shop_hours_history",
      "shop_closure_history",
      "hours_mutations",
    ])
      for (const session of [null, owner.session, foreign.session])
        for (const method of ["GET", "POST", "PATCH", "DELETE"])
          assert(
            (
              await f.request("/rest/v1/" + table, {
                token: session?.access_token,
                method,
                ...(["POST", "PATCH"].includes(method)
                  ? { body: { shop_id: shop.id } }
                  : {}),
              })
            ).status >= 400,
          );
    for (const name of hoursRpcs)
      assert((await f.rpc(null, name, {})).status >= 400);
    for (const name of [
      "hours_context",
      "mutate_hours",
      "book_appointment",
      "publish_shop",
      "available_slots",
    ])
      assert.equal((await f.rpc(owner.session, name, {})).status, 404);
    check(
      "all six capabilities reject cross-shop/admin/role/unaccepted/inactive/Auth/approval anomalies; direct read/DML/helper and anonymous/public/booking boundaries stay closed",
    );
    // Same-key and distinct-key races all use genuinely issued owner claims.
    const racer = await f.account(),
      raceShop = await approvedServiceShop(f, reviewer, racer),
      rk = randomUUID();
    const same = await Promise.all(
      Array.from({ length: 4 }, () => save(racer, raceShop, days, 0, rk)),
    );
    assert(same.every((r) => r.status === 200));
    assert.equal(same.filter((r) => !r.data.replayed).length, 1);
    const race = await Promise.all([
      save(racer, raceShop, p.emptyWeek(), 1),
      save(
        racer,
        raceShop,
        days.map((d, i) =>
          i ? d : { weekday: 0, state: "closed", intervals: [] },
        ),
        1,
      ),
    ]);
    assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
    const distinct = await f.account(),
      fresh = await approvedServiceShop(f, reviewer, distinct);
    const firstRace = await Promise.all([
      save(distinct, fresh, days),
      save(distinct, fresh, days),
    ]);
    assert.deepEqual(firstRace.map((r) => r.status).sort(), [200, 409]);
    const duplicate = await Promise.all([
      create(racer, raceShop, day(30)),
      create(racer, raceShop, day(30)),
    ]);
    assert.deepEqual(duplicate.map((r) => r.status).sort(), [200, 409]);
    const rid = duplicate.find((r) => r.status === 200).data.closure_id;
    const raceChanges = await Promise.all([
      change(racer, raceShop, rid, 1, {
        operation: "correct",
        fields: day(31),
      }),
      change(racer, raceShop, rid, 1, { operation: "cancel" }),
    ]);
    assert.deepEqual(raceChanges.map((r) => r.status).sort(), [200, 409]);
    check(
      "same-key single commit, distinct first-week/version races, duplicate-period and correction/cancellation races",
    );
    const fault = ok(await create(owner, shop, day(40)), "fault target");
    for (const table of [
      "maw3ady_private.hours_mutations",
      "public.audit_log",
      "maw3ady_private.shop_hours_history",
      "maw3ady_private.shop_closure_history",
    ]) {
      await f.db.query(
        "create function maw3ady_private.hours_fixture_fail() returns trigger language plpgsql as $$ begin raise exception 'owned fault'; end $$",
      );
      await f.db.query(
        `create trigger hours_fixture_fail before insert on ${table} for each row execute function maw3ady_private.hours_fixture_fail()`,
      );
      try {
        before = await snapshot(shop);
        if (!table.includes("closure_history")) {
          denied(
            await save(owner, shop, p.emptyWeek(), 1),
            503,
            "temporarily_unavailable",
          );
          await unchanged(shop, before);
        }
        if (!table.includes("hours_history")) {
          for (const command of [
            () => create(owner, shop, day(41)),
            () =>
              change(owner, shop, fault.closure_id, 1, {
                operation: "correct",
                fields: day(42),
              }),
            () =>
              change(owner, shop, fault.closure_id, 1, { operation: "cancel" }),
          ]) {
            denied(await command(), 503, "temporarily_unavailable");
            await unchanged(shop, before);
          }
        }
      } finally {
        await f.db.query(`drop trigger hours_fixture_fail on ${table}`);
        await f.db.query("drop function maw3ady_private.hours_fixture_fail()");
      }
    }
    before = await snapshot(shop);
    for (const table of hoursTables.slice(2)) {
      await assert.rejects(
        f.db.query(`update ${table} set version=version where shop_id=$1`, [
          shop.id,
        ]),
        (e) => e.code === "42501",
      );
      await assert.rejects(
        f.db.query(`delete from ${table} where shop_id=$1`, [shop.id]),
        (e) => e.code === "42501",
      );
      await assert.rejects(
        f.db.query(`truncate ${table}`),
        (e) => e.code === "42501",
      );
    }
    await unchanged(shop, before);
    check(
      "independent receipt/audit/weekly-history/closure-history faults roll back full state; retained history/receipts reject update/delete/truncate",
    );
    // Fixture anomalies are confined to the owned target; no application repairs.
    const sub = (
      await f.db.query(
        "select to_jsonb(u) data from public.subscriptions u where shop_id=$1",
        [shop.id],
      )
    ).rows[0].data;
    for (const patch of [
      "status='active'",
      "status='expired'",
      "cancel_at_period_end=true",
      "annual_refund_used=true",
      "current_period_start=clock_timestamp()",
      "current_period_end=clock_timestamp()",
      "cancelled_at=clock_timestamp()",
      "cancellation_reason='fixture'",
      "suspended_at=clock_timestamp()",
      `suspended_by=(select id from public.admin_users where user_id='${reviewer.id}')`,
      "suspension_reason='fixture'",
      "annual_refund_used_at=clock_timestamp()",
      "grace_period_ends_at=clock_timestamp()+interval '7 days'",
      "trial_started_at=trial_started_at+interval '1 second',trial_ends_at=trial_ends_at+interval '1 second'",
    ]) {
      // Each anomaly is independent of token expiry; explicit expiry tests below
      // retain their original session and post-wait authorization assertions.
      await refresh(owner);
      await f.db.query(
        "update public.subscriptions set " + patch + " where shop_id=$1",
        [shop.id],
      );
      const c = ok(await week(owner, shop), "retained read").context;
      assert.equal(c.access.reason, "entitlement_unavailable");
      before = await snapshot(shop);
      denied(
        await create(owner, shop, day(50)),
        503,
        "entitlement_unavailable",
      );
      denied(
        await change(owner, shop, fault.closure_id, 1, { operation: "cancel" }),
        503,
        "entitlement_unavailable",
      );
      assert(
        ok(await create(owner, shop, fields, key), "unavailable replay")
          .replayed,
      );
      await unchanged(shop, before);
      await f.db.query(
        "update public.subscriptions set status='trialing',cancel_at_period_end=false,annual_refund_used=false,current_period_start=null,current_period_end=null,cancelled_at=null,cancellation_reason=null,suspended_at=null,suspended_by=null,suspension_reason=null,annual_refund_used_at=null,grace_period_ends_at=null,trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
        [shop.id, sub.trial_started_at, sub.trial_ends_at],
      );
    }
    const hist = (
      await f.db.query(
        "select to_jsonb(h) data from public.subscription_history h where shop_id=$1",
        [shop.id],
      )
    ).rows;
    await f.db.query(
      "delete from public.subscription_history where shop_id=$1",
      [shop.id],
    );
    await f.db.query("delete from public.subscriptions where shop_id=$1", [
      shop.id,
    ]);
    assert.equal(
      ok(await week(owner, shop), "missing entitlement").context.access.reason,
      "entitlement_unavailable",
    );
    assert(
      ok(await create(owner, shop, fields, key), "missing replay").replayed,
    );
    denied(await create(owner, shop, day(50)), 503, "entitlement_unavailable");
    await f.db.query(
      "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1)",
      [JSON.stringify(sub)],
    );
    for (const h of hist)
      await f.db.query(
        "insert into public.subscription_history select * from jsonb_populate_record(null::public.subscription_history,$1)",
        [JSON.stringify(h.data)],
      );
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [shop.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [shop.id],
    );
    before = await snapshot(shop);
    assert.equal(
      ok(await week(owner, shop), "expired read").context.access.reason,
      "trial_expired",
    );
    denied(
      await change(owner, shop, fault.closure_id, 1, { operation: "cancel" }),
      403,
      "trial_expired",
    );
    denied(await create(owner, shop, day(50)), 403, "trial_expired");
    assert(
      ok(await create(owner, shop, fields, key), "expired replay").replayed,
    );
    await unchanged(shop, before);
    await f.db.query("update public.shops set created_at=$2 where id=$1", [
      shop.id,
      original.created_at,
    ]);
    await f.db.query(
      "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
      [shop.id, original.start, original.finish],
    );
    check(
      "original trial only: stale/paid/grace/missing/inconsistent/expired states retain reads and receipts, deny new writes including cancellation",
    );
    await refresh(owner);
    const direct = await options.connect();
    try {
      for (const isolation of ["repeatable read", "serializable"]) {
        await direct.query("begin isolation level " + isolation);
        await direct.query("set local role authenticated");
        await direct.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify(claims(owner.session)),
        ]);
        await assert.rejects(
          direct.query("select public.create_owner_shop_closure($1,$2,$3)", [
            randomUUID(),
            shop.id,
            day(55),
          ]),
          (e) => e.code === "PT503",
        );
        await direct.query("rollback");
      }
      await direct.query("begin");
      await direct.query("set local role authenticated");
      await direct.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      assert.equal(
        (
          await direct.query(
            "select public.create_owner_shop_closure($1,$2,$3) receipt",
            [randomUUID(), shop.id, day(55)],
          )
        ).rows[0].receipt.version,
        1,
      );
      await direct.query("commit");
    } finally {
      await direct.query("rollback");
      await direct.end();
    }
    // Exact helper boundary probes use genuine claims and an explicit internal
    // authorization timestamp; ordinary public expiry is tested with real waits.
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_hours_read to postgres with inherit false,set true",
      );
      await f.db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      await f.db.query("set local role maw3ady_hours_read");
      for (const [at, reason] of [
        [new Date(Date.parse(original.start) - 1), "entitlement_unavailable"],
        [original.start, "trial_available"],
        [new Date(Date.parse(original.finish) - 1), "trial_available"],
        [original.finish, "trial_expired"],
        [new Date(Date.parse(original.finish) + 1), "trial_expired"],
      ]) {
        assert.equal(
          (
            await f.db.query(
              "select maw3ady_private.hours_context($1,$2) value",
              [shop.id, at],
            )
          ).rows[0].value.access.reason,
          reason,
        );
      }
    } finally {
      await f.db.query("rollback");
    }
    for (const [table, idColumn, id, version, command] of [
      [
        "public.shop_weekly_hours",
        "shop_id",
        shop.id,
        1,
        () => save(owner, shop, p.emptyWeek(), 2147483647),
      ],
      [
        "public.shop_closures",
        "id",
        fault.closure_id,
        1,
        () =>
          change(owner, shop, fault.closure_id, 2147483647, {
            operation: "cancel",
          }),
      ],
    ]) {
      await hoursFixtureQuery(
        `update ${table} set version=2147483647 where ${idColumn}=$1`,
        [id],
      );
      try {
        const saved = await snapshot(shop);
        denied(await command(), 503, "temporarily_unavailable");
        await unchanged(shop, saved);
      } finally {
        await hoursFixtureQuery(
          `update ${table} set version=$2 where ${idColumn}=$1`,
          [id, version],
        );
      }
    }
    for (const [sql, values, codes] of [
      [
        "update public.shop_weekly_hours set version=0 where shop_id=$1",
        [shop.id],
        ["23514"],
      ],
      [
        "update public.shop_closures set ends_at=starts_at where id=$1",
        [fault.closure_id],
        ["23514"],
      ],
      [
        "update public.shop_closures set cancelled_at=clock_timestamp() where id=$1",
        [fault.closure_id],
        ["23514"],
      ],
      [
        "insert into maw3ady_private.hours_mutations(actor_user_id,request_id,shop_id,resource_kind,closure_id,operation,payload_hash,version,changed_at) values($1,$2,$3,'closure',$4,'create_closure',repeat('a',64),1,clock_timestamp())",
        [owner.id, randomUUID(), other.id, fault.closure_id],
        ["23503"],
      ],
    ]) {
      await f.db.query("begin");
      try {
        await f.db.query(
          "grant maw3ady_hours_command to postgres with inherit true,set true",
        );
        await assert.rejects(f.db.query(sql, values), (e) =>
          codes.includes(e.code),
        );
      } finally {
        await f.db.query("rollback");
      }
    }
    check(
      "hours-context before/start/end truth table, full entitlement flag denials, both version-exhaustion rollbacks and persisted value/tenant constraints",
    );
    // A migration-owned helper is replaced only as an explicitly owned fault
    // fixture, restored byte-for-byte before any further stage. No production hook.
    const zoneDef = (
      await f.db.query(
        "select pg_get_functiondef('maw3ady_private.hours_zone()'::regprocedure) value",
      )
    ).rows[0].value;
    await f.db.query(
      "grant maw3ady_hours_read to postgres with inherit true,set true",
    );
    await f.db.query(
      "grant create on schema maw3ady_private to maw3ady_hours_read",
    );
    try {
      await f.db.query(
        "create or replace function maw3ady_private.hours_zone() returns boolean language sql stable set search_path='' return false",
      );
      before = await snapshot(shop);
      assert.equal(
        ok(await week(owner, shop), "zone retained week").context.access.reason,
        "timezone_unavailable",
      );
      assertProjection(
        p.detailSchema,
        ok(
          await detail(owner, shop, initial.closure_id),
          "zone retained detail",
        ),
        "stored detail",
      );
      denied(await list(owner, shop), 503, "timezone_unavailable");
      denied(await create(owner, shop, day(56)), 503, "timezone_unavailable");
      assert(
        ok(await create(owner, shop, fields, key), "receipt without conversion")
          .replayed,
      );
      await unchanged(shop, before);
    } finally {
      await f.db.query(zoneDef);
      await f.db.query(
        "revoke create on schema maw3ady_private from maw3ady_hours_read",
      );
      await f.db.query("revoke maw3ady_hours_read from postgres");
    }
    check(
      "genuine-claim SQL, unsupported isolation, timezone failure retains stored reads/receipts and blocks conversion-dependent operations",
    );
    // Observe actual wait graphs; every command is sent before the tested change.
    async function beforeAuthorizationBarrier(kind) {
      const actor = await f.account(),
        target = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect();
      let pending, trialEvidence, preparedBan;
      try {
        activeTiming = { kind, point: "before_authorization", phase: "setup" };
        if (kind === "ban") {
          const start = performance.now();
          preparedBan = await options.prepareProviderUser(actor, "ban");
          activeTiming.prepareMs = performance.now() - start;
        }
        if (kind === "trial_expiry") {
          await f.db.query(
            "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '3 seconds' where id=$1",
            [target.id],
          );
          await f.db.query(
            "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where u.shop_id=s.id and s.id=$1",
            [target.id],
          );
        }
        await gate.query("begin");
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        await gate.query("select id from public.shops where id=$1 for update", [
          target.id,
        ]);
        pending = save(actor, target, days);
        const started = performance.now();
        activeTiming.phase = "awaiting_observed_wait";
        await blocked(pid);
        activeTiming.blockedObserved = true;
        activeTiming.waitObservedMs = performance.now() - started;
        activeTiming.phase = "mutation";
        if (kind === "trial_expiry") {
          trialEvidence = { before: await observeTrial(target.id) };
          assert(
            trialEvidence.before.before_end,
            "Observed wait begins before trial expiry",
          );
        }
        if (kind === "ban") await preparedBan.apply();
        if (kind === "session")
          assert.equal(
            (
              await f.request("/auth/v1/logout?scope=local", {
                token: actor.session.access_token,
                method: "POST",
              })
            ).status,
            204,
          );
        if (kind === "membership")
          await f.db.query(
            "update public.shop_members set is_active=false where shop_id=$1",
            [target.id],
          );
        if (kind === "shop_status")
          await gate.query(
            "update public.shops set status='suspended' where id=$1",
            [target.id],
          );
        if (kind === "subscription")
          await f.db.query(
            "update public.subscriptions set status='expired' where shop_id=$1",
            [target.id],
          );
        if (kind === "trial_expiry") {
          await waitUntil(
            async () =>
              (
                await f.db.query(
                  "select trial_ends_at<=clock_timestamp() done from public.subscriptions where shop_id=$1",
                  [target.id],
                )
              ).rows[0].done,
            "trial expiry",
          );
          trialEvidence.after = await observeTrial(target.id);
          assert.equal(trialEvidence.after.before_end, false);
          assert.equal(
            trialEvidence.after.trial_ends_at,
            trialEvidence.before.trial_ends_at,
          );
        }
        activeTiming.mutationFinishedMs = performance.now() - started;
        if (kind === "lock_timeout") {
          const response = await pending;
          activeTiming.response = {
            status: response.status,
            code: response.data?.code,
          };
          denied(response, 503, "temporarily_unavailable");
          await gate.query("commit");
        } else {
          activeTiming.phase = "release";
          await gate.query("commit");
          const reason =
            kind === "trial_expiry"
              ? "trial_expired"
              : kind === "subscription"
                ? "entitlement_unavailable"
                : ["membership", "shop_status"].includes(kind)
                  ? "hours_unavailable"
                  : "not_authorized";
          const response = await pending;
          activeTiming.response = {
            status: response.status,
            code: response.data?.code,
          };
          activeTiming.elapsedMs = performance.now() - started;
          denied(
            response,
            reason === "hours_unavailable"
              ? 404
              : reason === "entitlement_unavailable"
                ? 503
                : 403,
            reason,
          );
        }
        assert.equal(
          (
            await f.db.query(
              "select count(*)::int n from public.shop_weekly_hours where shop_id=$1",
              [target.id],
            )
          ).rows[0].n,
          0,
        );
        barriers.push({
          kind,
          point: "before_authorization",
          blockedObserved: true,
          noWrite: true,
          timing: { ...activeTiming, phase: "passed" },
          ...(trialEvidence ? { trialEvidence } : {}),
        });
      } finally {
        try {
          await gate.query("rollback");
          await gate.end();
          if (pending) await pending;
        } finally {
          await preparedBan?.close();
        }
      }
    }
    for (const kind of [
      "ban",
      "session",
      "trial_expiry",
      "membership",
      "shop_status",
      "subscription",
    ])
      await beforeAuthorizationBarrier(kind);
    check(
      "observed pre-point provider ban/logout, business revocation and trial expiry: no writes; independent lock-timeout case remains required last",
    );
    activeTiming = undefined;
    for (const kind of [
      "auth_revocation",
      "locked_membership",
      "locked_shop",
      "locked_subscription",
      "trial_expiry",
    ]) {
      const actor = await f.account(),
        target = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect(),
        writer = await options.connect();
      let pending, revocation, trialEvidence;
      try {
        if (kind === "trial_expiry") {
          await f.db.query(
            "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '3 seconds' where id=$1",
            [target.id],
          );
          await f.db.query(
            "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
            [target.id],
          );
        }
        await gate.query("select pg_advisory_lock(941422)");
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        await f.db.query(
          "create function maw3ady_private.hours_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941422); return new; end $$",
        );
        await f.db.query(
          "create trigger hours_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.hours_fixture_barrier()",
        );
        const request = randomUUID();
        pending = save(actor, target, days, 0, request);
        await blocked(pid);
        if (kind === "trial_expiry") {
          trialEvidence = { before: await observeTrial(target.id) };
          assert(
            trialEvidence.before.before_end,
            "Observed post-point wait begins before trial expiry",
          );
        }
        if (kind === "auth_revocation")
          assert.equal(
            (
              await f.request("/auth/v1/logout?scope=local", {
                token: actor.session.access_token,
                method: "POST",
              })
            ).status,
            204,
          );
        else if (kind === "trial_expiry") {
          await waitUntil(
            async () =>
              (
                await f.db.query(
                  "select trial_ends_at<=clock_timestamp() done from public.subscriptions where shop_id=$1",
                  [target.id],
                )
              ).rows[0].done,
            "post-point expiry",
          );
          trialEvidence.after = await observeTrial(target.id);
          assert.equal(trialEvidence.after.before_end, false);
          assert.equal(
            trialEvidence.after.trial_ends_at,
            trialEvidence.before.trial_ends_at,
          );
        } else {
          const sql =
            kind === "locked_membership"
              ? "update public.shop_members set is_active=false where shop_id=$1"
              : kind === "locked_shop"
                ? "update public.shops set status='suspended' where id=$1"
                : "update public.subscriptions set status='expired' where shop_id=$1";
          const writerPid = (await writer.query("select pg_backend_pid() pid"))
            .rows[0].pid;
          revocation = writer.query(sql, [target.id]);
          await waitUntil(
            async () =>
              (
                await f.db.query(
                  "select cardinality(pg_blocking_pids($1))>0 waiting",
                  [writerPid],
                )
              ).rows[0].waiting,
            "business revocation blocked",
          );
        }
        await gate.query("select pg_advisory_unlock(941422)");
        ok(await pending, "commit allowed after point");
        if (trialEvidence) {
          trialEvidence.receipt = (
            await f.db.query(
              "select changed_at::text changed_at,changed_at<$3::timestamptz before_end from maw3ady_private.hours_mutations where actor_user_id=$1 and request_id=$2",
              [actor.id, request, trialEvidence.before.trial_ends_at],
            )
          ).rows[0];
          assert(
            trialEvidence.receipt.before_end,
            "Persisted authorization stamp precedes trial expiry",
          );
        }
        if (revocation) await revocation;
        if (["locked_subscription", "trial_expiry"].includes(kind))
          assert(
            ok(
              await save(actor, target, days, 0, request),
              "post-point retained receipt",
            ).replayed,
          );
        else
          denied(
            await save(actor, target, days, 0, request),
            kind === "auth_revocation" ? 403 : 404,
            kind === "auth_revocation" ? "not_authorized" : "hours_unavailable",
          );
        barriers.push({
          kind,
          point: "after_authorization",
          blockedObserved: true,
          result: kind.startsWith("locked_")
            ? "business_change_waited_for_commit"
            : "authorized_commit_after_later_change",
          ...(trialEvidence ? { trialEvidence } : {}),
        });
      } finally {
        await gate.query("select pg_advisory_unlock_all()");
        if (pending) await pending;
        if (revocation) await revocation;
        await gate.end();
        await writer.end();
        await f.db.query(
          "drop trigger if exists hours_fixture_barrier on public.audit_log",
        );
        await f.db.query(
          "drop function if exists maw3ady_private.hours_fixture_barrier()",
        );
      }
    }
    check(
      "observed post-point Auth/expiry limitation and serialized membership/shop/subscription changes",
    );
    // Actual minute boundaries: valid future public creation, then wait to within
    // three seconds of its start, without forging clock/claims or weakening rules.
    for (const point of ["before_authorization", "after_authorization"]) {
      const actor = await f.account(),
        target = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect();
      let pending;
      const start = (
        await f.db.query(
          "select date_trunc('minute',clock_timestamp())+interval '1 minute' t",
        )
      ).rows[0].t.getTime();
      const input = timed(start, start + 60000),
        request = randomUUID();
      const receipt = ok(
        await create(actor, target, input, request),
        "future cutoff target",
      );
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select clock_timestamp()>=$1::timestamptz-interval '3 seconds' ready",
              [new Date(start)],
            )
          ).rows[0].ready,
        "approach actual closure start",
        65000,
      );
      try {
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        if (point === "before_authorization") {
          await gate.query("begin");
          await gate.query(
            "select id from public.shops where id=$1 for update",
            [target.id],
          );
        } else {
          await gate.query("select pg_advisory_lock(941422)");
          await f.db.query(
            "create function maw3ady_private.hours_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941422); return new; end $$",
          );
          await f.db.query(
            "create trigger hours_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.hours_fixture_barrier()",
          );
        }
        pending = change(actor, target, receipt.closure_id, 1, {
          operation: "cancel",
        });
        await blocked(pid);
        assert(
          (
            await f.db.query(
              "select clock_timestamp()<$1::timestamptz before",
              [new Date(start)],
            )
          ).rows[0].before,
        );
        await waitUntil(
          async () =>
            (
              await f.db.query(
                "select clock_timestamp()>=$1::timestamptz reached",
                [new Date(start)],
              )
            ).rows[0].reached,
          "actual start reached",
        );
        if (point === "before_authorization") {
          await gate.query("commit");
          denied(await pending, 409, "closure_started");
        } else {
          await gate.query("select pg_advisory_unlock(941422)");
          const r = ok(await pending, "post-point cutoff limitation");
          assert(Date.parse(r.changed_at) < start);
        }
        const snap = await snapshot(target);
        assert(
          ok(
            await create(actor, target, input, request),
            "create replay after start",
          ).replayed,
        );
        await unchanged(target, snap);
        barriers.push({
          kind: "closure_start",
          point,
          blockedObserved: true,
          actualFutureCreation: true,
        });
      } finally {
        await gate.query("rollback");
        await gate.query("select pg_advisory_unlock_all()");
        if (pending) await pending;
        await gate.end();
        if (point === "after_authorization") {
          await f.db.query(
            "drop trigger if exists hours_fixture_barrier on public.audit_log",
          );
          await f.db.query(
            "drop function if exists maw3ady_private.hours_fixture_barrier()",
          );
        }
      }
    }
    check(
      "actual future closure start crossed during observed waits: pre-point rejection, post-point permitted commit, and exact replay after start",
    );
    // Genuine token expiry is checked after a visible SQL wait, not merely gateway rejection.
    const expiring = await f.account(),
      expiryShop = await approvedServiceShop(f, reviewer, expiring),
      tokenGate = await options.connect();
    let tokenPending;
    try {
      const exp = claims(expiring.session).exp;
      console.log("Owner hours API: awaiting genuine JWT expiry");
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp()) >= $1-3 ready",
              [exp],
            )
          ).rows[0].ready,
        "approach token expiry",
        125000,
      );
      await tokenGate.query("begin");
      const pid = (await tokenGate.query("select pg_backend_pid() pid")).rows[0]
        .pid;
      await tokenGate.query(
        "select id from public.shops where id=$1 for update",
        [expiryShop.id],
      );
      tokenPending = save(expiring, expiryShop, days);
      await blocked(pid);
      assert(
        (
          await f.db.query(
            "select extract(epoch from clock_timestamp()) < $1 early",
            [exp],
          )
        ).rows[0].early,
      );
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp()) >= $1 expired",
              [exp],
            )
          ).rows[0].expired,
        "token expired",
      );
      await tokenGate.query("commit");
      denied(await tokenPending, 403, "not_authorized");
      barriers.push({
        kind: "genuine_jwt_expiry",
        point: "before_authorization",
        blockedObserved: true,
        providerTokenUnchanged: true,
      });
    } finally {
      await tokenGate.query("rollback");
      await tokenGate.end();
      if (tokenPending) await tokenPending;
    }
    // The other side of the JWT boundary: start while genuine claims are valid,
    // observe the post-authorization audit barrier, then cross expiry before commit.
    const afterExpiry = await f.account(),
      afterExpiryShop = await approvedServiceShop(f, reviewer, afterExpiry),
      afterExpiryGate = await options.connect();
    let afterExpiryPending;
    try {
      const exp = claims(afterExpiry.session).exp;
      console.log(
        "Owner hours API: awaiting post-authorization genuine JWT expiry",
      );
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp()) >= $1-3 ready",
              [exp],
            )
          ).rows[0].ready,
        "approach post-point JWT expiry",
        125000,
      );
      await afterExpiryGate.query("select pg_advisory_lock(941422)");
      const pid = (await afterExpiryGate.query("select pg_backend_pid() pid"))
        .rows[0].pid;
      await f.db.query(
        "create function maw3ady_private.hours_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941422); return new; end $$",
      );
      await f.db.query(
        "create trigger hours_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.hours_fixture_barrier()",
      );
      afterExpiryPending = save(afterExpiry, afterExpiryShop, days);
      await blocked(pid);
      assert(
        (
          await f.db.query(
            "select extract(epoch from clock_timestamp()) < $1 early",
            [exp],
          )
        ).rows[0].early,
      );
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp()) >= $1 expired",
              [exp],
            )
          ).rows[0].expired,
        "JWT expires after point",
      );
      await afterExpiryGate.query("select pg_advisory_unlock(941422)");
      const receipt = ok(
        await afterExpiryPending,
        "authorized commit after JWT expiry",
      );
      assert(
        (await week(afterExpiry, afterExpiryShop)).status >= 400,
        "Next request rejects expired provider token",
      );
      const stamp = (
        await f.db.query(
          "select extract(epoch from changed_at)::numeric < $1 before_expiry from maw3ady_private.hours_mutations where shop_id=$2 and version=$3",
          [exp, afterExpiryShop.id, receipt.version],
        )
      ).rows[0];
      assert(stamp.before_expiry);
      barriers.push({
        kind: "genuine_jwt_expiry",
        point: "after_authorization",
        blockedObserved: true,
        providerTokenUnchanged: true,
        result: "authorized_commit_after_expiry",
      });
    } finally {
      await afterExpiryGate.query("select pg_advisory_unlock_all()");
      if (afterExpiryPending) await afterExpiryPending;
      await afterExpiryGate.end();
      await f.db.query(
        "drop trigger if exists hours_fixture_barrier on public.audit_log",
      );
      await f.db.query(
        "drop function if exists maw3ady_private.hours_fixture_barrier()",
      );
    }
    await refresh(owner);
    await refresh(reviewer);
    const aal2 = await reviewActor(f, null),
      aal2shop = await approvedServiceShop(f, reviewer, aal2);
    ok(await save(aal2, aal2shop, days), "ordinary AAL2 owner");
    if (!options.hostedTarget) {
      const otpOwner = {
        email: `fictional-hours-${randomUUID()}@example.test`,
        password: `Fixture!9${randomUUID()}`,
      };
      f.secrets.push(otpOwner.password);
      otpOwner.id = ok(
        await f.request("/auth/v1/signup", { body: otpOwner }),
        "OTP fixture signup",
      ).id;
      const unverifiedPassword = await f.request(
        "/auth/v1/token?grant_type=password",
        { body: { email: otpOwner.email, password: otpOwner.password } },
      );
      assert(
        unverifiedPassword.status >= 400 &&
          !unverifiedPassword.data?.access_token,
        "Provider refuses a password session before email verification",
      );
      const confirmation = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "signup",
              email: otpOwner.email,
              token: await f.mailCode(otpOwner),
            },
          }),
          "OTP confirmation",
        ),
      );
      otpOwner.session = await f.login(otpOwner);
      const otpShop = await approvedServiceShop(f, reviewer, otpOwner);
      denied(
        await week({ session: confirmation }, otpShop),
        403,
        "not_authorized",
      );
    } else
      hostedPending.push(
        "unverified signup and confirmation-only denials require email provider",
      );
    const independent = await f.login(owner),
      old = owner.session;
    assert.equal(
      (
        await f.request("/auth/v1/logout?scope=local", {
          token: old.access_token,
          method: "POST",
        })
      ).status,
      204,
    );
    denied(await week({ session: old }, shop), 403, "not_authorized");
    owner.session = independent;
    ok(await week(owner, shop), "independent session");
    owner.session = f.remember(
      ok(
        await f.request("/auth/v1/token?grant_type=refresh_token", {
          body: { refresh_token: independent.refresh_token },
        }),
        "normal refresh",
      ),
    );
    ok(await week(owner, shop), "refreshed owner");
    if (!options.hostedTarget) {
      assert.equal(
        (await f.request("/auth/v1/recover", { body: { email: owner.email } }))
          .status,
        200,
      );
      const recovery = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: owner.email,
              token: await f.mailCode(owner, "recovery"),
            },
          }),
          "genuine recovery",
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
      before = await snapshot(shop);
      for (const session of [recovery, recovered]) {
        assert(claims(session).amr.some((a) => a.method === "otp"));
        assert(!claims(session).amr.some((a) => a.method === "password"));
        await deniedAll(
          { session },
          shop,
          fields,
          key,
          initial.closure_id,
          403,
          "not_authorized",
        );
      }
      await unchanged(shop, before);
    } else
      hostedPending.push(
        "recovery and refreshed recovery denials require email provider",
      );
    owner.session = await f.login(owner);
    check(
      options.hostedTarget
        ? "AAL1/AAL2 owners, unchanged genuine JWT expiry, local logout, independent session and refresh; email cases pending"
        : "AAL1/AAL2 real owners, unchanged genuine JWT expiry, confirmation-only/recovery/refreshed recovery denial, local logout, independent session and refresh",
    );
    const second = await approvedServiceShop(f, reviewer, owner);
    await f.db.query(
      "update public.shop_members set is_active=false where shop_id=$1",
      [shop.id],
    );
    denied(await create(owner, second, day(60), key), 409, "hours_key_reused");
    await f.db.query(
      "update public.shop_members set is_active=true where shop_id=$1",
      [shop.id],
    );
    const serviceKey = randomUUID(),
      service = ok(
        await f.rpc(owner.session, "create_owner_service", {
          request_id: serviceKey,
          shop_id: shop.id,
          fields: sampleService(),
        }),
        "affected service create",
      );
    assert(
      ok(
        await f.rpc(owner.session, "create_owner_service", {
          request_id: serviceKey,
          shop_id: shop.id,
          fields: sampleService(),
        }),
        "affected service replay",
      ).replayed,
    );
    ok(
      await f.rpc(owner.session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: service.service_id,
        expected_version: 1,
        change: { operation: "set_active", is_active: true },
      }),
      "affected service state change",
    );
    const audits = (
      await f.db.query(
        "select actor_user_id,actor_type,actor_admin_id,details from public.audit_log where entity_id=$1 and action in ('shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled')",
        [shop.id],
      )
    ).rows;
    for (const a of audits) {
      assert.equal(a.actor_user_id, owner.id);
      assert.equal(a.actor_type, "user");
      assert.equal(a.actor_admin_id, null);
      assert.deepEqual(Object.keys(a.details).sort(), [
        "after_version",
        "before_version",
        "changed_fields",
        "closure_id",
        "request_id",
        "resource_kind",
      ]);
      assert.deepEqual(
        a.details.changed_fields,
        [...a.details.changed_fields].sort(),
      );
      assert(!JSON.stringify(a).includes("private reason"));
    }
    const receipts = (
      await f.db.query(
        "select request_id,resource_kind,closure_id,version,changed_at from maw3ady_private.hours_mutations where shop_id=$1",
        [shop.id],
      )
    ).rows;
    for (const r of receipts) {
      const history = (
        await f.db.query(
          `select before_state,after_state,changed_at from maw3ady_private.${r.resource_kind === "weekly" ? "shop_hours_history" : "shop_closure_history"} where shop_id=$1 and version=$2 ${r.resource_kind === "closure" ? "and closure_id=$3" : ""}`,
          [
            shop.id,
            r.version,
            ...(r.resource_kind === "closure" ? [r.closure_id] : []),
          ],
        )
      ).rows;
      assert.equal(history.length, 1);
      assert.equal(history[0].changed_at.getTime(), r.changed_at.getTime());
      assert.equal(history[0].after_state.version, r.version);
      assert.equal(history[0].before_state?.version ?? 0, r.version - 1);
    }
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.hours_mutations r join public.audit_log a on a.details->>'request_id'=r.request_id::text where r.shop_id=$1 and a.created_at<>r.changed_at",
          [shop.id],
        )
      ).rows[0].n,
      0,
    );
    const weeklyHistory = (
      await f.db.query(
        "select shop_id,version,before_state,after_state from maw3ady_private.shop_hours_history where shop_id=any($1::uuid[]) order by shop_id,version",
        [ownedShopIds],
      )
    ).rows;
    const closureHistory = (
      await f.db.query(
        "select shop_id,closure_id,version,before_state,after_state from maw3ady_private.shop_closure_history where shop_id=any($1::uuid[]) order by closure_id,version",
        [ownedShopIds],
      )
    ).rows;
    for (const history of [weeklyHistory, closureHistory]) {
      const previous = new Map();
      for (const row of history) {
        const identity = row.closure_id ?? row.shop_id;
        if (previous.has(identity))
          assert.deepEqual(row.before_state, previous.get(identity));
        else if (row.closure_id) assert.equal(row.before_state, null);
        else
          assert.deepEqual(row.before_state, {
            version: 0,
            days: p.emptyWeek(),
            timezone: "Asia/Beirut",
            updated_by: null,
            updated_at: null,
          });
        previous.set(identity, row.after_state);
      }
    }
    const targetHistory = closureHistory.filter(
      (h) => h.closure_id === initial.closure_id,
    );
    assert.deepEqual(
      targetHistory.map((h) => ({
        version: h.version,
        fields: h.after_state.fields,
        cancelled: h.after_state.cancelled_at !== null,
      })),
      [
        {
          version: 1,
          fields: { ...fields, reason: "Fictional private reason" },
          cancelled: false,
        },
        {
          version: 2,
          fields: day(4, 1, "Corrected private"),
          cancelled: false,
        },
        { version: 3, fields: day(4, 1, "Corrected private"), cancelled: true },
      ],
    );
    for (const row of targetHistory) {
      assert.equal(row.after_state.created_by, owner.id);
      assert.equal(row.after_state.updated_by, owner.id);
      assert.equal(row.after_state.resolution_version, 1);
      assert.equal(row.after_state.timezone, "Asia/Beirut");
      assert.equal(
        row.after_state.resolved_start_offset,
        formatInTimeZone(row.after_state.starts_at, "Asia/Beirut", "xxx"),
      );
      assert.equal(
        row.after_state.resolved_end_offset,
        formatInTimeZone(row.after_state.ends_at, "Asia/Beirut", "xxx"),
      );
      assert.equal(
        row.after_state.cancelled_by,
        row.version === 3 ? owner.id : null,
      );
    }
    // These SQL comparisons retain all six timestamp fractional digits. They
    // independently require exactly one audit and history event per receipt.
    assert.equal(
      (
        await f.db.query(
          `with history as (
      select shop_id,'weekly' resource_kind,null::uuid closure_id,version,actor_user_id,changed_at,before_state,after_state from maw3ady_private.shop_hours_history
      union all select shop_id,'closure',closure_id,version,actor_user_id,changed_at,before_state,after_state from maw3ady_private.shop_closure_history
    ) select count(*)::int n from maw3ady_private.hours_mutations r where r.shop_id=any($1::uuid[]) and (
      (select count(*) from public.audit_log a where a.entity_id=r.shop_id and a.details->>'request_id'=r.request_id::text and a.created_at=r.changed_at and a.actor_user_id=r.actor_user_id and (a.details->>'after_version')::integer=r.version)<>1
      or (select count(*) from history h where h.shop_id=r.shop_id and h.resource_kind=r.resource_kind and h.closure_id is not distinct from r.closure_id and h.version=r.version and h.actor_user_id=r.actor_user_id and h.changed_at=r.changed_at and (h.after_state->>'updated_at')::timestamptz=r.changed_at and (h.after_state->>'updated_by')::uuid=r.actor_user_id)<>1)`,
          [ownedShopIds],
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (
        await f.db.query(
          "select (select count(*) from public.audit_log where action in ('shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled') and entity_id=any($1::uuid[]))-(select count(*) from maw3ady_private.hours_mutations where shop_id=any($1::uuid[])) n",
          [ownedShopIds],
        )
      ).rows[0].n,
      "0",
    );
    for (const row of closureHistory.filter(
      (h, i, all) => !all[i + 1] || all[i + 1].closure_id !== h.closure_id,
    )) {
      const c = (
        await f.db.query(
          `select (to_jsonb(c)-'id')||jsonb_build_object('closure_id',id,'starts_at',to_char(starts_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'ends_at',to_char(ends_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_at',to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'updated_at',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'cancelled_at',to_char(cancelled_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) value from public.shop_closures c where id=$1`,
          [row.closure_id],
        )
      ).rows[0].value;
      assert.deepEqual(
        row.after_state,
        c,
        "Full current closure equals final immutable snapshot",
      );
    }
    for (const row of weeklyHistory.filter(
      (h, i, all) => !all[i + 1] || all[i + 1].shop_id !== h.shop_id,
    )) {
      const w = (
        await f.db.query(
          `select (to_jsonb(w)-'shop_id')||jsonb_build_object('updated_at',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) value from public.shop_weekly_hours w where shop_id=$1`,
          [row.shop_id],
        )
      ).rows[0].value;
      assert.deepEqual(row.after_state, w);
    }
    check(
      "full immutable before/after chains and current snapshots; explicit private reason, actor, resolution and cancellation facts; exact microsecond stamps and one-to-one receipt/audit/history",
    );
    const finalOriginal = (
      await f.db.query(
        "select s.created_at::text created_at,u.trial_started_at::text start,u.trial_ends_at::text finish from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows[0];
    assert.deepEqual(finalOriginal, original);
    check(
      "hidden prior-target key reveals no receipt; service mutation/replay regression, exact audit/history/receipt stamps and versions; original shop/trial unchanged",
    );
    const quotaOwner = await f.account(),
      applications = [];
    for (let i = 0; i < 3; i++)
      applications.push(
        await reviewApplication(f, quotaOwner, {
          name: `Fictional Hours Regression ${i}`,
        }),
      );
    const application = applications[0];
    denied(
      await f.rpc(quotaOwner.session, "submit_shop_application", {
        request_id: randomUUID(),
        application: application.application,
      }),
      429,
      "submission_limit_reached",
    );
    const replay = ok(
      await f.rpc(quotaOwner.session, "submit_shop_application", {
        request_id: application.request_id,
        application: application.application,
      }),
      "onboarding replay at quota",
    );
    assert.equal(replay.shop_id, application.id);
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from public.subscriptions u join public.shops s on s.id=u.shop_id where s.submitted_by=$1 and u.trial_started_at=s.created_at and u.trial_ends_at=s.created_at+interval '720 hours'",
          [quotaOwner.id],
        )
      ).rows[0].n,
      3,
    );
    reviewer.session = f.remember(
      ok(
        await f.request("/auth/v1/token?grant_type=refresh_token", {
          body: { refresh_token: reviewer.session.refresh_token },
        }),
        "reviewer refresh for targeted regression",
      ),
    );
    for (const [target, decision] of [
      [applications[0], "approve"],
      [applications[1], "reject"],
    ]) {
      const info = ok(
        await f.rpc(reviewer.session, "admin_shop_application_detail", {
          shop_id: target.id,
        }),
        "review regression detail",
      );
      const command = {
        request_id: randomUUID(),
        shop_id: target.id,
        expected_review_token: info.review_token,
        decision,
        rejection_reason:
          decision === "reject" ? "Fictional review reason" : null,
      };
      const decided = ok(
        await f.rpc(reviewer.session, "decide_shop_application", command),
        "review regression",
      );
      assert.equal(
        decided.status,
        decision === "approve" ? "active" : "rejected",
      );
      assert(
        ok(
          await f.rpc(reviewer.session, "decide_shop_application", command),
          "review receipt replay",
        ).replayed,
      );
      const outcomes = ok(
        await f.rpc(quotaOwner.session, "owner_shop_applications"),
        "owner outcomes",
      );
      assert(
        outcomes.some(
          (x) => x.shop_id === target.id && x.status === decided.status,
        ),
      );
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int n from public.audit_log where entity_id=$1 and action in ('shop.application_approved','shop.application_rejected')",
            [target.id],
          )
        ).rows[0].n,
        1,
      );
    }
    const late = applications[2];
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [late.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [late.id],
    );
    const lateInfo = ok(
      await f.rpc(reviewer.session, "admin_shop_application_detail", {
        shop_id: late.id,
      }),
      "late review detail",
    );
    ok(
      await f.rpc(reviewer.session, "decide_shop_application", {
        request_id: randomUUID(),
        shop_id: late.id,
        expected_review_token: lateInfo.review_token,
        decision: "approve",
        rejection_reason: null,
      }),
      "late approval",
    );
    assert.equal(
      ok(await week(quotaOwner, late), "late approved hours").context.access
        .reason,
      "trial_expired",
    );
    denied(await save(quotaOwner, late, days), 403, "trial_expired");
    check(
      "affected onboarding three-per-24h quota/trial/replay and real TOTP approve/reject/outcome/audit regressions; late approval does not restart hours trial",
    );

    const stateHash = (state) =>
      createHash("sha256").update(JSON.stringify(state)).digest("hex");
    const retainedAfter = await retainedHoursState(ownedShopIds);
    provenance.retainedHoursState = {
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
      provenance.retainedHoursState.afterSha256,
      provenance.retainedHoursState.beforeSha256,
      "every preexisting hours, history, receipt and related audit row is unchanged",
    );
    check(
      "earlier fixture rows remain exactly unchanged while every newly owned shop's complete histories are verified",
    );
    // Run this independent gate last: a transport abort must never be treated as
    // drained backend work followed by more acceptance. Its original response,
    // watchdog, wait barrier and no-write assertions remain unchanged.
    await fs.writeFile(
      path.join(options.artifactDir, "hours-api-independent-tail.json"),
      JSON.stringify(
        {
          checks,
          barriers,
          provenance,
          pending: [
            ...hostedPending,
            "original pre-authorization lock_timeout gate has not yet completed",
          ],
        },
        null,
        2,
      ),
      { flag: "wx" },
    );
    const beforeLockTimeout = await retainedHoursState();
    await beforeAuthorizationBarrier("lock_timeout");
    assert.deepEqual(
      await retainedHoursState(),
      beforeLockTimeout,
      "successful lock-timeout case leaves every hours/history/receipt/audit row unchanged",
    );
    check(
      "observed pre-point lock timeout: original503 response, watchdog and complete no-write invariants pass",
    );
    return { pending: hostedPending, checks, barriers, provenance };
  } catch (error) {
    await fs.writeFile(
      path.join(options.artifactDir, "hours-api-failure.json"),
      JSON.stringify(
        { checks, barriers, activeTiming, recentRequests: f.events.slice(-16) },
        null,
        2,
      ),
    );
    throw error;
  } finally {
    options.assertCleanDiagnostics(f.secrets);
    await f.db.end();
  }
}
