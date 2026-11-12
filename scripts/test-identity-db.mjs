import {
  bookingMigrations,
  reconstructBooking,
  withPausedBookingJobs,
} from "./booking-harness.mjs";
import { bookingBuildEvidenceReuse } from "./booking-evidence.mjs";
import { staffMigrations, reconstructOwnerStaff } from "./staff-harness.mjs";
import {
  availabilityMigration,
  reconstructAvailability,
} from "./availability-harness.mjs";
import {
  staffScheduleMigrations,
  reconstructStaffSchedules,
} from "./staff-schedules-harness.mjs";
import {
  staffApiEvidenceReuse,
  staffBoundaryEvidenceReuse,
} from "./staff-evidence.mjs";
import {
  serviceMigrations,
  reconstructOwnerServices,
} from "./service-harness.mjs";
import { hoursMigrations, reconstructOwnerHours } from "./hours-harness.mjs";
// Identity-only modes preserve the immutable identity type shapes. Explicit
// onboarding modes generate the expanded catalog only on their owned target.
import assert from "node:assert/strict";
import {
  reviewMigrations,
  reconstructShopReview,
} from "./shop-review-harness.mjs";
import { reconstructAdmin } from "./admin-harness.mjs";
import {
  assertIdentityTypes,
  identityMigration,
  onboardingMigrations,
  reconstructOnboarding,
} from "./onboarding-harness.mjs";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import pg from "pg";
import {
  startAccountRuntime,
  accountRuntimeSelftest,
  requestAccountStop,
} from "./account-runtime.mjs";

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const runs = path.join(root, ".supabase", "identity-tests");
const require = createRequire(import.meta.url);
const cli = path.join(
  path.dirname(require.resolve("@supabase/cli-windows-x64/package.json")),
  "bin",
  "supabase.exe",
);
const context = "desktop-linux";
const projectPattern = /^maw3ady-identity-\d{14}-[a-f0-9]{6}$/;
const [mode = "all", requestedProject] = process.argv.slice(2);
const protectedPaths = [
  "package.json",
  "package-lock.json",
  "supabase/config.toml",
];
const localEndpoint = "npipe:////./pipe/dockerDesktopLinuxEngine";
const databaseErrors = [];
function childEnvironment(input) {
  // CLI configuration accepts SUPABASE_* overrides ahead of TOML. Never let
  // inherited configuration redirect a disposable operation to another project.
  const clean = Object.fromEntries(
    Object.entries(input).filter(
      ([key]) =>
        !/^(SUPABASE_|PG[A-Z_]|DOCKER_|MAW3ADY_|NEXT_|__NEXT_|NODE_OPTIONS$|NODE_PATH$)/i.test(
          key,
        ),
    ),
  );
  return { ...clean, DOCKER_CONTEXT: context };
}
const env = childEnvironment(process.env);
// pg reads process.env directly, unlike subprocesses. This runner is a separate
// process; removing its PG defaults cannot change the invoking PowerShell session.
for (const key of Object.keys(process.env))
  if (/^PG[A-Z_]/i.test(key)) delete process.env[key];

function sanitize(value) {
  return String(value)
    .replace(
      /https?:\/\/[^\s"<>]*(?:[?&#](?:token|token_hash|access_token|refresh_token|code)=)[^\s"<>]*/gi,
      "[REDACTED AUTH URL]",
    )
    .replace(
      /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
      "[REDACTED JWT]",
    )
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[REDACTED KEY]")
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/g, "$1[REDACTED]@")
    .replace(
      /((?:password|secret|api[_ ]?key|access_token|refresh_token|confirmation_token)\s*["']?\s*[:=]\s*["']?)[^\s,"']+/gi,
      "$1[REDACTED]",
    );
}

async function command(file, args, options = {}) {
  const { suppressStdout = false, ...execOptions } = options;
  try {
    return await exec(file, args, {
      cwd: root,
      env,
      windowsHide: true,
      maxBuffer: 24 * 1024 * 1024,
      timeout: 120_000,
      ...execOptions,
    });
  } catch (error) {
    // Start may put failures on stdout alongside credentials. Preserve only
    // fixed diagnostic flags, never stdout values, for owned-start failures.
    const startFacts =
      suppressStdout && args[0] === "start"
        ? JSON.stringify({
            stdoutBytes: Buffer.byteLength(String(error.stdout ?? "")),
            dockerConnection:
              /cannot connect|daemon.*(?:unavailable|not running)|docker.*(?:connection|pipe)/i.test(
                error.stdout ?? "",
              ),
            portBusy: /port.*(?:allocated|in use)|address already in use/i.test(
              error.stdout ?? "",
            ),
            healthFailure: /unhealthy|health.*(?:fail|timeout)/i.test(
              error.stdout ?? "",
            ),
            timeout: /timed? ?out|deadline exceeded/i.test(error.stdout ?? ""),
            network:
              /network.*(?:unreachable|unavailable)|dns|resolve.*host/i.test(
                error.stdout ?? "",
              ),
            permission: /access denied|permission denied/i.test(
              error.stdout ?? "",
            ),
            configuration: /invalid.*config|config.*(?:error|invalid)/i.test(
              error.stdout ?? "",
            ),
          })
        : null;
    const failure = new Error(
      sanitize(
        `${path.basename(file)} failed (${error.code}; signal=${error.signal || "none"}; killed=${Boolean(error.killed)}):\n${error.stderr || ""}\n${suppressStdout ? "[stdout suppressed]" : error.stdout || ""}\n${startFacts ? "Owned startup diagnostic flags: " + startFacts : ""}\n${error.stderr ? "" : error.message}`,
      ),
    );
    failure.uncertainCompletion = Boolean(error.killed || error.signal);
    throw failure;
  }
}

async function docker(...args) {
  return (await command("docker", ["--context", context, ...args])).stdout;
}

function inspectionJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    // JSON parse errors may quote raw input, including unrelated container env.
    throw new Error(
      "Docker inspection returned invalid JSON (output suppressed)",
    );
  }
}

async function dockerInspection(...args) {
  // A failed multi-object inspect can still emit successful objects, including
  // credentials. Suppress partial stdout before any error reaches diagnostics.
  const result = await command("docker", ["--context", context, ...args], {
    suppressStdout: true,
  });
  return inspectionJson(result.stdout);
}

function assertLocalEndpoint(details) {
  assert.equal(details.Name, context);
  assert.equal(
    details.Endpoints?.docker?.Host,
    localEndpoint,
    "desktop-linux must resolve to the verified local Linux named pipe",
  );
  assert.equal(details.Endpoints.docker.SkipTLSVerify, false);
}

async function engineIdentity() {
  const [details] = await dockerInspection("context", "inspect", context);
  assertLocalEndpoint(details);
  const server = await dockerInspection("info", "--format", "{{json .}}");
  assert.equal(server.OSType, "linux");
  assert(server.ID, "Docker daemon identity is required");
  return {
    context,
    endpoint: localEndpoint,
    id: server.ID,
    os: server.OSType,
    architecture: server.Architecture,
    version: server.ServerVersion,
  };
}

async function verifyEngine(state) {
  assert(
    state.engine,
    "Historical journals are comparison-only; use a new disposable target",
  );
  assert.deepEqual(
    await engineIdentity(),
    state.engine,
    "Docker endpoint or daemon identity changed; no mutation is authorized",
  );
}

async function sourceHashes(application = false) {
  // SQL-only lanes bind every executed SQL/test/calendar input. UI work may
  // proceed independently; these lanes never claim application acceptance.
  if (["booking-compile", "booking-db"].includes(mode)) application = false;
  assertIdentityTypes(
    await fs.readFile(path.join(root, "types/database.types.ts"), "utf8"),
  );
  const files = [
    "scripts/test-identity-db.mjs",
    "tests/database/identity-permissions.mjs",
    "tests/api/identity-auth.mjs",
    "supabase/migrations/20261009000001_identity_foundation.sql",
    "types/database.types.ts",
    "scripts/onboarding-harness.mjs",
    "scripts/admin-harness.mjs",
    "scripts/shop-review-harness.mjs",
    "scripts/service-harness.mjs",
    "scripts/hours-harness.mjs",
    "scripts/staff-harness.mjs",
    "scripts/staff-schedules-harness.mjs",
    "scripts/staff-schedules-evidence.mjs",
    "scripts/availability-harness.mjs",
    "scripts/booking-harness.mjs",
    "scripts/booking-readiness.mjs",
    "scripts/booking-evidence.mjs",
    "scripts/booking-storage-cleanup.mjs",
    ...bookingMigrations.slice(16).map((file) => `supabase/migrations/${file}`),
    `supabase/migrations/${availabilityMigration}`,
    "tests/availability/acceptance.mjs",
    "tests/owner-staff-schedules/acceptance.mjs",
    ...staffScheduleMigrations.slice(-2).map((f) => `supabase/migrations/${f}`),
    "scripts/staff-evidence.mjs",
    "tests/owner-staff/acceptance.mjs",
    ...staffMigrations.slice(-2).map((f) => `supabase/migrations/${f}`),
    "tests/owner-hours/acceptance.mjs",
    ...hoursMigrations.slice(-2).map((f) => `supabase/migrations/${f}`),
    "tests/services/acceptance.mjs",
    "tests/services/browser.mjs",
    "tests/services/api.mjs",
    "tests/services/policy.test.ts",
    ...serviceMigrations.slice(-2).map((f) => `supabase/migrations/${f}`),
    "tests/shop-review/acceptance.mjs",
    "tests/shop-review/browser.mjs",
    ...reviewMigrations.slice(-2).map((f) => `supabase/migrations/${f}`),
    "tests/admin/acceptance.mjs",
    "tests/admin/browser.mjs",
    "tests/admin/totp.mjs",
    "tests/admin/selftest.mjs",
    "supabase/migrations/20261013164639_admin_totp_access.sql",
    "tests/onboarding/acceptance.mjs",
    "tests/e2e/onboarding.mjs",
    ...onboardingMigrations
      .slice(1)
      .map((file) => `supabase/migrations/${file}`),
  ];
  if (mode === "booking-db")
    files.push(
      "tests/booking/database.mjs",
      "tests/booking/calculator-cases.mjs",
      "tests/booking/bounds-cases.mjs",
      "tests/booking/load-cases.mjs",
      "tests/booking/menu-cases.mjs",
      "tests/booking/races.mjs",
      "tests/booking/race-observations.mjs",
      "tests/booking/lifecycle-cases.mjs",
      "tests/booking/authority-cases.mjs",
      "tests/booking/read-scope-cases.mjs",
      "tests/booking/revision-cases.mjs",
      "tests/booking-catalog/database.mjs",
      "tests/availability/modules.mjs",
      "tests/availability/vectors.mjs",
      "lib/owner-hours/calendar.ts",
      "lib/availability/calendar.ts",
      "lib/availability/policy.ts",
    );
  if (application) {
    files.push(
      "scripts/account-runtime.mjs",
      "scripts/account-runtime-server.mjs",
      "tests/e2e/account.mjs",
      "middleware.ts",
      "next.config.ts",
      "tsconfig.json",
      "eslint.config.mjs",
      "postcss.config.mjs",
      "tailwind.config.ts",
      "vitest.config.ts",
      "package.json",
      "package-lock.json",
    );
    async function collect(folder) {
      for (const entry of await fs.readdir(path.join(root, folder), {
        withFileTypes: true,
      })) {
        assert(
          !entry.isSymbolicLink(),
          "Application sources must not contain symlinks",
        );
        const file = `${folder}/${entry.name}`;
        if (entry.isDirectory()) await collect(file);
        else files.push(file);
      }
    }
    for (const folder of [
      "app",
      "lib",
      "components",
      "tests/owner-hours",
      "tests/owner-staff",
      "tests/owner-staff-schedules",
      "tests/availability",
      "tests/calendar-host-timezone",
      "tests/booking",
      "tests/booking-catalog",
    ])
      await collect(folder);
  }
  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [
        file,
        createHash("sha256")
          .update(await fs.readFile(path.join(root, file)))
          .digest("hex"),
      ]),
    ),
  );
}

function assertCommittedIdentitySources(hashes) {
  assert.equal(
    hashes["supabase/migrations/20261009000001_identity_foundation.sql"],
    "1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120",
    "Schema changes require a separately reviewed migration/type generation scope",
  );
  // sourceHashes independently validates all four immutable identity type
  // members. The full generated superset remains bound to each run's hashes.
  assert.match(hashes["types/database.types.ts"], /^[a-f0-9]{64}$/);
}

