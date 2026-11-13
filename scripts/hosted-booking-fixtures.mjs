import assert from "node:assert/strict";
import {
  assertHostedTarget,
  assertHostedConnect,
  hostedRequest,
} from "./hosted-booking-target.mjs";

// Every privileged Auth operation is limited to actors created by this run.
// Password login, refresh and TOTP remain actual provider requests in the suites.
export function hostedFixtureProvider(target, connect, record) {
  assertHostedTarget(target);
  assertHostedConnect(target, connect);
  const actors = new Map();
  const secrets = new Set([
    target.credentials.secretKey,
    target.credentials.publishableKey,
  ]);
  async function admin(route, method, body) {
    assertHostedTarget(target);
    const response = await hostedRequest(target, "/auth/v1/admin/" + route, {
      method,
      headers: {
        apikey: target.credentials.secretKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    assert(
      [200, 201].includes(response.status),
      `Owned Auth fixture request failed: HTTP ${response.status}`,
    );
    return response.json();
  }
  async function provisionFixtureAccount(
    actor,
    { confirmed = true, userMetadata } = {},
  ) {
    assertHostedTarget(target);
    assert(
      /^fictional-[a-z-]+[a-f0-9-]+@example\.test$/.test(actor.email),
      "Fictional owned address required",
    );
    assert(typeof actor.password === "string" && actor.password.length >= 12);
    secrets.add(actor.password);
    await record({
      operation: "create-preconfirmed-fixture",
      phase: "intent",
      emailAcceptance: false,
    });
    const result = await admin("users", "POST", {
      email: actor.email,
      password: actor.password,
      email_confirm: confirmed,
      user_metadata: userMetadata ?? {
        role: "owner",
        is_admin: true,
        permissions: { all: true },
      },
    });
    const user = result.user ?? result;
    assert(/^[a-f0-9-]{36}$/.test(user.id));
    assert.equal(user.email, actor.email);
    assert.equal(Boolean(user.email_confirmed_at), confirmed);
    actors.set(user.id, actor.email);
    await record({
      operation: "create-preconfirmed-fixture",
      phase: "completed",
      userId: user.id,
      confirmed,
      emailAcceptance: false,
    });
    return user.id;
  }
  async function prepareProviderUser(actor, operation) {
    assertHostedTarget(target);
    assert.equal(
      actors.get(actor.id),
      actor.email,
      "Only this run's provider fixture is mutable",
    );
    assert(["ban", "unban", "soft_delete"].includes(operation));
    const db = await connect();
    let used = false,
      closed = false;
    const close = async () => {
      if (!closed) {
        closed = true;
        await db.end();
      }
    };
    return {
      close,
      apply: async () => {
        assertHostedTarget(target);
        assert(!used && !closed, "Prepared provider fixture is single-use");
        used = true;
        assert.equal(
          (
            await db.query("select email from auth.users where id=$1", [
              actor.id,
            ])
          ).rows[0]?.email,
          actor.email,
        );
        await record({ operation, phase: "intent", userId: actor.id });
        await admin(
          "users/" + actor.id,
          operation === "soft_delete" ? "DELETE" : "PUT",
          operation === "soft_delete"
            ? { should_soft_delete: true }
            : { ban_duration: operation === "ban" ? "24h" : "none" },
        );
        await record({ operation, phase: "completed", userId: actor.id });
      },
    };
  }
  return {
    secrets,
    provisionFixtureAccount,
    prepareProviderUser,
    async providerUser(actor, operation) {
      const pending = await prepareProviderUser(actor, operation);
      try {
        await pending.apply();
      } finally {
        await pending.close();
      }
    },
  };
}
