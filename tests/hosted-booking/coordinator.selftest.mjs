import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fork } from "node:child_process";
import {
  coordinateDiagnostic,
  reconcileDiagnostic,
} from "../../scripts/run-hosted-diagnostic.mjs";
import {
  hash,
  terminalMutation,
  retainDiagnosticEvidence,
} from "../../scripts/hosted-diagnostic-control.mjs";
import { assertHostedTarget } from "../../scripts/hosted-booking-target.mjs";
import { assertDeadlineResponse } from "../booking/deadline-assertions.mjs";
import { fixtureBackend } from "./fixture-backend.mjs";

// Explicit inert transports and DB objects only. No Supabase account or socket.
const childOwner = process.argv[2] === "--owner-child";
const root = childOwner
  ? process.argv[3]
  : await fs.mkdtemp(path.join(os.tmpdir(), "maw3ady-coordinator-offline-"));
const protectedRef = "jaqeqcybxbknzmnlvfhu",
  ref = "abcdefghijklmnopqrst";
const ca =
  "-----BEGIN CERTIFICATE-----\nfictional-offline-only\n-----END CERTIFICATE-----\n";
const secret = "fictional-coordinator-secret-never-retain-0123456789";
const read = async (file) => JSON.parse(await fs.readFile(file, "utf8"));
let serial = childOwner ? 10000 : 0,
  checked = 0;
