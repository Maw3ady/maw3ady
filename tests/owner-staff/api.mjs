import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import ts from "typescript";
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
import { staffTables, staffRpcs } from "./acceptance.mjs";
import { fixtureCleanup } from "./fixture-cleanup.mjs";
export const claims = (s) =>
  JSON.parse(Buffer.from(s.access_token.split(".")[1], "base64url"));
let loaded;
export function staffSchema() {
  return (loaded ??= (async () => {
    const code = ts.transpileModule(
      await fs.readFile(
        new URL("../../lib/owner-staff/policy.ts", import.meta.url),
        "utf8",
      ),
      {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        },
      },
    ).outputText;
    return import(
      "data:text/javascript;base64," +
        Buffer.from(
          code.replace(
            'from "zod"',
            "from " + JSON.stringify(import.meta.resolve("zod")),
          ),
        ).toString("base64")
    );
  })());
}
export async function snapshot(f, shop) {
  const result = {};
  for (const table of staffTables)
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
}
export async function runOwnerStaffApiTests(options) {
  const hostedPending = [];
  const f = await adminFixture(options),
    checks = [],
    p = await staffSchema();
  const check = (s) => {
    checks.push(s);
    console.log("Owner staff API: " + s);
  };
  const create = (
    a,
    s,
    fields = { name: "Fictional staff", display_order: 0 },
    ids = [],
    key = randomUUID(),
  ) =>
    f.rpc(a.session, "create_owner_staff", {
      request_id: key,
      shop_id: s.id,
      fields,
      service_ids: ids,
    });
  const change = (a, s, id, v, change, key = randomUUID()) =>
    f.rpc(a.session, "change_owner_staff", {
      request_id: key,
      shop_id: s.id,
      staff_id: id,
      expected_version: v,
      change,
    });
  const detail = (a, s, id) =>
    f.rpc(a.session, "owner_staff_detail", { shop_id: s.id, staff_id: id });
  const list = (a, s, args = {}) =>
    f.rpc(a.session, "owner_staff_catalog", { shop_id: s.id, ...args });
  const svc = (a, s, name = "Fictional service") =>
    f.rpc(a.session, "create_owner_service", {
      request_id: randomUUID(),
      shop_id: s.id,
      fields: sampleService({ name }),
    });
  const svcChange = (a, s, id, v, c) =>
    f.rpc(a.session, "change_owner_service", {
      request_id: randomUUID(),
      shop_id: s.id,
      service_id: id,
      expected_version: v,
      change: c,
    });
  const unchanged = async (s, before) =>
    assert.deepEqual(await snapshot(f, s), before);
  const refresh = async (a) => {
    if (claims(a.session).exp * 1000 < Date.now() + 20000)
      a.session = await f.login(a);
  };
  const allCalls = (a, s, id, key) => [
    () => list(a, s),
    () => detail(a, s, id),
    () => f.rpc(a.session, "owner_staff_service_options", { shop_id: s.id }),
    () => create(a, s, { name: "Fictional staff", display_order: 0 }, [], key),
    () => change(a, s, id, 1, { operation: "archive" }),
  ];
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner),
      second = await approvedServiceShop(f, reviewer, owner),
      other = await approvedServiceShop(f, reviewer, foreign),
      pending = await reviewApplication(f, owner);
    const a = ok(
        await svc(owner, shop, "Fictional active service"),
        "service fixture",
      ),
      b = ok(
        await svc(owner, shop, "Fictional inactive service"),
        "service fixture",
      ),
      foreignService = ok(await svc(owner, second), "second service");
    ok(
      await svcChange(owner, shop, a.service_id, 1, {
        operation: "set_active",
        is_active: true,
      }),
      "activate service",
    );
    const accounts = async () => {
      const rows = {};
      for (const table of [
        "auth.users",
        "auth.sessions",
        "public.user_profiles",
        "public.shop_members",
      ])
        rows[table] = (
          await f.db.query(`select count(*)::int n from ${table}`)
        ).rows[0].n;
      return rows;
    };
    const counts = await accounts();
    const empty = ok(await list(owner, shop), "empty catalog");
    assertProjection(p.catalogSchema, empty, "catalog exact projection");
    assert(empty.context.access.can_write);
    assert.equal(empty.items.length, 0);
    const key = randomUUID(),
      first = ok(
        await create(
          owner,
          shop,
          { name: "  Fictional staff  " },
          [b.service_id, a.service_id],
          key,
        ),
        "inactive create",
      );
    assertProjection(p.receiptSchema, first, "receipt exact projection");
    let d = ok(await detail(owner, shop, first.staff_id), "staff detail");
    assertProjection(p.detailSchema, d, "detail exact projection");
    assert.equal(d.staff.version, 1);
    assert.equal(d.staff.is_active, false);
    assert.equal(d.staff.assignments.length, 2);
    assert(d.staff.assignments.every((x) => !x.catalog_eligible));
    let before = await snapshot(f, shop);
    assert.deepEqual(
      ok(
        await create(
          owner,
          shop,
          { name: "Fictional staff", display_order: 0 },
          [a.service_id.toUpperCase(), b.service_id],
          key,
        ),
        "canonical replay",
      ),
      { ...first, replayed: true },
    );
    await unchanged(shop, before);
    denied(
      await create(owner, shop, { name: "Changed" }, [], key),
      409,
      "staff_key_reused",
    );
    denied(
      await change(
        owner,
        shop,
        first.staff_id,
        1,
        { operation: "archive" },
        key,
      ),
      409,
      "staff_key_reused",
    );
    denied(
      await create(owner, second, { name: "Fictional staff" }, [], key),
      409,
      "staff_key_reused",
    );
    await unchanged(shop, before);
    for (const invalid of [
      { name: "x" },
      { name: "x\ny" },
      { name: "x".repeat(101) },
      { name: "Valid", display_order: 1.1 },
      { name: "Valid", display_order: 10000 },
      { name: "Valid", user_id: owner.id },
      { name: "Valid", is_active: true },
      { name: "Valid", hours: [] },
      { name: "Valid", email: "private@example.test" },
    ])
      denied(await create(owner, shop, invalid), 400, "invalid_staff_request");
    for (const ids of [
      [a.service_id, a.service_id.toUpperCase()],
      [null],
      ["bad"],
      null,
      {},
      Array.from({ length: 101 }, () => randomUUID()),
    ])
      denied(
        await create(owner, shop, { name: "Valid" }, ids),
        400,
        "invalid_staff_request",
      );
    for (const c of [
      { operation: "update", fields: { name: "Name", display_order: 0 } },
      { operation: "update", fields: { name: "Name" }, service_ids: [] },
      { operation: "set_active", is_active: "true" },
      { operation: "archive", restore: true },
      { operation: "restore" },
    ])
      denied(
        await change(owner, shop, first.staff_id, 1, c),
        400,
        "invalid_staff_request",
      );
    for (const ids of [
      [foreignService.service_id],
      [randomUUID()],
      [a.service_id, foreignService.service_id],
    ])
      denied(
        await create(owner, shop, { name: "Valid" }, ids),
        409,
        "assignment_unavailable",
      );
    await unchanged(shop, before);
    for (const target of [second, other, pending, { id: randomUUID() }]) {
      if (target === second) continue;
      for (const call of allCalls(owner, target, first.staff_id, key))
        denied(await call(), 404, "staff_unavailable");
    }
    for (const call of allCalls(foreign, shop, first.staff_id, key))
      denied(await call(), 404, "staff_unavailable");
    denied(
      await detail(owner, second, first.staff_id),
      404,
      "staff_unavailable",
    );
    denied(
      await change(owner, second, first.staff_id, 1, { operation: "archive" }),
      404,
      "staff_unavailable",
    );
    for (const table of staffTables.filter((t) => t.startsWith("public.")))
      for (const session of [null, owner.session])
        for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
          const r = await f.request(
            "/rest/v1/" +
              table.split(".")[1] +
              (method === "DELETE" || method === "PATCH"
                ? "?" +
                  (table === "public.staff" ? "id" : "staff_id") +
                  "=eq." +
                  first.staff_id
                : ""),
            {
              token: session?.access_token,
              method,
              ...(method === "POST" || method === "PATCH" ? { body: {} } : {}),
            },
          );
          assert(
            [401, 403].includes(r.status),
            `raw ${table} ${method}: HTTP ${r.status} ${r.data?.code ?? "no code"}`,
          );
        }
    for (const fn of [
      "staff_context",
      "staff_projection",
      "staff_ids",
      "mutate_staff",
    ])
      assert.equal((await f.rpc(owner.session, fn, {})).status, 404);
    for (const fn of staffRpcs)
      assert([401, 404].includes((await f.rpc(null, fn, {})).status));
    check(
      "strict shapes, UUID sets, canonical exact replay, target and cross-shop denials, raw table and helper closure",
    );
    ok(
      await change(owner, shop, first.staff_id, 1, {
        operation: "set_active",
        is_active: true,
      }),
      "activate profile",
    );
    d = ok(await detail(owner, shop, first.staff_id), "eligible detail");
    assert.equal(
      d.staff.assignments.filter((s) => s.catalog_eligible).length,
      1,
    );
    before = await snapshot(f, shop);
    ok(
      await svcChange(owner, shop, a.service_id, 2, {
        operation: "set_active",
        is_active: false,
      }),
      "deactivate service",
    );
    assert(
      ok(
        await detail(owner, shop, first.staff_id),
        "ineligible",
      ).staff.assignments.every((s) => !s.catalog_eligible),
    );
    // Service audit is affected; staff state/history/receipt must not change.
    const staffSame = await snapshot(f, shop);
    for (const table of staffTables)
      assert.deepEqual(staffSame[table], before[table]);
    ok(
      await svcChange(owner, shop, a.service_id, 3, {
        operation: "set_active",
        is_active: true,
      }),
      "reactivate service",
    );
    assert.equal(
      ok(
        await detail(owner, shop, first.staff_id),
        "automatic eligibility",
      ).staff.assignments.filter((s) => s.catalog_eligible).length,
      1,
    );
    before = await snapshot(f, shop);
    const serviceEdit = {
      request_id: randomUUID(),
      shop_id: shop.id,
      service_id: a.service_id,
      expected_version: 4,
      change: {
        operation: "update",
        fields: sampleService({
          name: "Renamed fictional service",
          price_usd: "15.00",
          duration_minutes: 45,
        }),
      },
    };
    const editedService = ok(
      await f.rpc(owner.session, "change_owner_service", serviceEdit),
      "affected service edit",
    );
    assert.deepEqual(
      ok(
        await f.rpc(owner.session, "change_owner_service", serviceEdit),
        "affected service exact replay",
      ),
      { ...editedService, replayed: true },
    );
    const afterServiceEdit = await snapshot(f, shop);
    for (const table of staffTables)
      assert.deepEqual(afterServiceEdit[table], before[table]);
    assert.equal(
      ok(
        await detail(owner, shop, first.staff_id),
        "live service name after edit",
      ).staff.assignments.find((s) => s.service_id === a.service_id)
        .service_name,
      "Renamed fictional service",
    );
    ok(
      await svcChange(owner, shop, b.service_id, 1, { operation: "archive" }),
      "archive service",
    );
    d = ok(
      await detail(owner, shop, first.staff_id),
      "retained archived association",
    );
    assert(
      d.staff.assignments.find((s) => s.service_id === b.service_id)
        .service_archived_at,
    );
    const optionsRead = ok(
      await f.rpc(owner.session, "owner_staff_service_options", {
        shop_id: shop.id,
      }),
      "options",
    );
    assertProjection(p.optionsSchema, optionsRead, "options projection");
    assert(!optionsRead.items.some((s) => s.service_id === b.service_id));
    denied(
      await create(owner, shop, { name: "Archived assignment" }, [
        b.service_id,
      ]),
      409,
      "assignment_unavailable",
    );
    ok(
      await change(owner, shop, first.staff_id, 2, {
        operation: "update",
        fields: { name: "Renamed fictional staff", display_order: 1 },
        service_ids: [a.service_id, b.service_id],
      }),
      "retain archived on edit",
    );
    ok(
      await change(owner, shop, first.staff_id, 3, {
        operation: "update",
        fields: { name: "Renamed fictional staff", display_order: 1 },
        service_ids: [a.service_id],
      }),
      "remove archived link",
    );
    denied(
      await change(owner, shop, first.staff_id, 4, {
        operation: "update",
        fields: { name: "Renamed fictional staff", display_order: 1 },
        service_ids: [a.service_id, b.service_id],
      }),
      409,
      "assignment_unavailable",
    );
    before = await snapshot(f, shop);
    denied(
      await change(owner, shop, first.staff_id, 4, {
        operation: "update",
        fields: { name: "Renamed fictional staff", display_order: 1 },
        service_ids: [a.service_id],
      }),
      409,
      "staff_unchanged",
    );
    await unchanged(shop, before);
    ok(
      await change(owner, shop, first.staff_id, 4, {
        operation: "set_active",
        is_active: false,
      }),
      "deactivate profile",
    );
    ok(
      await change(owner, shop, first.staff_id, 5, {
        operation: "set_active",
        is_active: true,
      }),
      "reactivate profile",
    );
    const archiveKey = randomUUID();
    const archived = ok(
      await change(
        owner,
        shop,
        first.staff_id,
        6,
        { operation: "archive" },
        archiveKey,
      ),
      "terminal archive",
    );
    before = await snapshot(f, shop);
    for (const c of [
      { operation: "archive" },
      { operation: "set_active", is_active: true },
      {
        operation: "update",
        fields: { name: "Again", display_order: 0 },
        service_ids: [],
      },
    ])
      denied(
        await change(owner, shop, first.staff_id, 7, c),
        409,
        "staff_archived",
      );
    assert.deepEqual(
      ok(
        await change(
          owner,
          shop,
          first.staff_id,
          6,
          { operation: "archive" },
          archiveKey,
        ),
        "archive recovery",
      ),
      { ...archived, replayed: true },
    );
    assert.deepEqual(
      ok(
        await create(
          owner,
          shop,
          { name: "Fictional staff" },
          [a.service_id, b.service_id],
          key,
        ),
        "create recovery after service and staff archive",
      ),
      { ...first, replayed: true },
    );
    await unchanged(shop, before);
    assert.deepEqual(
      await accounts(),
      counts,
      "catalog mutations never create accounts/sessions/members/profiles",
    );
    const heads = (
      await f.db.query(
        "select h.*,extract(epoch from h.changed_at)*1000000 as change_micro,extract(epoch from h.created_at)*1000000 as create_micro,extract(epoch from h.archived_at)*1000000 as archive_micro from maw3ady_private.staff_history h where staff_id=$1 order by version",
        [first.staff_id],
      )
    ).rows;
    const historyReceipts = (
      await f.db.query(
        "select m.*,extract(epoch from m.changed_at)*1000000 as change_micro from maw3ady_private.staff_mutations m where staff_id=$1 order by version",
        [first.staff_id],
      )
    ).rows;
    const audits = (
      await f.db.query(
        "select a.*,extract(epoch from a.created_at)*1000000 as change_micro from public.audit_log a where details->>'staff_id'=$1 order by (details->>'after_version')::int",
        [first.staff_id],
      )
    ).rows;
    const links = (
      await f.db.query(
        "select version,service_id,shop_id,staff_id from maw3ady_private.staff_history_services where staff_id=$1 order by version,service_id",
        [first.staff_id],
      )
    ).rows;
    assert.equal(heads.length, 7);
    assert.equal(historyReceipts.length, 7);
    assert.equal(audits.length, 7);
    assert.equal(new Set(historyReceipts.map((r) => r.id)).size, 7);
    assert.equal(new Set(historyReceipts.map((r) => r.request_id)).size, 7);
    const operations = [
      "create",
      "set_active",
      "update",
      "update",
      "set_active",
      "set_active",
      "archive",
    ];
    const actions = [
      "created",
      "activated",
      "updated",
      "updated",
      "deactivated",
      "activated",
      "archived",
    ];
    const changes = [
      ["display_order", "is_active", "name", "service_ids"],
      ["is_active"],
      ["display_order", "name"],
      ["service_ids"],
      ["is_active"],
      ["is_active"],
      ["archived_at", "archived_by", "is_active"],
    ];
    for (let i = 0; i < 7; i++) {
      const h = heads[i],
        r = historyReceipts[i],
        audit = audits[i],
        v = i + 1;
      assert.deepEqual(
        {
          staff_id: h.staff_id,
          shop_id: h.shop_id,
          version: h.version,
          name: h.name,
          display_order: h.display_order,
          is_active: h.is_active,
          created_by: h.created_by,
          actor_user_id: h.actor_user_id,
          archived_by: h.archived_by,
        },
        {
          staff_id: first.staff_id,
          shop_id: shop.id,
          version: v,
          name: i < 2 ? "Fictional staff" : "Renamed fictional staff",
          display_order: i < 2 ? 0 : 1,
          is_active: [false, true, true, true, false, true, false][i],
          created_by: owner.id,
          actor_user_id: owner.id,
          archived_by: i === 6 ? owner.id : null,
        },
      );
      assert.equal(h.create_micro, heads[0].change_micro);
      assert.equal(h.archive_micro, i === 6 ? h.change_micro : null);
      assert.deepEqual(
        links
          .filter((l) => l.version === v)
          .map((l) => ({
            staff_id: l.staff_id,
            shop_id: l.shop_id,
            service_id: l.service_id,
          })),
        (i < 3 ? [a.service_id, b.service_id].sort() : [a.service_id]).map(
          (service_id) => ({
            staff_id: first.staff_id,
            shop_id: shop.id,
            service_id,
          }),
        ),
      );
      assert.deepEqual(
        {
          staff_id: r.staff_id,
          shop_id: r.shop_id,
          version: r.version,
          operation: r.operation,
          actor: r.actor_user_id,
          normalization: r.normalization_version,
        },
        {
          staff_id: first.staff_id,
          shop_id: shop.id,
          version: v,
          operation: operations[i],
          actor: owner.id,
          normalization: 1,
        },
      );
      assert.match(r.id, /^[a-f0-9-]{36}$/);
      assert.match(r.payload_hash, /^[a-f0-9]{64}$/);
      assert.equal(r.change_micro, h.change_micro);
      assert.equal(audit.change_micro, h.change_micro);
      assert.deepEqual(
        {
          actor_type: audit.actor_type,
          actor_user_id: audit.actor_user_id,
          actor_admin_id: audit.actor_admin_id,
          action: audit.action,
          entity_type: audit.entity_type,
          entity_id: audit.entity_id,
        },
        {
          actor_type: "user",
          actor_user_id: owner.id,
          actor_admin_id: null,
          action: "staff." + actions[i],
          entity_type: "shop",
          entity_id: shop.id,
        },
      );
      assert.deepEqual(audit.details, {
        staff_id: first.staff_id,
        request_id: r.request_id,
        before_version: i === 0 ? null : i,
        after_version: v,
        changed_fields: changes[i],
      });
    }
    assert.equal(historyReceipts[0].request_id, key);
    assert.equal(historyReceipts[6].request_id, archiveKey);
    assert.equal(
      (
        await f.db.query(
          "select extract(epoch from updated_at)*1000000 stamp from public.staff where id=$1",
          [first.staff_id],
        )
      ).rows[0].stamp,
      heads[6].change_micro,
    );
    check(
      "inactive creation, service and profile lifecycle, retained archived links/removal/re-add denial, automatic eligibility, complete immutable history, atomic stamps and account independence",
    );

    await refresh(owner);
    const ck = randomUUID();
    const concurrent = await Promise.all([
      create(owner, shop, { name: "Concurrent" }, [], ck),
      create(owner, shop, { name: "Concurrent" }, [], ck),
    ]);
    const receipts = concurrent.map((r) => ok(r, "same-key concurrency"));
    assert.equal(new Set(receipts.map((r) => r.staff_id)).size, 1);
    assert.deepEqual(receipts.map((r) => r.replayed).sort(), [false, true]);
    const ci = receipts[0].staff_id;
    const race = await Promise.all([
      change(owner, shop, ci, 1, {
        operation: "update",
        fields: { name: "Atomic A", display_order: 2 },
        service_ids: [a.service_id],
      }),
      change(owner, shop, ci, 1, {
        operation: "update",
        fields: { name: "Atomic B", display_order: 3 },
        service_ids: [],
      }),
    ]);
    assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
    denied(
      race.find((r) => r.status === 409),
      409,
      "staff_changed",
    );
    const winner = ok(
      await detail(owner, shop, ci),
      "atomic race winner",
    ).staff;
    assert.equal(winner.version, 2);
    assert.equal(winner.assignments.length, winner.name === "Atomic A" ? 1 : 0);
    const life = await Promise.all([
      change(owner, shop, ci, 2, { operation: "set_active", is_active: true }),
      change(owner, shop, ci, 2, { operation: "archive" }),
    ]);
    assert.deepEqual(life.map((r) => r.status).sort(), [200, 409]);
    assert(
      ["staff_changed", "staff_archived"].includes(
        life.find((r) => r.status === 409).data.message,
      ),
    );
    check(
      "concurrent same-key create commits once, distinct-key aggregate/version race and lifecycle serial outcomes",
    );
    // The fixture creates only fictional application catalog rows, not Auth data.
    const bulk = (
      await f.db.query(
        "insert into public.services(shop_id,category,name,price_usd,duration_minutes,display_order,created_by,updated_by) select $1,'barber','Fictional option '||n,0,30,n,$2,$2 from generate_series(10,109) n returning id",
        [second.id, owner.id],
      )
    ).rows.map((r) => r.id);
    const maximum = ok(
      await create(owner, second, { name: "Hundred assignments" }, bulk),
      "100 assignment boundary",
    );
    assert.equal(
      ok(await detail(owner, second, maximum.staff_id), "100 detail").staff
        .assignments.length,
      100,
    );
    denied(
      await create(owner, second, { name: "Too many" }, [
        ...bulk,
        foreignService.service_id,
      ]),
      400,
      "invalid_staff_request",
    );
    let cursor = null,
      optionsSeen = [];
    do {
      const page = ok(
        await f.rpc(owner.session, "owner_staff_service_options", {
          shop_id: second.id,
          cursor,
          page_size: 25,
        }),
        "options pagination",
      );
      assertProjection(p.optionsSchema, page, "options page projection");
      assert(page.items.length <= 25);
      optionsSeen.push(...page.items.map((s) => s.service_id));
      cursor = page.next_cursor;
    } while (cursor);
    assert.equal(optionsSeen.length, 101);
    assert.equal(new Set(optionsSeen).size, 101);
    for (let n = 0; n < 26; n++)
      ok(
        await create(owner, second, {
          name: "Fictional page " + n,
          display_order: n,
        }),
        "catalog page fixture",
      );
    let staffSeen = [];
    cursor = null;
    do {
      const page = ok(
        await list(owner, second, { cursor, page_size: 25 }),
        "staff pagination",
      );
      assertProjection(p.catalogSchema, page, "list page projection");
      staffSeen.push(...page.items.map((s) => s.staff_id));
      cursor = page.next_cursor;
    } while (cursor);
    assert.equal(staffSeen.length, 27);
    assert.equal(new Set(staffSeen).size, 27);
    for (const filter of ["current", "active", "inactive", "archived"])
      assertProjection(
        p.catalogSchema,
        ok(await list(owner, shop, { filter }), "filter"),
        "filter projection",
      );
    for (const bad of [
      { page_size: 0 },
      { page_size: 51 },
      { filter: "all" },
      { cursor: { display_order: 0, staff_id: first.staff_id, extra: true } },
      { cursor: { display_order: 0.5, staff_id: first.staff_id } },
    ])
      denied(await list(owner, shop, bad), 400, "invalid_staff_request");
    const direct = await options.connect();
    try {
      for (const isolation of ["repeatable read", "serializable"]) {
        await direct.query("begin isolation level " + isolation);
        try {
          await direct.query("set local role authenticated");
          await direct.query(
            "select set_config('request.jwt.claims',$1,true)",
            [JSON.stringify(claims(owner.session))],
          );
          await assert.rejects(
            direct.query("select public.create_owner_staff($1,$2,$3)", [
              randomUUID(),
              shop.id,
              JSON.stringify({ name: "Unsupported isolation" }),
            ]),
            (e) =>
              e.code === "PT503" && e.message === "temporarily_unavailable",
          );
        } finally {
          await direct.query("rollback");
        }
      }
    } finally {
      await direct.end();
    }
    const bounded = ok(
      await create(owner, shop, { name: "Version capacity" }),
      "version target",
    );
    await f.db.query("update public.staff set version=2147483647 where id=$1", [
      bounded.staff_id,
    ]);
    before = await snapshot(f, shop);
    denied(
      await change(owner, shop, bounded.staff_id, 2147483647, {
        operation: "set_active",
        is_active: true,
      }),
      409,
      "staff_version_exhausted",
    );
    denied(
      await change(owner, shop, bounded.staff_id, 2147483647, {
        operation: "set_active",
        is_active: false,
      }),
      409,
      "staff_unchanged",
    );
    await unchanged(shop, before);
    await f.db.query("update public.staff set version=1 where id=$1", [
      bounded.staff_id,
    ]);
    check(
      "100/101 assignment boundary, exact capped detail and keyset pages, all filters, version-capacity order and unsupported isolation rejection",
    );
    // Privileged FK/immutability fixtures are rolled back, never a production hook.
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_staff_command to postgres with inherit true,set true",
      );
      const reject = async (sql, values, code) => {
        await f.db.query("savepoint fixture");
        try {
          await assert.rejects(f.db.query(sql, values), (e) => e.code === code);
        } finally {
          await f.db.query("rollback to savepoint fixture");
        }
      };
      await reject(
        "insert into public.staff_services(staff_id,shop_id,service_id) values($1,$2,$3)",
        [first.staff_id, shop.id, foreignService.service_id],
        "23503",
      );
      await reject(
        "insert into maw3ady_private.staff_history_services(staff_id,shop_id,version,service_id) values($1,$2,1,$3)",
        [first.staff_id, shop.id, foreignService.service_id],
        "23503",
      );
      await reject(
        "insert into maw3ady_private.staff_history_services(staff_id,shop_id,version,service_id) values($1,$2,999,$3)",
        [first.staff_id, shop.id, a.service_id],
        "23503",
      );
      for (const table of staffTables.slice(2))
        for (const sql of [
          `update ${table} set shop_id=shop_id`,
          `delete from ${table}`,
        ])
          await reject(sql, [], "42501");
      // Include every referencing history table so PostgreSQL reaches the
      // immutable BEFORE TRUNCATE trigger instead of rejecting at its FK guard.
      await reject(
        "truncate maw3ady_private.staff_history,maw3ady_private.staff_history_services,maw3ady_private.staff_mutations",
        [],
        "42501",
      );
    } finally {
      await f.db.query("rollback");
    }
    for (const [table, event] of [
      ["public.staff", "insert"],
      ["public.staff", "update"],
      ["public.staff_services", "insert"],
      ["public.staff_services", "delete"],
      ["maw3ady_private.staff_history", "insert"],
      ["maw3ady_private.staff_history_services", "insert"],
      ["maw3ady_private.staff_mutations", "insert"],
      ["public.audit_log", "insert"],
    ]) {
      await refresh(owner);
      const item = ok(
        await create(owner, shop, { name: "Rollback fixture" }, [a.service_id]),
        "fault target",
      );
      const newService = ok(await svc(owner, shop), "fault service");
      await f.db.query(
        "create function maw3ady_private.staff_fixture_fail() returns trigger language plpgsql as $$ begin raise exception 'owned fixture failure'; end $$",
      );
      await f.db.query(
        `create trigger staff_fixture_fail before ${event} on ${table} for each row execute function maw3ady_private.staff_fixture_fail()`,
      );
      try {
        before = await snapshot(f, shop);
        const r =
          table === "public.staff" && event === "insert"
            ? await create(owner, shop, { name: "Must roll back" }, [
                newService.service_id,
              ])
            : await change(owner, shop, item.staff_id, 1, {
                operation: "update",
                fields: { name: "Must roll back", display_order: 1 },
                service_ids: [newService.service_id],
              });
        denied(r, 503, "temporarily_unavailable");
        await unchanged(shop, before);
      } finally {
        await f.db.query(`drop trigger staff_fixture_fail on ${table}`);
        await f.db.query("drop function maw3ady_private.staff_fixture_fail()");
      }
    }
    check(
      "elevated cross-tenant/version FKs and immutable history/receipt checks; profile, link deletion/insertion, history, historical links, receipt and audit faults roll back the entire aggregate",
    );

    // Original trial fixtures modify only the owned business aggregate, restored exactly.
    const original = (
      await f.db.query(
        "select s.created_at::text created_at,u.status,u.current_period_start::text current_period_start,u.grace_period_ends_at::text grace_period_ends_at,u.cancel_at_period_end,u.annual_refund_used,u.trial_started_at::text trial_started_at,u.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows[0];
    const trialItem = ok(
      await create(owner, shop, { name: "Entitlement item" }),
      "entitlement setup",
    );
    const retryKey = randomUUID();
    const retryReceipt = ok(
      await change(
        owner,
        shop,
        trialItem.staff_id,
        1,
        { operation: "set_active", is_active: true },
        retryKey,
      ),
      "entitlement recovery setup",
    );
    for (const set of [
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
      await f.db.query("begin");
      try {
        await f.db.query(
          `update public.subscriptions set ${set} where shop_id=$1`,
          [shop.id],
        );
        await f.db.query("commit");
        before = await snapshot(f, shop);
        denied(await create(owner, shop), 503, "entitlement_unavailable");
        assert.equal(
          ok(await list(owner, shop), "unavailable authorized reads").context
            .access.can_write,
          false,
        );
        assert.deepEqual(
          ok(
            await change(
              owner,
              shop,
              trialItem.staff_id,
              1,
              { operation: "set_active", is_active: true },
              retryKey,
            ),
            "unavailable replay",
          ),
          { ...retryReceipt, replayed: true },
        );
        await unchanged(shop, before);
      } finally {
        await f.db.query("rollback");
        await f.db.query(
          "update public.subscriptions set status=$2,current_period_start=$3,grace_period_ends_at=$4,cancel_at_period_end=$5,annual_refund_used=$6,trial_ends_at=$7,trial_started_at=$8 where shop_id=$1",
          [
            shop.id,
            original.status,
            original.current_period_start,
            original.grace_period_ends_at,
            original.cancel_at_period_end,
            original.annual_refund_used,
            original.trial_ends_at,
            original.trial_started_at,
          ],
        );
      }
      assert.equal(
        ok(await list(owner, shop), "restored original trial after anomaly")
          .context.access.reason,
        "trial_available",
      );
    }
    // A malformed duration cannot be installed even by this privileged fixture.
    await f.db.query("begin");
    try {
      await assert.rejects(
        () =>
          f.db.query(
            "update public.subscriptions set trial_ends_at=trial_ends_at+interval '1 minute' where shop_id=$1",
            [shop.id],
          ),
        (e) => e.code === "23514" && e.constraint === "subscriptions_check",
      );
    } finally {
      await f.db.query("rollback");
    }
    const savedSubscription = (
      await f.db.query(
        "select to_jsonb(u) data from public.subscriptions u where shop_id=$1",
        [shop.id],
      )
    ).rows[0].data;
    const savedSubscriptionHistory = (
      await f.db.query(
        "select to_jsonb(h) data from public.subscription_history h where shop_id=$1 order by id",
        [shop.id],
      )
    ).rows.map((r) => r.data);
    before = await snapshot(f, shop);
    let subscriptionDeleted = false,
      subscriptionFailure;
    await f.db.query("begin");
    try {
      await f.db.query(
        "delete from public.subscription_history where shop_id=$1",
        [shop.id],
      );
      await f.db.query("delete from public.subscriptions where shop_id=$1", [
        shop.id,
      ]);
      await f.db.query("commit");
      subscriptionDeleted = true;
      assert.equal(
        ok(await list(owner, shop), "missing subscription read").context.access
          .reason,
        "entitlement_unavailable",
      );
      ok(
        await detail(owner, shop, trialItem.staff_id),
        "missing subscription detail",
      );
      ok(
        await f.rpc(owner.session, "owner_staff_service_options", {
          shop_id: shop.id,
        }),
        "missing subscription options",
      );
      denied(await create(owner, shop), 503, "entitlement_unavailable");
      assert.deepEqual(
        ok(
          await change(
            owner,
            shop,
            trialItem.staff_id,
            1,
            { operation: "set_active", is_active: true },
            retryKey,
          ),
          "missing subscription replay",
        ),
        { ...retryReceipt, replayed: true },
      );
      await unchanged(shop, before);
    } catch (error) {
      subscriptionFailure = error;
      throw error;
    } finally {
      await fixtureCleanup(
        [
          ["rollback subscription fixture", () => f.db.query("rollback")],
          [
            "restore deleted subscription and history",
            async () => {
              if (!subscriptionDeleted) return;
              await f.db.query("begin");
              try {
                await f.db.query(
                  "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1::jsonb)",
                  [JSON.stringify(savedSubscription)],
                );
                for (const row of savedSubscriptionHistory)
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
          "select to_jsonb(u) data from public.subscriptions u where shop_id=$1",
          [shop.id],
        )
      ).rows[0].data,
      savedSubscription,
    );
    assert.deepEqual(
      (
        await f.db.query(
          "select to_jsonb(h) data from public.subscription_history h where shop_id=$1 order by id",
          [shop.id],
        )
      ).rows.map((r) => r.data),
      savedSubscriptionHistory,
    );
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
      [shop.id],
    );
    await f.db.query(
      "update public.subscriptions set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where subscriptions.shop_id=s.id and s.id=$1",
      [shop.id],
    );
    try {
      before = await snapshot(f, shop);
      for (const c of [
        { operation: "set_active", is_active: false },
        { operation: "archive" },
        {
          operation: "update",
          fields: { name: "Expired edit", display_order: 0 },
          service_ids: [],
        },
      ])
        denied(
          await change(owner, shop, trialItem.staff_id, 2, c),
          403,
          "trial_expired",
        );
      denied(await create(owner, shop), 403, "trial_expired");
      assert.equal(
        ok(await list(owner, shop), "expired read").context.access.reason,
        "trial_expired",
      );
      ok(await detail(owner, shop, trialItem.staff_id), "expired detail");
      ok(
        await f.rpc(owner.session, "owner_staff_service_options", {
          shop_id: shop.id,
        }),
        "expired options",
      );
      assert.deepEqual(
        ok(
          await change(
            owner,
            shop,
            trialItem.staff_id,
            1,
            { operation: "set_active", is_active: true },
            retryKey,
          ),
          "expired replay",
        ),
        { ...retryReceipt, replayed: true },
      );
      await unchanged(shop, before);
    } finally {
      await f.db.query("update public.shops set created_at=$2 where id=$1", [
        shop.id,
        original.created_at,
      ]);
      await f.db.query(
        "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
        [shop.id, original.trial_started_at, original.trial_ends_at],
      );
    }
    assert.deepEqual(
      (
        await f.db.query(
          "select s.created_at::text created_at,u.trial_started_at::text trial_started_at,u.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
          [shop.id],
        )
      ).rows[0],
      {
        created_at: original.created_at,
        trial_started_at: original.trial_started_at,
        trial_ends_at: original.trial_ends_at,
      },
    );
    assert.equal(
      ok(await list(owner, shop), "restored exact original trial").context
        .access.reason,
      "trial_available",
    );
    check(
      "original-trial-only new writes, unsupported/malformed entitlement fails closed, retained list/detail/options and immutable exact replay after expiry",
    );
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
      [pending.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [pending.id],
    );
    if (claims(reviewer.session).exp * 1000 < Date.now() + 20000)
      reviewer.session = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: reviewer.session.refresh_token },
          }),
          "late reviewer refresh",
        ),
      );
    const lateReview = ok(
      await f.rpc(reviewer.session, "admin_shop_application_detail", {
        shop_id: pending.id,
      }),
      "late approval detail",
    );
    ok(
      await f.rpc(reviewer.session, "decide_shop_application", {
        request_id: randomUUID(),
        shop_id: pending.id,
        expected_review_token: lateReview.review_token,
        decision: "approve",
        rejection_reason: null,
      }),
      "late approval",
    );
    assert.equal(
      ok(await list(owner, pending), "late approved staff read").context.access
        .reason,
      "trial_expired",
    );
    denied(await create(owner, pending), 403, "trial_expired");
    check(
      "missing subscription exact restoration, database-rejected malformed duration, and late approval without a restarted staff write window",
    );
    await refresh(owner);
    for (const call of allCalls(reviewer, shop, first.staff_id, key))
      denied(await call(), 404, "staff_unavailable");
    // Ordinary provider metadata updates confer no tenant or owner authority.
    await refresh(foreign);
    ok(
      await f.request("/auth/v1/user", {
        token: foreign.session.access_token,
        method: "PUT",
        body: { data: { role: "owner", shop_id: shop.id, is_admin: true } },
      }),
      "fictional metadata spoof fixture",
    );
    const spoofSessionId = claims(foreign.session).session_id;
    foreign.session = f.remember(
      ok(
        await f.request("/auth/v1/token?grant_type=refresh_token", {
          body: { refresh_token: foreign.session.refresh_token },
        }),
        "refresh genuine metadata fixture",
      ),
    );
    assert.equal(claims(foreign.session).user_metadata.role, "owner");
    assert.equal(claims(foreign.session).user_metadata.shop_id, shop.id);
    assert.equal(claims(foreign.session).session_id, spoofSessionId);
    assert(claims(foreign.session).amr.some((a) => a.method === "password"));
    for (const call of allCalls(foreign, shop, first.staff_id, key))
      denied(await call(), 404, "staff_unavailable");
    const member = (
      await f.db.query(
        "select role,is_active,accepted_at::text accepted_at from public.shop_members where shop_id=$1 and user_id=$2",
        [shop.id, owner.id],
      )
    ).rows[0];
    for (const patch of [
      "role='manager'",
      "role='staff'",
      "accepted_at=null",
      "is_active=false",
    ]) {
      try {
        await f.db.query(
          "update public.shop_members set " +
            patch +
            " where shop_id=$1 and user_id=$2",
          [shop.id, owner.id],
        );
        for (const call of allCalls(owner, shop, first.staff_id, key))
          denied(await call(), 404, "staff_unavailable");
      } finally {
        await f.db.query(
          "update public.shop_members set role=$3,is_active=$4,accepted_at=$5 where shop_id=$1 and user_id=$2",
          [
            shop.id,
            owner.id,
            member.role,
            member.is_active,
            member.accepted_at,
          ],
        );
      }
    }
    const attribution = (
      await f.db.query(
        "select status,deleted_at::text deleted_at,approved_at::text approved_at,approved_by from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0];
    for (const patch of [
      "status='suspended'",
      "status='rejected'",
      "deleted_at=clock_timestamp()",
      "approved_at=approved_at+interval '1 second'",
      "approved_by=null",
    ]) {
      try {
        await f.db.query("update public.shops set " + patch + " where id=$1", [
          shop.id,
        ]);
        for (const call of allCalls(owner, shop, first.staff_id, key))
          denied(await call(), 404, "staff_unavailable");
      } finally {
        await f.db.query(
          "update public.shops set status=$2,deleted_at=$3,approved_at=$4,approved_by=$5 where id=$1",
          [
            shop.id,
            attribution.status,
            attribution.deleted_at,
            attribution.approved_at,
            attribution.approved_by,
          ],
        );
      }
    }
    await options.providerUser(owner, "ban");
    try {
      for (const call of allCalls(owner, shop, first.staff_id, key))
        denied(await call(), 403, "not_authorized");
    } finally {
      await options.providerUser(owner, "unban");
    }
    const deletedOwner = await f.account(),
      deletedShop = await approvedServiceShop(f, reviewer, deletedOwner),
      deleted = ok(await create(deletedOwner, deletedShop), "deletion target");
    await options.providerUser(deletedOwner, "soft_delete");
    for (const call of allCalls(
      deletedOwner,
      deletedShop,
      deleted.staff_id,
      randomUUID(),
    ))
      denied(await call(), 403, "not_authorized");
    const aal2 = await reviewActor(f, null),
      aal2shop = await approvedServiceShop(f, reviewer, aal2);
    ok(await create(aal2, aal2shop), "genuine AAL2 ordinary owner");
    if (!options.hostedTarget) {
      // Provider-generated OTP-only sessions remain read/write/recovery-ineligible.
      const otpOwner = {
        email: `fictional-staff-${randomUUID()}@example.test`,
        password: `Fixture!9${randomUUID()}`,
      };
      f.secrets.push(otpOwner.password);
      otpOwner.id = ok(
        await f.request("/auth/v1/signup", { body: otpOwner }),
        "OTP fixture signup",
      ).id;
      assert(
        (
          await f.request("/auth/v1/token?grant_type=password", {
            body: otpOwner,
          })
        ).status >= 400,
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
      const otpShop = await approvedServiceShop(f, reviewer, otpOwner),
        otpStaff = ok(await create(otpOwner, otpShop), "OTP fixture profile");
      for (const call of allCalls(
        { session: confirmation },
        otpShop,
        otpStaff.staff_id,
        randomUUID(),
      ))
        denied(await call(), 403, "not_authorized");
      ok(
        await f.request("/auth/v1/recover", {
          body: { email: otpOwner.email },
        }),
        "recovery send",
      );
      const recovery = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: otpOwner.email,
              token: await f.mailCode(otpOwner, "recovery"),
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
        for (const call of allCalls(
          { session },
          otpShop,
          otpStaff.staff_id,
          randomUUID(),
        ))
          denied(await call(), 403, "not_authorized");
    } else
      hostedPending.push(
        "unverified signup and confirmation/recovery/refreshed recovery denials require email provider",
      );
    check(
      options.hostedTarget
        ? "five capabilities reject admin-only, metadata-spoofed authority, delegated roles, invalid membership/shop approval, banned/deleted users; AAL2 owner succeeds; email cases pending"
        : "five capabilities reject admin-only, metadata-spoofed authority, delegated roles, unaccepted/inactive membership, rejected/suspended and approval anomalies, banned/deleted users, confirmation/recovery sessions; genuine AAL2 owner succeeds",
    );
    options.assertCleanDiagnostics(f.secrets);
    return { pending: hostedPending, checks, events: f.events, passed: true };
  } catch (error) {
    if (options.artifactDir)
      await fs.writeFile(
        new URL(
          "file:///" +
            options.artifactDir.replaceAll("\\", "/") +
            "/staff-api-failure.json",
        ),
        JSON.stringify(
          {
            at: new Date().toISOString(),
            checks,
            events: f.events,
            message: String(error.message).replace(
              /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
              "[redacted token]",
            ),
          },
          null,
          2,
        ) + "\n",
      );
    throw error;
  } finally {
    await f.db.end();
  }
}
