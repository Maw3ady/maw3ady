import assert from "node:assert/strict";
import fs from "node:fs/promises";
import ts from "typescript";
import { adminFixture } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { approvedServiceShop } from "../services/api.mjs";
import { claims } from "./api.mjs";
import { hoursTables } from "./acceptance.mjs";

// Execute actual source modules without importing Next's request context. The
// only adapter supplied below is the same read-only cookie boundary as serverAuth.
async function sourceModules() {
  const modules = {};
  for (const [name, file] of [
    ["./config", "lib/auth/config.ts"],
    ["client", "lib/auth/client.ts"],
    ["read", "lib/owner-hours/read-identity.ts"],
  ]) {
    const code = ts
      .transpileModule(
        (await fs.readFile(file, "utf8")).replace('import "server-only";', ""),
        {
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        },
      )
      .outputText.replace(/from (["'])([^"']+)\1/g, (_m, _q, specifier) => {
        const url = modules[specifier] ?? import.meta.resolve(specifier);
        return "from " + JSON.stringify(url);
      });
    modules[name] =
      "data:text/javascript;base64," + Buffer.from(code).toString("base64");
  }
  return {
    old: await import(modules.client),
    current: await import(modules.read),
  };
}

export async function runOwnerHoursReadRefreshTests(options) {
  const f = await adminFixture(options);
  const originalFetch = globalThis.fetch,
    originalSocket = globalThis.WebSocket;
  const originalError = console.error;
  const expectedError = "Session refresh requires a writable request";
  const unexpected = [],
    requests = [];
  let expectedDiagnostics = 0,
    writes = 0,
    token,
    phase = "setup";
  const expected = (error) =>
    error instanceof Error && error.message === expectedError;
  const onUnhandled = (error) => {
    if (expected(error)) expectedDiagnostics++;
    else unexpected.push("Unexpected asynchronous SDK diagnostic");
  };
  const snapshot = async (shop) => {
    const result = {};
    for (const table of hoursTables)
      result[table] = (
        await f.db.query(
          `select to_jsonb(t) data from ${table} t where shop_id=$1 order by to_jsonb(t)::text`,
          [shop.id],
        )
      ).rows;
    result.audit = (
      await f.db.query(
        "select to_jsonb(t) data from public.audit_log t where entity_id=$1 order by to_jsonb(t)::text",
        [shop.id],
      )
    ).rows;
    return result;
  };
  try {
    const reviewer = await reviewActor(f);
    const actor = await f.account();
    const shop = await approvedServiceShop(f, reviewer, actor);
    // Fresh genuine password login gives a known full lifetime after setup.
    actor.session = await f.login(actor);
    token = actor.session.access_token;
    const claim = claims(actor.session);
    assert.equal(claim.sub, actor.id);
    assert(claim.amr.some((entry) => entry.method === "password"));
    const base = "maw3ady-session";
    const cookies = [
      {
        name: base,
        value:
          "base64-" +
          Buffer.from(JSON.stringify(actor.session)).toString("base64url"),
      },
    ];
    const config = {
      supabaseUrl: options.apiUrl,
      anonKey: options.anonKey,
      secure: false,
    };
    const remaining = () => claim.exp - Date.now() / 1000;
    const waitBelow = async (seconds) => {
      const deadline = Date.now() + 45000;
      while (remaining() > seconds && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 20));
      assert(
        remaining() <= seconds && remaining() > seconds - 1,
        "Observed real-clock margin",
      );
    };
    const modules = await sourceModules();
    assert(
      (await fs.readFile("lib/auth/server.ts", "utf8")).includes(
        'throw new Error("' + expectedError + '")',
      ),
    );
    globalThis.WebSocket = class {
      constructor() {
        throw Error("Read fixture must not open realtime transport");
      }
    };
    globalThis.fetch = async (input, init) => {
      const url = new URL(
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url,
      );
      assert.equal(
        url.origin,
        new URL(options.apiUrl).origin,
        "Owned provider only",
      );
      const response = await originalFetch(input, init);
      requests.push({
        phase,
        path: url.pathname,
        status: response.status,
        identicalBearer:
          new Headers(init?.headers).get("authorization") === `Bearer ${token}`,
      });
      if (url.pathname === "/auth/v1/token" && response.ok)
        f.remember(await response.clone().json());
      return response;
    };
    console.error = (...values) => {
      if (values.length === 1 && expected(values[0])) expectedDiagnostics++;
      else unexpected.push("Unexpected SDK console diagnostic");
    };
    process.on("unhandledRejection", onUnhandled);
    const before = await snapshot(shop);
    console.log(
      "Owner hours read refresh: waiting for genuine JWT to cross the installed SDK margin",
    );
    await waitBelow(92);
    phase = "original_reader_identity";
    const previous = modules.old.authClient(config, "session", {
      getAll: () => cookies,
      setAll: () => {
        writes++;
        throw Error(expectedError);
      },
    });
    const identity = await previous.auth.getUser();
    assert(
      !identity.error && identity.data.user?.id === actor.id,
      "Original identity verified before margin",
    );
    const identityRemaining = remaining();
    assert(identityRemaining > 90 && writes === 0);
    await waitBelow(89);
    const originalAt = new Date().toISOString();
    phase = "original_reader_rpc";
    const original = await previous.rpc("owner_shop_hours", {
      shop_id: shop.id,
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(
      original.status,
      0,
      "Original read failed before reaching RPC",
    );
    assert.equal(original.data, null);
    assert(
      original.error?.message.includes(expectedError),
      "Read-only refresh failure reproduced",
    );
    assert(writes > 0);
    assert(
      !requests.some((r) => r.phase === phase && r.path.startsWith("/rest/")),
    );
    assert(
      requests.some(
        (r) =>
          r.phase === phase && r.path === "/auth/v1/token" && r.status === 200,
      ),
    );
    assert(
      remaining() > 30 && remaining() < 90,
      "Original genuine JWT remains valid",
    );
    phase = "corrected_reader";
    const fixedAt = new Date().toISOString(),
      fixedRemaining = remaining(),
      oldWrites = writes;
    const corrected = await modules.current.verifiedHoursReadIdentity(
      config,
      cookies,
      base,
    );
    assert.equal(corrected?.user.id, actor.id);
    const result = await corrected.client.rpc("owner_shop_hours", {
      shop_id: shop.id,
    });
    assert.equal(result.status, 200);
    assert.equal(result.error, null);
    assert(result.data, "Corrected read returned the owner's week");
    const currentRequests = requests.filter((r) => r.phase === phase);
    assert.deepEqual(
      currentRequests.map((r) => r.path),
      ["/auth/v1/user", "/rest/v1/rpc/owner_shop_hours"],
    );
    assert(currentRequests.every((r) => r.identicalBearer && r.status === 200));
    assert.equal(writes, oldWrites);
    assert.deepEqual(
      await snapshot(shop),
      before,
      "No state, history, receipt or audit mutation from either read",
    );
    assert.deepEqual(unexpected, []);
    options.assertCleanDiagnostics(f.secrets);
    const checks = [
      "Genuine still-valid password session reproduces read-only proactive-refresh failure; corrected reader verifies and reads with identical bearer without refresh or writes",
    ];
    console.log(
      "Owner hours read refresh: genuine failure reproduced and corrected read passed",
    );
    return {
      at: new Date().toISOString(),
      checks,
      identityRemaining,
      originalAt,
      originalStatus: original.status,
      originalCookieWriteAttempts: oldWrites,
      fixedAt,
      fixedRemaining,
      fixedStatus: result.status,
      expectedDiagnostics,
      noSchedulingWrites: true,
      requests,
      historicalAttribution:
        "Reproduces a concrete matching mechanism; Run18/19 lack diagnostics to prove their cause",
    };
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.WebSocket = originalSocket;
    console.error = originalError;
    process.off("unhandledRejection", onUnhandled);
    await f.db.end();
  }
}
