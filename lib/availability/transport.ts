import { PreviewFailure, errorStatus, type PreviewError } from "./policy";

export async function boundedJson(
  message: Request | Response,
  signal: AbortSignal,
  limit: number,
  oversized: PreviewError,
  malformed: PreviewError = "invalid_request",
): Promise<unknown> {
  const length = message.headers.get("content-length");
  if (length && /^\d+$/.test(length) && Number(length) > limit)
    throw new PreviewFailure(oversized);
  const reader = message.body?.getReader();
  if (!reader) throw new PreviewFailure(malformed);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      if (signal.aborted) throw new PreviewFailure("preview_unavailable");
      const { value, done } = await reader.read();
      if (signal.aborted) throw new PreviewFailure("preview_unavailable");
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new PreviewFailure(oversized);
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    try {
      return JSON.parse(
        new TextDecoder("utf-8", { fatal: true }).decode(bytes),
      );
    } catch {
      throw new PreviewFailure(malformed);
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    void reader.cancel().catch(() => {});
  }
}
export function errorResponse(code: PreviewError) {
  return Response.json(
    { error: { code } },
    {
      status: errorStatus[code],
      headers: {
        "Cache-Control": "private, no-store",
        Vary: "Cookie",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
