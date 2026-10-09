import { randomBytes, randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

// This suite owns no lifecycle and accepts only the harness's verified loopback
// destinations. Credentials and mail content stay in memory; failures contain
// fixed labels, never assertion dumps of responses, tokens or confirmation URLs.
function requireCondition(condition, label) {
  if (!condition) throw new Error(`Identity API acceptance: ${label}`);
}

function same(actual, expected, label) {
  requireCondition(isDeepStrictEqual(actual, expected), label);
}

function baseUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Identity API acceptance: invalid ${label} URL`);
  }
  requireCondition(
    url.protocol === "http:" &&
      url.hostname === "127.0.0.1" &&
      Number(url.port) >= 55420 &&
      Number(url.port) <= 55589 &&
      url.pathname === "/" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    `${label} must be a disposable loopback endpoint`,
  );
  return url;
}

function parseUrl(value, label) {
  try {
    return new URL(value);
  } catch {
    throw new Error(`Identity API acceptance: invalid ${label}`);
  }
}

function jwtClaims(token) {
  requireCondition(typeof token === "string", "expected an issued JWT");
  const parts = token.split(".");
  requireCondition(
    parts.length === 3 && parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part)),
    "expected an issued JWT structure",
  );
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    throw new Error("Identity API acceptance: invalid issued JWT claims");
  }
}

function uniqueParameters(parameters, names, label) {
  const keys = [...parameters.keys()];
  requireCondition(
    keys.every((key) => names.includes(key)) &&
      new Set(keys).size === keys.length,
    label,
  );
}

function confirmationFragment(fragment) {
  // Auth v2.193.0 internal/tokens/service.go AsRedirectURL adds the empty
  // Supabase identifier `sb`. Accept only that documented marker, not arbitrary
  // new fields or error redirects; actual session/confirmation checks follow.
  uniqueParameters(
    fragment,
    [
      "access_token",
      "refresh_token",
      "expires_in",
      "expires_at",
      "token_type",
      "type",
      "sb",
    ],
    "unexpected confirmation redirect fragment",
  );
  requireCondition(
    fragment.get("type") === "signup" &&
      fragment.get("token_type") === "bearer" &&
      fragment.get("sb") === "" &&
      Boolean(fragment.get("access_token")) &&
      Boolean(fragment.get("refresh_token")),
    "confirmation did not return the expected signup session redirect",
  );
}

function confirmationUrl(message, api, redirectUrl) {
  // Mailpit already decodes the MIME body. Only extract links; never execute HTML.
  const html = typeof message.HTML === "string" ? message.HTML : "";
  const text = typeof message.Text === "string" ? message.Text : "";
  const links = [
    ...[...html.matchAll(/href=["']([^"']+)["']/gi)].map((match) =>
      match[1].replaceAll("&amp;", "&"),
    ),
    ...[...text.matchAll(/https?:\/\/[^\s<>"']+/g)].map((match) => match[0]),
  ];
  const candidates = [...new Set(links)].filter((link) =>
    link.includes("/auth/v1/verify?"),
  );
  requireCondition(
    candidates.length === 1,
    "one confirmation link is required",
  );
  const url = parseUrl(candidates[0], "confirmation destination");
  requireCondition(
    url.origin === api.origin &&
      url.pathname === "/auth/v1/verify" &&
      !url.username &&
      !url.password &&
      !url.hash,
    "confirmation destination must match the verified local Auth endpoint",
  );
  uniqueParameters(
    url.searchParams,
    ["token", "type", "redirect_to"],
    "unexpected confirmation query parameters",
  );
  requireCondition(
    url.searchParams.get("type") === "signup" &&
      /^[A-Za-z0-9_-]{20,200}$/.test(url.searchParams.get("token") ?? "") &&
      url.searchParams.get("redirect_to") === redirectUrl.href,
    "confirmation parameters must match signup and the exact local redirect",
  );
  return url;
}

// Offline checks exercise fail-closed destinations and credential-safe failures;
// they make no HTTP, database or Docker calls and are not runtime acceptance.
export async function runIdentityApiSelfTests() {
  const api = baseUrl("http://127.0.0.1:55421", "API");
  const redirect = new URL("/auth-test-callback", api);
  const secretMarker = randomBytes(20).toString("hex");
  function rejects(operation, label) {
    let failure;
    try {
      operation();
    } catch (error) {
      failure = error;
    }
    requireCondition(
      failure instanceof Error,
      `${label}: unsafe input was accepted`,
    );
    requireCondition(
      !failure.message.includes(secretMarker),
      `${label}: secret escaped an error`,
    );
  }
  for (const destination of [
    "https://example.invalid",
    "http://localhost:55421",
    "http://127.0.0.1:57321",
    `http://user:${secretMarker}@127.0.0.1:55421`,
    `http://127.0.0.1:55421?token=${secretMarker}`,
  ])
    rejects(() => baseUrl(destination, "API"), "destination guard");
  const accepted = new URL("/auth/v1/verify", api);
  accepted.searchParams.set("token", secretMarker);
  accepted.searchParams.set("type", "signup");
  accepted.searchParams.set("redirect_to", redirect.href);
  const message = (url) => ({
    HTML: `<a href="${url.href.replaceAll("&", "&amp;")}">Confirm</a>`,
  });
  same(
    confirmationUrl(message(accepted), api, redirect).href,
    accepted.href,
    "local confirmation guard positive control",
  );
  for (const mutation of [
    (url) => {
      url.hostname = "example.invalid";
    },
    (url) => {
      url.pathname = "/auth/v1/recover";
    },
    (url) => {
      url.username = "user";
      url.password = secretMarker;
    },
    (url) => {
      url.searchParams.set("redirect_to", "https://example.invalid/callback");
    },
    (url) => {
      url.searchParams.append("token", secretMarker);
    },
  ]) {
    const invalid = new URL(accepted);
    mutation(invalid);
    rejects(
      () => confirmationUrl(message(invalid), api, redirect),
      "confirmation guard",
    );
  }
  rejects(() => jwtClaims(secretMarker), "JWT failure redaction");
  const expectedFragment = new URLSearchParams({
    access_token: secretMarker,
    refresh_token: secretMarker,
    expires_in: "3600",
    expires_at: "2000000000",
    token_type: "bearer",
    type: "signup",
    sb: "",
  });
  confirmationFragment(expectedFragment);
  for (const mutation of [
    (fragment) => fragment.delete("sb"),
    (fragment) => fragment.set("sb", secretMarker),
    (fragment) => fragment.append("sb", ""),
    (fragment) => fragment.set("error", secretMarker),
    (fragment) => fragment.delete("access_token"),
  ]) {
    const invalid = new URLSearchParams(expectedFragment);
    mutation(invalid);
    rejects(
      () => confirmationFragment(invalid),
      "pinned confirmation fragment guard",
    );
  }
  // This fake key is used only to reach the injected offline connection failure;
  // it is never sent to a service or counted as a JWT/authentication test.
  const offlineKey = `e30.${Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url")}.offline`;
  let failure;
  try {
    await runIdentityApiTests({
      apiUrl: api.href,
      mailUrl: "http://127.0.0.1:55424",
      anonKey: offlineKey,
      connect: async () => {
        throw new Error(secretMarker);
      },
    });
  } catch (error) {
    failure = error;
  }
  requireCondition(
    failure instanceof Error && !failure.message.includes(secretMarker),
    "connection failure redaction guard",
  );
  return {
    passed: 5,
    checks: [
      "loopback destination allowlist",
      "confirmation destination and redirect allowlist",
      "JWT failure redaction",
      "inspection failure redaction",
      "pinned Auth confirmation fragment allowlist",
    ],
  };
}