async function json(file, value) {
  await fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`);
}

function labels(values = {}) {
  return Object.fromEntries(
    Object.entries(values || {}).filter(([key]) =>
      /^(com\.supabase\.cli\.project|com\.docker\.compose\.(project|service)|com\.maw3ady\.)/.test(
        key,
      ),
    ),
  );
}

async function inventory() {
  const ids = (await docker("ps", "-aq")).trim().split(/\s+/).filter(Boolean);
  const containers = ids.length
    ? await dockerInspection("inspect", ...ids)
    : [];
  const volumeNames = (await docker("volume", "ls", "-q"))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const volumes = volumeNames.length
    ? await dockerInspection("volume", "inspect", ...volumeNames)
    : [];
  const networkIds = (await docker("network", "ls", "-q"))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const networks = networkIds.length
    ? await dockerInspection("network", "inspect", ...networkIds)
    : [];
  const listeners =
    process.platform === "win32"
      ? JSON.parse(
          (
            await command("powershell.exe", [
              "-NoProfile",
              "-Command",
              "@(Get-NetTCPConnection -State Listen | Select-Object LocalAddress,LocalPort,OwningProcess) | ConvertTo-Json -Compress",
            ])
          ).stdout || "[]",
        )
      : [];
  return {
    at: new Date().toISOString(),
    containers: containers
      .map((c) => ({
        id: c.Id,
        name: c.Name,
        image: c.Config.Image,
        imageId: c.Image,
        createdAt: c.Created,
        networkMode: c.HostConfig.NetworkMode,
        state: {
          status: c.State.Status,
          startedAt: c.State.StartedAt,
          finishedAt: c.State.FinishedAt,
          restarting: c.State.Restarting,
          health: c.State.Health?.Status,
        },
        restartCount: c.RestartCount,
        labels: labels(c.Config.Labels),
        mounts: c.Mounts,
        ports: c.HostConfig.PortBindings,
        published: c.NetworkSettings.Ports,
        networks: c.NetworkSettings.Networks,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    volumes: volumes
      .map((v) => ({
        name: v.Name,
        createdAt: v.CreatedAt,
        driver: v.Driver,
        mountpoint: v.Mountpoint,
        labels: labels(v.Labels),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    networks: networks
      .map((n) => ({
        id: n.Id,
        name: n.Name,
        created: n.Created,
        driver: n.Driver,
        internal: n.Internal,
        options: n.Options,
        labels: labels(n.Labels),
        containers: n.Containers,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    listeners,
  };
}

function directory(project) {
  assert.match(
    project,
    projectPattern,
    "Only generated disposable identity project IDs are accepted",
  );
  return path.join(runs, project);
}

async function saveState(state) {
  await json(path.join(directory(state.project), "state.json"), state);
}

async function loadState(project) {
  const state = JSON.parse(
    await fs.readFile(path.join(directory(project), "state.json"), "utf8"),
  );
  assert.equal(state.project, project);
  assert.equal(state.workdir, path.join(directory(project), "workdir"));
  assert.equal(state.network, `${project}-loopback`);
  assert.equal(state.repo, root);
  return state;
}

async function verifyWorkdir(state) {
  assert.equal(
    await fs.realpath(state.workdir),
    state.workdir,
    "Disposable workdir must not redirect through a symlink/junction",
  );
  const config = await fs.readFile(
    path.join(state.workdir, "supabase", "config.toml"),
    "utf8",
  );
  assert.match(config, new RegExp(`^project_id = "${state.project}"$`, "m"));
  assert(!config.includes("maw3ady-local-65db96c"));
  assert(
    state.config,
    "Only the current harness's bound configuration is accepted",
  );
  const allowedConfigs = [state.config];
  if (state.migrationInputsReady)
    allowedConfigs.push(
      state.config.replace(
        "[db.migrations]\nenabled = false",
        "[db.migrations]\nenabled = true",
      ),
    );
  assert(
    allowedConfigs.includes(config),
    "Disposable configuration changed outside the harness",
  );
  for (const folder of [state.workdir, path.join(state.workdir, "supabase")]) {
    const entries = await fs.readdir(folder);
    assert(
      !entries.some((name) => /^\.env(?:\.|$)/i.test(name)),
      "Disposable dotenv input is not permitted",
    );
  }
  const applicationInputs = await fs.readdir(
    path.join(state.workdir, "supabase"),
  );
  assert(
    applicationInputs.every((name) =>
      [
        "config.toml",
        "migrations",
        ".temp",
        ".branches",
        ...(state.application ? ["templates"] : []),
      ].includes(name),
    ),
    "Unexpected disposable application initialization input",
  );
  if (state.application) {
    const templateDir = path.join(state.workdir, "supabase", "templates");
    assert.deepEqual((await fs.readdir(templateDir)).sort(), [
      "confirmation.html",
      "recovery.html",
    ]);
    assert.equal(await fs.realpath(templateDir), templateDir);
    for (const [name, content] of Object.entries(state.templates))
      assert.equal(
        await fs.readFile(path.join(templateDir, name), "utf8"),
        content,
        "Disposable mail template changed",
      );
  }
  const migrationDir = path.join(state.workdir, "supabase", "migrations");
  try {
    const migrations = await fs.readdir(migrationDir);
    assert.deepEqual(
      migrations.sort(),
      state.migrationInputsReady ? state.migrations : [],
      "Unexpected disposable migration input",
    );
    if (state.migrationInputsReady)
      for (const migrationFile of migrations)
        assert.equal(
          await fs.readFile(path.join(migrationDir, migrationFile), "utf8"),
          await fs.readFile(
            path.join(root, "supabase", "migrations", migrationFile),
            "utf8",
          ),
          "Disposable migration bytes differ from the reviewed source",
        );
  } catch (error) {
    if (error.code !== "ENOENT" || state.migrationInputsReady) throw error;
  }
  for (const name of ["project-ref", "pooler-url"]) {
    try {
      await fs.access(path.join(state.workdir, "supabase", ".temp", name));
      assert.fail(
        "Linked-project input is not permitted in a disposable target",
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  for (const file of protectedPaths)
    assert.equal(
      await fs.readFile(path.join(root, file), "utf8"),
      state.protected[file],
      `Protected file changed: ${file}`,
    );
}

function checkRecordedVolume(state, previous, current, recordNew) {
  if (same(previous, current)) return false;
  // The pinned CLI replaces its disposable DB volume during db reset. Only
  // that journaled operation may refresh creation time; cleanup cannot adopt it.
  assert(
    recordNew &&
      state.lifecycle?.operation === "reset" &&
      current.name === `supabase_db_${state.project}`,
    "Recorded volume identity changed outside a journaled DB reset",
  );
  assert.deepEqual(
    { ...current, createdAt: previous.createdAt },
    previous,
    "Reset changed volume metadata beyond its creation time",
  );
  assert(
    Date.parse(current.createdAt) > Date.parse(previous.createdAt) &&
      Date.parse(current.createdAt) >=
        Date.parse(state.lifecycle.startedAt) - 5000,
    "Replacement DB volume predates the authorized reset",
  );
  return true;
}

function serviceBindings(state) {
  const bindings = {
    [`/supabase_db_${state.project}`]: { "5432/tcp": state.ports[2] },
    [`/supabase_kong_${state.project}`]: { "8000/tcp": state.ports[1] },
    [`/supabase_auth_${state.project}`]: {},
    [`/supabase_rest_${state.project}`]: {},
  };
  if (state.bookingStorage) bindings[`/supabase_storage_${state.project}`] = {};
  if (state.apiAcceptance)
    bindings[`/supabase_inbucket_${state.project}`] = {
      "8025/tcp": state.ports[4],
    };
  return bindings;
}

function assertServiceBindings(container, state) {
  const expected = serviceBindings(state)[container.name];
  assert(
    expected,
    "A service outside the authorized identity target was found",
  );
  for (const [internal, bindings] of Object.entries(container.ports || {}))
    for (const binding of bindings || []) {
      assert.equal(
        Number(binding.HostPort),
        expected[internal],
        "Unexpected configured service port",
      );
      assert(
        ["", "127.0.0.1"].includes(binding.HostIp),
        "Unexpected configured service interface",
      );
    }
  for (const [internal, bindings] of Object.entries(container.published || {}))
    for (const binding of bindings || []) {
      assert.equal(
        binding.HostIp,
        "127.0.0.1",
        "Unexpected published interface",
      );
      assert.equal(
        Number(binding.HostPort),
        expected[internal],
        "Unexpected published service port",
      );
    }
  if (container.state.status === "running")
    for (const [internal, port] of Object.entries(expected))
      assert.deepEqual(
        container.published?.[internal],
        [{ HostIp: "127.0.0.1", HostPort: String(port) }],
        "The running service must publish exactly its intended loopback port",
      );
}

async function owned(
  state,
  snapshot,
  { recordNew = false, persist = true } = {},
) {
  assert(
    !state.uncertainCompletion,
    "A CLI process timed out or was terminated; completion is unknown. Inspect the journal before any further lifecycle operation.",
  );
  await verifyEngine(state);
  snapshot ??= await inventory();
  await verifyWorkdir(state);
  const baseline = JSON.parse(
    await fs.readFile(
      path.join(directory(state.project), "before.json"),
      "utf8",
    ),
  );
  const found = {
    containers: snapshot.containers.filter(
      (c) => c.labels["com.supabase.cli.project"] === state.project,
    ),
    volumes: snapshot.volumes.filter(
      (v) => v.labels["com.supabase.cli.project"] === state.project,
    ),
    networks: snapshot.networks.filter((n) => n.name === state.network),
  };
  if (recordNew)
    assert(
      ["start", "reset"].includes(state.lifecycle?.operation),
      "New ownership can only be recorded after a journaled creation operation",
    );
  for (const c of found.containers) {
    assertServiceBindings(c, state);
    assert(c.name.endsWith(`_${state.project}`));
    assert(!baseline.containers.some((x) => x.id === c.id));
    const networks = Object.keys(c.networks);
    assert(
      (networks.length === 1 && networks[0] === state.network) ||
        (networks.length === 0 &&
          ["created", "exited"].includes(c.state.status) &&
          c.networkMode === state.network),
      "Unexpected disposable network attachment",
    );
    if (recordNew && !state.recordedContainers.includes(c.id))
      assert(
        Date.parse(c.createdAt) >= Date.parse(state.lifecycle.startedAt) - 5000,
        "Unrecorded container predates the creation operation",
      );
    if (!recordNew)
      assert(
        state.recordedContainers.includes(c.id),
        "Unrecorded disposable container",
      );
    for (const mount of c.mounts) {
      if (mount.Type === "volume") {
        assert(
          !baseline.volumes.some((v) => v.name === mount.Name),
          "Baseline volume mounted by disposable target",
        );
        assert(
          found.volumes.some((v) => v.name === mount.Name),
          "Mount is not owned by disposable project",
        );
      } else if (mount.Type === "bind") {
        const normalized = mount.Source.replaceAll("\\", "/").toLowerCase();
        const windows = state.workdir.replaceAll("\\", "/").toLowerCase();
        const desktop = `/run/desktop/mnt/host/${windows[0]}${windows.slice(2)}`;
        assert(
          normalized.startsWith(`${windows}/`) ||
            normalized.startsWith(`${desktop}/`),
          "Bind mount outside disposable workdir",
        );
      } else assert.fail("Unexpected mount type");
    }
    for (const bindings of Object.values(c.published || {}))
      for (const binding of bindings || []) {
        assert.equal(
          binding.HostIp,
          "127.0.0.1",
          "Unexpected published interface",
        );
        assert(
          state.ports.includes(Number(binding.HostPort)),
          "Unexpected disposable port",
        );
      }
  }
  for (const listener of snapshot.listeners.filter((l) =>
    state.ports.includes(l.LocalPort),
  )) {
    assert.equal(
      listener.LocalAddress,
      "127.0.0.1",
      "Disposable listener is not loopback-only",
    );
  }
  const volumeReplacements = [];
  for (const v of found.volumes) {
    assert(!baseline.volumes.some((x) => x.name === v.name));
    assert(v.name.endsWith(`_${state.project}`));
    if (!recordNew)
      assert(
        state.recordedVolumes.includes(v.name),
        "Unrecorded disposable volume",
      );
    const previous = state.volumeMetadata?.[v.name];
    if (previous && checkRecordedVolume(state, previous, v, recordNew))
      volumeReplacements.push({
        operation: state.lifecycle,
        before: previous,
        after: v,
      });
    if (recordNew && !state.recordedVolumes.includes(v.name))
      assert(
        Date.parse(v.createdAt) >= Date.parse(state.lifecycle.startedAt) - 5000,
        "Unrecorded volume predates the creation operation",
      );
  }
  for (const n of found.networks) {
    assert.equal(n.labels["com.maw3ady.identity-test"], state.project);
    assert.equal(n.id, state.networkId, "Recorded network identity changed");
    assert.equal(
      n.options["com.docker.network.bridge.host_binding_ipv4"],
      "127.0.0.1",
    );
    assert(!baseline.networks.some((x) => x.id === n.id));
    assert(
      Object.keys(n.containers || {}).every((id) =>
        found.containers.some((c) => c.id === id),
      ),
      "Foreign network attachment",
    );
  }
  if (recordNew) {
    state.volumeReplacementHistory = [
      ...(state.volumeReplacementHistory || []),
      ...volumeReplacements,
    ];
    state.recordedVolumes = [
      ...new Set([
        ...(state.recordedVolumes || []),
        ...found.volumes.map((v) => v.name),
      ]),
    ];
    state.recordedContainers = [
      ...new Set([
        ...(state.recordedContainers || []),
        ...found.containers.map((v) => v.id),
      ]),
    ];
    state.volumeMetadata = Object.fromEntries(
      found.volumes.map((v) => [v.name, v]),
    );
    if (persist) await saveState(state);
  }
  return found;
}

function assertQuiescentProcesses(records, ownPid) {
  assert(Array.isArray(records), "Process inspection did not return a list");
  assert(
    records.some((item) => item.pid === ownPid),
    "The recovery process is absent from its own inspection",
  );
  for (const item of records) {
    assert(
      Number.isInteger(item.pid) && typeof item.commandReadable === "boolean",
    );
    assert(item.commandReadable, "A relevant process command is unreadable");
    assert(
      item.pid === ownPid ||
        item.ancestor === true ||
        (!item.cli &&
          (!item.docker || item.dockerReadOnly === true) &&
          !item.harness &&
          !item.target),
      "Another CLI, Docker client or acceptance process is still active; abort reconciliation is blocked",
    );
  }
}

async function quiescentProcesses(state) {
  // Inspect command lines only in memory, emitting booleans rather than raw argv.
  assert(projectPattern.test(state.project));
  const workdir = state.workdir.replaceAll("'", "''");
  const script = `
    $all = @(Get-CimInstance Win32_Process -ErrorAction Stop)
    $ancestors = @()
    $cursor = ${process.pid}
    while ($cursor -gt 0 -and $ancestors -notcontains $cursor) {
      $ancestors += $cursor
      $entry = $all | Where-Object { $_.ProcessId -eq $cursor }
      if ($null -eq $entry) { throw 'Process ancestry could not be verified' }
      $cursor = [int]$entry.ParentProcessId
      if (-not ($all | Where-Object { $_.ProcessId -eq $cursor })) { break }
    }
    ConvertTo-Json -Compress -InputObject @($all | Where-Object {
      $_.ProcessId -ne $PID -and (
        $_.Name -in @('node.exe','supabase.exe','docker.exe') -or
        ($_.CommandLine -and ($_.CommandLine.Contains('${state.project}') -or $_.CommandLine.Contains('${workdir}')))
      )
    } | ForEach-Object { [pscustomobject]@{
      pid=[int]$_.ProcessId; parent=[int]$_.ParentProcessId; name=$_.Name; ancestor=($ancestors -contains $_.ProcessId)
      commandReadable=($null -ne $_.CommandLine)
      cli=($_.Name -eq 'supabase.exe'); docker=($_.Name -eq 'docker.exe')
      dockerReadOnly=($_.Name -eq 'docker.exe' -and $_.CommandLine -match '^\\s*(?:"[^"]*docker\\.exe"|[^\\s"]*docker\\.exe|docker)\\s+stats(?:\\s|$)')
      harness=($_.CommandLine -match 'test-identity-db\\.mjs|account-runtime-server\\.mjs')
      target=($_.CommandLine -and ($_.CommandLine.Contains('${state.project}') -or $_.CommandLine.Contains('${workdir}')))
    } })`;
  const result = await command(
    "powershell.exe",
    ["-NoProfile", "-Command", script],
    {
      suppressStdout: true,
      timeout: 15_000,
    },
  );
  const records = inspectionJson(result.stdout);
  try {
    assertQuiescentProcesses(records, process.pid);
  } catch (error) {
    await json(
      path.join(directory(state.project), "interrupted-process-blocked.json"),
      {
        at: new Date().toISOString(),
        ownPid: process.pid,
        records,
      },
    );
    throw error;
  }
  return {
    at: new Date().toISOString(),
    relevantProcesses: records.length,
    otherLifecycleProcesses: 0,
    records,
  };
}

function assertRetainedTargetMode(state, requestedMode) {
  assert(
    !state.aborted || ["cleanup", "compare"].includes(requestedMode),
    "Abandoned targets permit only cleanup or comparison; use a new target for acceptance",
  );
}

function assertAbandonableReset(state, timedOut) {
  assert(
    !state.appProcess && !state.applicationAttempt && !state.apiAttempt,
    "Only a pre-acceptance interruption may be reconciled",
  );
  assert(
    state.lifecycle?.operation === "reset",
    "An unfinished reset journal is required",
  );
  if (timedOut) {
    assert(
      [
        "admin-reset",
        "shop-review-reset",
        "owner-service-reset",
        "owner-hours-reset",
        "owner-staff-reset",
        "owner-staff-schedules-reset",
      ].includes(state.uncertainCompletion?.operation),
      "Timed-out abandonment requires a recorded reconstruction reset timeout",
    );
    assert(
      Date.parse(state.uncertainCompletion.at) >=
        Date.parse(state.lifecycle.startedAt),
      "Timeout must follow the recorded reset start",
    );
  } else
    assert(
      !state.uncertainCompletion,
      "Use explicit timed-out abandonment after process investigation",
    );
}

async function abortInterrupted(state, timedOut = false) {
  assert(
    process.platform === "win32",
    "Interrupted recovery is verified only on Windows",
  );
  assertAbandonableReset(state, timedOut);
  const hashes = await sourceHashes(state.application);
  const priorRunner = state.sourceHashes["scripts/test-identity-db.mjs"];
  assert(
    priorRunner === hashes["scripts/test-identity-db.mjs"] ||
      (priorRunner ===
        "f3008daf252f6ca1c131859993ca2036a7a922ef0c23d674d6ef2505316eb346" &&
        !timedOut) ||
      priorRunner ===
        "473a4bb5bf8c72e990dc17cbf88d86a3d252742da58cacc597d4caf74d2f67c0",
    "Runner is not the current or specifically reviewed interrupted version",
  );
  assert.deepEqual(
    { ...hashes, "scripts/test-identity-db.mjs": priorRunner },
    state.sourceHashes,
    "Acceptance inputs changed since the interrupted operation",
  );
  const probes = [await quiescentProcesses(state)];
  // Clear uncertainty only in an in-memory inspection copy after proving no
  // lifecycle process remains. The original journal is retained; the reset is
  // abandoned, never resumed or counted as successful acceptance.
  const inspectionState = structuredClone(state);
  if (timedOut) {
    const archive = path.join(
      directory(state.project),
      "timed-out-original-state.json",
    );
    const original = await fs.readFile(
      path.join(directory(state.project), "state.json"),
    );
    try {
      assert(
        (await fs.readFile(archive)).equals(original),
        "Existing timeout archive differs; do not overwrite it",
      );
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await fs.writeFile(archive, original, { flag: "wx" });
    }
    delete inspectionState.uncertainCompletion;
  }
  const first = await inventory();
  const firstOwned = await owned(structuredClone(inspectionState), first, {
    recordNew: true,
    persist: false,
  });
  await new Promise((resolve) => setTimeout(resolve, 2000));
  probes.push(await quiescentProcesses(state));
  const second = await inventory();
  const reconciled = structuredClone(inspectionState);
  const secondOwned = await owned(reconciled, second, {
    recordNew: true,
    persist: false,
  });
  await json(
    path.join(directory(state.project), "interrupted-resource-probes.json"),
    {
      firstAt: first.at,
      secondAt: second.at,
      first: firstOwned,
      second: secondOwned,
    },
  );
  assert(
    same(firstOwned, secondOwned),
    "Owned resources are still changing; reconciliation blocked",
  );
  const resetBefore = JSON.parse(
    await fs.readFile(
      path.join(directory(state.project), "reset-before.json"),
      "utf8",
    ),
  );
  assert.deepEqual(
    secondOwned.containers.map((c) => c.name).sort(),
    Object.keys(serviceBindings(state)).sort(),
  );
  assert.deepEqual(
    secondOwned.volumes.map((v) => v.name),
    [`supabase_db_${state.project}`],
  );
  assert.equal(secondOwned.networks.length, 1);
  for (const current of secondOwned.containers) {
    const previous = resetBefore.containers.find(
      (c) => c.name === current.name,
    );
    assert(
      previous && state.recordedContainers.includes(previous.id),
      "Reset predecessor is not journaled",
    );
    assert.equal(current.image, previous.image);
    assert.equal(current.imageId, previous.imageId);
    if (current.name === `/supabase_db_${state.project}`) {
      assert.notEqual(
        current.id,
        previous.id,
        "This recovery requires the journaled DB replacement",
      );
      assert(
        Date.parse(current.createdAt) >=
          Date.parse(state.lifecycle.startedAt) - 5000,
      );
    } else
      assert.equal(current.id, previous.id, "A non-DB service was replaced");
  }
  probes.push(await quiescentProcesses(state));
  await json(path.join(directory(state.project), "interrupted-abort.json"), {
    at: new Date().toISOString(),
    disposition: "ABORTED; acceptance not established",
    originalOperation: state.lifecycle,
    originalUncertainty: state.uncertainCompletion ?? null,
    originalSourceHashes: state.sourceHashes,
    recoverySourceHashes: hashes,
    processProbes: probes,
    ownedResources: secondOwned,
  });
  delete reconciled.lifecycle;
  reconciled.aborted = {
    at: new Date().toISOString(),
    reason:
      "Abandoned reset; process absence and stable owned resources verified",
  };
  await saveState(reconciled);
  await cleanup(reconciled);
  console.log(
    "Interrupted attempt abandoned and scoped cleanup verified; no acceptance result claimed.",
  );
}

async function supabase(state, args, name, { secretOutput = false } = {}) {
  await verifyEngine(state);
  await verifyWorkdir(state);
  let result;
  try {
    result = await command(
      cli,
      [...args, "--workdir", state.workdir, "--network-id", state.network],
      {
        cwd: state.workdir,
        suppressStdout: secretOutput,
        timeout: ["start", "db"].includes(args[0]) ? 600_000 : 120_000,
      },
    );
  } catch (error) {
    if (error.uncertainCompletion) {
      state.uncertainCompletion = {
        operation: name,
        at: new Date().toISOString(),
      };
      await saveState(state);
    }
    await fs.writeFile(
      path.join(directory(state.project), `${name}.failure.log`),
      `${sanitize(error.message)}\n`,
    );
    throw error;
  }
  // status JSON stays only in memory; start may also print credentials.
  await fs.writeFile(
    path.join(directory(state.project), `${name}.log`),
    sanitize(
      secretOutput ? result.stderr : `${result.stdout}\n${result.stderr}`,
    ),
  );
  return result.stdout;
}

async function creationOperation(state, operation, action) {
  const before = await inventory();
  await owned(state, before);
  await json(
    path.join(directory(state.project), `${operation}-before.json`),
    before,
  );
  state.lifecycle = { operation, startedAt: new Date().toISOString() };
  await saveState(state);
  let failure;
  try {
    await action();
  } catch (error) {
    failure = error;
  }
  if (state.uncertainCompletion) throw failure;
  try {
    const snapshot = await inventory();
    await json(
      path.join(directory(state.project), `${operation}-resources.json`),
      snapshot,
    );
    await owned(state, snapshot, { recordNew: true });
    delete state.lifecycle;
    await saveState(state);
  } catch (error) {
    if (failure)
      throw new Error(
        `${failure.message}\nOwnership capture also failed: ${error.message}`,
      );
    throw error;
  }
  if (failure) throw failure;
}

async function portsAvailable(ports, baseline) {
  const configured = baseline.containers.flatMap((c) =>
    Object.values(c.ports || {})
      .flat()
      .filter(Boolean)
      .map((b) => Number(b.HostPort)),
  );
  if (
    ports.some(
      (p) =>
        configured.includes(p) ||
        baseline.listeners.some((l) => l.LocalPort === p),
    )
  )
    return false;
  for (const port of ports) {
    const available = await new Promise((resolve) => {
      const server = net.createServer();
      server.once("error", () => resolve(false));
      server.listen({ port, host: "127.0.0.1", exclusive: true }, () =>
        server.close(() => resolve(true)),
      );
    });
    if (!available) return false;
  }
  return true;
}

async function toolchain() {
  assert.equal(process.platform, "win32");
  assert.equal(process.arch, "x64");
  assert.equal(
    process.version,
    "v20.20.2",
    "Select the validated Node version",
  );
  const npmCli = path.resolve(
    path.dirname(process.execPath),
    "..",
    "..",
    "npm",
    "bin",
    "npm-cli.js",
  );
  assert.equal(
    (await command(process.execPath, [npmCli, "--version"])).stdout.trim(),
    "10.9.2",
  );
  assert.equal((await command(cli, ["--version"])).stdout.trim(), "2.110.0");
}

async function prepare(
  application = false,
  preview = false,
  onboarding = false,
  admin = false,
  booking = false,
) {
  const hashes = await sourceHashes(application);
  assertCommittedIdentitySources(hashes);
  const engine = await engineIdentity();
  const project = `maw3ady-identity-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}-${randomBytes(3).toString("hex")}`;
  const runDir = directory(project);
  const workdir = path.join(runDir, "workdir");
  await fs.mkdir(runs, { recursive: true });
  await fs.mkdir(runDir);
  await fs.mkdir(path.join(workdir, "supabase"), { recursive: true });
  const baseline = await inventory();
  await json(path.join(runDir, "before.json"), baseline);
  let ports;
  for (let start = 55420; start <= 55580; start += 10) {
    const candidate = Array.from({ length: 10 }, (_, i) => start + i);
    if (await portsAvailable(candidate, baseline)) {
      ports = candidate;
      break;
    }
  }
  assert(ports, "No free disposable port block found");
  const protectedFiles = Object.fromEntries(
    await Promise.all(
      protectedPaths.map(async (f) => [
        f,
        await fs.readFile(path.join(root, f), "utf8"),
      ]),
    ),
  );
  const state = {
    project,
    repo: root,
    workdir,
    network: `${project}-loopback`,
    ports,
    protected: protectedFiles,
    recordedVolumes: [],
    recordedContainers: [],
    engine,
    sourceHashes: hashes,
    apiAcceptance: true,
    application,
    preview,
    onboarding,
    admin,
    booking,
    bookingStorage: booking,
    migrations: [identityMigration],
  };
  assert(
    !baseline.containers.some(
      (c) => c.labels["com.supabase.cli.project"] === project,
    ),
  );
  assert(
    !baseline.volumes.some(
      (v) => v.labels["com.supabase.cli.project"] === project,
    ),
  );
  assert(!baseline.networks.some((n) => n.name === state.network));
  let config = protectedFiles["supabase/config.toml"]
    .replaceAll("\r\n", "\n")
    .replace(
      'project_id = "maw3ady-local-65db96c"',
      `project_id = "${project}"`,
    );
  for (let i = 0; i < 10; i++)
    config = config.replaceAll(String(55320 + i), String(ports[i]));
  config = config.replace(
    "[studio]\nenabled = true",
    "[studio]\nenabled = false",
  );
  config = config.replace("[auth]\nenabled = false", "[auth]\nenabled = true");
  config = config.replace(
    "[local_smtp]\nenabled = false",
    "[local_smtp]\nenabled = true",
  );
  const callback = application
    ? `http://127.0.0.1:${ports[5]}`
    : `http://127.0.0.1:${ports[1]}/auth-test-callback`;
  const redirects = application
    ? [`${callback}/verify`, `${callback}/recover`]
    : [callback];
  config = config.replace(
    'site_url = "http://127.0.0.1:3000"',
    `site_url = "${callback}"\nadditional_redirect_urls = ${JSON.stringify(redirects)}\nenable_signup = true\nenable_anonymous_sign_ins = false\nminimum_password_length = 12${application ? `\njwt_expiry = ${preview ? 3600 : 120}\nenable_refresh_token_rotation = true\nrefresh_token_reuse_interval = 10` : ""}`,
  );
  // No custom SMTP, OAuth provider, hook or template is copied into this target.
  // The pinned CLI routes mail only to its own Mailpit container on port 1025;
  // omitting smtp_port/pop3_port leaves those transports unpublished.
  assert(!/\[(?:auth\.(?:external|hook)|remotes)(?:\.|\])/.test(config));
  assert(!/\[auth\.email/.test(config));
  config += `\n[auth.email]\nenable_signup = true\nenable_confirmations = true\ndouble_confirm_changes = true\nmax_frequency = "1s"\n\n[auth.email.smtp]\nenabled = false\n\n[auth.sms]\nenable_signup = false\n`;
  if (application) {
    config = config.replace(
      'max_frequency = "1s"',
      'max_frequency = "60s"\notp_length = 6\notp_expiry = 600',
    );
    // CLI 2.110.0's built-in Mailpit transport fixes the aggregate email
    // ceiling at 360000. Recipient frequency and application limits still
    // apply; do not claim email_sent below controls that built-in ceiling.
    config += `\n[auth.rate_limit]\nemail_sent = 30\nsign_in_sign_ups = 60\ntoken_verifications = 60\ntoken_refresh = 120\n\n[auth.email.template.confirmation]\nsubject = "Confirm your Maw3ady email"\ncontent_path = "./supabase/templates/confirmation.html"\n\n[auth.email.template.recovery]\nsubject = "Reset your Maw3ady password"\ncontent_path = "./supabase/templates/recovery.html"\n`;
    state.templates = {
      "confirmation.html": `<h1>Confirm your Maw3ady email</h1><p>Your confirmation code: <strong>{{ .Token }}</strong></p><p><a href="${callback}/verify">Enter your code</a></p>\n`,
      "recovery.html": `<h1>Reset your Maw3ady password</h1><p>Your recovery code: <strong>{{ .Token }}</strong></p><p><a href="${callback}/recover">Enter your code</a></p>\n`,
    };
    const templateDir = path.join(workdir, "supabase", "templates");
    await fs.mkdir(templateDir);
    for (const [name, content] of Object.entries(state.templates))
      await fs.writeFile(path.join(templateDir, name), content);
  }
  if (admin)
    config += `
[auth.mfa]
max_enrolled_factors = 5
[auth.mfa.totp]
enroll_enabled = true
verify_enabled = true
`;
  if (state.bookingStorage)
    config = config.replace(
      "[storage]\nenabled = false",
      "[storage]\nenabled = true\nfile_size_limit = '5MiB'\n\n[storage.image_transformation]\nenabled = false",
    );
  state.config = config;
  // Bootstrap platform-only first; migration inputs are copied only during verify.
  await fs.writeFile(
    path.join(workdir, "supabase", "config.toml"),
    config.replaceAll("\r\n", "\n"),
  );
  await saveState(state);
  await verifyEngine(state);
  await verifyWorkdir(state);
  try {
    state.networkId = (
      await docker(
        "network",
        "create",
        "--driver",
        "bridge",
        "--opt",
        "com.docker.network.bridge.host_binding_ipv4=127.0.0.1",
        "--label",
        `com.maw3ady.identity-test=${project}`,
        state.network,
      )
    ).trim();
    await saveState(state);
    console.log(
      `Disposable target: ${project}; API/DB/mail ports ${ports[1]}/${ports[2]}/${ports[4]}; baseline ${baseline.containers.length} containers`,
    );
    await creationOperation(state, "start", () =>
      supabase(state, ["start"], "platform-start", { secretOutput: true }),
    );
    const after = await inventory();
    await json(path.join(runDir, "platform-start.json"), after);
    await inspectAcceptanceServices(state, "platform-services");
    await inspectPlatform(state);
  } catch (error) {
    try {
      await cleanup(state);
    } catch (cleanupError) {
      throw new Error(
        `${error.message}\nScoped cleanup also failed: ${cleanupError.message}`,
      );
    }
    throw error;
  }
  return state;
}

