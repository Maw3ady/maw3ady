import { assertHostedOptions } from "../../scripts/hosted-booking-target.mjs";
import { randomBytes, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

export const fictional = {
  city: "11111111-1111-4111-8111-111111111111",
  otherCity: "22222222-2222-4222-8222-222222222222",
  neighborhood: "33333333-3333-4333-8333-333333333333",
  inactive: "44444444-4444-4444-8444-444444444444",
};
const applicationTables = [
  "geography_catalog_versions",
  "geography_localities",
  "geography_neighborhoods",
  "platform_settings",
  "shops",
  "shop_members",
  "shop_categories",
  "subscriptions",
  "shop_deposit_settings",
  "subscription_history",
  "audit_log",
].sort();
const okay = (condition, label) => {
  if (!condition) throw new Error(`Onboarding acceptance: ${label}`);
};
const same = (a, b, label) => okay(isDeepStrictEqual(a, b), label);

export async function runOnboardingCatalogTests(connect) {
  const db = await connect();
  try {
    const tables = (
      await db.query(
        "select c.relname,c.relrowsecurity,c.relforcerowsecurity,pg_get_userbyid(c.relowner) as owner from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' order by c.relname",
      )
    ).rows;
    same(
      tables.map((t) => t.relname),
      [...applicationTables, "admin_users", "user_profiles"].sort(),
      "exact application table inventory",
    );
    okay(
      tables.every(
        (t) => t.relrowsecurity && t.owner !== "maw3ady_shop_command",
      ),
      "RLS and non-owner command role",
    );
    okay(
      tables
        .filter((t) => applicationTables.includes(t.relname))
        .every((t) => t.relforcerowsecurity),
      "new tables force RLS",
    );
    const roles = (
      await db.query(
        "select rolname,rolcanlogin,rolsuper,rolbypassrls,rolinherit,rolcreaterole,rolcreatedb,rolreplication from pg_roles where rolname='maw3ady_shop_command'",
      )
    ).rows;
    same(
      roles,
      [
        {
          rolname: "maw3ady_shop_command",
          rolcanlogin: false,
          rolsuper: false,
          rolbypassrls: false,
          rolinherit: false,
          rolcreaterole: false,
          rolcreatedb: false,
          rolreplication: false,
        },
      ],
      "restricted function owner attributes",
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      for (const table of applicationTables) {
        const rights = (
          await db.query(
            "select has_table_privilege($1,$2,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') as broad, has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') as columns",
            [role, `public.${table}`],
          )
        ).rows[0];
        same(
          rights,
          { broad: false, columns: false },
          "no inherited or explicit client table/column grants",
        );
      }
      okay(
        !(
          await db.query(
            "select pg_has_role($1,'maw3ady_shop_command','USAGE') or pg_has_role($1,'maw3ady_shop_command','SET') as inherits",
            [role],
          )
        ).rows[0].inherits,
        "ordinary role cannot inherit or SET command role",
      );
    }
    const functions = (
      await db.query(
        "select p.proname,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) as owner,has_function_privilege('anon',p.oid,'EXECUTE') as anon,has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,has_function_privilege('service_role',p.oid,'EXECUTE') as service from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('onboarding_catalog','pending_shop_applications','submit_shop_application') order by p.proname",
      )
    ).rows;
    okay(
      functions.length === 3 &&
        functions.every(
          (f) =>
            f.prosecdef &&
            f.owner === "maw3ady_shop_command" &&
            f.proconfig.includes('search_path=""') &&
            !f.anon &&
            f.authenticated &&
            !f.service,
        ),
      "exact restricted RPC owners, paths and execution grants",
    );
    const privateAccess = (
      await db.query(
        "select p.proname,has_function_privilege('authenticated',p.oid,'EXECUTE') as allowed from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' order by p.proname",
      )
    ).rows;
    okay(
      privateAccess.every((f) => !f.allowed),
      "clients cannot execute private helpers",
    );
    const identityAccess = (
      await db.query(`select
      has_schema_privilege('maw3ady_shop_command','auth','USAGE') as schema_usage,
      has_table_privilege('maw3ady_shop_command','auth.users','SELECT') as broad_select,
      has_column_privilege('maw3ady_shop_command','auth.users','id','SELECT') as id,
      has_column_privilege('maw3ady_shop_command','auth.users','email_confirmed_at','SELECT') as confirmed,
      has_column_privilege('maw3ady_shop_command','auth.users','encrypted_password','SELECT') as password,
      has_function_privilege('maw3ady_shop_command','auth.uid()','EXECUTE') as uid,
      (select prosecdef from pg_proc where oid='maw3ady_private.verified_shop_actor()'::regprocedure) as definer,
      (select prosqlbody is not null from pg_proc where oid='maw3ady_private.verified_shop_actor()'::regprocedure) as bound_body`)
    ).rows[0];
    same(
      identityAccess,
      {
        schema_usage: false,
        broad_select: false,
        id: true,
        confirmed: true,
        password: false,
        uid: true,
        definer: false,
        bound_body: true,
      },
      "bound invoker identity helper has only required Auth column access",
    );
    await db.query("begin");
    let identityFailure;
    try {
      await db.query("set local role authenticated");
      same(
        (await db.query("select current_user")).rows[0].current_user,
        "authenticated",
        "no-claim probe uses ordinary role",
      );
      await db.query("select public.onboarding_catalog()");
    } catch (error) {
      identityFailure = error;
    } finally {
      await db.query("rollback");
    }
    same(
      identityFailure?.code,
      "PT403",
      "bound helper executes and rejects absent identity with domain denial",
    );
    same(
      identityFailure?.message,
      "not_authorized",
      "no unrelated error passes helper probe",
    );
    const zero = (
      await db.query(
        "select (select count(*)::int from public.geography_localities) as localities,(select count(*)::int from public.geography_neighborhoods) as neighborhoods,(select count(*)::int from public.geography_catalog_versions) as versions,(select count(*)::int from public.shops) as shops",
      )
    ).rows[0];
    same(
      zero,
      { localities: 0, neighborhoods: 0, versions: 0, shops: 0 },
      "seed-free reconstruction contains no geography or shops",
    );
    const settings = (
      await db.query(
        "select id,trial_days,monthly_price_usd::text,annual_price_usd::text,default_deposit_deadline_hours from public.platform_settings",
      )
    ).rows;
    same(
      settings,
      [
        {
          id: 1,
          trial_days: 30,
          monthly_price_usd: "35.00",
          annual_price_usd: "357.00",
          default_deposit_deadline_hours: 48,
        },
      ],
      "canonical migrated configuration",
    );
    const catalog = {};
    const enums = (
      await db.query(
        "select t.typname as name,array_agg(e.enumlabel::text order by e.enumsortorder) as labels from pg_type t join pg_namespace n on n.oid=t.typnamespace join pg_enum e on e.enumtypid=t.oid where n.nspname='public' group by t.typname order by t.typname",
      )
    ).rows;
    same(
      Object.fromEntries(enums.map((e) => [e.name, e.labels])),
      {
        admin_role: ["owner", "partner", "employee"],
        user_language: ["en", "ar", "fr"],
        lebanese_governorate: [
          "akkar",
          "baalbek_hermel",
          "beirut",
          "bekaa",
          "keserwen_jbeil",
          "mount_lebanon",
          "north",
          "south",
          "nabatieh",
        ],
        shop_category: ["barber", "hair_salon", "nails", "makeup", "spa"],
        shop_status: ["pending", "active", "suspended", "rejected"],
        verification_status: [
          "unverified",
          "pending_verification",
          "verified",
          "verification_expired",
        ],
        shop_member_role: ["owner", "manager", "staff"],
        subscription_status: [
          "trialing",
          "active",
          "past_due",
          "cancelled",
          "suspended",
          "expired",
        ],
        billing_period: ["monthly", "annual"],
      },
      "exact canonical enum inventory",
    );
    catalog.enums = enums;
    for (const [name, sql] of Object.entries({
      columns:
        "select table_schema,table_name,column_name,data_type,is_nullable,column_default from information_schema.columns where table_schema in ('public','maw3ady_private') order by 1,2,ordinal_position",
      constraints:
        "select conrelid::regclass::text as relation,conname,pg_get_constraintdef(oid) as definition from pg_constraint where connamespace in ('public'::regnamespace,'maw3ady_private'::regnamespace) order by 1,2",
      policies:
        "select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies where schemaname in ('public','maw3ady_private') or policyname='maw3ady_shop_identity_read' order by 1,2,3",
      memberships:
        "select pg_get_userbyid(roleid) as role,pg_get_userbyid(member) as member,admin_option,inherit_option,set_option from pg_auth_members where roleid='maw3ady_shop_command'::regrole order by 2",
    }))
      catalog[name] = (await db.query(sql)).rows;
    okay(
      catalog.memberships.every(
        (m) =>
          ["postgres", "supabase_admin"].includes(m.member) &&
          !m.inherit_option &&
          !m.set_option,
      ),
      "no residual owner impersonation grant",
    );
    return {
      checks: [
        "exact catalog and RLS",
        "effective privileges and role membership",
        "function ownership and EXECUTE",
        "empty geography and canonical configuration",
      ],
      catalog,
      functions,
      roles,
      identityAccess,
    };
  } finally {
    await db.end();
  }
}

// The harness calls this only after proving empty production migrations. These
// labels are fictional test data, not a mapping or a geographic completeness claim.
export function assertReusableFictionalCatalog(snapshot) {
  const versions = snapshot.geography_catalog_versions.filter(
    (row) => row.id === "fictional-test-v1",
  );
  same(versions.length, 1, "exact existing fictional catalog");
  same(
    versions[0].source_description,
    "Fictional acceptance fixtures; not real geography",
    "existing fictional provenance",
  );
  same(typeof versions[0].active, "boolean", "existing fictional flag");
  const sorted = (rows) => [...rows].sort((a, b) => a.id.localeCompare(b.id));
  same(
    sorted(
      snapshot.geography_localities.filter(
        (row) =>
          row.catalog_version === "fictional-test-v1" ||
          [fictional.city, fictional.otherCity].includes(row.id),
      ),
    ),
    sorted([
      {
        id: fictional.city,
        catalog_version: "fictional-test-v1",
        display_name: "Fictional Cedar Locality",
        governorate: "beirut",
        city_slug: "fictional-cedar",
        active: true,
      },
      {
        id: fictional.otherCity,
        catalog_version: "fictional-test-v1",
        display_name: "Fictional Amber Locality",
        governorate: "beirut",
        city_slug: "fictional-amber",
        active: true,
      },
    ]),
    "exact existing fictional localities",
  );
  same(
    sorted(
      snapshot.geography_neighborhoods.filter(
        (row) =>
          row.catalog_version === "fictional-test-v1" ||
          [fictional.neighborhood, fictional.inactive].includes(row.id),
      ),
    ),
    sorted([
      {
        id: fictional.neighborhood,
        locality_id: fictional.city,
        catalog_version: "fictional-test-v1",
        display_name: "Fictional Test Quarter",
        active: true,
      },
      {
        id: fictional.inactive,
        locality_id: fictional.city,
        catalog_version: "fictional-test-v1",
        display_name: "Fictional Inactive Quarter",
        active: false,
      },
    ]),
    "exact existing fictional neighborhoods",
  );
}

export async function installFictionalCatalog(connect, { reuse = false } = {}) {
  const db = await connect();
  try {
    await db.query("begin");
    if (reuse) {
      const snapshot = {};
      for (const table of [
        "geography_catalog_versions",
        "geography_localities",
        "geography_neighborhoods",
      ])
        snapshot[table] = (
          await db.query(
            `select * from public.${table} where ${table === "geography_catalog_versions" ? "id" : "catalog_version"}='fictional-test-v1' for update`,
          )
        ).rows;
      if (snapshot.geography_catalog_versions.length) {
        assertReusableFictionalCatalog(snapshot);
        await db.query(
          "update public.geography_catalog_versions set active=true where id='fictional-test-v1'",
        );
        await db.query("commit");
        return;
      }
    }
    await db.query(
      "insert into public.geography_catalog_versions(id,source_description,active) values('fictional-test-v1','Fictional acceptance fixtures; not real geography',true)",
    );
    await db.query(
      "insert into public.geography_localities(id,catalog_version,display_name,governorate,city_slug,active) values($1,'fictional-test-v1','Fictional Cedar Locality','beirut','fictional-cedar',true),($2,'fictional-test-v1','Fictional Amber Locality','beirut','fictional-amber',true)",
      [fictional.city, fictional.otherCity],
    );
    await db.query(
      "insert into public.geography_neighborhoods(id,locality_id,catalog_version,display_name,active) values($1,$2,'fictional-test-v1','Fictional Test Quarter',true),($3,$2,'fictional-test-v1','Fictional Inactive Quarter',false)",
      [fictional.neighborhood, fictional.city, fictional.inactive],
    );
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    await db.end();
  }
}

export function sampleApplication(
  slug = `fictional-${randomBytes(5).toString("hex")}`,
) {
  return {
    name: "Fictional Acceptance Studio",
    slug,
    description: "Fictional local test application",
    categories: ["spa", "hair_salon"],
    city_id: fictional.city,
    neighborhood_id: null,
    address_line: null,
    phone: null,
    email: null,
  };
}

function localOrigin(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Onboarding acceptance: invalid local destination");
  }
  okay(
    url.protocol === "http:" &&
      url.hostname === "127.0.0.1" &&
      Number(url.port) >= 55420 &&
      Number(url.port) <= 55589 &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password,
    "owned loopback destination required",
  );
  return url.origin;
}

