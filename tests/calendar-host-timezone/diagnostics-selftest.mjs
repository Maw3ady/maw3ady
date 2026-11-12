import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { captureCalendarFailure, withCapturedContext } from "./diagnostics.mjs";
import { fixtureCleanup } from "../owner-staff/fixture-cleanup.mjs";

const directory = path.resolve(process.argv[2] ?? "");
assert(directory.startsWith(path.resolve(".supabase") + path.sep));
await fs.mkdir(directory, { recursive: false });
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setContent(
    "<main><h1>Calendar diagnostic fixture</h1><p data-private>Fictional private sentry</p><label>Reason<textarea>Fictional private sentry</textarea></label></main>",
  );
  let primary, caught;
  try {
    await withCapturedContext(
      {
        close: async () => {
          await context.close();
          throw Error("synthetic cleanup failure after actual context closure");
        },
      },
      async () => {
        throw Error("synthetic assertion Fictional private sentry");
      },
      async (error) => {
        assert(
          !page.isClosed(),
          "failure capture must precede context closure",
        );
        primary = await captureCalendarFailure({
          artifactDir: directory,
          phase: "synthetic browser failure",
          error,
          checks: [],
          events: [],
          page,
          secrets: ["Fictional private sentry"],
        });
        return primary;
      },
    );
  } catch (error) {
    caught = error;
  } finally {
    await fixtureCleanup(
      [
        [
          "synthetic outer cleanup",
          async () => {
            throw Error("synthetic");
          },
        ],
      ],
      primary,
    );
  }
  assert.equal(caught, primary, "cleanup must annotate the thrown object");
  assert(caught.message.includes("synthetic assertion [redacted]"));
  assert(caught.message.includes("close calendar browser context"));
  assert(caught.message.includes("synthetic outer cleanup"));
  assert(page.isClosed());
  const evidence = JSON.parse(
    await fs.readFile(
      path.join(directory, "calendar-host-failure.json"),
      "utf8",
    ),
  );
  assert(evidence.dom.hasMain);
  assert(evidence.dom.dom.includes("Calendar diagnostic fixture"));
  assert(evidence.dom.dom.includes("[redacted]"));
  assert(!JSON.stringify(evidence).includes("Fictional private sentry"));
  assert.deepEqual(evidence.captureFailures, []);
  assert(
    (await fs.stat(path.join(directory, "calendar-host-failure.png"))).size >
      1000,
  );
  await fs.writeFile(
    path.join(directory, "result.json"),
    JSON.stringify(
      {
        passed: true,
        browser: browser.version(),
        liveCaptureBeforeClose: true,
        closed: page.isClosed(),
        redacted: true,
        sameErrorWithContextAndOuterCleanup: true,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Calendar diagnostic selftest passed: live redacted DOM/image, context closure and same-error cleanup propagation.",
  );
} finally {
  await browser.close();
}
