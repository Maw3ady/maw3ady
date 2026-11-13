import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  normalizeProjectIdentity,
  normalizeProjectReference,
  safeCreationFailure,
} from "./hosted-project-creation.mjs";
import {
  assertDiagnosticTarget,
  assertHostedTarget,
  quarantineDiagnosticTarget,
  persistentProject,
} from "./hosted-booking-target.mjs";

export const hash = (value) => createHash("sha256").update(value).digest("hex");
export const safeFailure = (error) => ({
  name: [
    "Error",
    "AssertionError",
    "AbortError",
    "TimeoutError",
    "TypeError",
    "SyntaxError",
  ].includes(error?.name)
    ? error.name
    : "Other",
  code:
    [20, 23, "ERR_ASSERTION", "ABORT_ERR"].includes(error?.code) ||
    (typeof error?.code === "string" && /^[A-Z0-9]{5}$/.test(error.code))
      ? error.code
      : null,
  ...(safeCreationFailure(error).stage !== "operation"
    ? { setup: safeCreationFailure(error) }
    : {}),
});

async function durableAppend(file, value, flag = "a") {
  const handle = await fs.open(file, flag);
  try {
    await handle.writeFile(JSON.stringify(value) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
}

export async function claimDiagnosticAttempt(root, target, directory) {
  assertHostedTarget(target);
  return claim(root, target, directory, false);
}

export async function claimDiagnosticDisposal(root, target, directory) {
  quarantineDiagnosticTarget(target);
  return claim(root, target, directory, true);
}

export async function prepareUnstartedDisposal(
  root,
  target,
  directory,
  approval,
) {
  assertDiagnosticTarget(target);
  assert(
    path
      .resolve(directory)
      .startsWith(path.resolve(root, ".supabase") + path.sep),
  );
  await fs.mkdir(directory, { recursive: true });
  assert.equal(await fs.realpath(directory), directory);
  const bindingFile = path.join(directory, "binding.json");
  const binding = await fs
    .readFile(bindingFile, "utf8")
    .then(JSON.parse)
    .catch((e) => {
      if (e.code === "ENOENT") return null;
      throw e;
    });
  if (binding)
    assert.deepEqual(binding, { approval, manifest: target.manifest });
  // Never replace a claimed/partial target latch, even when the new directory
  // looks empty or source/attestation preflight failed elsewhere.
  const control = await claimDiagnosticDisposal(root, target, directory);
  if (!binding)
    await durableAppend(
      bindingFile,
      { approval, manifest: target.manifest },
      "wx",
    );
  if (
    !(await fs.stat(path.join(directory, "source.json")).catch((e) => {
      if (e.code === "ENOENT") return null;
      throw e;
    }))
  )
    await durableAppend(
      path.join(directory, "source.json"),
      {
        captured: false,
        reason: "unstarted_disposal_only",
        candidateFingerprint: approval.candidateFingerprint,
      },
      "wx",
    );
  await control.quarantine();
  const commands = await reconcileOwnedCommands(directory);
  await durableAppend(
    path.join(directory, "owner-stopped.json"),
    {
      projectRef: target.manifest.projectRef,
      nonce: target.manifest.nonce,
      ownedConnectionsClosed: true,
      ...commands,
      workloadStarted: false,
    },
    "wx",
  );
  return control;
}

async function claim(root, target, directory, disposalOnly) {
  assertDiagnosticTarget(target);
  const ignored = path.resolve(root, ".supabase"),
    registry = path.join(ignored, "managed-diagnostic-targets");
  assert(path.resolve(directory).startsWith(ignored + path.sep));
  await fs.mkdir(registry, { recursive: true });
  assert.equal(
    await fs.realpath(registry),
    registry,
    "Registry links forbidden",
  );
  assert.equal(
    await fs.realpath(directory),
    path.resolve(directory),
    "Evidence links forbidden",
  );
  const latch = path.join(registry, target.manifest.projectRef + ".jsonl"),
    journal = path.join(directory, "diagnostic.jsonl");
  // Existence alone consumes this target, including truncated/crashed receipts.
  // A fresh output directory or new nonce never authorizes another attempt.
  const identity = {
    projectRef: target.manifest.projectRef,
    nonce: target.manifest.nonce,
    directory: path.resolve(directory),
    ownerPid: process.pid,
    at: new Date().toISOString(),
    disposalOnly,
  };
  await durableAppend(latch, { ...identity, phase: "attempt_claimed" }, "wx");
  await durableAppend(journal, { ...identity, phase: "attempt_claimed" }, "wx");
  let terminal = false,
    intent = false;
  const record = async (value) => durableAppend(journal, value);
  return {
    identity,
    record,
    async mutationIntent() {
      assert(
        !disposalOnly && !terminal && !intent,
        "Diagnostic attempt already terminal or dispatched",
      );
      intent = true;
      await durableAppend(latch, {
        ...identity,
        phase: "mutation_dispatch_intent",
      });
      await record({
        phase: "mutation_dispatch_intent",
        selectedMutation: "booking-command",
      });
    },
    async quarantine() {
      terminal = true;
      quarantineDiagnosticTarget(target); // deny new SQL/HTTP before any await
      await durableAppend(latch, {
        ...identity,
        phase: "quarantined_disposal_only",
      });
      await record({
        phase: "quarantined_disposal_only",
        backendDrain: "unproved",
        terminalNoWrite: "unrun",
        exactKeyRecovery: "unrun",
        faultDisposition: disposalOnly
          ? "not_installed_by_disposal"
          : "retained_until_project_disposal",
      });
    },
  };
}

// Intent precedes spawn; PID and settlement receipts never contain arguments,
// stdout/stderr, credentials or arbitrary error text. A missing PID after an
// intent is unresolved, not evidence that no child was spawned.
export async function executeOwnedCommand(
  file,
  args,
  options,
  record,
  execute = promisify(execFile),
) {
  const id = randomUUID();
  await record({
    id,
    phase: "intent",
    executable: path.basename(file),
    at: new Date().toISOString(),
  });
  let pending;
  try {
    pending = execute(file, args, options);
  } catch (error) {
    await record({
      id,
      phase: "settled",
      spawned: false,
      failure: safeFailure(error),
    });
    throw error;
  }
  const outcome = pending.then(
    (result) => ({ result }),
    (error) => ({ error }),
  );
  let result;
  try {
    await record({
      id,
      phase: "started",
      pid: pending.child?.pid ?? null,
      at: new Date().toISOString(),
    });
    result = await outcome;
  } finally {
    result ??= await outcome; // do not orphan a child after receipt failure
    await record({
      id,
      phase: "settled",
      at: new Date().toISOString(),
      ...(result.error ? { failure: safeFailure(result.error) } : {}),
    });
  }
  if (result.error) throw result.error;
  return result.result;
}

export const recordOwnedCommand = (directory, command) =>
  durableAppend(path.join(directory, "commands.jsonl"), command);
export function processExists(pid) {
  assert(
    Number.isInteger(pid) && pid > 0,
    "Valid owned process identity required",
  );
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error.code === "ESRCH") return false;
    throw error;
  }
}
export async function reconcileOwnedCommands(
  directory,
  exists = processExists,
) {
  const content = await fs
    .readFile(path.join(directory, "commands.jsonl"), "utf8")
    .catch((error) => {
      if (error.code === "ENOENT") return "";
      throw error;
    });
  const records = content.split("\n").filter(Boolean).map(JSON.parse),
    ids = new Set(records.map((r) => r.id));
  for (const id of ids) {
    const group = records.filter((r) => r.id === id);
    assert.equal(group[0].phase, "intent");
    if (group.some((r) => r.phase === "settled")) continue;
    const pid = group.find((r) => r.phase === "started")?.pid;
    assert(
      Number.isInteger(pid) && pid > 0,
      "Unresolved child spawn intent; explicit process reconciliation required",
    );
    assert(
      !exists(pid),
      "Owned child command still exists; do not dispose its target",
    );
  }
  return {
    commands: ids.size,
    ownedCommandsStopped: true,
    backendDrain: "unproved",
  };
}

