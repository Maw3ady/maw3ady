import { expect, it } from "vitest";
import { boundedJson } from "@/lib/availability/transport";
it("bounds raw UTF-8 bytes before parsing including chunked bodies", async () => {
  const signal = new AbortController().signal;
  expect(
    await boundedJson(
      new Response("{}" + " ".repeat(1022)),
      signal,
      1024,
      "request_too_large",
    ),
  ).toEqual({});
  await expect(
    boundedJson(
      new Response("{}" + " ".repeat(1023)),
      signal,
      1024,
      "request_too_large",
    ),
  ).rejects.toMatchObject({ code: "request_too_large" });
  await expect(
    boundedJson(
      new Response('"' + "é".repeat(512) + '"'),
      signal,
      1024,
      "request_too_large",
    ),
  ).rejects.toMatchObject({ code: "request_too_large" });
});
it("uses safe upstream errors and enforces the 1 MiB response guard", async () => {
  const signal = new AbortController().signal;
  expect(
    await boundedJson(
      new Response("{}" + " ".repeat(1048574)),
      signal,
      1048576,
      "preview_limit_exceeded",
      "preview_unavailable",
    ),
  ).toEqual({});
  for (const body of [null, "", "not json", "<html>upstream failed</html>"])
    await expect(
      boundedJson(
        new Response(body),
        signal,
        1048576,
        "preview_limit_exceeded",
        "preview_unavailable",
      ),
    ).rejects.toMatchObject({ code: "preview_unavailable" });
  await expect(
    boundedJson(
      new Response(" ".repeat(1048577)),
      signal,
      1048576,
      "preview_limit_exceeded",
      "preview_unavailable",
    ),
  ).rejects.toMatchObject({ code: "preview_limit_exceeded" });
});
it("counts bytes across actual chunks including a split UTF-8 code point", async () => {
  function chunked(padding: number) {
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new Uint8Array([34, 195]));
          controller.enqueue(new Uint8Array([169, 34]));
          controller.enqueue(new TextEncoder().encode(" ".repeat(padding)));
          controller.close();
        },
      }),
    );
  }
  const signal = new AbortController().signal;
  expect(
    await boundedJson(chunked(1020), signal, 1024, "request_too_large"),
  ).toBe("é");
  await expect(
    boundedJson(chunked(1021), signal, 1024, "request_too_large"),
  ).rejects.toMatchObject({ code: "request_too_large" });
});
it("cancels a blocked body reader when the request deadline expires", async () => {
  const abort = new AbortController();
  let cancelled = false;
  const stream = new ReadableStream({
    cancel() {
      cancelled = true;
    },
  });
  const result = boundedJson(
    new Response(stream),
    abort.signal,
    1024,
    "request_too_large",
  );
  abort.abort();
  await expect(result).rejects.toMatchObject({ code: "preview_unavailable" });
  expect(cancelled).toBe(true);
});
