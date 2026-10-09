import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import pg from "pg";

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
      ([key]) => !/^(SUPABASE_|PG[A-Z_]|DOCKER_)/i.test(key),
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
      /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
      "[REDACTED JWT]",
    )
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, "[REDACTED KEY]")
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+@/g, "$1[REDACTED]@")
    .replace(
      /((?:password|secret|api[_ ]?key)\s*[:=]\s*)[^\s]+/gi,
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
    const failure = new Error(
      sanitize(
        `${path.basename(file)} failed (${error.code}; signal=${error.signal || "none"}; killed=${Boolean(error.killed)}):\n${error.stderr || ""}\n${suppressStdout ? "[stdout suppressed]" : error.stdout || ""}\n${error.stderr ? "" : error.message}`,
      ),
    );
    failure.uncertainCompletion = Boolean(error.killed || error.signal);
    throw failure;
  }
}

async function docker(...args) {
  return (await command("docker", ["--context", context, ...args])).stdout;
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
  const [details] = JSON.parse(await docker("context", "inspect", context));
  assertLocalEndpoint(details);
  const server = JSON.parse(await docker("info", "--format", "{{json .}}"));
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

async function sourceHashes() {
  const files = [
    "scripts/test-identity-db.mjs",
    "tests/database/identity-permissions.mjs",
    "supabase/migrations/20261009000001_identity_foundation.sql",
  ];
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
    ? JSON.parse(await docker("inspect", ...ids))
    : [];
  const volumeNames = (await docker("volume", "ls", "-q"))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const volumes = volumeNames.length
    ? JSON.parse(await docker("volume", "inspect", ...volumeNames))
    : [];
  const networkIds = (await docker("network", "ls", "-q"))
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const networks = networkIds.length
    ? JSON.parse(await docker("network", "inspect", ...networkIds))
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
      ["config.toml", "migrations", ".temp", ".branches"].includes(name),
    ),
    "Unexpected disposable application initialization input",
  );
  const migrationDir = path.join(state.workdir, "supabase", "migrations");
  try {
    const migrations = await fs.readdir(migrationDir);
    assert.deepEqual(
      migrations,
      state.migrationInputsReady
        ? ["20261009000001_identity_foundation.sql"]
        : [],
      "Unexpected disposable migration input",
    );
    if (state.migrationInputsReady)
      assert.equal(
        await fs.readFile(path.join(migrationDir, migrations[0]), "utf8"),
        await fs.readFile(
          path.join(root, "supabase", "migrations", migrations[0]),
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

async function owned(state, snapshot, { recordNew = false } = {}) {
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
    await saveState(state);
  }
  return found;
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

async function prepare() {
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
    sourceHashes: await sourceHashes(),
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
      `Disposable target: ${project}; ports ${ports[1]}/${ports[2]}; baseline ${baseline.containers.length} containers`,
    );
    await creationOperation(state, "start", () =>
      supabase(state, ["start"], "platform-start", { secretOutput: true }),
    );
    const after = await inventory();
    await json(path.join(runDir, "platform-start.json"), after);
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
    await sourceHashes(),
    state.sourceHashes,
    "Source files changed since preparation; use a new disposable target",
  );
  await owned(state);
  const source = path.join(root, "supabase", "migrations");
  const files = (await fs.readdir(source))
    .filter((f) => /^\d{14}_[a-z0-9_]+\.sql$/.test(f))
    .sort();
  assert.deepEqual(
    files,
    ["20261009000001_identity_foundation.sql"],
    "Review the harness scope before adding other migrations",
  );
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
  const hashes = await sourceHashes();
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
  const { runIdentityAssertions } =
    await import("../tests/database/identity-permissions.mjs");
  const results = await runIdentityAssertions(() => connect(state));
  await json(
    path.join(directory(state.project), "permission-results.json"),
    results,
  );
  const generated = await supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "generate-types",
    { secretOutput: true },
  );
  assert(generated.includes("export type Database"));
  assert(
    generated.includes("user_profiles") && generated.includes("admin_users"),
  );
  await fs.mkdir(path.join(root, "types"), { recursive: true });
  const { format, resolveConfig } = await import("prettier");
  const formatted = await format(generated, {
    ...(await resolveConfig(path.join(root, "types", "database.types.ts"))),
    parser: "typescript",
  });
  await fs.writeFile(path.join(root, "types", "database.types.ts"), formatted);
  assert.deepEqual(
    await sourceHashes(),
    hashes,
    "Source files changed during acceptance",
  );
  assertNoDatabaseErrors();
  await json(path.join(directory(state.project), "verified.json"), {
    at: new Date().toISOString(),
    migrations: [migrationName],
    sourceHashes: hashes,
    generatedTypes: {
      rawHash: createHash("sha256").update(generated).digest("hex"),
      formattedHash: createHash("sha256").update(formatted).digest("hex"),
      file: "types/database.types.ts",
    },
    results,
  });
  console.log(
    `Identity assertions passed; generated types/database.types.ts (${results.passed} grouped checks).`,
  );
}

async function cleanup(state) {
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

function selftest() {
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
  console.log(
    "Offline guards pass: inherited environment removal, local endpoint, exact database URL, and project-path rejection.",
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
    ].includes(mode),
    "Use all, prepare, inspect <project>, verify <project>, assert <project>, cleanup <project>, compare <project>, or selftest",
  );
  if (mode === "selftest") {
    assert(!requestedProject);
    selftest();
  } else if (mode === "all" || mode === "prepare") {
    assert(
      !requestedProject,
      "A new unique project is generated automatically",
    );
    await toolchain();
    const state = await prepare();
    if (mode === "all") {
      let failure;
      try {
        await verify(state);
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
      assert.deepEqual(await sourceHashes(), state.sourceHashes);
      await json(path.join(directory(state.project), "completed.json"), {
        at: new Date().toISOString(),
        project: state.project,
        sourceHashes: state.sourceHashes,
        verification: "passed",
        cleanup: "passed",
      });
    }
  } else {
    const state = await loadState(requestedProject);
    if (mode !== "compare") await toolchain();
    if (mode === "verify") await verify(state);
    else if (mode === "assert") await assertions(state);
    else if (mode === "inspect") await inspectPlatform(state);
    else if (mode === "compare") await compareSaved(state);
    else await cleanup(state);
  }
} catch (error) {
  console.error(sanitize(error.message));
  process.exitCode = 1;
}
