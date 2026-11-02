import { cookies } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { calendarProof } from "@/lib/availability/calendar";
import { previewBearer } from "@/lib/availability/identity";
import {
  inputSchema,
  previewSchema,
  PreviewFailure,
  errorStatus,
  errorSchema,
  type PreviewError,
} from "@/lib/availability/policy";
import { boundedJson, errorResponse } from "@/lib/availability/transport";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(30000)]);
  try {
    const config = authConfig(),
      jar = await cookies();
    if (
      !validCsrf(
        request.headers.get("origin"),
        config.origin,
        request.headers.get("x-csrf-token"),
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      throw new PreviewFailure("preview_denied");
    if (
      new URL(request.url).search ||
      request.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json"
    )
      throw new PreviewFailure("invalid_request");
    const parsed = inputSchema.safeParse(
      await boundedJson(request, signal, 1024, "request_too_large"),
    );
    if (!parsed.success) throw new PreviewFailure("invalid_request");
    const token = await previewBearer(config, jar.getAll(), signal);
    let proof: string;
    try {
      proof = await calendarProof(parsed.data.local_date);
    } catch {
      throw new PreviewFailure("timezone_unavailable");
    }
    const response = await fetch(
      `${config.supabaseUrl}/rest/v1/rpc/owner_schedule_fit`,
      {
        method: "POST",
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Maw3ady-Calendar": proof,
        },
        body: JSON.stringify(parsed.data),
        cache: "no-store",
        redirect: "error",
        signal,
      },
    );
    const raw = await boundedJson(
      response,
      signal,
      1048576,
      "preview_limit_exceeded",
      "preview_unavailable",
    );
    if (!response.ok) {
      const expected = errorSchema.safeParse(raw);
      if (
        expected.success &&
        response.status === errorStatus[expected.data.error.code]
      )
        throw new PreviewFailure(expected.data.error.code);
      if (
        typeof raw === "object" &&
        raw !== null &&
        "message" in raw &&
        "code" in raw &&
        typeof raw.message === "string" &&
        Object.hasOwn(errorStatus, raw.message)
      ) {
        const code = raw.message as PreviewError;
        if (raw.code === `PT${errorStatus[code]}`)
          throw new PreviewFailure(code);
      }
      throw new PreviewFailure("preview_unavailable");
    }
    const result = previewSchema.safeParse(raw);
    if (
      !result.success ||
      result.data.shop.shop_id !== parsed.data.shop_id ||
      result.data.service.service_id !== parsed.data.service_id ||
      result.data.query.local_date !== parsed.data.local_date ||
      result.data.query.staff_id !== parsed.data.staff_id
    )
      throw new PreviewFailure("preview_unavailable");
    if (signal.aborted) throw new PreviewFailure("preview_unavailable");
    return Response.json(result.data, {
      headers: {
        "Cache-Control": "private, no-store",
        Vary: "Cookie",
        "X-Maw3ady-Calendar": proof,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return errorResponse(
      error instanceof PreviewFailure ? error.code : "preview_unavailable",
    );
  }
}
export function GET() {
  return errorResponse("invalid_request");
}
