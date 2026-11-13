import { afterEach, expect, it, vi } from "vitest";
import { createServer } from "node:http";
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

it.each(["PT503", "PGRST002"])(
  "does not retry or infer mutation rollback from HTTP503/%s",
  async (code) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        {
          code,
          message:
            code === "PT503"
              ? "temporarily_unavailable"
              : "Could not query the database for the schema cache. Retrying.",
          details: null,
          hint: null,
        },
        { status: 503 },
      ),
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(
      bookingRpc(
        config,
        "fictional-token",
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
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(
      providerError({ code, message: "temporarily_unavailable" }, 503),
    ).toBe(code === "PT503" ? "temporarily_unavailable" : null);
  },
);

it("keeps a client-aborted mutation uncertain when a modeled receiver commits later; explicit exact-key recovery has one effect", async () => {
  // A loopback receiver models an atomic receipt/state/history/audit commit.
  // This proves client semantics, not PostgreSQL rollback or managed drain.
  const bodies: string[] = [];
  const modeled = { state: 0, history: 0, audit: 0, receipts: 0 };
  let received!: () => void;
  const ready = new Promise<void>((resolve) => {
    received = resolve;
  });
  let commitLater!: () => void;
  const server = createServer((req, res) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk: string) => {
      body += chunk;
    });
    req.on("end", () => {
      bodies.push(body);
      if (bodies.length === 1) {
        commitLater = () => {
          modeled.state++;
          modeled.history++;
          modeled.audit++;
          modeled.receipts++;
          res.end(JSON.stringify(receipt));
        };
        received();
      } else {
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ ...receipt, replayed: true }));
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const address = server.address();
    if (!address || typeof address === "string")
      throw new Error("Loopback unavailable");
    const localConfig = {
      ...config,
      supabaseUrl: `http://127.0.0.1:${address.port}`,
    };
    const controller = new AbortController();
    const pending = bookingRpc(
      localConfig,
      "fictional-token",
      "booking_command",
      create,
      receiptSchema,
      controller.signal,
      { mutation: true },
    );
    const rejected = expect(pending).rejects.toMatchObject({
      code: "temporarily_unavailable",
      uncertain: true,
    });
    await ready;
    controller.abort();
    await rejected;
    expect(bodies).toHaveLength(1);
    commitLater();
    expect(modeled).toEqual({ state: 1, history: 1, audit: 1, receipts: 1 });
    const recovered = await bookingRpc(
      localConfig,
      "fictional-token",
      "booking_command",
      create,
      receiptSchema,
      new AbortController().signal,
      { mutation: true },
    );
    expect(recovered.replayed).toBe(true);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toBe(bodies[0]);
    expect(JSON.parse(bodies[1])).toEqual({ input: create });
    expect(modeled).toEqual({ state: 1, history: 1, audit: 1, receipts: 1 });
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});
