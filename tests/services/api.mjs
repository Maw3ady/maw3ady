import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import {
  reviewActor,
  reviewApplication,
  assertProjection,
} from "../shop-review/acceptance.mjs";

export const sampleService = (extra = {}) => ({
  category: "barber",
  name: "Fictional cut",
  description: null,
  price_usd: "12.50",
  duration_minutes: 30,
  buffer_minutes: 5,
  display_order: 0,
  ...extra,
});
export const ok = (r, label) => {
  ensure(
    r.status === 200,
    `${label}: HTTP ${r.status}, ${r.data?.code ?? "no code"}`,
  );
  return r.data;
};
export const denied = (r, status, message) => {
  ensure(
    r.status === status &&
      r.data?.message === message &&
      r.data.details == null &&
      r.data.hint == null,
    `${message}: HTTP ${r.status}, ${r.data?.code ?? "no code"}`,
  );
};
let schemas;
export async function serviceSchemas() {
  if (!schemas) {
    const modules = {};
    for (const [name, file] of [
      ["../i18n/shops", "lib/i18n/shops.ts"],
      ["@/lib/shops/policy", "lib/shops/policy.ts"],
      ["services", "lib/services/policy.ts"],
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
      const linked = code.replace(/from (["'])([^"']+)\1/g, (_m, _q, name) => {
        const url = name === "zod" ? import.meta.resolve("zod") : modules[name];
        assert(url);
        return "from " + JSON.stringify(url);
      });
      modules[name] =
        "data:text/javascript;base64," + Buffer.from(linked).toString("base64");
    }
    schemas = import(modules.services);
  }
  return schemas;
}
export async function approvedServiceShop(f, reviewer, owner, fields) {
  if (claims(reviewer.session).exp < Date.now() / 1000 + 20)
    reviewer.session = f.remember(
      ok(
        await f.request("/auth/v1/token?grant_type=refresh_token", {
          body: { refresh_token: reviewer.session.refresh_token },
        }),
        "refresh genuine reviewer",
      ),
    );
  const shop = await reviewApplication(f, owner, {
    categories: ["barber"],
    ...fields,
  });
  const detail = ok(
    await f.rpc(reviewer.session, "admin_shop_application_detail", {
      shop_id: shop.id,
    }),
    "review eligibility",
  );
  ok(
    await f.rpc(reviewer.session, "decide_shop_application", {
      request_id: randomUUID(),
      shop_id: shop.id,
      expected_review_token: detail.review_token,
      decision: "approve",
      rejection_reason: null,
    }),
    "genuine reviewer approval",
  );
  return shop;
}
const claims = (session) =>
  JSON.parse(Buffer.from(session.access_token.split(".")[1], "base64url"));
export async function runOwnerServiceApiTests(options) {
  const hostedPending = [];
  let recoveryMethods = null,
    refreshedRecoveryMethods = null;
  const f = await adminFixture(options),
    checks = [],
    barriers = [];
  const p = await serviceSchemas();
  const check = (s) => {
    checks.push(s);
    console.log("Owner services API: " + s);
  };
  const create = (owner, shop, fields = sampleService(), key = randomUUID()) =>
    f.rpc(owner.session, "create_owner_service", {
      request_id: key,
      shop_id: shop.id,
      fields,
    });
  const change = (owner, shop, item, expected, operation, key = randomUUID()) =>
    f.rpc(owner.session, "change_owner_service", {
      request_id: key,
      shop_id: shop.id,
      service_id: item,
      expected_version: expected,
      change: operation,
    });
  const catalog = (owner, shop, extra = {}) =>
    f.rpc(owner.session, "owner_service_catalog", {
      shop_id: shop.id,
      ...extra,
    });
  const detail = (owner, shop, id) =>
    f.rpc(owner.session, "owner_service_detail", {
      shop_id: shop.id,
      service_id: id,
    });
  const snapshot = async (shop) => {
    const rows = {};
    for (const [table, key] of [
      ["services", "shop_id"],
      ["service_price_history", "shop_id"],
      ["maw3ady_private.service_mutations", "shop_id"],
      ["audit_log", "entity_id"],
    ])
      rows[table] = (
        await f.db.query(
          `select to_jsonb(t) data from ${table.includes(".") ? table : "public." + table} t where ${key}=$1 order by to_jsonb(t)::text`,
          [shop.id],
        )
      ).rows;
    return rows;
  };
  const unchanged = async (shop, before) =>
    ensure(
      isDeepStrictEqual(await snapshot(shop), before),
      "denial/replay must preserve persisted aggregate",
    );
  // Failure diagnosis is confined to an owned fixture transaction. No changed
  // function is committed or visible to ordinary HTTP clients. Only SQLSTATE
  // and identifier metadata leave the transaction, never payloads or SQL text.
  async function diagnoseCreate(owner, shop, request) {
    const db = await options.connect();
    let diagnostic = "unavailable";
    try {
      await db.query("begin");
      const definition = (
        await db.query(
          "select pg_get_functiondef('maw3ady_private.mutate_service(uuid,uuid,uuid,integer,jsonb,boolean)'::regprocedure) value",
        )
      ).rows[0].value;
      const probe = definition.replace(
        /when others then raise sqlstate 'PT503' using message='temporarily_unavailable';/,
        "when others then raise;",
      );
      ensure(probe !== definition, "owned diagnostic replacement is bounded");
      await db.query(
        "grant maw3ady_service_command to postgres with inherit false,set true",
      );
      await db.query(
        "grant create on schema maw3ady_private to maw3ady_service_command",
      );
      await db.query("set local role maw3ady_service_command");
      await db.query(probe);
      await db.query("reset role");
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      await db.query("select public.create_owner_service($1,$2,$3)", [
        request,
        shop.id,
        sampleService(),
      ]);
      diagnostic = "unexpected_success_rolled_back";
    } catch (e) {
      const column = /column reference "([a-z_]+)" is ambiguous/.exec(
        e.message ?? "",
      )?.[1];
      const object =
        /permission denied for (?:table|schema|function) ([a-z_0-9]+)/.exec(
          e.message ?? "",
        )?.[1];
      diagnostic = `SQLSTATE ${/^[A-Z0-9]{5}$/.test(e.code ?? "") ? e.code : "unknown"}; identifier ${column ?? object ?? "not_reported"}`;
    } finally {
      await db.query("rollback");
      await db.end();
    }
    throw Error(
      "Service create failed; rolled-back fixture diagnosis: " + diagnostic,
    );
  }
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      outsider = await f.account();
    const expiring = await f.account(),
      expiryShop = await approvedServiceShop(f, reviewer, expiring);
    const shop = await approvedServiceShop(f, reviewer, owner),
      other = await approvedServiceShop(f, reviewer, outsider);
    const originalAggregate = (
      await f.db.query(
        "select to_jsonb(s) shop,to_jsonb(u) subscription from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows;
    const empty = ok(await catalog(owner, shop), "AAL1 approved owner read");
    assertProjection(p.catalogSchema, empty, "exact empty context");
    ensure(
      empty.context.access.can_write && empty.items.length === 0,
      "trial permits new private writes",
    );
    const key = randomUUID();
    const initialResponse = await create(owner, shop, sampleService(), key);
    if (initialResponse.status === 503) await diagnoseCreate(owner, shop, key);
    const initial = ok(initialResponse, "inactive create");
    assertProjection(p.receiptSchema, initial, "exact create receipt");
    const first = ok(await detail(owner, shop, initial.service_id), "detail");
    assertProjection(p.detailSchema, first, "exact detail projection");
    ensure(
      !first.service.is_active &&
        first.service.version === 1 &&
        first.service.price_usd === "12.50",
      "private inactive version one",
    );
    let before = await snapshot(shop);
    const replay = ok(
      await create(owner, shop, sampleService(), key),
      "create receipt replay",
    );
    ensure(
      replay.replayed && replay.service_id === initial.service_id,
      "one committed create",
    );
    await unchanged(shop, before);
    denied(
      await create(owner, shop, sampleService({ name: "Other" }), key),
      409,
      "service_key_reused",
    );
    await unchanged(shop, before);
    ensure(
      ok(
        await create(owner, shop, sampleService({ price_usd: "12.5" }), key),
        "normalized decimal replay",
      ).replayed,
      "canonical decimal retry",
    );
    denied(
      await change(
        owner,
        shop,
        initial.service_id,
        1,
        { operation: "archive" },
        key,
      ),
      409,
      "service_key_reused",
    );
    const sameOwnerShop = await approvedServiceShop(f, reviewer, owner);
    await f.db.query(
      "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
      [shop.id, owner.id],
    );
    const otherBefore = await snapshot(sameOwnerShop);
    denied(
      await create(owner, sameOwnerShop, sampleService(), key),
      409,
      "service_key_reused",
    );
    await unchanged(sameOwnerShop, otherBefore);
    await f.db.query(
      "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
      [shop.id, owner.id],
    );
    check(
      options.hostedTarget
        ? "preconfirmed fixture owner with genuine password AAL1; TOTP reviewer approval; exact projections and original receipt replay; email delivery pending"
        : "genuine signup/confirmation/AAL1 owner; TOTP reviewer approval; exact projections and original receipt replay",
    );

    for (const user of [outsider, reviewer]) {
      denied(await catalog(user, shop), 404, "service_unavailable");
      denied(await create(user, shop), 404, "service_unavailable");
    }
    denied(
      await detail(owner, other, initial.service_id),
      404,
      "service_unavailable",
    );
    ensure(
      (await f.rpc(null, "owner_service_catalog", { shop_id: shop.id }))
        .status === 401,
      "anonymous RPC denied",
    );
    for (const role of ["manager", "staff"]) {
      await f.db.query(
        "insert into public.shop_members(shop_id,user_id,role,is_active,accepted_at) values($1,$2,$3,true,clock_timestamp())",
        [shop.id, outsider.id, role],
      );
      denied(await catalog(outsider, shop), 404, "service_unavailable");
      await f.db.query(
        "delete from public.shop_members where shop_id=$1 and user_id=$2",
        [shop.id, outsider.id],
      );
    }
    for (const patch of [
      "is_active=false",
      "accepted_at=null",
      "role='manager'",
    ]) {
      await f.db.query(
        "update public.shop_members set " +
          patch +
          " where shop_id=$1 and user_id=$2",
        [shop.id, owner.id],
      );
      denied(
        await create(owner, shop, sampleService(), key),
        404,
        "service_unavailable",
      );
      await f.db.query(
        "update public.shop_members set is_active=true,accepted_at=clock_timestamp(),role='owner' where shop_id=$1 and user_id=$2",
        [shop.id, owner.id],
      );
    }
    await f.db.query(
      "update auth.users set email_confirmed_at=null where id=$1",
      [owner.id],
    );
    denied(await catalog(owner, shop), 403, "not_authorized");
    denied(
      await create(owner, shop, sampleService(), key),
      403,
      "not_authorized",
    );
    await f.db.query(
      "update auth.users set email_confirmed_at=clock_timestamp() where id=$1",
      [owner.id],
    );
    for (const [bad, restore] of [
      ["banned_until=clock_timestamp()+interval '1 day'", "banned_until=null"],
      ["deleted_at=clock_timestamp()", "deleted_at=null"],
      ["is_anonymous=true", "is_anonymous=false"],
    ]) {
      await f.db.query("update auth.users set " + bad + " where id=$1", [
        owner.id,
      ]);
      denied(await catalog(owner, shop), 403, "not_authorized");
      denied(
        await create(owner, shop, sampleService(), key),
        403,
        "not_authorized",
      );
      await f.db.query("update auth.users set " + restore + " where id=$1", [
        owner.id,
      ]);
    }
    const approval = (
      await f.db.query(
        "select jsonb_build_object('status',status,'approved_at',approved_at,'approved_by',approved_by,'deleted_at',deleted_at) value from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0].value;
    for (const patch of [
      "status='suspended'",
      "deleted_at=clock_timestamp()",
      "approved_at=approved_at+interval '1 second'",
      "approved_by=null",
    ]) {
      await f.db.query("update public.shops set " + patch + " where id=$1", [
        shop.id,
      ]);
      denied(await catalog(owner, shop), 404, "service_unavailable");
      await f.db.query(
        "update public.shops set status=$2,approved_at=$3,approved_by=$4,deleted_at=$5 where id=$1",
        [
          shop.id,
          approval.status,
          approval.approved_at,
          approval.approved_by,
          approval.deleted_at,
        ],
      );
    }
    const pending = await reviewApplication(f);
    denied(await catalog(pending.owner, pending), 404, "service_unavailable");
    check(
      "ordinary/admin override, manager/staff, cross-shop, inactive/unaccepted owner, verification and inconsistent approval denial",
    );

    for (const table of [
      "services",
      "service_price_history",
      "audit_log",
      "shops",
      "shop_members",
      "subscriptions",
    ]) {
      for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
        const r = await f.request(`/rest/v1/${table}`, {
          token: owner.session.access_token,
          method,
          ...(method === "POST" || method === "PATCH"
            ? { body: { name: "forbidden" } }
            : {}),
        });
        ensure(
          r.status >= 400,
          "direct ordinary table access closed: " + table + " " + method,
        );
      }
    }
    before = await snapshot(shop);
    for (const field of [
      "id",
      "shop_id",
      "is_active",
      "version",
      "created_by",
      "updated_at",
      "deleted_at",
      "deposit",
      "photo_url",
      "staff_id",
      "is_bookable_online",
    ])
      denied(
        await create(owner, shop, { ...sampleService(), [field]: shop.id }),
        400,
        "invalid_service_request",
      );
    for (const fields of [
      sampleService({ price_usd: 12.5 }),
      sampleService({ price_usd: "1.001" }),
      sampleService({ price_usd: "10000.01" }),
      sampleService({ duration_minutes: 4 }),
      sampleService({ duration_minutes: 721 }),
      sampleService({ buffer_minutes: 61 }),
      sampleService({ display_order: 10000 }),
      sampleService({ name: "💈".repeat(101) }),
      sampleService({ description: "X\nY" }),
      sampleService({ category: "spa" }),
      sampleService({ duration_minutes: "30" }),
      sampleService({ name: null }),
    ])
      denied(await create(owner, shop, fields), 400, "invalid_service_request");
    denied(
      await change(owner, shop, initial.service_id, 1, {
        operation: "update",
        fields: sampleService(),
        actor: owner.id,
      }),
      400,
      "invalid_service_request",
    );
    await unchanged(shop, before);
    const unicode = ok(
      await create(
        owner,
        shop,
        sampleService({
          name: "💈".repeat(100),
          price_usd: "10000",
          duration_minutes: 720,
          buffer_minutes: 60,
          display_order: 9999,
        }),
      ),
      "Unicode and exact maxima",
    );
    ensure(
      ok(await detail(owner, shop, unicode.service_id), "Unicode detail")
        .service.name === "💈".repeat(100),
      "code-point length preserved",
    );
    check(
      "direct DML/read denial and mixed-field atomic rejection; exact money, category, Unicode and numeric limits",
    );

    const concurrentKey = randomUUID();
    const same = await Promise.all(
      Array.from({ length: 4 }, () =>
        create(
          owner,
          shop,
          sampleService({ name: "Concurrent" }),
          concurrentKey,
        ),
      ),
    );
    ensure(
      same.every((r) => r.status === 200) &&
        new Set(same.map((r) => r.data.service_id)).size === 1 &&
        same.filter((r) => !r.data.replayed).length === 1,
      "same-key concurrent single aggregate",
    );
    const target = same[0].data.service_id;
    const edit = sampleService({ name: "Changed text" });
    const edits = await Promise.all([
      change(owner, shop, target, 1, { operation: "update", fields: edit }),
      change(owner, shop, target, 1, {
        operation: "set_active",
        is_active: true,
      }),
    ]);
    ensure(
      edits.filter((r) => r.status === 200).length === 1 &&
        edits.filter(
          (r) => r.status === 409 && r.data.message === "service_changed",
        ).length === 1,
      "one version race winner",
    );
    let current = ok(
      await detail(owner, shop, target),
      "post race detail",
    ).service;
    before = await snapshot(shop);
    denied(
      await change(owner, shop, target, current.version, {
        operation: "set_active",
        is_active: current.is_active,
      }),
      409,
      "service_unchanged",
    );
    await unchanged(shop, before);
    const priceKey = randomUUID(),
      priceFields = sampleService({
        name: current.name,
        price_usd: "15.25",
        duration_minutes: 31,
        buffer_minutes: 6,
      });
    const priceReceipt = ok(
      await change(
        owner,
        shop,
        target,
        current.version,
        { operation: "update", fields: priceFields },
        priceKey,
      ),
      "one new price snapshot",
    );
    const archiveKey = randomUUID();
    const raced = await Promise.all([
      change(
        owner,
        shop,
        target,
        priceReceipt.version,
        { operation: "archive" },
        archiveKey,
      ),
      change(owner, shop, target, priceReceipt.version, {
        operation: "set_active",
        is_active: !current.is_active,
      }),
    ]);
    ensure(
      raced.filter((r) => r.status === 200).length === 1,
      "activation/archive one winner",
    );
    current = ok(await detail(owner, shop, target), "lifecycle race").service;
    if (!current.archived_at)
      ok(
        await change(
          owner,
          shop,
          target,
          current.version,
          { operation: "archive" },
          randomUUID(),
        ),
        "terminal archive",
      );
    current = ok(await detail(owner, shop, target), "archived detail").service;
    ensure(
      current.archived_at && !current.is_active,
      "archived retained inactive",
    );
    denied(
      await change(owner, shop, target, current.version, {
        operation: "set_active",
        is_active: true,
      }),
      409,
      "service_archived",
    );
    before = await snapshot(shop);
    const lateReplay = ok(
      await change(
        owner,
        shop,
        target,
        priceReceipt.version - 1,
        { operation: "update", fields: priceFields },
        priceKey,
      ),
      "old receipt after archive",
    );
    ensure(
      lateReplay.replayed && lateReplay.version === priceReceipt.version,
      "original receipt not current snapshot",
    );
    await unchanged(shop, before);
    const history = (
      await f.db.query(
        "select version,price_usd::text,duration_minutes,buffer_minutes from public.service_price_history where service_id=$1 order by version",
        [target],
      )
    ).rows;
    ensure(
      history.length === 2 &&
        history[0].version === 1 &&
        history[1].version === priceReceipt.version,
      "only actual financial/timing snapshots",
    );
    ensure(
      isDeepStrictEqual(history, [
        {
          version: 1,
          price_usd: "12.50",
          duration_minutes: 30,
          buffer_minutes: 5,
        },
        {
          version: priceReceipt.version,
          price_usd: "15.25",
          duration_minutes: 31,
          buffer_minutes: 6,
        },
      ]),
      "exact retained snapshot values",
    );
    for (const table of [
      "public.service_price_history",
      "maw3ady_private.service_mutations",
    ]) {
      for (const verb of ["update", "delete"]) {
        let code;
        try {
          await f.db.query(
            verb === "update"
              ? `update ${table} set version=version where service_id=$1`
              : `delete from ${table} where service_id=$1`,
            [target],
          );
        } catch (e) {
          code = e.code;
        }
        ensure(code === "42501", "immutable history and receipt");
      }
    }
    check(
      "same-key concurrency, stale edits, lifecycle races, no-op, terminal archive and original replay without fabricated history",
    );
    const timed = ok(
      await create(owner, shop, sampleService()),
      "independent history vector",
    );
    before = await snapshot(shop);
    denied(
      await change(owner, shop, timed.service_id, 1, {
        operation: "update",
        fields: sampleService({ price_usd: "12.5" }),
      }),
      409,
      "service_unchanged",
    );
    await unchanged(shop, before);
    let timingFields = sampleService({ name: "Text only" }),
      timingVersion = 1;
    for (const patch of [
      {},
      { duration_minutes: 31 },
      { buffer_minutes: 6 },
      { price_usd: "15.25" },
    ]) {
      timingFields = { ...timingFields, ...patch };
      timingVersion = ok(
        await change(owner, shop, timed.service_id, timingVersion, {
          operation: "update",
          fields: timingFields,
        }),
        "independent snapshot edit",
      ).version;
    }
    const timingHistory = (
      await f.db.query(
        "select version,price_usd::text,duration_minutes,buffer_minutes from public.service_price_history where service_id=$1 order by version",
        [timed.service_id],
      )
    ).rows;
    ensure(
      isDeepStrictEqual(timingHistory, [
        {
          version: 1,
          price_usd: "12.50",
          duration_minutes: 30,
          buffer_minutes: 5,
        },
        {
          version: 3,
          price_usd: "12.50",
          duration_minutes: 31,
          buffer_minutes: 5,
        },
        {
          version: 4,
          price_usd: "12.50",
          duration_minutes: 31,
          buffer_minutes: 6,
        },
        {
          version: 5,
          price_usd: "15.25",
          duration_minutes: 31,
          buffer_minutes: 6,
        },
      ]),
      "duration-only, buffer-only and price-only snapshots preserve prior values; text skips history",
    );
    check(
      "independent duration/buffer/price history vectors and normalized update no-op",
    );

    const page1 = ok(
      await catalog(owner, shop, { page_size: 1 }),
      "first cursor page",
    );
    assertProjection(p.catalogSchema, page1, "list exact keys");
    const page2 = ok(
      await catalog(owner, shop, { page_size: 1, cursor: page1.next_cursor }),
      "next cursor page",
    );
    ensure(
      page1.items[0].service_id !== page2.items[0].service_id,
      "cursor advances tied orders",
    );
    ensure(
      ok(
        await catalog(owner, shop, { filter: "archived" }),
        "archive filter",
      ).items.some((s) => s.service_id === target),
      "archive visible only through filter/detail",
    );
    for (const raw of [
      { page_size: 51 },
      { filter: "all" },
      { cursor: { display_order: 0 } },
      { cursor: { display_order: 0, service_id: target, actor: owner.id } },
    ])
      denied(await catalog(owner, shop, raw), 400, "invalid_service_request");
    check("tenant-first keyset pagination and exact filters/projections");

    for (const table of [
      "maw3ady_private.service_mutations",
      "public.audit_log",
      "public.service_price_history",
    ]) {
      before = await snapshot(shop);
      await f.db.query(
        "create function maw3ady_private.service_fixture_fail() returns trigger language plpgsql as $$ begin raise exception 'owned fixture failure'; end $$",
      );
      await f.db.query(
        `create trigger service_fixture_fail before insert on ${table} for each row execute function maw3ady_private.service_fixture_fail()`,
      );
      try {
        const faultKey = randomUUID();
        denied(
          await create(owner, shop, sampleService(), faultKey),
          503,
          "temporarily_unavailable",
        );
        await unchanged(shop, before);
        denied(
          await change(owner, shop, initial.service_id, 1, {
            operation: "update",
            fields: sampleService({ price_usd: "19.00" }),
          }),
          503,
          "temporarily_unavailable",
        );
        await unchanged(shop, before);
      } finally {
        await f.db.query(`drop trigger service_fixture_fail on ${table}`);
        await f.db.query(
          "drop function maw3ady_private.service_fixture_fail()",
        );
      }
    }
    check(
      "independent receipt/audit/history insertion faults roll back create and edit completely",
    );

    // Privileged fixture changes below model legacy anomalies, never repair them in application code.
    const sub = (
      await f.db.query(
        "select to_jsonb(s) data from public.subscriptions s where shop_id=$1",
        [shop.id],
      )
    ).rows[0].data;
    for (const patch of [
      "status='expired'",
      "status='active'",
      "grace_period_ends_at=clock_timestamp()+interval '7 days'",
      "cancel_at_period_end=true",
      "current_period_start=clock_timestamp()",
      "annual_refund_used=true",
    ]) {
      await f.db.query(
        "update public.subscriptions set " + patch + " where shop_id=$1",
        [shop.id],
      );
      const c = ok(
        await catalog(owner, shop),
        "unavailable entitlement readable",
      );
      ensure(
        !c.context.access.can_write &&
          c.context.access.reason === "entitlement_unavailable",
        "no inferred entitlement",
      );
      denied(await create(owner, shop), 503, "entitlement_unavailable");
      before = await snapshot(shop);
      ensure(
        ok(
          await create(owner, shop, sampleService(), key),
          "receipt despite unavailable entitlement",
        ).replayed,
        "replay unavailable",
      );
      await unchanged(shop, before);
      await f.db.query(
        "update public.subscriptions set status='trialing',grace_period_ends_at=null,cancel_at_period_end=false,current_period_start=null,annual_refund_used=false where shop_id=$1",
        [shop.id],
      );
    }
    await f.db.query(
      "update public.subscriptions set trial_started_at=trial_started_at+interval '1 second',trial_ends_at=trial_ends_at+interval '1 second' where shop_id=$1",
      [shop.id],
    );
    ensure(
      ok(await catalog(owner, shop), "inconsistent trial read").context.access
        .trial_started_at === null,
      "hide inconsistent date pair",
    );
    denied(await create(owner, shop), 503, "entitlement_unavailable");
    await f.db.query(
      "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
      [shop.id, sub.trial_started_at, sub.trial_ends_at],
    );
    // Missing subscription must remain readable. Remove dependent fixture history first.
    const savedHistory = (
      await f.db.query(
        "select to_jsonb(h) data from public.subscription_history h where shop_id=$1",
        [shop.id],
      )
    ).rows.map((r) => r.data);
    await f.db.query(
      "delete from public.subscription_history where shop_id=$1",
      [shop.id],
    );
    await f.db.query("delete from public.subscriptions where shop_id=$1", [
      shop.id,
    ]);
    ensure(
      ok(await catalog(owner, shop), "missing subscription read").context.access
        .reason === "entitlement_unavailable",
      "missing fails new writes",
    );
    denied(await create(owner, shop), 503, "entitlement_unavailable");
    ensure(
      ok(
        await create(owner, shop, sampleService(), key),
        "missing subscription replay",
      ).replayed,
      "missing replay",
    );
    await f.db.query(
      "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1::jsonb)",
      [JSON.stringify(sub)],
    );
    for (const h of savedHistory)
      await f.db.query(
        "insert into public.subscription_history select * from jsonb_populate_record(null::public.subscription_history,$1::jsonb)",
        [JSON.stringify(h)],
      );
    const aged = await reviewApplication(f);
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [aged.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where u.shop_id=s.id and s.id=$1",
      [aged.id],
    );
    const ad = ok(
      await f.rpc(reviewer.session, "admin_shop_application_detail", {
        shop_id: aged.id,
      }),
      "late approval detail",
    );
    ok(
      await f.rpc(reviewer.session, "decide_shop_application", {
        request_id: randomUUID(),
        shop_id: aged.id,
        expected_review_token: ad.review_token,
        decision: "approve",
        rejection_reason: null,
      }),
      "late approved",
    );
    ensure(
      ok(await catalog(aged.owner, aged), "late approved read").context.access
        .reason === "trial_expired",
      "late approved cannot write",
    );
    denied(await create(aged.owner, aged), 403, "trial_expired");
    // Retain a genuine original receipt while aging its fixture trial consistently.
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [shop.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where u.shop_id=s.id and s.id=$1",
      [shop.id],
    );
    before = await snapshot(shop);
    denied(await create(owner, shop), 403, "trial_expired");
    ensure(
      ok(
        await create(owner, shop, sampleService(), key),
        "receipt after expiry",
      ).replayed,
      "expiry replay",
    );
    await unchanged(shop, before);
    await f.db.query("update public.shops set created_at=$2 where id=$1", [
      shop.id,
      originalAggregate[0].shop.created_at,
    ]);
    await f.db.query(
      "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
      [shop.id, sub.trial_started_at, sub.trial_ends_at],
    );
    check(
      "stale/missing/inconsistent subscription reads; no grace/paid entitlement; late approval and exact replay after expiry",
    );

    const aal2Owner = await reviewActor(f, null),
      aal2Shop = await approvedServiceShop(f, reviewer, aal2Owner);
    ok(
      await create(aal2Owner, aal2Shop),
      "ordinary AAL2 owner success without administrator membership",
    );
    if (!options.hostedTarget) {
      const confirmationOwner = {
        email: `fictional-service-confirm-${randomUUID()}@example.test`,
        password: `Fixture!9${randomUUID()}`,
      };
      f.secrets.push(confirmationOwner.password);
      confirmationOwner.id = ok(
        await f.request("/auth/v1/signup", { body: confirmationOwner }),
        "confirmation-only signup",
      ).id;
      const confirmationSession = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "signup",
              email: confirmationOwner.email,
              token: await f.mailCode(confirmationOwner),
            },
          }),
          "genuine confirmation-only session",
        ),
      );
      ensure(
        (claims(confirmationSession).amr ?? []).some((a) => a.method === "otp"),
        "confirmation uses OTP method",
      );
      confirmationOwner.session = await f.login(confirmationOwner);
      const confirmationShop = await approvedServiceShop(
        f,
        reviewer,
        confirmationOwner,
      );
      denied(
        await f.rpc(confirmationSession, "owner_service_catalog", {
          shop_id: confirmationShop.id,
        }),
        403,
        "not_authorized",
      );
      ok(
        await catalog(confirmationOwner, confirmationShop),
        "separate password login after confirmation",
      );
    } else
      hostedPending.push(
        "confirmation-only session denial requires email provider",
      );
    const independent = await f.login(owner),
      old = owner.session;
    ensure(
      (
        await f.request("/auth/v1/logout?scope=local", {
          token: old.access_token,
          method: "POST",
        })
      ).status === 204,
      "provider local logout",
    );
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from auth.sessions where id=$1",
          [claims(old).session_id],
        )
      ).rows[0].n === 0,
      "local logout removed only its session",
    );
    denied(await catalog(owner, shop), 403, "not_authorized");
    console.log("Owner services API: retained logged-out token denied");
    owner.session = independent;
    ok(await catalog(owner, shop), "independent session remains");
    const refreshed = await f.request(
      "/auth/v1/token?grant_type=refresh_token",
      { body: { refresh_token: independent.refresh_token } },
    );
    owner.session = f.remember(ok(refreshed, "ordinary refresh"));
    ok(await catalog(owner, shop), "refreshed owner");
    if (!options.hostedTarget) {
      ensure(
        (await f.request("/auth/v1/recover", { body: { email: owner.email } }))
          .status === 200,
        "ordinary recovery initiated",
      );
      const recovery = ok(
        await f.request("/auth/v1/verify", {
          body: {
            type: "recovery",
            email: owner.email,
            token: await f.mailCode(owner, "recovery"),
          },
        }),
        "provider recovery session",
      );
      f.remember(recovery);
      recoveryMethods = (claims(recovery).amr ?? []).map((a) => a.method);
      ensure(
        recoveryMethods.includes("otp") &&
          !recoveryMethods.includes("password"),
        "pinned provider recovery uses OTP, not a normal password session",
      );
      console.log("Owner services API: genuine OTP recovery denial");
      before = await snapshot(shop);
      denied(
        await f.rpc(recovery, "owner_service_catalog", { shop_id: shop.id }),
        403,
        "not_authorized",
      );
      const refreshedRecovery = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: recovery.refresh_token },
          }),
          "genuine recovery refresh",
        ),
      );
      refreshedRecoveryMethods = (claims(refreshedRecovery).amr ?? []).map(
        (a) => a.method,
      );
      ensure(
        refreshedRecoveryMethods.includes("otp") &&
          !refreshedRecoveryMethods.includes("password"),
        "recovery refresh retains OTP-only assurance",
      );
      for (const restrictedSession of [recovery, refreshedRecovery])
        for (const [rpc, args] of [
          ["owner_service_catalog", { shop_id: shop.id }],
          [
            "owner_service_detail",
            { shop_id: shop.id, service_id: initial.service_id },
          ],
          [
            "create_owner_service",
            {
              request_id: randomUUID(),
              shop_id: shop.id,
              fields: sampleService(),
            },
          ],
          [
            "create_owner_service",
            { request_id: key, shop_id: shop.id, fields: sampleService() },
          ],
          [
            "change_owner_service",
            {
              request_id: randomUUID(),
              shop_id: shop.id,
              service_id: initial.service_id,
              expected_version: 1,
              change: { operation: "archive" },
            },
          ],
        ])
          denied(
            await f.rpc(restrictedSession, rpc, args),
            403,
            "not_authorized",
          );
      await unchanged(shop, before);
    } else
      hostedPending.push(
        "recovery and refreshed recovery session denials require email provider",
      );
    check(
      options.hostedTarget
        ? "AAL2 owner, independent sessions, local logout and refresh; recovery pending"
        : "AAL2 ordinary owner success; independent sessions, local logout, refresh and recovery-session denial",
    );

    const direct = await options.connect();
    try {
      for (const isolation of ["repeatable read", "serializable"]) {
        await direct.query("begin isolation level " + isolation);
        await direct.query("set local role authenticated");
        await direct.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify(claims(owner.session)),
        ]);
        let code;
        try {
          await direct.query("select public.create_owner_service($1,$2,$3)", [
            randomUUID(),
            shop.id,
            sampleService(),
          ]);
        } catch (e) {
          code = e.code;
        }
        ensure(code === "PT503", "unsupported isolation rejected");
        await direct.query("rollback");
      }
      await direct.query("begin");
      await direct.query("set local role authenticated");
      await direct.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner.session)),
      ]);
      const r = (
        await direct.query(
          "select public.create_owner_service($1,$2,$3) receipt",
          [randomUUID(), shop.id, sampleService()],
        )
      ).rows[0].receipt;
      ensure(r.version === 1, "genuine provider claims at SQL RPC");
      await direct.query("commit");
    } finally {
      await direct.query("rollback");
      await direct.end();
    }
    // Elevated constraint probes roll back; ordinary RPCs above remain the success assertions.
    for (const [column, value] of [
      ["price_usd", "1.001"],
      ["duration_minutes", 4],
      ["buffer_minutes", 61],
      ["display_order", 10000],
      ["category", "spa"],
    ]) {
      await f.db.query("begin");
      let code;
      try {
        await f.db.query(
          `update public.services set ${column}=$2 where id=$1`,
          [initial.service_id, value],
        );
      } catch (e) {
        code = e.code;
      }
      await f.db.query("rollback");
      ensure(
        ["23514", "23503"].includes(code),
        "database exact-value/tenant constraint " + column,
      );
    }
    check(
      "genuine-claim direct SQL success, unsupported isolation denial and persisted exact-value/category constraints",
    );

    // Predicate-based barriers: observe real wait graphs and database clock, not fixed sleeps as proof.
    const waitUntil = async (predicate, label) => {
      const deadline = Date.now() + 4000;
      while (Date.now() < deadline) {
        if (await predicate()) return;
        await new Promise((r) => setTimeout(r, 15));
      }
      throw Error("Service barrier: " + label);
    };
    const blocked = async (pid) =>
      waitUntil(
        async () =>
          (
            await f.db.query(
              "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
              [pid],
            )
          ).rows[0].n > 0,
        "blocked command observed",
      );
    for (const kind of [
      "email",
      "session",
      "session_expiry",
      "trial_expiry",
      "membership",
      "shop_status",
      "subscription",
    ]) {
      const actor = await f.account(),
        target = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect();
      let pending;
      try {
        const sid = claims(actor.session).session_id;
        if (kind === "session_expiry")
          await f.db.query(
            "update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1",
            [sid],
          );
        if (kind === "trial_expiry") {
          await f.db.query(
            "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '2 seconds' where id=$1",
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
        pending = create(actor, target);
        await blocked(pid);
        if (kind === "email")
          await f.db.query(
            "update auth.users set email_confirmed_at=null where id=$1",
            [actor.id],
          );
        if (kind === "session")
          await f.db.query("delete from auth.sessions where id=$1", [sid]);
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
        if (kind === "session_expiry")
          await waitUntil(
            async () =>
              (
                await f.db.query(
                  "select not_after<=clock_timestamp() expired from auth.sessions where id=$1",
                  [sid],
                )
              ).rows[0].expired,
            "session expiry reached",
          );
        if (kind === "trial_expiry")
          await waitUntil(
            async () =>
              (
                await f.db.query(
                  "select trial_ends_at<=clock_timestamp() expired from public.subscriptions where shop_id=$1",
                  [target.id],
                )
              ).rows[0].expired,
            "trial expiry reached",
          );
        await gate.query("commit");
        const result = await pending;
        const reason =
          kind === "trial_expiry"
            ? "trial_expired"
            : kind === "subscription"
              ? "entitlement_unavailable"
              : ["membership", "shop_status"].includes(kind)
                ? "service_unavailable"
                : "not_authorized";
        denied(
          result,
          reason === "service_unavailable"
            ? 404
            : reason === "entitlement_unavailable"
              ? 503
              : 403,
          reason,
        );
        ensure(
          (
            await f.db.query(
              "select count(*)::int n from public.services where shop_id=$1",
              [target.id],
            )
          ).rows[0].n === 0,
          "no pre-point write",
        );
        barriers.push({
          kind,
          point: "before_authorization",
          blockedObserved: true,
          result: reason,
        });
      } finally {
        await gate.query("rollback");
        await gate.end();
        if (pending) await pending;
      }
    }
    check(
      "observed pre-point lock waits: live Auth/membership/shop/entitlement revocation and database-clock expiry denial",
    );

    for (const kind of [
      "auth_revocation",
      "locked_membership",
      "locked_shop",
      "locked_subscription",
    ]) {
      const actor = await f.account(),
        target = await approvedServiceShop(f, reviewer, actor),
        gate = await options.connect(),
        writer = await options.connect();
      let pending, revocation;
      const request = randomUUID();
      try {
        await gate.query("select pg_advisory_lock(941415)");
        const pid = (await gate.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        await f.db.query(
          "create function maw3ady_private.service_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941415); return new; end $$",
        );
        await f.db.query(
          "create trigger service_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.service_fixture_barrier()",
        );
        pending = create(actor, target, sampleService(), request);
        await blocked(pid);
        if (kind === "auth_revocation")
          await f.db.query(
            "update auth.users set email_confirmed_at=null where id=$1",
            [actor.id],
          );
        else {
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
            "business revocation blocked by held row",
          );
        }
        await gate.query("select pg_advisory_unlock(941415)");
        ok(await pending, "authorized completion before later revocation");
        if (revocation) await revocation;
        if (kind === "locked_subscription") {
          denied(await create(actor, target), 503, "entitlement_unavailable");
          ensure(
            ok(
              await create(actor, target, sampleService(), request),
              "authorized receipt after entitlement loss",
            ).replayed,
            "read-authorized replay",
          );
        } else
          denied(
            await create(actor, target, sampleService(), request),
            kind === "auth_revocation" ? 403 : 404,
            kind === "auth_revocation"
              ? "not_authorized"
              : "service_unavailable",
          );
        barriers.push({
          kind,
          point: "after_authorization",
          blockedObserved: true,
          result:
            kind === "auth_revocation"
              ? "revocation_committed_then_original_write_committed"
              : "revocation_blocked_until_original_commit",
        });
      } finally {
        await gate.query("select pg_advisory_unlock_all()");
        if (pending) await pending;
        if (revocation) await revocation;
        await gate.end();
        await writer.end();
        await f.db.query(
          "drop trigger if exists service_fixture_barrier on public.audit_log",
        );
        await f.db.query(
          "drop function if exists maw3ady_private.service_fixture_barrier()",
        );
      }
    }
    check(
      "observed post-point Auth limitation versus serialized membership/shop/subscription revocations; authorized receipt recovery",
    );

    const finalAggregate = (
      await f.db.query(
        "select to_jsonb(s) shop,to_jsonb(u) subscription from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows;
    ensure(
      isDeepStrictEqual(finalAggregate, originalAggregate),
      "service work preserves shop and subscription records",
    );
    const audit = (
      await f.db.query(
        "select actor_user_id,actor_type,actor_admin_id,entity_type,entity_id,details from public.audit_log where entity_id=$1 and action like 'service.%'",
        [shop.id],
      )
    ).rows;
    ensure(
      audit.every(
        (a) =>
          a.actor_user_id === owner.id &&
          a.actor_type === "user" &&
          a.actor_admin_id === null &&
          a.entity_type === "shop" &&
          a.entity_id === shop.id &&
          isDeepStrictEqual(Object.keys(a.details).sort(), [
            "after_version",
            "before_version",
            "changed_fields",
            "request_id",
            "service_id",
          ]) &&
          isDeepStrictEqual(
            a.details.changed_fields,
            [...a.details.changed_fields].sort(),
          ),
      ),
      "exact database-derived audit facts",
    );
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.service_mutations r join public.audit_log a on a.entity_id=r.shop_id and a.details->>'request_id'=r.request_id::text left join public.service_price_history h on h.service_id=r.service_id and h.version=r.version where r.shop_id=$1 and (a.created_at<>r.changed_at or (h.id is not null and (h.effective_from<>r.changed_at or h.created_at<>r.changed_at)))",
          [shop.id],
        )
      ).rows[0].n === 0,
      "receipt/audit/history share derived change instant",
    );
    // Earlier lock/expiry cases can outlive the provider's genuine 120-second
    // token. Establish an ordinary live session so a 404 cannot be confused
    // with gateway expiry, and prove a permitted read with that same bearer.
    owner.session = await f.login(owner);
    ok(
      await catalog(owner, shop),
      "live owner before unrelated-command probes",
    );
    for (const session of [null, owner.session])
      ensure(
        (await f.request("/rest/v1/services", { token: session?.access_token }))
          .status >= 400,
        "public and owner raw service read closed",
      );
    for (const fn of ["book_appointment", "publish_shop", "manage_shop_team"]) {
      const absent = await f.rpc(owner.session, fn, {});
      ensure(
        absent.status === 404,
        `unrelated command ${fn} absent: HTTP ${absent.status}`,
      );
    }
    options.assertCleanDiagnostics(f.secrets);
    check(
      "unchanged trials/shops and exact audit; public, booking, publication and unrelated operations remain closed",
    );
    // The disposable Auth provider already issues genuine 120-second tokens.
    // Wait on database time, start before exp, prove a database wait, then cross
    // exp while locked. This is not a gateway-only expired-token assertion.
    const tokenGate = await options.connect();
    let tokenPending;
    try {
      if (claims(expiring.session).exp * 1000 < Date.now() + 4000)
        expiring.session = await f.login(expiring);
      const tokenExpiry = claims(expiring.session).exp;
      console.log("Owner services API: awaiting genuine token expiry barrier");
      const nearDeadline = Date.now() + 125000;
      while (
        (
          await f.db.query(
            "select extract(epoch from clock_timestamp()) >= $1-3 ready",
            [tokenExpiry],
          )
        ).rows[0].ready !== true
      ) {
        ensure(Date.now() < nearDeadline, "genuine expiry deadline");
        await new Promise((r) => setTimeout(r, 100));
      }
      await tokenGate.query("begin");
      const pid = (await tokenGate.query("select pg_backend_pid() pid")).rows[0]
        .pid;
      await tokenGate.query(
        "select id from public.shops where id=$1 for update",
        [expiryShop.id],
      );
      tokenPending = create(expiring, expiryShop);
      try {
        await blocked(pid);
      } catch {
        const rejected = await tokenPending;
        throw Error(
          `Service token barrier failed before DB wait: HTTP ${rejected.status}, ${rejected.data?.code ?? "no_code"}`,
        );
      }
      ensure(
        (
          await f.db.query(
            "select extract(epoch from clock_timestamp()) < $1 before_expiry",
            [tokenExpiry],
          )
        ).rows[0].before_expiry,
        "database wait observed before genuine token expiry",
      );
      await waitUntil(
        async () =>
          (
            await f.db.query(
              "select extract(epoch from clock_timestamp()) >= $1 expired",
              [tokenExpiry],
            )
          ).rows[0].expired,
        "genuine JWT expiry crossed",
      );
      await tokenGate.query("commit");
      denied(await tokenPending, 403, "not_authorized");
      ensure(
        (
          await f.db.query(
            "select count(*)::int n from public.services where shop_id=$1",
            [expiryShop.id],
          )
        ).rows[0].n === 0,
        "expired blocked token produced no service",
      );
      barriers.push({
        kind: "genuine_token_expiry",
        point: "before_authorization",
        blockedObserved: true,
        providerTokenUnchanged: true,
        result: "not_authorized",
      });
    } finally {
      await tokenGate.query("rollback");
      await tokenGate.end();
      if (tokenPending) await tokenPending;
    }
    check(
      "unchanged genuine JWT accepted before expiry, observed database lock wait, fresh post-expiry denial",
    );
    return {
      checks,
      barriers,
      pending: hostedPending,
      provider: { recoveryMethods, refreshedRecoveryMethods },
      events: f.events,
    };
  } catch (error) {
    // Preserve sanitized first-attempt status evidence, never tokens or bodies.
    await fs.writeFile(
      path.join(options.artifactDir, "service-api-failure.json"),
      JSON.stringify(
        { checks, barriers, recentRequests: f.events.slice(-12) },
        null,
        2,
      ),
    );
    options.assertCleanDiagnostics(f.secrets);
    throw error;
  } finally {
    await f.db.end();
  }
}
