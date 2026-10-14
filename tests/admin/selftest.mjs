import assert from "node:assert/strict";
import { totp } from "./totp.mjs";
import { adminFixture } from "./acceptance.mjs";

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
console.log(
  "Admin acceptance selftest: six RFC TOTP vectors and unsafe endpoint rejection passed.",
);
