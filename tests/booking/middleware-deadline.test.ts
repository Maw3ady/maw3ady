import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { selectWorkerForForwarding } from "next/dist/server/app-render/action-utils";
import type { CookieMethodsServer } from "@supabase/ssr";
import type { AuthConfig } from "@/lib/auth/config";
import type { AuthCookieKind } from "@/lib/auth/contracts";

const mocked = vi.hoisted(() => ({ client: vi.fn(), body: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/config", async (original) => ({
  ...(await original<typeof import("@/lib/auth/config")>()),
  authConfig: () => ({
    origin: "https://fictional.test",
    supabaseUrl: "https://provider.invalid",
    anonKey: "fictional-public",
    secret: "fictional-private",
    secure: false,
  }),
}));
vi.mock("@/lib/auth/client", async (original) => ({
  ...(await original<typeof import("@/lib/auth/client")>()),
  authClient: mocked.client,
}));
vi.mock("@/lib/booking/middleware-body", async (original) => ({
  ...(await original<typeof import("@/lib/booking/middleware-body")>()),
  checkBookingActionBody: mocked.body,
}));
import { config as middlewareConfig, middleware } from "../../middleware";
import { authWithinDeadline } from "@/lib/auth/client";
import { bookingActionBodyLimit } from "@/lib/booking/middleware-body";
import { hoursCookieToken } from "@/lib/owner-hours/read-identity";