async function inspectPlatform(state) {
  const client = await connect(state);
  try {
    const evidence = {};
    for (const [name, sql] of Object.entries({
      identity: "select current_user, current_database(), version()",
      roles:
        "select rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls from pg_roles order by rolname",
      defaults:
        "select pg_get_userbyid(d.defaclrole) as creator, n.nspname, d.defaclobjtype,d.defaclacl::text from pg_default_acl d left join pg_namespace n on n.oid=d.defaclnamespace order by 1,2,3",
      schemas:
        "select nspname,pg_get_userbyid(nspowner) as owner,nspacl::text from pg_namespace where nspname in ('public','auth','storage','supabase_migrations') order by 1",
      auth: "select to_regclass('auth.users')::text as users, to_regclass('auth.schema_migrations')::text as migrations, pg_get_functiondef('auth.uid()'::regprocedure) as uid",
    }))
      evidence[name] = (await client.query(sql)).rows;
    assert.equal(evidence.auth[0].users, "auth.users");
    assert.equal(evidence.auth[0].migrations, "auth.schema_migrations");
    evidence.authMigrationCount = (
      await client.query(
        "select count(*)::int as count from auth.schema_migrations",
      )
    ).rows[0].count;
    assert(
      evidence.authMigrationCount > 0,
      "Genuine Auth platform migrations required",
    );
    await json(
      path.join(directory(state.project), "platform-catalog.json"),
      evidence,
    );
    await json(
      path.join(directory(state.project), "platform-inspected.json"),
      await inventory(),
    );
    console.log(
      `Platform ready: ${evidence.authMigrationCount} Auth migrations; default privileges recorded.`,
    );
  } finally {
    await client.end();
  }
}

