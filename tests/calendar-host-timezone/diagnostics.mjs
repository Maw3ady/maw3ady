import fs from "node:fs/promises";
import path from "node:path";
import {
  captureScheduleDom,
  captureScheduleScreenshot,
} from "../owner-staff-schedules/capture-diagnostics.mjs";
import { fixtureCleanup } from "../owner-staff/fixture-cleanup.mjs";

export async function captureCalendarFailure({
  artifactDir,
  phase,
  error,
  checks,
  events,
  page,
  secrets,
}) {
  let message = String(error.message);
  for (const secret of secrets)
    if (secret) message = message.replaceAll(secret, "[redacted]");
  const primary = Error(`Calendar host review ${phase}: ${message}`);
  const evidence = {
    phase,
    message,
    checks,
    recentRequests: events.slice(-15),
    dom: null,
    captureFailures: [],
  };
  if (page) {
    try {
      evidence.dom = await captureScheduleDom(page, secrets);
    } catch {
      evidence.captureFailures.push("DOM capture");
    }
    try {
      await captureScheduleScreenshot(
        page,
        path.join(artifactDir, "calendar-host-failure.png"),
      );
    } catch {
      evidence.captureFailures.push("screenshot capture");
    }
  }
  try {
    await fs.writeFile(
      path.join(artifactDir, "calendar-host-failure.json"),
      JSON.stringify(evidence, null, 2) + "\n",
      { flag: "wx" },
    );
  } catch {
    evidence.captureFailures.push("failure artifact write");
  }
  if (evidence.captureFailures.length)
    primary.message += "; " + evidence.captureFailures.join(", ");
  return primary;
}

export async function withCapturedContext(context, run, capture) {
  let failure;
  try {
    return await run();
  } catch (error) {
    failure = await capture(error);
    throw failure;
  } finally {
    // Capture while the page is live; append cleanup findings to the same error.
    await fixtureCleanup(
      [["close calendar browser context", () => context.close()]],
      failure,
    );
  }
}
