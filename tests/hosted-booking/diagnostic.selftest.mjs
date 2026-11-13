import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import {
  authorizeDiagnosticTarget,
  authorizeDiagnosticDisposal,
  authorizeHostedTarget,
  assertHostedTarget,
  guardedConnect,
  guardedHostedFetch,
  persistentProject,
  isolatedProject,
} from "../../scripts/hosted-booking-target.mjs";
import {
  claimDiagnosticAttempt,
  prepareUnstartedDisposal,
  terminalMutation,
  retainDiagnosticEvidence,
  disposeDiagnosticProject,
  safeFailure,
  hash,
  executeOwnedCommand,
  recordOwnedCommand,
  reconcileOwnedCommands,
} from "../../scripts/hosted-diagnostic-control.mjs";
import { executeDiagnosticPlan } from "../../scripts/test-hosted-diagnostic.mjs";
import { withPausedBookingJobs } from "../../scripts/booking-harness.mjs";
import { assertDeadlineResponse } from "../booking/deadline-assertions.mjs";
import { runPreparedDiagnostic } from "../booking/managed-diagnostic.mjs";

// All destinations/credentials are inert. No real transport or SQL client is
// constructed. Fixed approval time keeps these regression tests durable.
const realNow = Date.now,
  epoch = Date.parse("2026-11-13T16:00:00Z");
let clock = epoch,
  checked = 0;
Date.now = () => clock;
const root = await fs.mkdtemp(
  path.join(os.tmpdir(), "maw3ady-diagnostic-offline-"),
);
const check = async (name, action) => {
  await action();
  checked++;
  console.log("passed: " + name);
};
let serial = 0;
function fixture() {
  const ref = String.fromCharCode(97 + serial++).repeat(20);
  assert(serial < 26);
  const credentials = {
    apiUrl: `https://${ref}.supabase.co`,
    publishableKey: "sb_publishable_" + "fictional".repeat(4),
    secretKey: "sb_secret_" + "fictional".repeat(4),
    databaseUrl: `postgresql://postgres:fictional@db.${ref}.supabase.co:5432/postgres`,
  };
  const manifest = {
    version: 1,
    purpose: "maw3ady-hosted-booking-acceptance",
    approved: true,
    projectRef: ref,
    organizationId: "uvgllpppsdewybxirula",
    projectName: "maw3ady-http-diagnostic-20261113",
    region: "eu-west-1",
    kind: "fresh-project",
    nonce: "a".repeat(48),
    createdAt: new Date(epoch - 1000).toISOString(),
    expiresAt: new Date(epoch - 1000 + 4 * 3600000).toISOString(),
    operations: ["migrate", "fixtures", "application", "storage-cleanup"],
    publishableKeySha256: hash(credentials.publishableKey),
    secretKeySha256: hash(credentials.secretKey),
    databaseHost: `db.${ref}.supabase.co`,
    databaseUser: "postgres",
  };
  const approval = {
    purpose: "maw3ady-managed-http-diagnostic",
    approved: true,
    projectName: manifest.projectName,
    organizationId: manifest.organizationId,
    region: manifest.region,
    selectedMutation: "booking-command",
    maximumCostUsd: 1,
    quotedMonthlyComputeUsd: 10,
    disposeAfterAttempt: true,
    candidateFingerprint: "b".repeat(64),
    nonce: manifest.nonce,
    approvedAt: new Date(epoch - 2000).toISOString(),
    createBy: "2026-11-15T18:00:00Z",
  };
  return {
    manifest,
    credentials,
    approval,
    target: authorizeDiagnosticTarget(manifest, credentials, approval),
  };
}
async function attempt(f = fixture()) {
  const directory = path.join(root, ".supabase", f.manifest.projectRef);
  await fs.mkdir(directory, { recursive: true });
  await fs.writeFile(
    path.join(directory, "binding.json"),
    JSON.stringify({ approval: f.approval, manifest: f.manifest }),
  );
  await fs.writeFile(
    path.join(directory, "source.json"),
    JSON.stringify({ candidateFingerprint: f.approval.candidateFingerprint }),
  );
  return {
    ...f,
    directory,
    control: await claimDiagnosticAttempt(root, f.target, directory),
  };
}
const unavailable = {
  status: 503,
  data: {
    code: "PT503",
    message: "temporarily_unavailable",
    details: null,
    hint: null,
  },
};
const events = async (a) =>
  (await fs.readFile(path.join(a.directory, "diagnostic.jsonl"), "utf8"))
    .trim()
    .split("\n")
    .map(JSON.parse);
