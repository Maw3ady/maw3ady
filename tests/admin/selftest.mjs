import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { totp } from "./totp.mjs";
import { adminFixture } from "./acceptance.mjs";
import {
  authorizeHostedTarget,
  guardedConnect,
  isolatedProject,
  acceptanceOrganization,
} from "../../scripts/hosted-booking-target.mjs";

// Published RFC 6238 SHA-1 vectors, reduced to six digits; no real enrollment.
const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
for (const [seconds, expected] of [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
])
  assert.equal(totp(secret, seconds * 1000), expected);
assert.throws(() => totp("not!base32"));
let connected = false;
for (const apiUrl of [
  "https://remote.invalid",
  "http://localhost:55421",
  "http://127.0.0.1:55421?token=fake",
  "http://user:fake@127.0.0.1:55421",
]) {
  await assert.rejects(
    adminFixture({
      apiUrl,
      mailUrl: "http://127.0.0.1:55424",
      appUrl: "http://127.0.0.1:55425",
      anonKey: "FICTIONAL",
      connect: () => {
        connected = true;
      },
    }),
  );
}
assert.equal(connected, false);

// Offline transport double only; this does not count as genuine Auth evidence.
// Exercise the same hosted login path that precedes the live application lanes.
const now = Date.now();
const credentials = {
  apiUrl: `https://${isolatedProject}.supabase.co`,
  publishableKey: "sb_publishable_" + "fictional".repeat(4),
  secretKey: "sb_secret_" + "fictional".repeat(4),
  databaseUrl: `postgresql://postgres:fictional@db.${isolatedProject}.supabase.co:5432/postgres`,
};
const hash = (value) => createHash("sha256").update(value).digest("hex");
const target = authorizeHostedTarget(
  {
    version: 1,
    purpose: "maw3ady-hosted-booking-acceptance",
    approved: true,
    projectRef: isolatedProject,
    organizationId: acceptanceOrganization,
    projectName: "maw3ady-booking-acceptance-20261112",
    region: "eu-west-1",
    kind: "fresh-project",
    nonce: "a".repeat(48),
    createdAt: new Date(now - 1000).toISOString(),
    expiresAt: new Date(now + 3600000).toISOString(),
    operations: ["migrate", "fixtures", "application", "storage-cleanup"],
    publishableKeySha256: hash(credentials.publishableKey),
    secretKeySha256: hash(credentials.secretKey),
    databaseHost: `db.${isolatedProject}.supabase.co`,
    databaseUser: "postgres",
  },
  credentials,
);
const connect = guardedConnect(target, () => ({
  async connect() {},
  async query() {
    return { rows: [{ seconds: 100.2 }] };
  },
  async end() {},
}));
const f = await adminFixture({
  hostedTarget: target,
  apiUrl: target.apiUrl,
  appUrl: target.appUrl,
  anonKey: credentials.publishableKey,
  connect,
});
const originalFetch = globalThis.fetch;
let iat = 100,
  lifetime = 120;
try {
  globalThis.fetch = async (url) => {
    assert.equal(url, target.apiUrl + "/auth/v1/token?grant_type=password");
    return new Response(
      JSON.stringify({
        access_token:
          "offline." +
          Buffer.from(JSON.stringify({ iat, exp: iat + lifetime })).toString(
            "base64url",
          ) +
          ".unsigned",
        refresh_token: "offline-fixture",
      }),
      { status: 200 },
    );
  };
  const user = {
    email: "fictional-offline@example.test",
    password: "offline-fixture",
  };
  await f.login(user);
  assert.equal(
    f.events.filter((e) => e.fixture === "provider-time-consistency").length,
    1,
  );
  iat = 98;
  await assert.rejects(f.login(user));
  iat = 100;
  lifetime = 121;
  await assert.rejects(f.login(user));

  // Reproduce the diagnostic loss in the real fixture wrapper, without any
  // provider/DB call. The public failure stays generic; its receipt is specific.
  let dispatches = 0;
  for (const [phase, dispatch] of [
    [
      "headers",
      async () => {
        throw new DOMException("PRIVATE timeout", "TimeoutError");
      },
    ],
    [
      "body",
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(new TypeError("PRIVATE body"));
            },
          }),
          { status: 503 },
        ),
    ],
    [
      "parse",
      async () => new Response("PRIVATE invalid JSON", { status: 503 }),
    ],
  ]) {
    globalThis.fetch = async () => {
      dispatches++;
      return dispatch();
    };
    await assert.rejects(
      f.request("/rest/v1/rpc/replace_owner_shop_hours", {
        body: { request_id: "fictional" },
      }),
      { message: "Admin acceptance: local HTTP request failed" },
    );
    const event = f.events.at(-1);
    assert.equal(event.phase, phase);
    assert.equal(event.dispatchCalls, 1);
    assert.equal(event.status, phase === "headers" ? null : 503);
    assert.equal(JSON.stringify(event).includes("PRIVATE"), false);
  }
  assert.equal(dispatches, 3);
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.deepEqual(await f.request("/rest/v1/rpc/replace_owner_shop_hours"), {
    status: 204,
    data: null,
  });
} finally {
  globalThis.fetch = originalFetch;
  await f.db.end();
}
console.log(
  "Admin acceptance selftest: RFC TOTP, unsafe endpoints and hosted login issuer/lifetime boundaries passed (offline doubles only).",
);
