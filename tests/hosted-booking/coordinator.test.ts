import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, it } from "vitest";

it("integrates creation, setup, terminal diagnostics and guarded disposal offline", async () => {
  const result = await promisify(execFile)(
    process.execPath,
    [
      "--experimental-websocket",
      "tests/hosted-booking/coordinator.selftest.mjs",
    ],
    { windowsHide: true, timeout: 30000 },
  );
  expect(result.stdout).toContain("coordinatorOfflineChecksPassed");
}, 35000);
