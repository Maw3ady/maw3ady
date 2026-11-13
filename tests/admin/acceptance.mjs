import { randomBytes, randomUUID } from "node:crypto";
import { sampleApplication } from "../onboarding/acceptance.mjs";
import { totp, nextTotp } from "./totp.mjs";
import { assessHostedToken } from "../../scripts/hosted-booking-readiness.mjs";
import {
  assertHostedOptions,
  hostedRequest,
} from "../../scripts/hosted-booking-target.mjs";

const claims = (session) =>
  JSON.parse(
    Buffer.from(session.access_token.split(".")[1], "base64url").toString(),
  );

export function ensure(value, label) {
  // Never assertion-dump responses, secrets, credentials or provider diagnostics.
  if (!value) throw new Error(`Admin acceptance: ${label}`);
}
function local(value) {
  const u = new URL(value);
  ensure(
    u.protocol === "http:" &&
      u.hostname === "127.0.0.1" &&
      u.port &&
      !u.username &&
      !u.password &&
      u.pathname === "/" &&
      !u.search &&
      !u.hash,
    "loopback origin required",
  );
  return u.origin;
}

// Fixture authority is injected only by the guarded disposable harness.
// No environment-based target, service role client or provisioning endpoint.
export async function adminFixture({
  apiUrl,
  mailUrl,
  appUrl,
  anonKey,
  connect,
  hostedTarget,
  provisionFixtureAccount,
}) {
  if (hostedTarget)
    assertHostedOptions({ hostedTarget, apiUrl, appUrl, anonKey, connect });
  const api = hostedTarget ? apiUrl : local(apiUrl),
    mail = hostedTarget ? null : local(mailUrl),
    app = local(appUrl);
  const secrets = [anonKey];
  const events = [];
  const db = await connect();
  async function request(
    path,
    { token, body, method = body ? "POST" : "GET", mailbox = false } = {},
  ) {
    ensure(
      path.startsWith("/") && !path.startsWith("//"),
      "relative request required",
    );
    let response;
    try {
      ensure(
        !(hostedTarget && mailbox),
        "email-delivery capability is pending on hosted acceptance",
      );
      const init = {
        method,
        headers: {
          ...(mailbox ? {} : { apikey: anonKey }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      };
      response = hostedTarget
        ? await hostedRequest(hostedTarget, path, init)
        : await fetch(`${mailbox ? mail : api}${path}`, init);
      const text = await response.text();
      const data = text ? JSON.parse(text) : null;
      const errorCode = data?.error_code ?? data?.code;
      if (!mailbox)
        events.push({
          method,
          path: path
            .split("?")[0]
            .replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ":id"),
          status: response.status,
          code:
            typeof errorCode === "string" && /^[a-z0-9_]+$/i.test(errorCode)
              ? errorCode
              : null,
        });
      return { status: response.status, data };
    } catch {
      throw new Error("Admin acceptance: local HTTP request failed");
    }
  }
  function remember(session) {
    ensure(
      session?.access_token && session?.refresh_token,
      "issued session required",
    );
    secrets.push(session.access_token, session.refresh_token);
    return session;
  }
  async function login(user) {
    const databaseNow = async () =>
      Number(
        (
          await db.query(
            "select extract(epoch from clock_timestamp())::double precision seconds",
          )
        ).rows[0].seconds,
      );
    const before = hostedTarget ? await databaseNow() : null;
    const r = await request("/auth/v1/token?grant_type=password", {
      body: { email: user.email, password: user.password },
    });
    ensure(r.status === 200, "password login");
    const session = remember(r.data);
    if (hostedTarget) {
      const after = await databaseNow(),
        value = claims(session);
      assessHostedToken(value, before, after);
      events.push({
        fixture: "provider-time-consistency",
        databaseBracketSeconds: after - before,
        issuedLifetimeSeconds: value.exp - value.iat,
      });
    }
    return session;
  }
  async function mailCode(user, kind = "signup") {
    for (let i = 0; i < 40; i++) {
      const list = await request("/api/v1/messages", { mailbox: true });
      const item = list.data.messages?.find(
        (m) =>
          m.To?.some((t) => t.Address === user.email) &&
          (kind !== "recovery" || /Reset/.test(m.Subject)),
      );
      if (item) {
        const message = (
          await request(`/api/v1/message/${encodeURIComponent(item.ID)}`, {
            mailbox: true,
          })
        ).data;
        ensure(
          message.To?.length === 1 && message.To[0].Address === user.email,
          "mail recipient",
        );
        const target = kind === "signup" ? "verify" : "recover";
        const links = [
          ...(message.HTML ?? "").matchAll(/href=["']([^"']+)["']/g),
        ].map((m) => m[1]);
        ensure(
          links.length === 1 && links[0] === `${app}/${target}`,
          "mail destination",
        );
        const code = /<strong>(\d{6})<\/strong>/.exec(message.HTML)?.[1];
        ensure(code, "local confirmation code");
        secrets.push(code);
        return code;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("Admin acceptance: local mail timeout");
  }
  async function account(admin = false) {
    const user = {
      email: `fictional-admin-${randomBytes(8).toString("hex")}@example.test`,
      password: `Fixture!9${randomBytes(16).toString("hex")}`,
    };
    secrets.push(user.password);
    if (hostedTarget) {
      assertHostedOptions({ hostedTarget, apiUrl, appUrl, anonKey });
      ensure(
        typeof provisionFixtureAccount === "function",
        "guarded hosted fixture provisioner required",
      );
      // Setup only: admin-preconfirmed fixtures are NOT signup/email evidence.
      // Password login and TOTP below still use genuine provider-issued sessions.
      user.id = await provisionFixtureAccount(user);
      ensure(
        (
          await db.query(
            "select count(*)::int n from public.admin_users where user_id=$1",
            [user.id],
          )
        ).rows[0].n === 0,
        "fixture metadata cannot provision admin",
      );
      if (admin)
        await db.query(
          "insert into public.admin_users(user_id,role) values ($1,'employee')",
          [user.id],
        );
      user.session = await login(user);
      events.push({
        fixture: "preconfirmed-admin-api",
        emailAcceptance: false,
      });
      return user;
    }
    const signup = await request("/auth/v1/signup", {
      body: {
        ...user,
        data: { role: "owner", is_admin: true, permissions: { all: true } },
      },
    });
    ensure(
      signup.status === 200 && signup.data.id && !signup.data.access_token,
      "public signup requires confirmation",
    );
    user.id = signup.data.id;
    ensure(
      (
        await db.query(
          "select count(*)::int n from public.admin_users where user_id=$1",
          [user.id],
        )
      ).rows[0].n === 0,
      "metadata cannot provision admin",
    );
    const confirmation = await request("/auth/v1/verify", {
      body: { type: "signup", email: user.email, token: await mailCode(user) },
    });
    ensure(
      confirmation.status === 200 && confirmation.data.user.email_confirmed_at,
      "genuine email confirmation",
    );
    remember(confirmation.data);
    // Privileged membership fixture only; never manufacture Auth users/tokens/MFA.
    if (admin)
      await db.query(
        "insert into public.admin_users(user_id,role) values ($1,'employee')",
        [user.id],
      );
    user.session = await login(user);
    return user;
  }
  const rpc = (session, name, body = {}) =>
    request(`/rest/v1/rpc/${name}`, { token: session?.access_token, body });
  async function enroll(session) {
    const r = await request("/auth/v1/factors", {
      token: session.access_token,
      body: {
        factor_type: "totp",
        friendly_name: "Acceptance fixture",
        issuer: "Maw3ady",
      },
    });
    ensure(r.status === 200 && r.data.totp?.secret, "genuine TOTP enrollment");
    secrets.push(r.data.totp.secret, r.data.totp.qr_code, r.data.totp.uri);
    return r.data;
  }
  const challenge = (s, factor) =>
    request(`/auth/v1/factors/${factor.id}/challenge`, {
      token: s.access_token,
      body: {},
    });
  async function verify(s, factor, challengeId, code) {
    secrets.push(code);
    const r = await request(`/auth/v1/factors/${factor.id}/verify`, {
      token: s.access_token,
      body: { challenge_id: challengeId, code },
    });
    if (r.status === 200) remember(r.data);
    return r;
  }
  return {
    db,
    secrets,
    events,
    request,
    remember,
    login,
    account,
    mailCode,
    rpc,
    enroll,
    challenge,
    verify,
  };
}

export async function runAdminSqlTests(connect) {
  const db = await connect();
  try {
    for (const role of ["anon", "authenticated", "service_role"]) {
      const r = (
        await db.query(
          "select has_any_column_privilege($1,'public.admin_users','SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,'public.admin_users','DELETE,TRUNCATE,TRIGGER') as exposed, pg_has_role($1,'maw3ady_admin_access','USAGE') or pg_has_role($1,'maw3ady_admin_access','SET') as inherits",
          [role],
        )
      ).rows[0];
      ensure(!r.exposed && !r.inherits, "admin table and owner role closed");
    }
    for (const fn of ["admin_access_state", "admin_landing"]) {
      const r = (
        await db.query(
          "select p.pronargs,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) owner,has_function_privilege('anon',p.oid,'EXECUTE') anon,has_function_privilege('authenticated',p.oid,'EXECUTE') caller from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=$1",
          [fn],
        )
      ).rows;
      ensure(
        r.length === 1 &&
          r[0].pronargs === 0 &&
          r[0].prosecdef &&
          r[0].owner === "maw3ady_admin_access" &&
          !r[0].anon &&
          r[0].caller &&
          r[0].proconfig.includes('search_path=""'),
        "restricted self-only function",
      );
    }
    const owner = (
      await db.query(
        "select rolcanlogin,rolsuper,rolbypassrls,rolinherit from pg_roles where rolname='maw3ady_admin_access'",
      )
    ).rows[0];
    ensure(
      owner && Object.values(owner).every((v) => v === false),
      "least privilege owner",
    );
    ensure(
      !(
        await db.query(
          "select has_column_privilege('maw3ady_admin_access','auth.mfa_factors','secret','SELECT') permitted",
        )
      ).rows[0].permitted,
      "helper cannot read TOTP secrets",
    );
    return [
      "closed admin table and no client role inheritance",
      "no-argument restricted RPCs",
      "non-login non-bypass owner cannot read secrets",
    ];
  } finally {
    await db.end();
  }
}

export async function runAdminApiTests(options) {
  const pending = options.hostedTarget
    ? ["public signup and confirmation delivery; fixture setup only"]
    : [];
  const f = await adminFixture(options);
  const checks = [],
    provider = {};
  let denial = 0;
  const denied = (r) =>
    ensure(
      [401, 403].includes(r.status),
      `protected call ${++denial} denied (HTTP ${r.status})`,
    );
  try {
    denied(await f.rpc(null, "admin_landing"));
    const admin = await f.account(true),
      ordinary = await f.account();
    const ownShop = await f.rpc(ordinary.session, "submit_shop_application", {
      request_id: randomUUID(),
      application: sampleApplication(),
    });
    ensure(
      ownShop.status === 200,
      "ordinary user creates genuine fictional pending shop",
    );
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from public.shop_members where user_id=$1 and role='owner' and is_active and accepted_at is not null",
          [ordinary.id],
        )
      ).rows[0].n === 1,
      "accepted active shop ownership control",
    );
    denied(await f.rpc(ordinary.session, "admin_landing"));
    checks.push("genuine pending-shop owner gains no admin authority");

    const profileBefore = (
      await f.db.query(
        "select user_id,full_name,phone from public.user_profiles where user_id=any($1::uuid[]) order by user_id",
        [[admin.id, ordinary.id]],
      )
    ).rows;
    const mixed = await f.request(
      `/rest/v1/user_profiles?user_id=eq.${admin.id}`,
      {
        token: admin.session.access_token,
        method: "PATCH",
        body: {
          full_name: "Fictional unauthorized mixed change",
          phone: "+96100000000",
        },
      },
    );
    ensure(
      mixed.status >= 400 && mixed.status < 500,
      "mixed protected profile fields denied",
    );
    const crossProfile = await f.request(
      `/rest/v1/user_profiles?user_id=eq.${ordinary.id}`,
      {
        token: admin.session.access_token,
        method: "PATCH",
        body: { full_name: "Fictional unauthorized cross-user change" },
      },
    );
    ensure(
      crossProfile.status === 204 || crossProfile.status === 403,
      "cross-user profile write returns empty or denial",
    );
    ensure(
      JSON.stringify(
        (
          await f.db.query(
            "select user_id,full_name,phone from public.user_profiles where user_id=any($1::uuid[]) order by user_id",
            [[admin.id, ordinary.id]],
          )
        ).rows,
      ) === JSON.stringify(profileBefore),
      "final migration preserves mixed-field and cross-user profile isolation",
    );
    const ownProfile = await f.request(
      `/rest/v1/user_profiles?user_id=eq.${admin.id}`,
      {
        token: admin.session.access_token,
        method: "PATCH",
        body: { full_name: "Fictional Admin Acceptance" },
      },
    );
    ensure(
      ownProfile.status === 204 &&
        (
          await f.db.query(
            "select full_name from public.user_profiles where user_id=$1",
            [admin.id],
          )
        ).rows[0].full_name === "Fictional Admin Acceptance",
      "own safe account update remains available at AAL1",
    );
    checks.push(
      "final-migration own profile positive and persisted mixed/cross-user denials",
    );
    ensure(
      (await f.rpc(admin.session, "admin_access_state")).data === "setup",
      "AAL1 setup only",
    );
    denied(await f.rpc(admin.session, "admin_landing"));
    denied(await f.rpc(ordinary.session, "admin_landing"));
    const factor = await f.enroll(admin.session);
    denied(await f.rpc(admin.session, "admin_landing"));
    const foreign = await f.challenge(ordinary.session, factor);
    ensure(
      foreign.status >= 400 && foreign.status < 500,
      "cross-user factor challenge denied",
    );
    const challenge = await f.challenge(admin.session, factor);
    ensure(challenge.status === 200, "genuine challenge");
    const validCodes = [-30000, 0, 30000].map((offset) =>
      totp(factor.totp.secret, Date.now() + offset),
    );
    const wrongCode = ["000000", "111111", "222222", "333333"].find(
      (value) => !validCodes.includes(value),
    );
    const wrong = await f.verify(
      admin.session,
      factor,
      challenge.data.id,
      wrongCode,
    );
    ensure(wrong.status >= 400 && wrong.status < 500, "wrong code rejected");
    const expired = await f.verify(
      admin.session,
      factor,
      (await f.challenge(admin.session, factor)).data.id,
      totp(factor.totp.secret, Date.now() - 300000),
    );
    ensure(
      expired.status >= 400 && expired.status < 500,
      "expired TOTP rejected",
    );
    const aged = await f.challenge(admin.session, factor);
    // Explicit privileged time fixture; no fabricated factor, challenge or JWT.
    await f.db.query(
      "update auth.mfa_challenges set created_at=now()-interval '10 minutes' where id=$1 and factor_id=$2",
      [aged.data.id, factor.id],
    );
    const expiredChallenge = await f.verify(
      admin.session,
      factor,
      aged.data.id,
      totp(factor.totp.secret),
    );
    ensure(
      expiredChallenge.status >= 400 && expiredChallenge.status < 500,
      "aged provider challenge rejected",
    );
    const cross = await f.verify(
      ordinary.session,
      factor,
      challenge.data.id,
      totp(factor.totp.secret),
    );
    ensure(
      cross.status >= 400 && cross.status < 500,
      "cross-user verification denied",
    );
    const liveChallenge = await f.challenge(admin.session, factor),
      code = totp(factor.totp.secret);
    const verified = await f.verify(
      admin.session,
      factor,
      liveChallenge.data.id,
      code,
    );
    ensure(
      verified.status === 200 && claims(verified.data).aal === "aal2",
      "provider issued AAL2",
    );
    admin.session = verified.data;
    ensure(
      (await f.rpc(admin.session, "admin_landing")).data.authorized === true,
      "live TOTP admin RPC",
    );
    const reused = await f.verify(
      admin.session,
      factor,
      liveChallenge.data.id,
      code,
    );
    provider.reusedChallengeHttp = reused.status;
    const reusedCode = await f.verify(
      admin.session,
      factor,
      (await f.challenge(admin.session, factor)).data.id,
      code,
    );
    provider.reusedCodeNewChallengeHttp = reusedCode.status;
    provider.wrongCodeHttp = wrong.status;
    provider.expiredCodeHttp = expired.status;
    provider.agedChallengeHttp = expiredChallenge.status;
    provider.crossUserHttp = cross.status;
    checks.push(
      options.hostedTarget
        ? "preconfirmed fixture password login, enrollment alone denied, genuine AAL2"
        : "signup confirmation login, enrollment alone denied, genuine AAL2",
      "wrong/expired/cross-user attempts and recorded provider reuse behavior",
    );

    // Real issued claims used only to exercise SQL-role boundaries directly.
    await f.db.query("begin");
    try {
      await f.db.query("set local role authenticated");
      await f.db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(admin.session)),
      ]);
      ensure(
        (await f.db.query("select public.admin_landing() as result")).rows[0]
          .result.authorized,
        "SQL genuine AAL2 positive",
      );
      await f.db.query("savepoint denied_admin_read");
      let rejected = false;
      try {
        await f.db.query("select * from public.admin_users");
      } catch (error) {
        rejected = error.code === "42501";
      }
      ensure(rejected, "direct SQL admin read denied");
      await f.db.query("rollback to savepoint denied_admin_read");
    } finally {
      await f.db.query("rollback");
    }
    const snapshot = (
      await f.db.query(
        "select user_id,role,is_active,permissions from public.admin_users order by user_id",
      )
    ).rows;
    for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
      // Target a real row so PostgREST's safe-update filter check does not
      // short-circuit the table-permission boundary we intend to exercise.
      const path = ["PATCH", "DELETE"].includes(method)
        ? `/rest/v1/admin_users?user_id=eq.${admin.id}`
        : "/rest/v1/admin_users";
      const r = await f.request(path, {
        token: admin.session.access_token,
        method,
        body: ["POST", "PATCH"].includes(method)
          ? { user_id: ordinary.id, role: "owner", is_active: true }
          : undefined,
      });
      denied(r);
    }
    ensure(
      JSON.stringify(
        (
          await f.db.query(
            "select user_id,role,is_active,permissions from public.admin_users order by user_id",
          )
        ).rows,
      ) === JSON.stringify(snapshot),
      "direct DML leaves membership unchanged",
    );
    checks.push(
      "SQL and direct API field/table denials with persisted-state comparison",
    );
    const second = await f.login(admin);
    ensure(claims(second).aal === "aal1", "independent password session AAL1");
    denied(await f.rpc(second, "admin_landing"));
    for (const [change, restore] of [
      [
        "update public.admin_users set is_active=false where user_id=$1",
        "update public.admin_users set is_active=true where user_id=$1",
      ],
      [
        "update auth.users set email_confirmed_at=null where id=$1",
        "update auth.users set email_confirmed_at=now() where id=$1",
      ],
      [
        "delete from public.admin_users where user_id=$1",
        "insert into public.admin_users(user_id,role) values($1,'employee')",
      ],
    ]) {
      await f.db.query(change, [admin.id]);
      try {
        denied(await f.rpc(admin.session, "admin_landing"));
      } finally {
        await f.db.query(restore, [admin.id]);
      }
    }
    const nonadminFactor = await f.enroll(ordinary.session);
    const ordinaryChallenge = await f.challenge(
      ordinary.session,
      nonadminFactor,
    );
    const foreignChallenge = await f.challenge(admin.session, factor);
    ensure(
      ordinaryChallenge.status === 200 &&
        ordinaryChallenge.data.id &&
        foreignChallenge.status === 200 &&
        foreignChallenge.data.id,
      "both cross-user challenge controls genuinely issued",
    );
    const crossedChallenge = await f.verify(
      ordinary.session,
      nonadminFactor,
      foreignChallenge.data.id,
      totp(nonadminFactor.totp.secret),
    );
    ensure(
      crossedChallenge.status >= 400 && crossedChallenge.status < 500,
      "own factor cannot consume another user's challenge",
    );
    provider.crossUserChallengeHttp = crossedChallenge.status;
    const nonadmin = await f.verify(
      ordinary.session,
      nonadminFactor,
      ordinaryChallenge.data.id,
      totp(nonadminFactor.totp.secret),
    );
    ensure(
      nonadmin.status === 200 && claims(nonadmin.data).aal === "aal2",
      "ordinary MFA positive provider control",
    );
    denied(await f.rpc(nonadmin.data, "admin_landing"));
    checks.push(
      "independent AAL1 and ordinary AAL2 denied",
      "live inactive/deleted membership and email revocation",
    );
    if (!options.hostedTarget) {
      const recovery = await f.request("/auth/v1/recover", {
        body: { email: admin.email },
      });
      ensure(recovery.status === 200, "ordinary provider recovery request");
      const recoverySession = await f.request("/auth/v1/verify", {
        body: {
          type: "recovery",
          email: admin.email,
          token: await f.mailCode(admin, "recovery"),
        },
      });
      ensure(recoverySession.status === 200, "genuine recovery confirmation");
      f.remember(recoverySession.data);
      denied(await f.rpc(recoverySession.data, "admin_landing"));
      ensure(
        (
          await f.request("/auth/v1/user", {
            token: recoverySession.data.access_token,
          })
        ).data.factors.some(
          (x) => x.id === factor.id && x.status === "verified",
        ),
        "recovery preserves verified factor",
      );
      const recoveredPassword = admin.password + "Revised7";
      f.secrets.push(recoveredPassword);
      const passwordUpdate = await f.request("/auth/v1/user", {
        token: recoverySession.data.access_token,
        method: "PUT",
        body: { password: recoveredPassword },
      });
      ensure(
        passwordUpdate.status === 200 ||
          (passwordUpdate.status === 401 &&
            passwordUpdate.data?.error_code === "insufficient_aal"),
        "recovery password update succeeds or requires stronger provider assurance",
      );
      provider.recoveryPasswordUpdateHttp = passwordUpdate.status;
      provider.recoveryPasswordRequiresAal2 = passwordUpdate.status === 401;
      if (passwordUpdate.status === 200) admin.password = recoveredPassword;
      checks.push(
        "recovery session cannot authorize admin or erase its factor",
      );
    } else
      pending.push(
        "MFA recovery session, password update and factor persistence require email provider",
      );
    const postRecovery = await f.login(admin);
    ensure(
      claims(postRecovery).aal === "aal1",
      "post-recovery password login remains AAL1",
    );
    denied(await f.rpc(postRecovery, "admin_landing"));
    const elevated = await f.verify(
      postRecovery,
      factor,
      (await f.challenge(postRecovery, factor)).data.id,
      await nextTotp(factor.totp.secret),
    );
    ensure(elevated.status === 200, "subsequent login challenge");
    const refreshed = await f.request(
      "/auth/v1/token?grant_type=refresh_token",
      { body: { refresh_token: elevated.data.refresh_token } },
    );
    ensure(refreshed.status === 200, "MFA session refresh");
    f.remember(refreshed.data);
    ensure(
      (await f.rpc(refreshed.data, "admin_landing")).status === 200,
      "refreshed AAL2 access",
    );
    const removed = await f.request(`/auth/v1/factors/${factor.id}`, {
      method: "DELETE",
      token: refreshed.data.access_token,
    });
    ensure(removed.status === 200, "test-only provider factor removal");
    ensure(
      claims(refreshed.data).aal === "aal2",
      "old bearer still claims AAL2",
    );
    denied(await f.rpc(refreshed.data, "admin_landing"));
    provider.removedFactorOldToken = "denied";
    checks.push("refresh and removed-factor old-AAL2 denial");
    const logout = await f.request("/auth/v1/logout?scope=local", {
      method: "POST",
      token: admin.session.access_token,
    });
    // Revoked factor may already have removed the session. Record the provider result.
    provider.logoutAfterFactorRemovalHttp = logout.status;
    denied(await f.rpc(admin.session, "admin_landing"));
    return { pending, checks, provider, events: f.events, passed: true };
  } catch (error) {
    const reason = error.message?.startsWith("Admin acceptance:")
      ? error.message
      : "Admin acceptance: unexpected test failure";
    // Fixed request paths/status/codes only; never response bodies, credentials,
    // factor/challenge identifiers, mail contents or underlying provider errors.
    throw new Error(
      `${reason}; completed ${checks.length} groups; recent requests ${JSON.stringify(f.events.slice(-8))}`,
    );
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets.filter(Boolean));
    f.secrets.length = 0;
  }
}
