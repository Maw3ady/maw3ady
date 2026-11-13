import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("restores exact scheduler state after connection failure and rejects altered reusable fixtures", async () => {
  const result = await promisify(execFile)(
    process.execPath,
    ["tests/hosted-booking/recovery.selftest.mjs"],
    { windowsHide: true, timeout: 15000 },
  );
  expect(result.stdout).toContain(
    "scheduler failure recovery and exact fixture reuse boundaries passed",
  );
}, 20000);
