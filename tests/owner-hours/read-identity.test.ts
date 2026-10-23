import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  hoursCookieToken,
  verifiedHoursReadIdentity,
} from "@/lib/owner-hours/read-identity";

const base = "maw3ady-session";
const token = "offline.synthetic.token";
const config = {
  supabaseUrl: "http://offline.invalid",
  anonKey: "offline-public-key",
};
const cookie = (value: unknown) => ({
  name: base,
  value: "base64-" + Buffer.from(JSON.stringify(value)).toString("base64url"),
});
const user = {
  id: "d5100e69-33ca-42b1-8f31-3c37a478aaf3",
  email: "offline@example.test",
  email_confirmed_at: "2026-10-22T00:00:00Z",
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("accepts canonical session chunks but rejects ambiguity, gaps, excess size and malformed bearers", () => {
  const stored = cookie({
    access_token: token,
    user: { role: "admin" },
    expires_at: 0,
  });
  expect(hoursCookieToken([stored], base)).toBe(token);
  const chunks = [
    { name: base + ".0", value: stored.value.slice(0, 20) },
    { name: base + ".1", value: stored.value.slice(20) },
  ];
  expect(hoursCookieToken([...chunks].reverse(), base)).toBe(token);
  for (const invalid of [
    [],
    [stored, stored],
    [stored, ...chunks],
    [chunks[1]],
    [{ ...chunks[0], name: base + ".00" }],
    [cookie({ access_token: "bad\r\nheader" })],
    [{ name: base, value: "x".repeat(32769) }],
    [{ name: base, value: "base64-!" }],
  ])
    expect(hoursCookieToken(invalid, base)).toBeNull();
  expect(hoursCookieToken([stored], "__Host-" + base)).toBeNull();
});

it("uses one provider-verified bearer across the SDK refresh margin without refresh or cookie storage", async () => {
  let time = Date.parse("2026-10-22T12:00:00Z");
  vi.spyOn(Date, "now").mockImplementation(() => time);
  vi.stubGlobal(
    "WebSocket",
    class {
      constructor() {
        throw new Error("Offline test cannot connect");
      }
    },
  );
  const requests: {
    path: string;
    authorization: string | null;
    cache: RequestCache | undefined;
    redirect: RequestRedirect | undefined;
  }[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url,
      );
      requests.push({
        path: url.pathname,
        authorization: new Headers(init?.headers).get("authorization"),
        cache: init?.cache,
        redirect: init?.redirect,
      });
      if (url.pathname === "/auth/v1/user") return Response.json(user);
      expect(url.pathname).toBe("/rest/v1/rpc/owner_shop_hours");
      return Response.json({ fixture: "successful unchanged-token read" });
    },
  );
  const identity = await verifiedHoursReadIdentity(
    config,
    [
      cookie({
        access_token: token,
        expires_at: time / 1000 + 91,
        refresh_token: "never-used",
        user: { id: "forged" },
      }),
    ],
    base,
  );
  expect(identity?.user.id).toBe(user.id);
  time += 2000;
  const result = await identity!.client.rpc("owner_shop_hours", {
    shop_id: user.id,
  });
  expect(result.error).toBeNull();
  expect(result.data).toEqual({ fixture: "successful unchanged-token read" });
  expect(requests.map((r) => r.path)).toEqual([
    "/auth/v1/user",
    "/rest/v1/rpc/owner_shop_hours",
  ]);
  expect(
    requests.every(
      (r) =>
        r.authorization === `Bearer ${token}` &&
        r.cache === "no-store" &&
        r.redirect === "error",
    ),
  ).toBe(true);
});

it("fails closed on rejected, unconfirmed or malformed provider identities without trusting cookie metadata", async () => {
  const stored = [cookie({ access_token: token, user })];
  for (const response of [
    Response.json({ error: "revoked" }, { status: 401 }),
    Response.json({ ...user, email_confirmed_at: null }),
    Response.json({ ...user, id: "invalid" }),
    Response.json({}),
  ]) {
    const fetcher = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetcher);
    expect(await verifiedHoursReadIdentity(config, stored, base)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  }
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new Error("provider unavailable")),
  );
  expect(await verifiedHoursReadIdentity(config, stored, base)).toBeNull();
});
