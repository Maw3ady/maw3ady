import assert from "node:assert/strict";
import { createHash } from "node:crypto";

export const persistentProject = "jaqeqcybxbknzmnlvfhu";
// The one project created under the 2026-11-12 approval. A replacement needs
// a new reviewed authorization, never a permissive environment override.
export const isolatedProject = "twfstqbwffpmdelckyvy";
export const acceptanceOrganization = "uvgllpppsdewybxirula";
const authorized = new WeakSet();
const connections = new WeakMap();
const digest = (value) => createHash("sha256").update(value).digest("hex");
const operations = ["migrate", "fixtures", "application", "storage-cleanup"];

// This module has no environment discovery, network access, or default target.
// An explicit provisioner receipt and separate credentials are always required.
export function authorizeHostedTarget(manifest, credentials, now = Date.now()) {
  assert(manifest?.version === 1, "Hosted acceptance manifest required");
  assert.equal(manifest.purpose, "maw3ady-hosted-booking-acceptance");
  assert.equal(
    manifest.approved,
    true,
    "Explicit provisioning approval required",
  );
  assert.match(manifest.projectRef ?? "", /^[a-z]{20}$/);
  assert.notEqual(
    manifest.projectRef,
    persistentProject,
    "Persistent project is forbidden",
  );
  assert.equal(
    manifest.projectRef,
    isolatedProject,
    "Only the exact approved isolated project is allowed",
  );
  assert.equal(manifest.organizationId, acceptanceOrganization);
  assert.equal(manifest.projectName, "maw3ady-booking-acceptance-20261112");
  assert.equal(manifest.region, "eu-west-1");
  assert.equal(manifest.kind, "fresh-project");
  assert.match(manifest.nonce ?? "", /^[a-f0-9]{48}$/);
  assert.deepEqual(manifest.operations, operations);
  const created = Date.parse(manifest.createdAt),
    expires = Date.parse(manifest.expiresAt);
  assert(Number.isFinite(created) && Number.isFinite(expires));
  assert(
    created <= now && now < expires && expires - created <= 86400000,
    "Acceptance approval expired or invalid",
  );
  const apiUrl = `https://${manifest.projectRef}.supabase.co`;
  assert.equal(credentials.apiUrl, apiUrl, "API target differs from approval");
  assert(
    credentials.publishableKey?.startsWith("sb_publishable_"),
    "Modern publishable key required",
  );
  assert(
    credentials.secretKey?.startsWith("sb_secret_"),
    "Modern server key required",
  );
  assert.equal(
    digest(credentials.publishableKey),
    manifest.publishableKeySha256,
    "Publishable key differs from provisioner receipt",
  );
  assert.equal(
    digest(credentials.secretKey),
    manifest.secretKeySha256,
    "Server key differs from provisioner receipt",
  );
  if (credentials.databaseCa !== undefined) {
    assert(
      credentials.databaseCa.startsWith("-----BEGIN CERTIFICATE-----") &&
        !credentials.databaseCa.includes("PRIVATE KEY"),
    );
    assert.equal(
      digest(credentials.databaseCa),
      manifest.databaseCaSha256,
      "Database trust anchor differs from receipt",
    );
  }
  let db;
  try {
    db = new URL(credentials.databaseUrl);
  } catch {
    throw new Error("Invalid isolated database URL (credential suppressed)");
  }
  assert.equal(db.protocol, "postgresql:");
  assert(
    !db.search && !db.hash && db.password && db.pathname === "/postgres",
    "Exact database endpoint required",
  );
  assert.equal(
    db.port || "5432",
    "5432",
    "Session connection required; transaction pooling forbidden",
  );
  const direct =
    db.hostname === `db.${manifest.projectRef}.supabase.co` &&
    decodeURIComponent(db.username) === "postgres";
  const pooler =
    /^aws-[0-9]+-eu-west-1\.pooler\.supabase\.com$/.test(db.hostname) &&
    decodeURIComponent(db.username) === `postgres.${manifest.projectRef}`;
  assert(
    direct || pooler,
    "Database endpoint is not bound to isolated project",
  );
  assert(
    !credentials.databaseUrl.includes(persistentProject),
    "Persistent database is forbidden",
  );
  assert.equal(db.hostname, manifest.databaseHost);
  assert.equal(decodeURIComponent(db.username), manifest.databaseUser);
  const target = Object.freeze({
    manifest: Object.freeze({
      ...structuredClone(manifest),
      operations: Object.freeze([...operations]),
    }),
    credentials: Object.freeze({ ...credentials }),
    apiUrl,
    appUrl: "http://127.0.0.1:3000",
    expires,
  });
  authorized.add(target);
  return target;
}

