// No default transport or credential discovery. The coordinator supplies a new
// approval and stays in this process for the entire diagnostic workload.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const protectedRef = "jaqeqcybxbknzmnlvfhu";
export const consumedDiagnosticProject = "exzmfarjmputmkgazqbl";
const forbidden = new Set([
  protectedRef,
  "twfstqbwffpmdelckyvy",
  consumedDiagnosticProject,
]);
const organization = "uvgllpppsdewybxirula";
const hour = 3600000;
const leases = new WeakMap();
const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const object = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const own = (value, key) => Object.hasOwn(value, key);
const type = (value) =>
  value === undefined
    ? "missing"
    : value === null
      ? "null"
      : Array.isArray(value)
        ? "array"
        : typeof value;
const statuses = new Set([
  "INACTIVE",
  "ACTIVE_HEALTHY",
  "ACTIVE_UNHEALTHY",
  "COMING_UP",
  "UNKNOWN",
  "GOING_DOWN",
  "INIT_FAILED",
  "REMOVED",
  "RESTORING",
  "UPGRADING",
  "PAUSING",
  "RESTORE_FAILED",
  "RESTARTING",
  "PAUSE_FAILED",
  "RESIZING",
]);
const shapeFields = [
  "ref",
  "id",
  "organization_slug",
  "organization_id",
  "name",
  "region",
  "created_at",
  "status",
  "database",
];
const databaseFields = [
  "host",
  "version",
  "postgres_engine",
  "release_channel",
];
class SetupFailure extends Error {
  constructor(code, stage, fields = [], operation = stage) {
    super(code);
    this.name = "SetupFailure";
    this.code = code;
    this.stage = stage;
    this.operation = operation;
    this.fields = Object.freeze(fields.map((field) => Object.freeze(field)));
    Object.freeze(this);
  }
}
function check(condition, code, stage) {
  if (!condition) throw new SetupFailure(code, stage);
}
function responseFailure(stage, field, expected, value, body) {
  // Only constant, allowlisted field paths and type tags; never unknown names,
  // response values, error messages/stacks, credentials, headers or full bodies.
  const fields = [{ field, expected, actual: type(value) }];
  if (object(body)) {
    for (const key of shapeFields)
      fields.push({ field: key, actual: type(body[key]) });
    if (object(body.database))
      for (const key of databaseFields)
        fields.push({
          field: "database." + key,
          actual: type(body.database[key]),
        });
  }
  throw new SetupFailure(
    "PROJECT_RESPONSE_INVALID",
    stage,
    fields.slice(0, 16),
  );
}
export function safeCreationFailure(error) {
  return error instanceof SetupFailure
    ? {
        code: error.code,
        stage: error.stage,
        operation: error.operation,
        fields: error.fields,
      }
    : {
        code: "SETUP_OPERATION_FAILED",
        stage: "operation",
        operation: "operation",
        fields: [],
      };
}
function field(body, key, stage, pattern, expected = "string") {
  const value = body[key];
  if (typeof value !== "string" || !pattern.test(value))
    responseFailure(stage, key, expected, value, body);
  return value;
}
function timestamp(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,7})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    ) &&
    Number.isFinite(Date.parse(value))
  );
}
export function normalizeProjectReference(body) {
  const stage = "project_identity";
  if (!object(body)) responseFailure(stage, "root", "object", body, body);
  // Canonical fields win. A present malformed canonical field never falls back.
  // Legacy fallback covers retained pre-alias responses, not opaque deprecated IDs.
  return field(body, own(body, "ref") ? "ref" : "id", stage, /^[a-z]{20}$/);
}
export function normalizeProjectIdentity(body) {
  const ref = normalizeProjectReference(body),
    stage = "project_identity";
  const organizationSlug = own(body, "organization_slug")
    ? field(body, "organization_slug", stage, /^[\w-]{1,100}$/)
    : field(body, "organization_id", stage, /^[a-z]{20}$/);
  const name = field(body, "name", stage, /^[^\r\n\u0000]{1,128}$/);
  const region = field(body, "region", stage, /^[a-z0-9-]{1,40}$/);
  if (!timestamp(body.created_at))
    responseFailure(
      stage,
      "created_at",
      "RFC3339 string",
      body.created_at,
      body,
    );
  return { ref, organizationSlug, name, region, createdAt: body.created_at };
}
export function normalizeCreateProject(body) {
  const identity = normalizeProjectIdentity(body);
  if (!statuses.has(body.status))
    responseFailure(
      "create_response",
      "status",
      "known status string",
      body.status,
      body,
    );
  // POST /v1/projects does not promise a database object. Do not read one here.
  return { ...identity, status: body.status };
}
export function normalizeProjectDetail(body) {
  const identity = normalizeProjectIdentity(body);
  if (!statuses.has(body.status))
    responseFailure(
      "project_detail",
      "status",
      "known status string",
      body.status,
      body,
    );
  if (!object(body.database))
    responseFailure(
      "project_detail",
      "database",
      "object",
      body.database,
      body,
    );
  const database = body.database;
  const patterns = {
    host: new RegExp("^db\\." + identity.ref + "\\.supabase\\.co$"),
    version: /^\d+\.\d+(?:\.\d+){0,3}$/,
    postgres_engine: /^\d{1,2}$/,
    release_channel: /^(ga|preview)$/,
  };
  for (const key of databaseFields)
    if (typeof database[key] !== "string" || !patterns[key].test(database[key]))
      responseFailure(
        "project_detail",
        "database." + key,
        "supported metadata string",
        database[key],
        body,
      );
  return {
    ...identity,
    status: body.status,
    database: Object.fromEntries(
      databaseFields.map((key) => [key, database[key]]),
    ),
  };
}
export function approvalCheck(approval, now) {
  check(
    object(approval) && approval.version === 2 && approval.approved === true,
    "NEW_V2_APPROVAL_REQUIRED",
    "approval",
  );
  check(
    approval.purpose === "maw3ady-managed-http-diagnostic" &&
      /^[a-f0-9]{48}$/.test(approval.nonce ?? "") &&
      /^[a-f0-9]{64}$/.test(approval.candidateFingerprint ?? "") &&
      approval.projectName ===
        "maw3ady-http-diagnostic-" + approval.nonce.slice(0, 12) &&
      approval.organizationId === organization &&
      approval.region === "eu-west-1" &&
      approval.selectedMutation === "booking-command" &&
      approval.maximumCostUsd === 1 &&
      approval.quotedMonthlyComputeUsd === 10 &&
      approval.disposeAfterAttempt === true,
    "APPROVAL_BINDING_INVALID",
    "approval",
  );
  check(
    timestamp(approval.approvedAt) &&
      timestamp(approval.createBy) &&
      Date.parse(approval.approvedAt) <= now &&
      now <= Date.parse(approval.createBy) &&
      Date.parse(approval.createBy) - Date.parse(approval.approvedAt) <=
        48 * hour,
    "CREATION_WINDOW_INVALID",
    "approval",
  );
}
function sameProject(project, expected) {
  return (
    project.ref === expected.ref &&
    project.name === expected.name &&
    project.organizationSlug === expected.organizationSlug &&
    project.region === expected.region &&
    project.createdAt === expected.createdAt
  );
}
export function validateCreationReceipt(proof, approval) {
  check(
    object(proof) &&
      proof.version === 2 &&
      object(proof.intent) &&
      timestamp(proof.intent.startedAt),
    "CREATION_PROOF_REQUIRED",
    "ownership",
  );
  const started = Date.parse(proof.intent.startedAt);
  approvalCheck(approval, started);
  check(
    proof.nonce === approval.nonce &&
      proof.candidateFingerprint === approval.candidateFingerprint &&
      proof.intent.method === "POST" &&
      proof.intent.route === "/v1/projects" &&
      proof.intent.dispatches === 1 &&
      proof.intent.compute === "micro" &&
      proof.intent.highAvailability === false &&
      Number.isInteger(proof.intent.ownerPid) &&
      proof.intent.ownerPid > 0 &&
      proof.intent.projectName === approval.projectName &&
      proof.intent.organizationSlug === approval.organizationId &&
      proof.intent.region === approval.region,
    "CREATION_INTENT_MISMATCH",
    "ownership",
  );
  const baseline = proof.baseline;
  check(
    object(baseline) &&
      baseline.complete === true &&
      baseline.route === "/v1/projects" &&
      timestamp(baseline.observedAt) &&
      Date.parse(baseline.observedAt) <= started &&
      Date.parse(baseline.observedAt) >= Date.parse(approval.approvedAt) &&
      Array.isArray(baseline.refs) &&
      baseline.refs.every(
        (ref) => typeof ref === "string" && /^[a-z]{20}$/.test(ref),
      ) &&
      new Set(baseline.refs).size === baseline.refs.length &&
      baseline.nameAbsent === true,
    "BEFORE_INVENTORY_REQUIRED",
    "ownership",
  );
  check(
    proof.response?.status === 201 && object(proof.response.project),
    "DIRECT_CREATE_RESPONSE_REQUIRED",
    "ownership",
  );
  const project = proof.response.project;
  check(
    /^[a-z]{20}$/.test(project.ref ?? "") &&
      !forbidden.has(project.ref) &&
      !baseline.refs.includes(project.ref) &&
      project.name === approval.projectName &&
      project.organizationSlug === approval.organizationId &&
      project.region === approval.region &&
      timestamp(project.createdAt) &&
      statuses.has(project.status),
    "CREATED_PROJECT_NOT_OWNED",
    "ownership",
  );
  // Provider creation time is retained as metadata, never compared to approval
  // to prove ordering. Earlier metadata only shortens local budgets; future
  // metadata cannot extend them. This does not explain the historical anomaly.
  const anchor = Math.min(started, Date.parse(project.createdAt));
  return {
    project,
    anchor,
    workBy: anchor + 3 * hour,
    deleteBy: anchor + 4 * hour,
  };
}
export function validateCreationProof(proof, approval) {
  const limits = validateCreationReceipt(proof, approval);
  check(
    proof.readback?.status === 200 &&
      object(proof.readback.project) &&
      sameProject(limits.project, proof.readback.project),
    "PROJECT_READBACK_MISMATCH",
    "ownership",
  );
  return limits;
}
function freeze(value) {
  if (object(value) || Array.isArray(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
async function writeOnce(file, value) {
  const handle = await fs.open(file, "wx");
  try {
    await handle.writeFile(JSON.stringify(value, null, 2) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
}
export async function ensureEvidenceDirectory(
  root,
  directory,
  exclusive = false,
) {
  const repo = await fs.realpath(root),
    output = path.resolve(directory);
  check(
    output.startsWith(path.join(repo, ".supabase") + path.sep),
    "EVIDENCE_DIRECTORY_INVALID",
    "inputs",
  );
  const parts = path.relative(repo, output).split(path.sep);
  let cursor = repo;
  for (const [index, part] of parts.entries()) {
    // Validate each existing ancestor before creating its child, including
    // junctions. No recursive mkdir through an unchecked .supabase ancestor.
    check(
      (await fs.realpath(cursor)) === cursor,
      "EVIDENCE_DIRECTORY_INVALID",
      "inputs",
    );
    cursor = path.join(cursor, part);
    let stat = await fs.lstat(cursor).catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    check(
      !(stat && exclusive && index === parts.length - 1),
      "EVIDENCE_ALREADY_EXISTS",
      "inputs",
    );
    if (!stat) {
      await fs.mkdir(cursor);
      stat = await fs.lstat(cursor);
    }
    check(
      stat.isDirectory() &&
        !stat.isSymbolicLink() &&
        (await fs.realpath(cursor)) === cursor,
      "EVIDENCE_DIRECTORY_INVALID",
      "inputs",
    );
  }
  return output;
}
export async function prepareDiagnosticCreation({
  root,
  directory,
  approval,
  request,
  databasePassword,
  wallNow = () => Date.now(),
  monotonicNow = () => performance.now(),
}) {
  approvalCheck(approval, wallNow());
  check(
    typeof request === "function" &&
      typeof databasePassword === "string" &&
      databasePassword.length >= 24,
    "EXPLICIT_CREATION_INPUTS_REQUIRED",
    "inputs",
  );
  const repo = await fs.realpath(root),
    output = await ensureEvidenceDirectory(root, directory, true);
  let stage = "claim";
  try {
    const registry = path.join(repo, ".supabase/managed-diagnostic-creations");
    await ensureEvidenceDirectory(root, registry);
    await writeOnce(path.join(registry, approval.nonce + ".json"), {
      version: 2,
      nonce: approval.nonce,
      candidateFingerprint: approval.candidateFingerprint,
      directory: output,
      ownerPid: process.pid,
    });
    stage = "before_inventory";
    const before = await request({ method: "GET", route: "/v1/projects" });
    check(
      before.status === 200 && Array.isArray(before.body),
      "COMPLETE_INVENTORY_REQUIRED",
      stage,
    );
    const projects = before.body.map(normalizeProjectIdentity);
    const baseline = {
      complete: true,
      route: "/v1/projects",
      observedAt: new Date(wallNow()).toISOString(),
      refs: projects.map((p) => p.ref).sort(),
      nameAbsent: !projects.some(
        (p) =>
          p.organizationSlug === approval.organizationId &&
          p.name === approval.projectName,
      ),
    };
    check(
      new Set(baseline.refs).size === baseline.refs.length &&
        baseline.nameAbsent,
      "PREEXISTING_PROJECT_REFUSED",
      stage,
    );
    await writeOnce(path.join(output, "before.json"), baseline);
    stage = "create_intent";
    const started = wallNow(),
      mono = monotonicNow();
    approvalCheck(approval, started);
    check(Number.isFinite(mono), "LOCAL_CLOCK_INVALID", stage);
    const intent = {
      method: "POST",
      route: "/v1/projects",
      dispatches: 1,
      ownerPid: process.pid,
      startedAt: new Date(started).toISOString(),
      projectName: approval.projectName,
      organizationSlug: approval.organizationId,
      region: approval.region,
      compute: "micro",
      highAvailability: false,
    };
    await writeOnce(path.join(output, "create-intent.json"), {
      nonce: approval.nonce,
      candidateFingerprint: approval.candidateFingerprint,
      ...intent,
    });
    stage = "pre_dispatch";
    const dispatchWall = wallNow(),
      dispatchElapsed = monotonicNow() - mono;
    approvalCheck(approval, dispatchWall);
    check(
      dispatchWall >= started &&
        Number.isFinite(dispatchElapsed) &&
        dispatchElapsed >= 0 &&
        dispatchElapsed < Date.parse(approval.createBy) - started &&
        dispatchWall < Date.parse(approval.createBy),
      "CREATION_WINDOW_INVALID",
      stage,
    );
    stage = "create_response";
    const response = await request({
      method: "POST",
      route: "/v1/projects",
      body: {
        db_pass: databasePassword,
        name: approval.projectName,
        organization_slug: approval.organizationId,
        region_selection: { type: "specific", code: approval.region },
        desired_instance_size: "micro",
        high_availability: false,
      },
    });
    check(response.status === 201, "CREATE_OUTCOME_UNCERTAIN", stage);
    const project = normalizeCreateProject(response.body);
    check(
      !forbidden.has(project.ref) &&
        !baseline.refs.includes(project.ref) &&
        project.name === approval.projectName &&
        project.organizationSlug === approval.organizationId &&
        project.region === approval.region,
      "CREATED_PROJECT_NOT_OWNED",
      stage,
    );
    const receipt = { status: 201, project };
    if (
      /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
        response.requestId ?? "",
      )
    )
      receipt.requestId = response.requestId;
    stage = "persist_create_receipt";
    await writeOnce(path.join(output, "created.json"), receipt);
    // Never fetch detail or perform later work until the direct POST identity is
    // durable. A receipt/storage/transport error consumes the intent: no retry.
    stage = "project_detail";
    const detail = await request({
      method: "GET",
      route: "/v1/projects/" + project.ref,
    });
    check(detail.status === 200, "PROJECT_DETAIL_UNAVAILABLE", stage);
    const readback = {
      status: 200,
      project: normalizeProjectDetail(detail.body),
    };
    const proof = freeze({
      version: 2,
      nonce: approval.nonce,
      candidateFingerprint: approval.candidateFingerprint,
      intent,
      baseline,
      response: receipt,
      readback,
    });
    const limits = validateCreationProof(proof, approval);
    await writeOnce(path.join(output, "creation-proof.json"), proof);
    await writeOnce(path.join(output, "owner-settled.json"), {
      ownerPid: process.pid,
      nonce: approval.nonce,
      candidateFingerprint: approval.candidateFingerprint,
      settled: true,
      workloadLeaseIssued: true,
    });
    const lease = Object.freeze({});
    leases.set(lease, {
      output,
      approval,
      proofHash: digest(proof),
      mono,
      monotonicNow,
      wallNow,
      started,
      limits,
      used: false,
      surrendered: false,
    });
    return { proof, lease };
  } catch (error) {
    const failure =
      error instanceof SetupFailure
        ? new SetupFailure(error.code, error.stage, error.fields, stage)
        : new SetupFailure("SETUP_OPERATION_FAILED", stage);
    await writeOnce(
      path.join(output, "failure.json"),
      safeCreationFailure(failure),
    ).catch(() => {});
    await writeOnce(path.join(output, "owner-settled.json"), {
      ownerPid: process.pid,
      nonce: approval.nonce,
      candidateFingerprint: approval.candidateFingerprint,
      settled: true,
      workloadLeaseIssued: false,
    }).catch(() => {});
    throw failure;
  }
}
export function consumeCreationLease(lease, proof, approval) {
  const state = leases.get(lease);
  check(
    state && !state.used && !state.surrendered,
    "LIVE_CREATION_OWNER_REQUIRED",
    "lease",
  );
  const guard = () => creationLeaseRemaining(lease, proof, approval);
  guard();
  state.used = true; // Never reset a budget or authorize a second run on re-entry.
  return guard;
}

// Non-consuming setup checks use the original clocks; they cannot mint a lease.
export function creationLeaseRemaining(lease, proof, approval) {
  const limits = validateCreationProof(proof, approval),
    state = leases.get(lease);
  check(
    state && !state.surrendered && state.proofHash === digest(proof),
    "LIVE_CREATION_OWNER_REQUIRED",
    "lease",
  );
  const elapsed = state.monotonicNow() - state.mono,
    wall = state.wallNow();
  const remaining = Math.min(
    limits.workBy - wall,
    limits.workBy - state.started - elapsed,
  );
  check(
    Number.isFinite(elapsed) &&
      elapsed >= 0 &&
      wall >= state.started &&
      remaining > 0,
    "DIAGNOSTIC_WORK_CUTOFF",
    "lease",
  );
  return remaining;
}

export async function surrenderCreationLease(lease) {
  const state = leases.get(lease);
  check(state && !state.surrendered, "LIVE_CREATION_OWNER_REQUIRED", "lease");
  state.surrendered = true; // Irreversible before persistence; never reauthorize.
  await writeOnce(path.join(state.output, "lease-surrendered.json"), {
    ownerPid: process.pid,
    nonce: state.approval.nonce,
    candidateFingerprint: state.approval.candidateFingerprint,
    surrendered: true,
    workloadResumable: false,
  });
}

// Observation only, still available after surrender/expiry; it cannot authorize
// work or reset either clock. Null denotes an invalid clock, never a pass.
export function creationDisposalClock(lease) {
  const state = leases.get(lease);
  check(state, "LIVE_CREATION_OWNER_REQUIRED", "lease");
  const elapsedMs = state.monotonicNow() - state.mono;
  const valid =
    Number.isFinite(elapsedMs) &&
    elapsedMs >= 0 &&
    state.wallNow() >= state.started;
  return {
    elapsedMs: valid ? elapsedMs : null,
    beforeDeadline: valid
      ? elapsedMs < state.limits.deleteBy - state.started
      : null,
  };
}