function localHttpOrigin(value, port) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Invalid disposable HTTP origin");
  }
  assert(
    url.protocol === "http:" &&
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      Number(url.port) === port &&
      url.pathname === "/" &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    "HTTP destination must be the exact disposable loopback origin",
  );
  return `http://127.0.0.1:${port}`;
}

function environmentValues(container) {
  return Object.fromEntries(
    (container.Config.Env || []).map((entry) => {
      const separator = entry.indexOf("=");
      return [entry.slice(0, separator), entry.slice(separator + 1)];
    }),
  );
}

async function inspectAcceptanceServices(state, evidenceName) {
  assert(
    state.apiAcceptance,
    "Auth acceptance needs a fresh current-harness target",
  );
  const found = await owned(state);
  assert.deepEqual(
    found.containers.map((c) => c.name).sort(),
    Object.keys(serviceBindings(state)).sort(),
    "Only DB, Auth, API gateway, PostgREST and local mail capture may run",
  );
  for (const c of found.containers) {
    assert(
      c.state.status === "running" && !c.state.restarting,
      "An acceptance service is not running",
    );
    if (c.state.health) assert.equal(c.state.health, "healthy");
  }
  // Inspect environments only in memory. Never serialize container credentials,
  // signing keys, passwords or raw inspect output, including command failures.
  const inspected = await dockerInspection(
    "inspect",
    ...found.containers.map((c) => c.id),
  );
  const auth = inspected.find(
    (c) => c.Name === `/supabase_auth_${state.project}`,
  );
  const mail = inspected.find(
    (c) => c.Name === `/supabase_inbucket_${state.project}`,
  );
  const rest = inspected.find(
    (c) => c.Name === `/supabase_rest_${state.project}`,
  );
  assert(auth && mail && rest, "Required acceptance services missing");
  const authEnv = environmentValues(auth);
  const mailEnv = environmentValues(mail);
  const restEnv = environmentValues(rest);
  const callback = state.application
    ? `http://127.0.0.1:${state.ports[5]}`
    : `http://127.0.0.1:${state.ports[1]}/auth-test-callback`;
  const expectedAuth = {
    GOTRUE_SMTP_HOST: `supabase_inbucket_${state.project}`,
    GOTRUE_SMTP_PORT: "1025",
    GOTRUE_SITE_URL: callback,
    GOTRUE_URI_ALLOW_LIST: state.application
      ? `${callback}/verify,${callback}/recover`
      : callback,
    GOTRUE_DISABLE_SIGNUP: "false",
    GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
    GOTRUE_MAILER_AUTOCONFIRM: "false",
    GOTRUE_EXTERNAL_PHONE_ENABLED: "false",
    GOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED: "false",
  };
  if (state.application)
    Object.assign(expectedAuth, {
      GOTRUE_JWT_EXP: state.preview ? "3600" : "120",
      GOTRUE_RATE_LIMIT_EMAIL_SENT: "360000",
      GOTRUE_RATE_LIMIT_OTP: "60",
      GOTRUE_RATE_LIMIT_VERIFY: "60",
      GOTRUE_RATE_LIMIT_TOKEN_REFRESH: "120",
      GOTRUE_SMTP_MAX_FREQUENCY: "1m0s",
      GOTRUE_MAILER_OTP_LENGTH: "6",
      GOTRUE_MAILER_OTP_EXP: "600",
      GOTRUE_SECURITY_REFRESH_TOKEN_ROTATION_ENABLED: "true",
      GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL: "10",
      GOTRUE_MAILER_TEMPLATES_CONFIRMATION: `http://supabase_kong_${state.project}:8088/email/confirmation.html`,
      GOTRUE_MAILER_TEMPLATES_RECOVERY: `http://supabase_kong_${state.project}:8088/email/recovery.html`,
    });
  for (const [key, expected] of Object.entries(expectedAuth))
    assert(authEnv[key] === expected, `Unexpected local Auth setting: ${key}`);
  assert(
    !authEnv.GOTRUE_SMTP_USER && !authEnv.GOTRUE_SMTP_PASS,
    "External SMTP credentials are forbidden",
  );
  assert(
    Number(authEnv.GOTRUE_RATE_LIMIT_EMAIL_SENT) >= 3,
    "Local confirmation capacity is insufficient",
  );
  assert(
    !Object.entries(authEnv).some(
      ([key, value]) =>
        /^GOTRUE_EXTERNAL_(?!EMAIL_|PHONE_|ANONYMOUS_USERS_).*_ENABLED$/.test(
          key,
        ) && value === "true",
    ),
    "External authentication provider enabled",
  );
  assert(
    !Object.keys(mailEnv).some((key) =>
      /^(?:MP_)?(?:SMTP_)?(?:RELAY|FORWARD|WEBHOOK)/i.test(key),
    ),
    "Mail forwarding or relay configuration is forbidden",
  );
  assert(
    !(mail.Config.Cmd || [])
      .concat(mail.Config.Entrypoint || [])
      .some((arg) => /relay|forward|webhook/i.test(arg)),
    "Mail forwarding command arguments are forbidden",
  );
  assert(
    restEnv.PGRST_DB_ANON_ROLE === "anon" &&
      restEnv.PGRST_DB_SCHEMAS === "public",
    "Unexpected PostgREST role or schema scope",
  );
  const evidence = {
    at: new Date().toISOString(),
    services: found.containers.map((c) => ({
      name: c.name,
      id: c.id,
      image: c.image,
      imageId: c.imageId,
      state: c.state,
      restartCount: c.restartCount,
      published: c.published,
    })),
    auth: {
      ...expectedAuth,
      localEmailRateLimit: Number(authEnv.GOTRUE_RATE_LIMIT_EMAIL_SENT),
    },
    mail: {
      smtpPort: 1025,
      smtpPublished: false,
      pop3Published: false,
      relayConfigured: false,
    },
    postgrest: { anonymousRole: "anon", schemas: ["public"] },
  };
  await json(
    path.join(directory(state.project), `${evidenceName}.json`),
    evidence,
  );
  return evidence;
}

async function apiAssertions(state) {
  assert(
    !state.apiAttempt,
    "Auth acceptance already started on this target; clean it up and use a new disposable project",
  );
  state.apiAttempt = {
    at: new Date().toISOString(),
    sourceHashes: state.sourceHashes,
  };
  await saveState(state);
  const before = await inspectAcceptanceServices(state, "api-services-before");
  const status = JSON.parse(
    await supabase(state, ["status", "--output", "json"], "api-status", {
      secretOutput: true,
    }),
  );
  const apiUrl = localHttpOrigin(status.API_URL, state.ports[1]);
  const mailUrl = localHttpOrigin(
    `http://127.0.0.1:${state.ports[4]}`,
    state.ports[4],
  );
  const anonKey = status.ANON_KEY;
  // The trusted CLI supplies this development application key. Decoding its role
  // is an additional fail-closed check, not JWT authentication or token creation.
  let keyRole;
  try {
    keyRole = JSON.parse(
      Buffer.from(anonKey.split(".")[1], "base64url").toString("utf8"),
    ).role;
  } catch {
    throw new Error("The local application key is unavailable or malformed");
  }
  assert(
    keyRole === "anon",
    "Only the low-privilege application key is accepted",
  );
  const { runIdentityApiTests } =
    await import("../tests/api/identity-auth.mjs");
  let results;
  try {
    results = await runIdentityApiTests({
      apiUrl,
      mailUrl,
      anonKey,
      connect: async () => {
        const client = await connect(state);
        try {
          // API fixtures are created only through public Auth. This separate
          // privileged connection can inspect state but cannot create accounts.
          await client.query("set default_transaction_read_only = on");
          return client;
        } catch (error) {
          await client.end();
          throw error;
        }
      },
    });
  } catch (error) {
    await json(path.join(directory(state.project), "api-failure.json"), {
      at: new Date().toISOString(),
      message: sanitize(error.message),
    });
    throw error;
  }
  assertNoDatabaseErrors();
  const after = await inspectAcceptanceServices(state, "api-services-after");
  assert.deepEqual(
    after.services,
    before.services,
    "An acceptance service restarted or changed during API assertions",
  );
  await json(path.join(directory(state.project), "api-results.json"), results);
  return results;
}