export function assertHostedTarget(
  target,
  operation = "fixtures",
  now = Date.now(),
) {
  assert(authorized.has(target), "Guarded isolated target capability required");
  assert.notEqual(target.manifest.projectRef, persistentProject);
  assert(operations.includes(operation), "Unknown acceptance operation");
  assert(now < target.expires, "Acceptance approval expired");
  return target;
}

export function assertHostedOptions(options, operation = "fixtures") {
  const target = assertHostedTarget(options.hostedTarget, operation);
  if (options.connect !== undefined)
    assertHostedConnect(target, options.connect);
  assert.equal(options.apiUrl, target.apiUrl);
  assert.equal(options.appUrl, target.appUrl);
  assert(
    options.anonKey === target.credentials.publishableKey,
    "Fixture publishable credential mismatch",
  );
  if (options.serviceRoleKey !== undefined)
    assert(
      options.serviceRoleKey === target.credentials.secretKey,
      "Fixture server credential mismatch",
    );
  return target;
}

export function databaseOptions(target) {
  assertHostedTarget(target);
  const url = new URL(target.credentials.databaseUrl);
  return {
    host: url.hostname,
    port: 5432,
    database: "postgres",
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    ssl: {
      rejectUnauthorized: true,
      ...(target.credentials.databaseCa
        ? { ca: target.credentials.databaseCa }
        : {}),
    },
    connectionTimeoutMillis: 15000,
    application_name:
      "maw3ady-acceptance-" + target.manifest.nonce.slice(0, 12),
  };
}

export function guardedConnect(target, makeClient) {
  assertHostedTarget(target);
  const failures = [];
  const connect = async () => {
    assertHostedTarget(target);
    const client = makeClient(databaseOptions(target));
    // pg emits idle-socket failures outside query promises. Retain a sanitized
    // failure instead of crashing the process and bypassing owned cleanup.
    client.on?.("error", (error) => {
      failures.push({
        code: /^[A-Z0-9]{5}$/.test(error?.code ?? "") ? error.code : null,
        message: "Hosted SQL connection failed outside a query",
      });
    });
    await client.connect();
    const query = client.query.bind(client);
    client.query = (...args) => {
      // ROLLBACK is the only SQL permitted after a lease expires. It cannot
      // introduce effects and must remain available to release owned locks.
      if (!(
        typeof args[0] === "string" && /^\s*rollback\s*;?\s*$/i.test(args[0])
      ))
        assertHostedTarget(target);
      return query(...args);
    };
    return client;
  };
  connect.failures = () => failures.map((failure) => ({ ...failure }));
  connect.assertHealthy = () =>
    assert.equal(failures.length, 0, "Hosted SQL connection failure retained");
  connections.set(connect, target);
  return connect;
}

export function assertHostedConnect(target, connect) {
  assertHostedTarget(target);
  assert(
    connections.get(connect) === target,
    "Database connector must belong to this exact isolated target",
  );
}

export function guardedHostedFetch(target, transport = fetch) {
  assertHostedTarget(target);
  return (input, init = {}) => {
    assertHostedTarget(target);
    let url;
    try {
      url = new URL(input instanceof Request ? input.url : input);
    } catch {
      throw new Error("Invalid acceptance HTTP destination (input suppressed)");
    }
    assert(
      [target.apiUrl, target.appUrl].includes(url.origin),
      "Acceptance HTTP destination is outside the owned target",
    );
    assert(!url.username && !url.password && !url.hash);
    const redirect =
      init.redirect ?? (input instanceof Request ? input.redirect : undefined);
    // Manual responses let receipt/action tests inspect 303 locations without
    // following them. Every subsequent request must pass this same target guard.
    return transport(input, {
      ...init,
      redirect: redirect === "manual" ? "manual" : "error",
    });
  };
}

export async function hostedRequest(
  target,
  route,
  options = {},
  transport = fetch,
) {
  assertHostedTarget(target);
  assert(
    typeof route === "string" &&
      route.startsWith("/") &&
      !route.startsWith("//"),
  );
  const url = new URL(route, target.apiUrl);
  assert.equal(url.origin, target.apiUrl, "Cross-project request forbidden");
  assert(!url.username && !url.password && !url.hash);
  return transport(url.href, {
    ...options,
    redirect: "error",
    signal: options.signal ?? AbortSignal.timeout(15000),
  });
}
