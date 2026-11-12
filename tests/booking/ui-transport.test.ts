import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { boundedJson, providerError } from "@/lib/booking/transport";
import { bookingRpc } from "@/lib/booking/rpc";
import { receiptSchema } from "@/lib/booking/policy";
import { create, receipt } from "./ui-fixtures";
const config = {
  origin: "http://fictional.invalid",
  supabaseUrl: "http://fictional.invalid",
  anonKey: "fictional-public-key",
  secret: "fictional-unused",
  secure: false,
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("measures actual streamed bytes, rejects malformed UTF8 and cancels stalled readers", async () => {
  await expect(
    boundedJson(
      new Response('"éé"', { headers: { "content-length": "1" } }),
      new AbortController().signal,
      5,
    ),
  ).rejects.toMatchObject({ code: "request_too_large" });
  await expect(
    boundedJson(
      new Response(new Uint8Array([34, 255, 34])),
      new AbortController().signal,
      8,
    ),
  ).rejects.toMatchObject({ code: "invalid_request" });
  const timer = new AbortController(),
    cancelled = vi.fn();
  const result = boundedJson(
    new Response(new ReadableStream({ cancel: cancelled })),
    timer.signal,
    8,
  );
  timer.abort();
  await expect(result).rejects.toMatchObject({
    code: "temporarily_unavailable",
  });
  expect(cancelled).toHaveBeenCalledOnce();
});
it("uses exact provider SQLSTATE plus HTTP mapping without exposing provider detail", () => {
  expect(
    providerError(
      { code: "PT409", message: "slot_unavailable", detail: "private" },
      409,
    ),
  ).toBe("slot_unavailable");
  expect(
    providerError({ code: "23505", message: "slot_unavailable" }, 409),
  ).toBeNull();
  expect(
    providerError({ code: "PT409", message: "slot_unavailable" }, 500),
  ).toBeNull();
});
it("freezes mutations after unknown, oversized or malformed post-dispatch outcomes", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  for (const response of [
    new Response("<private upstream failure>", { status: 502 }),
    new Response(" ".repeat(1048577)),
    Response.json({ ...receipt, appointment_resources: [] }),
  ]) {
    fetcher.mockResolvedValueOnce(response);
    await expect(
      bookingRpc(
        config,
        "same.verified.token",
        "booking_command",
        create,
        receiptSchema,
        new AbortController().signal,
        { mutation: true },
      ),
    ).rejects.toMatchObject({
      code: "temporarily_unavailable",
      uncertain: true,
    });
  }
  fetcher.mockResolvedValueOnce(
    Response.json(
      { code: "PT409", message: "slot_unavailable" },
      { status: 409 },
    ),
  );
  await expect(
    bookingRpc(
      config,
      "same.verified.token",
      "booking_command",
      create,
      receiptSchema,
      new AbortController().signal,
      { mutation: true },
    ),
  ).rejects.toMatchObject({ code: "slot_unavailable", uncertain: false });
});
it("sends the identical bearer, input JSON and actual shared cancellation signal once", async () => {
  const signal = new AbortController().signal,
    fetcher = vi.fn().mockResolvedValue(Response.json(receipt));
  vi.stubGlobal("fetch", fetcher);
  expect(
    await bookingRpc(
      config,
      "same.verified.token",
      "booking_command",
      create,
      receiptSchema,
      signal,
      { mutation: true, calendarProof: "a".repeat(64) },
    ),
  ).toEqual(receipt);
  expect(fetcher).toHaveBeenCalledOnce();
  const init = fetcher.mock.calls[0][1] as RequestInit;
  expect(init.signal).toBe(signal);
  expect(init.cache).toBe("no-store");
  expect(init.redirect).toBe("error");
  expect(JSON.parse(init.body as string)).toEqual({ input: create });
  expect(new Headers(init.headers).get("authorization")).toBe(
    "Bearer same.verified.token",
  );
});
