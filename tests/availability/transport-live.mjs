import assert from "node:assert/strict";
import { request } from "node:http";
import { randomBytes } from "node:crypto";
import { adminFixture } from "../admin/acceptance.mjs";
import { diagnostic } from "./fixtures.mjs";

export async function run(options) {
  const f = await adminFixture(options),
    checks = [];
  let pending, watchdog;
  try {
    const owner = await f.account(),
      csrf = randomBytes(32).toString("hex");
    const before = (
      await f.db.query("select count(*)::int n from public.audit_log")
    ).rows[0].n;
    const started = Date.now();
    const result = await new Promise((resolve, reject) => {
      const transportError = (error) =>
        error.code === "ECONNRESET"
          ? resolve({ transport: "ECONNRESET" })
          : reject(error);
      pending = request(
        new URL("/api/owner/schedule-fit", options.appUrl),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: options.appUrl,
            "X-CSRF-Token": csrf,
            Cookie: `maw3ady-csrf=${csrf}; maw3ady-session=base64-${Buffer.from(JSON.stringify(owner.session)).toString("base64url")}`,
          },
        },
        (response) => {
          let body = "";
          response.on("error", transportError);
          response.on("aborted", () => resolve({ transport: "ECONNRESET" }));
          response.setEncoding("utf8");
          response.on("data", (chunk) => {
            body += chunk;
            if (body.length > 1024)
              pending.destroy(Error("Unexpected oversized timeout response"));
          });
          response.on("end", () =>
            resolve({
              status: response.statusCode,
              cache: response.headers["cache-control"],
              body,
            }),
          );
        },
      );
      pending.on("error", transportError);
      // Absolute watchdog: socket inactivity alone is not a total bound.
      watchdog = setTimeout(() => {
        const error = Error("Absolute transport acceptance deadline exceeded");
        pending.destroy(error);
        reject(error);
      }, 38000);
      pending.setTimeout(38000, () =>
        pending.destroy(
          Error("Request deadline did not terminate incomplete body"),
        ),
      );
      // Deliberately no end(): genuine chunked body remains incomplete. No clock
      // substitution, proxy or provider fixture changes are involved.
      pending.write('{"shop_id":');
    });
    const elapsedMs = Date.now() - started;
    assert(
      elapsedMs >= 29000 && elapsedMs < 37000,
      "real total request deadline",
    );
    if (result.status) {
      assert.equal(result.status, 503);
      assert.deepEqual(JSON.parse(result.body), {
        error: { code: "preview_unavailable" },
      });
      assert(
        result.cache.includes("private") && result.cache.includes("no-store"),
      );
    } else assert.equal(result.transport, "ECONNRESET");
    assert.equal(
      (await f.db.query("select count(*)::int n from public.audit_log")).rows[0]
        .n,
      before,
    );
    checks.push(
      "actual 30-second incomplete-body deadline terminates transport with no application audit mutation",
    );
    console.log("Availability live transport: " + checks[0]);
    return {
      checks,
      elapsedMs,
      outcome: result.status
        ? { status: result.status, error: "preview_unavailable" }
        : { transport: result.transport },
      qualification:
        "An incomplete client request may be terminated at the transport layer; a delivered application response must use the exact503 envelope.",
    };
  } catch (error) {
    await diagnostic(
      options,
      "transport-live",
      "incomplete streamed request",
      checks,
      f,
      error,
    );
    throw error;
  } finally {
    clearTimeout(watchdog);
    pending?.destroy();
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
