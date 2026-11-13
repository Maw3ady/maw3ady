import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import {
  normalizeCreateProject,
  normalizeProjectDetail,
  normalizeProjectIdentity,
  normalizeProjectReference,
  prepareDiagnosticCreation,
  validateCreationProof,
  consumeCreationLease,
  safeCreationFailure,
} from "../../scripts/hosted-project-creation.mjs";
import {
  authorizeDiagnosticTarget,
  authorizeDiagnosticDisposal,
  assertHostedTarget,
} from "../../scripts/hosted-booking-target.mjs";
import {
  assertOwnedProject,
  safeFailure,
} from "../../scripts/hosted-diagnostic-control.mjs";
import { disposeUnpreparedCreation } from "../../scripts/hosted-creation-disposal.mjs";

// All transports below are in-memory doubles. No account, project or DB request.
const root = await fs.mkdtemp(
  path.join(os.tmpdir(), "maw3ady-creation-offline-"),
);
const epoch = Date.parse("2026-11-13T16:26:38.160Z"),
  hour = 3600000;
const protectedRef = "jaqeqcybxbknzmnlvfhu",
  ref = "abcdefghijklmnopqrst";
const secretCanary = "NEVER_RETAIN_CREATION_CREDENTIAL_0123456789";
const sha = (value) => createHash("sha256").update(value).digest("hex");
let serial = 0,
  checked = 0;
