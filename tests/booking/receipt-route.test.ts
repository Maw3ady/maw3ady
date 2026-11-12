import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined, getAll: () => [] }),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://fictional.invalid",
    supabaseUrl: "http://provider.invalid",
    anonKey: "fictional-public-key",
    secure: false,
  }),
  cookieName: () => "csrf",
}));
import { POST } from "@/app/api/booking/receipt/abandon/route";
import { receiptFailure } from "@/lib/booking-receipts/server";
import { BookingFailure } from "@/lib/booking/policy";

afterEach(() => vi.unstubAllGlobals());

it.each([
  ["{", 400, "invalid_request"],
  [JSON.stringify("x".repeat(4096)), 413, "request_too_large"],
])(
  "rejects abandon input before any provider request",
  async (body, status, code) => {
    const provider = vi.fn();
    vi.stubGlobal("fetch", provider);
    const response = await POST(
      new Request("http://fictional.invalid/api/booking/receipt/abandon", {
        method: "POST",
        body,
        headers: {
          "Content-Type": "application/json",
          "x-maw3ady-booking-deadline": String(Date.now() + 30000),
        },
      }),
    );
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ status: "error", code });
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(provider).not.toHaveBeenCalled();
  },
);

it("preserves explicit unknown outcomes and never exposes an unexpected error", async () => {
  const known = receiptFailure(
    new BookingFailure("temporarily_unavailable", true),
  );
  expect(known.status).toBe(503);
  expect(await known.json()).toEqual({
    status: "error",
    code: "temporarily_unavailable",
    uncertain: true,
  });
  const unexpected = receiptFailure(new Error("private provider diagnostic"));
  expect(await unexpected.text()).not.toContain("private provider diagnostic");
});