export async function terminalMutation(
  control,
  { install, dispatch, verify, observe = async () => null },
) {
  // No removal/recovery callback exists on this path. Even an expected PT503 is
  // not proof that managed redispatch has ceased. Every dispatch is terminal.
  let pending;
  try {
    await install();
    await control.mutationIntent();
    const began = Date.now();
    let done = false;
    pending = Promise.resolve()
      .then(dispatch)
      .then(
        (response) => ({ response, elapsedMs: Date.now() - began }),
        (error) => ({ error, elapsedMs: Date.now() - began }),
      )
      .finally(() => {
        done = true;
      });
    for (let sample = 0; sample < 140 && !done; sample++) {
      try {
        const observation = await observe();
        if (observation !== null)
          await control.record({
            phase: "backend_observation",
            sample,
            observation,
            drainProof: false,
          });
      } catch (error) {
        await control.record({
          phase: "observation_unavailable",
          error: safeFailure(error),
        });
      }
      if (!done)
        await Promise.race([
          pending,
          new Promise((resolve) => setTimeout(resolve, 250)),
        ]);
    }
    const outcome = await pending;
    let responseAssertion = "failed",
      failure;
    try {
      if (outcome.error) throw outcome.error;
      verify(outcome.response, outcome.elapsedMs);
      responseAssertion = "passed";
    } catch (error) {
      failure = safeFailure(error);
    }
    const result = {
      phase: "mutation_diagnostic",
      responseAssertion,
      elapsedMs: outcome.elapsedMs,
      ...(failure ? { failure } : {}),
      acceptance: "incomplete",
      terminalNoWrite: "unrun",
      exactKeyRecovery: "unrun",
    };
    await control.record(result);
    return result;
  } finally {
    // Retention failures must not orphan our own HTTP promise. Settlement of
    // that promise still says nothing about managed backend drain.
    if (pending) await pending;
    await control.quarantine();
  }
}

