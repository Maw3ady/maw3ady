import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { bookingBearer } from "@/lib/booking/identity";
import { bookingDeadline } from "@/lib/booking/deadline";
import { boundedJson } from "@/lib/booking/transport";
import {
  abandonReceipt,
  receiptFailure,
  ReceiptFailure,
} from "@/lib/booking-receipts/server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const signal = bookingDeadline(request.headers, request.signal);
    const config = authConfig(),
      jar = await cookies();
    const parsed = z
      .strictObject({ csrfToken: z.string(), asset_id: z.uuid() })
      .safeParse(await boundedJson(request, signal, 4096));
    if (!parsed.success) throw new ReceiptFailure("invalid_request");
    if (
      !validCsrf(
        request.headers.get("origin"),
        config.origin,
        parsed.data.csrfToken,
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      throw new ReceiptFailure("csrf", 403);
    const identity = await bookingBearer(config, jar.getAll(), signal);
    const result = await abandonReceipt(
      config,
      identity.token,
      parsed.data.asset_id,
      signal,
    );
    return Response.json(
      { status: "success", result },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return receiptFailure(error);
  }
}