function databaseConfiguration(value, state) {
  const url = new URL(value);
  assert(["postgres:", "postgresql:"].includes(url.protocol));
  assert(["127.0.0.1", "localhost"].includes(url.hostname));
  assert.equal(Number(url.port), state.ports[2]);
  assert.equal(url.pathname, "/postgres");
  assert.equal(url.username, "postgres");
  assert(
    url.password,
    "The CLI must supply an explicit local database password",
  );
  assert.equal(url.search, "", "Database URL query overrides are forbidden");
  assert.equal(url.hash, "");
  return {
    host: "127.0.0.1",
    port: state.ports[2],
    database: "postgres",
    user: "postgres",
    password: decodeURIComponent(url.password),
    ssl: false,
    options: "",
    sslnegotiation: "postgres",
    application_name: state.project,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 45_000,
    lock_timeout: 5_000,
    query_timeout: 60_000,
    idle_in_transaction_session_timeout: 60_000,
  };
}

function assertNoDatabaseErrors() {
  assert.equal(
    databaseErrors.length,
    0,
    `Unexpected database connection failure: ${databaseErrors.map((e) => sanitize(e.message)).join("; ")}`,
  );
}

async function connect(state) {
  const found = await owned(state);
  const databases = found.containers.filter(
    (c) => c.name === `/supabase_db_${state.project}`,
  );
  assert.equal(
    databases.length,
    1,
    "Exactly one recorded database container is required",
  );
  assert.equal(databases[0].state.status, "running");
  assert(
    databases[0].published?.["5432/tcp"]?.some(
      (b) => b.HostIp === "127.0.0.1" && Number(b.HostPort) === state.ports[2],
    ),
    "Recorded database must publish the exact disposable loopback port",
  );
  const status = JSON.parse(
    await supabase(state, ["status", "--output", "json"], "status", {
      secretOutput: true,
    }),
  );
  const client = new pg.Client(databaseConfiguration(status.DB_URL, state));
  let fatal;
  client.on("error", (error) => {
    fatal ??= error;
    databaseErrors.push(error);
  });
  const query = client.query.bind(client);
  client.query = async (...args) => {
    if (fatal) throw fatal;
    const result = await query(...args);
    if (fatal) throw fatal;
    return result;
  };
  const end = client.end.bind(client);
  client.end = async () => {
    await end();
    if (fatal) throw fatal;
  };
  await client.connect();
  return client;
}

