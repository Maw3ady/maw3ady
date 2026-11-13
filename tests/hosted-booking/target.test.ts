import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import {
  authorizeHostedTarget,
  assertHostedOptions,
  assertHostedTarget,
  guardedConnect,
  guardedHostedFetch,
  hostedRequest,
  databaseOptions,
  persistentProject,
  isolatedProject,
  assertHostedConnect,
} from "../../scripts/hosted-booking-target.mjs";

const ref = isolatedProject;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
function fixture() {
  const now = Date.now();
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
    projectName: "maw3ady-booking-acceptance-20261112",
    region: "eu-west-1",
    kind: "fresh-project",
    nonce: "a".repeat(48),
    createdAt: new Date(now - 1000).toISOString(),
    expiresAt: new Date(now + 3600000).toISOString(),
    operations: ["migrate", "fixtures", "application", "storage-cleanup"],
    publishableKeySha256: hash(credentials.publishableKey),
    secretKeySha256: hash(credentials.secretKey),
    databaseHost: `db.${ref}.supabase.co`,
    databaseUser: "postgres",
  };
  return { manifest, credentials };
}
describe("isolated hosted target boundary", () => {
  it("retains asynchronous SQL failures without crashing or replaying queries", async () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    const client = Object.assign(new EventEmitter(), {
      connect: vi.fn().mockResolvedValue(undefined),
      query: vi.fn().mockResolvedValue({ rows: [] }),
    });
    const query = client.query;
    const connect = guardedConnect(target, () => client);
    await connect();
    expect(() =>
      client.emit(
        "error",
        Object.assign(new Error("private provider payload"), { code: "08006" }),
      ),
    ).not.toThrow();
    expect(connect.failures()).toEqual([
      {
        code: "08006",
        message: "Hosted SQL connection failed outside a query",
      },
    ]);
    expect(() => connect.assertHealthy()).toThrow(
      "Hosted SQL connection failure retained",
    );
    expect(query).not.toHaveBeenCalled();
    expect(JSON.stringify(connect.failures())).not.toContain(
      "private provider",
    );
  });
  it("permits manual redirect inspection while preventing automatic or cross-target following", async () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    const transport = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 303,
        headers: { location: `https://${persistentProject}.supabase.co` },
      }),
    );
    const guarded = guardedHostedFetch(target, transport);
    const response = await guarded(target.appUrl, { redirect: "manual" });
    expect(response.status).toBe(303);
    expect(transport.mock.calls[0][1].redirect).toBe("manual");
    expect(() => guarded(response.headers.get("location")!)).toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
    await guarded(new Request(target.apiUrl, { redirect: "manual" }));
    expect(transport.mock.calls[1][1].redirect).toBe("manual");
    await guarded(target.apiUrl);
    await guarded(target.apiUrl, { redirect: "follow" });
    expect(
      transport.mock.calls
        .slice(2)
        .every((call) => call[1].redirect === "error"),
    ).toBe(true);
  });
  it("binds each connector to its capability and redacts malformed credential input", () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    const connect = guardedConnect(target, vi.fn());
    expect(() => assertHostedConnect(target, connect)).not.toThrow();
    expect(() => assertHostedConnect(target, vi.fn())).toThrow();
    const other = authorizeHostedTarget(f.manifest, f.credentials);
    expect(() => assertHostedConnect(other, connect)).toThrow();
    f.credentials.databaseUrl = "invalid://fictional-password@broken[";
    try {
      authorizeHostedTarget(f.manifest, f.credentials);
      throw new Error("must reject");
    } catch (error) {
      expect(String(error)).not.toContain("fictional-password");
    }
  });
  it("accepts exact approved target and requires verified TLS with stable sessions", () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    expect(databaseOptions(target).ssl).toEqual({ rejectUnauthorized: true });
    expect(databaseOptions(target).port).toBe(5432);
    expect(assertHostedTarget(target, "migrate")).toBe(target);
  });
  it.each(["manifest", "api", "database"])(
    "rejects the persistent target in %s before any connection or request",
    async (where) => {
      const f = fixture();
      if (where === "manifest") f.manifest.projectRef = persistentProject;
      if (where === "api")
        f.credentials.apiUrl = `https://${persistentProject}.supabase.co`;
      if (where === "database")
        f.credentials.databaseUrl = `postgresql://postgres:fictional@db.${persistentProject}.supabase.co:5432/postgres`;
      const connect = vi.fn(),
        request = vi.fn();
      await expect(async () => {
        const t = authorizeHostedTarget(f.manifest, f.credentials);
        await guardedConnect(t, connect)();
        await hostedRequest(
          t,
          "/auth/v1/admin/users",
          { method: "POST" },
          request,
        );
      }).rejects.toThrow();
      expect(connect).not.toHaveBeenCalled();
      expect(request).not.toHaveBeenCalled();
    },
  );
  it.each(["approval", "expiry", "key", "pooler", "query", "host", "org"])(
    "rejects an altered %s",
    (change) => {
      const f = fixture();
      if (change === "approval") f.manifest.approved = false;
      if (change === "expiry") f.manifest.expiresAt = new Date(0).toISOString();
      if (change === "key") f.credentials.secretKey += "different";
      if (change === "pooler")
        f.credentials.databaseUrl = f.credentials.databaseUrl.replace(
          ":5432",
          ":6543",
        );
      if (change === "query")
        f.credentials.databaseUrl += "?host=db.other.supabase.co";
      if (change === "host")
        f.credentials.databaseUrl = f.credentials.databaseUrl.replace(
          `db.${ref}`,
          "db.other",
        );
      if (change === "org") f.manifest.organizationId = "different";
      expect(() => authorizeHostedTarget(f.manifest, f.credentials)).toThrow();
    },
  );
  it("refuses forged capabilities for every mutating entry operation", async () => {
    for (const operation of [
      "migrate",
      "fixtures",
      "application",
      "storage-cleanup",
    ])
      expect(() => assertHostedTarget({ ...fixture() }, operation)).toThrow();
    const request = vi.fn();
    await expect(
      hostedRequest({}, "/auth/v1/admin/users", { method: "POST" }, request),
    ).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects credential or URL substitution after authorization", () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    const options = {
      hostedTarget: target,
      apiUrl: target.apiUrl,
      appUrl: target.appUrl,
      anonKey: f.credentials.publishableKey,
    };
    expect(assertHostedOptions(options)).toBe(target);
    expect(() =>
      assertHostedOptions({
        ...options,
        apiUrl: `https://${persistentProject}.supabase.co`,
      }),
    ).toThrow();
    expect(() =>
      assertHostedOptions({ ...options, serviceRoleKey: "different" }),
    ).toThrow();
  });
  it("rejects redirects and absolute cross-target requests", async () => {
    const f = fixture(),
      target = authorizeHostedTarget(f.manifest, f.credentials);
    const request = vi.fn().mockResolvedValue({ status: 200 });
    await expect(
      hostedRequest(
        target,
        `//${persistentProject}.supabase.co/auth/v1/admin/users`,
        {},
        request,
      ),
    ).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
    await hostedRequest(target, "/auth/v1/settings", {}, request);
    expect(request.mock.calls[0][1].redirect).toBe("error");
  });
});
