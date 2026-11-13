import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { adminFixture } from "../admin/acceptance.mjs";
import { claims } from "../owner-staff/api.mjs";
import { ok } from "../services/api.mjs";

// This lane uses provider-issued, unchanged tokens against the new customer
// setup/read boundary. It never changes JWT bytes, Auth configuration or clocks.
export async function run(options) {
  const f = await adminFixture(options);
  const pending = [];
  const checks = [],
    denials = [];
  let stage = "genuine password positive control";
  const check = (message) => {
    checks.push(message);
    console.log(`Booking Auth: ${message}`);
  };
  const input = () => ({
    request_id: randomUUID(),
    expected_version: null,
    full_name: "Fictional Booking Auth Customer",
    phone: "+96170000000",
  });
  const read = (session) => f.rpc(session, "customer_booking_profile");
  const write = (session, command) =>
    f.rpc(session, "customer_booking_profile_command", { input: command });
  async function snapshot(userId) {
    const result = {};
    for (const [relation, field] of [
      ["public.customers", "user_id"],
      ["maw3ady_private.booking_identity_history", "actor_user_id"],
      ["maw3ady_private.booking_identity_receipts", "actor_user_id"],
    ])
      result[relation] = (
        await f.db.query(
          `select to_jsonb(t) value from ${relation} t where ${field}=$1 order by to_jsonb(t)::text`,
          [userId],
        )
      ).rows;
    return result;
  }
  async function live(session) {
    assert(
      (
        await f.db.query(
          "select extract(epoch from clock_timestamp()) < $1 live",
          [claims(session).exp],
        )
      ).rows[0].live,
      "non-expiry case must use an unexpired provider token",
    );
  }
  async function denied(actor, session, original, label, expired = false) {
    const bearer = session?.access_token,
      before = await snapshot(actor.id);
    if (session && !expired) await live(session);
    for (const [operation, invoke] of [
      ["read", () => read(session)],
      [
        "new mutation",
        () =>
          write(session, {
            ...original,
            request_id: randomUUID(),
            expected_version: 1,
            full_name: "Fictional Denied Profile Change",
          }),
      ],
      ["original setup or exact replay", () => write(session, original)],
    ]) {
      const result = await invoke();
      assert.equal(result.status, 401, `${label} ${operation} denies`);
      if (session && !expired) {
        assert.equal(result.data?.code, "PT401");
        assert.equal(result.data?.message, "not_authorized");
        assert.equal(result.data?.details, null);
        assert.equal(result.data?.hint, null);
      } else if (expired)
        assert(
          ["PGRST301", "PGRST303", "PT401"].includes(result.data?.code),
          "expired genuine JWT denies at the gateway or current SQL guard",
        );
      assert(!Object.hasOwn(result.data ?? {}, "customer"));
      assert(!Object.hasOwn(result.data ?? {}, "customer_id"));
      denials.push({
        label,
        operation,
        status: result.status,
        code: result.data?.code,
      });
    }
    assert.equal(session?.access_token, bearer, "provider bearer unchanged");
    assert.deepEqual(
      await snapshot(actor.id),
      before,
      `${label} leaves no profile, history or receipt effect`,
    );
  }
  async function profile(actor, command) {
    const receipt = ok(
        await write(actor.session, command),
        "password customer setup",
      ),
      result = ok(await read(actor.session), "password customer read");
    assert.equal(result.customer.id, receipt.customer_id);
    assert.equal(result.customer.version, 1);
    assert.equal(result.customer.full_name, command.full_name);
    assert.equal(result.customer.phone, command.phone);
    assert.equal(receipt.replayed, false);
    return receipt;
  }
  try {
    // Start this real expiry clock first; other independent credential cases use
    // the waiting interval without shortening the provider's issued lifetime.
    const expiring = await f.account(),
      expiringInput = input(),
      expiringReceipt = await profile(expiring, expiringInput),
      expiryToken = expiring.session,
      expiryClaims = claims(expiryToken);
    assert(expiryClaims.exp - expiryClaims.iat > 0);
    assert(
      expiryClaims.exp - expiryClaims.iat <= 125,
      "this bounded acceptance lane requires the existing 120-second fixture JWT lifetime",
    );

    let actor, receipt;
    const original = input();
    if (options.hostedTarget) {
      actor = await f.account();
      receipt = await profile(actor, original);
      pending.push(
        "public signup, email confirmation and confirmation-only session denials",
      );
    } else {
      stage = "unverified signup and genuine confirmation-only session";
      actor = {
        email: `fictional-booking-auth-${randomUUID()}@example.test`,
        password: `Fixture!9${randomUUID()}`,
      };
      f.secrets.push(actor.password);
      const signup = ok(
        await f.request("/auth/v1/signup", { body: actor }),
        "fictional signup",
      );
      assert(
        signup.id && !signup.access_token,
        "unverified signup issues no session",
      );
      actor.id = signup.id;
      const login = await f.request("/auth/v1/token?grant_type=password", {
        body: { email: actor.email, password: actor.password },
      });
      assert(
        login.status >= 400 && !login.data?.access_token,
        "unverified email cannot acquire a password token",
      );
      await denied(
        actor,
        null,
        original,
        "unverified account has no authenticated authority",
      );
      const confirmation = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "signup",
              email: actor.email,
              token: await f.mailCode(actor),
            },
          }),
          "genuine confirmation OTP",
        ),
      );
      assert(
        claims(confirmation).amr.some((method) => method.method === "otp"),
      );
      assert(
        !claims(confirmation).amr.some(
          (method) => method.method === "password",
        ),
      );
      await denied(actor, confirmation, original, "confirmation OTP only");
      actor.session = await f.login(actor);
      receipt = await profile(actor, original);
      await denied(
        actor,
        confirmation,
        original,
        "confirmation OTP cannot replay password setup",
      );
      check(
        "unverified signup cannot obtain a password session; genuine confirmation-only token denies new customer read/setup and cannot replay a later password-authorized receipt",
      );
    }

    stage = "scoped restored live Auth facts with unchanged password token";
    const session = actor.session,
      claim = claims(session),
      facts = async () =>
        (
          await f.db.query(
            "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
            [actor.id, claim.session_id],
          )
        ).rows[0],
      saved = await facts();
    assert(saved?.confirmed && saved.email === actor.email);
    // These narrowly scoped, finally-restored fixture adjustments are the same
    // existing mechanism used by tests/availability/api.mjs for managed facts.
    try {
      assert.equal(
        (
          await f.db.query(
            "update auth.users set email_confirmed_at=null where id=$1 and email=$2",
            [actor.id, actor.email],
          )
        ).rowCount,
        1,
      );
      await denied(
        actor,
        session,
        original,
        "email confirmation removed after issue",
      );
    } finally {
      assert.equal(
        (
          await f.db.query(
            "update auth.users set email_confirmed_at=$2 where id=$1 and email=$3",
            [actor.id, saved.confirmed, actor.email],
          )
        ).rowCount,
        1,
      );
    }
    try {
      assert.equal(
        (
          await f.db.query(
            "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1 and user_id=$2",
            [claim.session_id, actor.id],
          )
        ).rowCount,
        1,
      );
      await denied(
        actor,
        session,
        original,
        "current session not_after elapsed",
      );
    } finally {
      assert.equal(
        (
          await f.db.query(
            "update auth.sessions set not_after=$3 where id=$1 and user_id=$2",
            [claim.session_id, actor.id, saved.not_after],
          )
        ).rowCount,
        1,
      );
    }
    assert.deepEqual(
      await facts(),
      saved,
      "exact original Auth facts restored",
    );
    assert.deepEqual(
      ok(await write(session, original), "replay after scoped restoration"),
      { ...receipt, replayed: true },
    );
    check(
      "unchanged genuine password JWT denies read/new setup/exact replay after current email-unconfirmation and not_after; exact scoped Auth facts restore and authorized replay recovers",
    );

    if (options.hostedTarget)
      pending.push("recovery and refreshed recovery OTP-only denials");
    else {
      stage = "genuine recovery and refreshed recovery sessions";
      assert.equal(
        (await f.request("/auth/v1/recover", { body: { email: actor.email } }))
          .status,
        200,
      );
      const recovery = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: actor.email,
              token: await f.mailCode(actor, "recovery"),
            },
          }),
          "genuine recovery verification",
        ),
      );
      const refreshedRecovery = f.remember(
        ok(
          await f.request("/auth/v1/token?grant_type=refresh_token", {
            body: { refresh_token: recovery.refresh_token },
          }),
          "genuine recovery refresh",
        ),
      );
      for (const [label, token] of [
        ["recovery", recovery],
        ["refreshed recovery", refreshedRecovery],
      ]) {
        assert(claims(token).amr.some((method) => method.method === "otp"));
        assert(
          !claims(token).amr.some((method) => method.method === "password"),
        );
        await denied(actor, token, original, label);
      }
      check(
        "genuine recovery and provider-refreshed recovery remain OTP-only and deny new customer read/setup plus exact prior receipt replay",
      );
    }

    stage = "provider local logout preserves independent genuine session";
    actor.session = await f.login(actor);
    const revoked = actor.session,
      independent = await f.login(actor);
    assert.notEqual(claims(revoked).session_id, claims(independent).session_id);
    assert.equal(
      (
        await f.request("/auth/v1/logout?scope=local", {
          token: revoked.access_token,
          method: "POST",
        })
      ).status,
      204,
    );
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from auth.sessions where id=$1 and user_id=$2",
          [claims(revoked).session_id, actor.id],
        )
      ).rows[0].n,
      0,
    );
    await denied(actor, revoked, original, "provider-revoked session");
    assert.equal(
      ok(await read(independent), "independent session after local logout")
        .customer.id,
      receipt.customer_id,
    );
    assert.deepEqual(
      ok(await write(independent, original), "independent exact replay"),
      { ...receipt, replayed: true },
    );
    check(
      "provider local logout revokes only that session; its unchanged token denies new boundaries and replay while a separately issued session retains read/replay authority",
    );

    stage = "natural expiry of unchanged provider-issued JWT";
    const waitingAt = Date.now(),
      until = waitingAt + 130000;
    let lastNotice = 0;
    while (
      !(
        await f.db.query(
          "select extract(epoch from clock_timestamp()) >= $1 expired",
          [expiryClaims.exp],
        )
      ).rows[0].expired
    ) {
      assert(
        Date.now() < until,
        "genuine fixture JWT did not reach its natural expiry",
      );
      if (Date.now() - lastNotice >= 30000) {
        console.log(
          "Booking Auth: observing the original provider JWT's natural expiry",
        );
        lastNotice = Date.now();
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    await denied(
      expiring,
      expiryToken,
      expiringInput,
      "natural genuine JWT expiry",
      true,
    );
    expiring.session = await f.login(expiring);
    assert.equal(
      ok(await read(expiring.session), "new password session after expiry")
        .customer.id,
      expiringReceipt.customer_id,
    );
    assert.deepEqual(
      ok(
        await write(expiring.session, expiringInput),
        "authorized replay after old JWT expiry",
      ),
      { ...expiringReceipt, replayed: true },
    );
    check(
      "unchanged provider JWT naturally expires against database UTC; the new read/setup/replay boundaries deny without effects, and a new genuine password session recovers the exact original receipt",
    );
    return {
      checks,
      pending,
      denials,
      events: f.events,
      expiry: {
        issued_lifetime_seconds: expiryClaims.exp - expiryClaims.iat,
        observed_wait_ms: Date.now() - waitingAt,
        token_unchanged: true,
      },
      coverage: {
        directly_exercised: [
          "customer_booking_profile",
          "customer_booking_profile_command",
        ],
        shared_guard_reuse:
          "Other ordinary booking reads and commands call maw3ady_private.booking_actor -> maw3ady_private.preview_actor. Their actor/tenant roles and post-wait timing are separately exercised by booking/api.mjs and database race lanes; these token cases do not claim a direct rerun of every RPC.",
        unverified: options.hostedTarget
          ? "Email-delivery cases pending; preconfirmed actors are setup only."
          : "The real provider refuses a password token until verification; anonymous denials are separate from the unchanged-token post-email-unconfirmation case.",
        auth_fixture_restoration:
          "Only the disposable actor's email_confirmed_at and one matching session's not_after are changed and exactly restored in finally, following tests/availability/api.mjs.",
      },
      at: new Date().toISOString(),
    };
  } catch (error) {
    const diagnostic = f.secrets
      .filter(Boolean)
      .reduce(
        (message, secret) => message.replaceAll(secret, "[redacted]"),
        error instanceof Error ? error.message : "unknown",
      );
    await fs
      .writeFile(
        path.join(options.artifactDir, "booking-auth-first-failure.json"),
        JSON.stringify(
          { stage, checks, denials, events: f.events, diagnostic },
          null,
          2,
        ),
        { flag: "wx" },
      )
      .catch(() => {});
    throw new Error(
      `Booking Auth failed at ${stage}; ${error instanceof Error ? error.name : "unknown"}`,
    );
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
