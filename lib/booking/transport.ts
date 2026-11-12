import { BookingFailure, errorStatus, type BookingError } from "./policy";

export async function boundedJson(
  message: Request | Response,
  signal: AbortSignal,
  limit: number,
  oversized: BookingError = "request_too_large",
  malformed: BookingError = "invalid_request",
): Promise<unknown> {
  const declared = message.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit)
    throw new BookingFailure(oversized);
  const reader = message.body?.getReader();
  if (!reader) throw new BookingFailure(malformed);
  const chunks: Uint8Array[] = [];
  let length = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      if (signal.aborted) throw new BookingFailure("temporarily_unavailable");
      const { value, done } = await reader.read();
      if (signal.aborted) throw new BookingFailure("temporarily_unavailable");
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw new BookingFailure(oversized);
      chunks.push(value);
    }
    const buffer = new Uint8Array(length);
    let offset = 0;
    for (const value of chunks) {
      buffer.set(value, offset);
      offset += value.byteLength;
    }
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(buffer),
      );
    } catch {
      throw new BookingFailure(malformed);
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
export function failureResponse(error: unknown, mutation = false) {
  const failure =
    error instanceof BookingFailure
      ? error
      : new BookingFailure("temporarily_unavailable", mutation);
  return Response.json(
    {
      error: {
        code: failure.code,
        ...(failure.uncertain ||
        (mutation && failure.code === "temporarily_unavailable")
          ? { uncertain: true }
          : {}),
      },
    },
    {
      status: errorStatus[failure.code],
      headers: {
        "Cache-Control": "private, no-store",
        Vary: "Cookie",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
export function providerError(
  raw: unknown,
  status: number,
): BookingError | null {
  if (
    typeof raw !== "object" ||
    raw === null ||
    !("message" in raw) ||
    !("code" in raw) ||
    typeof raw.message !== "string" ||
    !Object.hasOwn(errorStatus, raw.message)
  )
    return null;
  const message = raw.message as BookingError;
  return raw.code === `PT${errorStatus[message]}` &&
    status === errorStatus[message]
    ? message
    : null;
}