async function retain(a) {
  await fs.writeFile(
    path.join(a.directory, "owner-stopped.json"),
    JSON.stringify({
      projectRef: a.manifest.projectRef,
      nonce: a.manifest.nonce,
      ownedConnectionsClosed: true,
      ownedCommandsStopped: true,
    }),
  );
  await retainDiagnosticEvidence(a.directory);
}
function project(a) {
  return {
    id: a.manifest.projectRef,
    name: a.manifest.projectName,
    organization_id: a.manifest.organizationId,
    region: a.manifest.region,
    created_at: a.manifest.createdAt,
  };
}
function manager(
  a,
  {
    wrongIdentity = false,
    missingProtected = false,
    uncertain = false,
    remains = false,
  } = {},
) {
  let exists = true;
  const calls = [];
  return {
    calls,
    remove() {
      exists = false;
    },
    async transport(url, init) {
      assert.equal(init.redirect, "error");
      assert(init.signal instanceof AbortSignal);
      calls.push(init.method);
      if (init.method === "DELETE") {
        assert.equal(
          url,
          "https://api.supabase.com/v1/projects/" + a.manifest.projectRef,
        );
        if (!remains) exists = false;
        if (uncertain)
          throw new TypeError("private body should never be retained");
        return new Response(null, { status: 204 });
      }
      assert.equal(url, "https://api.supabase.com/v1/projects");
      const owned = project(a);
      if (wrongIdentity) owned.name = "another owner's project";
      return Response.json([
        ...(missingProtected ? [] : [{ id: persistentProject }]),
        ...(exists ? [owned] : []),
      ]);
    },
  };
}
const dispose = (a, m) =>
  disposeDiagnosticProject({
    root,
    target: a.target,
    directory: a.directory,
    accessToken: "fictional-management-token",
    transport: m.transport,
  });

