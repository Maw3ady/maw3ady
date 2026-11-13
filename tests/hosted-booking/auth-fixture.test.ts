import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("exercises hosted fixture login and rejects issuer/expiry mismatches with offline transports", async () => {
  const result = await promisify(execFile)(
    process.execPath,
    ["tests/admin/selftest.mjs"],
    { windowsHide: true, timeout: 15000 },
  );
  expect(result.stdout).toContain(
    "hosted login issuer/lifetime boundaries passed",
  );
}, 20000);