/** Run only after the harness verifies target ownership, bindings and migration. */
export async function runIdentityApiTests({
  apiUrl,
  mailUrl,
  anonKey,
  connect,
}) {
  const api = baseUrl(apiUrl, "API");
  const mail = baseUrl(mailUrl, "mail capture");
  requireCondition(
    api.port !== mail.port,
    "API and mail capture must be distinct",
  );
  const redirectUrl = new URL("/auth-test-callback", api);
  requireCondition(
    jwtClaims(anonKey).role === "anon",
    "application key must be anon",
  );
  const checks = [];
  const requests = [];
  const users = [];
  let inspection;
  let failure;

  async function request(label, url, options = {}) {
    requireCondition(
      [api.origin, mail.origin].includes(url.origin) &&
        !url.username &&
        !url.password &&
        !url.hash,
      "request escaped verified loopback destinations",
    );
    let response;
    try {
      response = await fetch(url, {
        ...options,
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error(
        `Identity API acceptance: ${label}: transport failure or timeout`,
      );
    }
    let raw;
    try {
      raw = await response.text();
    } catch {
      throw new Error(
        `Identity API acceptance: ${label}: response transport failure`,
      );
    }
    requireCondition(
      raw.length <= 2_000_000,
      `${label}: response exceeds bound`,
    );
    return { response, raw };
  }

  async function json(
    label,
    url,
    options = {},
    expectedStatus = 200,
    expectedCode,
  ) {
    const { response, raw } = await request(label, url, options);
    requireCondition(
      response.status === expectedStatus,
      `${label}: expected HTTP ${expectedStatus}, received HTTP ${response.status}`,
    );
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new Error(
        `Identity API acceptance: ${label}: invalid JSON response`,
      );
    }
    if (expectedCode !== undefined) {
      requireCondition(
        (body.error_code ?? body.code) === expectedCode,
        `${label}: expected error code ${expectedCode}`,
      );
    }
    requests.push({
      label,
      method: options.method ?? "GET",
      status: response.status,
      ...(expectedCode === undefined ? {} : { code: expectedCode }),
    });
    return body;
  }

  function apiHeaders(token, body = false) {
    return {
      apikey: anonKey,
      ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      ...(body ? { "Content-Type": "application/json" } : {}),
    };
  }

  async function rest(
    label,
    user,
    table,
    method = "GET",
    body,
    filter = "",
    status = 200,
    code,
  ) {
    const token = user?.accessToken;
    const operation = () =>
      json(
        label,
        new URL(`/rest/v1/${table}${filter ? `?${filter}` : ""}`, api),
        {
          method,
          headers: {
            ...apiHeaders(token, body !== undefined),
            Prefer: "return=representation",
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
        status,
        code,
      );
    return status >= 400 ? unchanged(label, operation) : operation();
  }

  async function inspect(sql, parameters = []) {
    // This connection is in a READ ONLY transaction throughout. It never creates
    // accounts, confirms email, grants claims or prepares privileged API actors.
    try {
      return await inspection.query(sql, parameters);
    } catch {
      throw new Error(
        "Identity API acceptance: privileged read-only inspection failed",
      );
    }
  }

  async function snapshot() {
    const result = await inspect(`
      select jsonb_build_object(
        'profiles', coalesce((select jsonb_agg(to_jsonb(p) order by p.user_id)
          from public.user_profiles p), '[]'::jsonb),
        'admins', coalesce((select jsonb_agg(to_jsonb(a) order by a.id)
          from public.admin_users a), '[]'::jsonb)
      ) as state
    `);
    requireCondition(result.rowCount === 1, "identity snapshot must exist");
    return result.rows[0].state;
  }

  async function unchanged(label, operation) {
    const before = await snapshot();
    const result = await operation();
    same(
      await snapshot(),
      before,
      `${label}: persisted identity state changed`,
    );
    return result;
  }

  async function check(name, operation) {
    await operation();
    checks.push(name);
  }

  async function capturedMail(user) {
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const mailbox = await json(
        `${user.label} local mailbox`,
        new URL("/api/v1/messages?limit=50", mail),
      );
      requireCondition(
        Array.isArray(mailbox.messages),
        "invalid local mailbox structure",
      );
      const matches = mailbox.messages.filter((message) =>
        message.To?.some((recipient) => recipient.Address === user.email),
      );
      requireCondition(
        matches.length <= 1,
        "unexpected duplicate confirmation messages",
      );
      if (matches.length === 1) {
        requireCondition(
          // Mailpit IDs are opaque strings, not Auth UUIDs. Its API examples
          // use short IDs; restrict to one bounded safe path segment.
          typeof matches[0].ID === "string" &&
            /^[A-Za-z0-9_-]{1,128}$/.test(matches[0].ID) &&
            matches[0].ID !== "latest",
          "invalid local message identifier",
        );
        const message = await json(
          `${user.label} confirmation capture`,
          new URL(`/api/v1/message/${encodeURIComponent(matches[0].ID)}`, mail),
        );
        requireCondition(
          message.To?.length === 1 && message.To[0].Address === user.email,
          "confirmation recipient does not match the independently created account",
        );
        return confirmationUrl(message, api, redirectUrl);
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(
      "Identity API acceptance: local confirmation delivery timed out",
    );
  }

  async function confirmationState(user, confirmed) {
    const result = await inspect(
      `select id::text, role, email_confirmed_at is not null as confirmed
       from auth.users where id = $1`,
      [user.id],
    );
    same(
      result.rows,
      [{ id: user.id, role: "authenticated", confirmed }],
      `${user.label}: unexpected Auth confirmation or role state`,
    );
  }

  try {
    try {
      inspection = await connect();
      await inspection.query("begin isolation level read committed read only");
    } catch {
      throw new Error(
        "Identity API acceptance: read-only inspection connection unavailable",
      );
    }
    const inspector = await inspect(
      "select current_user::text as role, session_user::text as session_role, current_setting('transaction_read_only') as read_only, current_setting('transaction_isolation') as isolation",
    );
    same(
      inspector.rows,
      [
        {
          role: "postgres",
          session_role: "postgres",
          read_only: "on",
          isolation: "read committed",
        },
      ],
      "privileged inspection identity/read-only boundary is invalid",
    );
    same(
      await snapshot(),
      { profiles: [], admins: [] },
      "API acceptance requires fresh empty identity tables",
    );
    const initialUsers = await inspect(
      "select count(*)::int as count from auth.users",
    );
    same(
      initialUsers.rows,
      [{ count: 0 }],
      "API acceptance requires a fresh empty Auth target",
    );
    const initialMailbox = await json(
      "fresh local mailbox",
      new URL("/api/v1/messages?limit=50", mail),
    );
    requireCondition(
      initialMailbox.total === 0 && initialMailbox.messages?.length === 0,
      "API acceptance requires a fresh empty local mailbox",
    );

    await check(
      "Public signup initializes three independent profiles without metadata authority",
      async () => {
        const specifications = [
          {
            label: "user one",
            expectedName: "Local first user",
            data: {
              full_name: "  Local first user  ",
              user_id: randomUUID(),
              role: "service_role",
              is_admin: true,
              permissions: { all: true },
              app_metadata: { role: "owner", permissions: { all: true } },
              email_verified: true,
              aal: "aal2",
              preferred_language: "fr",
              phone: "untrusted",
              avatar_url: "untrusted",
            },
          },
          {
            label: "user two",
            expectedName: "Maw3ady user",
            data: { full_name: { malformed: true } },
          },
          {
            label: "unconfirmed user",
            expectedName: "Maw3ady user",
            data: { full_name: "bad\nname", email_verified: true },
          },
        ];
        const baseline = await snapshot();
        for (const specification of specifications) {
          const user = {
            ...specification,
            email: `identity-${randomUUID()}@example.invalid`,
            password: `Mw!${randomBytes(24).toString("base64url")}7a`,
          };
          const response = await json(
            `${user.label} public signup`,
            new URL(
              `/auth/v1/signup?redirect_to=${encodeURIComponent(redirectUrl.href)}`,
              api,
            ),
            {
              method: "POST",
              headers: apiHeaders(undefined, true),
              body: JSON.stringify({
                email: user.email,
                password: user.password,
                data: user.data,
              }),
            },
          );
          requireCondition(
            typeof response.id === "string" &&
              /^[a-f0-9-]{36}$/i.test(response.id),
            `${user.label}: signup must return a real user identity`,
          );
          requireCondition(
            !response.access_token &&
              !response.refresh_token &&
              !response.email_confirmed_at,
            `${user.label}: confirmation-required signup must not issue a session`,
          );
          user.id = response.id;
          users.push(user);
          await confirmationState(user, false);
          const profiles = (await snapshot()).profiles.filter(
            (row) => row.user_id === user.id,
          );
          requireCondition(
            profiles.length === 1,
            `${user.label}: expected exactly one initialized profile`,
          );
          const profile = profiles[0];
          requireCondition(
            profile.full_name === user.expectedName &&
              profile.preferred_language === "en" &&
              profile.phone === null &&
              profile.avatar_url === null &&
              profile.created_at === profile.updated_at &&
              Number.isFinite(Date.parse(profile.created_at)),
            `${user.label}: profile initializer violated its metadata/default contract`,
          );
          user.confirmation = await capturedMail(user);
        }
        requireCondition(
          new Set(users.map((user) => user.id)).size === 3,
          "signup identities are not independent",
        );
        const after = await snapshot();
        requireCondition(
          after.profiles.length === baseline.profiles.length + 3,
          "unexpected signup profile count",
        );
        same(
          after.admins,
          baseline.admins,
          "signup created an admin membership",
        );
      },
    );

    await check(
      "Confirmation-required Auth refuses valid unconfirmed password login",
      async () => {
        const user = users[2];
        await unchanged("unconfirmed login", async () => {
          const response = await json(
            "unconfirmed password login",
            new URL("/auth/v1/token?grant_type=password", api),
            {
              method: "POST",
              headers: apiHeaders(undefined, true),
              body: JSON.stringify({
                email: user.email,
                password: user.password,
              }),
            },
            400,
            "email_not_confirmed",
          );
          requireCondition(
            !response.access_token && !response.refresh_token,
            "unconfirmed login issued credentials",
          );
        });
        await confirmationState(user, false);
      },
    );

    await check(
      "Locally captured confirmation links confirm two accounts with confined redirects",
      async () => {
        for (const user of users.slice(0, 2)) {
          const { response } = await request(
            `${user.label} email confirmation`,
            user.confirmation,
          );
          requireCondition(
            response.status === 303,
            `${user.label}: confirmation must redirect with HTTP 303`,
          );
          const location = parseUrl(
            response.headers.get("location"),
            "confirmation redirect",
          );
          requireCondition(
            location.origin === redirectUrl.origin &&
              location.pathname === redirectUrl.pathname &&
              !location.username &&
              !location.password &&
              !location.search,
            "confirmation redirect escaped the exact local callback",
          );
          const fragment = new URLSearchParams(location.hash.slice(1));
          confirmationFragment(fragment);
          requireCondition(
            jwtClaims(fragment.get("access_token")).sub === user.id,
            "confirmation returned another account's session",
          );
          // Deliberately never fetch the callback or use its credentials. The API
          // assertions below obtain their own sessions through password login.
          delete user.confirmation;
          requests.push({
            label: `${user.label} email confirmation`,
            method: "GET",
            status: 303,
          });
          await confirmationState(user, true);
        }
        delete users[2].confirmation;
        await confirmationState(users[2], false);
      },
    );

    await check(
      "Separate genuine password sessions resolve to the correct Auth users",
      async () => {
        for (const user of users.slice(0, 2)) {
          const response = await json(
            `${user.label} password login`,
            new URL("/auth/v1/token?grant_type=password", api),
            {
              method: "POST",
              headers: apiHeaders(undefined, true),
              body: JSON.stringify({
                email: user.email,
                password: user.password,
              }),
            },
          );
          requireCondition(
            response.user?.id === user.id &&
              response.user.email_confirmed_at &&
              response.token_type === "bearer" &&
              typeof response.refresh_token === "string",
            `${user.label}: password login did not return its confirmed session`,
          );
          const claims = jwtClaims(response.access_token);
          requireCondition(
            claims.sub === user.id &&
              claims.role === "authenticated" &&
              claims.aud === "authenticated" &&
              claims.aal === "aal1" &&
              claims.amr?.some((method) => method.method === "password") &&
              typeof claims.session_id === "string" &&
              claims.exp > Date.now() / 1000,
            `${user.label}: issued password session claims are invalid`,
          );
          const session = await inspect(
            "select count(*)::int as count from auth.sessions where id = $1 and user_id = $2",
            [claims.session_id, user.id],
          );
          same(
            session.rows,
            [{ count: 1 }],
            "issued session has no matching Auth session row",
          );
          user.accessToken = response.access_token;
          const current = await json(
            `${user.label} Auth user positive control`,
            new URL("/auth/v1/user", api),
            { headers: apiHeaders(user.accessToken) },
          );
          requireCondition(
            current.id === user.id && current.role === "authenticated",
            "Auth user positive control failed",
          );
        }
        requireCondition(
          users[0].accessToken !== users[1].accessToken,
          "separate users shared a session token",
        );
      },
    );

    await check(
      "Each genuine user reads only its own profile and persists only permitted fields",
      async () => {
        for (const [index, user] of users.slice(0, 2).entries()) {
          const before = await snapshot();
          const ownBefore = before.profiles.find(
            (row) => row.user_id === user.id,
          );
          const visible = await rest(
            `${user.label} own profile read`,
            user,
            "user_profiles",
          );
          requireCondition(
            visible.length === 1 &&
              visible[0].user_id === user.id &&
              visible[0].full_name === ownBefore.full_name,
            "own-profile read returned unexpected rows",
          );
          const update = {
            full_name: `Updated local user ${index + 1}`,
            preferred_language: index === 0 ? "fr" : "ar",
          };
          const returned = await rest(
            `${user.label} allowed profile update`,
            user,
            "user_profiles",
            "PATCH",
            update,
            `user_id=eq.${user.id}`,
          );
          requireCondition(
            returned.length === 1 &&
              returned[0].user_id === user.id &&
              returned[0].full_name === update.full_name &&
              returned[0].preferred_language === update.preferred_language,
            "permitted update returned unexpected rows",
          );
          const after = await snapshot();
          const ownAfter = after.profiles.find(
            (row) => row.user_id === user.id,
          );
          same(
            {
              ...ownAfter,
              full_name: ownBefore.full_name,
              preferred_language: ownBefore.preferred_language,
              updated_at: ownBefore.updated_at,
            },
            ownBefore,
            "permitted update altered protected profile fields",
          );
          requireCondition(
            ownAfter.full_name === update.full_name &&
              ownAfter.preferred_language === update.preferred_language &&
              Date.parse(ownAfter.updated_at) >
                Date.parse(ownBefore.updated_at),
            "permitted update or database timestamp did not persist",
          );
          same(
            after.admins,
            before.admins,
            "permitted profile update changed admin membership",
          );
          same(
            after.profiles.filter((row) => row.user_id !== user.id),
            before.profiles.filter((row) => row.user_id !== user.id),
            "permitted update altered another user",
          );
          const persisted = await rest(
            `${user.label} persisted update positive control`,
            user,
            "user_profiles",
          );
          requireCondition(
            persisted.length === 1 &&
              persisted[0].full_name === update.full_name &&
              persisted[0].preferred_language === update.preferred_language,
            "updated profile was not readable through PostgREST",
          );
        }
      },
    );

    await check(
      "Cross-user SELECT and permitted-column UPDATE are filtered with unchanged state",
      async () => {
        for (const [index, user] of users.slice(0, 2).entries()) {
          const other = users[1 - index];
          await unchanged(`${user.label} cross-user access`, async () => {
            same(
              await rest(
                `${user.label} cross-user read`,
                user,
                "user_profiles",
                "GET",
                undefined,
                `user_id=eq.${other.id}`,
              ),
              [],
              "cross-user SELECT was not filtered",
            );
            same(
              await rest(
                `${user.label} cross-user update`,
                user,
                "user_profiles",
                "PATCH",
                { full_name: "Forbidden cross-user change" },
                `user_id=eq.${other.id}`,
              ),
              [],
              "cross-user UPDATE was not filtered",
            );
          });
        }
      },
    );

    await check(
      "Anonymous key, absent Bearer and absent API key have distinct denial evidence",
      async () => {
        for (const [label, actor] of [
          ["anonymous key", { accessToken: anonKey }],
          ["missing Bearer", undefined],
        ]) {
          for (const table of ["user_profiles", "admin_users"]) {
            await unchanged(`${label} ${table}`, async () => {
              await rest(
                `${label} ${table} read`,
                actor,
                table,
                "GET",
                undefined,
                "",
                401,
                "42501",
              );
              await rest(
                `${label} ${table} update`,
                actor,
                table,
                "PATCH",
                table === "user_profiles"
                  ? { full_name: "Forbidden anonymous update" }
                  : { is_active: false },
                `user_id=eq.${users[0].id}`,
                401,
                "42501",
              );
              await rest(
                `${label} ${table} insert`,
                actor,
                table,
                "POST",
                table === "user_profiles"
                  ? { user_id: users[0].id, full_name: "Forbidden insert" }
                  : { user_id: users[0].id, role: "owner" },
                "",
                401,
                "42501",
              );
              await rest(
                `${label} ${table} delete`,
                actor,
                table,
                "DELETE",
                undefined,
                `user_id=eq.${users[0].id}`,
                401,
                "42501",
              );
            });
          }
        }
        await unchanged("missing API key", async () => {
          // CLI 2.110.0's rest-v1 Kong route enables only cors and
          // request-transformer, not key-auth. With neither header supplied,
          // PostgREST's configured anon role must still deny this table.
          await json(
            "missing API key and Bearer anonymous denial",
            new URL("/rest/v1/user_profiles", api),
            {},
            401,
            "42501",
          );
        });
      },
    );

    await check(
      "Both users are denied protected and mixed updates and direct profile INSERT/DELETE",
      async () => {
        for (const user of users.slice(0, 2)) {
          const protectedUpdates = [
            { user_id: users[2].id },
            { phone: "forbidden" },
            { avatar_url: "https://example.invalid/avatar" },
            { created_at: "2000-01-01T00:00:00Z" },
            { updated_at: "2000-01-01T00:00:00Z" },
            { full_name: "Mixed forbidden update", phone: "forbidden" },
          ];
          for (const [index, update] of protectedUpdates.entries()) {
            await unchanged(`${user.label} protected update ${index + 1}`, () =>
              rest(
                `${user.label} protected update ${index + 1}`,
                user,
                "user_profiles",
                "PATCH",
                update,
                `user_id=eq.${user.id}`,
                403,
                "42501",
              ),
            );
          }
          await unchanged(`${user.label} direct profile insert`, () =>
            rest(
              `${user.label} direct profile insert`,
              user,
              "user_profiles",
              "POST",
              { user_id: user.id, full_name: "Forbidden direct insert" },
              "",
              403,
              "42501",
            ),
          );
          await unchanged(`${user.label} direct profile delete`, () =>
            rest(
              `${user.label} direct profile delete`,
              user,
              "user_profiles",
              "DELETE",
              undefined,
              `user_id=eq.${user.id}`,
              403,
              "42501",
            ),
          );
        }
      },
    );

    await check(
      "Both genuine ordinary users are denied every admin table operation",
      async () => {
        for (const user of users.slice(0, 2)) {
          await unchanged(`${user.label} admin access`, async () => {
            await rest(
              `${user.label} admin read`,
              user,
              "admin_users",
              "GET",
              undefined,
              "",
              403,
              "42501",
            );
            await rest(
              `${user.label} admin insert`,
              user,
              "admin_users",
              "POST",
              { user_id: user.id, role: "owner", permissions: { all: true } },
              "",
              403,
              "42501",
            );
            await rest(
              `${user.label} admin update`,
              user,
              "admin_users",
              "PATCH",
              { role: "owner", is_active: true, permissions: { all: true } },
              `user_id=eq.${user.id}`,
              403,
              "42501",
            );
            await rest(
              `${user.label} admin delete`,
              user,
              "admin_users",
              "DELETE",
              undefined,
              `user_id=eq.${user.id}`,
              403,
              "42501",
            );
          });
        }
      },
    );

    await check(
      "Malformed and signature-tampered issued tokens are rejected without writes",
      async () => {
        const parts = users[0].accessToken.split(".");
        // Change the first signature character: changing the final base64url bits
        // can leave decoded bytes unchanged and produce a false tampering test.
        parts[2] = `${parts[2][0] === "A" ? "B" : "A"}${parts[2].slice(1)}`;
        for (const [label, token] of [
          ["malformed token", "not-a-jwt"],
          ["tampered signature", parts.join(".")],
        ]) {
          await unchanged(label, async () => {
            await rest(
              `${label} read rejection`,
              { accessToken: token },
              "user_profiles",
              "GET",
              undefined,
              "",
              401,
              "PGRST301",
            );
            await rest(
              `${label} write rejection`,
              { accessToken: token },
              "user_profiles",
              "PATCH",
              { full_name: "Forbidden invalid-token write" },
              `user_id=eq.${users[0].id}`,
              401,
              "PGRST301",
            );
          });
        }
        for (const user of users.slice(0, 2)) {
          const rows = await rest(
            `${user.label} final valid-session positive control`,
            user,
            "user_profiles",
          );
          requireCondition(
            rows.length === 1 && rows[0].user_id === user.id,
            "valid session stopped working after negative assertions",
          );
        }
        await confirmationState(users[2], false);
      },
    );

    return {
      passed: checks.length,
      checks,
      requests,
      configuration: {
        signup: "public email/password endpoint",
        emailConfirmation: true,
        confirmedAccounts: 2,
        unconfirmedAccounts: 1,
        unconfirmedPasswordLogin: { status: 400, code: "email_not_confirmed" },
        ordinaryApiCredentials:
          "anon application key plus isolated Auth-issued password-session tokens",
        privilegedInspection: "separate read-only PostgreSQL transaction",
        confirmationRedirect:
          "exact API-origin /auth-test-callback; validated but never followed",
        fixtureCleanup:
          "owned disposable target lifecycle; no privileged account deletion",
      },
    };
  } catch (error) {
    // Only our fixed-label failures leave this boundary. Unexpected driver or
    // runtime errors may carry response/connection details and are suppressed.
    failure =
      error instanceof Error &&
      error.message.startsWith("Identity API acceptance:")
        ? error
        : new Error(
            "Identity API acceptance: unexpected assertion/runtime failure",
          );
    throw failure;
  } finally {
    let closeFailed = false;
    if (inspection) {
      try {
        await inspection.query("rollback");
      } catch {
        closeFailed = true;
      }
      try {
        await inspection.end();
      } catch {
        closeFailed = true;
      }
    }
    for (const user of users) {
      delete user.password;
      delete user.accessToken;
      delete user.confirmation;
    }
    if (closeFailed) {
      throw new Error(
        failure
          ? `${failure.message}; read-only inspection cleanup also failed`
          : "Identity API acceptance: read-only inspection cleanup failed",
      );
    }
  }
}
