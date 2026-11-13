import { createServer, type Server, type RequestListener } from "node:http";
import { afterEach, expect, it, vi } from "vitest";
import { PostgrestClient } from "@supabase/postgrest-js";
import { observedJson, type HttpObservation } from "./observed-json.mjs";

const servers: Server[] = [];
async function loopback(listener: RequestListener) {
  const server = createServer(listener);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Loopback unavailable");
  return `http://127.0.0.1:${address.port}`;
}
afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

it.each(["PT503", "PGRST002"])(
  "retains delayed HTTP503/%s exactly, with one dispatch",
  async (code) => {
    let calls = 0;
    const url = await loopback((_req, res) => {
      calls++;
      setTimeout(() => {
        res.writeHead(503, {
          "content-type": "application/json",
          "sb-request-id": "11111111-1111-4111-8111-111111111111",
          "retry-after": "0",
          "set-cookie": "PRIVATE",
        });
        res.end(
          JSON.stringify({
            code,
            message: "PRIVATE",
            details: null,
            hint: null,
          }),
        );
      }, 15);
    });
    const observations: HttpObservation[] = [];
    const signal = AbortSignal.timeout(2000);
    const result = await observedJson(
      () => fetch(url, { method: "POST", signal }),
      { signal, observe: (o) => observations.push(o) },
    );
    expect(result).toEqual({
      status: 503,
      data: { code, message: "PRIVATE", details: null, hint: null },
    });
    expect(calls).toBe(1);
    expect(observations).toHaveLength(1);
    expect(observations[0]).toMatchObject({
      phase: "complete",
      status: 503,
      code,
      dispatchCalls: 1,
      signalAborted: false,
    });
    expect(observations[0].elapsedMs).toBeGreaterThanOrEqual(
      observations[0].headersMs!,
    );
    expect(JSON.stringify(observations)).not.toContain("PRIVATE");
  },
);

it.each(["headers", "body"])(
  "retains the %s abort phase without claiming rollback",
  async (phase) => {
    const controller = new AbortController();
    let calls = 0;
    const url = await loopback((_req, res) => {
      calls++;
      if (phase === "body") {
        res.writeHead(503, { "content-type": "application/json" });
        res.write('{"code":');
      } else controller.abort(new DOMException("PRIVATE", "TimeoutError"));
    });
    const observations: HttpObservation[] = [];
    await expect(
      observedJson(
        async () => {
          const response = await fetch(url, {
            method: "POST",
            signal: controller.signal,
          });
          setImmediate(() =>
            controller.abort(new DOMException("PRIVATE", "TimeoutError")),
          );
          return response;
        },
        { signal: controller.signal, observe: (o) => observations.push(o) },
      ),
    ).rejects.toBeDefined();
    expect(calls).toBe(1);
    expect(observations[0]).toMatchObject({
      phase,
      status: phase === "headers" ? null : 503,
      code: null,
      signalAborted: true,
      abortName: "TimeoutError",
    });
    expect(JSON.stringify(observations)).not.toContain("PRIVATE");
  },
);

it("retains parse failure, rejects empty genuine JSON, and accepts empty admin responses", async () => {
  const observations: HttpObservation[] = [];
  const observe = (o: HttpObservation) => observations.push(o);
  await expect(
    observedJson(
      async () => new Response("PRIVATE malformed", { status: 503 }),
      { observe },
    ),
  ).rejects.toBeInstanceOf(SyntaxError);
  expect(observations[0]).toMatchObject({
    phase: "parse",
    status: 503,
    errorName: "SyntaxError",
    signalAborted: false,
  });
  await expect(
    observedJson(async () => new Response(null, { status: 204 }), { observe }),
  ).rejects.toBeInstanceOf(SyntaxError);
  expect(
    await observedJson(async () => new Response(null, { status: 204 }), {
      observe,
      emptyBodyAsNull: true,
    }),
  ).toEqual({ status: 204, data: null });
  expect(JSON.stringify(observations)).not.toContain("PRIVATE");
});

it("does not leak arbitrary exception fields or replace the original exception if observation fails", async () => {
  const failure = Object.assign(new Error("PRIVATE"), {
    name: "PRIVATE",
    code: "PRIVATE",
    stack: "PRIVATE",
    cause: "PRIVATE",
  });
  const observe = vi.fn();
  await expect(
    observedJson(
      async () => {
        throw failure;
      },
      { observe },
    ),
  ).rejects.toBe(failure);
  expect(observe.mock.calls[0][0]).toMatchObject({
    errorName: "Other",
    errorCode: null,
  });
  expect(JSON.stringify(observe.mock.calls)).not.toContain("PRIVATE");
  await expect(
    observedJson(
      async () => {
        throw failure;
      },
      {
        observe: () => {
          throw new Error("observer failed");
        },
      },
    ),
  ).rejects.toBe(failure);
});

it.each(["PT503", "PGRST002", "HTTP520", "network", "abort", "malformed"])(
  "installed SDK POST dispatches once for %s",
  async (kind) => {
    const controller = new AbortController();
    const transport = vi
      .fn<typeof fetch>()
      .mockImplementation(async (_url, init) => {
        expect(init?.method).toBe("POST");
        expect(init?.signal).toBe(controller.signal);
        if (kind === "network") throw new TypeError("PRIVATE network");
        if (kind === "abort") {
          controller.abort();
          throw controller.signal.reason;
        }
        if (kind === "malformed") return new Response("PRIVATE invalid JSON");
        return Response.json(
          { code: kind, message: "PRIVATE", details: null, hint: null },
          {
            status: kind === "HTTP520" ? 520 : 503,
            headers: { "retry-after": "0" },
          },
        );
      });
    // Exercise the installed HTTP/RPC builder directly. Realtime and Auth are
    // outside this path and must not open connections during an offline test.
    const client = new PostgrestClient("http://fictional.invalid/rest/v1", {
      fetch: transport,
    });
    const input = { request_id: "11111111-1111-4111-8111-111111111111" };
    const result = await client
      .rpc("replace_owner_shop_hours", input)
      .abortSignal(controller.signal);
    expect(result.error).toBeTruthy();
    expect(transport).toHaveBeenCalledTimes(1);
    expect(JSON.parse(transport.mock.calls[0][1]?.body as string)).toEqual(
      input,
    );
  },
);
