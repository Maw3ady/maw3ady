import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import {
  authorizeDiagnosticTarget,
  authorizeDiagnosticDisposal,
  guardedConnect,
  guardedHostedFetch,
  assertHostedTarget,
  quarantineDiagnosticTarget,
} from "./hosted-booking-target.mjs";
import {
  claimDiagnosticAttempt,
  prepareUnstartedDisposal,
  retainDiagnosticEvidence,
  disposeDiagnosticProject,
  safeFailure,
  hash,
  recordOwnedCommand,
  reconcileOwnedCommands,
  processExists,
} from "./hosted-diagnostic-control.mjs";
import { migrateHostedBooking } from "./hosted-booking-migrations.mjs";
import { hostedReadiness } from "./hosted-booking-readiness.mjs";
import { withPausedBookingJobs } from "./booking-harness.mjs";
import { hostedFixtureProvider } from "./hosted-booking-fixtures.mjs";
import { snapshotHostedSources } from "./hosted-booking-source.mjs";
import { normalizeProjectIdentity } from "./hosted-project-creation.mjs";
import { installFictionalCatalog } from "../tests/onboarding/acceptance.mjs";

// Exported for offline orchestration tests. There is no continuation after the
// single read+terminal-mutation lane, and no full-acceptance lane is imported.
export async function executeDiagnosticPlan(steps) {
  try {
    await steps.reconstruct();
    await steps.privileges();
    await steps.readiness();
    return await steps.readAndTerminalMutation();
  } finally {
    await steps.cleanup();
  }
}

const defaultRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
  ),
  exec = promisify(execFile),
  read = async (file) => JSON.parse(await fs.readFile(file, "utf8")),
  write = async (file, value) =>
    fs.writeFile(file, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });

export async function diagnosticSources(root = defaultRoot) {
  const files = [
    ...new Set(
      (
        await exec(
          "git",
          ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
          { cwd: root, windowsHide: true },
        )
      ).stdout
        .split("\0")
        .filter(Boolean),
    ),
  ]
    .filter(
      (file) =>
        !file.endsWith(".md") &&
        file !== "docs/development/MANAGED_HTTP_CANDIDATE.json",
    )
    .sort();
  const filesHashes = await snapshotHostedSources(root, files);
  return {
    files: filesHashes,
    head: (
      await exec("git", ["rev-parse", "HEAD"], { cwd: root, windowsHide: true })
    ).stdout.trim(),
    fingerprint: hash(
      files.map((p) => p + "\0" + filesHashes[p] + "\n").join(""),
    ),
  };
}

export async function main(args = process.argv.slice(2), creationLease) {
  assert.equal(process.versions.node.split(".")[0], "20");
  const [
    mode,
    approvalFile,
    manifestFile,
    credentialsFile,
    managementFile,
    attestationFile,
    output,
  ] = args;
  assert.equal(args.length, 7, "Explicit mode and six input paths required");
  assert(["run", "dispose", "dispose-unstarted"].includes(mode));
  const approval = await read(approvalFile),
    manifest = await read(manifestFile),
    credentials = await read(credentialsFile),
    management = await read(managementFile);
  const result = await runDiagnostic(
    {
      mode,
      approval,
      manifest,
      credentials,
      management,
      attestation: mode === "run" ? await read(attestationFile) : null,
      output,
    },
    creationLease,
  );
  if (mode === "run") process.exitCode = 2;
  return result;
}