export async function retainDiagnosticEvidence(
  directory,
  name = "retention.jsonl",
) {
  assert(["retention.jsonl", "final-retention.jsonl"].includes(name));
  const files = {};
  async function walk(folder) {
    for (const item of await fs.readdir(folder, { withFileTypes: true })) {
      const file = path.join(folder, item.name);
      assert(!item.isSymbolicLink(), "Evidence links forbidden");
      if (item.isDirectory()) await walk(file);
      else
        files[path.relative(directory, file)] = hash(await fs.readFile(file));
    }
  }
  await walk(directory);
  const retention = { at: new Date().toISOString(), files };
  await durableAppend(path.join(directory, name), retention, "wx");
  return retention;
}

export function assertOwnedProject(project, manifest) {
  const identity = normalizeProjectIdentity(project);
  assert.notEqual(identity.ref, persistentProject);
  assert.equal(identity.ref, manifest.projectRef);
  assert.equal(identity.name, manifest.projectName);
  assert.equal(identity.organizationSlug, manifest.organizationId);
  assert.equal(identity.region, manifest.region);
  assert.equal(identity.createdAt, manifest.createdAt);
}

export async function disposeDiagnosticProject({
  root,
  target,
  directory,
  accessToken,
  transport = fetch,
  verifyExternalEvidence = async () => {},
  disposalClock,
  observationDirectory = directory,
}) {
  assertDiagnosticTarget(target); // identity remains usable after expiry/quarantine
  quarantineDiagnosticTarget(target); // disposal never coexists with new workload
  assert(
    path
      .resolve(observationDirectory)
      .startsWith(path.resolve(root, ".supabase") + path.sep),
  );
  assert.equal(
    await fs.realpath(observationDirectory),
    path.resolve(observationDirectory),
  );
  const observationFile = path.join(observationDirectory, "disposal.jsonl");
  const registry = path.join(
    root,
    ".supabase/managed-diagnostic-targets",
    target.manifest.projectRef + ".jsonl",
  );
  const owner = JSON.parse(
    (await fs.readFile(registry, "utf8")).split("\n")[0],
  );
  assert.equal(owner.projectRef, target.manifest.projectRef);
  assert.equal(owner.nonce, target.manifest.nonce);
  assert.equal(
    owner.directory,
    path.resolve(directory),
    "Disposal belongs to the claimed attempt only",
  );
  const binding = JSON.parse(
    await fs.readFile(path.join(directory, "binding.json"), "utf8"),
  );
  assert.deepEqual(
    binding.manifest,
    target.manifest,
    "Saved creation binding differs",
  );
  const stopped = JSON.parse(
    await fs.readFile(path.join(directory, "owner-stopped.json"), "utf8"),
  );
  assert.equal(stopped.projectRef, owner.projectRef);
  assert.equal(stopped.nonce, owner.nonce);
  assert.equal(stopped.ownedConnectionsClosed, true);
  assert.equal(stopped.ownedCommandsStopped, true);
  await reconcileOwnedCommands(directory);
  if (owner.ownerPid !== process.pid) {
    let alive = true;
    try {
      process.kill(owner.ownerPid, 0);
    } catch (error) {
      if (error.code === "ESRCH") alive = false;
      else throw error;
    }
    assert(
      !alive,
      "Original owner process still exists; do not dispose its target",
    );
  }
  const retentionFile = path.join(directory, "retention.jsonl");
  const retention = JSON.parse(
    (await fs.readFile(retentionFile, "utf8")).trim(),
  );
  for (const required of [
    "binding.json",
    "source.json",
    "diagnostic.jsonl",
    "owner-stopped.json",
  ])
    assert(
      retention.files[required],
      "Required evidence missing before disposal",
    );
  for (const [name, expected] of Object.entries(retention.files)) {
    const file = path.resolve(directory, name);
    assert(file.startsWith(path.resolve(directory) + path.sep));
    assert.equal(
      hash(await fs.readFile(file)),
      expected,
      "Evidence changed before disposal",
    );
  }
  const request = async (route, method = "GET") => {
    const response = await transport(
      "https://api.supabase.com/v1/projects" + route,
      {
        method,
        headers: { Authorization: `Bearer ${accessToken}` },
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) throw new Error("Diagnostic management request failed");
    return method === "GET" ? response.json() : null;
  };
  const projects = await request("");
  await verifyExternalEvidence();
  assert(Array.isArray(projects));
  const refs = projects.map(normalizeProjectReference);
  assert(
    refs.includes(persistentProject) && new Set(refs).size === refs.length,
    "Protected project presence required",
  );
  const owned = projects[refs.indexOf(target.manifest.projectRef)];
  const ownedRef = target.manifest.projectRef;
  const deletionObservation = () => {
    const observed = Date.now(),
      clock = disposalClock?.();
    const wallBeforeDeadline = observed < Date.parse(target.manifest.expiresAt);
    return {
      observedAt: new Date(observed).toISOString(),
      deleteBy: target.manifest.expiresAt,
      elapsedSincePostMs: clock?.elapsedMs ?? null,
      deadlineStatus:
        !wallBeforeDeadline || clock?.beforeDeadline === false
          ? "late"
          : clock?.beforeDeadline === true
            ? "within"
            : "unknown",
      wallBeforeDeadline,
      monotonicAvailable: clock?.beforeDeadline != null,
    };
  };
  const intent = path.join(directory, "delete-intent.jsonl");
  // After interruption/uncertain DELETE, GET reconciliation is allowed; another
  // DELETE is not. The one-use intent survives failed responses/process exits.
  const alreadyIssued = await fs.stat(intent).then(
    () => true,
    (error) => {
      if (error.code === "ENOENT") return false;
      throw error;
    },
  );
  if (!owned) {
    assert(alreadyIssued, "Missing project without an owned deletion intent");
    const observation = deletionObservation();
    await durableAppend(observationFile, {
      phase: "absent",
      protectedPresent: true,
      deleteReplayed: false,
      ...observation,
    });
    return observation;
  }
  assertOwnedProject(owned, target.manifest);
  assert(
    !alreadyIssued,
    "Deletion outcome unresolved: reconcile read-only; never replay",
  );
  await durableAppend(
    intent,
    {
      projectRef: ownedRef,
      nonce: target.manifest.nonce,
      at: new Date().toISOString(),
      retained: true,
    },
    "wx",
  );
  try {
    await request("/" + ownedRef, "DELETE");
    await durableAppend(observationFile, {
      phase: "delete_returned_success",
      at: new Date().toISOString(),
      projectRef: ownedRef,
    });
  } catch (error) {
    await durableAppend(observationFile, {
      phase: "delete_outcome_uncertain",
      at: new Date().toISOString(),
      failure: safeFailure(error),
    });
    throw error;
  }
  const after = await request("");
  assert(Array.isArray(after));
  const afterRefs = after.map(normalizeProjectReference);
  assert(
    afterRefs.includes(persistentProject) &&
      new Set(afterRefs).size === afterRefs.length,
  );
  const absent = !afterRefs.includes(ownedRef);
  const observation = deletionObservation();
  await durableAppend(observationFile, {
    phase: absent ? "absent" : "deletion_pending",
    protectedPresent: true,
    deleteReplayed: false,
    ...observation,
  });
  assert(absent, "Deletion pending: read-only reconciliation required");
  return observation;
}