async function check(name, fn) {
  await fn();
  checked++;
  console.log("passed: " + name);
}
async function fixture({ genuine = false, failCatalog = false } = {}) {
  const localRoot = path.join(root, "case-" + ++serial);
  await fs.mkdir(path.join(localRoot, "docs/development"), { recursive: true });
  const fingerprint = "a".repeat(64);
  await fs.writeFile(
    path.join(localRoot, "docs/development/MANAGED_HTTP_CANDIDATE.json"),
    JSON.stringify({ acceptanceFingerprint: fingerprint }),
  );
  const now = Date.now(),
    nonce = serial.toString(16).padStart(48, "c");
  const approval = {
    version: 2,
    purpose: "maw3ady-managed-http-diagnostic",
    approved: true,
    nonce,
    candidateFingerprint: fingerprint,
    candidateCommit: "0".repeat(40),
    projectName: "maw3ady-http-diagnostic-" + nonce.slice(0, 12),
    organizationId: "uvgllpppsdewybxirula",
    region: "eu-west-1",
    selectedMutation: "booking-command",
    maximumCostUsd: 1,
    quotedMonthlyComputeUsd: 10,
    disposeAfterAttempt: true,
    databaseCaSha256: hash(ca),
    approvedAt: new Date(now - 1000).toISOString(),
    createBy: new Date(now + 600000).toISOString(),
  };
  const project = {
    ref,
    organization_slug: approval.organizationId,
    name: approval.projectName,
    region: "eu-west-1",
    created_at: new Date(now).toISOString(),
    status: "ACTIVE_HEALTHY",
    database: {
      host: `db.${ref}.supabase.co`,
      version: "17.6.1.127",
      postgres_engine: "17",
      release_channel: "ga",
    },
  };
  const persistent = {
    ...project,
    ref: protectedRef,
    name: "protected-existing",
  };
  const directory = path.join(localRoot, ".supabase/attempt");
  const state = {
    calls: [],
    stages: [],
    created: false,
    deleted: false,
    deletes: 0,
    auth: {},
    detailReads: 0,
    queryCount: 0,
  };
  const interrupt = new AbortController();
  const backend = genuine
    ? fixtureBackend(state.stages, { failCatalog })
    : null;
  const transport = async (url, init) => {
    assert.equal(init.redirect, "error");
    assert(init.signal instanceof AbortSignal);
    assert(!url.includes(protectedRef));
    const u = new URL(url),
      route = u.pathname + u.search;
    state.calls.push(init.method + " " + route);
    if (backend && u.origin === `https://${ref}.supabase.co`)
      return backend.transport(route, init);
    if (state.override) {
      const response = await state.override(route, init);
      if (response) return response;
    }
    if (route === "/v1/projects" && init.method === "GET")
      return Response.json([
        persistent,
        ...(state.created && !state.deleted ? [project] : []),
      ]);
    if (route === "/v1/projects" && init.method === "POST") {
      assert(!state.created);
      const request = JSON.parse(init.body);
      assert.equal(request.desired_instance_size, "micro");
      assert.equal(request.high_availability, false);
      assert.equal(request.name, approval.projectName);
      state.password = request.db_pass;
      state.created = true;
      const { database, ...post } = project;
      void database;
      return Response.json(post, { status: 201 });
    }
    const prefix = "/v1/projects/" + ref;
    if (route === prefix && init.method === "DELETE") {
      state.deletes++;
      assert.equal(state.deletes, 1);
      state.deleted = true;
      if (state.uncertainDelete) throw new TypeError(secret);
      return new Response(null, { status: 200 });
    }
    if (route === prefix && init.method === "GET") {
      state.detailReads++;
      assert.equal(
        (await read(path.join(directory, "creation/created.json"))).project.ref,
        ref,
      );
      if (state.failEnrichment && state.detailReads === 1)
        return Response.json({ ...project, database: null });
      return Response.json(project);
    }
    if (route === prefix + "/billing/addons")
      return Response.json({
        selected_addons: [
          { type: "compute_instance", variant: { id: "ci_micro" } },
        ],
      });
    if (route === prefix + "/config/database/pooler")
      return Response.json([
        {
          database_type: "PRIMARY",
          pool_mode: "session",
          db_port: 5432,
          db_name: "postgres",
          db_user: "postgres." + ref,
          db_host: "aws-0-eu-west-1.pooler.supabase.com",
        },
      ]);
    if (route === prefix + "/api-keys?reveal=true")
      return Response.json(
        state.missingKeys
          ? []
          : [
              { type: "publishable", api_key: "sb_publishable_" + secret },
              { type: "secret", api_key: "sb_secret_" + secret },
            ],
      );
    if (route === prefix + "/api-keys" && init.method === "POST") {
      if (state.failKey) throw new TypeError(secret);
      const body = JSON.parse(init.body);
      return Response.json(
        { type: body.type, api_key: "sb_" + body.type + "_" + secret },
        { status: 201 },
      );
    }
    if (route === prefix + "/config/auth") {
      if (init.method === "PATCH") {
        state.auth = JSON.parse(init.body);
        if (state.failAuth) throw new TypeError(secret);
      }
      return Response.json(state.auth);
    }
    if (route === prefix + "/config/auth/signing-keys")
      return Response.json({
        keys: [{ status: "in_use", algorithm: "ES256" }],
      });
    throw new Error("Unexpected inert request");
  };
  const makeClient = () => ({
    on() {},
    async connect() {},
    async query() {
      state.queryCount++;
      return { rows: [] };
    },
    async end() {
      state.closed = true;
    },
  });
  const runner = {
    head: "0".repeat(40),
    makeClient: backend?.makeClient ?? makeClient,
    async migrate({ target, connect, signal }) {
      state.stages.push("reconstruct21_and_types");
      assertHostedTarget(target, "migrate");
      const db = await connect();
      await db.query("select inert");
      if (state.abortDuringWork) {
        setTimeout(() => interrupt.abort(), 0);
        await new Promise((resolve, reject) => {
          void resolve;
          signal.addEventListener(
            "abort",
            () => reject(new DOMException("offline", "AbortError")),
            { once: true },
          );
        });
      }
      await db.end();
    },
    async privileges() {
      state.stages.push("privileges");
      return 5;
    },
    async readiness() {
      state.stages.push("readiness");
      return { passed: true };
    },
    async pauseJobs(connect, run, record, options) {
      void connect;
      assert(options.retainPausedUntilDisposal);
      state.stages.push("pause_jobs");
      await record({ restored: false });
      return run();
    },
    async lane(options, control) {
      state.stages.push("read_then_terminal_mutation");
      await control.record({
        phase: "read_diagnostic",
        responseAssertion: "unrun",
        inert: true,
      });
      return terminalMutation(control, {
        install: async () => {
          state.faultRetained = true;
        },
        dispatch: async () => {
          state.dispatches = (state.dispatches ?? 0) + 1;
          if (state.uncertainMutation)
            throw new DOMException(secret, "TimeoutError");
          return {
            status: 503,
            data: {
              message: "temporarily_unavailable",
              details: null,
              hint: null,
            },
          };
        },
        // Instant inert responses MUST fail the unchanged 9-14 second predicate.
        verify: (response, elapsed) =>
          assertDeadlineResponse(response, elapsed, "mutation"),
      }).finally(() =>
        assert.throws(() => assertHostedTarget(options.hostedTarget)),
      );
    },
  };
  // No lane override: the real runner imports managed-diagnostic.run and all
  // genuine/availability/admin/review/service helpers below it.
  if (backend) delete runner.lane;
  const options = {
    root: localRoot,
    directory,
    approval,
    accessToken: secret,
    databaseCa: ca,
    pricing: {
      organizationId: approval.organizationId,
      monthlyComputeUsd: 10,
      hourlyComputeUsd: 0.01344,
      maximumProjectHours: 4,
      computeReserveUsd: 0.06,
      meteredReserveUsd: 0.09,
      taxReserveUsd: 0.1,
      conservativeTotalUsd: 0.25,
      checkedAt: new Date().toISOString(),
    },
  };
  const runtime = {
    transport,
    runner,
    signal: interrupt.signal,
    sources: async () => ({ files: {}, fingerprint, head: "0".repeat(40) }),
    pins: async () => ({ node: "v20.20.2", cli: "2.110.0" }),
    wait: async () => {},
  };
  return {
    options,
    runtime,
    state,
    project,
    directory,
    localRoot,
    interrupt,
    backend,
  };
}
async function noSecrets(directory, needles) {
  for (const item of await fs.readdir(directory, { withFileTypes: true })) {
    const p = path.join(directory, item.name);
    if (item.isDirectory()) await noSecrets(p, needles);
    else {
      const bytes = await fs.readFile(p, "utf8");
      for (const needle of needles)
        assert(!bytes.includes(needle), "Secret canary retained");
    }
  }
}
if (childOwner) {
  const f = await fixture();
  f.state.uncertainDelete = true;
  f.state.failEnrichment = process.argv[4] === "unstarted";
  const result = await coordinateDiagnostic(f.options, f.runtime);
  process.send({
    directory: f.directory,
    root: f.localRoot,
    deleted: result.deleted,
  });
  process.disconnect();
} else
  try {
    await check(
      "fresh real fixture path reaches read and terminal preparation with committed prerequisites",
      async () => {
        const f = await fixture({ genuine: true });
        const result = await coordinateDiagnostic(f.options, f.runtime);
        if (result.runnerFailed) {
          const failure = await read(
            path.join(f.directory, "run/availability-setup-first-failure.json"),
          ).catch(() => null);
          const lastRequest = failure?.events.findLast(
            (e) => e.path === "/rest/v1/rpc/submit_shop_application",
          );
          console.log(
            JSON.stringify({
              fixtureBoundaryEvents: f.backend.events,
              snapshot: f.backend.snapshot(),
              submitStatus: lastRequest?.status,
              submitCode: lastRequest?.code,
            }),
          );
        }
        assert.equal(
          result.runnerFailed,
          false,
          "real fixture path must finish setup",
        );
        assert.equal(result.deleted, true);
        assert.equal(
          result.readResponseAssertion,
          "failed",
          "instant inert response cannot pass original timing assertion",
        );
        assert.equal(result.mutationResponseAssertion, "failed");
        assert.equal(result.acceptance, "incomplete");
        assert.deepEqual(f.backend.snapshot(), {
          catalogCommitted: true,
          accounts: 3,
          reads: 2,
          mutations: 1,
          fault: true,
        });
        assert.deepEqual(f.backend.events.slice(0, 4), [
          "catalog_version",
          "catalog_localities",
          "catalog_neighborhoods",
          "catalog_committed",
        ]);
        assert(
          f.backend.events.indexOf("catalog_committed") <
            f.backend.events.indexOf("/rest/v1/rpc/submit_shop_application"),
        );
        assert(f.backend.events.includes("mutation_pre_state"));
        assert(f.backend.connections.every((c) => c.closed));
        await noSecrets(f.directory, [
          secret,
          f.state.password,
          "JBSWY3DPEHPK3PXP",
          "inert-refresh-",
        ]);
      },
    );
    await check(
      "catalog insertion failure rolls back and disposes before any account or dependent diagnostic",
      async () => {
        const f = await fixture({ genuine: true, failCatalog: true });
        const result = await coordinateDiagnostic(f.options, f.runtime);
        assert.equal(result.runnerFailed, true);
        assert.equal(result.deleted, true);
        assert.equal(result.readResponseAssertion, "unrun");
        assert.equal(result.mutationResponseAssertion, "unrun");
        assert.deepEqual(f.backend.snapshot(), {
          catalogCommitted: false,
          accounts: 0,
          reads: 0,
          mutations: 0,
          fault: false,
        });
        assert.deepEqual(f.backend.events, ["catalog_version", "rollback"]);
        assert(f.backend.connections.every((c) => c.closed));
        assert.equal(f.state.deletes, 1);
        await noSecrets(f.directory, [secret, f.state.password]);
      },
    );
    await check(
      "complete same-process setup, actual runner control and deletion; timing remains failed",
      async () => {
        const f = await fixture(),
          beforeFetch = globalThis.fetch,
          beforeToken = process.env.SUPABASE_ACCESS_TOKEN;
        const result = await coordinateDiagnostic(f.options, f.runtime);
        assert.equal(result.deleted, true);
        assert.equal(result.runnerFailed, false);
        assert.equal(result.mutationResponseAssertion, "failed");
        assert.equal(result.acceptance, "incomplete");
        assert.deepEqual(f.state.stages, [
          "reconstruct21_and_types",
          "privileges",
          "readiness",
          "pause_jobs",
          "read_then_terminal_mutation",
        ]);
        assert(f.state.faultRetained);
        assert.equal(f.state.dispatches, 1);
        assert(f.state.closed);
        assert.equal(globalThis.fetch, beforeFetch);
        assert.equal(process.env.SUPABASE_ACCESS_TOKEN, beforeToken);
        await noSecrets(f.directory, [secret, f.state.password]);
      },
    );
    await check(
      "failed enrichment retains direct receipt and disposes before any DB or setup mutation",
      async () => {
        const f = await fixture();
        f.state.failEnrichment = true;
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.exitCode, 1);
        assert.equal(r.failure.setup.operation, "project_detail");
        assert.deepEqual(f.state.stages, []);
        assert.equal(f.state.deletes, 1);
        assert.equal(
          (await read(path.join(f.directory, "creation/owner-settled.json")))
            .workloadLeaseIssued,
          false,
        );
      },
    );
    for (const kind of ["failAuth", "failKey"])
      await check(
        kind + " surrenders lease and disposes; no mutation retry",
        async () => {
          const f = await fixture();
          f.state[kind] = true;
          f.state.missingKeys = kind === "failKey";
          const r = await coordinateDiagnostic(f.options, f.runtime);
          assert(r.deleted);
          assert.equal(r.exitCode, 1);
          assert.deepEqual(f.state.stages, []);
          assert.equal(
            (await read(path.join(f.directory, "creation/owner-settled.json")))
              .workloadLeaseIssued,
            true,
          );
          assert.equal(
            (
              await read(
                path.join(f.directory, "creation/lease-surrendered.json"),
              )
            ).surrendered,
            true,
          );
          assert.equal(
            f.state.calls.filter((x) =>
              x.startsWith(
                kind === "failAuth"
                  ? "PATCH "
                  : "POST /v1/projects/" + ref + "/api-keys",
              ),
            ).length,
            1,
          );
          await noSecrets(f.directory, [secret, f.state.password]);
        },
      );
    await check(
      "expired approval and stale pricing perform no Management request",
      async () => {
        for (const kind of ["approval", "pricing"]) {
          const f = await fixture();
          if (kind === "approval")
            f.options.approval.createBy = new Date(
              Date.now() - 1,
            ).toISOString();
          else
            f.options.pricing.checkedAt = new Date(
              Date.now() - 1800001,
            ).toISOString();
          await assert.rejects(coordinateDiagnostic(f.options, f.runtime));
          assert.deepEqual(f.state.calls, []);
        }
      },
    );
    await check(
      "source mismatch before creation performs no Management request",
      async () => {
        const f = await fixture();
        f.runtime.sources = async () => ({
          fingerprint: "b".repeat(64),
          files: {},
        });
        await assert.rejects(coordinateDiagnostic(f.options, f.runtime));
        assert.deepEqual(f.state.calls, []);
      },
    );
    await check(
      "uncertain terminal mutation stops dependent work, preserves fault and failed result",
      async () => {
        const f = await fixture();
        f.state.uncertainMutation = true;
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.mutationResponseAssertion, "failed");
        assert.equal(r.terminalNoWrite, "unrun");
        assert.equal(r.exactKeyRecovery, "unrun");
        assert.equal(r.hours65, "unrun");
        assert.equal(r.schedulerRestored, false);
        assert.equal(f.state.dispatches, 1);
        assert(f.state.faultRetained);
      },
    );
    await check(
      "owned work cancellation settles locally before disposal without a drain claim",
      async () => {
        const f = await fixture();
        f.state.abortDuringWork = true;
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted && r.runnerFailed && r.orchestrationAborted);
        assert(f.state.closed);
        assert.deepEqual(f.state.stages, ["reconstruct21_and_types"]);
        assert.equal(r.mutationResponseAssertion, "unrun");
      },
    );
    await check(
      "evidence retention failure prohibits DELETE and automatic unstarted fallback",
      async () => {
        const f = await fixture();
        f.runtime.runner.retain = async (directory, name) => {
          if (!name) throw new Error(secret);
          return retainDiagnosticEvidence(directory, name);
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert.equal(r.deleted, false);
        assert.equal(f.state.deletes, 0);
        assert.equal(
          r.cleanup,
          "claimed_attempt_requires_disposal_reconciliation",
        );
      },
    );
    await check(
      "setup evidence tamper at inventory read prevents DELETE",
      async () => {
        const f = await fixture();
        f.state.override = async (route, init) => {
          if (
            route === "/v1/projects" &&
            init.method === "GET" &&
            f.state.dispatches
          )
            await fs.appendFile(
              path.join(f.directory, "creation/created.json"),
              " ",
            );
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(!r.deleted);
        assert.equal(f.state.deletes, 0);
      },
    );
    await check(
      "uncertain deletion is retained and not redispatched by coordinator",
      async () => {
        const f = await fixture();
        f.state.uncertainDelete = true;
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(!r.deleted);
        assert.equal(f.state.deletes, 1);
        assert(
          (
            await fs.readFile(
              path.join(f.directory, "run/disposal.jsonl"),
              "utf8",
            )
          ).includes("delete_outcome_uncertain"),
        );
        await assert.rejects(
          reconcileDiagnostic(
            { root: f.localRoot, directory: f.directory, accessToken: secret },
            f.runtime,
          ),
          /owner still exists/,
        );
      },
    );
    await check(
      "missing modern keys are created once and readback reaches runner",
      async () => {
        const f = await fixture();
        f.state.missingKeys = true;
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(
          f.state.calls.filter(
            (c) => c.endsWith("/api-keys") && c.startsWith("POST "),
          ).length,
          2,
        );
      },
    );
    await check(
      "unreviewed approval/pricing fields and underbudget estimates stop before creation",
      async () => {
        for (const kind of ["approval", "pricing", "budget", "commit"]) {
          const f = await fixture();
          if (kind === "budget") f.options.pricing.conservativeTotalUsd = 0.001;
          else if (kind === "commit")
            f.options.approval.candidateCommit = "d".repeat(40);
          else f.options[kind].unexpectedBody = secret;
          await assert.rejects(coordinateDiagnostic(f.options, f.runtime));
          assert.deepEqual(f.state.calls, []);
          assert.equal(await fs.stat(f.directory).catch(() => null), null);
        }
      },
    );
    await check(
      "Request-object watchdog abort is preserved with overall lifetime signal",
      async () => {
        const f = await fixture(),
          original = f.runtime.transport;
        const requestAbort = new AbortController();
        f.runtime.transport = async (input, init) => {
          if (!(input instanceof Request)) return original(input, init);
          return new Promise((resolve, reject) => {
            void resolve;
            const timeout = setTimeout(
              () => reject(new Error("Original Request signal lost")),
              200,
            );
            init.signal.addEventListener(
              "abort",
              () => {
                clearTimeout(timeout);
                reject(init.signal.reason);
              },
              { once: true },
            );
            requestAbort.abort(
              new DOMException("offline caller abort", "AbortError"),
            );
          });
        };
        f.runtime.runner.readiness = async (target) => {
          await assert.rejects(
            fetch(
              new Request(target.apiUrl + "/rest/v1/rpc/inert", {
                signal: requestAbort.signal,
              }),
            ),
            { name: "AbortError" },
          );
          return { passed: true };
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.runnerFailed, false);
      },
    );
    await check(
      "documented PRIMARY transaction-host metadata selects only session port5432",
      async () => {
        const f = await fixture();
        f.state.override = async (route) =>
          route.endsWith("/config/database/pooler")
            ? Response.json([
                {
                  database_type: "PRIMARY",
                  pool_mode: "transaction",
                  db_port: 6543,
                  db_name: "postgres",
                  db_user: "postgres." + ref,
                  db_host: "aws-0-eu-west-1.pooler.supabase.com",
                },
              ])
            : undefined;
        const make = f.runtime.runner.makeClient;
        f.runtime.runner.makeClient = (options) => {
          assert.equal(options.port, 5432);
          return make(options);
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.runnerFailed, false);
      },
    );
    await check(
      "preclaim source rejection surrenders consumed lease and performs only disposal",
      async () => {
        const f = await fixture();
        let reads = 0;
        const source = f.runtime.sources;
        f.runtime.sources = async () =>
          ++reads === 1
            ? source()
            : { files: {}, fingerprint: "f".repeat(64), head: "0".repeat(40) };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.exitCode, 1);
        assert.deepEqual(f.state.stages, []);
        assert.equal(
          (
            await read(
              path.join(f.directory, "creation/lease-surrendered.json"),
            )
          ).surrendered,
          true,
        );
      },
    );
    await check(
      "late deletion remains permitted but is explicitly reported late",
      async () => {
        const f = await fixture();
        let mono = 100;
        f.runtime.monotonicNow = () => mono;
        f.state.override = async (route, init) => {
          if (init.method === "DELETE") mono += 5 * 3600000;
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(r.deleted);
        assert.equal(r.disposal.deadlineStatus, "late");
        assert.equal(r.disposal.monotonicAvailable, true);
        assert(r.disposal.elapsedSincePostMs >= 5 * 3600000);
      },
    );
    await check(
      "a one-shot runner failure receipt error blocks DELETE even if completion writes succeed",
      async () => {
        const f = await fixture();
        let failedWrite = false;
        f.runtime.runner.migrate = async () => {
          throw new DOMException(secret, "TimeoutError");
        };
        f.runtime.runner.beforeRecord = async (phase) => {
          if (phase === "runner_failure" && !failedWrite) {
            failedWrite = true;
            throw new Error(secret);
          }
        };
        const r = await coordinateDiagnostic(f.options, f.runtime);
        assert(!r.deleted);
        assert.equal(f.state.deletes, 0);
        const records = (
          await fs.readFile(
            path.join(f.directory, "run/diagnostic.jsonl"),
            "utf8",
          )
        )
          .trim()
          .split("\n")
          .map(JSON.parse);
        const completion = records.find((x) => x.phase === "completion").value;
        assert.equal(completion.runnerFailureRetained, false);
        assert.equal(completion.runnerFailure.name, "TimeoutError");
        await noSecrets(f.directory, [secret, f.state.password]);
      },
    );
    // Genuine process boundary for absent-owner reconciliation, with inert network
    // in both processes. Never edit PID/ownership/settlement receipts in the test.
    await check(
      "uncertain DELETE reconciles absence in another process with GET only",
      async () => {
        for (const mode of ["claimed", "unstarted"]) {
          const childRoot = path.join(root, "owner-" + mode);
          await fs.mkdir(childRoot);
          const child = fork(
            new URL(import.meta.url),
            ["--owner-child", childRoot, mode],
            {
              stdio: ["ignore", "ignore", "ignore", "ipc"],
              windowsHide: true,
            },
          );
          const exited = new Promise((resolve, reject) => {
            child.once("exit", (code) =>
              code === 0
                ? resolve()
                : reject(new Error("Offline child failed")),
            );
            child.once("error", reject);
          });
          const message = new Promise((resolve) =>
            child.once("message", resolve),
          );
          const [owned] = await Promise.all([message, exited]);
          assert.equal(owned.deleted, false);
          const receiptDirectory =
            mode === "claimed" ? "run" : "unstarted-disposal";
          const originalFailure = await fs.readFile(
            path.join(owned.directory, receiptDirectory, "disposal.jsonl"),
          );
          const calls = [];
          const transport = async (url, init) => {
            calls.push(init.method);
            assert.equal(url, "https://api.supabase.com/v1/projects");
            assert.equal(init.method, "GET");
            return Response.json([{ ref: protectedRef }]);
          };
          async function verifyManifests(folder) {
            for (const item of await fs.readdir(folder, {
              withFileTypes: true,
            })) {
              const file = path.join(folder, item.name);
              if (item.isDirectory()) await verifyManifests(file);
              else if (
                ["retention.jsonl", "final-retention.jsonl"].includes(item.name)
              ) {
                const manifest = await read(file);
                for (const [name, digest] of Object.entries(manifest.files))
                  assert.equal(
                    hash(await fs.readFile(path.join(folder, name))),
                    digest,
                    "Historical retention hash changed",
                  );
              }
            }
          }
          await verifyManifests(owned.directory);
          for (let i = 0; i < 2; i++) {
            const r = await reconcileDiagnostic(
              {
                root: owned.root,
                directory: owned.directory,
                accessToken: secret,
              },
              { transport },
            );
            assert(r.deleted);
            assert.equal(r.disposal.deadlineStatus, "unknown");
            await verifyManifests(owned.directory);
            assert.deepEqual(
              await fs.readFile(
                path.join(owned.directory, receiptDirectory, "disposal.jsonl"),
              ),
              originalFailure,
            );
          }
          assert.deepEqual(calls, ["GET", "GET"]);
          assert.equal(
            (await fs.readdir(path.join(owned.directory, "reconciliations")))
              .length,
            2,
          );
        }
      },
    );
    console.log(
      JSON.stringify({
        coordinatorOfflineChecksPassed: checked,
        liveRequests: 0,
      }),
    );
  } finally {
    assert(
      root.startsWith(path.join(os.tmpdir(), "maw3ady-coordinator-offline-")) &&
        (await fs.realpath(root)) === root,
    );
    await fs.rm(root, { recursive: true });
  }