async function verify(state) {
  assert.deepEqual(
    await sourceHashes(state.application),
    state.sourceHashes,
    "Source files changed since preparation; use a new disposable target",
  );
  await owned(state);
  const source = path.join(root, "supabase", "migrations");
  const available = (await fs.readdir(source))
    .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
    .sort();
  assert.deepEqual(
    available,
    bookingMigrations,
    "Review the harness scope before adding other migrations",
  );
  const files = [identityMigration];
  const atomicityFile = path.join(
    directory(state.project),
    "migration-atomicity.json",
  );
  const migration = await fs.readFile(path.join(source, files[0]), "utf8");
  const migrationHash = createHash("sha256").update(migration).digest("hex");
  let previousAtomicity;
  try {
    previousAtomicity = JSON.parse(await fs.readFile(atomicityFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (previousAtomicity) {
    assert.equal(
      previousAtomicity.migrationHash,
      migrationHash,
      "Atomicity evidence does not cover this migration; use a new disposable target",
    );
  } else {
    const atomicClient = await connect(state);
    try {
      const before = (
        await atomicClient.query(
          "select to_regclass('public.user_profiles')::text as profiles, to_regnamespace('maw3ady_private')::text as helpers, exists(select 1 from pg_roles where rolname='maw3ady_profile_initializer') as owner",
        )
      ).rows[0];
      assert.deepEqual(
        before,
        { profiles: null, helpers: null, owner: false },
        "Atomicity probe requires the empty disposable application catalog",
      );
      assert.match(migration, /commit;\s*$/i);
      let failure;
      try {
        await atomicClient.query(
          migration.replace(/commit;\s*$/i, "select 1 / 0;\ncommit;"),
        );
      } catch (error) {
        failure = error;
      } finally {
        await atomicClient.query("rollback");
      }
      assert.equal(
        failure?.code,
        "22012",
        `Unexpected migration error: ${failure?.message}`,
      );
      const after = (
        await atomicClient.query(
          "select to_regclass('public.user_profiles')::text as profiles, to_regnamespace('maw3ady_private')::text as helpers, exists(select 1 from pg_roles where rolname='maw3ady_profile_initializer') as owner",
        )
      ).rows[0];
      assert.deepEqual(after, before);
      await json(atomicityFile, {
        at: new Date().toISOString(),
        sourceHashes: state.sourceHashes,
        migrationHash,
        injectedSqlstate: failure.code,
        catalogAfterRollback: after,
        passed: true,
      });
      console.log(
        "Migration failure rollback proved before fresh CLI reconstruction.",
      );
    } finally {
      await atomicClient.end();
    }
  }
  const destination = path.join(state.workdir, "supabase", "migrations");
  await fs.mkdir(destination, { recursive: true });
  const existing = await fs.readdir(destination);
  assert(
    existing.every((f) => files.includes(f)),
    "Unexpected prior migration input",
  );
  for (const file of files)
    await fs.copyFile(path.join(source, file), path.join(destination, file));
  const configFile = path.join(state.workdir, "supabase", "config.toml");
  const config = await fs.readFile(configFile, "utf8");
  assert(config.includes("[db.seed]\nenabled = false\nsql_paths = []"));
  state.migrationInputsReady = true;
  await saveState(state);
  await fs.writeFile(
    configFile,
    config.replace(
      "[db.migrations]\nenabled = false",
      "[db.migrations]\nenabled = true",
    ),
  );
  console.log(
    "Reconstructing only the recorded disposable project (seeds disabled)...",
  );
  await creationOperation(state, "reset", () =>
    supabase(state, ["db", "reset", "--local", "--no-seed", "--yes"], "reset"),
  );
  await supabase(state, ["migration", "up", "--local"], "apply-again");
  const client = await connect(state);
  try {
    const history = (
      await client.query(
        "select version,name from supabase_migrations.schema_migrations order by version",
      )
    ).rows;
    assert.deepEqual(
      history.map((r) => r.version),
      files.map((f) => f.slice(0, 14)),
    );
    await json(
      path.join(directory(state.project), "migration-history.json"),
      history,
    );
  } finally {
    await client.end();
  }
  await assertions(state);
}

async function assertions(state) {
  const hashes = await sourceHashes(state.application);
  assert.deepEqual(
    hashes,
    state.sourceHashes,
    "Source files changed since preparation; use a new disposable target",
  );
  await owned(state);
  const migrationName = "20261009000001_identity_foundation.sql";
  assert.equal(
    await fs.readFile(
      path.join(root, "supabase", "migrations", migrationName),
      "utf8",
    ),
    await fs.readFile(
      path.join(state.workdir, "supabase", "migrations", migrationName),
      "utf8",
    ),
    "Migration changed since disposable application; run verify instead",
  );
  const history = JSON.parse(
    await fs.readFile(
      path.join(directory(state.project), "migration-history.json"),
      "utf8",
    ),
  );
  assert.deepEqual(
    history.map((r) => r.version),
    ["20261009000001"],
  );
  const historyClient = await connect(state);
  try {
    const live = (
      await historyClient.query(
        "select version,name from supabase_migrations.schema_migrations order by version",
      )
    ).rows;
    assert.deepEqual(
      live,
      history,
      "Live migration tracking changed since reconstruction",
    );
    assert.deepEqual(live, [
      { version: "20261009000001", name: "identity_foundation" },
    ]);
  } finally {
    await historyClient.end();
  }
  // Unchanged broad identity fixtures remain historical evidence. Hours uses
  // genuine provider sessions and narrowly scoped authorized disposable setup.
  const results = state.ownerHours
    ? {
        passed: 0,
        reused:
          "Unchanged identity migration/type shapes; broad historical identity fixture suite not rerun. Focused hours role, provider and authorized fixture checks run separately.",
      }
    : await (
        await import("../tests/database/identity-permissions.mjs")
      ).runIdentityAssertions(() => connect(state));
  await json(
    path.join(directory(state.project), "permission-results.json"),
    results,
  );
  const apiResults = state.application ? null : await apiAssertions(state);
  // This acceptance task permits only the five recorded services. The CLI's
  // type generator starts an extra pg-meta helper, so do not invoke it here.
  // The committed generated types remain covered by the immutable migration
  // and the permission suite's exact live catalog/column/enum assertions.
  assertCommittedIdentitySources(hashes);
  assert.deepEqual(
    await sourceHashes(state.application),
    hashes,
    "Source files changed during acceptance",
  );
  assertNoDatabaseErrors();
  await json(path.join(directory(state.project), "verified.json"), {
    at: new Date().toISOString(),
    migrations: [migrationName],
    sourceHashes: hashes,
    generatedTypes: {
      regenerated: false,
      applicability: state.ownerHours
        ? "Immutable identity migration/type shapes checked; unchanged broad identity fixture assertions not rerun"
        : "Immutable committed migration and types; exact live catalog assertions passed",
      formattedHash: hashes["types/database.types.ts"],
      file: "types/database.types.ts",
    },
    results,
    apiResults,
  });
  console.log(
    state.ownerHours
      ? "Identity migration/type shape guards passed; unchanged broad identity suite not rerun (zero fresh identity fixture groups)."
      : `Identity assertions passed; committed types remain applicable (${results.passed} database groups${apiResults ? `, ${apiResults.passed} Auth/PostgREST groups` : "; browser acceptance follows"}).`,
  );
}

async function cleanup(state) {
  assert(
    !state.appProcess || state.appProcess.status === "stopped",
    "Stop the recorded application process before disposable resources; uncertain processes require inspection",
  );
  const found = await owned(state);
  await json(
    path.join(directory(state.project), "before-cleanup.json"),
    await inventory(),
  );
  if (found.containers.length)
    await supabase(state, ["stop", "--project-id", state.project], "stop", {
      secretOutput: true,
    });
  const afterStop = await owned(state);
  assert.equal(afterStop.containers.length, 0);
  for (const volume of afterStop.volumes) {
    assert(state.recordedVolumes.includes(volume.name));
    await docker("volume", "rm", volume.name);
  }
  for (const network of afterStop.networks)
    await docker("network", "rm", network.id);
  const after = await inventory();
  await json(path.join(directory(state.project), "after.json"), after);
  await compareSaved(state);
}

async function applicationAcceptance(state) {
  assert(
    state.application && !state.applicationAttempt,
    "Application acceptance requires a fresh disposable target",
  );
  state.applicationAttempt = { at: new Date().toISOString() };
  await saveState(state);
  const before = await inspectAcceptanceServices(
    state,
    "application-services-before",
  );
  const status = JSON.parse(
    await supabase(
      state,
      ["status", "--output", "json"],
      "application-status",
      { secretOutput: true },
    ),
  );
  const apiUrl = localHttpOrigin(status.API_URL, state.ports[1]);
  const mailUrl = localHttpOrigin(
    `http://127.0.0.1:${state.ports[4]}`,
    state.ports[4],
  );
  const anonKey = status.ANON_KEY;
  let keyRole;
  try {
    keyRole = JSON.parse(
      Buffer.from(anonKey.split(".")[1], "base64url").toString(),
    ).role;
  } catch {
    throw new Error(
      "Local application key unavailable (credentials suppressed)",
    );
  }
  assert.equal(
    keyRole,
    "anon",
    "Application assertions require only the low-privilege key",
  );
  assert(
    await portsAvailable([state.ports[5]], await inventory()),
    "Application port is no longer free",
  );
  const runtime = await startAccountRuntime({
    state,
    apiUrl,
    anonKey,
    serviceRoleKey: state.booking ? status.SERVICE_ROLE_KEY : undefined,
    sourceHashes: state.sourceHashes,
    record: async (processState) => {
      state.appProcess = processState;
      await saveState(state);
      await json(
        path.join(directory(state.project), "application-process.json"),
        processState,
      );
    },
  });
  let failure;
  let results;
  let diagnostics;
  try {
    await owned(state);
    const listeners = (await inventory()).listeners.filter(
      (listener) => listener.LocalPort === state.ports[5],
    );
    assert.deepEqual(
      listeners,
      [
        {
          LocalAddress: "127.0.0.1",
          LocalPort: state.ports[5],
          OwningProcess: state.appProcess.pid,
        },
      ],
      "Application must publish only the owned loopback listener",
    );
    await json(
      path.join(directory(state.project), "application-listeners.json"),
      listeners,
    );
    if (state.preview) {
      console.log(
        `Local preview: ${runtime.appUrl}; local mailbox: ${mailUrl}. Press Ctrl+C once to stop the owned application and dispose this test project.`,
      );
      await new Promise((resolve, reject) => {
        const stop = () => {
          clearInterval(poll);
          process.removeListener("SIGTERM", stop);
          process.removeListener("SIGINT", stop);
          resolve();
        };
        const poll = setInterval(() => {
          void fs
            .readFile(
              path.join(directory(state.project), "preview-stop.json"),
              "utf8",
            )
            .then((value) => {
              if (JSON.parse(value).nonce !== state.appProcess.nonce)
                throw new Error("Preview stop ownership mismatch");
              stop();
            })
            .catch((error) => {
              if (error.code !== "ENOENT") {
                clearInterval(poll);
                reject(
                  new Error(
                    "Preview stop request invalid (diagnostics suppressed)",
                  ),
                );
              }
            });
        }, 500);
        process.once("SIGINT", stop);
        process.once("SIGTERM", stop);
        void runtime.wait().then(() => {
          clearInterval(poll);
          process.removeListener("SIGTERM", stop);
          process.removeListener("SIGINT", stop);
          reject(new Error("Preview application exited unexpectedly"));
        });
      });
    } else {
      if (state.serviceFocused && !state.booking) {
        const { installFictionalCatalog } =
          await import("../tests/onboarding/acceptance.mjs");
        await owned(state);
        await installFictionalCatalog(() => connect(state));
      }
      if (state.onboarding && !state.serviceFocused && !state.ownerHours) {
        const { runOnboardingApiTests } =
          await import("../tests/onboarding/acceptance.mjs");
        const apiAcceptance = await runOnboardingApiTests({
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          connect: () => connect(state),
        });
        runtime.assertCleanDiagnostics(apiAcceptance.secrets);
        await json(
          path.join(directory(state.project), "onboarding-api-results.json"),
          {
            checks: apiAcceptance.checks,
            fixtures: apiAcceptance.fixtures,
            sourceHashes: state.sourceHashes,
          },
        );
        if (state.shopReview) {
          const { runShopReviewApiTests } =
            await import("../tests/shop-review/acceptance.mjs");
          const { runShopReviewBrowserTests } =
            await import("../tests/shop-review/browser.mjs");
          const options = {
            ownerServices: state.ownerServices,
            appUrl: runtime.appUrl,
            apiUrl,
            mailUrl,
            anonKey,
            connect: () => connect(state),
            assertCleanDiagnostics: (values) =>
              runtime.assertCleanDiagnostics(values),
          };
          const api = await runShopReviewApiTests(options);
          await json(
            path.join(directory(state.project), "shop-review-api-results.json"),
            { ...api, sourceHashes: state.sourceHashes },
          );
          const browser = await runShopReviewBrowserTests(options);
          await json(
            path.join(
              directory(state.project),
              "shop-review-browser-results.json",
            ),
            { ...browser, sourceHashes: state.sourceHashes },
          );
        }
        const { runOnboardingBrowserTests } =
          await import("../tests/e2e/onboarding.mjs");
        const browserAcceptance = await runOnboardingBrowserTests({
          artifactDir: directory(state.project),
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          connect: () => connect(state),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics(values),
        });
        await json(
          path.join(
            directory(state.project),
            "onboarding-browser-results.json",
          ),
          { ...browserAcceptance, sourceHashes: state.sourceHashes },
        );
      }
      if (state.ownerServices && !state.ownerHours) {
        const options = {
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          connect: () => connect(state),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics(values),
        };
        const { runOwnerServiceApiTests } =
          await import("../tests/services/api.mjs");
        const api = state.serviceBrowserOnly
          ? null
          : await runOwnerServiceApiTests(options);
        if (api)
          await json(
            path.join(
              directory(state.project),
              "owner-service-api-results.json",
            ),
            { ...api, sourceHashes: state.sourceHashes },
          );
        const { runOwnerServiceBrowserTests } =
          await import("../tests/services/browser.mjs");
        const browser = await runOwnerServiceBrowserTests(options);
        await json(
          path.join(
            directory(state.project),
            "owner-service-browser-results.json",
          ),
          { ...browser, sourceHashes: state.sourceHashes },
        );
        results = {
          checks: [...(api?.checks ?? []), ...browser.checks],
          reusedServiceApi: state.serviceBrowserOnly
            ? "See exact successful API source hashes in OWNER_SERVICES.md; only the browser harness changed."
            : null,
          unaffectedAccountAndMfa:
            "Reused only with the separate input-hash comparison in OWNER_SERVICES.md; new service session behavior tested above.",
        };
      }
      if (state.ownerHours) {
        // The key remains server-side/in memory only. Booking injects it into
        // its isolated server for validated private receipts, never the browser.
        // Ordinary assertions still use provider-issued user sessions.
        const providerKey = status.SERVICE_ROLE_KEY;
        assert.equal(
          JSON.parse(Buffer.from(providerKey.split(".")[1], "base64url")).role,
          "service_role",
        );
        // A timing fixture can finish guarded infrastructure/connection setup
        // before it holds a five-second application lock. The provider request
        // still verifies the exact fictional actor on that bound connection.
        const prepareProviderUser = async (actor, operation) => {
          const actorId = actor.id,
            actorEmail = actor.email;
          assert(/^[a-f0-9-]{36}$/.test(actorId));
          assert(/@example\.test$/.test(actorEmail));
          assert(["ban", "unban", "soft_delete"].includes(operation));
          const db = await connect(state);
          let closed = false,
            used = false;
          const close = async () => {
            if (!closed) {
              closed = true;
              await db.end();
            }
          };
          return {
            close,
            apply: async () => {
              assert(
                !closed && !used,
                "Prepared provider fixture is single-use",
              );
              used = true;
              const rows = (
                await db.query("select email from auth.users where id=$1", [
                  actorId,
                ])
              ).rows;
              assert.equal(rows.length, 1);
              assert.equal(rows[0].email, actorEmail);
              const response = await fetch(
                `${apiUrl}/auth/v1/admin/users/${actorId}`,
                {
                  method: operation === "soft_delete" ? "DELETE" : "PUT",
                  headers: {
                    apikey: providerKey,
                    Authorization: `Bearer ${providerKey}`,
                    "Content-Type": "application/json",
                  },
                  body: JSON.stringify(
                    operation === "soft_delete"
                      ? { should_soft_delete: true }
                      : { ban_duration: operation === "ban" ? "24h" : "none" },
                  ),
                  signal: AbortSignal.timeout(10000),
                  redirect: "error",
                },
              );
              assert.equal(
                response.status,
                200,
                "Owned provider fixture operation failed (body suppressed)",
              );
            },
          };
        };
        const options = {
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          artifactDir: directory(state.project),
          connect: () => connect(state),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics([providerKey, ...(values ?? [])]),
          prepareProviderUser,
          providerUser: async (actor, operation) => {
            const prepared = await prepareProviderUser(actor, operation);
            try {
              await prepared.apply();
            } finally {
              await prepared.close();
            }
          },
        };
        if (state.booking) {
          const evidence = [];
          const bookingOptions = { ...options, serviceRoleKey: providerKey };
          await withPausedBookingJobs(
            () => connect(state),
            async () => {
              const prerequisite = await (
                await import("../tests/booking/prerequisite-regressions.mjs")
              ).run(options);
              await json(
                path.join(
                  directory(state.project),
                  "booking-prerequisite-regressions-results.json",
                ),
                { ...prerequisite, sourceHashes: state.sourceHashes },
              );
              evidence.push({
                name: "prerequisite-regressions",
                result: prerequisite,
              });
              for (const part of [
                "auth-cases",
                "api",
                "action-forwarding",
                "browser",
                "receipts",
              ]) {
                console.log(`Booking application acceptance: ${part}`);
                const result = await (
                  await import(`../tests/booking/${part}.mjs`)
                ).run(bookingOptions);
                await json(
                  path.join(
                    directory(state.project),
                    `booking-${part}-results.json`,
                  ),
                  { ...result, sourceHashes: state.sourceHashes },
                );
                evidence.push({ name: part, result });
              }
              for (const [name, run] of [
                [
                  "calendar",
                  (
                    await import("../tests/calendar-host-timezone/acceptance.mjs")
                  ).run,
                ],
                [
                  "preview",
                  (await import("../tests/availability/api.mjs")).run,
                ],
                [
                  "preview-browser",
                  (await import("../tests/availability/browser.mjs")).run,
                ],
                [
                  "regressions",
                  (await import("../tests/availability/regressions.mjs")).run,
                ],
                [
                  "services-browser",
                  (await import("../tests/services/browser.mjs"))
                    .runOwnerServiceBrowserTests,
                ],
                [
                  "staff-browser",
                  (await import("../tests/owner-staff/browser.mjs"))
                    .runOwnerStaffBrowserTests,
                ],
                [
                  "hours-browser",
                  (await import("../tests/owner-hours/browser.mjs"))
                    .runOwnerHoursBrowserTests,
                ],
                [
                  "staff-schedules-browser",
                  (await import("../tests/owner-staff-schedules/browser.mjs"))
                    .run,
                ],
                [
                  "admin-api",
                  (await import("../tests/admin/acceptance.mjs"))
                    .runAdminApiTests,
                ],
                [
                  "admin-browser",
                  (await import("../tests/admin/browser.mjs"))
                    .runAdminBrowserTests,
                ],
              ]) {
                console.log(`Booking affected regression: ${name}`);
                const result = await run(options);
                await json(
                  path.join(
                    directory(state.project),
                    `booking-${name}-results.json`,
                  ),
                  { ...result, sourceHashes: state.sourceHashes },
                );
                evidence.push({ name, result });
              }
            },
            (value) =>
              json(
                path.join(
                  directory(state.project),
                  "booking-application-cron.json",
                ),
                value,
              ),
          );
          const scheduler = await (
            await import("../tests/booking/scheduler.mjs")
          ).run(bookingOptions);
          await json(
            path.join(
              directory(state.project),
              "booking-scheduler-results.json",
            ),
            { ...scheduler, sourceHashes: state.sourceHashes },
          );
          evidence.push({ name: "scheduler", result: scheduler });
          results = {
            checks: evidence.flatMap((item) => item.result.checks),
            evidence,
            scope:
              "Integrated local booking and explicitly executed affected regressions",
          };
        } else if (state.calendarHostReview) {
          const evidence = [];
          for (const [name, run] of [
            [
              "calendar",
              (await import("../tests/calendar-host-timezone/acceptance.mjs"))
                .run,
            ],
            [
              "hours-api",
              (await import("../tests/owner-hours/api.mjs"))
                .runOwnerHoursApiTests,
            ],
            [
              "staff-schedules-api",
              (await import("../tests/owner-staff-schedules/api.mjs")).run,
            ],
            [
              "hours-browser",
              (await import("../tests/owner-hours/browser.mjs"))
                .runOwnerHoursBrowserTests,
            ],
            [
              "staff-schedules-browser",
              (await import("../tests/owner-staff-schedules/browser.mjs")).run,
            ],
          ]) {
            const result = await run(options);
            await json(
              path.join(
                directory(state.project),
                `calendar-host-${name}-results.json`,
              ),
              { ...result, sourceHashes: state.sourceHashes },
            );
            evidence.push({ name, result });
          }
          results = {
            checks: evidence.flatMap((e) => e.result.checks),
            scope:
              "Focused shared concrete-calendar correction and affected hours/staff-schedule regressions",
            evidence,
          };
        } else if (state.ownerAvailability) {
          const groups = [];
          const completionParts = [
            "supplemental",
            "browser",
            "transport-live",
            "regressions",
          ];
          const parts = state.availabilityRegressionCompletion
            ? ["regressions"]
            : state.availabilityBrowserCompletion
              ? completionParts
              : state.availabilityCompletion
                ? ["boundaries", ...completionParts]
                : ["api", "boundaries", ...completionParts];
          for (const part of parts) {
            const result = await (
              await import(`../tests/availability/${part}.mjs`)
            ).run(
              part === "regressions" && state.availabilityRegressionCompletion
                ? { ...options, remainingAvailabilityRegressions: true }
                : options,
            );
            await json(
              path.join(
                directory(state.project),
                `availability-${part}-results.json`,
              ),
              { ...result, sourceHashes: state.sourceHashes },
            );
            groups.push(...result.checks);
          }
          results = {
            checks: groups,
            scope:
              "Approved private schedule-fit preview; fresh explicitly executed groups only",
          };
        } else if (state.ownerStaffSchedules) {
          const groups = [];
          for (const [part, enabled] of [
            ["api", !state.staffSchedulesBrowserOnly],
            [
              "boundaries",
              !state.staffSchedulesBrowserOnly && !state.staffSchedulesApiOnly,
            ],
            ["browser", !state.staffSchedulesApiOnly],
          ]) {
            if (!enabled) continue;
            const result = await (
              await import(`../tests/owner-staff-schedules/${part}.mjs`)
            ).run(options);
            await json(
              path.join(
                directory(state.project),
                `owner-staff-schedules-${part}-results.json`,
              ),
              { ...result, sourceHashes: state.sourceHashes },
            );
            groups.push(...result.checks);
          }
          results = {
            checks: groups,
            scope:
              "Fresh private staff schedule acceptance for explicitly selected groups; omitted groups are not passes or implicitly reused evidence.",
          };
        } else if (state.ownerStaff) {
          const api =
            (await staffApiEvidenceReuse(state.sourceHashes, root)) ??
            (await (
              await import("../tests/owner-staff/api.mjs")
            ).runOwnerStaffApiTests(options));
          await json(
            path.join(directory(state.project), "owner-staff-api-results.json"),
            { ...api, sourceHashes: state.sourceHashes },
          );
          const boundaries =
            (await staffBoundaryEvidenceReuse(state.sourceHashes, root)) ??
            (await (
              await import("../tests/owner-staff/boundaries.mjs")
            ).runOwnerStaffBoundaryTests(options));
          await json(
            path.join(
              directory(state.project),
              "owner-staff-boundary-results.json",
            ),
            { ...boundaries, sourceHashes: state.sourceHashes },
          );
          const browser = await (
            await import("../tests/owner-staff/browser.mjs")
          ).runOwnerStaffBrowserTests(options);
          await json(
            path.join(
              directory(state.project),
              "owner-staff-browser-results.json",
            ),
            { ...browser, sourceHashes: state.sourceHashes },
          );
          results = {
            checks: [...api.checks, ...boundaries.checks, ...browser.checks],
            scope:
              "Private staff with fresh affected behavior; unchanged historical coverage requires the dedicated report input map.",
          };
        } else {
          const authBoundaries = state.hoursAuthBoundaries
            ? await (
                await import("../tests/owner-hours/auth-boundaries.mjs")
              ).runOwnerHoursAuthBoundaryTests(options)
            : null;
          if (authBoundaries)
            await json(
              path.join(
                directory(state.project),
                "owner-hours-auth-boundary-results.json",
              ),
              { ...authBoundaries, sourceHashes: state.sourceHashes },
            );
          const readRefresh = state.hoursReadRefresh
            ? await (
                await import("../tests/owner-hours/read-refresh.mjs")
              ).runOwnerHoursReadRefreshTests(options)
            : null;
          if (readRefresh)
            await json(
              path.join(
                directory(state.project),
                "owner-hours-read-refresh-results.json",
              ),
              { ...readRefresh, sourceHashes: state.sourceHashes },
            );
          const api =
            state.hoursBrowserOnly ||
            state.hoursBoundaryFocused ||
            state.hoursReadFocused
              ? null
              : await (
                  await import("../tests/owner-hours/api.mjs")
                ).runOwnerHoursApiTests(options);
          if (api)
            await json(
              path.join(
                directory(state.project),
                "owner-hours-api-results.json",
              ),
              { ...api, sourceHashes: state.sourceHashes },
            );
          const browser = state.hoursApiOnly
            ? null
            : await (
                await import("../tests/owner-hours/browser.mjs")
              ).runOwnerHoursBrowserTests(options);
          if (browser)
            await json(
              path.join(
                directory(state.project),
                "owner-hours-browser-results.json",
              ),
              { ...browser, sourceHashes: state.sourceHashes },
            );
          results = {
            checks: [
              ...(api?.checks ?? []),
              ...(authBoundaries?.checks ?? []),
              ...(readRefresh?.checks ?? []),
              ...(browser?.checks ?? []),
            ],
            scope:
              "Private owner hours; any excluded regression evidence is identified separately by matching source hashes in the acceptance report.",
          };
        }
      }
      if (state.admin && !state.ownerServices) {
        const { runAdminApiTests } =
          await import("../tests/admin/acceptance.mjs");
        const api = await runAdminApiTests({
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          connect: () => connect(state),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics(values),
        });
        await json(
          path.join(directory(state.project), "admin-api-results.json"),
          { ...api, sourceHashes: state.sourceHashes },
        );
        const { runAdminBrowserTests } =
          await import("../tests/admin/browser.mjs");
        const browser = await runAdminBrowserTests({
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          connect: () => connect(state),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics(values),
        });
        await json(
          path.join(directory(state.project), "admin-browser-results.json"),
          { ...browser, sourceHashes: state.sourceHashes },
        );
      }

      if (!state.ownerServices) {
        const { runAccountBrowserTests } =
          await import("../tests/e2e/account.mjs");
        results = await runAccountBrowserTests({
          appUrl: runtime.appUrl,
          apiUrl,
          mailUrl,
          anonKey,
          artifactDir: directory(state.project),
          assertCleanDiagnostics: (values) =>
            runtime.assertCleanDiagnostics(values),
          connect: async () => {
            const client = await connect(state);
            try {
              await client.query("set default_transaction_read_only = on");
              return client;
            } catch (error) {
              await client.end();
              throw error;
            }
          },
        });
      }
    }
    diagnostics = runtime.assertCleanDiagnostics();
    assertNoDatabaseErrors();
    assert.deepEqual(
      (await inspectAcceptanceServices(state, "application-services-after"))
        .services,
      before.services,
      "An application acceptance service restarted or changed",
    );
    assert.deepEqual(
      await sourceHashes(true),
      state.sourceHashes,
      "Application acceptance source changed during run",
    );
  } catch (error) {
    failure = error;
  }
  try {
    await runtime.stop();
  } catch (error) {
    if (failure) throw new Error(`${failure.message}\n${error.message}`);
    throw error;
  }
  if (failure) {
    await json(
      path.join(directory(state.project), "application-failure.json"),
      { at: new Date().toISOString(), message: sanitize(failure.message) },
    );
    throw failure;
  }
  await json(path.join(directory(state.project), "application-results.json"), {
    at: new Date().toISOString(),
    sourceHashes: state.sourceHashes,
    diagnostics,
    preview: state.preview,
    results,
  });
}

// Docker may reorder mounts/object keys; compare their content, not serialization.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}

function same(a, b) {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function knownWorkerBaseline(container) {
  return (
    container.name === "/image-delivery-api-worker-1" &&
    Number.isSafeInteger(container.restartCount) &&
    container.restartCount > 0 &&
    ["running", "restarting"].includes(container.state.status) &&
    container.state.restarting === (container.state.status === "restarting")
  );
}

function workerRestartProgress(initial, final) {
  return (
    knownWorkerBaseline(initial) &&
    initial.id === final.id &&
    initial.name === final.name &&
    Number.isSafeInteger(final.restartCount) &&
    final.restartCount > initial.restartCount &&
    ["running", "restarting"].includes(final.state.status) &&
    final.state.restarting === (final.state.status === "restarting")
  );
}

async function compareSaved(state) {
  const after = JSON.parse(
    await fs.readFile(
      path.join(directory(state.project), "after.json"),
      "utf8",
    ),
  );
  const before = JSON.parse(
    await fs.readFile(
      path.join(directory(state.project), "before.json"),
      "utf8",
    ),
  );
  const differences = [];
  const autonomous = [];
  const worker = before.containers.find(knownWorkerBaseline);
  const endpointFields = [
    "MacAddress",
    "EndpointID",
    "Gateway",
    "IPAddress",
    "IPPrefixLen",
    "IPv6Gateway",
    "GlobalIPv6Address",
    "GlobalIPv6PrefixLen",
  ];
  const stripWorkerEndpoints = (container) => {
    const copy = structuredClone(container);
    for (const attachment of Object.values(copy.networks))
      for (const field of endpointFields) delete attachment[field];
    return copy;
  };
  for (const initial of before.containers) {
    const final = after.containers.find((c) => c.id === initial.id);
    if (!final) {
      differences.push(`Missing container ${initial.name}`);
      continue;
    }
    // The first development baseline predates recording the extra published
    // field; its configured bindings and host listeners remain comparable.
    if (!Object.hasOwn(initial, "published")) delete final.published;
    for (const addedField of ["createdAt", "networkMode"])
      if (!Object.hasOwn(initial, addedField)) delete final[addedField];
    for (const container of [initial, final])
      container.mounts.sort((a, b) =>
        a.Destination.localeCompare(b.Destination),
      );
    if (!same(initial, final)) {
      const {
        state: a,
        restartCount: ar,
        ...stableA
      } = stripWorkerEndpoints(initial);
      const {
        state: b,
        restartCount: br,
        ...stableB
      } = stripWorkerEndpoints(final);
      if (
        initial.id === worker?.id &&
        workerRestartProgress(initial, final) &&
        same(stableA, stableB)
      )
        autonomous.push({
          name: initial.name,
          before: { ...a, restartCount: ar },
          after: { ...b, restartCount: br },
          networkBefore: initial.networks,
          networkAfter: final.networks,
        });
      else differences.push(`Changed container ${initial.name}`);
    }
  }
  if (!same(before.volumes, after.volumes))
    differences.push("Volume inventory differs");
  // Only the recorded restarting worker's ephemeral endpoint may come and go.
  // Network identity/options and every other attachment must still match.
  if (worker && autonomous.length)
    for (const snapshot of [before, after])
      for (const network of snapshot.networks)
        if (Object.keys(worker.networks).includes(network.name))
          delete network.containers?.[worker.id];
  if (!same(before.networks, after.networks))
    differences.push("Network inventory differs");
  const extra = after.containers.filter(
    (c) => !before.containers.some((b) => b.id === c.id),
  );
  if (extra.length)
    differences.push(
      `Extra containers: ${extra.map((c) => c.name).join(", ")}`,
    );
  await json(path.join(directory(state.project), "comparison.json"), {
    differences,
    autonomous,
  });
  assert.equal(
    differences.length,
    0,
    `Unexplained changes: ${differences.join("; ")}`,
  );
  console.log(
    `Disposable resources removed; ${before.containers.length} original containers and original volumes/networks preserved; autonomous worker changes: ${autonomous.length}.`,
  );
}

async function selftest() {
  await accountRuntimeSelftest();
  const ownProcess = {
    pid: 1,
    commandReadable: true,
    cli: false,
    docker: false,
    harness: true,
  };
  assertQuiescentProcesses([ownProcess], 1);
  assertRetainedTargetMode({ aborted: {} }, "cleanup");
  assertRetainedTargetMode({ aborted: {} }, "compare");
  for (const forbidden of [
    "verify",
    "assert",
    "inspect",
    "abort-interrupted",
    "abort-timed-out",
    "app-stop",
  ])
    assert.throws(() => assertRetainedTargetMode({ aborted: {} }, forbidden));
  const interruptedReset = {
    lifecycle: { operation: "reset", startedAt: "2026-10-22T17:00:00Z" },
  };
  const timedOutReset = {
    ...interruptedReset,
    uncertainCompletion: {
      operation: "admin-reset",
      at: "2026-10-22T17:10:00Z",
    },
  };
  assertAbandonableReset(interruptedReset, false);
  assertAbandonableReset(timedOutReset, true);
  assert.throws(() => assertAbandonableReset(timedOutReset, false));
  assert.throws(() => assertAbandonableReset(interruptedReset, true));
  for (const unsafe of [
    { ...timedOutReset, applicationAttempt: {} },
    { ...timedOutReset, apiAttempt: {} },
    { ...timedOutReset, appProcess: { status: "stopped" } },
    {
      ...timedOutReset,
      lifecycle: { ...interruptedReset.lifecycle, operation: "start" },
    },
    {
      ...timedOutReset,
      uncertainCompletion: {
        ...timedOutReset.uncertainCompletion,
        operation: "stop",
      },
    },
    {
      ...timedOutReset,
      uncertainCompletion: {
        ...timedOutReset.uncertainCompletion,
        at: "2026-10-22T16:00:00Z",
      },
    },
  ])
    assert.throws(() => assertAbandonableReset(unsafe, true));
  for (const blocked of [
    { ...ownProcess, pid: 2 },
    { ...ownProcess, pid: 2, harness: false, cli: true },
    { ...ownProcess, pid: 2, harness: false, docker: true },
    { ...ownProcess, commandReadable: false },
    { ...ownProcess, pid: 2, harness: false, target: true },
  ])
    assert.throws(() => assertQuiescentProcesses([ownProcess, blocked], 1));
  assert.throws(() => assertQuiescentProcesses([], 1));
  assertQuiescentProcesses(
    [ownProcess, { ...ownProcess, pid: 2, harness: false }],
    1,
  );
  assertQuiescentProcesses(
    [
      ownProcess,
      {
        ...ownProcess,
        pid: 2,
        harness: false,
        docker: true,
        dockerReadOnly: true,
      },
    ],
    1,
  );
  const worker = {
    id: "same-worker",
    name: "/image-delivery-api-worker-1",
    restartCount: 888,
    state: { status: "running", restarting: false },
  };
  const progressed = { ...worker, restartCount: 911 };
  assert.equal(workerRestartProgress(worker, progressed), true);
  assert.equal(workerRestartProgress(worker, worker), false);
  assert.equal(
    workerRestartProgress(worker, {
      ...progressed,
      state: { status: "exited", restarting: false },
    }),
    false,
  );
  assert.equal(
    workerRestartProgress(
      { ...worker, name: "/unrelated" },
      { ...progressed, name: "/unrelated" },
    ),
    false,
  );
  assert.equal(
    workerRestartProgress(worker, { ...progressed, id: "different-worker" }),
    false,
  );
  const resetState = {
    project: "offline",
    lifecycle: { operation: "reset", startedAt: "2026-10-09T18:19:02Z" },
  };
  const oldVolume = {
    name: "supabase_db_offline",
    createdAt: "2026-10-09T18:17:59Z",
    driver: "local",
  };
  const newVolume = { ...oldVolume, createdAt: "2026-10-09T18:19:05Z" };
  assert.equal(
    checkRecordedVolume(resetState, oldVolume, newVolume, true),
    true,
  );
  assert.throws(() =>
    checkRecordedVolume(resetState, oldVolume, newVolume, false),
  );
  assert.throws(() =>
    checkRecordedVolume(
      { ...resetState, lifecycle: { operation: "start" } },
      oldVolume,
      newVolume,
      true,
    ),
  );
  assert.throws(() =>
    checkRecordedVolume(
      resetState,
      oldVolume,
      { ...newVolume, driver: "other" },
      true,
    ),
  );
  assert.throws(() =>
    checkRecordedVolume(
      resetState,
      oldVolume,
      { ...newVolume, createdAt: "2026-10-09T18:18:00Z" },
      true,
    ),
  );
  const sanitized = childEnvironment({
    PATH: "retained",
    SUPABASE_PROJECT_ID: "maw3ady-local-65db96c",
    supabase_db_port: "55322",
    PGHOST: "remote.invalid",
    PGOPTIONS: "unsafe",
    DOCKER_HOST: "ssh://remote.invalid",
    DOCKER_CONFIG: "other-contexts",
    DOCKER_CONTEXT: "remote",
  });
  assert.deepEqual(sanitized, { PATH: "retained", DOCKER_CONTEXT: context });
  const endpoint = {
    Name: context,
    Endpoints: { docker: { Host: localEndpoint, SkipTLSVerify: false } },
  };
  assertLocalEndpoint(endpoint);
  assert.throws(() =>
    assertLocalEndpoint({
      ...endpoint,
      Endpoints: {
        docker: { Host: "ssh://remote.invalid", SkipTLSVerify: false },
      },
    }),
  );
  const state = { ports: [55420, 55421, 55422], project: "offline" };
  // Offline parser fixture only; this password never authenticates a connection.
  const fixtureUrl = new URL("postgresql://127.0.0.1:55422/postgres");
  fixtureUrl.username = "postgres";
  fixtureUrl.password = "synthetic";
  const valid = fixtureUrl.toString();
  assert.equal(databaseConfiguration(valid, state).host, "127.0.0.1");
  for (const invalid of [
    valid + "?host=remote.invalid",
    valid + "?port=55322",
    valid.replace(":55422/", ":55322/"),
    valid.replace("127.0.0.1", "remote.invalid"),
    valid.replace("/postgres", "/other"),
    valid.replace("postgres:synthetic", "other:synthetic"),
  ])
    assert.throws(() => databaseConfiguration(invalid, state));
  assert.throws(() => directory("maw3ady-local-65db96c"));
  assert.throws(() => directory("../other"));
  assert.equal(
    localHttpOrigin("http://localhost:55421", 55421),
    "http://127.0.0.1:55421",
  );
  for (const invalid of [
    "https://127.0.0.1:55421",
    "http://127.0.0.1:55321",
    "http://remote.invalid:55421",
    "http://127.0.0.1:55421/path",
    "http://127.0.0.1:55421?token=synthetic",
    "http://actor:synthetic@127.0.0.1:55421",
  ])
    assert.throws(() => localHttpOrigin(invalid, 55421));
  const serviceState = {
    project: "offline",
    ports: Array.from({ length: 10 }, (_, i) => 55420 + i),
    apiAcceptance: true,
  };
  const mail = {
    name: "/supabase_inbucket_offline",
    state: { status: "running" },
    ports: { "8025/tcp": [{ HostIp: "", HostPort: "55424" }] },
    published: { "8025/tcp": [{ HostIp: "127.0.0.1", HostPort: "55424" }] },
  };
  assertServiceBindings(mail, serviceState);
  assert.throws(() =>
    assertServiceBindings(
      { ...mail, name: "/supabase_storage_offline" },
      serviceState,
    ),
  );
  assert.throws(() =>
    assertServiceBindings(
      {
        ...mail,
        published: { "8025/tcp": [{ HostIp: "0.0.0.0", HostPort: "55424" }] },
      },
      serviceState,
    ),
  );
  assert.throws(() =>
    assertServiceBindings(
      {
        ...mail,
        ports: {
          ...mail.ports,
          "1025/tcp": [{ HostIp: "", HostPort: "55425" }],
        },
      },
      serviceState,
    ),
  );
  assert.throws(() =>
    assertServiceBindings(
      {
        ...mail,
        published: { "8025/tcp": [{ HostIp: "127.0.0.1", HostPort: "55423" }] },
      },
      serviceState,
    ),
  );
  assert.equal(
    sanitize(
      "http://127.0.0.1:55421/auth/v1/verify?token=synthetic&type=signup",
    ),
    "[REDACTED AUTH URL]",
  );
  const marker = randomBytes(24).toString("hex");
  const partialInspection = JSON.stringify([
    { Config: { Env: [`UNRELATED_CREDENTIAL=${marker}`] } },
  ]);
  // Exercise the actual subprocess failure path without contacting Docker.
  await assert.rejects(
    command(
      process.execPath,
      [
        "-e",
        "process.stdout.write(process.env.MAW3ADY_INSPECTION_FIXTURE); process.stderr.write('Synthetic missing object'); process.exit(7)",
      ],
      {
        suppressStdout: true,
        env: { ...env, MAW3ADY_INSPECTION_FIXTURE: partialInspection },
      },
    ),
    (error) =>
      error.message.includes("failed (7;") &&
      error.message.includes("[stdout suppressed]") &&
      !error.message.includes(marker) &&
      error.uncertainCompletion === false,
  );
  assert.deepEqual(inspectionJson(partialInspection), [
    { Config: { Env: [`UNRELATED_CREDENTIAL=${marker}`] } },
  ]);
  assert.throws(
    () => inspectionJson(`${partialInspection} invalid`),
    (error) =>
      error.message ===
      "Docker inspection returned invalid JSON (output suppressed)",
  );
  console.log(
    "Offline guards pass: environment, target, binding, credential-safe inspection failures, and project-path rejection.",
  );
}

try {
  assert(
    [
      "all",
      "prepare",
      "inspect",
      "verify",
      "assert",
      "cleanup",
      "compare",
      "selftest",
      "app-all",
      "app-preview",
      "app-stop",
      "onboarding-all",
      "onboarding-db",
      "admin-all",
      "admin-db",
      "shop-review-all",
      "shop-review-db",
      "service-all",
      "service-db",
      "service-focused",
      "service-browser",
      "booking-compile",
      "booking-db",
      "booking-all",
      "booking-diagnostic",
      "staff-all",
      "staff-db",
      "staff-schedules-all",
      "staff-schedules-preview-all",
      "staff-schedules-preview-calendar-review",
      "staff-schedules-preview-completion",
      "staff-schedules-preview-browser-completion",
      "staff-schedules-preview-regressions-completion",
      "staff-schedules-preview-db",
      "staff-schedules-db",
      "staff-schedules-api",
      "staff-schedules-browser",
      "hours-all",
      "hours-db",
      "hours-focused",
      "hours-api",
      "hours-browser",
      "hours-auth-boundaries",
      "hours-completion",
      "hours-read-completion",
      "abort-interrupted",
      "abort-timed-out",
    ].includes(mode),
    "Use all, app-all, app-preview, app-stop <project>, abort-interrupted <project>, abort-timed-out <project>, prepare, inspect <project>, verify <project>, assert <project>, cleanup <project>, compare <project>, or selftest",
  );
  if (mode === "selftest") {
    assert(!requestedProject);
    await selftest();
    const hashes = await sourceHashes();
    assertCommittedIdentitySources(hashes);
    for (const file of [
      "supabase/migrations/20261009000001_identity_foundation.sql",
    ])
      assert.throws(() =>
        assertCommittedIdentitySources({ ...hashes, [file]: "changed" }),
      );
    const { runIdentityApiSelfTests } =
      await import("../tests/api/identity-auth.mjs");
    await runIdentityApiSelfTests();
    const { runAccountBrowserSelfTests } =
      await import("../tests/e2e/account.mjs");
    await runAccountBrowserSelfTests();
    const { runOnboardingBrowserSelfTests } =
      await import("../tests/e2e/onboarding.mjs");
    await runOnboardingBrowserSelfTests();
  } else if (
    [
      "all",
      "prepare",
      "app-all",
      "app-preview",
      "onboarding-all",
      "onboarding-db",
      "admin-all",
      "admin-db",
      "shop-review-all",
      "shop-review-db",
      "service-all",
      "service-db",
      "service-focused",
      "service-browser",
      "booking-compile",
      "booking-db",
      "booking-all",
      "booking-diagnostic",
      "staff-all",
      "staff-db",
      "staff-schedules-all",
      "staff-schedules-preview-all",
      "staff-schedules-preview-calendar-review",
      "staff-schedules-preview-completion",
      "staff-schedules-preview-browser-completion",
      "staff-schedules-preview-regressions-completion",
      "staff-schedules-preview-db",
      "staff-schedules-db",
      "staff-schedules-api",
      "staff-schedules-browser",
      "hours-all",
      "hours-db",
      "hours-focused",
      "hours-api",
      "hours-browser",
      "hours-auth-boundaries",
      "hours-completion",
      "hours-read-completion",
    ].includes(mode)
  ) {
    assert(
      !requestedProject,
      "A new unique project is generated automatically",
    );
    await toolchain();
    const state = await prepare(
      mode.startsWith("app-") ||
        mode.startsWith("onboarding-") ||
        mode.startsWith("admin-") ||
        mode.startsWith("shop-review-") ||
        mode.startsWith("service-") ||
        mode.startsWith("hours-") ||
        mode.startsWith("staff-") ||
        mode.startsWith("booking-"),
      mode === "app-preview",
      mode.startsWith("onboarding-") ||
        mode.startsWith("admin-") ||
        mode.startsWith("shop-review-") ||
        mode.startsWith("service-") ||
        mode.startsWith("hours-") ||
        mode.startsWith("staff-") ||
        mode.startsWith("booking-"),
      mode.startsWith("admin-") ||
        mode.startsWith("shop-review-") ||
        mode.startsWith("service-") ||
        mode.startsWith("hours-") ||
        mode.startsWith("staff-") ||
        mode.startsWith("booking-"),
      mode.startsWith("booking-"),
    );
    state.bookingCompileOnly = mode === "booking-compile";
    state.bookingDatabaseOnly = ["booking-db", "booking-diagnostic"].includes(
      mode,
    );
    state.bookingDiagnostic = mode === "booking-diagnostic";
    state.shopReview =
      mode.startsWith("shop-review-") ||
      mode.startsWith("service-") ||
      mode.startsWith("hours-") ||
      mode.startsWith("staff-") ||
      mode.startsWith("booking-");
    state.ownerServices =
      mode.startsWith("service-") ||
      mode.startsWith("hours-") ||
      mode.startsWith("staff-") ||
      mode.startsWith("booking-");
    state.ownerStaff = mode.startsWith("staff-") || mode.startsWith("booking-");
    state.ownerStaffSchedules = mode.startsWith("staff-schedules-");
    state.ownerAvailability = mode.startsWith("staff-schedules-preview-");
    state.calendarHostReview =
      mode === "staff-schedules-preview-calendar-review";
    state.availabilityBrowserCompletion =
      mode === "staff-schedules-preview-browser-completion";
    state.availabilityRegressionCompletion =
      mode === "staff-schedules-preview-regressions-completion";
    state.availabilityCompletion =
      mode === "staff-schedules-preview-completion";
    state.staffSchedulesApiOnly = mode === "staff-schedules-api";
    state.staffSchedulesBrowserOnly = mode === "staff-schedules-browser";
    state.ownerHours =
      mode.startsWith("hours-") ||
      mode.startsWith("staff-") ||
      mode.startsWith("booking-");
    state.hoursApiOnly = ["hours-api", "hours-auth-boundaries"].includes(mode);
    state.hoursBrowserOnly = mode === "hours-browser";
    state.hoursReadFocused = mode === "hours-read-completion";
    state.hoursReadRefresh =
      state.hoursReadFocused ||
      ["hours-all", "hours-api", "hours-focused"].includes(mode);
    state.hoursBoundaryFocused = [
      "hours-auth-boundaries",
      "hours-completion",
    ].includes(mode);
    state.hoursAuthBoundaries =
      state.hoursBoundaryFocused ||
      ["hours-all", "hours-api", "hours-focused"].includes(mode);
    state.serviceFocused =
      state.ownerHours ||
      [
        "service-focused",
        "service-browser",
        "hours-focused",
        "hours-api",
        "hours-browser",
      ].includes(mode);
    state.serviceBrowserOnly = mode === "service-browser";
    await saveState(state);
    if (mode !== "prepare") {
      let failure;
      try {
        if (!state.booking) await verify(state);
        if (state.onboarding && !state.ownerStaff)
          await reconstructOnboarding(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (state.admin && !state.ownerStaff)
          await reconstructAdmin(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (state.shopReview && !state.ownerStaff)
          await reconstructShopReview(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (state.ownerServices && !state.ownerStaff)
          await reconstructOwnerServices(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (state.ownerHours && !state.ownerStaff)
          await reconstructOwnerHours(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (state.booking)
          await reconstructBooking(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        else if (state.ownerAvailability)
          await reconstructAvailability(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        else if (state.ownerStaffSchedules)
          await reconstructStaffSchedules(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        else if (state.ownerStaff)
          await reconstructOwnerStaff(state, {
            root,
            directory,
            owned,
            connect,
            saveState,
            supabase,
            creationOperation,
            sourceHashes,
            inventory,
            json,
          });
        if (
          state.application &&
          ![
            "onboarding-db",
            "admin-db",
            "shop-review-db",
            "service-db",
            "hours-db",
            "staff-db",
            "staff-schedules-db",
            "staff-schedules-preview-db",
            "booking-db",
            "booking-compile",
            "booking-diagnostic",
          ].includes(mode)
        ) {
          const bookingBuildReused =
            state.booking &&
            (await bookingBuildEvidenceReuse(state, {
              root,
              sourceHashes,
              directory,
              json,
            }));
          if (
            state.ownerHours &&
            !state.staffBuildReused &&
            !bookingBuildReused
          ) {
            await owned(state);
            assert.deepEqual(await sourceHashes(true), state.sourceHashes);
            assert(
              !(await fs.readdir(root)).some(
                (name) =>
                  /^\.env(?:\.|$)/i.test(name) && name !== ".env.example",
              ),
              "Hours build refuses repository dotenv input",
            );
            const buildEnv = Object.fromEntries(
              Object.entries(process.env).filter(([key]) =>
                /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|HOMEDRIVE|HOMEPATH)$/i.test(
                  key,
                ),
              ),
            );
            console.log(
              state.ownerStaff
                ? "Owner staff: building the production application after live type generation."
                : "Owner hours: building the production application after live type generation.",
            );
            const built = await command(
              process.execPath,
              [path.join(root, "node_modules/next/dist/bin/next"), "build"],
              {
                env: { ...buildEnv, NEXT_TELEMETRY_DISABLED: "1" },
                timeout: 300000,
              },
            );
            await fs.writeFile(
              path.join(directory(state.project), "owner-hours-build.log"),
              sanitize(built.stdout + "\n" + built.stderr),
            );
            assert.deepEqual(
              await sourceHashes(true),
              state.sourceHashes,
              "Build changed source inputs",
            );
            await owned(state);
          }
          await applicationAcceptance(state);
        }
      } catch (error) {
        failure = error;
      }
      try {
        await cleanup(state);
      } catch (error) {
        if (failure)
          throw new Error(
            `${failure.message}\nScoped cleanup also failed: ${error.message}`,
          );
        throw error;
      }
      if (failure) throw failure;
      assertNoDatabaseErrors();
      assert.deepEqual(
        await sourceHashes(state.application),
        state.sourceHashes,
      );
      await json(path.join(directory(state.project), "completed.json"), {
        at: new Date().toISOString(),
        project: state.project,
        sourceHashes: state.sourceHashes,
        verification: state.bookingDiagnostic ? "diagnostic_only" : "passed",
        ...(state.bookingDiagnostic ? { acceptance: false } : {}),
        cleanup: "passed",
      });
    }
  } else {
    const state = await loadState(requestedProject);
    assertRetainedTargetMode(state, mode);
    if (mode !== "compare") await toolchain();
    if (mode === "app-stop") {
      await requestAccountStop(state);
      console.log(
        "Scoped preview stop requested; wait for the owning foreground command to report cleanup.",
      );
    } else if (mode === "abort-interrupted") await abortInterrupted(state);
    else if (mode === "abort-timed-out") await abortInterrupted(state, true);
    else if (mode === "verify") await verify(state);
    else if (mode === "assert") await assertions(state);
    else if (mode === "inspect") await inspectPlatform(state);
    else if (mode === "compare") await compareSaved(state);
    else await cleanup(state);
  }
} catch (error) {
  console.error(sanitize(error.message));
  process.exitCode = 1;
}
