// Persistent-project checks: reads only. No SQL, Auth mutations, fixtures or cleanup.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

if (existsSync(".env.local")) loadEnvFile(".env.local");
const ref = "jaqeqcybxbknzmnlvfhu";
const url = process.env.MAW3ADY_SUPABASE_URL;
const key = process.env.MAW3ADY_SUPABASE_ANON_KEY;
assert.equal(url, `https://${ref}.supabase.co`, "Unexpected hosted target");
assert.ok(key, "Missing publishable key");
if (!key.startsWith("sb_publishable_")) {
  const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url"));
  assert.equal(payload.role, "anon", "Ordinary client must not be privileged");
}
const checks = [];
async function read(name, path, body, expectedStatus, expectedCode) {
  // POST is restricted to the three implemented read-only public RPCs.
  if (body !== undefined)
    assert.ok(
      [
        "/rest/v1/rpc/public_shop_booking_profile",
        "/rest/v1/rpc/public_booking_services",
        "/rest/v1/rpc/bookable_availability",
      ].includes(path),
    );
  const response = await fetch(url + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  assert.equal(response.status, expectedStatus, `${name}: HTTP status`);
  if (expectedCode)
    assert.equal(result.code, expectedCode, `${name}: SQL code`);
  checks.push({
    name,
    status: response.status,
    ...(expectedCode && { code: expectedCode }),
  });
  return result;
}

const settings = await read(
  "Auth settings reachable",
  "/auth/v1/settings",
  undefined,
  200,
);
assert.equal(settings.disable_signup, false);
assert.equal(settings.mailer_autoconfirm, false);
assert.equal(settings.external.email, true);
assert.equal(settings.external.phone, false);
assert.equal(settings.external.anonymous_users, false);
await read(
  "Public profile validates input",
  "/rest/v1/rpc/public_shop_booking_profile",
  { input: {} },
  400,
  "PT400",
);
await read(
  "Unpublished or absent shop stays unavailable",
  "/rest/v1/rpc/public_shop_booking_profile",
  {
    input: {
      city_slug: "verification-missing",
      shop_slug: "verification-missing",
    },
  },
  404,
  "PT404",
);
await read(
  "Public service page validates input",
  "/rest/v1/rpc/public_booking_services",
  { input: {} },
  400,
  "PT400",
);
await read(
  "Public availability validates input",
  "/rest/v1/rpc/bookable_availability",
  { input: {} },
  400,
  "PT400",
);
for (const table of [
  "appointments",
  "staff_weekly_hours",
  "staff_time_off",
  "resource_unavailability",
  "appointment_resources",
  "user_profiles",
])
  await read(
    `Anonymous ${table} access denied`,
    `/rest/v1/${table}?select=*&limit=0`,
    undefined,
    401,
    "42501",
  );
for (const rpc of ["admin_access_state", "customer_booking_profile"])
  await read(
    `Anonymous ${rpc} access denied`,
    `/rest/v1/rpc/${rpc}`,
    undefined,
    401,
    "42501",
  );

const options = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  global: {
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      }),
  },
};
const ordinary = createClient(url, key, options);
const visible = await ordinary.storage.listBuckets();
assert.equal(visible.error, null, "Anonymous bucket listing request failed");
assert.deepEqual(
  visible.data,
  [],
  "Anonymous client must not discover private buckets",
);
checks.push({
  name: "Private receipt bucket hidden from anonymous client",
  passed: true,
});

const serverKey = process.env.MAW3ADY_SUPABASE_SERVICE_ROLE_KEY;
assert.ok(serverKey, "Server-only Storage key is not configured");
const storage = createClient(url, serverKey, options);
const bucket = await storage.storage.getBucket("deposit-receipts");
assert.equal(bucket.error, null, "Server-only bucket metadata request failed");
assert.equal(bucket.data.public, false);
assert.equal(Number(bucket.data.file_size_limit), 5242880);
assert.deepEqual([...bucket.data.allowed_mime_types].sort(), [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
checks.push({
  name: "Server Storage connection and private bucket limits",
  passed: true,
});

console.log(
  JSON.stringify(
    {
      project: ref,
      mode: "read-only persistent hosted checks",
      checks,
      limitations: [
        "No signups, login sessions, emails, uploads, bookings, fixture writes or cleanup were performed.",
        "Positive actor/RLS, concurrency, lifecycle and full browser acceptance require an isolated test target.",
        "This is not a clock-readiness or production-readiness pass.",
      ],
    },
    null,
    2,
  ),
);
