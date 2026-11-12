import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { bookingBearer } from "@/lib/booking/identity";
import { bookingDeadline } from "@/lib/booking/deadline";
import {
  boundedReceiptBody,
  receiptDownload,
  receiptFailure,
  ReceiptFailure,
  uploadInput,
  uploadReceipt,
} from "@/lib/booking-receipts/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: Request) {
  try {
    const signal = bookingDeadline(request.headers, request.signal);
    const config = authConfig(),
      jar = await cookies();
    if (request.headers.get("origin") !== config.origin)
      throw new ReceiptFailure("csrf", 403);
    const type = request.headers.get("content-type") ?? "";
    if (!/^multipart\/form-data;\s*boundary=/.test(type))
      throw new ReceiptFailure("invalid_request");
    const bytes = await boundedReceiptBody(request, signal);
    let form: FormData;
    try {
      form = await new Response(bytes, {
        headers: { "Content-Type": type },
      }).formData();
    } catch {
      throw new ReceiptFailure("invalid_request");
    }
    if (
      Array.from(form.keys()).length !== 3 ||
      !form.has("payload") ||
      !form.has("csrfToken") ||
      !form.has("file")
    )
      throw new ReceiptFailure("invalid_request");
    if (
      !validCsrf(
        request.headers.get("origin"),
        config.origin,
        form.get("csrfToken"),
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      throw new ReceiptFailure("csrf", 403);
    const raw = form.get("payload"),
      file = form.get("file");
    if (
      typeof raw !== "string" ||
      raw.length > 4096 ||
      !file ||
      typeof file === "string" ||
      file.size > 5242880
    )
      throw new ReceiptFailure("invalid_request");
    let value: unknown;
    try {
      value = JSON.parse(raw);
    } catch {
      throw new ReceiptFailure("invalid_request");
    }
    const input = uploadInput.safeParse(value);
    if (!input.success) throw new ReceiptFailure("invalid_request");
    const identity = await bookingBearer(config, jar.getAll(), signal);
    const receipt = await uploadReceipt(
      config,
      identity.token,
      identity.user.id,
      input.data,
      new Uint8Array(await file.arrayBuffer()),
      { name: file.name, mime: file.type },
      signal,
    );
    return Response.json(
      { status: "success", receipt },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (error) {
    return receiptFailure(error);
  }
}
export async function GET(request: Request) {
  try {
    const signal = bookingDeadline(request.headers, request.signal);
    const params = new URL(request.url).searchParams;
    if (
      [...params.keys()].length !== 1 ||
      !z.uuid().safeParse(params.get("asset_id")).success
    )
      throw new ReceiptFailure("invalid_request");
    const config = authConfig(),
      identity = await bookingBearer(
        config,
        (await cookies()).getAll(),
        signal,
      );
    const url = await receiptDownload(
      config,
      identity.token,
      params.get("asset_id")!,
      signal,
    );
    return new Response(null, {
      status: 303,
      headers: {
        Location: url,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return receiptFailure(error);
  }
}