const check = async (name, run) => {
  await run();
  checked++;
  console.log("passed: " + name);
};
function fixture() {
  const nonce = (++serial).toString(16).padStart(48, "a");
  const approval = {
    version: 2,
    purpose: "maw3ady-managed-http-diagnostic",
    approved: true,
    nonce,
    candidateFingerprint: "b".repeat(64),
    projectName: "maw3ady-http-diagnostic-" + nonce.slice(0, 12),
    organizationId: "uvgllpppsdewybxirula",
    region: "eu-west-1",
    selectedMutation: "booking-command",
    maximumCostUsd: 1,
    quotedMonthlyComputeUsd: 10,
    disposeAfterAttempt: true,
    approvedAt: "2026-11-13T16:13:38.791287Z",
    createBy: "2026-11-14T16:13:38Z",
  };
  const raw = {
    id: "opaque-deprecated-id",
    ref,
    organization_id: "opaque-deprecated-org-id",
    organization_slug: approval.organizationId,
    name: approval.projectName,
    region: approval.region,
    created_at: new Date(epoch).toISOString(),
    status: "COMING_UP",
  };
  const detail = {
    ...raw,
    status: "ACTIVE_HEALTHY",
    database: {
      host: `db.${ref}.supabase.co`,
      version: "17.11.0.019",
      postgres_engine: "17",
      release_channel: "ga",
    },
  };
  const baseline = [
    { ...raw, ref: protectedRef, name: "protected-existing-project" },
  ];
  const directory = path.join(root, ".supabase", "attempt-" + serial);
  const state = {
    wall: epoch,
    mono: 100,
    calls: [],
    detailReceiptWasDurable: false,
  };
  const options = {
    root,
    directory,
    approval,
    databasePassword: secretCanary,
    wallNow: () => state.wall,
    monotonicNow: () => state.mono,
    async request(input) {
      state.calls.push(input.method + " " + input.route);
      if (input.route === "/v1/projects" && input.method === "GET")
        return { status: 200, body: baseline };
      if (input.method === "POST") {
        assert.deepEqual(input.body, {
          db_pass: secretCanary,
          name: approval.projectName,
          organization_slug: approval.organizationId,
          region_selection: { type: "specific", code: "eu-west-1" },
          desired_instance_size: "micro",
          high_availability: false,
        });
        return {
          status: 201,
          body: raw,
          requestId: "01a1d266-44cd-7066-87e2-c57bfa0fc6b4",
        };
      }
      assert.equal(input.method, "GET");
      assert.equal(input.route, "/v1/projects/" + ref);
      const saved = JSON.parse(
        await fs.readFile(path.join(directory, "created.json"), "utf8"),
      );
      assert.equal(saved.project.ref, ref);
      assert.equal(saved.project.database, undefined);
      state.detailReceiptWasDurable = true;
      return { status: 200, body: detail };
    },
  };
  return { approval, raw, detail, baseline, directory, state, options };
}
async function prepared() {
  const f = fixture(),
    result = await prepareDiagnosticCreation(f.options);
  return { ...f, ...result };
}
function manifest(f) {
  const limits = validateCreationProof(f.proof, f.approval);
  const credentials = {
    apiUrl: `https://${ref}.supabase.co`,
    publishableKey: "sb_publishable_" + "fictional".repeat(4),
    secretKey: "sb_secret_" + "fictional".repeat(4),
    databaseUrl: `postgresql://postgres:fictional@db.${ref}.supabase.co:5432/postgres`,
  };
  return {
    credentials,
    value: {
      version: 1,
      purpose: "maw3ady-hosted-booking-acceptance",
      approved: true,
      projectRef: ref,
      organizationId: f.approval.organizationId,
      projectName: f.approval.projectName,
      region: "eu-west-1",
      kind: "fresh-project",
      nonce: f.approval.nonce,
      createdAt: f.proof.response.project.createdAt,
      expiresAt: new Date(limits.deleteBy).toISOString(),
      operations: ["migrate", "fixtures", "application", "storage-cleanup"],
      publishableKeySha256: sha(credentials.publishableKey),
      secretKeySha256: sha(credentials.secretKey),
      databaseHost: `db.${ref}.supabase.co`,
      databaseUser: "postgres",
      creationProof: f.proof,
    },
  };
}
async function expectFailure(f, code, posts) {
  await assert.rejects(
    prepareDiagnosticCreation(f.options),
    (error) => safeCreationFailure(error).code === code,
  );
  assert.equal(
    f.state.calls.filter((call) => call.startsWith("POST")).length,
    posts,
  );
  return JSON.parse(
    await fs.readFile(path.join(f.directory, "failure.json"), "utf8"),
  );
}
try {
  await check(
    "documented POST omits database; GET requires its own metadata",
    async () => {
      const f = fixture();
      assert.equal(normalizeCreateProject(f.raw).database, undefined);
      assert.equal(
        normalizeProjectDetail(f.detail).database.version,
        "17.11.0.019",
      );
      assert.throws(
        () => normalizeProjectDetail(f.raw),
        (error) =>
          safeCreationFailure(error).fields.some(
            (x) => x.field === "database" && x.actual === "missing",
          ),
      );
    },
  );
  await check(
    "canonical identities are distinct from deprecated opaque IDs",
    async () => {
      const f = fixture();
      assert.equal(normalizeCreateProject(f.raw).ref, ref);
      assert.equal(normalizeProjectReference(f.raw), ref);
      assert.equal(
        normalizeProjectIdentity(f.raw).organizationSlug,
        f.approval.organizationId,
      );
      delete f.raw.id;
      delete f.raw.organization_id;
      assert.equal(normalizeCreateProject(f.raw).ref, ref);
    },
  );
  await check(
    "validated legacy shape only when canonical fields are absent",
    async () => {
      const f = fixture();
      delete f.raw.ref;
      delete f.raw.organization_slug;
      f.raw.id = ref;
      f.raw.organization_id = f.approval.organizationId;
      assert.equal(normalizeCreateProject(f.raw).ref, ref);
      f.raw.id = "opaque-legacy-id";
      assert.throws(() => normalizeCreateProject(f.raw));
    },
  );
  await check(
    "invalid canonical values never fall back to valid legacy aliases",
    async () => {
      for (const key of ["ref", "organization_slug"])
        for (const value of [null, 1, [], {}, "", "invalid value"])
          assert.throws(() =>
            normalizeCreateProject({
              ...fixture().raw,
              id: ref,
              organization_id: "uvgllpppsdewybxirula",
              [key]: value,
            }),
          );
    },
  );
  await check(
    "missing fields and malformed root/database have bounded typed errors",
    async () => {
      for (const key of ["name", "region", "created_at", "status"]) {
        const body = fixture().raw;
        delete body[key];
        assert.throws(
          () => normalizeCreateProject(body),
          (error) =>
            safeCreationFailure(error).fields.some(
              (x) => x.field === key && x.actual === "missing",
            ),
        );
      }
      for (const value of [null, [], 2, "body"])
        assert.throws(() => normalizeCreateProject(value));
      for (const value of [null, [], "body", 42])
        assert.throws(() =>
          normalizeProjectDetail({ ...fixture().detail, database: value }),
        );
      for (const key of [
        "host",
        "version",
        "postgres_engine",
        "release_channel",
      ]) {
        const body = fixture().detail;
        delete body.database[key];
        assert.throws(() => normalizeProjectDetail(body));
      }
    },
  );
  await check(
    "no values, unknown names, raw errors, headers or credentials in failures",
    async () => {
      let failure;
      try {
        normalizeCreateProject({
          ...fixture().raw,
          ref: secretCanary,
          [secretCanary]: secretCanary,
          access_token: secretCanary,
          database: { password: secretCanary },
        });
      } catch (error) {
        failure = safeCreationFailure(error);
      }
      assert(failure.fields.length <= 16);
      assert(!JSON.stringify(failure).includes(secretCanary));
      assert(
        !JSON.stringify(safeCreationFailure(new Error(secretCanary))).includes(
          secretCanary,
        ),
      );
      assert(
        failure.fields.some((x) => x.field === "ref" && x.actual === "string"),
      );
    },
  );
  await check(
    "one POST; identity receipt durable before enrichment; secret-free evidence",
    async () => {
      const f = fixture();
      f.raw.access_token = secretCanary;
      f.raw[secretCanary] = { password: secretCanary };
      const result = await prepareDiagnosticCreation(f.options);
      assert(f.state.detailReceiptWasDurable);
      assert.deepEqual(f.state.calls, [
        "GET /v1/projects",
        "POST /v1/projects",
        "GET /v1/projects/" + ref,
      ]);
      for (const name of await fs.readdir(f.directory))
        assert(
          !(await fs.readFile(path.join(f.directory, name), "utf8")).includes(
            secretCanary,
          ),
        );
      assert.equal(
        validateCreationProof(result.proof, f.approval).project.ref,
        ref,
      );
    },
  );
  await check(
    "create receipt persistence failure stops before GET without a POST retry",
    async () => {
      const f = fixture(),
        original = f.options.request;
      f.options.request = async (input) => {
        const result = await original(input);
        if (input.method === "POST")
          await fs.writeFile(
            path.join(f.directory, "created.json"),
            "offline collision",
          );
        return result;
      };
      const failure = await expectFailure(f, "SETUP_OPERATION_FAILED", 1);
      assert.equal(failure.stage, "persist_create_receipt");
      assert.equal(f.state.calls.length, 2);
    },
  );
  await check(
    "unknown create outcome never redispatches or adopts inventory",
    async () => {
      const f = fixture(),
        original = f.options.request;
      f.options.request = async (input) => {
        if (input.method !== "POST") return original(input);
        f.state.calls.push("POST /v1/projects");
        throw new Error(secretCanary);
      };
      const failure = await expectFailure(f, "SETUP_OPERATION_FAILED", 1);
      assert.equal(failure.stage, "create_response");
      assert.equal(f.state.calls.length, 2);
      assert(!JSON.stringify(failure).includes(secretCanary));
    },
  );
  await check(
    "non201 and malformed successful creation stop with typed evidence",
    async () => {
      for (const status of [200, 429, 503]) {
        const f = fixture(),
          original = f.options.request;
        f.options.request = async (input) => ({
          ...(await original(input)),
          ...(input.method === "POST" ? { status } : {}),
        });
        await expectFailure(f, "CREATE_OUTCOME_UNCERTAIN", 1);
        assert.equal(f.state.calls.length, 2);
      }
      const f = fixture();
      delete f.raw.created_at;
      const failure = await expectFailure(f, "PROJECT_RESPONSE_INVALID", 1);
      assert(
        failure.fields.some(
          (x) => x.field === "created_at" && x.actual === "missing",
        ),
      );
    },
  );
  await check(
    "partial inventory and preexisting name stop before creation",
    async () => {
      const f = fixture();
      f.baseline[0].name = f.approval.projectName;
      await expectFailure(f, "PREEXISTING_PROJECT_REFUSED", 0);
      const g = fixture();
      g.baseline[0].ref = null;
      await expectFailure(g, "PROJECT_RESPONSE_INVALID", 0);
      const h = fixture();
      h.baseline.push({ ...h.baseline[0] });
      await expectFailure(h, "PREEXISTING_PROJECT_REFUSED", 0);
    },
  );
  await check(
    "protected, both deleted and baseline references cannot become owned",
    async () => {
      for (const forbidden of [
        protectedRef,
        "twfstqbwffpmdelckyvy",
        "exzmfarjmputmkgazqbl",
      ]) {
        const f = fixture();
        f.raw.ref = forbidden;
        await expectFailure(f, "CREATED_PROJECT_NOT_OWNED", 1);
      }
      const f = fixture();
      f.baseline.push({ ...f.raw, name: "unrelated-existing-project" });
      await expectFailure(f, "CREATED_PROJECT_NOT_OWNED", 1);
    },
  );
  await check(
    "ownership mismatch in POST or GET is not repaired or retried",
    async () => {
      const f = fixture();
      f.raw.name = "unrelated";
      await expectFailure(f, "CREATED_PROJECT_NOT_OWNED", 1);
      const g = fixture();
      g.detail.created_at = "2026-11-12T16:00:00Z";
      await expectFailure(g, "PROJECT_READBACK_MISMATCH", 1);
    },
  );
  await check(
    "consumed approval nonce cannot be reused under another output",
    async () => {
      const f = await prepared(),
        oldCalls = f.state.calls.length;
      f.options.directory += "-other";
      await assert.rejects(prepareDiagnosticCreation(f.options));
      assert.equal(f.state.calls.length, oldCalls);
      assert.equal(
        JSON.parse(
          await fs.readFile(path.join(f.directory, "created.json"), "utf8"),
        ).project.ref,
        ref,
      );
    },
  );
  await check(
    "old v1, unapproved and expired approval never dispatch",
    async () => {
      for (const change of [
        { version: 1 },
        { approved: false },
        { createBy: "2026-11-13T15:00:00Z" },
      ]) {
        const f = fixture();
        Object.assign(f.approval, change);
        await assert.rejects(prepareDiagnosticCreation(f.options));
        assert.equal(f.state.calls.length, 0);
      }
    },
  );
  await check(
    "observed earlier provider timestamp does not prove unauthorized creation",
    async () => {
      const f = fixture();
      f.raw.created_at = f.detail.created_at = "2026-11-13T15:59:01.257026Z";
      const result = await prepareDiagnosticCreation(f.options);
      const limits = validateCreationProof(result.proof, f.approval);
      assert.equal(limits.anchor, Date.parse(f.raw.created_at));
      assert.equal(limits.workBy, Date.parse(f.raw.created_at) + 3 * hour);
      consumeCreationLease(result.lease, result.proof, f.approval)();
    },
  );
  await check(
    "future provider timestamp cannot extend the local deadline",
    async () => {
      const f = fixture();
      f.raw.created_at = f.detail.created_at = new Date(
        epoch + 24 * hour,
      ).toISOString();
      const result = await prepareDiagnosticCreation(f.options);
      const limits = validateCreationProof(result.proof, f.approval);
      assert.equal(limits.anchor, epoch);
      assert.equal(limits.deleteBy, epoch + 4 * hour);
      const bound = manifest({ ...f, ...result });
      const target = authorizeDiagnosticTarget(
        bound.value,
        bound.credentials,
        f.approval,
        epoch,
        result.lease,
      );
      assertHostedTarget(target, "fixtures", epoch);
    },
  );
  await check(
    "inventory-only recovery and altered receipt bindings cannot authorize workload",
    async () => {
      const f = await prepared();
      for (const change of [
        (p) => {
          delete p.response;
        },
        (p) => {
          p.response.status = 200;
        },
        (p) => {
          p.nonce = "f".repeat(48);
        },
        (p) => {
          p.candidateFingerprint = "f".repeat(64);
        },
        (p) => {
          p.readback.project.ref = "z".repeat(20);
        },
        (p) => {
          p.response.project.region = "us-east-1";
        },
        (p) => {
          p.baseline.refs.push(ref);
        },
        (p) => {
          p.baseline.complete = false;
        },
        (p) => {
          p.intent.dispatches = 2;
        },
        (p) => {
          p.intent.startedAt = "2026-11-13T15:00:00Z";
        },
      ]) {
        const proof = structuredClone(f.proof);
        change(proof);
        assert.throws(() => validateCreationProof(proof, f.approval));
      }
    },
  );
  await check(
    "serialized proof cannot mint a live owner or reset a consumed lease",
    async () => {
      const f = await prepared();
      assert.throws(() => consumeCreationLease({}, f.proof, f.approval));
      const guard = consumeCreationLease(f.lease, f.proof, f.approval);
      guard();
      assert.throws(() => consumeCreationLease(f.lease, f.proof, f.approval));
      f.state.mono += 3 * hour;
      assert.throws(guard); // wall clock unchanged: monotonic budget still expires.
    },
  );
  await check(
    "backward local wall/monotonic clocks and elapsed cutoff fail closed",
    async () => {
      for (const alter of [
        (s) => {
          s.wall -= 1;
        },
        (s) => {
          s.mono -= 1;
        },
        (s) => {
          s.wall += 3 * hour;
        },
      ]) {
        const f = await prepared(),
          guard = consumeCreationLease(f.lease, f.proof, f.approval);
        alter(f.state);
        assert.throws(guard);
      }
    },
  );
  await check(
    "target capability enforces live lease; disposal never enables work",
    async () => {
      const f = await prepared(),
        bound = manifest(f);
      assert.throws(() =>
        authorizeDiagnosticTarget(
          bound.value,
          bound.credentials,
          f.approval,
          epoch,
        ),
      );
      const target = authorizeDiagnosticTarget(
        bound.value,
        bound.credentials,
        f.approval,
        epoch,
        f.lease,
      );
      assertHostedTarget(target, "fixtures", epoch);
      f.state.mono += 3 * hour;
      assert.throws(() => assertHostedTarget(target, "fixtures", epoch));
      const disposal = authorizeDiagnosticDisposal(
        bound.value,
        bound.credentials,
        f.approval,
        epoch + 8 * hour,
      );
      assert.throws(() => assertHostedTarget(disposal, "fixtures", epoch));
    },
  );
  await check(
    "attestation/disposal use canonical identities, preserving legacy fixtures",
    async () => {
      const f = await prepared(),
        bound = manifest(f);
      assertOwnedProject(f.detail, bound.value);
      assert.throws(
        () =>
          assertOwnedProject({ ...f.detail, ref: null, id: ref }, bound.value),
        (error) =>
          safeFailure(error).setup.fields.some(
            (field) => field.field === "ref" && field.actual === "null",
          ),
      );
      const legacy = {
        ...f.detail,
        id: ref,
        organization_id: f.approval.organizationId,
      };
      delete legacy.ref;
      delete legacy.organization_slug;
      assertOwnedProject(legacy, bound.value);
    },
  );
  await check(
    "intent persistence cannot carry POST beyond wall or monotonic approval window",
    async () => {
      for (const clockKind of ["wall", "monotonic"]) {
        const f = fixture();
        let calls = 0;
        if (clockKind === "wall")
          f.options.wallNow = () =>
            ++calls < 4 ? epoch : Date.parse(f.approval.createBy) + 1;
        else
          f.options.monotonicNow = () =>
            ++calls === 1 ? 100 : 101 + Date.parse(f.approval.createBy) - epoch;
        await expectFailure(f, "CREATION_WINDOW_INVALID", 0);
        assert.equal(f.state.calls.length, 1);
        assert(
          (
            await fs.stat(path.join(f.directory, "create-intent.json"))
          ).isFile(),
        );
      }
    },
  );
  await check(
    "GET and baseline validation preserve the actual failing operation",
    async () => {
      const a = fixture();
      a.detail.status = "unexpected";
      const first = await expectFailure(a, "PROJECT_RESPONSE_INVALID", 1);
      assert.equal(first.operation, "project_detail");
      assert.equal(first.stage, "project_detail");
      const b = fixture();
      delete b.detail.region;
      const second = await expectFailure(b, "PROJECT_RESPONSE_INVALID", 1);
      assert.equal(second.operation, "project_detail");
      const c = fixture();
      delete c.baseline[0].name;
      const third = await expectFailure(c, "PROJECT_RESPONSE_INVALID", 0);
      assert.equal(third.operation, "before_inventory");
    },
  );
  await check(
    "redirected ancestors are rejected before creating descendants",
    async () => {
      const f = fixture(),
        outside = path.join(root, "junction-destination");
      await fs.mkdir(outside);
      const junction = path.join(root, ".supabase", "redirected");
      await fs.symlink(
        outside,
        junction,
        process.platform === "win32" ? "junction" : "dir",
      );
      f.options.directory = path.join(junction, "must-not-exist");
      await assert.rejects(prepareDiagnosticCreation(f.options));
      assert.equal(f.state.calls.length, 0);
      assert.deepEqual(await fs.readdir(outside), []);
      await fs.unlink(junction);
    },
  );
  async function partialCreation(mode = "get") {
    const f = fixture();
    f.localRoot = await fs.mkdtemp(path.join(root, "partial-"));
    f.directory = path.join(f.localRoot, ".supabase", "creation");
    f.options.root = f.localRoot;
    f.options.directory = f.directory;
    const original = f.options.request;
    f.options.request = async (input) => {
      if (input.route === "/v1/projects") return original(input);
      f.state.calls.push("GET " + input.route);
      if (mode === "get")
        return { status: 503, body: { message: secretCanary } };
      await fs.writeFile(
        path.join(f.directory, "creation-proof.json"),
        "offline proof write collision",
      );
      return { status: 200, body: f.detail };
    };
    await expectFailure(
      f,
      mode === "get" ? "PROJECT_DETAIL_UNAVAILABLE" : "SETUP_OPERATION_FAILED",
      1,
    );
    assert.equal(
      JSON.parse(
        await fs.readFile(path.join(f.directory, "owner-settled.json"), "utf8"),
      ).workloadLeaseIssued,
      false,
    );
    return f;
  }
  function cleanupMock(f, uncertain = false) {
    let exists = true;
    const calls = [],
      directory = path.join(f.localRoot, ".supabase", "disposal");
    return {
      calls,
      directory,
      options: {
        root: f.localRoot,
        creationDirectory: f.directory,
        disposalDirectory: directory,
        approval: f.approval,
        accessToken: "fictional-management-token",
        async transport(url, init) {
          assert.equal(init.redirect, "error");
          assert(init.signal instanceof AbortSignal);
          calls.push(init.method + " " + url);
          if (url.endsWith("/" + ref) && init.method === "GET")
            return Response.json(f.detail);
          if (init.method === "DELETE") {
            assert.equal(url, "https://api.supabase.com/v1/projects/" + ref);
            assert(
              (await fs.stat(path.join(directory, "retention.jsonl"))).isFile(),
            );
            assert(
              (
                await fs.stat(path.join(directory, "creation-evidence.json"))
              ).isFile(),
            );
            exists = false;
            if (uncertain) throw new Error(secretCanary);
            return new Response(null, { status: 204 });
          }
          assert.equal(url, "https://api.supabase.com/v1/projects");
          assert.equal(init.method, "GET");
          return Response.json([
            { ref: protectedRef },
            ...(exists ? [f.detail] : []),
          ]);
        },
      },
    };
  }
  await check(
    "failed GET or proof persistence can dispose from the direct receipt without DB credentials",
    async () => {
      for (const mode of ["get", "proof-write"]) {
        const f = await partialCreation(mode),
          mock = cleanupMock(f);
        const result = await disposeUnpreparedCreation(mock.options);
        const observed = Date.parse(result.disposal.observedAt);
        assert(Number.isFinite(observed) && observed <= Date.now());
        const deleteBy = epoch + 4 * hour;
        assert.deepEqual(result, {
          projectRef: ref,
          deleted: true,
          workloadAuthorized: false,
          disposal: {
            observedAt: result.disposal.observedAt,
            deleteBy: new Date(deleteBy).toISOString(),
            elapsedSincePostMs: null,
            deadlineStatus: observed < deleteBy ? "unknown" : "late",
            wallBeforeDeadline: observed < deleteBy,
            monotonicAvailable: false,
          },
        });
        assert.equal(
          mock.calls.filter((x) => x.startsWith("DELETE")).length,
          1,
        );
        const binding = JSON.parse(
          await fs.readFile(path.join(mock.directory, "binding.json"), "utf8"),
        );
        assert.deepEqual(binding.manifest.operations, []);
        assert.equal(binding.manifest.databaseHost, undefined);
        const inventory = JSON.parse(
          await fs.readFile(
            path.join(mock.directory, "creation-retention.json"),
            "utf8",
          ),
        );
        assert.equal(
          inventory.files["failure.json"],
          sha(await fs.readFile(path.join(f.directory, "failure.json"))),
        );
        if (mode === "proof-write")
          assert.equal(
            inventory.files["creation-proof.json"],
            sha(
              await fs.readFile(path.join(f.directory, "creation-proof.json")),
            ),
          );
        assert.match(inventory.ownerClaimSha256, /^[a-f0-9]{64}$/);
      }
    },
  );
  await check(
    "uncertain cleanup reconciles absence with GET only and retains original failure",
    async () => {
      const f = await partialCreation(),
        mock = cleanupMock(f, true);
      await assert.rejects(
        disposeUnpreparedCreation(mock.options),
        /CREATION_DISPOSAL_FAILED/,
      );
      const failurePath = path.join(
        mock.directory,
        "creation-disposal-failure.json",
      );
      const failure = await fs.readFile(failurePath, "utf8");
      assert(!failure.includes(secretCanary));
      const result = await disposeUnpreparedCreation(mock.options);
      assert(result.deleted);
      assert.equal(mock.calls.filter((x) => x.startsWith("DELETE")).length, 1);
      assert.equal(await fs.readFile(failurePath, "utf8"), failure);
    },
  );
  await check(
    "partial cleanup refuses an unsettled owner or competing target claim",
    async () => {
      const f = await partialCreation(),
        mock = cleanupMock(f);
      await fs.unlink(path.join(f.directory, "owner-settled.json"));
      await assert.rejects(disposeUnpreparedCreation(mock.options));
      assert.equal(mock.calls.length, 0);
      const g = await partialCreation(),
        other = cleanupMock(g);
      const registry = path.join(
        g.localRoot,
        ".supabase/managed-diagnostic-targets",
      );
      await fs.mkdir(registry);
      const claim = path.join(registry, ref + ".jsonl");
      await fs.writeFile(claim, "preserve unrelated partial runner claim");
      await assert.rejects(disposeUnpreparedCreation(other.options));
      assert.equal(other.calls.filter((x) => x.startsWith("DELETE")).length, 0);
      assert.equal(
        await fs.readFile(claim, "utf8"),
        "preserve unrelated partial runner claim",
      );
    },
  );
  await check(
    "original creation evidence is reverified immediately before DELETE",
    async () => {
      const f = await partialCreation(),
        mock = cleanupMock(f),
        original = mock.options.transport;
      mock.options.transport = async (url, init) => {
        const result = await original(url, init);
        if (url === "https://api.supabase.com/v1/projects")
          await fs.appendFile(
            path.join(f.directory, "failure.json"),
            " changed offline evidence",
          );
        return result;
      };
      await assert.rejects(disposeUnpreparedCreation(mock.options));
      assert.equal(mock.calls.filter((x) => x.startsWith("DELETE")).length, 0);
    },
  );
  console.log(`creation setup offline checks passed: ${checked}`);
} finally {
  assert(
    path.dirname(root) === (await fs.realpath(os.tmpdir())) &&
      path.basename(root).startsWith("maw3ady-creation-offline-"),
  );
  await fs.rm(root, { recursive: true, force: true });
}
