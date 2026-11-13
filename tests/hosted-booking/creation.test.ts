import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("normalizes creation responses and binds ownership without cross-system chronology", async () => {
  const result = await promisify(execFile)(
    process.execPath,
    ["tests/hosted-booking/creation.selftest.mjs"],
    { windowsHide: true, timeout: 15000 },
  );
  expect(result.stdout).toContain("creation setup offline checks passed");
}, 20000);
