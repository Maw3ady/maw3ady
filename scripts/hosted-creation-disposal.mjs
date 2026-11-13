// Failure-only preparation cleanup. Explicit transport/credential required;
// no CLI, default network, credential lookup, workload or mutation recovery.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { authorizeCreationDisposal } from "./hosted-booking-target.mjs";
import {
  ensureEvidenceDirectory,
  normalizeProjectIdentity,
  validateCreationProof,
  validateCreationReceipt,
  safeCreationFailure,
} from "./hosted-project-creation.mjs";
import {
  prepareUnstartedDisposal,
  retainDiagnosticEvidence,
  disposeDiagnosticProject,
  processExists,
} from "./hosted-diagnostic-control.mjs";

async function read(file) {
  const stat = await fs.lstat(file);
  assert(stat.isFile() && !stat.isSymbolicLink());
  return JSON.parse(await fs.readFile(file, "utf8"));
}
async function save(file, value) {
  const handle = await fs.open(file, "wx");
  try {
    await handle.writeFile(JSON.stringify(value, null, 2) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
}
async function creationInventory(directory, ownerFile) {
  const names = await fs.readdir(directory),
    files = {};
  const allowed = new Set([
    "before.json",
    "create-intent.json",
    "created.json",
    "creation-proof.json",
    "failure.json",
    "owner-settled.json",
    "lease-surrendered.json",
  ]);
  for (const name of names.sort()) {
    assert(
      allowed.has(name),
      "Unreviewed creation artifact; reconcile before disposal",
    );
    const file = path.join(directory, name),
      stat = await fs.lstat(file);
    assert(stat.isFile() && !stat.isSymbolicLink());
    files[name] = createHash("sha256")
      .update(await fs.readFile(file))
      .digest("hex");
  }
  const stat = await fs.lstat(ownerFile);
  assert(stat.isFile() && !stat.isSymbolicLink());
  return {
    directory,
    files,
    ownerClaimSha256: createHash("sha256")
      .update(await fs.readFile(ownerFile))
      .digest("hex"),
  };
}
export async function disposeUnpreparedCreation({
  root,
  creationDirectory,
  disposalDirectory,
  approval,
  accessToken,
  transport,
  verifyExternalEvidence: verifyCoordinatorEvidence = async () => {},
  disposalClock,
  observationDirectory,
}) {
  assert(
    typeof transport === "function" &&
      typeof accessToken === "string" &&
      accessToken.length >= 20,
  );
  const repo = await fs.realpath(root),
    creation = path.resolve(creationDirectory),
    disposal = path.resolve(disposalDirectory);
  assert(creation.startsWith(path.join(repo, ".supabase") + path.sep));
  assert.equal(await fs.realpath(creation), creation);
  assert.notEqual(creation, disposal);
  assert(/^[a-f0-9]{48}$/.test(approval?.nonce ?? ""));
  const ownerFile = path.join(
    repo,
    ".supabase/managed-diagnostic-creations",
    approval.nonce + ".json",
  );
  const owner = await read(ownerFile);
  assert.equal(owner.directory, creation);
  assert.equal(owner.nonce, approval.nonce);
  assert.equal(owner.candidateFingerprint, approval.candidateFingerprint);
  const settled = await read(path.join(creation, "owner-settled.json"));
  assert.equal(settled.ownerPid, owner.ownerPid);
  assert.equal(settled.nonce, owner.nonce);
  assert.equal(settled.candidateFingerprint, owner.candidateFingerprint);
  assert.equal(settled.settled, true);
  assert(Number.isInteger(owner.ownerPid) && owner.ownerPid > 0);
  if (owner.ownerPid !== process.pid)
    assert(
      !processExists(owner.ownerPid),
      "Creation owner still exists; do not dispose its target",
    );
  if (settled.workloadLeaseIssued) {
    const surrendered = await read(
      path.join(creation, "lease-surrendered.json"),
    ).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (surrendered) {
      assert.equal(surrendered.ownerPid, owner.ownerPid);
      assert.equal(surrendered.nonce, owner.nonce);
      assert.equal(
        surrendered.candidateFingerprint,
        owner.candidateFingerprint,
      );
      assert.equal(surrendered.surrendered, true);
      assert.equal(surrendered.workloadResumable, false);
    } else
      assert(
        owner.ownerPid !== process.pid && !processExists(owner.ownerPid),
        "Issued workload owner requires normal runner reconciliation",
      );
    // The shared exclusive target latch below still forbids taking over any
    // claimed/partial runner. Owner absence never authorizes workload resumption.
  } else assert.equal(settled.workloadLeaseIssued, false);
  const baseline = await read(path.join(creation, "before.json"));
  const intent = await read(path.join(creation, "create-intent.json"));
  const response = await read(path.join(creation, "created.json"));
  assert.equal(intent.ownerPid, owner.ownerPid);
  assert.equal(intent.nonce, owner.nonce);
  assert.equal(intent.candidateFingerprint, owner.candidateFingerprint);
  // Validate direct-response ownership before any target GET. This receipt check
  // cannot authorize work or disposal; the capability additionally needs a fresh
  // exact GET (or the already-retained disposal binding during reconciliation).
  const partial = {
    version: 2,
    nonce: owner.nonce,
    candidateFingerprint: owner.candidateFingerprint,
    baseline,
    intent,
    response,
  };
  validateCreationReceipt(partial, approval);
  await ensureEvidenceDirectory(root, disposal);
  await ensureEvidenceDirectory(
    root,
    path.join(repo, ".supabase/managed-diagnostic-targets"),
  );
  try {
    const inventoryPath = path.join(disposal, "creation-retention.json");
    const inventory = await read(inventoryPath).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    const observed = await creationInventory(creation, ownerFile);
    if (inventory)
      assert.deepEqual(
        observed,
        inventory,
        "Original creation evidence changed",
      );
    else await save(inventoryPath, observed);
    const verifyExternalEvidence = async () => {
      assert.deepEqual(
        await creationInventory(creation, ownerFile),
        inventory ?? observed,
        "Original creation evidence changed",
      );
      await verifyCoordinatorEvidence();
    };
    const binding = await read(path.join(disposal, "binding.json")).catch(
      (error) => {
        if (error.code === "ENOENT") return null;
        throw error;
      },
    );
    let proof;
    if (binding) {
      assert.deepEqual(binding.approval, approval);
      proof = binding.manifest.creationProof;
      assert.deepEqual(proof.intent, intent);
      assert.deepEqual(proof.response, response);
      assert.deepEqual(proof.baseline, baseline);
      validateCreationProof(proof, approval);
      // Existing target latch, stop record and retention are checked by the
      // shared disposer. Its uncertain-DELETE path reconciles using GET only.
    } else {
      const result = await transport(
        "https://api.supabase.com/v1/projects/" + response.project.ref,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${accessToken}` },
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        },
      );
      assert.equal(result.status, 200);
      proof = {
        ...partial,
        readback: {
          status: 200,
          project: normalizeProjectIdentity(await result.json()),
        },
      };
      validateCreationProof(proof, approval);
    }
    const target = authorizeCreationDisposal(proof, approval);
    if (!binding) {
      await prepareUnstartedDisposal(repo, target, disposal, approval);
      await save(path.join(disposal, "creation-evidence.json"), {
        owner,
        settled,
        baseline,
        intent,
        response,
      });
      await retainDiagnosticEvidence(disposal);
    }
    await verifyExternalEvidence();
    const disposalOutcome = await disposeDiagnosticProject({
      root: repo,
      target,
      directory: disposal,
      accessToken,
      transport,
      verifyExternalEvidence,
      disposalClock,
      observationDirectory,
    });
    await verifyExternalEvidence();
    await retainDiagnosticEvidence(
      observationDirectory ?? disposal,
      "final-retention.jsonl",
    );
    return {
      projectRef: response.project.ref,
      deleted: true,
      workloadAuthorized: false,
      disposal: disposalOutcome,
    };
  } catch (error) {
    const failure = {
      operation: "creation_disposal",
      validation: safeCreationFailure(error),
    };
    await save(
      path.join(
        observationDirectory ?? disposal,
        "creation-disposal-failure.json",
      ),
      failure,
    ).catch(() => {});
    // Never propagate a provider body, parser excerpt or transport message.
    throw Object.assign(new Error("CREATION_DISPOSAL_FAILED"), { failure });
  }
}
