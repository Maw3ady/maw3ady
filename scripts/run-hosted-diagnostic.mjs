// One explicit, newly approved creation. No environment/credential discovery,
// creation retry, workload resume, fault removal or mutation recovery.
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  approvalCheck,
  prepareDiagnosticCreation,
  creationLeaseRemaining,
  surrenderCreationLease,
  ensureEvidenceDirectory,
  normalizeProjectDetail,
  validateCreationProof,
  safeCreationFailure,
  creationDisposalClock,
} from "./hosted-project-creation.mjs";
import { disposeUnpreparedCreation } from "./hosted-creation-disposal.mjs";
import { authorizeReceiptDisposal } from "./hosted-booking-target.mjs";
import {
  hash,
  safeFailure,
  disposeDiagnosticProject,
  retainDiagnosticEvidence,
  reconcileOwnedCommands,
  processExists,
} from "./hosted-diagnostic-control.mjs";
import { runDiagnostic, diagnosticSources } from "./test-hosted-diagnostic.mjs";

const defaultRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const require = createRequire(import.meta.url);
const desiredAuth = Object.freeze({
  site_url: "http://127.0.0.1:3000",
  uri_allow_list: "http://127.0.0.1:3000/verify,http://127.0.0.1:3000/recover",
  jwt_exp: 120,
  mailer_autoconfirm: false,
  external_email_enabled: true,
  password_min_length: 12,
  mfa_totp_enroll_enabled: true,
  mfa_totp_verify_enabled: true,
  refresh_token_rotation_enabled: true,
});
export async function saveDiagnosticFile(file, value) {
  const handle = await fs.open(file, "wx", 0o600);
  try {
    await handle.writeFile(JSON.stringify(value, null, 2) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
}
async function read(file) {
  const stat = await fs.lstat(file);
  assert(stat.isFile() && !stat.isSymbolicLink());
  return JSON.parse(await fs.readFile(file, "utf8"));
}
async function exists(file) {
  return fs.lstat(file).then(
    () => true,
    (e) => {
      if (e.code === "ENOENT") return false;
      throw e;
    },
  );
}
function check(ok, code) {
  if (!ok) throw Object.assign(new Error(code), { coordinatorCode: code });
}
function failure(error, stage) {
  return {
    stage,
    error: safeFailure(error),
    setup: safeCreationFailure(error),
    code: /^COORDINATOR_[A-Z_]+$/.test(error?.coordinatorCode ?? "")
      ? error.coordinatorCode
      : "COORDINATOR_STOPPED",
  };
}
async function runtimePins() {
  assert.equal(process.version, "v20.20.2");
  const cli = path.join(
    path.dirname(require.resolve("@supabase/cli-windows-x64/package.json")),
    "bin/supabase.exe",
  );
  const result = await promisify(execFile)(cli, ["--version"], {
    timeout: 10000,
    windowsHide: true,
  });
  assert.equal(result.stdout.trim(), "2.110.0");
  return { node: process.version, cli: "2.110.0" };
}
function pricingCheck(pricing, approval, now) {
  check(
    pricing.organizationId === approval.organizationId &&
      pricing.monthlyComputeUsd === 10 &&
      pricing.hourlyComputeUsd === 0.01344 &&
      pricing.maximumProjectHours === 4 &&
      pricing.computeReserveUsd === 0.06 &&
      pricing.meteredReserveUsd === 0.09 &&
      pricing.taxReserveUsd === 0.1 &&
      pricing.conservativeTotalUsd === 0.25 &&
      pricing.conservativeTotalUsd <= approval.maximumCostUsd &&
      typeof pricing.checkedAt === "string" &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?(?:Z|[+-]\d{2}:\d{2})$/.test(
        pricing.checkedAt,
      ) &&
      Number.isFinite(Date.parse(pricing.checkedAt)) &&
      now >= Date.parse(pricing.checkedAt) &&
      now - Date.parse(pricing.checkedAt) < 1800000,
    "COORDINATOR_FRESH_PRICING_REQUIRED",
  );
}
// All bytes stay in memory. Non-success responses are not parsed or retained;
// malformed successful JSON produces a constant error, never parser excerpts.
export async function managementRequest(transport, accessToken, input, signal) {
  const response = await transport("https://api.supabase.com" + input.route, {
    method: input.method,
    redirect: "error",
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(
        input.route === "/v1/projects" && input.method === "POST"
          ? 45000
          : 15000,
      ),
    ]),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return { status: response.status, body: null };
  }
  const reader = response.body?.getReader();
  check(reader, "COORDINATOR_RESPONSE_MISSING");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      size += item.value.byteLength;
      check(size <= 2 * 1024 * 1024, "COORDINATOR_RESPONSE_TOO_LARGE");
      chunks.push(item.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    check(false, "COORDINATOR_RESPONSE_JSON_INVALID");
  }
  return {
    status: response.status,
    body,
    requestId: response.headers.get("sb-request-id") ?? undefined,
  };
}
async function externalInventory(root, directory, approval) {
  const files = {};
  async function add(file, label) {
    const stat = await fs.lstat(file);
    assert(!stat.isSymbolicLink() && (await fs.realpath(file)) === file);
    if (stat.isDirectory()) {
      for (const name of (await fs.readdir(file)).sort())
        await add(path.join(file, name), label + "/" + name);
    } else {
      assert(stat.isFile());
      files[label] = hash(await fs.readFile(file));
    }
  }
  for (const name of [
    "approval.json",
    "pricing.json",
    "source.json",
    "attempt.json",
    "deadlines.json",
    "setup",
    "creation",
    "failure.json",
  ])
    if (await exists(path.join(directory, name)))
      await add(path.join(directory, name), name);
  await add(
    path.join(
      root,
      ".supabase/managed-diagnostic-creations",
      approval.nonce + ".json",
    ),
    "owner-claim",
  );
  return files;
}
async function retainSetup(root, directory, approval, filename) {
  const file = path.join(directory, filename);
  let files;
  if (await exists(file)) files = (await read(file)).files;
  else {
    files = await externalInventory(root, directory, approval);
    await saveDiagnosticFile(file, { files });
  }
  const verify = async () => {
    const current = await externalInventory(root, directory, approval);
    // A later coordinator failure is supplemental evidence, not a replacement
    // of the frozen pre-run setup. Reconciliation retains it separately below.
    if (!Object.hasOwn(files, "failure.json")) delete current["failure.json"];
    assert.deepEqual(current, files, "Setup evidence changed before disposal");
  };
  await verify();
  return verify;
}
async function setupProject({
  proof,
  approval,
  request,
  guard,
  databasePassword,
  databaseCa,
  directory,
  wait,
}) {
  const limits = validateCreationProof(proof, approval),
    p = limits.project;
  const prefix = "/v1/projects/" + p.ref;
  const same = (raw) => {
    const detail = normalizeProjectDetail(raw);
    for (const field of [
      "ref",
      "name",
      "organizationSlug",
      "region",
      "createdAt",
    ])
      assert.equal(detail[field], p[field]);
    assert.equal(detail.database.postgres_engine, "17");
    assert.equal(detail.database.release_channel, "ga");
    assert.match(detail.database.version, /^17\./);
    return detail;
  };
  const get = async (route) => {
    const result = await request({ method: "GET", route: prefix + route });
    check(result.status === 200, "COORDINATOR_SETUP_READ_FAILED");
    return result.body;
  };
  let detail;
  for (let sample = 0; sample < 60; sample++) {
    guard();
    detail = same(await get(""));
    if (detail.status === "ACTIVE_HEALTHY") break;
    check(detail.status === "COMING_UP", "COORDINATOR_PROJECT_NOT_HEALTHY");
    await wait(5000);
  }
  check(detail.status === "ACTIVE_HEALTHY", "COORDINATOR_PROJECT_NOT_HEALTHY");
  const addons = await get("/billing/addons");
  check(
    Array.isArray(addons.selected_addons) &&
      addons.selected_addons.length === 1 &&
      addons.selected_addons[0].type === "compute_instance" &&
      addons.selected_addons[0].variant?.id === "ci_micro",
    "COORDINATOR_MICRO_ONLY_REQUIRED",
  );
  await saveDiagnosticFile(path.join(directory, "setup/compute.json"), {
    compute: "micro",
    additionalAddons: 0,
  });
  const poolers = await get("/config/database/pooler");
  check(Array.isArray(poolers), "COORDINATOR_POOLER_INVALID");
  const choices = poolers.filter(
    (x) =>
      x.database_type === "PRIMARY" &&
      ((x.pool_mode === "session" && x.db_port === 5432) ||
        (x.pool_mode === "transaction" && x.db_port === 6543)) &&
      x.db_user === "postgres." + p.ref &&
      x.db_name === "postgres" &&
      /^aws-[0-9]+-eu-west-1\.pooler\.supabase\.com$/.test(x.db_host),
  );
  check(
    choices.length > 0 && new Set(choices.map((x) => x.db_host)).size === 1,
    "COORDINATOR_SESSION_POOLER_REQUIRED",
  );
  const pool = choices[0];
  // Official endpoint documentation: the same shared PRIMARY host/user uses
  // 5432 for session mode and 6543 for transaction mode. Never derive the host
  // from region or select the dedicated/read-replica endpoint. No pooler PATCH.
  const keys = await get("/api-keys?reveal=true");
  check(Array.isArray(keys), "COORDINATOR_KEYS_INVALID");
  const modern = {};
  for (const kind of ["publishable", "secret"]) {
    const found = keys.filter((k) => k.type === kind);
    check(found.length <= 1, "COORDINATOR_KEY_SELECTION_AMBIGUOUS");
    let key = found[0];
    if (!key) {
      await saveDiagnosticFile(
        path.join(directory, `setup/${kind}-key-intent.json`),
        { projectRef: p.ref, type: kind, dispatches: 1 },
      );
      const result = await request({
        method: "POST",
        route: prefix + "/api-keys",
        body: { type: kind, name: "diagnostic_" + kind },
      });
      check(result.status === 201, "COORDINATOR_KEY_OUTCOME_UNCERTAIN");
      key = result.body;
    }
    check(
      key?.type === kind &&
        typeof key.api_key === "string" &&
        key.api_key.startsWith("sb_" + kind + "_") &&
        key.api_key.length >= 30,
      "COORDINATOR_KEY_INVALID",
    );
    modern[kind] = key.api_key;
  }
  const auth = await get("/config/auth");
  await saveDiagnosticFile(path.join(directory, "setup/auth-intent.json"), {
    projectRef: p.ref,
    desired: desiredAuth,
    beforeFieldTypes: Object.fromEntries(
      Object.keys(desiredAuth).map((k) => [k, typeof auth?.[k]]),
    ),
    dispatches: 1,
  });
  const patch = await request({
    method: "PATCH",
    route: prefix + "/config/auth",
    body: desiredAuth,
  });
  check(patch.status === 200, "COORDINATOR_AUTH_OUTCOME_UNCERTAIN");
  const after = await get("/config/auth");
  check(
    Object.entries(desiredAuth).every(([k, v]) => after[k] === v),
    "COORDINATOR_AUTH_READBACK_MISMATCH",
  );
  await saveDiagnosticFile(path.join(directory, "setup/auth-verified.json"), {
    desired: desiredAuth,
    exactReadback: true,
    emailDelivery: "pending",
  });
  const signing = await get("/config/auth/signing-keys");
  check(
    Array.isArray(signing.keys) &&
      signing.keys.some(
        (k) =>
          k.status === "in_use" && ["ES256", "RS256"].includes(k.algorithm),
      ),
    "COORDINATOR_ASYMMETRIC_SIGNING_REQUIRED",
  );
  const credentials = {
    apiUrl: `https://${p.ref}.supabase.co`,
    publishableKey: modern.publishable,
    secretKey: modern.secret,
    databaseUrl: `postgresql://${pool.db_user}:${encodeURIComponent(databasePassword)}@${pool.db_host}:5432/postgres`,
    databaseCa,
  };
  const manifest = {
    version: 1,
    purpose: "maw3ady-hosted-booking-acceptance",
    approved: true,
    kind: "fresh-project",
    projectRef: p.ref,
    projectName: p.name,
    organizationId: p.organizationSlug,
    region: p.region,
    nonce: approval.nonce,
    createdAt: p.createdAt,
    expiresAt: new Date(limits.deleteBy).toISOString(),
    operations: ["migrate", "fixtures", "application", "storage-cleanup"],
    publishableKeySha256: hash(modern.publishable),
    secretKeySha256: hash(modern.secret),
    databaseCaSha256: hash(databaseCa),
    databaseHost: pool.db_host,
    databaseUser: pool.db_user,
    creationProof: proof,
  };
  await saveDiagnosticFile(
    path.join(directory, "setup/manifest.json"),
    manifest,
  );
  detail = same(await get(""));
  check(detail.status === "ACTIVE_HEALTHY", "COORDINATOR_PROJECT_NOT_HEALTHY");
  const attestation = {
    ref: p.ref,
    name: p.name,
    organization_slug: p.organizationSlug,
    region: p.region,
    created_at: p.createdAt,
    status: detail.status,
    databaseVersion: detail.database.version,
    checkedAt: new Date().toISOString(),
  };
  await saveDiagnosticFile(
    path.join(directory, "setup/attestation.json"),
    attestation,
  );
  guard();
  return { credentials, manifest, attestation };
}

export async function coordinateDiagnostic(options, runtime = {}) {
  const { approval, pricing, accessToken, databaseCa } = options;
  const root = await fs.realpath(options.root ?? defaultRoot);
  const transport = runtime.transport ?? globalThis.fetch; // capture before runner replaces fetch
  const sourceReader = runtime.sources ?? diagnosticSources;
  for (const [value, keys] of [
    [
      approval,
      [
        "version",
        "purpose",
        "approved",
        "nonce",
        "candidateFingerprint",
        "candidateCommit",
        "projectName",
        "organizationId",
        "region",
        "selectedMutation",
        "maximumCostUsd",
        "quotedMonthlyComputeUsd",
        "disposeAfterAttempt",
        "databaseCaSha256",
        "approvedAt",
        "createBy",
      ],
    ],
    [
      pricing,
      [
        "organizationId",
        "monthlyComputeUsd",
        "hourlyComputeUsd",
        "maximumProjectHours",
        "computeReserveUsd",
        "meteredReserveUsd",
        "taxReserveUsd",
        "conservativeTotalUsd",
        "checkedAt",
      ],
    ],
  ])
    check(
      value &&
        Object.keys(value).length === keys.length &&
        Object.keys(value).every((k) => keys.includes(k)),
      "COORDINATOR_UNREVIEWED_INPUT_FIELDS",
    );
  approvalCheck(approval, Date.now());
  pricingCheck(pricing, approval, Date.now());
  check(
    typeof accessToken === "string" && accessToken.length >= 20,
    "COORDINATOR_EXPLICIT_TOKEN_REQUIRED",
  );
  check(
    typeof databaseCa === "string" &&
      databaseCa.startsWith("-----BEGIN CERTIFICATE-----") &&
      !databaseCa.includes("PRIVATE KEY") &&
      hash(databaseCa) === approval.databaseCaSha256,
    "COORDINATOR_CA_BINDING_REQUIRED",
  );
  const pins = await (runtime.pins ?? runtimePins)();
  const source = await sourceReader(root),
    candidate = await read(
      path.join(root, "docs/development/MANAGED_HTTP_CANDIDATE.json"),
    );
  check(
    source.fingerprint === approval.candidateFingerprint &&
      candidate.acceptanceFingerprint === source.fingerprint &&
      /^[a-f0-9]{40}$/.test(approval.candidateCommit ?? "") &&
      source.head === approval.candidateCommit,
    "COORDINATOR_CANDIDATE_CHANGED",
  );
  const directory = await ensureEvidenceDirectory(
    root,
    options.directory,
    true,
  );
  await ensureEvidenceDirectory(root, path.join(directory, "setup"));
  await saveDiagnosticFile(path.join(directory, "approval.json"), approval);
  await saveDiagnosticFile(path.join(directory, "pricing.json"), pricing);
  await saveDiagnosticFile(path.join(directory, "source.json"), source);
  await saveDiagnosticFile(path.join(directory, "attempt.json"), {
    ownerPid: process.pid,
    pins,
    startedAt: new Date().toISOString(),
    workloadResumable: false,
  });
  const lifetime = new AbortController();
  const stop = () => lifetime.abort();
  const signal = runtime.signal;
  signal?.addEventListener("abort", stop, { once: true });
  if (signal?.aborted) stop();
  let timer,
    prepared,
    stage = "creation",
    calls = 0,
    result;
  const databasePassword = randomBytes(36).toString("base64url");
  const request = async (input) => {
    lifetime.signal.throwIfAborted();
    check(++calls <= 120, "COORDINATOR_MANAGEMENT_REQUEST_BOUND");
    if (prepared) {
      creationLeaseRemaining(prepared.lease, prepared.proof, approval);
      const prefix = "/v1/projects/" + prepared.proof.response.project.ref;
      check(
        (input.method === "GET" &&
          [
            "",
            "/billing/addons",
            "/config/database/pooler",
            "/api-keys?reveal=true",
            "/config/auth",
            "/config/auth/signing-keys",
          ].some((s) => input.route === prefix + s)) ||
          (input.method === "POST" && input.route === prefix + "/api-keys") ||
          (input.method === "PATCH" && input.route === prefix + "/config/auth"),
        "COORDINATOR_SETUP_ROUTE_REFUSED",
      );
    } else if (input.method === "POST")
      pricingCheck(pricing, approval, Date.now());
    return managementRequest(transport, accessToken, input, lifetime.signal);
  };
  try {
    prepared = await prepareDiagnosticCreation({
      root,
      directory: path.join(directory, "creation"),
      approval,
      databasePassword,
      request,
      monotonicNow: runtime.monotonicNow,
    });
    const limits = validateCreationProof(prepared.proof, approval);
    await saveDiagnosticFile(path.join(directory, "deadlines.json"), {
      workBy: new Date(limits.workBy).toISOString(),
      deleteBy: new Date(limits.deleteBy).toISOString(),
      basis: "earlier_of_local_POST_and_provider_time",
      backendDrain: "unproved",
    });
    timer = setTimeout(
      stop,
      creationLeaseRemaining(prepared.lease, prepared.proof, approval),
    );
    stage = "setup";
    const setup = await setupProject({
      ...prepared,
      approval,
      request,
      guard: () =>
        creationLeaseRemaining(prepared.lease, prepared.proof, approval),
      databasePassword,
      databaseCa,
      directory,
      wait:
        runtime.wait ??
        ((ms) =>
          new Promise((resolve, reject) => {
            const timeout = setTimeout(done, ms);
            function done() {
              lifetime.signal.removeEventListener("abort", aborted);
              resolve();
            }
            function aborted() {
              clearTimeout(timeout);
              lifetime.signal.removeEventListener("abort", aborted);
              reject(new Error("COORDINATOR_STOPPED"));
            }
            lifetime.signal.addEventListener("abort", aborted, { once: true });
            if (lifetime.signal.aborted) aborted();
          })),
    });
    stage = "runner";
    const verifyExternalEvidence = await retainSetup(
      root,
      directory,
      approval,
      "setup-retention.json",
    );
    result = await runDiagnostic(
      {
        ...setup,
        approval,
        management: { accessToken },
        output: path.join(directory, "run"),
      },
      prepared.lease,
      {
        ...runtime.runner,
        root,
        transport,
        sources: sourceReader,
        signal: lifetime.signal,
        verifyExternalEvidence,
        disposalClock: () => creationDisposalClock(prepared.lease),
      },
    );
  } catch (error) {
    result = {
      exitCode: 1,
      acceptance: "incomplete",
      failure: failure(error, stage),
      deleted: false,
    };
    let failureRetained = false;
    await saveDiagnosticFile(
      path.join(directory, "failure.json"),
      result.failure,
    ).then(
      () => {
        failureRetained = true;
      },
      () => {},
    );
    const latch =
      prepared &&
      path.join(
        root,
        ".supabase/managed-diagnostic-targets",
        prepared.proof.response.project.ref + ".jsonl",
      );
    if (!failureRetained)
      result.cleanup = "failure_evidence_unretained_no_delete";
    else if (!latch || !(await exists(latch))) {
      try {
        if (prepared) await surrenderCreationLease(prepared.lease);
        const verifyExternalEvidence = await retainSetup(
          root,
          directory,
          approval,
          "setup-disposal-retention.json",
        );
        const disposed = await disposeUnpreparedCreation({
          root,
          creationDirectory: path.join(directory, "creation"),
          disposalDirectory: path.join(directory, "unstarted-disposal"),
          approval,
          accessToken,
          transport,
          verifyExternalEvidence,
          disposalClock: prepared
            ? () => creationDisposalClock(prepared.lease)
            : undefined,
        });
        result.deleted = true;
        result.disposal = disposed.disposal;
      } catch (cleanupError) {
        result.cleanupFailure = failure(cleanupError, "unstarted_disposal");
      }
    } else result.cleanup = "claimed_attempt_requires_disposal_reconciliation";
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
  await saveDiagnosticFile(
    path.join(directory, "coordinator-completion.json"),
    {
      ...result,
      completedAt: new Date().toISOString(),
      managementRequests: calls,
      emailDelivery: "pending",
      hours65: "unrun",
      noAutomaticRetry: true,
    },
  );
  await retainDiagnosticEvidence(directory, "final-retention.jsonl");
  return result;
}

// Reconciliation never calls preparation, config writes, DB work or DELETE twice.
export async function reconcileDiagnostic(options, runtime = {}) {
  check(
    typeof options.accessToken === "string" && options.accessToken.length >= 20,
    "COORDINATOR_EXPLICIT_TOKEN_REQUIRED",
  );
  const root = await fs.realpath(options.root ?? defaultRoot),
    directory = path.resolve(options.directory);
  assert(
    directory.startsWith(path.join(root, ".supabase") + path.sep) &&
      (await fs.realpath(directory)) === directory,
  );
  const approval = await read(path.join(directory, "approval.json"));
  const owner = await read(path.join(directory, "attempt.json"));
  assert(
    owner.ownerPid !== process.pid && !processExists(owner.ownerPid),
    "Coordinator owner still exists",
  );
  const transport = runtime.transport ?? globalThis.fetch;
  const creation = await read(path.join(directory, "creation/created.json"));
  const latchPath = path.join(
    root,
    ".supabase/managed-diagnostic-targets",
    creation.project.ref + ".jsonl",
  );
  const verifyOriginal = await retainSetup(
    root,
    directory,
    approval,
    (await exists(path.join(directory, "setup-disposal-retention.json")))
      ? "setup-disposal-retention.json"
      : "setup-retention.json",
  );
  const verifySupplement = await retainSetup(
    root,
    directory,
    approval,
    "reconciliation-retention.json",
  );
  const verifyExternalEvidence = async () => {
    await verifyOriginal();
    await verifySupplement();
  };
  // New observations never append to a file covered by an earlier final hash.
  const observationDirectory = await ensureEvidenceDirectory(
    root,
    path.join(directory, "reconciliations", randomBytes(12).toString("hex")),
    true,
  );
  await saveDiagnosticFile(
    path.join(observationDirectory, "prior-evidence.json"),
    {
      sourceDirectory: directory,
      setupRetentionSha256: hash(
        await fs.readFile(
          path.join(directory, "reconciliation-retention.json"),
        ),
      ),
    },
  );
  const latch = (await exists(latchPath))
    ? JSON.parse((await fs.readFile(latchPath, "utf8")).split("\n")[0])
    : null;
  if (!latch || latch.disposalOnly === true) {
    return disposeUnpreparedCreation({
      root,
      creationDirectory: path.join(directory, "creation"),
      disposalDirectory: path.join(directory, "unstarted-disposal"),
      approval,
      accessToken: options.accessToken,
      transport,
      verifyExternalEvidence,
      observationDirectory,
    });
  }
  const binding = await read(path.join(directory, "run/binding.json"));
  assert.deepEqual(binding.approval, approval);
  assert.deepEqual(
    binding.manifest.creationProof,
    await read(path.join(directory, "creation/creation-proof.json")),
  );
  const target = authorizeReceiptDisposal(binding.manifest, approval);
  const run = path.join(directory, "run");
  assert.equal(latch.directory, run);
  assert.equal(latch.nonce, approval.nonce);
  assert(!processExists(latch.ownerPid), "Runner owner still exists");
  const commands = await reconcileOwnedCommands(run);
  if (!(await exists(path.join(run, "owner-stopped.json"))))
    await saveDiagnosticFile(path.join(run, "owner-stopped.json"), {
      projectRef: creation.project.ref,
      nonce: approval.nonce,
      ownedConnectionsClosed: true,
      ...commands,
      ownerExit: "unknown",
      basis: "owner_absent_and_journaled_children_reconciled",
      backendDrain: "unproved",
    });
  if (!(await exists(path.join(run, "retention.jsonl"))))
    await retainDiagnosticEvidence(run);
  const disposal = await disposeDiagnosticProject({
    root,
    directory: run,
    target,
    accessToken: options.accessToken,
    transport,
    verifyExternalEvidence,
    observationDirectory,
  });
  await retainDiagnosticEvidence(observationDirectory, "final-retention.jsonl");
  return { deleted: true, disposal, acceptance: "incomplete", exitCode: 2 };
}

export async function coordinatorCli(args = process.argv.slice(2)) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(
      "run: node --experimental-websocket scripts/run-hosted-diagnostic.mjs run <approval.json> <management.json> <pricing.json> <public-ca.crt> <new-output-directory>\nreconcile: node --experimental-websocket scripts/run-hosted-diagnostic.mjs reconcile <management.json> <existing-output-directory>\nNo paid action is authorized by this command or its help. Approval is explicit; reconciliation is disposal-only.",
    );
    return;
  }
  const mode = args[0];
  assert(["run", "reconcile"].includes(mode));
  assert.equal(args.length, mode === "run" ? 6 : 3);
  const management = await read(args[mode === "run" ? 2 : 1]);
  const interrupt = new AbortController();
  const stop = () => interrupt.abort();
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    const result =
      mode === "run"
        ? await coordinateDiagnostic(
            {
              approval: await read(args[1]),
              accessToken: management.accessToken,
              pricing: await read(args[3]),
              databaseCa: await fs.readFile(args[4], "utf8"),
              directory: args[5],
            },
            { signal: interrupt.signal },
          )
        : await reconcileDiagnostic({
            accessToken: management.accessToken,
            directory: args[2],
          });
    console.log(
      JSON.stringify({
        exitCode: result.exitCode ?? 2,
        deleted: result.deleted === true,
        deadlineStatus: result.disposal?.deadlineStatus ?? "unknown",
        acceptance: "incomplete",
      }),
    );
    process.exitCode = result.exitCode ?? 2;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
  }
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  coordinatorCli().catch(() => {
    console.error(
      "Coordinator stopped; inspect sanitized receipts and reconcile exact owned disposal. No acceptance claimed.",
    );
    process.exitCode = 1;
  });
