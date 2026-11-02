import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  bearer: vi.fn(),
  csrf: vi.fn(),
  proof: vi.fn(),
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: "csrf" }), getAll: () => [] }),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://localhost",
    supabaseUrl: "http://disposable.invalid",
    anonKey: "fictional",
  }),
  cookieName: () => "csrf",
}));
vi.mock("@/lib/auth/policy", () => ({ validCsrf: mocks.csrf }));
vi.mock("@/lib/availability/identity", () => ({ previewBearer: mocks.bearer }));
vi.mock("@/lib/availability/calendar", () => ({ calendarProof: mocks.proof }));
import { POST } from "@/app/api/owner/schedule-fit/route";
import { PreviewFailure, errorStatus } from "@/lib/availability/policy";
const input = {
  shop_id: "10000000-0000-4000-8000-000000000001",
  service_id: "10000000-0000-4000-8000-000000000002",
  staff_id: null,
  local_date: "2026-11-02",
};
function request(body = JSON.stringify(input)) {
  return new Request("http://localhost/api/owner/schedule-fit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}
function setup() {
  mocks.csrf.mockReturnValue(true);
  mocks.bearer.mockResolvedValue("genuine-session-placeholder");
  mocks.proof.mockResolvedValue("a".repeat(64));
}
async function denied(response: Response, code: keyof typeof errorStatus) {
  expect(response.status).toBe(errorStatus[code]);
  expect(await response.json()).toEqual({ error: { code } });
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("etag")).toBeNull();
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it("maps exact database failures and malformed upstream responses without leaking bodies", async () => {
  setup();
  for (const [code, status] of Object.entries(errorStatus)) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: { code } }, { status })),
    );
    await denied(await POST(request()), code as keyof typeof errorStatus);
  }
  for (const body of [
    "",
    "<html>private upstream detail</html>",
    JSON.stringify({ candidates: [], reason: "private" }),
  ]) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(body, { status: 502 })),
    );
    await denied(await POST(request()), "preview_unavailable");
  }
});
it("enforces request/response bytes, provider errors, and unavailable timezone", async () => {
  setup();
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await denied(await POST(request(" ".repeat(1025))), "request_too_large");
  expect(fetcher).not.toHaveBeenCalled();
  mocks.bearer.mockRejectedValueOnce(
    new PreviewFailure("authentication_required"),
  );
  await denied(await POST(request()), "authentication_required");
  mocks.bearer.mockRejectedValueOnce(new PreviewFailure("preview_unavailable"));
  await denied(await POST(request()), "preview_unavailable");
  mocks.proof.mockRejectedValueOnce(new Error("zone data unavailable"));
  await denied(await POST(request()), "timezone_unavailable");
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValue(new Response(" ".repeat(1048577)));
  await denied(await POST(request()), "preview_limit_exceeded");
});
it("starts a 30-second deadline before reading and cancels a stalled input reader", async () => {
  setup();
  const timer = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(timer.signal);
  let cancelled = false;
  const body = new ReadableStream({
    cancel() {
      cancelled = true;
    },
  });
  const req = new Request("http://localhost/api/owner/schedule-fit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    duplex: "half",
  } as RequestInit);
  const result = POST(req);
  await Promise.resolve();
  await Promise.resolve();
  timer.abort();
  await denied(await result, "preview_unavailable");
  expect(timeout).toHaveBeenCalledWith(30000);
  expect(cancelled).toBe(true);
  expect(mocks.bearer).not.toHaveBeenCalled();
});
it("the same total deadline cancels a stalled provider leg before computation or RPC", async () => {
  setup();
  const timer = new AbortController();
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(timer.signal);
  let providerSignal: AbortSignal | undefined;
  mocks.bearer.mockImplementationOnce(
    (_config, _cookies, signal: AbortSignal) => {
      providerSignal = signal;
      return new Promise((_resolve, reject) =>
        signal.addEventListener(
          "abort",
          () => reject(new PreviewFailure("preview_unavailable")),
          { once: true },
        ),
      );
    },
  );
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const result = POST(request());
  await vi.waitFor(() => expect(providerSignal).toBeDefined());
  timer.abort();
  await denied(await result, "preview_unavailable");
  expect(providerSignal?.aborted).toBe(true);
  expect(timeout).toHaveBeenCalledWith(30000);
  expect(mocks.proof).not.toHaveBeenCalled();
  expect(fetcher).not.toHaveBeenCalled();
});
