import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import {
  captureScheduleDom,
  captureScheduleScreenshot,
} from "./capture-diagnostics.mjs";

// A bounded browser-only regression for evidence capture, without application,
// database, network requests or credentials. It exercises success and synthetic
// failure capture with distinct fictional sentinels and unchanged live controls.
const root = process.cwd(),
  output = path.resolve(process.argv[2] ?? "");
assert(
  output.startsWith(path.join(root, ".supabase") + path.sep),
  "Owned ignored evidence output required",
);
await fs.mkdir(output, { recursive: false });
const checks = [],
  artifacts = [];
const browser = await chromium.launch({ channel: "msedge", headless: true });
let result;
try {
  const context = await browser.newContext({
      viewport: { width: 640, height: 640 },
    }),
    page = await context.newPage();
  await page.route("**/*", (route) => route.abort());
  for (const phase of ["success", "failure"]) {
    const versions = [];
    for (const suffix of ["ONE", "TWO"]) {
      const reason = `FICTIONAL_REASON_${suffix}`,
        token = `FICTIONAL_TOKEN_${suffix}`,
        note = `FICTIONAL_NOTE_${suffix}`;
      await page.setContent(
        `<style>body{font:16px Arial;margin:24px}main{width:480px}label{display:block;margin-top:16px}input,textarea,[data-private]{box-sizing:border-box;width:460px;height:44px;padding:8px;border:1px solid #555}button{margin-top:16px}</style><main><h1>Private schedule capture: ${phase}</h1><label for="timeOff-reason">Private reason (optional)</label><input id="timeOff-reason" value="${reason}"><label for="notes">Private notes</label><textarea id="notes">${note}</textarea><input type="hidden" name="csrfToken" value="${token}"><label for="password">Credential</label><input id="password" type="password" value="${token}"><p data-private>${token}</p><button>Save schedule</button></main>`,
      );
      await page.locator("button").focus();
      const capture = async () => {
        const dom = await captureScheduleDom(page, [reason, token, note]);
        assert(dom.hasMain);
        for (const value of [reason, token, note])
          assert(
            !dom.dom.includes(value),
            "Captured DOM contains a private sentinel",
          );
        assert(
          dom.dom.includes("Private reason (optional)") &&
            dom.dom.includes("Save schedule"),
          "Safe labels remain inspectable",
        );
        const name = `${phase}-${suffix.toLowerCase()}`,
          png = await captureScheduleScreenshot(
            page,
            path.join(output, name + ".png"),
          );
        await fs.writeFile(path.join(output, name + ".html"), dom.dom, {
          flag: "wx",
        });
        assert.equal(
          await page.locator("#timeOff-reason").inputValue(),
          reason,
          "Capture preserves live form state",
        );
        assert.equal(
          await page.locator("#notes").inputValue(),
          note,
          "Capture preserves live textarea state",
        );
        versions.push({ dom: dom.dom, png });
        artifacts.push(name + ".png", name + ".html");
      };
      if (phase === "failure") {
        let observed = false;
        try {
          throw Error("Intentional diagnostic-path fixture");
        } catch (error) {
          assert.equal(error.message, "Intentional diagnostic-path fixture");
          observed = true;
          await capture();
        }
        assert(observed, "Failure capture path executed");
      } else await capture();
    }
    assert.equal(
      versions[0].dom,
      versions[1].dom,
      "DOM must not depend on private values",
    );
    assert(
      versions[0].png.equals(versions[1].png),
      "Masked image bytes must not depend on private values",
    );
    checks.push(
      `${phase}: reason/token/textarea redaction, safe labels, unchanged live values and byte-identical masked screenshots for different private values`,
    );
  }
  const hashes = {};
  for (const file of artifacts)
    hashes[file] = createHash("sha256")
      .update(await fs.readFile(path.join(output, file)))
      .digest("hex");
  const sourceHashes = {};
  for (const file of [
    "tests/owner-staff-schedules/capture-diagnostics.mjs",
    "tests/owner-staff-schedules/diagnostics-check.mjs",
    "tests/owner-staff-schedules/browser.mjs",
    "package.json",
    "package-lock.json",
  ])
    sourceHashes[file] = createHash("sha256")
      .update(await fs.readFile(file))
      .digest("hex");
  result = {
    at: new Date().toISOString(),
    checks,
    artifacts: hashes,
    sourceHashes,
    browser: "installed msedge; headless; network blocked; ephemeral context",
    resourceCleanup:
      "browser closed in finally; no server/database/resource created",
  };
  await context.close();
} finally {
  await browser.close();
}
await fs.writeFile(
  path.join(output, "results.json"),
  JSON.stringify({ ...result, closedAt: new Date().toISOString() }, null, 2) +
    "\n",
  { flag: "wx" },
);
console.log(
  JSON.stringify(
    { checks: checks.length, artifacts: artifacts.length, output },
    null,
    2,
  ),
);
