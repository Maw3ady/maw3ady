import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { totp } from "../admin/totp.mjs";
import { sampleApplication, fictional } from "../onboarding/acceptance.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import ts from "typescript";
import { assertUnpublishedBookingSurface } from "./public-boundary.mjs";
import { chromium, expect } from "@playwright/test";

// Exercise the actual pure application schemas under pinned Node 20 without a
// second implementation of their rules. No server/session module is evaluated.
let schemas;
export function reviewSchemas() {
  schemas ??= (async () => {
    const modules = {};
    for (const [name, file] of [
      ["../i18n/shops", "lib/i18n/shops.ts"],
      ["@/lib/shops/policy", "lib/shops/policy.ts"],
      ["review", "lib/admin/shop-review/policy.ts"],
    ]) {
      const source = await fs.readFile(
        new URL("../../" + file, import.meta.url),
        "utf8",
      );
      const compiled = ts.transpileModule(source, {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        },
      }).outputText;
      const linked = compiled.replace(
        /from (["'])([^"']+)\1/g,
        (_match, _quote, specifier) => {
          const resolved =
            specifier === "zod"
              ? import.meta.resolve("zod")
              : modules[specifier];
          assert(resolved, "Only known pure policy imports are allowed");
          return "from " + JSON.stringify(resolved);
        },
      );
      modules[name] =
        "data:text/javascript;base64," + Buffer.from(linked).toString("base64");
    }
    return import(modules.review);
  })();
  return schemas;
}

export function assertProjection(schema, data, label) {
  const result = schema.safeParse(data);
  ensure(
    result.success,
    label +
      (result.success
        ? ""
        : "; " +
          JSON.stringify(
            result.error.issues.map(({ path, code }) => ({ path, code })),
          )),
  );
}

export async function runShopReviewSqlTests(connect) {
  const db = await connect();
  try {
    for (const role of ["anon", "authenticated", "service_role"]) {
      for (const owner of ["maw3ady_shop_review", "maw3ady_owner_result"]) {
        const p = (
          await db.query(
            "select pg_has_role($1,$2,'USAGE') or pg_has_role($1,$2,'SET') permitted",
            [role, owner],
          )
        ).rows[0];
        assert.equal(p.permitted, false, "No client role inheritance");
      }
      for (const table of [
        "shops",
        "shop_members",
        "subscriptions",
        "audit_log",
        "admin_users",
      ]) {
        const p = (
          await db.query(
            "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') permitted",
            [role, `public.${table}`],
          )
        ).rows[0];
        assert.equal(p.permitted, false, "No direct aggregate grants");
      }
    }
    for (const owner of ["maw3ady_shop_review", "maw3ady_owner_result"]) {
      const r = (
        await db.query(
          "select rolcanlogin,rolsuper,rolinherit,rolbypassrls from pg_roles where rolname=$1",
          [owner],
        )
      ).rows[0];
      assert(r && Object.values(r).every((v) => v === false));
      for (const table of ["users", "sessions", "mfa_factors"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE') permitted",
              [owner, `auth.${table}`],
            )
          ).rows[0].permitted,
          false,
        );
    }
    for (const [table, columns] of Object.entries({
      shops: ["verification_notes", "verified_by", "submitted_by"],
      subscriptions: ["price_usd", "current_period_end"],
      admin_users: ["permissions"],
    })) {
      for (const column of columns) {
        const roles =
          column === "submitted_by"
            ? ["maw3ady_owner_result"]
            : ["maw3ady_shop_review", "maw3ady_owner_result"];
        for (const role of roles)
          ensure(
            !(
              await db.query(
                "select has_column_privilege($1,$2,$3,'SELECT') allowed",
                [role, "public." + table, column],
              )
            ).rows[0].allowed,
            "restricted projection column",
          );
      }
    }
    for (const role of [
      "maw3ady_shop_review",
      "maw3ady_owner_result",
      "maw3ady_admin_access",
    ]) {
      ensure(
        !(
          await db.query(
            "select pg_has_role(current_user,$1,'USAGE') or pg_has_role(current_user,$1,'SET') member",
            [role],
          )
        ).rows[0].member,
        "no temporary migration inheritance or SET access remains",
      );
      const edges = (
        await db.query(
          "select pg_get_userbyid(member) member,pg_get_userbyid(grantor) grantor,admin_option,inherit_option,set_option from pg_auth_members where roleid=$1::regrole",
          [role],
        )
      ).rows;
      assert.deepEqual(
        edges,
        [
          {
            member: "postgres",
            grantor: "supabase_admin",
            admin_option: true,
            inherit_option: false,
            set_option: false,
          },
        ],
        "only the platform admin-only creator edge remains",
      );
    }
    ensure(
      (
        await db.query(
          "select has_function_privilege('maw3ady_shop_review','public.admin_access_state()','EXECUTE') allowed",
        )
      ).rows[0].allowed,
      "review role can execute the existing minimal readiness RPC",
    );
    const owner = (
      await db.query(
        "select pg_get_userbyid(proowner) owner,proacl::text acl from pg_proc where oid='maw3ady_private.admin_access_state()'::regprocedure",
      )
    ).rows[0];
    ensure(
      owner.owner === "maw3ady_admin_access" &&
        owner.acl === "{maw3ady_admin_access=X/maw3ady_admin_access}",
      "original MFA helper owner and ACL preserved",
    );
    const rpc = (
      await db.query(
        "select p.proname,p.provolatile,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) owner,has_function_privilege('anon',p.oid,'EXECUTE') anon,has_function_privilege('authenticated',p.oid,'EXECUTE') caller from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('admin_shop_application_queue','admin_shop_application_detail','decide_shop_application','owner_shop_applications') order by 1",
      )
    ).rows;
    assert.equal(rpc.length, 4);
    for (const r of rpc) {
      assert(
        r.prosecdef &&
          !r.anon &&
          r.caller &&
          r.proconfig.includes('search_path=""'),
      );
      assert.equal(
        r.owner,
        r.proname === "owner_shop_applications"
          ? "maw3ady_owner_result"
          : "maw3ady_shop_review",
      );
    }
    assert.equal(
      rpc.find((r) => r.proname === "decide_shop_application").provolatile,
      "v",
    );
    assert.equal(
      (await db.query("select count(*)::int n from public.admin_users")).rows[0]
        .n,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from public.geography_localities",
        )
      ).rows[0].n,
      0,
    );
    const table = (
      await db.query(
        "select relrowsecurity,relforcerowsecurity from pg_class where oid='maw3ady_private.shop_application_decisions'::regclass",
      )
    ).rows[0];
    assert(table.relrowsecurity && table.relforcerowsecurity);
    return [
      "closed grants and non-inherited restricted owners",
      "four narrow RPCs; fresh-statement command volatility",
      "zero seed administrators/locations; private forced-RLS receipt",
    ];
  } finally {
    await db.end();
  }
}