function request(path = "/dashboard/resources", twoCookies = false) {
  return new NextRequest(`https://fictional.test${path}`, {
    method: "POST",
    headers: {
      Origin: "https://fictional.test",
      Cookie: `maw3ady-csrf=${"a".repeat(64)}; maw3ady-session=fictional-expired${twoCookies ? "; maw3ady-recovery=fictional-recovery" : ""}`,
    },
    body: "{}",
  });
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-02T00:00:00Z"));
  vi.spyOn(AbortSignal, "timeout").mockImplementation((milliseconds) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), milliseconds);
    return controller.signal;
  });
  mocked.client.mockReset();
  mocked.body.mockReset();
  mocked.body.mockResolvedValue("ok");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("complete booking middleware deadline", () => {
  it.each(["/", "/account"])(
    "ends an incomplete forwarded action at the initial 30-second body deadline on %s",
    async (path) => {
      mocked.body.mockImplementation(
        (_request: Request, _limit: number, signal: AbortSignal) =>
          new Promise((resolve) => {
            signal.addEventListener("abort", () => resolve("timeout"), {
              once: true,
            });
          }),
      );
      const incoming = request(path);
      incoming.headers.set("next-action", "fictional-action");
      incoming.headers.set(
        "x-maw3ady-booking-deadline",
        String(Date.now() + 90000),
      );
      const result = middleware(incoming);
      await vi.advanceTimersByTimeAsync(30000);
      expect((await result).status).toBe(503);
      expect(mocked.body.mock.calls[0][1]).toBe(1024 * 1024);
      expect(mocked.client).not.toHaveBeenCalled();
    },
  );
  it.each([true, false])(
    "removes retired request cookies when provider refresh changes chunk layout (split=%s)",
    async (split) => {
      const base = "maw3ady-session",
        token = "fictional.updated.signature",
        value = `base64-${Buffer.from(JSON.stringify({ access_token: token })).toString("base64url")}`,
        removed = split ? [base] : [`${base}.0`, `${base}.1`],
        fresh = split
          ? [
              { name: `${base}.0`, value: value.slice(0, 20) },
              { name: `${base}.1`, value: value.slice(20) },
            ]
          : [{ name: base, value }];
      const incoming = request("/api/booking/receipt");
      incoming.cookies.delete(base);
      for (const name of removed) incoming.cookies.set(name, "old");
      mocked.client.mockImplementation(
        (
          _config: AuthConfig,
          _kind: AuthCookieKind,
          jar: CookieMethodsServer,
        ) => ({
          auth: {
            getUser: async () => {
              await jar.setAll?.(
                [
                  ...removed.map((name) => ({
                    name,
                    value: "",
                    options: { maxAge: 0 },
                  })),
                  ...fresh.map((cookie) => ({
                    ...cookie,
                    options: { maxAge: 3600 },
                  })),
                ],
                {},
              );
              return { error: null };
            },
          },
        }),
      );
      const response = await middleware(incoming);
      expect(response.status).toBe(200);
      for (const name of removed) {
        expect(incoming.cookies.has(name)).toBe(false);
        expect(response.cookies.get(name)?.maxAge).toBe(0);
      }
      expect(hoursCookieToken(incoming.cookies.getAll(), base)).toBe(token);
    },
  );
  it.each([
    ["/api/booking/availability", { error: { code: "csrf" } }],
    ["/api/booking/receipt", { status: "error", code: "csrf" }],
    ["/api/booking/receipt/abandon", { status: "error", code: "csrf" }],
  ])(
    "preserves the JSON denial contract for foreign-origin %s before Auth or body work",
    async (path, body) => {
      const incoming = request(String(path));
      incoming.headers.set("origin", "https://untrusted.invalid");
      const response = await middleware(incoming);
      expect(response.status).toBe(403);
      expect(response.headers.get("content-type")).toContain(
        "application/json",
      );
      expect(await response.json()).toEqual(body);
      expect(response.headers.get("cache-control")).toContain("no-store");
      expect(mocked.client).not.toHaveBeenCalled();
      expect(mocked.body).not.toHaveBeenCalled();
    },
  );
  it("preserves the existing text denial for Server Actions", async () => {
    const incoming = request("/api/booking/availability");
    incoming.headers.set("origin", "https://untrusted.invalid");
    incoming.headers.set("next-action", "fictional-action");
    const response = await middleware(incoming);
    expect(response.status).toBe(403);
    expect(response.headers.get("content-type")).not.toContain(
      "application/json",
    );
    expect(await response.text()).toContain(
      "This request could not be verified",
    );
    expect(mocked.client).not.toHaveBeenCalled();
  });
  it("matches a known action sent to another page without expanding ordinary legacy matching", () => {
    const config = middlewareConfig as Parameters<
      typeof unstable_doesMiddlewareMatch
    >[0]["config"];
    for (const path of ["/", "/previously-unmatched-page"]) {
      expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(false);
      expect(
        unstable_doesMiddlewareMatch({
          config,
          url: path,
          headers: { "next-action": "fictional-action" },
        }),
      ).toBe(true);
    }
  });
  it("recognizes the actual pinned Next public action worker paths before parsing", () => {
    for (const worker of [
      "app/[citySlug]/[shopSlug]/page",
      "app/[citySlug]/[shopSlug]/book/page",
    ]) {
      const target = selectWorkerForForwarding("fictional-action", "/account", {
        encryptionKey: "unused-fictional-manifest-key",
        node: {
          "fictional-action": {
            workers: { [worker]: { moduleId: "fixture", async: true } },
            layer: { [worker]: "action-browser" },
          },
        },
        edge: {},
      });
      expect(target).toBeDefined();
      const forwarded = new NextRequest(`https://fictional.test${target}`);
      expect(bookingActionBodyLimit(forwarded.nextUrl.pathname)).toBe(8192);
    }
  });
  it("bounds a Next-Action sent to a legacy page while retaining Next's default outer body cap", async () => {
    mocked.client.mockImplementation(() => ({
      auth: { getUser: () => new Promise(() => {}) },
    }));
    const incoming = request("/account", true);
    incoming.headers.set("next-action", "fictional-action");
    const result = middleware(incoming);
    await vi.advanceTimersByTimeAsync(30000);
    expect((await result).status).toBe(503);
    expect(mocked.client).toHaveBeenCalledTimes(1);
    expect(mocked.body.mock.calls[0][1]).toBe(1024 * 1024);
  });
  it("does not bypass the guard for a public action whose slug begins with api", async () => {
    mocked.client.mockImplementation(() => ({
      auth: { getUser: async () => ({ error: null }) },
    }));
    mocked.body.mockResolvedValue("too_large");
    const incoming = request("/api/anything/book");
    incoming.headers.set("next-action", "fictional-action");
    incoming.headers.set(
      "x-maw3ady-booking-deadline",
      String(Date.now() + 90000),
    );
    const response = await middleware(incoming);
    expect(response.status).toBe(413);
    expect(mocked.body.mock.calls[0][1]).toBe(8192);
    expect(mocked.client).not.toHaveBeenCalled();
    expect(incoming.headers.get("x-maw3ady-booking-deadline")).toBe(
      String(Date.now() + 30000),
    );
  });
  it("preserves the original absolute deadline through a second forwarding invocation", async () => {
    mocked.client.mockImplementation(() => ({
      auth: {
        getUser: () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ error: null }), 25000),
          ),
      },
    }));
    const initial = request("/account");
    initial.headers.set("next-action", "fictional-action");
    const first = middleware(initial);
    await vi.advanceTimersByTimeAsync(25000);
    expect((await first).status).toBe(200);
    const forwarded = request("/[citySlug]/[shopSlug]/book");
    forwarded.headers.set("next-action", "fictional-action");
    forwarded.headers.set(
      "x-maw3ady-booking-deadline",
      initial.headers.get("x-maw3ady-booking-deadline")!,
    );
    const second = middleware(forwarded);
    await vi.advanceTimersByTimeAsync(5000);
    expect((await second).status).toBe(503);
    expect(forwarded.headers.get("x-maw3ady-booking-deadline")).toBe(
      initial.headers.get("x-maw3ady-booking-deadline"),
    );
    expect(mocked.body.mock.calls.map((call) => call[1])).toEqual([
      1024 * 1024,
      8192,
    ]);
    await vi.advanceTimersByTimeAsync(25000);
  });
  it("allows an inherited deadline only to shorten the budget and rejects an already expired one", async () => {
    mocked.client.mockImplementation(() => ({
      auth: { getUser: () => new Promise(() => {}) },
    }));
    const now = Date.now();
    const expired = request();
    expired.headers.set("x-maw3ady-booking-deadline", String(now - 1));
    expect((await middleware(expired)).status).toBe(503);
    expect(mocked.client).not.toHaveBeenCalled();
    const earlier = request("/account");
    earlier.headers.set("next-action", "fictional-action");
    earlier.headers.set("x-maw3ady-booking-deadline", String(now + 1200));
    const short = middleware(earlier);
    await vi.advanceTimersByTimeAsync(1200);
    expect((await short).status).toBe(503);
    for (const value of [String(Date.now() + 90000), "invalid-deadline"]) {
      const attemptedExtension = request();
      attemptedExtension.headers.set("x-maw3ady-booking-deadline", value);
      const started = Date.now();
      const result = middleware(attemptedExtension);
      expect(attemptedExtension.headers.get("x-maw3ady-booking-deadline")).toBe(
        String(started + 30000),
      );
      await vi.advanceTimersByTimeAsync(30000);
      expect((await result).status).toBe(503);
    }
  });
  it("includes slow valid body time and cannot await SDK retry sleep past 30 seconds", async () => {
    const incoming = request("/dashboard/resources", true);
    mocked.body.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve("ok"), 25000)),
    );
    mocked.client.mockImplementation(
      (
        _config: AuthConfig,
        _kind: AuthCookieKind,
        jar: CookieMethodsServer,
      ) => ({
        auth: {
          getUser: () =>
            new Promise((resolve) =>
              setTimeout(() => {
                void jar.setAll?.(
                  [
                    {
                      name: "maw3ady-session",
                      value: "late-refresh",
                      options: {},
                    },
                  ],
                  {},
                );
                resolve({ error: null });
              }, 25000),
            ),
        },
      }),
    );
    let settled = false;
    const result = middleware(incoming).then((value) => {
      settled = true;
      return value;
    });
    await vi.advanceTimersByTimeAsync(29999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const response = await result;
    expect(response.status).toBe(503);
    expect(mocked.client).toHaveBeenCalledTimes(1);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.cookies.getAll()).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(25000);
    expect(incoming.cookies.get("maw3ady-session")?.value).toBe(
      "fictional-expired",
    );
    expect(response.cookies.getAll()).toHaveLength(0);
  });
  it("shares the remaining deadline across session and recovery provider work", async () => {
    mocked.client.mockImplementation(() => ({
      auth: {
        getUser: () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ error: null }), 25000),
          ),
      },
    }));
    const result = middleware(request("/api/booking/receipt", true));
    await vi.advanceTimersByTimeAsync(30000);
    expect((await result).status).toBe(503);
    expect(mocked.client).toHaveBeenCalledTimes(2);
    expect(mocked.body).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(30000);
  });
  it("retains successful refresh cookies on request and response before the deadline", async () => {
    mocked.client.mockImplementation(
      (
        _config: AuthConfig,
        _kind: AuthCookieKind,
        jar: CookieMethodsServer,
      ) => ({
        auth: {
          getUser: async () => {
            await jar.setAll?.(
              [
                {
                  name: "maw3ady-session",
                  value: "refreshed-before-deadline",
                  options: {},
                },
              ],
              {},
            );
            return { error: null };
          },
        },
      }),
    );
    const incoming = request("/fictional-town/fictional-shop/book"),
      response = await middleware(incoming);
    expect(response.status).toBe(200);
    expect(incoming.cookies.get("maw3ady-session")?.value).toBe(
      "refreshed-before-deadline",
    );
    expect(response.cookies.get("maw3ady-session")?.value).toBe(
      "refreshed-before-deadline",
    );
    expect(mocked.client.mock.calls[0][3]).toBeInstanceOf(AbortSignal);
  });
  it("preserves unrelated auth middleware behavior and its existing provider timeout", async () => {
    mocked.client.mockImplementation(() => ({
      auth: {
        getUser: () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ error: null }), 31000),
          ),
      },
    }));
    const result = middleware(request("/dashboard/services"));
    await vi.advanceTimersByTimeAsync(31000);
    expect((await result).status).toBe(200);
    expect(mocked.client.mock.calls[0][3]).toBeUndefined();
    expect(mocked.body).not.toHaveBeenCalled();
  });
  it("does not start SDK work for an already expired deadline and handles late rejection", async () => {
    const control = new AbortController(),
      operation = vi.fn(async () => "unused");
    control.abort();
    await expect(authWithinDeadline(operation, control.signal)).rejects.toThrow(
      "deadline",
    );
    expect(operation).not.toHaveBeenCalled();
    const later = new AbortController();
    let rejectSdk: (error: Error) => void = () => {};
    const bounded = authWithinDeadline(
      () =>
        new Promise((_resolve, reject) => {
          rejectSdk = reject;
        }),
      later.signal,
    );
    const rejection = expect(bounded).rejects.toThrow("deadline");
    await Promise.resolve();
    later.abort();
    await rejection;
    rejectSdk(new Error("late provider rejection"));
    await Promise.resolve();
  });
});
