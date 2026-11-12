// Only the owning harness may initialize this foreground child through IPC.
// stdout/stderr are captured in memory by the parent and never persisted raw.
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";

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
    assert(Number.isInteger(port) && port >= 55425 && port <= 55585);
    assert.equal(settings.MAW3ADY_APP_ORIGIN, `http://127.0.0.1:${port}`);
    assert.deepEqual(
      Object.keys(settings).sort(),
      [
        "MAW3ADY_APP_ORIGIN",
        "MAW3ADY_AUTH_SECRET",
        "MAW3ADY_LOCAL_AUTH",
        "MAW3ADY_SUPABASE_ANON_KEY",
        "MAW3ADY_SUPABASE_URL",
        ...(message.booking === true
          ? ["MAW3ADY_SUPABASE_SERVICE_ROLE_KEY"]
          : []),
      ].sort(),
    );
    assert.equal(settings.MAW3ADY_LOCAL_AUTH, "true");
    if (message.booking === true) {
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
    server = http.createServer((request, response) => {
      void handler(request, response).catch(() => {
        if (!response.headersSent)
          response.writeHead(500, { "Cache-Control": "no-store" });
        response.end("Request failed.");
        process.send?.({ type: "request-error", nonce });
      });
    });
    server.requestTimeout = 30_000;
    server.headersTimeout = 15_000;
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen({ host: "127.0.0.1", port, exclusive: true }, resolve);
    });
    process.send({ type: "ready", nonce, pid: process.pid });
    process.on("message", (command) => {
      if (command?.type === "stop" && command.nonce === nonce) void stop();
    });
  } catch {
    process.send?.({ type: "startup-error", nonce });
    await stop();
  }
});