// The CLI has no injection switches. Offline tests inject transports/stages here;
// the live coordinator passes the same in-memory lease and original transport.
export async function runDiagnostic(inputs, creationLease, runtime = {}) {
  const {
    mode = "run",
    approval,
    manifest,
    credentials,
    management,
    attestation,
    output,
  } = inputs;
  const root = runtime.root ?? defaultRoot;
  const sources = () => (runtime.sources ?? diagnosticSources)(root);
  const retain = runtime.retain ?? retainDiagnosticEvidence;
  const verifyExternalEvidence =
    runtime.verifyExternalEvidence ?? (async () => {});
  assert(
    typeof management.accessToken === "string" &&
      management.accessToken.length >= 20,
    "Explicit Management API credential required",
  );
  const target = (
    mode === "run" ? authorizeDiagnosticTarget : authorizeDiagnosticDisposal
  )(manifest, credentials, approval, Date.now(), creationLease);
  if (mode === "run")
    assert.equal(
      approval.version,
      2,
      "Fresh version2 approval and live creation owner required",
    );
  const directory = path.resolve(output),
    ignored = path.join(root, ".supabase") + path.sep;
  assert(directory.startsWith(ignored) && directory !== ignored);
  const originalFetch = runtime.transport ?? globalThis.fetch;
  const previousFetch = globalThis.fetch;
  if (mode === "dispose-unstarted") {
    // A pre-claim source/attestation rejection never dispatches remote workload.
    // Acquire the same exclusive latch; an existing or partial claim refuses
    // this route. This cannot take over a running/interrupted claimed attempt.
    await prepareUnstartedDisposal(root, target, directory, approval);
    await retain(directory);
    await disposeDiagnosticProject({
      root,
      target,
      directory,
      accessToken: management.accessToken,
      transport: originalFetch,
      verifyExternalEvidence,
    });
    await retain(directory, "final-retention.jsonl");
    return;
  }
  if (mode === "dispose") {
    // Re-entry for workload is forbidden. After an interrupted owner, disposal
    // alone can recover; PID reuse blocks conservatively rather than killing it.
    assert.equal(await fs.realpath(directory), directory);
    const owner = JSON.parse(
      (
        await fs.readFile(
          path.join(
            root,
            ".supabase/managed-diagnostic-targets",
            manifest.projectRef + ".jsonl",
          ),
          "utf8",
        )
      ).split("\n")[0],
    );
    assert.equal(owner.nonce, manifest.nonce);
    assert.equal(owner.directory, directory);
    assert.deepEqual(
      (await read(path.join(directory, "binding.json"))).manifest,
      manifest,
    );
    assert(
      !processExists(owner.ownerPid),
      "Original owner still exists; reconcile before disposal",
    );
    const commands = await reconcileOwnedCommands(directory);
    if (
      !(await fs.stat(path.join(directory, "owner-stopped.json")).catch((e) => {
        if (e.code === "ENOENT") return null;
        throw e;
      }))
    )
      await write(path.join(directory, "owner-stopped.json"), {
        projectRef: manifest.projectRef,
        nonce: manifest.nonce,
        ownedConnectionsClosed: true,
        ...commands,
        ownerExit: "unknown",
        basis: "owner_absent_and_journaled_children_reconciled",
      });
    if (
      !(await fs.stat(path.join(directory, "retention.jsonl")).catch((e) => {
        if (e.code === "ENOENT") return null;
        throw e;
      }))
    )
      await retain(directory);
    await disposeDiagnosticProject({
      root,
      target,
      directory,
      accessToken: management.accessToken,
      transport: originalFetch,
      verifyExternalEvidence,
    });
    await retain(directory, "final-retention.jsonl");
    return;
  }
  assertHostedTarget(target);
  const live = attestation;
  const identity = normalizeProjectIdentity(live);
  assert.equal(identity.ref, manifest.projectRef);
  assert.equal(identity.name, manifest.projectName);
  assert.equal(identity.organizationSlug, manifest.organizationId);
  assert.equal(identity.region, manifest.region);
  assert.equal(identity.createdAt, manifest.createdAt);
  assert.equal(live.status, "ACTIVE_HEALTHY");
  assert(/^17\./.test(live.databaseVersion));
  assert(
    Date.now() - Date.parse(live.checkedAt) >= 0 &&
      Date.now() - Date.parse(live.checkedAt) < 300000,
  );
  const before = await sources();
  assert.equal(
    before.fingerprint,
    approval.candidateFingerprint,
    "Approved candidate inputs changed",
  );
  assert.equal(
    (
      await read(
        path.join(root, "docs/development/MANAGED_HTTP_CANDIDATE.json"),
      )
    ).acceptanceFingerprint,
    before.fingerprint,
  );
  await fs.mkdir(directory);
  assert.equal(await fs.realpath(directory), directory);
  await write(path.join(directory, "binding.json"), { approval, manifest });
  await write(path.join(directory, "source.json"), {
    ...before,
    head:
      runtime.head ??
      (
        await exec("git", ["rev-parse", "HEAD"], {
          cwd: root,
          windowsHide: true,
        })
      ).stdout.trim(),
    node: process.version,
  });
  const control = await claimDiagnosticAttempt(root, target, directory);
  const connect = guardedConnect(
    target,
    runtime.makeClient ?? ((config) => new pg.Client(config)),
  );
  const secrets = new Set([
    management.accessToken,
    credentials.secretKey,
    credentials.publishableKey,
    credentials.databaseUrl,
    decodeURIComponent(new URL(credentials.databaseUrl).password),
  ]);
  const record = async (phase, value) => {
    await runtime.beforeRecord?.(phase, value);
    let sanitized = JSON.stringify({ phase, value });
    for (const secret of secrets)
      if (secret) sanitized = sanitized.replaceAll(secret, "[redacted]");
    await control.record(
      JSON.parse(
        sanitized.replace(
          /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
          "[redacted JWT]",
        ),
      ),
    );
  };
  const provider = hostedFixtureProvider(target, connect, (value) =>
    record("provider", value),
  );
  const options = {
    hostedTarget: target,
    apiUrl: target.apiUrl,
    appUrl: target.appUrl,
    anonKey: credentials.publishableKey,
    serviceRoleKey: credentials.secretKey,
    connect,
    ...provider,
    ownerServices: true,
    artifactDir: directory,
    assertCleanDiagnostics(values = []) {
      for (const value of [...values, ...provider.secrets]) secrets.add(value);
    },
  };
  const oldAccessToken = process.env.SUPABASE_ACCESS_TOKEN;
  const lifetime = runtime.signal;
  const onAbort = () => {
    quarantineDiagnosticTarget(target);
    // Closing our connections is local settlement, never proof of backend drain.
    void connect.closeOwned().catch(() => {});
  };
  const workloadFetch = guardedHostedFetch(target, (url, init = {}) => {
    const requestSignal =
      init.signal ?? (url instanceof Request ? url.signal : undefined);
    return originalFetch(url, {
      ...init,
      ...(lifetime
        ? {
            signal: AbortSignal.any([
              lifetime,
              ...(requestSignal ? [requestSignal] : []),
            ]),
          }
        : {}),
    });
  });
  let runnerFailed = false;
  let runnerFailureRetained = true,
    runnerFailure;
  let completion;
  let disposal;
  try {
    process.env.SUPABASE_ACCESS_TOKEN = management.accessToken;
    globalThis.fetch = workloadFetch;
    lifetime?.addEventListener("abort", onAbort, { once: true });
    if (lifetime?.aborted) onAbort();
    await executeDiagnosticPlan({
      reconstruct: async () => {
        await (runtime.migrate ?? migrateHostedBooking)({
          target,
          connect,
          root,
          directory,
          record: (value) => record("migration", value),
          metadataOnly: true,
          processRecord: (value) => recordOwnedCommand(directory, value),
          signal: lifetime,
        });
        await record("reconstruction_and_types", {
          passed: true,
          migrationCount: 21,
        });
      },
      privileges: async () => {
        const result = await (
          runtime.privileges ??
          (await import("../tests/booking/receipt-privileges.mjs")).run
        )(connect);
        await record("receipt_privileges", { passed: true, checks: result });
      },
      readiness: async () => {
        const result = await (runtime.readiness ?? hostedReadiness)(
          target,
          connect,
          (value) => record("readiness_sample", value),
        );
        await record("readiness", result);
      },
      readAndTerminalMutation: async () => {
        // Reconstruction intentionally leaves geography empty. Install only on
        // this guarded fresh target, after independent checks and before any
        // genuine shop submission. Never adopt/reuse an existing catalog here.
        await record("fictional_catalog", { phase: "intent", reuse: false });
        await installFictionalCatalog(connect);
        await record("fictional_catalog", {
          phase: "completed",
          passed: true,
          reuse: false,
        });
        return (runtime.pauseJobs ?? withPausedBookingJobs)(
          connect,
          () =>
            runtime.lane
              ? runtime.lane(options, control)
              : import("../tests/booking/managed-diagnostic.mjs").then(
                  (module) => module.run(options, control),
                ),
          (value) => record("scheduler", value),
          { retainPausedUntilDisposal: true },
        );
      },
      cleanup: async () => {
        quarantineDiagnosticTarget(target);
        globalThis.fetch = previousFetch;
        await connect.closeOwned();
        const commands = await reconcileOwnedCommands(directory);
        await write(path.join(directory, "owner-stopped.json"), {
          projectRef: manifest.projectRef,
          nonce: manifest.nonce,
          ownedConnectionsClosed: true,
          ...commands,
          applicationStarted: false,
        });
      },
    });
  } catch (error) {
    runnerFailed = true;
    runnerFailure = safeFailure(error);
    runnerFailureRetained = false;
    await record("runner_failure", runnerFailure);
    runnerFailureRetained = true;
  } finally {
    globalThis.fetch = previousFetch;
    lifetime?.removeEventListener("abort", onAbort);
    if (oldAccessToken === undefined) delete process.env.SUPABASE_ACCESS_TOKEN;
    else process.env.SUPABASE_ACCESS_TOKEN = oldAccessToken;
    const after = await sources();
    const sourceUnchanged = before.fingerprint === after.fingerprint;
    const receipts = (
      await fs.readFile(path.join(directory, "diagnostic.jsonl"), "utf8")
    )
      .trim()
      .split("\n")
      .map(JSON.parse);
    completion = {
      runnerFailed,
      runnerFailureRetained,
      ...(runnerFailure ? { runnerFailure } : {}),
      sourceUnchanged,
      socketFailures: connect.failures(),
      readResponseAssertion:
        receipts.findLast((r) => r.phase === "read_diagnostic")
          ?.responseAssertion ?? "unrun",
      mutationResponseAssertion:
        receipts.findLast((r) => r.phase === "mutation_diagnostic")
          ?.responseAssertion ?? "unrun",
      acceptance: "incomplete",
      emailDelivery: "pending",
      hours65: "unrun",
      terminalNoWrite: "unrun",
      exactKeyRecovery: "unrun",
      schedulerRestored: false,
      cleanup: "exact_project_disposal",
      orchestrationAborted: lifetime?.aborted ?? false,
    };
    await record("completion", completion);
    assert(
      runnerFailureRetained,
      "Original failure receipt was not retained; disposal requires reconciliation",
    );
    await verifyExternalEvidence();
    await retain(directory);
    disposal = await disposeDiagnosticProject({
      root,
      target,
      directory,
      accessToken: management.accessToken,
      transport: originalFetch,
      verifyExternalEvidence,
      disposalClock: runtime.disposalClock,
    });
    await retain(directory, "final-retention.jsonl");
    assert(sourceUnchanged, "Inputs changed during diagnostic attempt");
  }
  // Partial observations never produce a success exit for full acceptance.
  return { ...completion, disposal, deleted: true, exitCode: 2 };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main().catch(() => {
    console.error(
      "Diagnostic stopped; inspect sanitized evidence and exact-target disposal status. No acceptance claimed.",
    );
    process.exitCode = 1;
  });