const queueKeys = [
  "shop_id",
  "name",
  "status",
  "created_at",
  "city",
  "region",
  "neighborhood",
  "city_slug",
  "slug",
  "categories",
].sort();
const ownerKeys = [
  "shop_id",
  "name",
  "slug",
  "city_slug",
  "description",
  "city",
  "region",
  "neighborhood",
  "address_line",
  "phone",
  "email",
  "status",
  "created_at",
  "categories",
  "trial_started_at",
  "trial_ends_at",
  "trial_remaining_days",
  "decision",
].sort();
const detailKeys = [
  ...ownerKeys,
  "updated_at",
  "city_id",
  "catalog_version",
  "neighborhood_id",
  "country",
  "timezone",
  "review_token",
  "approval_blockers",
].sort();
const same = (a, b, label) => ensure(isDeepStrictEqual(a, b), label);
const ok = (r, label) => {
  ensure(
    r.status === 200,
    label + " (HTTP " + r.status + ", " + (r.data?.code ?? "no code") + ")",
  );
  return r.data;
};
const denied = (r, status, message) => {
  ensure(
    r.status === status && r.data?.message === message,
    "expected " +
      message +
      "; HTTP " +
      r.status +
      " code " +
      (r.data?.code ?? "none"),
  );
  ensure(
    r.data.details == null && r.data.hint == null,
    "sanitized error envelope",
  );
};
export async function reviewActor(f, role = "owner") {
  const user = await f.account(role !== null);
  if (role)
    await f.db.query("update public.admin_users set role=$2 where user_id=$1", [
      user.id,
      role,
    ]);
  const factor = await f.enroll(user.session),
    challenge = await f.challenge(user.session, factor);
  const verified = await f.verify(
    user.session,
    factor,
    challenge.data.id,
    totp(factor.totp.secret),
  );
  user.aal1 = user.session;
  user.session = f.remember(ok(verified, "genuine TOTP AAL2"));
  user.factor = factor;
  ensure(
    JSON.parse(
      Buffer.from(user.session.access_token.split(".")[1], "base64url"),
    ).aal === "aal2",
    "provider issued AAL2",
  );
  return user;
}
export async function reviewApplication(f, user, fields = {}) {
  const owner = user ?? (await f.account()),
    application = { ...sampleApplication(), ...fields },
    request_id = randomUUID();
  const created = ok(
    await f.rpc(owner.session, "submit_shop_application", {
      request_id,
      application,
    }),
    "ordinary owner creation",
  );
  return { owner, id: created.shop_id, application, request_id };
}
export async function runShopReviewApiTests(options) {
  const f = await adminFixture(options),
    checks = [],
    barriers = [];
  const check = (name) => {
    checks.push(name);
    console.log("Shop review API: " + name);
  };
  f.secrets.push("+96170000000", "fictional-shop@example.test");
  const detail = async (user, shop) =>
    ok(
      await f.rpc(user.session, "admin_shop_application_detail", {
        shop_id: shop.id,
      }),
      "review detail",
    );
  const command = (
    shop,
    snapshot,
    decision = "approve",
    reason = null,
    key = randomUUID(),
  ) => ({
    request_id: key,
    shop_id: shop.id,
    expected_review_token: snapshot.review_token,
    decision,
    rejection_reason: reason,
  });
  const decide = (user, input) =>
    f.rpc(user.session, "decide_shop_application", input);
  const aggregate = async (id) => {
    const result = {};
    for (const table of [
      "shops",
      "shop_members",
      "shop_categories",
      "subscriptions",
      "shop_deposit_settings",
      "subscription_history",
      "audit_log",
      "maw3ady_private.shop_application_decisions",
      "maw3ady_private.shop_submissions",
    ]) {
      const qualified = table.includes(".") ? table : "public." + table;
      const column =
        table === "shops"
          ? "id"
          : table === "audit_log"
            ? "entity_id"
            : "shop_id";
      result[table] = (
        await f.db.query(
          "select to_jsonb(t) row from " +
            qualified +
            " t where " +
            column +
            "=$1 order by to_jsonb(t)::text",
          [id],
        )
      ).rows;
    }
    return result;
  };
  try {
    const reviewer = await reviewActor(f),
      second = await reviewActor(f),
      ordinary = await reviewActor(f, null);
    const shop = await reviewApplication(f, undefined, {
      phone: "+96170000000",
      email: "fictional-shop@example.test",
    });
    const snapshot = await detail(reviewer, shop);
    same(Object.keys(snapshot).sort(), detailKeys, "exact detail projection");
    ensure(
      snapshot.review_token &&
        !snapshot.approval_blockers.length &&
        snapshot.neighborhood === null,
      "eligible nullable neighborhood",
    );
    const ownerResult = ok(
      await f.rpc(shop.owner.session, "owner_shop_applications"),
      "owner pending",
    );
    same(
      Object.keys(ownerResult[0]).sort(),
      ownerKeys,
      "exact owner projection",
    );
    const queue = ok(
      await f.rpc(reviewer.session, "admin_shop_application_queue", {
        page_size: 2,
      }),
      "queue",
    );
    same(Object.keys(queue).sort(), ["items", "next_cursor"], "queue envelope");
    for (const row of queue.items)
      same(
        Object.keys(row).sort(),
        queueKeys,
        "queue excludes contacts identity and totals",
      );
    const seen = new Set();
    let cursor = null,
      previous = null;
    do {
      const page = ok(
        await f.rpc(reviewer.session, "admin_shop_application_queue", {
          page_size: 2,
          cursor,
        }),
        "pagination",
      );
      for (const row of page.items) {
        ensure(!seen.has(row.shop_id), "no repeated page identity");
        seen.add(row.shop_id);
        const order = row.created_at + "|" + row.shop_id;
        ensure(!previous || order > previous, "stable oldest-first cursor");
        previous = order;
      }
      cursor = page.next_cursor;
    } while (cursor);
    for (const body of [
      { page_size: 0 },
      { page_size: 51 },
      { cursor: { created_at: "bad", shop_id: shop.id } },
      {
        cursor: { created_at: snapshot.created_at, shop_id: shop.id, total: 1 },
      },
    ])
      denied(
        await f.rpc(reviewer.session, "admin_shop_application_queue", body),
        400,
        "invalid_review_request",
      );
    check(
      "exact queue/detail/owner projections; bounded deterministic cursor pagination",
    );
    const input = command(shop, snapshot);
    // Provider enrollment alone does not make an owner administrator ready.
    const enrollmentOnly = await f.account(true);
    await f.db.query(
      "update public.admin_users set role='owner' where user_id=$1",
      [enrollmentOnly.id],
    );
    await f.enroll(enrollmentOnly.session);
    for (const [name, body] of [
      ["admin_shop_application_queue", {}],
      ["admin_shop_application_detail", { shop_id: shop.id }],
      ["decide_shop_application", input],
    ])
      denied(
        await f.rpc(enrollmentOnly.session, name, body),
        403,
        "not_authorized",
      );
    const validationBefore = await aggregate(shop.id);
    for (const reason of [
      "😀".repeat(9),
      "😀".repeat(501),
      "Valid reason" + String.fromCharCode(10),
      "Valid reason" + String.fromCharCode(133),
    ])
      denied(
        await decide(reviewer, command(shop, snapshot, "reject", reason)),
        400,
        "invalid_review_request",
      );
    denied(
      await decide(
        reviewer,
        command(shop, snapshot, "approve", "Unexpected reason"),
      ),
      400,
      "invalid_review_request",
    );
    same(
      await aggregate(shop.id),
      validationBefore,
      "invalid reasons cannot partially decide",
    );
    for (const length of [10, 500]) {
      const target = await reviewApplication(f),
        d = await detail(reviewer, target),
        reason = "😀".repeat(length);
      f.secrets.push(reason);
      ok(
        await decide(reviewer, command(target, d, "reject", reason)),
        "Unicode reason accepted at boundary " + length,
      );
    }
    check(
      "enrollment-only denial; direct RPC Unicode 9/10/500/501/control and approval-reason boundaries",
    );

    for (const session of [
      null,
      reviewer.aal1,
      ordinary.session,
      shop.owner.session,
    ]) {
      const expected = session ? 403 : 401;
      for (const [name, body] of [
        ["admin_shop_application_queue", {}],
        ["admin_shop_application_detail", { shop_id: shop.id }],
        ["decide_shop_application", input],
      ]) {
        const result = await f.rpc(session, name, body);
        ensure(
          result.status === expected,
          "anonymous/AAL1/nonadmin capability denial",
        );
      }
    }
    for (const role of ["partner", "employee"]) {
      await f.db.query(
        "update public.admin_users set role=$2 where user_id=$1",
        [second.id, role],
      );
      for (const [name, body] of [
        ["admin_shop_application_queue", {}],
        ["admin_shop_application_detail", { shop_id: shop.id }],
        ["decide_shop_application", input],
      ])
        denied(await f.rpc(second.session, name, body), 403, "not_authorized");
    }
    await f.db.query(
      "update public.admin_users set role='owner' where user_id=$1",
      [second.id],
    );
    check(
      "genuine AAL2; anonymous, AAL1, metadata-forged ordinary, owner and delegated-role denials",
    );
    const before = await aggregate(shop.id);
    for (const session of [
      reviewer.session,
      shop.owner.session,
      ordinary.session,
      null,
    ]) {
      for (const table of [
        "shops",
        "shop_members",
        "subscriptions",
        "audit_log",
        "admin_users",
      ]) {
        const r = await f.request("/rest/v1/" + table + "?select=*", {
          token: session?.access_token,
        });
        ensure(r.status === 401 || r.status === 403, "closed direct reads");
      }
      for (const [table, body] of [
        [
          "shops",
          { name: "Injected", status: "active", approved_by: reviewer.id },
        ],
        ["subscriptions", { status: "active", trial_ends_at: "2099-01-01" }],
        ["shop_members", { role: "owner", is_active: true }],
        ["audit_log", { actor_type: "admin", details: { fake: true } }],
      ]) {
        const column =
          table === "shops"
            ? "id"
            : table === "audit_log"
              ? "entity_id"
              : "shop_id";
        const r = await f.request(
          "/rest/v1/" + table + "?" + column + "=eq." + shop.id,
          {
            token: session?.access_token,
            method: "PATCH",
            body,
          },
        );
        ensure(
          r.status === 401 || r.status === 403,
          "mixed/protected direct DML denied",
        );
      }
    }
    const injected = await f.rpc(reviewer.session, "decide_shop_application", {
      ...input,
      actor_user_id: second.id,
    });
    ensure(
      injected.status === 404,
      "extra RPC fields cannot select a command signature",
    );
    same(await aggregate(shop.id), before, "denials leave aggregate unchanged");
    // Genuine provider claims at SQL boundary, never synthetic authority.
    const claims = JSON.parse(
      Buffer.from(reviewer.session.access_token.split(".")[1], "base64url"),
    );
    const direct = await options.connect();
    try {
      await direct.query("begin");
      await direct.query("set local role authenticated");
      await direct.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims),
      ]);
      await direct.query("set local timezone = 'Pacific/Auckland'");
      const data = (
        await direct.query(
          "select public.admin_shop_application_detail($1) d",
          [shop.id],
        )
      ).rows[0].d;
      ensure(
        data.shop_id === shop.id && data.review_token === snapshot.review_token,
        "genuine SQL projection and canonical timezone-independent fingerprint",
      );
      let code;
      try {
        await direct.query(
          "update public.shops set status='active' where id=$1",
          [shop.id],
        );
      } catch (e) {
        code = e.code;
      }
      ensure(code === "42501", "SQL direct DML denied");
      await direct.query("rollback");
    } finally {
      await direct.end();
    }
    check(
      "ordinary/direct SQL and API reads/DML closed; protected and mixed fields preserve state",
    );
    for (const [role, active, accepted] of [
      ["owner", true, true],
      ["manager", true, true],
      ["staff", true, true],
      ["staff", false, true],
      ["staff", true, false],
    ]) {
      await f.db.query(
        "insert into public.shop_members(shop_id,user_id,role,is_active,accepted_at) values($1,$2,$3,$4,case when $5 then clock_timestamp() else null end)",
        [shop.id, reviewer.id, role, active, accepted],
      );
      ensure(
        !ok(
          await f.rpc(reviewer.session, "admin_shop_application_queue"),
          "conflict queue",
        ).items.some((r) => r.shop_id === shop.id),
        "any recorded affiliation filtered",
      );
      denied(
        await f.rpc(reviewer.session, "admin_shop_application_detail", {
          shop_id: shop.id,
        }),
        404,
        "application_unavailable",
      );
      denied(await decide(reviewer, input), 404, "application_unavailable");
      await f.db.query(
        "delete from public.shop_members where shop_id=$1 and user_id=$2",
        [shop.id, reviewer.id],
      );
    }
    const self = await reviewApplication(f, reviewer);
    await f.db.query("delete from public.shop_members where shop_id=$1", [
      self.id,
    ]);
    denied(
      await f.rpc(reviewer.session, "admin_shop_application_detail", {
        shop_id: self.id,
      }),
      404,
      "application_unavailable",
    );
    check(
      "submitter and all recorded membership variants excluded; no override or purged-history claim",
    );
    const results = await Promise.all([
      decide(reviewer, input),
      decide(reviewer, input),
    ]);
    ensure(
      results.every((r) => r.status === 200) &&
        results.filter((r) => r.data.replayed).length === 1,
      "concurrent exact retry one original",
    );
    const after = await aggregate(shop.id);
    for (const table of [
      "shop_members",
      "shop_categories",
      "subscriptions",
      "shop_deposit_settings",
      "subscription_history",
      "maw3ady_private.shop_submissions",
    ])
      same(after[table], before[table], "approval preserves " + table);
    // A recorded affiliation created after approval also invalidates a receipt retry.
    await f.db.query(
      "insert into public.shop_members(shop_id,user_id,role,is_active,accepted_at) values($1,$2,'staff',false,null)",
      [shop.id, reviewer.id],
    );
    denied(await decide(reviewer, input), 404, "application_unavailable");
    await f.db.query(
      "delete from public.shop_members where shop_id=$1 and user_id=$2",
      [shop.id, reviewer.id],
    );
    ensure(
      ok(
        await decide(reviewer, input),
        "authorized retry after fixture affiliation removed",
      ).replayed,
      "same immutable receipt recovered",
    );
    ensure(
      after["maw3ady_private.shop_application_decisions"].length === 1 &&
        after.audit_log.length === before.audit_log.length + 1,
      "one receipt and audit",
    );
    const receipt = after["maw3ady_private.shop_application_decisions"][0].row,
      audit = after.audit_log.find(
        (r) => r.row.action === "shop.application_approved",
      ).row;
    ensure(
      receipt.actor_user_id === reviewer.id &&
        receipt.actor_role === "owner" &&
        audit.actor_user_id === reviewer.id &&
        audit.actor_admin_id === receipt.actor_admin_id &&
        audit.created_at === receipt.decided_at,
      "database actor/time attribution",
    );
    same(
      Object.keys(audit.details).sort(),
      [
        "decision_id",
        "request_id",
        "status_before",
        "status_after",
        "review_token",
      ].sort(),
      "minimal audit",
    );
    const active = ok(
      await f.rpc(shop.owner.session, "owner_shop_applications"),
      "owner approval",
    ).find((r) => r.shop_id === shop.id);
    ensure(
      active?.status === "active" && active.decision.outcome === "active",
      "approved outcome visible",
    );
    ensure(
      !ok(
        await f.rpc(shop.owner.session, "pending_shop_applications"),
        "legacy pending",
      ).some((r) => r.shop_id === shop.id),
      "legacy pending projection stays pending",
    );
    ensure(
      (
        await f.rpc(shop.owner.session, "submit_shop_application", {
          request_id: shop.request_id,
          application: shop.application,
        })
      ).status === 403,
      "legacy submission replay excludes decided",
    );
    denied(
      await decide(reviewer, { ...input, request_id: randomUUID() }),
      409,
      "application_already_decided",
    );
    for (const change of [
      { decision: "reject", rejection_reason: "A different reason" },
      { expected_review_token: "v1:" + "0".repeat(64) },
    ])
      denied(
        await decide(reviewer, { ...input, ...change }),
        409,
        "decision_key_reused",
      );
    const other = await reviewApplication(f);
    const otherSnapshot = await detail(reviewer, other);
    await f.db.query("update public.shops set status='suspended' where id=$1", [
      shop.id,
    ]);
    denied(await decide(reviewer, input), 404, "application_unavailable");
    denied(
      await decide(
        reviewer,
        command(other, otherSnapshot, "approve", null, input.request_id),
      ),
      409,
      "decision_key_reused",
    );
    await f.db.query("update public.shops set status='active' where id=$1", [
      shop.id,
    ]);
    check(
      "atomic approval, original trial/ledger preservation; same-key concurrent replay; hidden old-target key conflict",
    );
    for (const decision of ["approve", "reject"]) {
      const race = await reviewApplication(f),
        d = await detail(reviewer, race);
      const raced = await Promise.all([
        decide(reviewer, command(race, d)),
        decide(
          second,
          command(
            race,
            d,
            decision,
            decision === "reject" ? "Owner-visible race reason" : null,
          ),
        ),
      ]);
      ensure(
        raced.filter((r) => r.status === 200).length === 1 &&
          raced.filter((r) => r.status === 409).length === 1,
        "one competing decision winner",
      );
      ensure(
        (await aggregate(race.id))["maw3ady_private.shop_application_decisions"]
          .length === 1,
        "one competing receipt",
      );
    }
    check(
      "independent genuine admin sessions: approve/approve and approve/reject races",
    );
    // Child data changes must stale a review token even without touching shops.updated_at.
    await f.db.query(
      "insert into public.shop_categories(shop_id,category) values($1,'barber')",
      [other.id],
    );
    denied(
      await decide(reviewer, command(other, otherSnapshot)),
      409,
      "application_changed",
    );
    const current = await detail(reviewer, other);
    const reason = "  Please correct the submitted business details.  ";
    f.secrets.push(reason.trim());
    const rejectedInput = command(other, current, "reject", reason);
    ok(await decide(reviewer, rejectedInput), "rejection");
    const repeated = ok(
      await decide(reviewer, {
        ...rejectedInput,
        rejection_reason: reason.trim(),
      }),
      "normalized retry",
    );
    ensure(
      repeated.replayed && repeated.rejection_reason === reason.trim(),
      "exact normalized reason",
    );
    denied(
      await decide(reviewer, {
        ...rejectedInput,
        rejection_reason: "A changed owner-visible reason",
      }),
      409,
      "decision_key_reused",
    );
    const rejected = ok(
      await f.rpc(other.owner.session, "owner_shop_applications"),
      "owner rejection",
    )[0];
    ensure(
      rejected.decision.rejection_reason === reason.trim(),
      "owner reason visible",
    );
    check(
      "stale child fingerprint; normalized exact rejection retry and changed-reason conflict",
    );
    // Explicitly malformed trial fixture removes its dependent history first.
    const broken = await reviewApplication(f);
    await f.db.query(
      "delete from public.subscription_history where shop_id=$1",
      [broken.id],
    );
    await f.db.query("delete from public.subscriptions where shop_id=$1", [
      broken.id,
    ]);
    const bd = await detail(reviewer, broken);
    ensure(
      bd.approval_blockers.includes("invalid_trial_snapshot"),
      "missing trial blocker",
    );
    denied(
      await decide(reviewer, command(broken, bd)),
      409,
      "application_not_eligible",
    );
    ok(
      await decide(
        reviewer,
        command(
          broken,
          bd,
          "reject",
          "The original trial record is unavailable.",
        ),
      ),
      "reject broken trial",
    );
    const br = ok(
      await f.rpc(broken.owner.session, "owner_shop_applications"),
      "missing trial owner",
    )[0];
    ensure(
      br?.status === "rejected" &&
        br.trial_ends_at === null &&
        br.trial_remaining_days === null,
      "missing trial rejection remains visible without invented dates",
    );
    for (const change of ["owner", "geography", "categories"]) {
      const invalid = await reviewApplication(f);
      if (change === "owner")
        await f.db.query(
          "update public.shop_members set is_active=false where shop_id=$1",
          [invalid.id],
        );
      if (change === "geography")
        await f.db.query(
          "update public.geography_localities set active=false where id=$1",
          [fictional.city],
        );
      if (change === "categories")
        await f.db.query(
          "delete from public.shop_categories where shop_id=$1",
          [invalid.id],
        );
      const d = await detail(reviewer, invalid);
      ensure(d.approval_blockers.length > 0, "eligibility blocker " + change);
      denied(
        await decide(reviewer, command(invalid, d)),
        409,
        "application_not_eligible",
      );
      ok(
        await decide(
          reviewer,
          command(
            invalid,
            d,
            "reject",
            "Submitted application is not eligible.",
          ),
        ),
        "reject despite blocker",
      );
      if (change === "geography")
        await f.db.query(
          "update public.geography_localities set active=true where id=$1",
          [fictional.city],
        );
    }
    const expired = await reviewApplication(f);
    await f.db.query(
      "update public.shops set created_at=created_at-interval '40 days' where id=$1",
      [expired.id],
    );
    await f.db.query(
      "update public.subscriptions set trial_started_at=trial_started_at-interval '40 days',trial_ends_at=trial_ends_at-interval '40 days' where shop_id=$1",
      [expired.id],
    );
    const ed = await detail(reviewer, expired),
      eb = await aggregate(expired.id);
    ensure(
      ed.trial_remaining_days === 0 && !ed.approval_blockers.length,
      "expired intact trial eligible",
    );
    ok(await decide(reviewer, command(expired, ed)), "expired approval");
    same(
      (await aggregate(expired.id)).subscriptions,
      eb.subscriptions,
      "expired trial unchanged",
    );
    check(
      "eligibility blockers, rejection of missing trial, nullable owner dates, expired trial preserved",
    );
    // Owner scope remains active accepted owner only, without admin directory or business powers.
    ensure(
      !ok(
        await f.rpc(ordinary.session, "owner_shop_applications"),
        "other owner scope",
      ).some((r) => r.shop_id === shop.id),
      "cross-owner isolation",
    );
    for (const changes of [
      "is_active=false",
      "accepted_at=null",
      "role='manager'",
    ]) {
      await f.db.query(
        "update public.shop_members set " + changes + " where shop_id=$1",
        [shop.id],
      );
      ensure(
        !ok(
          await f.rpc(shop.owner.session, "owner_shop_applications"),
          "revoked owner scope",
        ).some((r) => r.shop_id === shop.id),
        "owner membership denial",
      );
      await f.db.query(
        "update public.shop_members set is_active=true,accepted_at=clock_timestamp(),role='owner' where shop_id=$1",
        [shop.id],
      );
    }
    await f.db.query(
      "update auth.users set email_confirmed_at=null where id=$1",
      [shop.owner.id],
    );
    denied(
      await f.rpc(shop.owner.session, "owner_shop_applications"),
      403,
      "not_authorized",
    );
    await f.db.query(
      "update auth.users set email_confirmed_at=clock_timestamp() where id=$1",
      [shop.owner.id],
    );
    for (const change of [
      "status='suspended'",
      "deleted_at=clock_timestamp()",
    ]) {
      await f.db.query("update public.shops set " + change + " where id=$1", [
        shop.id,
      ]);
      ensure(
        !ok(
          await f.rpc(shop.owner.session, "owner_shop_applications"),
          "unavailable owner outcome",
        ).some((r) => r.shop_id === shop.id),
        "suspended/deleted outcome hidden",
      );
      denied(await decide(reviewer, input), 404, "application_unavailable");
      await f.db.query(
        "update public.shops set status='active',deleted_at=null where id=$1",
        [shop.id],
      );
    }
    check(
      "owner result isolation, membership/email revocation and suspended/deleted hiding",
    );
    // Faults are privileged test fixtures only, never shipped delay/failure switches.
    for (const table of [
      "maw3ady_private.shop_application_decisions",
      "public.audit_log",
    ]) {
      const faultShop = await reviewApplication(f),
        d = await detail(reviewer, faultShop),
        cmd = command(faultShop, d),
        original = await aggregate(faultShop.id);
      const unrelated = await aggregate(shop.id);
      const accountsBefore = (
        await f.db.query(
          "select user_id,full_name,phone from public.user_profiles where user_id=any($1::uuid[]) order by user_id",
          [[reviewer.id, shop.owner.id]],
        )
      ).rows;
      await f.db.query(
        "create function maw3ady_private.review_fixture_fault() returns trigger language plpgsql as $$ begin raise exception using errcode='23514',message='fixture receipt/audit fault',detail='private fixture details'; end $$",
      );
      await f.db.query(
        "create trigger review_fixture_fault before insert on " +
          table +
          " for each row execute function maw3ady_private.review_fixture_fault()",
      );
      try {
        denied(await decide(reviewer, cmd), 503, "temporarily_unavailable");
        same(await aggregate(faultShop.id), original, "full fault rollback");
        same(
          await aggregate(shop.id),
          unrelated,
          "fault preserves unrelated application",
        );
        same(
          (
            await f.db.query(
              "select user_id,full_name,phone from public.user_profiles where user_id=any($1::uuid[]) order by user_id",
              [[reviewer.id, shop.owner.id]],
            )
          ).rows,
          accountsBefore,
          "fault preserves existing account profiles",
        );
      } finally {
        await f.db.query("drop trigger review_fixture_fault on " + table);
        await f.db.query(
          "drop function maw3ady_private.review_fixture_fault()",
        );
      }
      ok(await decide(reviewer, cmd), "same-key retry after fault");
    }
    check(
      "receipt and audit fault rollback; sanitized HTTP 503; retry consumes no partial receipt/allowance",
    );
    const contention = await reviewApplication(f),
      cd = await detail(reviewer, contention);
    const contended = await Promise.all([
      f.rpc(contention.owner.session, "submit_shop_application", {
        request_id: contention.request_id,
        application: contention.application,
      }),
      decide(reviewer, command(contention, cd)),
    ]);
    ensure(
      [200, 403].includes(contended[0].status) && contended[1].status === 200,
      "submission replay and decision share compatible lock order",
    );
    const ca = await aggregate(contention.id);
    ensure(
      ca["maw3ady_private.shop_submissions"].length === 1 &&
        ca["maw3ady_private.shop_application_decisions"].length === 1,
      "contention creates no extra aggregate or allowance",
    );
    for (const verb of ["update", "delete"]) {
      let code;
      try {
        await f.db.query(
          verb === "update"
            ? "update maw3ady_private.shop_application_decisions set rejection_reason=rejection_reason where shop_id=$1"
            : "delete from maw3ady_private.shop_application_decisions where shop_id=$1",
          [shop.id],
        );
      } catch (e) {
        code = e.code;
      }
      ensure(code === "42501", "immutable receipt " + verb);
    }
    const sqlShop = await reviewApplication(f),
      sd = await detail(reviewer, sqlShop),
      sqlCmd = command(sqlShop, sd);
    const sql = await options.connect();
    try {
      await sql.query("begin");
      await sql.query("set local role authenticated");
      await sql.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(
          JSON.parse(
            Buffer.from(
              reviewer.session.access_token.split(".")[1],
              "base64url",
            ),
          ),
        ),
      ]);
      const result = (
        await sql.query(
          "select public.decide_shop_application($1,$2,$3,$4,$5) d",
          [
            sqlCmd.request_id,
            sqlCmd.shop_id,
            sqlCmd.expected_review_token,
            sqlCmd.decision,
            sqlCmd.rejection_reason,
          ],
        )
      ).rows[0].d;
      ensure(result.status === "active", "genuine-claim SQL decision succeeds");
      await sql.query("commit");
    } finally {
      await sql.query("rollback");
      await sql.end();
    }
    check(
      "submission replay versus decision contention; immutable receipts; genuine-claim SQL decision",
    );
    const waitBlocked = async (pid) => {
      for (let i = 0; i < 80; i++) {
        const r = await f.db.query(
          "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
          [pid],
        );
        if (r.rows[0].n > 0) return;
        await new Promise((r) => setTimeout(r, 25));
      }
      throw Error("Review barrier did not observe blocked command");
    };
    for (const kind of [
      "inactive",
      "deleted",
      "role",
      "email",
      "session",
      "factor",
      "expiry",
    ]) {
      const actor = await reviewActor(f),
        target = await reviewApplication(f),
        d = await detail(actor, target),
        cmd = command(target, d);
      const sessionId = JSON.parse(
        Buffer.from(actor.session.access_token.split(".")[1], "base64url"),
      ).session_id;
      const lock = await options.connect();
      let pending;
      try {
        await lock.query("begin");
        const pid = (await lock.query("select pg_backend_pid() pid")).rows[0]
          .pid;
        await lock.query(
          kind === "factor"
            ? "select id from public.shop_members where shop_id=$1 for update"
            : "select id from public.shops where id=$1 for update",
          [target.id],
        );
        if (kind === "expiry")
          await f.db.query(
            "update auth.sessions set not_after=clock_timestamp()+interval '1 second' where id=$1",
            [sessionId],
          );
        pending = decide(actor, cmd);
        await waitBlocked(pid);
        if (kind === "inactive")
          await f.db.query(
            "update public.admin_users set is_active=false where user_id=$1",
            [actor.id],
          );
        if (kind === "deleted")
          await f.db.query("delete from public.admin_users where user_id=$1", [
            actor.id,
          ]);
        if (kind === "role")
          await f.db.query(
            "update public.admin_users set role='partner' where user_id=$1",
            [actor.id],
          );
        if (kind === "email")
          await f.db.query(
            "update auth.users set email_confirmed_at=null where id=$1",
            [actor.id],
          );
        if (kind === "session")
          await f.db.query("delete from auth.sessions where id=$1", [
            sessionId,
          ]);
        if (kind === "factor")
          ensure(
            (
              await f.request("/auth/v1/factors/" + actor.factor.id, {
                token: actor.session.access_token,
                method: "DELETE",
              })
            ).status === 200,
            "real provider factor removal during member lock",
          );
        if (kind === "expiry") await new Promise((r) => setTimeout(r, 1200));
        await lock.query("commit");
        denied(await pending, 403, "not_authorized");
        ensure(
          (await aggregate(target.id))[
            "maw3ady_private.shop_application_decisions"
          ].length === 0,
          "pre-point revocation no decision",
        );
        ensure(
          (await f.rpc(actor.session, "admin_shop_application_queue"))
            .status === 403,
          "next request revoked",
        );
        barriers.push({
          kind,
          position: "before_authorization",
          blockedObserved: true,
          decision: "denied",
        });
      } finally {
        await lock.query("rollback");
        await lock.end();
        if (pending) await pending;
      }
    }
    check(
      "observed lock waits: inactive/deleted/role/email/session/factor revocation and timed expiry deny at fresh point",
    );
    // Post-authorization coordination is installed in this owned database only.
    const lateActor = await reviewActor(f),
      lateShop = await reviewApplication(f),
      ld = await detail(lateActor, lateShop),
      lateCmd = command(lateShop, ld);
    const gate = await options.connect();
    let late;
    try {
      await gate.query("select pg_advisory_lock(941414)");
      const pid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
      await f.db.query(
        "create function maw3ady_private.review_fixture_barrier() returns trigger language plpgsql as $$ begin perform pg_advisory_xact_lock(941414); return new; end $$",
      );
      await f.db.query(
        "create trigger review_fixture_barrier before insert on public.audit_log for each row execute function maw3ady_private.review_fixture_barrier()",
      );
      late = decide(lateActor, lateCmd);
      await waitBlocked(pid);
      await f.db.query(
        "update public.admin_users set is_active=false where user_id=$1",
        [lateActor.id],
      );
      await gate.query("select pg_advisory_unlock(941414)");
      ok(await late, "already-authorized completion permitted");
      denied(await decide(lateActor, lateCmd), 403, "not_authorized");
      barriers.push({
        kind: "membership",
        position: "after_authorization",
        blockedObserved: true,
        decision: "committed_then_denied",
      });
    } finally {
      await gate.query("select pg_advisory_unlock_all()");
      await gate.end();
      if (late) await late;
      await f.db.query(
        "drop trigger if exists review_fixture_barrier on public.audit_log",
      );
      await f.db.query(
        "drop function if exists maw3ady_private.review_fixture_barrier()",
      );
    }
    check(
      "observed post-point audit barrier: later revocation may coexist with commit; replay denied",
    );
    // Approval never publishes. Older review-only targets have no public route;
    // the integrated booking target additionally proves the RPC and rendered UI.
    const publicPath = "/" + snapshot.city_slug + "/" + shop.application.slug;
    if (options.bookingPublication) {
      const denial = await f.rpc(null, "public_shop_booking_profile", {
        input: {
          city_slug: snapshot.city_slug,
          shop_slug: shop.application.slug,
        },
      });
      const browser = await chromium.launch({
        channel: "msedge",
        headless: true,
      });
      try {
        const page = await browser.newPage();
        for (const url of [publicPath, publicPath + "/book"]) {
          const response = await page.goto(options.appUrl + url);
          ensure(
            response?.url() === options.appUrl + url,
            "unpublished page must not redirect",
          );
          await expect(
            page.getByRole("heading", { name: "Page not found", exact: true }),
          ).toBeVisible();
          assertUnpublishedBookingSurface({
            status: response.status(),
            html: await page.content(),
            denial,
            privateValues: [
              shop.id,
              shop.application.name,
              shop.application.description,
              shop.application.phone,
              shop.application.email,
            ],
          });
        }
      } finally {
        await browser.close();
      }
    } else
      ensure(
        (await fetch(options.appUrl + publicPath, { redirect: "manual" }))
          .status === 404,
        "no publication/operations route",
      );
    ensure(
      (await f.request("/rest/v1/shops?status=eq.active", { method: "GET" }))
        .status === 401,
      "anonymous active shop read closed",
    );
    check(
      "active status creates no public, booking, service or financial access",
    );
    options.assertCleanDiagnostics(f.secrets);
    return {
      checks,
      barriers,
      events: f.events,
      fixtures:
        "fictional geography; privileged memberships/faults separately installed",
    };
  } catch (error) {
    const label = error.message?.startsWith("Admin acceptance:")
      ? error.message
      : "Review acceptance unexpected failure";
    throw new Error(
      label +
        "; completed " +
        checks.length +
        " groups; SQLSTATE " +
        (/^[A-Z0-9]{5}$/.test(error.code ?? "") ? error.code : "none") +
        "; recent requests " +
        JSON.stringify(f.events.slice(-6)),
    );
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets.filter(Boolean));
    f.secrets.length = 0;
  }
}
