import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("stops the actual diagnostic lane, retains protection and disposes only the bound target", async () => {
  const result = await promisify(execFile)(
    process.execPath,
    ["tests/hosted-booking/diagnostic.selftest.mjs"],
    { windowsHide: true, timeout: 15000 },
  );
  expect(result.stdout).toContain("diagnostic-only offline checks passed");
}, 20000);
