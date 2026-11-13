import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import pg from "pg";
import {
  authorizeHostedTarget,
  assertHostedTarget,
  guardedConnect,
  guardedHostedFetch,
} from "./hosted-booking-target.mjs";
import { migrateHostedBooking } from "./hosted-booking-migrations.mjs";
import { hostedReadiness } from "./hosted-booking-readiness.mjs";
import { hostedFixtureProvider } from "./hosted-booking-fixtures.mjs";
import {
  bookingMigrations,
  withPausedBookingJobs,
} from "./booking-harness.mjs";
import { startAccountRuntime } from "./account-runtime.mjs";
import { compareHostedTypes } from "./hosted-booking-types.mjs";
import {
  snapshotHostedSources,
  assertHostedSourcesUnchanged,
  isHostedExecutableSource,
} from "./hosted-booking-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exec = promisify(execFile),
  hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const applicationLanes = [
  ["prerequisites", "booking/prerequisite-regressions", "run"],
  ["auth", "booking/auth-cases", "run"],
  ["booking-api", "booking/api", "run"],
  ["action-forwarding", "booking/action-forwarding", "run"],
  ["booking-browser", "booking/browser", "run"],
  ["receipts", "booking/receipts", "run"],
  ["calendar", "calendar-host-timezone/acceptance", "run"],
  ["preview-api", "availability/api", "run"],
  ["preview-browser", "availability/browser", "run"],
  [
    "schedule-sql",
    "owner-staff-schedules/acceptance",
    "runStaffScheduleSqlTests",
  ],
  ["services-api", "services/api", "runOwnerServiceApiTests"],
  ["staff-api", "owner-staff/api", "runOwnerStaffApiTests"],
  ["hours-api", "owner-hours/api", "runOwnerHoursApiTests"],
  ["staff-schedules-api", "owner-staff-schedules/api", "run"],
  ["onboarding-browser", "e2e/onboarding", "runOnboardingBrowserTests"],
  ["review-browser", "shop-review/browser", "runShopReviewBrowserTests"],
  ["services-browser", "services/browser", "runOwnerServiceBrowserTests"],
  ["staff-browser", "owner-staff/browser", "runOwnerStaffBrowserTests"],
  ["hours-browser", "owner-hours/browser", "runOwnerHoursBrowserTests"],
  ["staff-schedules-browser", "owner-staff-schedules/browser", "run"],
  ["admin-api", "admin/acceptance", "runAdminApiTests"],
  ["admin-browser", "admin/browser", "runAdminBrowserTests"],
];
async function main() {
  assert.equal(
    process.versions.node.split(".")[0],
    "20",
    "Hosted acceptance requires repository Node 20",
  );
  const [
    mode,
    manifestFile,
    credentialsFile,
    attestationFile,
    output,
    onlyLane,
  ] = process.argv.slice(2);
  assert(
    ["migrate", "sql", "application"].includes(mode),
    "Explicit mode required: migrate, sql or application",
  );
  const read = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
  const target = authorizeHostedTarget(
    await read(manifestFile),
    await read(credentialsFile),
  );
  const live = await read(attestationFile);
  assert.equal(live.id, target.manifest.projectRef);
  assert.equal(live.name, target.manifest.projectName);
  assert.equal(live.organization_id, target.manifest.organizationId);
  assert.equal(live.region, target.manifest.region);
  assert.equal(live.status, "ACTIVE_HEALTHY");
  assert(/^17\./.test(live.databaseVersion));
  assert(
    Date.now() - Date.parse(live.checkedAt) >= 0 &&
      Date.now() - Date.parse(live.checkedAt) < 300000,
    "Fresh provisioner metadata attestation required",
  );
  const directory = path.resolve(output),
    evidenceRoot = path.join(root, ".supabase") + path.sep;
  assert(
    directory.startsWith(evidenceRoot) && !directory.endsWith(path.sep),
    "Evidence must stay under ignored .supabase",
  );
  await fs.mkdir(directory); // refuses overwrite/reuse of an earlier attempt
  assert.equal(
    await fs.realpath(directory),
    directory,
    "Evidence symlinks forbidden",
  );
  const secrets = new Set([
    target.credentials.secretKey,
    target.credentials.publishableKey,
    target.credentials.databaseUrl,
    decodeURIComponent(new URL(target.credentials.databaseUrl).password),
  ]);
  const clean = (value) =>
    [...secrets]
      .filter((x) => typeof x === "string" && x.length >= 6)
      .reduce((text, secret) => text.replaceAll(secret, "[redacted]"), value)
      .replace(
        /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
        "[redacted JWT]",
      );
  const record = async (name, value) =>
    fs.appendFile(
      path.join(directory, name + ".jsonl"),
      clean(JSON.stringify(value)) + "\n",
    );
  const listSources = async () =>
    (
      await exec(
        "git",
        ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        { cwd: root, windowsHide: true },
      )
    ).stdout
      .split("\0")
      .filter(Boolean);
  const sourceHashes = await snapshotHostedSources(root, await listSources());
  await record("source", {
    head: (
      await exec("git", ["rev-parse", "HEAD"], { cwd: root, windowsHide: true })
    ).stdout.trim(),
    sourceHashes,
    nodeVersion: process.version,
    target: target.manifest.projectRef,
    mode,
    onlyLane: onlyLane ?? null,
  });
  async function assertSourceUnchanged() {
    assertHostedSourcesUnchanged(
      sourceHashes,
      await snapshotHostedSources(root, await listSources()),
      isHostedExecutableSource,
    );
  }
  const connect = guardedConnect(target, (config) => new pg.Client(config));
  const provider = hostedFixtureProvider(target, connect, (value) =>
    record("provider", value),
  );
  const originalFetch = globalThis.fetch;
  // All test-module HTTP requests, including direct legacy helpers, remain
  // within this exact target and lease. No ambient .env target is consulted.
  globalThis.fetch = guardedHostedFetch(target, originalFetch);
  let runtime,
    failed = false;
  try {
    if (mode === "migrate") {
      await migrateHostedBooking({
        target,
        connect,
        root,
        directory,
        record: (value) => record("migration", value),
      });
      console.log(
        "Hosted reconstruction passed: committed migration tracking, rollback probes and types",
      );
      return;
    }
    const db = await connect();
    try {
      assert.deepEqual(
        (
          await db.query(
            "select version from supabase_migrations.schema_migrations order by version",
          )
        ).rows.map((x) => x.version),
        bookingMigrations.map((x) => x.slice(0, 14)),
      );
    } finally {
      await db.end();
    }
    const require = createRequire(import.meta.url);
    const cli = path.join(
      path.dirname(require.resolve("@supabase/cli-windows-x64/package.json")),
      "bin/supabase.exe",
    );
    const generated = (
      await exec(
        cli,
        [
          "gen",
          "types",
          "typescript",
          "--project-id",
          target.manifest.projectRef,
          "--schema",
          "public",
        ],
        { windowsHide: true, timeout: 60000, maxBuffer: 8_000_000 },
      )
    ).stdout;
    const prettier = await import("prettier"),
      typesPath = path.join(root, "types/database.types.ts");
    const formatted = await prettier.format(generated, {
      ...(await prettier.resolveConfig(typesPath)),
      filepath: typesPath,
    });
    await fs.writeFile(path.join(directory, "database.types.ts"), formatted, {
      flag: "wx",
    });
    await record("types", {
      ...compareHostedTypes(await fs.readFile(typesPath, "utf8"), formatted),
      generatedSha256: hash(formatted),
      originalFailedComparisonRetained: true,
    });
    const readiness = await hostedReadiness(target, connect, (value) =>
      record("readiness-samples", value),
    );
    await record("results", {
      lane: "readiness",
      status: "passed",
      ...readiness,
    });
    console.log(
      "Hosted database readiness passed; starting isolated acceptance",
    );
    async function lane(name, action) {
      assertHostedTarget(target);
      connect.assertHealthy();
      await assertSourceUnchanged();
      const artifactDir = path.join(directory, name);
      await fs.mkdir(artifactDir);
      console.log(`Hosted acceptance starts: ${name}`);
      try {
        const result = await action(artifactDir);
        connect.assertHealthy();
        await assertSourceUnchanged();
        const checks = Array.isArray(result) ? result : (result.checks ?? []);
        const pending = [
          ...(result.pending ?? []),
          ...(result.evidence ?? []).flatMap((x) => x.pending ?? []),
        ];
        assert(
          checks.every((x) => typeof x === "string") &&
            pending.every((x) => typeof x === "string"),
        );
        await record("results", {
          lane: name,
          status: pending.length ? "partial" : "passed",
          checks,
          pending,
        });
        console.log(
          `Hosted acceptance ${pending.length ? "partial" : "passed"}: ${name} (${checks.length} groups)`,
        );
      } catch (error) {
        failed = true;
        // Existing modules retain their sanitized first-failure specifics. Never
        // serialize provider/session result objects or assertion operands here.
        await record("results", {
          lane: name,
          status: "failed",
          error: {
            name: error.name,
            code: /^[A-Z0-9]{5}$/.test(error.code ?? "") ? error.code : null,
            message: clean(String(error.message)).slice(0, 3000),
          },
        });
        throw new Error(
          `Hosted acceptance failed: ${name}; retained first-failure evidence`,
        );
      }
    }
    if (mode === "sql") {
      await withPausedBookingJobs(
        connect,
        async () => {
          await lane("receipt-privileges", async () =>
            (await import("../tests/booking/receipt-privileges.mjs")).run(
              connect,
            ),
          );
          await lane("fixture-reuse", async () =>
            (await import("../tests/booking/fixture-reuse.mjs")).run({
              connect,
            }),
          );
          await lane("catalog", async (artifactDir) =>
            (await import("../tests/booking-catalog/database.mjs")).run({
              connect,
              artifactDir,
            }),
          );
          await lane("booking-sql", async (artifactDir) =>
            (await import("../tests/booking/database.mjs")).run({
              connect,
              artifactDir,
            }),
          );
        },
        (value) => record("scheduler-state", value),
      );
      return;
    }
    const state = {
      project:
        "maw3ady-identity-" +
        new Date().toISOString().replace(/\D/g, "").slice(0, 14) +
        "-" +
        randomBytes(3).toString("hex"),
      application: true,
      booking: true,
      ports: [0, 0, 0, 0, 0, 3000],
    };
    await fs.mkdir(path.join(root, ".supabase/identity-tests", state.project));
    runtime = await startAccountRuntime({
      state,
      apiUrl: target.apiUrl,
      anonKey: target.credentials.publishableKey,
      serviceRoleKey: target.credentials.secretKey,
      hostedTarget: target,
      sourceHashes,
      record: (value) => record("app-process", value),
    });
    const options = {
      hostedTarget: target,
      apiUrl: target.apiUrl,
      appUrl: target.appUrl,
      anonKey: target.credentials.publishableKey,
      serviceRoleKey: target.credentials.secretKey,
      connect,
      ...provider,
      ownerServices: true,
      assertCleanDiagnostics(values = []) {
        for (const secret of [...values, ...provider.secrets])
          secrets.add(secret);
        return runtime.assertCleanDiagnostics([...secrets]);
      },
    };
    const preflight = await (
      await import("../tests/admin/acceptance.mjs")
    ).adminFixture(options);
    try {
      await preflight.account();
      await record("issuer-preflight", {
        passed: true,
        genuinePasswordSession: true,
        databaseTimeConsistent: true,
        emailAcceptance: false,
      });
    } finally {
      await preflight.db.end();
      options.assertCleanDiagnostics(preflight.secrets);
    }
    if (onlyLane)
      assert(
        applicationLanes.some(([name]) => name === onlyLane) ||
          onlyLane === "scheduler",
        "Unknown isolated application lane",
      );
    await withPausedBookingJobs(
      connect,
      async () => {
        for (const [name, module, exported] of applicationLanes) {
          if (onlyLane && onlyLane !== name) continue;
          await lane(name, async (artifactDir) => {
            const run = (await import(`../tests/${module}.mjs`))[exported];
            return name === "schedule-sql"
              ? run(connect)
              : run({ ...options, artifactDir });
          });
        }
      },
      (value) => record("scheduler-state", value),
    );
    if (!onlyLane || onlyLane === "scheduler")
      await lane("scheduler", async (artifactDir) =>
        (await import("../tests/booking/scheduler.mjs")).run({
          ...options,
          artifactDir,
        }),
      );
    await record("results", {
      lane: "account-email-browser",
      status: "unrun",
      pending: [
        "Signup/confirmation/password recovery browser acceptance needs an authorized delivery provider; preconfirmed fixtures are not email acceptance.",
      ],
    });
    options.assertCleanDiagnostics();
  } catch (error) {
    failed = true;
    await record("failure", {
      name: error.name,
      message: clean(String(error.message)).slice(0, 3000),
      code: /^[A-Z0-9]{5}$/.test(error.code ?? "") ? error.code : null,
    });
    throw new Error(
      "Hosted attempt incomplete; inspect sanitized receipts in " +
        path.relative(root, directory),
    );
  } finally {
    globalThis.fetch = originalFetch;
    let cleanupError,
      applicationStopped = !runtime;
    try {
      if (runtime) await runtime.stop();
      applicationStopped = true;
    } catch {
      cleanupError = true;
      failed = true;
    }
    try {
      await assertSourceUnchanged();
    } catch {
      cleanupError = true;
      failed = true;
      await record("source-mismatch", {
        acceptanceCurrent: false,
        reason: "Working inputs changed during attempt",
      });
    }
    if (connect.failures().length) {
      failed = true;
      cleanupError = true;
      await record("connection-errors", connect.failures());
    }
    await record("completion", {
      failed,
      applicationStopped,
      at: new Date().toISOString(),
      cleanupObligation:
        "Provisioner must delete only the exact approved project after retained evidence and owned process completion.",
    });
    if (cleanupError)
      throw new Error(
        "Owned completion or source verification failed; retained evidence requires review",
      );
  }
}
main().catch(() => {
  console.error(
    "Hosted runner stopped without claiming acceptance; inspect the ignored attempt receipts. Additional error details are suppressed to protect credentials.",
  );
  process.exitCode = 1;
});