export async function runOnboardingApiTests({
  hostedTarget,
  provisionFixtureAccount,
  apiUrl,
  mailUrl,
  appUrl,
  anonKey,
  connect,
}) {
  if (hostedTarget)
    assertHostedOptions({ hostedTarget, apiUrl, appUrl, anonKey, connect });
  const api = hostedTarget ? apiUrl : localOrigin(apiUrl);
  const mail = hostedTarget ? null : localOrigin(mailUrl);
  const app = hostedTarget ? appUrl : localOrigin(appUrl);
  const pending = hostedTarget
    ? [
        "public signup and email-confirmation delivery; fixtures are admin-provisioned",
      ]
    : [];
  const checks = [];
  const secrets = [anonKey];
  const db = await connect();
  async function request(
    origin,
    pathname,
    { method = "GET", body, token, key = true } = {},
  ) {
    okay(
      [api, mail].includes(origin) &&
        pathname.startsWith("/") &&
        !pathname.startsWith("//"),
      "request destination guard",
    );
    let response;
    try {
      response = await fetch(`${origin}${pathname}`, {
        method,
        headers: {
          ...(key && origin === api ? { apikey: anonKey } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new Error("Onboarding acceptance: HTTP transport failed");
    }
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Onboarding acceptance: expected JSON response");
    }
    return {
      status: response.status,
      data,
      retryAfter: response.headers.get("retry-after"),
    };
  }
  async function expected(response, status, code) {
    const safeCode = /^[A-Z0-9]{5,10}$/.test(response.data?.code ?? "")
      ? response.data.code
      : "unclassified";
    same(
      response.status,
      status,
      `expected HTTP ${status}; received ${response.status} (${safeCode})`,
    );
    if (code) same(response.data.message, code, `expected ${code}`);
    return response.data;
  }
  async function token(user) {
    if (!user.access || Date.now() >= user.expires) {
      const response = await request(
        api,
        "/auth/v1/token?grant_type=password",
        {
          method: "POST",
          body: { email: user.email, password: user.password },
        },
      );
      same(response.status, 200, "genuine password login");
      okay(
        response.data.user.id === user.id &&
          response.data.user.email_confirmed_at &&
          response.data.access_token &&
          response.data.refresh_token,
        "confirmed matching Auth session",
      );
      user.access = response.data.access_token;
      user.expires = Date.now() + (response.data.expires_in - 30) * 1000;
      secrets.push(user.access, response.data.refresh_token);
    }
    return user.access;
  }
  async function account(confirmed = true) {
    const user = {
      email: `fictional-owner-${randomBytes(8).toString("hex")}@example.test`,
      password: `Fictional!9${randomBytes(16).toString("hex")}`,
    };
    secrets.push(user.password);
    if (hostedTarget) {
      user.id = await provisionFixtureAccount(user, {
        confirmed,
        userMetadata: {
          full_name: { role: "admin" },
          role: "service_role",
          permissions: { all: true },
          email_verified: true,
        },
      });
    } else {
      const signup = await request(api, "/auth/v1/signup", {
        method: "POST",
        body: {
          email: user.email,
          password: user.password,
          data: {
            full_name: { role: "admin" },
            role: "service_role",
            permissions: { all: true },
            email_verified: true,
          },
        },
      });
      same(signup.status, 200, "public signup succeeds");
      okay(
        signup.data.id &&
          !signup.data.access_token &&
          !signup.data.email_confirmed_at,
        "signup requires email confirmation",
      );
      user.id = signup.data.id;
    }
    const before = await db.query(
      "select p.full_name,(select count(*)::int from public.admin_users a where a.user_id=$1) as admins from public.user_profiles p where p.user_id=$1",
      [user.id],
    );
    okay(
      before.rows.length === 1 &&
        before.rows[0].admins === 0 &&
        typeof before.rows[0].full_name === "string",
      "profile initialization and hostile metadata isolation",
    );
    if (confirmed && hostedTarget) await token(user);
    if (confirmed && !hostedTarget) {
      let message;
      for (let i = 0; i < 40 && !message; i++) {
        const list = await request(mail, "/api/v1/messages");
        same(list.status, 200, "local mail capture list");
        const item = list.data.messages?.find((m) =>
          m.To?.some((to) => to.Address === user.email),
        );
        if (item)
          message = (
            await request(
              mail,
              `/api/v1/message/${encodeURIComponent(item.ID)}`,
            )
          ).data;
        else await new Promise((resolve) => setTimeout(resolve, 250));
      }
      okay(
        message?.To?.length === 1 && message.To[0].Address === user.email,
        "matching captured confirmation recipient",
      );
      const html = message.HTML || "";
      const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map(
        (m) => m[1],
      );
      same(
        links,
        [`${app}/verify`],
        "confirmation destination restricted before use",
      );
      const code = /<strong>(\d{6})<\/strong>/.exec(html)?.[1];
      okay(code, "local confirmation code captured");
      secrets.push(code);
      const confirmation = await request(api, "/auth/v1/verify", {
        method: "POST",
        body: { type: "signup", email: user.email, token: code },
      });
      same(confirmation.status, 200, "real email confirmation");
      secrets.push(
        confirmation.data.access_token,
        confirmation.data.refresh_token,
      );
      await token(user);
    }
    return user;
  }
  const rpc = async (user, name, body = {}) =>
    request(api, `/rest/v1/rpc/${name}`, {
      method: "POST",
      body,
      token: user ? await token(user) : undefined,
    });
  const submit = (user, key, application) =>
    rpc(user, "submit_shop_application", { request_id: key, application });
  async function snapshot() {
    const result = {};
    for (const table of [
      ...applicationTables,
      "user_profiles",
      "admin_users",
    ].filter(
      (name) => !name.startsWith("geography_") && name !== "platform_settings",
    ))
      result[table] = (
        await db.query(
          `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb) as rows from public.${table} t`,
        )
      ).rows[0].rows;
    result.ledger = (
      await db.query(
        "select coalesce(jsonb_agg(to_jsonb(t) order by actor_id,request_id),'[]'::jsonb) as rows from maw3ady_private.shop_submissions t",
      )
    ).rows[0].rows;
    result.actorGuards = (
      await db.query(
        "select coalesce(jsonb_agg(actor_id order by actor_id),'[]'::jsonb) as rows from maw3ady_private.shop_submission_actors",
      )
    ).rows[0].rows;
    return result;
  }
  async function unchanged(action) {
    const before = await snapshot();
    await action();
    same(
      await snapshot(),
      before,
      "rejected request leaves persisted state unchanged",
    );
  }
  async function check(name, action) {
    await action();
    checks.push(name);
    console.log(`Onboarding API/SQL group ${checks.length} passed: ${name}`);
  }
  let owners;
  try {
    owners = [];
    for (const confirmed of [true, true, true, true, true, false])
      owners.push(await account(confirmed));
    const [alice, bob, limited, collisionA, collisionB, unconfirmed] = owners;
    await check(
      "genuine confirmed owners; empty catalog fails closed",
      async () => {
        same(
          await expected(await rpc(alice, "onboarding_catalog"), 200),
          [],
          "normal onboarding has no locations",
        );
        await unchanged(async () =>
          expected(
            await submit(alice, randomUUID(), sampleApplication()),
            503,
            "temporarily_unavailable",
          ),
        );
      },
    );
    await installFictionalCatalog(connect, { reuse: Boolean(hostedTarget) });
    await check(
      "fictional catalog projection and anonymous/unconfirmed denials",
      async () => {
        const catalog = await expected(
          await rpc(alice, "onboarding_catalog"),
          200,
        );
        okay(
          catalog.length === 2 &&
            catalog.every((c) => c.name.startsWith("Fictional")),
          "fictional catalog only",
        );
        await unchanged(async () => {
          const anonymous = await rpc(null, "submit_shop_application", {
            request_id: randomUUID(),
            application: sampleApplication(),
          });
          same(anonymous.status, 401, "anonymous function execution denied");
          same(anonymous.data.code, "42501", "anonymous privilege SQLSTATE");
          const login = await request(
            api,
            "/auth/v1/token?grant_type=password",
            {
              method: "POST",
              body: {
                email: unconfirmed.email,
                password: unconfirmed.password,
              },
            },
          );
          same(login.status, 400, "unconfirmed login denied");
          same(
            login.data.error_code,
            "email_not_confirmed",
            "unconfirmed provider error",
          );
        });
        // No manufactured JWT: SQL role fixtures separately prove the unconfirmed DB boundary.
        await db.query("begin");
        try {
          await db.query("set local role authenticated");
          await db.query("select set_config('request.jwt.claims',$1,true)", [
            JSON.stringify({ role: "authenticated", sub: unconfirmed.id }),
          ]);
          same(
            (await db.query("select current_user as role,auth.uid() as id"))
              .rows,
            [{ role: "authenticated", id: unconfirmed.id }],
            "effective unconfirmed SQL actor",
          );
          let failure;
          try {
            await db.query("select public.submit_shop_application($1,$2)", [
              randomUUID(),
              sampleApplication(),
            ]);
          } catch (e) {
            failure = e;
          }
          same(failure?.code, "PT403", "unconfirmed command SQLSTATE");
          same(failure?.message, "not_authorized", "unconfirmed command error");
        } finally {
          await db.query("rollback");
        }
      },
    );
    let original;
    const key = randomUUID();
    const payload = sampleApplication();
    await check(
      "concurrent same-key retries create exactly one complete aggregate",
      async () => {
        const responses = await Promise.all(
          Array.from({ length: 4 }, () => submit(alice, key, payload)),
        );
        const results = await Promise.all(
          responses.map((r) => expected(r, 200)),
        );
        okay(
          new Set(results.map((r) => r.shop_id)).size === 1 &&
            results.filter((r) => !r.replayed).length === 1,
          "one original and three matching replays",
        );
        original = results.find((r) => !r.replayed);
        const aggregate = (
          await db.query(
            "select s.status,s.submitted_by,m.user_id,m.role,m.is_active,m.accepted_at=s.created_at as accepted,sub.status as subscription,sub.price_usd::text,sub.trial_started_at=s.created_at as start,sub.trial_ends_at=s.created_at+interval '720 hours' as duration,d.default_payment_deadline_hours as deadline_hours,(select count(*)::int from public.subscription_history h where h.shop_id=s.id) as history,(select count(*)::int from public.audit_log a where a.entity_id=s.id) as audit,(select count(*)::int from public.shop_categories c where c.shop_id=s.id) as categories from public.shops s join public.shop_members m on m.shop_id=s.id join public.subscriptions sub on sub.shop_id=s.id join public.shop_deposit_settings d on d.shop_id=s.id where s.id=$1",
            [original.shop_id],
          )
        ).rows;
        same(
          aggregate,
          [
            {
              status: "pending",
              submitted_by: alice.id,
              user_id: alice.id,
              role: "owner",
              is_active: true,
              accepted: true,
              subscription: "trialing",
              price_usd: "35.00",
              start: true,
              duration: true,
              deadline_hours: 48,
              history: 1,
              audit: 1,
              categories: 2,
            },
          ],
          "canonical complete aggregate",
        );
        await unchanged(() =>
          submit(alice, key, { ...payload, name: "Changed payload" }).then(
            (r) => expected(r, 409, "submission_key_reused"),
          ),
        );
      },
    );
    await check(
      "independent owners; nonmember/cross-shop and protected mixed-field denials",
      async () => {
        same(
          await expected(await rpc(bob, "pending_shop_applications"), 200),
          [],
          "nonmember pending projection filters all rows",
        );
        const ownB = await expected(
          await submit(bob, key, sampleApplication()),
          200,
        );
        const a = await expected(
          await rpc(alice, "pending_shop_applications"),
          200,
        );
        const b = await expected(
          await rpc(bob, "pending_shop_applications"),
          200,
        );
        same(
          a.map((x) => x.shop_id),
          [original.shop_id],
          "Alice sees only Alice",
        );
        same(
          b.map((x) => x.shop_id),
          [ownB.shop_id],
          "Bob sees only Bob",
        );
        await unchanged(async () => {
          for (const [method, body] of [
            ["GET", undefined],
            ["POST", { name: "Tamper", status: "active" }],
            [
              "PATCH",
              { name: "Tamper", approved_at: new Date().toISOString() },
            ],
            ["DELETE", undefined],
          ]) {
            const result = await request(
              api,
              `/rest/v1/shops?id=eq.${original.shop_id}`,
              { method, body, token: await token(bob) },
            );
            same(result.status, 403, "direct shop access denied");
            same(result.data.code, "42501", "direct table denial SQLSTATE");
          }
          for (const extra of [
            { status: "active" },
            { owner_id: bob.id },
            { trial_days: 300 },
            { name: "Allowed name", approved_by: bob.id },
          ])
            await expected(
              await submit(alice, randomUUID(), { ...payload, ...extra }),
              400,
              "invalid_application",
            );
          for (const table of [
            "shop_members",
            "subscriptions",
            "subscription_history",
            "audit_log",
            "platform_settings",
            "admin_users",
          ]) {
            const result = await request(api, `/rest/v1/${table}`, {
              token: await token(alice),
            });
            same(result.status, 403, "private aggregate read denied");
            same(
              result.data.code,
              "42501",
              "private aggregate denial SQLSTATE",
            );
          }
        });
      },
    );
    await check(
      "distinct-key concurrent direct RPCs share three committed creations; replay exempt",
      async () => {
        const intents = Array.from({ length: 7 }, () => ({
          key: randomUUID(),
          application: sampleApplication(),
        }));
        const results = await Promise.all(
          intents.map((i) => submit(limited, i.key, i.application)),
        );
        same(
          results.filter((r) => r.status === 200).length,
          3,
          "exactly three concurrent successes",
        );
        for (const result of results.filter((r) => r.status !== 200)) {
          await expected(result, 429, "submission_limit_reached");
          same(result.data.code, "PT429", "limit SQLSTATE");
          okay(
            /^[1-9][0-9]*$/.test(result.retryAfter || "") &&
              Number(result.retryAfter) <= 86400,
            "bounded Retry-After header",
          );
        }
        const successful = results.findIndex((r) => r.status === 200);
        const before = await snapshot();
        const replay = await expected(
          await submit(
            limited,
            intents[successful].key,
            intents[successful].application,
          ),
          200,
        );
        okay(replay.replayed, "replay succeeds with full allowance");
        same(await snapshot(), before, "replay has no new rows or allowance");
        same(
          (
            await db.query(
              "select count(*)::int as count from maw3ady_private.shop_submissions where actor_id=$1",
              [limited.id],
            )
          ).rows[0].count,
          3,
          "only committed ledger records count",
        );
        // Exact equality, one microsecond on either side, and the command use the same private helper.
        await db.query("begin");
        try {
          const t = (await db.query("select clock_timestamp()::text as t"))
            .rows[0].t;
          await db.query(
            "update maw3ady_private.shop_submissions set created_at=$2::timestamptz-interval '24 hours' where actor_id=$1",
            [limited.id, t],
          );
          same(
            (
              await db.query(
                "select creations::int from maw3ady_private.shop_creation_window($1,$2)",
                [limited.id, t],
              )
            ).rows[0].creations,
            0,
            "exact cutoff excluded",
          );
          same(
            (
              await db.query(
                "select creations::int from maw3ady_private.shop_creation_window($1,$2::timestamptz-interval '1 microsecond')",
                [limited.id, t],
              )
            ).rows[0].creations,
            3,
            "inside cutoff included",
          );
          same(
            (
              await db.query(
                "select creations::int from maw3ady_private.shop_creation_window($1,$2::timestamptz+interval '1 microsecond')",
                [limited.id, t],
              )
            ).rows[0].creations,
            0,
            "outside cutoff excluded",
          );
        } finally {
          await db.query("rollback");
        }
      },
    );
    await check(
      "database city-scoped slug collision and optional subdivision parent checks",
      async () => {
        const shared = sampleApplication();
        const results = await Promise.all([
          submit(collisionA, randomUUID(), shared),
          submit(collisionB, randomUUID(), shared),
        ]);
        same(
          results.filter((r) => r.status === 200).length,
          1,
          "one winner for unique city/slug",
        );
        await expected(
          results.find((r) => r.status !== 200),
          409,
          "shop_url_unavailable",
        );
        const noQuarter = await expected(
          await submit(collisionA, randomUUID(), {
            ...shared,
            city_id: fictional.otherCity,
          }),
          200,
        );
        okay(
          noQuarter.shop_id,
          "same slug in another locality and nullable subdivision allowed",
        );
        await unchanged(async () => {
          for (const change of [
            {
              city_id: fictional.otherCity,
              neighborhood_id: fictional.neighborhood,
            },
            { neighborhood_id: fictional.inactive },
            { neighborhood_id: randomUUID() },
          ])
            await expected(
              await submit(collisionB, randomUUID(), {
                ...sampleApplication(),
                ...change,
              }),
              400,
              "invalid_application",
            );
        });
        await expected(
          await submit(collisionB, randomUUID(), {
            ...sampleApplication(),
            neighborhood_id: fictional.neighborhood,
          }),
          200,
        );
      },
    );
    await check(
      "replays recheck live verification, lifecycle and current accepted ownership",
      async () => {
        async function denied(change, restore, unverified = false) {
          await change();
          try {
            await unchanged(async () => {
              const projection = await rpc(alice, "pending_shop_applications");
              if (unverified) await expected(projection, 403, "not_authorized");
              else
                same(
                  await expected(projection, 200),
                  [],
                  "revoked lifecycle/ownership filters pending projection",
                );
              await expected(
                await submit(alice, key, payload),
                403,
                "not_authorized",
              );
              await expected(
                await submit(alice, key, { ...payload, name: "Changed" }),
                403,
                "not_authorized",
              );
            });
          } finally {
            await restore();
          }
        }
        const confirmation = (
          await db.query(
            "select email_confirmed_at::text from auth.users where id=$1",
            [alice.id],
          )
        ).rows[0].email_confirmed_at;
        await token(alice);
        await denied(
          () =>
            db.query(
              "update auth.users set email_confirmed_at=null where id=$1",
              [alice.id],
            ),
          () =>
            db.query(
              "update auth.users set email_confirmed_at=$2 where id=$1",
              [alice.id, confirmation],
            ),
          true,
        );
        // Coordinate genuine replay with a separately held membership lock.
        // The fixture may revoke membership, or commit email revocation while
        // the replay is waiting. Both must deny after acquiring the locks.
        const observer = await connect();
        try {
          for (const revoke of ["membership", "verification"]) {
            await token(alice);
            let waiting;
            const before = await snapshot();
            try {
              await db.query("begin");
              await db.query(
                "select id from public.shop_members where shop_id=$1 for update",
                [original.shop_id],
              );
              waiting = submit(alice, key, payload);
              let blocked = false;
              for (let i = 0; i < 40 && !blocked; i++) {
                blocked = (
                  await observer.query(
                    "select exists(select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%submit_shop_application%') as waiting",
                  )
                ).rows[0].waiting;
                if (!blocked)
                  await new Promise((resolve) => setTimeout(resolve, 50));
              }
              okay(blocked, "replay waits on owned membership lock");
              if (revoke === "membership")
                await db.query(
                  "update public.shop_members set is_active=false where shop_id=$1",
                  [original.shop_id],
                );
              else
                await observer.query(
                  "update auth.users set email_confirmed_at=null where id=$1",
                  [alice.id],
                );
              await db.query("commit");
              await expected(await waiting, 403, "not_authorized");
            } finally {
              await db.query("rollback");
              if (waiting) await waiting;
              await observer.query(
                "update auth.users set email_confirmed_at=$2 where id=$1",
                [alice.id, confirmation],
              );
              await observer.query(
                "update public.shop_members set is_active=true where shop_id=$1",
                [original.shop_id],
              );
            }
            same(
              await snapshot(),
              before,
              "blocked replay leaves aggregate/ledger unchanged after fixture restoration",
            );
          }
        } finally {
          await observer.end();
        }
        for (const status of ["rejected", "active", "suspended"])
          await denied(
            () =>
              db.query("update public.shops set status=$2 where id=$1", [
                original.shop_id,
                status,
              ]),
            () =>
              db.query("update public.shops set status='pending' where id=$1", [
                original.shop_id,
              ]),
          );
        await denied(
          () =>
            db.query(
              "update public.shops set deleted_at=clock_timestamp() where id=$1",
              [original.shop_id],
            ),
          () =>
            db.query("update public.shops set deleted_at=null where id=$1", [
              original.shop_id,
            ]),
        );
        for (const column of ["is_active", "accepted_at", "role"]) {
          const values =
            column === "is_active"
              ? ["false", "true"]
              : column === "accepted_at"
                ? ["null", "invited_at"]
                : ["'staff'", "'owner'"];
          await denied(
            () =>
              db.query(
                `update public.shop_members set ${column}=${values[0]} where shop_id=$1`,
                [original.shop_id],
              ),
            () =>
              db.query(
                `update public.shop_members set ${column}=${values[1]} where shop_id=$1`,
                [original.shop_id],
              ),
          );
        }
        const member = (
          await db.query(
            "delete from public.shop_members m where shop_id=$1 returning to_jsonb(m) as value",
            [original.shop_id],
          )
        ).rows[0].value;
        try {
          await unchanged(() =>
            submit(alice, key, payload).then((r) =>
              expected(r, 403, "not_authorized"),
            ),
          );
        } finally {
          await db.query(
            "insert into public.shop_members select * from jsonb_populate_record(null::public.shop_members,$1)",
            [JSON.stringify(member)],
          );
        }
        await db.query(
          "update public.geography_catalog_versions set active=false; update public.platform_settings set monthly_price_usd=99",
        );
        try {
          const before = await snapshot();
          const replay = await expected(await submit(alice, key, payload), 200);
          same(
            replay,
            { ...original, replayed: true },
            "catalog/config changes preserve authorized original response",
          );
          same(
            await snapshot(),
            before,
            "no recreation under changed configuration",
          );
          await db.query(
            "update public.geography_catalog_versions set active=true",
          );
          await unchanged(async () =>
            expected(
              await submit(alice, randomUUID(), sampleApplication()),
              503,
              "temporarily_unavailable",
            ),
          );
        } finally {
          await db.query(
            "update public.geography_catalog_versions set active=true; update public.platform_settings set monthly_price_usd=35",
          );
        }
        await db.query(
          "update public.subscriptions set trial_started_at=trial_started_at-interval '31 days',trial_ends_at=trial_ends_at-interval '31 days' where shop_id=$1",
          [original.shop_id],
        );
        try {
          const before = await snapshot();
          same(
            await expected(await submit(alice, key, payload), 200),
            { ...original, replayed: true },
            "expired trial replay retains original result",
          );
          const pending = await expected(
            await rpc(alice, "pending_shop_applications"),
            200,
          );
          same(
            pending[0].trial_remaining_days,
            0,
            "expired pending trial remains visible without restart",
          );
          same(
            await snapshot(),
            before,
            "expired replay leaves subscription unchanged",
          );
        } finally {
          await db.query(
            "update public.subscriptions set trial_started_at=trial_started_at+interval '31 days',trial_ends_at=trial_ends_at+interval '31 days' where shop_id=$1",
            [original.shop_id],
          );
        }
      },
    );
    await check(
      "composite constraints and authoritative clock after actor lock wait",
      async () => {
        async function violation(sql, values, code, constraint) {
          const before = await snapshot();
          await db.query("begin");
          let failure;
          try {
            await db.query(sql, values);
          } catch (e) {
            failure = e;
          } finally {
            await db.query("rollback");
          }
          same(failure?.code, code, "precise constraint SQLSTATE");
          if (constraint)
            same(
              failure?.constraint,
              constraint,
              "precise constraint identity",
            );
          same(
            await snapshot(),
            before,
            "constraint rejection preserves aggregate",
          );
        }
        const others = (
          await db.query(
            "select id,shop_id from public.subscriptions where shop_id<>$1 limit 1",
            [original.shop_id],
          )
        ).rows[0];
        await violation(
          "insert into public.subscription_history(subscription_id,shop_id,event_type,status_after,period_after,triggered_by) values($1,$2,'created','trialing','monthly',$3)",
          [others.id, original.shop_id, alice.id],
          "23503",
          "subscription_history_subscription_id_shop_id_fkey",
        );
        await violation(
          "update public.shops set neighborhood_id=$2,neighborhood='Fictional Test Quarter' where city_id=$1",
          [fictional.otherCity, fictional.neighborhood],
          "23503",
          "shops_neighborhood_id_city_id_fkey",
        );
        await violation(
          "update public.shops set name=null where id=$1",
          [original.shop_id],
          "23502",
        );
        await violation(
          "update public.subscriptions set trial_ends_at=trial_started_at+interval '31 days' where shop_id=$1",
          [original.shop_id],
          "23514",
          "subscriptions_check",
        );
        const observer = await connect();
        await token(limited);
        let waiting;
        try {
          await db.query("begin");
          await db.query(
            "select actor_id from maw3ady_private.shop_submission_actors where actor_id=$1 for update",
            [limited.id],
          );
          const cutoff = (
            await db.query(
              "select (clock_timestamp()+interval '2 seconds')::text as t",
            )
          ).rows[0].t;
          await db.query(
            "update maw3ady_private.shop_submissions set created_at=$2::timestamptz-interval '24 hours' where actor_id=$1",
            [limited.id, cutoff],
          );
          // The ledger rewrite is a privileged fixture; commit it in another
          // transaction before taking the guard so the requester sees all three.
          await db.query("commit");
          await db.query("begin");
          await db.query(
            "select actor_id from maw3ady_private.shop_submission_actors where actor_id=$1 for update",
            [limited.id],
          );
          waiting = submit(limited, randomUUID(), sampleApplication());
          let observed = false;
          for (let i = 0; i < 20 && !observed; i++) {
            observed = (
              await observer.query(
                "select exists(select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%submit_shop_application%') as waiting",
              )
            ).rows[0].waiting;
            if (!observed)
              await new Promise((resolve) => setTimeout(resolve, 50));
          }
          okay(
            observed &&
              (
                await observer.query(
                  "select clock_timestamp() < $1::timestamptz as before",
                  [cutoff],
                )
              ).rows[0].before,
            "genuine request blocked before quota cutoff",
          );
          await observer.query("select pg_sleep(2.1)");
          await db.query("commit");
          await expected(await waiting, 200);
        } finally {
          await db.query("rollback");
          if (waiting) await waiting;
          await observer.end();
        }
      },
    );
    await check(
      "fault rollback leaves no partial aggregate, ledger or consumed creation allowance",
      async () => {
        // A disposable-only ordinary constraint injects a late failure at the audit
        // insert; there is no production test switch or privileged client RPC.
        const before = await snapshot();
        const failedKey = randomUUID();
        const failedPayload = sampleApplication();
        for (const faultTable of [
          "shop_members",
          "subscriptions",
          "shop_deposit_settings",
          "audit_log",
        ]) {
          await db.query(
            `alter table public.${faultTable} add constraint fictional_failure check (false) not valid`,
          );
          try {
            const result = await submit(alice, failedKey, failedPayload);
            same(result.status, 400, "injected constraint HTTP failure");
            same(
              result.data.code,
              "23514",
              "only expected injected constraint fails",
            );
            okay(
              result.data.message.includes("fictional_failure"),
              "identified injected constraint",
            );
          } finally {
            await db.query(
              `alter table public.${faultTable} drop constraint fictional_failure`,
            );
          }
          same(
            await snapshot(),
            before,
            "late fault fully rolled back and all previous accounts/shops preserved",
          );
        }
        await expected(await submit(alice, failedKey, failedPayload), 200);
        await expected(
          await submit(alice, randomUUID(), sampleApplication()),
          200,
        );
        await expected(
          await submit(alice, randomUUID(), sampleApplication()),
          429,
          "submission_limit_reached",
        );
      },
    );
    return {
      checks,
      pending,
      fixtures: { geography: "fictional-test-v1", users: owners.length },
      secrets,
      owners,
    };
  } finally {
    await db.end();
  }
}
