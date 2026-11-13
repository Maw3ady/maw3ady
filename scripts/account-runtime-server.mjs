// Only the owning harness may initialize this foreground child through IPC.
// stdout/stderr are captured in memory by the parent and never persisted raw.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { persistentProject } from "./hosted-booking-target.mjs";

const [project, nonce] = process.argv.slice(2);
assert(/^maw3ady-identity-\d{14}-[a-f0-9]{6}$/.test(project));
assert(/^[a-f0-9]{48}$/.test(nonce));
assert(process.send && process.connected, "An owning IPC parent is required");
let server;
let application;
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  const deadline = setTimeout(() => process.exit(2), 15_000);
  deadline.unref();
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeIdleConnections();
      });
    }
    await application?.close();
    process.exit(0);
  } catch {
    process.exit(2);
  }
}
process.on("disconnect", () => void stop());
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
process.once("message", async (message) => {
  try {
    assert(message?.type === "initialize" && message.nonce === nonce);
    const { appdir, port, settings, config } = message;
    assert(path.basename(path.dirname(appdir)) === project);
    assert(path.basename(appdir) === "application");
    assert((await fs.realpath(appdir)) === appdir);
    const hosted = message.hostedManifest;
    assert(
      hosted
        ? port === 3000
        : Number.isInteger(port) && port >= 55425 && port <= 55585,
    );
    assert.equal(settings.MAW3ADY_APP_ORIGIN, `http://127.0.0.1:${port}`);
    assert.deepEqual(
      Object.keys(settings).sort(),
      [
        "MAW3ADY_APP_ORIGIN",
        "MAW3ADY_AUTH_SECRET",
        "MAW3ADY_LOCAL_AUTH",
        "MAW3ADY_SUPABASE_ANON_KEY",
        "MAW3ADY_SUPABASE_URL",
        ...(hosted ? ["MAW3ADY_HOSTED_DEVELOPMENT"] : []),
        ...(message.booking === true
          ? ["MAW3ADY_SUPABASE_SERVICE_ROLE_KEY"]
          : []),
      ].sort(),
    );
    if (hosted) {
      assert.equal(hosted.purpose, "maw3ady-hosted-booking-acceptance");
      assert.equal(hosted.approved, true);
      assert.match(hosted.projectRef, /^[a-z]{20}$/);
      assert.notEqual(hosted.projectRef, persistentProject);
      assert(Date.now() < Date.parse(hosted.expiresAt));
      assert.equal(settings.MAW3ADY_LOCAL_AUTH, "false");
      assert.equal(settings.MAW3ADY_HOSTED_DEVELOPMENT, "true");
      assert.equal(
        settings.MAW3ADY_SUPABASE_URL,
        `https://${hosted.projectRef}.supabase.co`,
      );
      for (const [name, key] of [
        ["MAW3ADY_SUPABASE_ANON_KEY", "publishableKeySha256"],
        ["MAW3ADY_SUPABASE_SERVICE_ROLE_KEY", "secretKeySha256"],
      ])
        assert.equal(
          createHash("sha256").update(settings[name]).digest("hex"),
          hosted[key],
        );
    } else assert.equal(settings.MAW3ADY_LOCAL_AUTH, "true");
    if (message.booking === true && !hosted) {
      const target = new URL(settings.MAW3ADY_SUPABASE_URL);
      assert.equal(target.protocol, "http:");
      assert.equal(target.hostname, "127.0.0.1");
      assert(Number(target.port) >= 55421 && Number(target.port) <= 55581);
      assert.equal(
        JSON.parse(
          Buffer.from(
            settings.MAW3ADY_SUPABASE_SERVICE_ROLE_KEY.split(".")[1],
            "base64url",
          ),
        ).role,
        "service_role",
      );
    }
    assert(
      !Object.keys(config.env || {}).length,
      "Build-time environment injection is forbidden",
    );
    assert.equal(config.distDir, ".next");
    assert(
      !(await fs.readdir(appdir)).some((file) => /^\.env(?:\.|$)/i.test(file)),
    );
    Object.assign(process.env, settings);
    const { default: next } = await import("next");
    application = next({
      dev: false,
      dir: appdir,
      hostname: "127.0.0.1",
      port,
      conf: config,
    });
    await application.prepare();
    const handler = application.getRequestHandler();
    const transportSockets = new WeakMap();
    server = http.createServer((request, response) => {
      const observation = transportSockets.get(request.socket);
      if (observation) {
        observation.request = request;
        observation.requestStarted = performance.now();
      }
      if (hosted && Date.now() >= Date.parse(hosted.expiresAt)) {
        response.writeHead(503, { "Cache-Control": "no-store" });
        response.end("Acceptance window ended.");
        return;
      }
      void handler(request, response).catch(() => {
        if (!response.headersSent)
          response.writeHead(500, { "Cache-Control": "no-store" });
        response.end("Request failed.");
        process.send?.({ type: "request-error", nonce });
      });
    });
    server.on("connection", (socket) => {
      transportSockets.set(socket, { started: performance.now() });
    });
    // Observe Node's default client-error handling without installing a listener
    // that would replace its response. Never serialize headers, URLs or bodies.
    const emit = server.emit;
    server.emit = function (event, ...args) {
      if (event === "clientError") {
        const [error, socket] = args,
          observation = transportSockets.get(socket),
          request = observation?.request;
        process.send?.({
          type: "transport-error",
          nonce,
          code: /^[A-Z_0-9]+$/.test(error?.code ?? "") ? error.code : "unknown",
          socketAgeMs: observation
            ? Math.round(performance.now() - observation.started)
            : null,
          requestAgeMs: observation?.requestStarted
            ? Math.round(performance.now() - observation.requestStarted)
            : null,
          requestComplete: request?.complete ?? null,
          forwarded: Boolean(request?.headers["x-action-forwarded"]),
        });
      }
      return emit.call(this, event, ...args);
    };
    // Keep the harness transport outside the application's 30-second budget
    // and the probe's 35-second watchdog. Otherwise Node can emit its own 408
    // before the forwarded application deadline response finishes.
    server.requestTimeout = 40_000;
    server.headersTimeout = 40_000;
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen({ host: "127.0.0.1", port, exclusive: true }, resolve);
    });
    process.send({ type: "ready", nonce, pid: process.pid });
    if (hosted)
      setTimeout(
        () => void stop(),
        Math.max(1, Date.parse(hosted.expiresAt) - Date.now()),
      ).unref();
    process.on("message", (command) => {
      if (command?.type === "stop" && command.nonce === nonce) void stop();
    });
  } catch {
    process.send?.({ type: "startup-error", nonce });
    await stop();
  }
});