try {
  await check(
    "original response and timing predicates remain exact",
    async () => {
      for (const [kind, low, high] of [
        ["read", 4200, 8500],
        ["mutation", 9000, 14000],
      ]) {
        for (const elapsed of [low, high - 1])
          assertDeadlineResponse(unavailable, elapsed, kind);
        for (const elapsed of [low - 1, high])
          assert.throws(() =>
            assertDeadlineResponse(unavailable, elapsed, kind),
          );
        for (const response of [
          { ...unavailable, status: 200 },
          {
            status: 503,
            data: {
              code: "PGRST002",
              message: "schema cache unavailable",
              details: null,
              hint: null,
            },
          },
          { ...unavailable, data: { ...unavailable.data, hint: "retry" } },
        ])
          assert.throws(() => assertDeadlineResponse(response, low, kind));
      }
    },
  );
  await check(
    "approval, expiry and protected/deleted-target boundaries",
    async () => {
      const f = fixture();
      for (const change of [
        { approved: false },
        { maximumCostUsd: 2 },
        { selectedMutation: "hours" },
        { quotedMonthlyComputeUsd: 0 },
        { candidateFingerprint: "bad" },
        { nonce: "c".repeat(48) },
        { createBy: "2026-11-16T00:00:00Z" },
      ])
        assert.throws(() =>
          authorizeDiagnosticTarget(f.manifest, f.credentials, {
            ...f.approval,
            ...change,
          }),
        );
      for (const projectRef of [persistentProject, isolatedProject])
        assert.throws(() =>
          authorizeDiagnosticTarget(
            { ...f.manifest, projectRef },
            f.credentials,
            f.approval,
          ),
        );
      assert.throws(() => authorizeHostedTarget(f.manifest, f.credentials));
      assert.throws(() =>
        authorizeDiagnosticTarget(
          f.manifest,
          f.credentials,
          f.approval,
          epoch + 3 * 3600000,
        ),
      );
      const cleanup = authorizeDiagnosticDisposal(
        f.manifest,
        f.credentials,
        f.approval,
        epoch + 8 * 3600000,
      );
      assert.throws(() => assertHostedTarget(cleanup));
      const out = path.join(root, ".supabase", "forbidden");
      await fs.mkdir(out, { recursive: true });
      await assert.rejects(claimDiagnosticAttempt(root, cleanup, out));
    },
  );
  await check(
    "one-use durable claim rejects new output, nonce and partial receipts",
    async () => {
      const a = await attempt(),
        other = path.join(root, ".supabase", "different-output");
      await fs.mkdir(other);
      await assert.rejects(claimDiagnosticAttempt(root, a.target, other), {
        code: "EEXIST",
      });
      const nonce = "c".repeat(48),
        changed = authorizeDiagnosticTarget(
          { ...a.manifest, nonce },
          a.credentials,
          { ...a.approval, nonce },
        );
      await assert.rejects(claimDiagnosticAttempt(root, changed, other), {
        code: "EEXIST",
      });
      await a.control.mutationIntent();
      await assert.rejects(a.control.mutationIntent());
      await fs.writeFile(
        path.join(
          root,
          ".supabase/managed-diagnostic-targets",
          a.manifest.projectRef + ".jsonl",
        ),
        "partial",
      );
      await assert.rejects(claimDiagnosticAttempt(root, a.target, other), {
        code: "EEXIST",
      });
    },
  );
  for (const outcome of [
    "expected",
    "timeout",
    "abort",
    "unexpected-success",
    "malformed",
    "evidence-failure",
  ]) {
    await check("terminal mutation " + outcome, async () => {
      const a = await attempt();
      let dispatches = 0,
        installed = false,
        closed = 0,
        modeledCommit = false;
      const connector = guardedConnect(a.target, () =>
        Object.assign(new EventEmitter(), {
          async connect() {},
          async query() {
            return { rows: [] };
          },
          async end() {
            closed++;
          },
        }),
      );
      const db = await connector();
      const guarded = guardedHostedFetch(a.target, async () => {
        throw new Error("must not dispatch after quarantine");
      });
      const control =
        outcome === "evidence-failure"
          ? {
              ...a.control,
              record: async () => {
                throw new Error("disk unavailable");
              },
            }
          : a.control;
      const pending = terminalMutation(control, {
        install: async () => {
          installed = true;
        },
        dispatch: async () => {
          dispatches++;
          assert(installed);
          assert(
            (await events(a)).some(
              (event) => event.phase === "mutation_dispatch_intent",
            ),
          );
          if (outcome === "timeout" || outcome === "abort") {
            setTimeout(() => {
              modeledCommit = true;
            }, 10); // deliberately outlives client settlement
            throw new DOMException(
              "private error body",
              outcome === "timeout" ? "TimeoutError" : "AbortError",
            );
          }
          if (outcome === "malformed")
            throw new SyntaxError("private malformed body");
          return outcome === "unexpected-success"
            ? { status: 200 }
            : unavailable;
        },
        verify: (response) =>
          assertDeadlineResponse(response, 10000, "mutation"),
        observe: async () => [{ state: "idle", wait_event: null }],
      });
      if (outcome === "evidence-failure")
        await assert.rejects(pending, /disk unavailable/);
      else {
        const result = await pending;
        assert.equal(
          result.responseAssertion,
          outcome === "expected" ? "passed" : "failed",
        );
        assert.equal(result.terminalNoWrite, "unrun");
        assert.equal(result.exactKeyRecovery, "unrun");
      }
      assert.equal(dispatches, 1);
      assert(installed);
      assert.throws(() => assertHostedTarget(a.target));
      assert.throws(() => guarded(a.target.apiUrl));
      assert.throws(() => db.query("select 1"));
      await db.query("rollback");
      await assert.rejects(connector());
      await connector.closeOwned();
      await connector.closeOwned();
      assert.equal(closed, 1);
      await new Promise((resolve) => setTimeout(resolve, 15));
      assert.equal(modeledCommit, outcome === "timeout" || outcome === "abort");
      assert.equal((await events(a)).at(-1).backendDrain, "unproved");
    });
  }
  await check("cleanup closes connection whose connect failed", async () => {
    const f = fixture();
    let ends = 0;
    const connect = guardedConnect(f.target, () => ({
      async connect() {
        throw new Error("offline failure");
      },
      async end() {
        ends++;
      },
    }));
    await assert.rejects(connect());
    await connect.closeOwned();
    assert.equal(ends, 1);
  });
  await check(
    "independent checks precede the only terminal lane and cleanup always runs",
    async () => {
      for (const failure of [
        null,
        "reconstruct",
        "privileges",
        "readiness",
        "readAndTerminalMutation",
      ]) {
        const order = [],
          steps = Object.fromEntries(
            [
              "reconstruct",
              "privileges",
              "readiness",
              "readAndTerminalMutation",
              "cleanup",
            ].map((name) => [
              name,
              async () => {
                order.push(name);
                if (name === failure) throw new Error(name);
              },
            ]),
          );
        if (failure) await assert.rejects(executeDiagnosticPlan(steps));
        else await executeDiagnosticPlan(steps);
        const all = Object.keys(steps);
        assert.deepEqual(
          order,
          failure
            ? [...all.slice(0, all.indexOf(failure) + 1), "cleanup"]
            : all,
        );
      }
    },
  );
  await check(
    "diagnostic scheduler stays paused and records its baseline after failure",
    async () => {
      const original = [
        ["expiry", "booking_expire(50)"],
        ["upload_expiry", "booking_expire_uploads(25)"],
        ["inapp", "booking_deliver_notifications()"],
      ].map(([name, call], index) => ({
        jobid: index + 1,
        jobname: `maw3ady.booking.${name}.v1`,
        command: `set statement_timeout='10s'; select maw3ady_private.${call}`,
        schedule: "30 seconds",
        database: "postgres",
        username: "postgres",
        active: true,
      }));
      for (const retainPausedUntilDisposal of [false, true]) {
        const state = structuredClone(original),
          records = [];
        let ended = 0,
          alterations = 0;
        const connect = async () => ({
          async query(sql, values) {
            if (sql.startsWith("select jobid"))
              return { rows: structuredClone(state) };
            if (sql.startsWith("select current_user"))
              return {
                rows: [{ current_user: "postgres", database: "postgres" }],
              };
            if (sql.startsWith("select count")) return { rows: [{ count: 0 }] };
            if (sql.startsWith("select cron.alter_job")) {
              alterations++;
              assert.equal(records[0].phase, "pause-intent");
              state.find((row) => row.jobid === values[0]).active =
                values[1] ?? false;
            }
            return { rows: [] };
          },
          async end() {
            ended++;
          },
        });
        await assert.rejects(
          withPausedBookingJobs(
            connect,
            async () => {
              throw new Error("uncertain");
            },
            async (value) => records.push(value),
            { retainPausedUntilDisposal },
          ),
          /uncertain/,
        );
        assert.equal(ended, 1);
        assert.deepEqual(records[0].original, original);
        assert.equal(alterations, retainPausedUntilDisposal ? 3 : 6);
        assert(state.every((row) => row.active === !retainPausedUntilDisposal));
        assert.equal(records.at(-1).restored, !retainPausedUntilDisposal);
      }
    },
  );
  await check(
    "actual lane retains committed trigger, forbids recovery and rejects bad positive read",
    async () => {
      for (const positiveReadFails of [false, true]) {
        const a = await attempt(),
          calls = [],
          sql = [],
          ends = [],
          values = [];
        const db = (label) => ({
          async query(statement) {
            const text =
              typeof statement === "string" ? statement : statement.text;
            sql.push([label, text]);
            if (text.includes("pg_backend_pid() pid"))
              return { rows: [{ pid: 99 }] };
            if (text.includes("count(*)>=1"))
              return { rows: [{ value: true }] };
            return { rows: [] };
          },
          async end() {
            ends.push(label);
          },
        });
        const g = {
          f: { db: db("fixture"), events: [], secrets: [] },
          customer: { id: "11111111-1111-4111-8111-111111111111" },
          context: {
            shop: { id: "fictional-shop" },
            service: "fictional-service",
            addonIds: [],
            date: "2026-11-14",
          },
          async refreshActor() {},
          async call(actor, rpc) {
            calls.push(rpc);
            values.push(actor);
            g.f.events.push({
              path: "/rest/v1/rpc/" + rpc,
              dispatchCalls: 1,
              status: 503,
              code: "PT503",
            });
            if (rpc === "booking_command") {
              clock += 10000;
              throw new DOMException("uncertain", "TimeoutError");
            }
            if (actor === null) {
              clock += 5000;
              return unavailable;
            }
            if (positiveReadFails) throw new Error("positive read unavailable");
            return {
              status: 200,
              data: {
                slots: [{ starts_at: "2026-11-14T08:00:00Z" }],
                quote: { fingerprint: "fictional-fingerprint" },
              },
            };
          },
        };
        let connects = 0;
        const options = {
          connect: async () => db("owned-" + ++connects),
          assertCleanDiagnostics() {},
        };
        if (positiveReadFails)
          await assert.rejects(
            runPreparedDiagnostic(g, options, a.control),
            /positive read unavailable/,
          );
        else {
          const result = await runPreparedDiagnostic(g, options, a.control);
          assert.equal(result.responseAssertion, "failed");
          assert.equal(result.terminalNoWrite, "unrun");
          assert.throws(() => assertHostedTarget(a.target));
          const install = sql
            .filter(([label]) => label === "fixture")
            .map(([, statement]) => statement);
          assert(install.some((s) => s.includes("pg_sleep(12)")));
          assert(
            install.some(
              (s) =>
                s.includes(
                  "after insert on maw3ady_private.booking_command_receipts",
                ) && s.includes("actor_user_id"),
            ),
          );
          assert.equal(install.at(-1), "commit");
        }
        assert.deepEqual(
          calls,
          positiveReadFails
            ? ["bookable_availability", "bookable_availability"]
            : [
                "bookable_availability",
                "bookable_availability",
                "booking_command",
              ],
        );
        assert(!sql.some(([, s]) => /drop |cancel|alter_job|delete /i.test(s)));
        assert(ends.includes("fixture") && ends.includes("owned-1"));
        assert.equal(
          (await events(a)).find((event) => event.phase === "read_diagnostic")
            .responseAssertion,
          "passed",
        );
        clock = epoch;
      }
    },
  );
  await check(
    "safe errors discard arbitrary payload and non-scalar codes",
    async () => {
      for (const value of [
        new Error("private token"),
        {
          name: "private",
          code: {
            toString() {
              throw new Error("coercion");
            },
          },
        },
        { name: "TypeError", code: "private-token" },
      ])
        assert(!JSON.stringify(safeFailure(value)).includes("private"));
      assert.deepEqual(
        safeFailure(new DOMException("hidden", "TimeoutError")),
        { name: "TimeoutError", code: 23 },
      );
    },
  );
  await check(
    "disposal rejects mismatched ownership, missing protection, changed evidence and live owner",
    async () => {
      const a = await attempt();
      await retain(a);
      for (const config of [
        { wrongIdentity: true },
        { missingProtected: true },
      ]) {
        const m = manager(a, config);
        await assert.rejects(dispose(a, m));
        assert.deepEqual(m.calls, ["GET"]);
      }
      const source = path.join(a.directory, "source.json"),
        saved = await fs.readFile(source);
      await fs.writeFile(source, "changed");
      const m = manager(a);
      await assert.rejects(dispose(a, m));
      assert.deepEqual(m.calls, []);
      await fs.writeFile(source, saved);
      const registry = path.join(
          root,
          ".supabase/managed-diagnostic-targets",
          a.manifest.projectRef + ".jsonl",
        ),
        prior = await fs.readFile(registry, "utf8");
      const owner = JSON.parse(prior.split("\n")[0]);
      owner.ownerPid = process.ppid;
      await fs.writeFile(registry, JSON.stringify(owner) + "\n");
      await assert.rejects(dispose(a, m), /owner process still exists/);
      assert.deepEqual(m.calls, []);
      await fs.writeFile(registry, prior);
      await dispose(a, m);
      assert.deepEqual(m.calls, ["GET", "DELETE", "GET"]);
    },
  );
  await check(
    "uncertain DELETE is never replayed; absence reconciles after expiry",
    async () => {
      const a = await attempt();
      await retain(a);
      const m = manager(a, { uncertain: true, remains: true });
      await assert.rejects(dispose(a, m));
      await assert.rejects(dispose(a, m), /never replay/);
      assert.deepEqual(m.calls, ["GET", "DELETE", "GET"]);
      m.remove();
      a.target = authorizeDiagnosticDisposal(
        a.manifest,
        a.credentials,
        a.approval,
        epoch + 24 * 3600000,
      );
      await dispose(a, m);
      assert.deepEqual(m.calls, ["GET", "DELETE", "GET", "GET"]);
      const retained = await fs.readFile(
        path.join(a.directory, "disposal.jsonl"),
        "utf8",
      );
      assert(!retained.includes("private"));
      assert(retained.includes('"deleteReplayed":false'));
    },
  );
  await check(
    "unstarted preflight rejection can only consume a disposal claim",
    async () => {
      const f = fixture(),
        directory = path.join(root, ".supabase", f.manifest.projectRef);
      const cleanup = authorizeDiagnosticDisposal(
        f.manifest,
        f.credentials,
        f.approval,
      );
      const control = await prepareUnstartedDisposal(
        root,
        cleanup,
        directory,
        f.approval,
      );
      await assert.rejects(control.mutationIntent());
      assert.throws(() => assertHostedTarget(cleanup));
      await assert.rejects(claimDiagnosticAttempt(root, f.target, directory), {
        code: "EEXIST",
      });
      await assert.rejects(
        prepareUnstartedDisposal(root, cleanup, directory, f.approval),
        { code: "EEXIST" },
      );
      await retainDiagnosticEvidence(directory);
      const a = { ...f, target: cleanup, directory },
        m = manager(a);
      await dispose(a, m);
      assert.deepEqual(m.calls, ["GET", "DELETE", "GET"]);
      const partial = fixture(),
        partialDir = path.join(root, ".supabase", partial.manifest.projectRef);
      await fs.writeFile(
        path.join(
          root,
          ".supabase/managed-diagnostic-targets",
          partial.manifest.projectRef + ".jsonl",
        ),
        "partial",
      );
      await assert.rejects(
        prepareUnstartedDisposal(
          root,
          partial.target,
          partialDir,
          partial.approval,
        ),
        { code: "EEXIST" },
      );
    },
  );
  await check(
    "owned child spawn, crash-window and dead-parent/live-child reconciliation",
    async () => {
      const directory = path.join(root, ".supabase", "command-evidence");
      await fs.mkdir(directory);
      const record = (value) => recordOwnedCommand(directory, value);
      await executeOwnedCommand(
        process.execPath,
        ["-e", "process.stdout.write('offline')"],
        { windowsHide: true, timeout: 5000 },
        record,
      );
      assert.equal((await reconcileOwnedCommands(directory)).commands, 1);
      await record({
        id: "interrupted",
        phase: "intent",
        executable: "offline",
      });
      await assert.rejects(
        reconcileOwnedCommands(directory, () => false),
        /Unresolved child spawn intent/,
      );
      await record({ id: "interrupted", phase: "started", pid: 12345 });
      await assert.rejects(
        reconcileOwnedCommands(directory, () => true),
        /child command still exists/,
      );
      assert.equal(
        (await reconcileOwnedCommands(directory, () => false))
          .ownedCommandsStopped,
        true,
      );
      await record({ id: "interrupted", phase: "settled" });
      assert.equal(
        (
          await reconcileOwnedCommands(directory, () => {
            throw new Error("settled PID must not be reinterpreted");
          })
        ).commands,
        2,
      );
      let completed = false;
      const execute = () =>
        Object.assign(
          new Promise((resolve) =>
            setTimeout(() => {
              completed = true;
              resolve({ stdout: "" });
            }, 15),
          ),
          { child: { pid: 23456 } },
        );
      await assert.rejects(
        executeOwnedCommand(
          "offline",
          [],
          {},
          async (entry) => {
            if (entry.phase === "started") throw new Error("receipt failure");
          },
          execute,
        ),
        /receipt failure/,
      );
      assert(completed, "receipt failure must await its owned child");
      await fs.appendFile(path.join(directory, "commands.jsonl"), "partial");
      await assert.rejects(reconcileOwnedCommands(directory));
    },
  );
  console.log(`diagnostic-only offline checks passed: ${checked}`);
} finally {
  Date.now = realNow;
  assert(
    path.dirname(root) === (await fs.realpath(os.tmpdir())) &&
      path.basename(root).startsWith("maw3ady-diagnostic-offline-"),
  );
  await fs.rm(root, { recursive: true, force: true });
}
