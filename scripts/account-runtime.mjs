import assert from "node:assert/strict";
import { fork, execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { assertHostedTarget } from "./hosted-booking-target.mjs";

const exec = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverFile = path.join(root, "scripts", "account-runtime-server.mjs");
const pattern = /^maw3ady-identity-\d{14}-[a-f0-9]{6}$/;
function safeEnvironment(source) {
  // Explicit platform necessities only: no inherited Next, SDK, proxy, NODE_OPTIONS,
  // database, Docker, cloud, application or secret environment reaches the server.
  return Object.fromEntries(
    Object.entries(source).filter(([key]) =>
      /^(?:PATH|PATHEXT|SYSTEMROOT|WINDIR|COMSPEC|TEMP|TMP|USERPROFILE|LOCALAPPDATA|APPDATA|HOMEDRIVE|HOMEPATH)$/i.test(
        key,
      ),
    ),
  );
}
function targetDirectory(project) {
  assert(pattern.test(project), "Invalid application target");
  return path.join(root, ".supabase", "identity-tests", project, "application");
}
function observeChild(child) {
  let spawned = false;
  let failure;
  let settle;
  // Resolve outcomes rather than rejecting before the owner can await them.
  const started = new Promise((resolve) => {
    settle = resolve;
  });
  const closed = new Promise((resolve) => child.once("close", resolve));
  child.once("spawn", () => {
    spawned = true;
    settle(true);
  });
  child.on("error", (error) => {
    failure ??= {
      code: ["ENOENT", "EACCES", "EPERM"].includes(error.code)
        ? error.code
        : "OTHER",
    };
    settle(false);
  });
  return {
    started,
    closed,
    get failure() {
      return failure;
    },
    confirmedNotSpawned: () =>
      Boolean(failure && !spawned && !Number.isInteger(child.pid)),
  };
}
async function boundedClose(closed) {
  let timer;
  try {
    await Promise.race([
      closed,
      new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error("Application spawn failure did not close its handles"),
            ),
          5000,
        );
        timer.unref();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function processIdentity(
  pid,
  nonce,
  project,
  expectedParent = process.pid,
) {
  assert(Number.isInteger(pid) && pid > 0);
  assert(/^[a-f0-9]{48}$/.test(nonce));
  assert(pattern.test(project));
  const script = `$p=Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}'; if ($null -eq $p) { throw 'Owned application process is absent' }; $s=[pscustomobject]@{pid=$p.ProcessId; parent=$p.ParentProcessId; started=$p.CreationDate.ToUniversalTime().ToString('o'); executable=$p.ExecutablePath; commandMatches=($p.CommandLine.Contains('account-runtime-server.mjs') -and $p.CommandLine.Contains('${project}') -and $p.CommandLine.Contains('${nonce}'))}; $s | ConvertTo-Json -Compress`;
  try {
    const result = await exec(
      "powershell.exe",
      ["-NoProfile", "-Command", script],
      { timeout: 15_000, windowsHide: true, env: safeEnvironment(process.env) },
    );
    const identity = JSON.parse(result.stdout);
    assert(identity.commandMatches && identity.parent === expectedParent);
    assert.equal(
      identity.executable.toLowerCase(),
      process.execPath.toLowerCase(),
    );
    return identity;
  } catch {
    throw new Error(
      "Owned application process identity verification failed (diagnostics suppressed)",
    );
  }
}
export async function requestAccountStop(state) {
  assert(
    state.application &&
      state.preview &&
      state.appProcess?.status === "running",
    "Only a running owned preview accepts a stop request",
  );
  const { pid, nonce, parent, started, executable } = state.appProcess;
  const current = await processIdentity(pid, nonce, state.project, parent);
  assert.equal(current.started, started);
  assert.equal(current.executable, executable);
  const directory = path.dirname(targetDirectory(state.project));
  assert.equal(await fs.realpath(directory), directory);
  await fs.writeFile(
    path.join(directory, "preview-stop.json"),
    `${JSON.stringify({ nonce })}\n`,
    { flag: "wx" },
  );
}
async function directoryHash(folder) {
  const files = [];
  async function walk(current) {
    for (const entry of (
      await fs.readdir(current, { withFileTypes: true })
    ).sort((a, b) => a.name.localeCompare(b.name))) {
      assert(!entry.isSymbolicLink(), "Build must not contain symlinks");
      const item = path.join(current, entry.name);
      const relative = path.relative(folder, item).replaceAll("\\", "/");
      if (/^(cache|diagnostics)(\/|$)/.test(relative) || relative === "trace")
        continue;
      if (entry.isDirectory()) await walk(item);
      else
        files.push([
          relative,
          createHash("sha256")
            .update(await fs.readFile(item))
            .digest("hex"),
        ]);
    }
  }
  await walk(folder);
  return createHash("sha256").update(JSON.stringify(files)).digest("hex");
}
export function includeRuntimeBuildEntry(build, source) {
  // Node 20 fs.cp supplies extended-length Windows paths; normalize both ends
  // before applying the same cache exclusions used by the runtime hash.
  const relative = path
    .relative(path.toNamespacedPath(build), path.toNamespacedPath(source))
    .replaceAll("\\", "/");
  assert(
    !path.isAbsolute(relative) &&
      relative !== ".." &&
      !relative.startsWith("../"),
    "Build copy escaped its source directory",
  );
  return !/^(cache|diagnostics)(\/|$)/.test(relative) && relative !== "trace";
}
export async function startAccountRuntime({
  state,
  apiUrl,
  anonKey,
  serviceRoleKey,
  sourceHashes,
  record,
  hostedTarget,
}) {
  assert(state.application);
  assert.equal(Boolean(serviceRoleKey), Boolean(state.booking));
  if (hostedTarget) {
    assertHostedTarget(hostedTarget, "application");
    assert.equal(apiUrl, hostedTarget.apiUrl);
    assert(anonKey === hostedTarget.credentials.publishableKey);
    assert(serviceRoleKey === hostedTarget.credentials.secretKey);
    assert.equal(state.ports[5], 3000);
  } else if (serviceRoleKey) {
    const target = new URL(apiUrl);
    assert.equal(target.origin, `http://127.0.0.1:${state.ports[1]}`);
    assert.equal(
      JSON.parse(Buffer.from(serviceRoleKey.split(".")[1], "base64url")).role,
      "service_role",
    );
  }
  const appdir = targetDirectory(state.project);
  assert.equal(await fs.realpath(path.dirname(appdir)), path.dirname(appdir));
  const build = path.join(root, ".next");
  const builtAt = (await fs.stat(path.join(build, "BUILD_ID"))).mtimeMs;
  for (const file of Object.keys(sourceHashes).filter((file) =>
    /^(app\/|lib\/|components\/|middleware\.ts$|(?:next|tailwind)\.config\.ts$|(?:postcss|eslint)\.config\.mjs$|tsconfig\.json$|package(?:-lock)?\.json$)/.test(
      file,
    ),
  ))
    assert(
      // A tracked deletion changes its parent directory's modification time.
      // Require that change to predate the build as well as every present file.
      (
        await fs.stat(
          sourceHashes[file] === null
            ? path.dirname(path.join(root, file))
            : path.join(root, file),
        )
      ).mtimeMs <= builtAt,
      "The production build predates an application input; build again before acceptance",
    );
  const manifest = JSON.parse(
    await fs.readFile(path.join(build, "required-server-files.json"), "utf8"),
  );
  assert.equal(manifest.config.distDir, ".next");
  assert.equal(Object.keys(manifest.config.env || {}).length, 0);
  const buildHash = await directoryHash(build);
  await fs.mkdir(appdir);
  await fs.cp(build, path.join(appdir, ".next"), {
    recursive: true,
    filter: (source) => includeRuntimeBuildEntry(build, source),
  });
  assert.equal(await directoryHash(path.join(appdir, ".next")), buildHash);
  try {
    await fs.cp(path.join(root, "public"), path.join(appdir, "public"), {
      recursive: true,
    });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  // Supplying conf avoids ancestor config discovery; the isolated dir has no dotenv.
  const config = { ...manifest.config, outputFileTracingRoot: root };
  const nonce = randomBytes(24).toString("hex");
  const appUrl = `http://127.0.0.1:${state.ports[5]}`;
  const appEnv = {
    ...safeEnvironment(process.env),
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const child = fork(serverFile, [state.project, nonce], {
    cwd: appdir,
    env: appEnv,
    execArgv: hostedTarget ? ["--experimental-websocket"] : [],
    windowsHide: true,
    silent: true,
  });
  // Register before any await: a missing executable can emit error immediately.
  const lifecycle = observeChild(child);
  // Keep bounded diagnostic text only in memory, for leak checks; never serialize it.
  let output = "";
  let outputOverflow = false;
  let requestErrors = 0;
  const transportErrors = [];
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      if (output.length + chunk.length > 2_000_000) outputOverflow = true;
      else output += chunk.toString("utf8");
    });
  child.on("message", (message) => {
    if (message?.nonce === nonce && message.type === "request-error")
      requestErrors++;
    if (
      message?.nonce === nonce &&
      message.type === "transport-error" &&
      transportErrors.length < 64
    )
      transportErrors.push({
        code: message.code,
        socketAgeMs: message.socketAgeMs,
        requestAgeMs: message.requestAgeMs,
        requestComplete: message.requestComplete,
        forwarded: message.forwarded,
      });
  });
  let exited;
  const exit = new Promise((resolve) =>
    child.once("exit", (code, signal) => {
      exited = { code, signal };
      resolve(exited);
    }),
  );
  let identity;
  let stopped = false;
  const runtime = {
    appUrl,
    assertCleanDiagnostics(values = []) {
      assert(
        !lifecycle.failure,
        "Owned application subprocess reported an error (diagnostics suppressed)",
      );
      assert(!outputOverflow, "Application diagnostic buffer overflowed");
      assert.equal(requestErrors, 0, "Application request handler failed");
      const sensitive =
        /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|(?:access_token|refresh_token|token_hash|password)\s*[=:]\s*[^\s,]+/i;
      assert(
        !sensitive.test(output) &&
          ![serviceRoleKey, ...values]
            .filter((value) => typeof value === "string" && value.length >= 6)
            .some((value) => output.includes(value)),
        "Sensitive value appeared in application diagnostics (output suppressed)",
      );
      return {
        rawOutputPersisted: false,
        sensitiveValuesFound: false,
        requestErrors,
        outputBytes: Buffer.byteLength(output),
      };
    },
    async stop() {
      if (stopped) return;
      if (lifecycle.confirmedNotSpawned()) {
        await boundedClose(lifecycle.closed);
        stopped = true;
        await record({
          pid: null,
          status: "stopped",
          spawned: false,
          spawnError: lifecycle.failure.code,
          at: new Date().toISOString(),
          buildHash,
        });
        return;
      }
      if (!exited) {
        try {
          const current = await processIdentity(
            child.pid,
            nonce,
            state.project,
          );
          if (identity) assert.deepEqual(current, identity);
          child.send({ type: "stop", nonce });
          await Promise.race([
            exit,
            new Promise((_, reject) => {
              const timer = setTimeout(
                () => reject(new Error("Owned application shutdown timed out")),
                20_000,
              );
              timer.unref();
            }),
          ]);
        } catch {
          await record({
            pid: child.pid,
            status: "uncertain",
            at: new Date().toISOString(),
          });
          throw new Error(
            "Owned application completion is uncertain; further target cleanup is blocked for inspection",
          );
        }
      }
      stopped = true;
      await record({
        ...identity,
        status: "stopped",
        exit: exited,
        transportErrors,
        forwardingFailures: (
          output.match(/failed to forward action response/g) ?? []
        ).length,
        diagnosticCodes: [
          ...new Set(
            output.match(/\b(?:UND_ERR|ERR_HTTP|ECONN)[A-Z_0-9]*\b/g) ?? [],
          ),
        ],
        at: new Date().toISOString(),
        buildHash,
      });
      assert.equal(
        exited.code,
        0,
        "Owned application process exited unsuccessfully (diagnostics suppressed)",
      );
    },
    wait: () => exit,
  };
  try {
    assert(
      await lifecycle.started,
      "Owned application failed to spawn (diagnostics suppressed)",
    );
    assert(
      !lifecycle.failure,
      "Owned application subprocess failed before initialization",
    );
    identity = await processIdentity(child.pid, nonce, state.project);
    await record({
      ...identity,
      nonce,
      status: "starting",
      at: new Date().toISOString(),
      buildHash,
      appUrl,
    });
    assert(
      !lifecycle.failure,
      "Owned application subprocess failed before initialization",
    );
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Owned application startup timed out")),
        60_000,
      );
      timer.unref();
      child.once("error", () => {
        clearTimeout(timer);
        reject(new Error("Owned application process failed to start"));
      });
      child.on("message", (message) => {
        if (message?.nonce !== nonce) return;
        if (message.type === "ready" && message.pid === child.pid) {
          clearTimeout(timer);
          resolve();
        } else if (message.type === "startup-error") {
          clearTimeout(timer);
          reject(
            new Error(
              "Owned application initialization failed (diagnostics suppressed)",
            ),
          );
        }
      });
      void exit.then(() => {
        clearTimeout(timer);
        reject(
          new Error(
            "Owned application exited before readiness (diagnostics suppressed)",
          ),
        );
      });
    });
    child.send({
      type: "initialize",
      nonce,
      appdir,
      port: state.ports[5],
      config,
      booking: Boolean(state.booking),
      hostedManifest: hostedTarget?.manifest,
      settings: {
        MAW3ADY_APP_ORIGIN: appUrl,
        MAW3ADY_SUPABASE_URL: apiUrl,
        MAW3ADY_SUPABASE_ANON_KEY: anonKey,
        MAW3ADY_AUTH_SECRET: randomBytes(32).toString("base64url"),
        MAW3ADY_LOCAL_AUTH: hostedTarget ? "false" : "true",
        ...(hostedTarget ? { MAW3ADY_HOSTED_DEVELOPMENT: "true" } : {}),
        ...(serviceRoleKey
          ? { MAW3ADY_SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey }
          : {}),
      },
    });
    await ready;
    await record({
      ...identity,
      nonce,
      status: "running",
      at: new Date().toISOString(),
      buildHash,
      appUrl,
    });
    return runtime;
  } catch (error) {
    await runtime.stop();
    throw error;
  }
}
export async function accountRuntimeSelftest() {
  assert.throws(() => targetDirectory("maw3ady-local-65db96c"));
  assert.throws(() => targetDirectory("../other"));
  assert.deepEqual(
    safeEnvironment({
      PATH: "kept",
      NODE_OPTIONS: "unsafe",
      MAW3ADY_AUTH_SECRET: "unsafe",
      NEXT_PUBLIC_SUPABASE_URL: "unsafe",
      HTTPS_PROXY: "unsafe",
      SUPABASE_KEY: "unsafe",
      __NEXT_PRIVATE_STANDALONE_CONFIG: "unsafe",
    }),
    { PATH: "kept" },
  );
  // Exercise the real OS spawn-failure event, without an app, database or Docker.
  const missing = path.join(
    root,
    ".supabase",
    `missing-executable-${randomBytes(12).toString("hex")}.exe`,
  );
  const child = fork(serverFile, [], {
    execPath: missing,
    execArgv: [],
    env: safeEnvironment(process.env),
    windowsHide: true,
    silent: true,
  });
  const lifecycle = observeChild(child);
  assert.equal(await lifecycle.started, false);
  assert.equal(lifecycle.failure.code, "ENOENT");
  assert.equal(lifecycle.confirmedNotSpawned(), true);
  assert.equal(child.pid, undefined);
  await boundedClose(lifecycle.closed);
}
