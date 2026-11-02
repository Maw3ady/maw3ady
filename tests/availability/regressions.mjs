import { runStaffScheduleSqlTests } from "../owner-staff-schedules/acceptance.mjs";
import { runOwnerServiceApiTests } from "../services/api.mjs";
import { runOwnerStaffApiTests } from "../owner-staff/api.mjs";
import { runOwnerHoursApiTests } from "../owner-hours/api.mjs";
import { run as staffSchedules } from "../owner-staff-schedules/api.mjs";
import { runAccountBrowserTests } from "../e2e/account.mjs";
import { runOnboardingBrowserTests } from "../e2e/onboarding.mjs";
import { runShopReviewBrowserTests } from "../shop-review/browser.mjs";
import fs from "node:fs/promises";
import path from "node:path";
export async function run(options) {
  const checks = [],
    evidence = [];
  const suites = [
    [
      "existing staff/hours/schedule SQL",
      () => runStaffScheduleSqlTests(options.connect),
    ],
    ["services API", () => runOwnerServiceApiTests(options)],
    ["staff API", () => runOwnerStaffApiTests(options)],
    ["hours API", () => runOwnerHoursApiTests(options)],
    ["staff schedules API", () => staffSchedules(options)],
    ["account browser", () => runAccountBrowserTests(options)],
    ["onboarding browser", () => runOnboardingBrowserTests(options)],
    [
      "shop review browser",
      () => runShopReviewBrowserTests({ ...options, ownerServices: true }),
    ],
  ];
  for (const [name, action] of options.remainingAvailabilityRegressions
    ? suites.slice(3)
    : suites) {
    console.log("Availability affected regression: " + name);
    const result = await action();
    checks.push(name);
    evidence.push({ name, result });
    await fs.writeFile(
      path.join(options.artifactDir, "availability-regressions-progress.json"),
      JSON.stringify({ checks, evidence }, null, 2),
    );
  }
  return { checks, evidence };
}
