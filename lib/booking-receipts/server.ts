import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { AuthConfig } from "@/lib/auth/config";
import { BookingFailure, errorStatus } from "@/lib/booking/policy";
import { boundedJson } from "@/lib/booking/transport";
import { validateReceipt, validateReceiptSubmission } from "./validation";

export const uploadInput = z.strictObject({
  request_id: z.uuid(),
  appointment_id: z.uuid(),
  attempt_id: z.uuid(),
  expected_version: z.number().int().positive().max(2147483647),
  expected_attempt_version: z.number().int().positive().max(2147483647),
});
const finalResult = z.strictObject({
  asset_id: z.uuid(),
  appointment_id: z.uuid(),
  version: z.number().int().positive().max(2147483647),
  changed_at: z.string(),
  replayed: z.boolean(),
});
const reservation = z.strictObject({
  asset_id: z.uuid(),
  object_key: z
    .string()
    .regex(
      /^[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\.(png|jpg|webp|pdf)$/,
    ),
  state: z.enum(["reserved", "finalized", "abandoned"]),
  expires_at: z.string(),
  result: finalResult.nullable(),
  replayed: z.boolean(),
});
const download = z.strictObject({
  asset_id: z.uuid(),
  object_key: z
    .string()
    .regex(
      /^[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\.(png|jpg|webp|pdf)$/,
    ),
  mime: z.enum(["image/png", "image/jpeg", "image/webp", "application/pdf"]),
  byte_size: z.number().int().min(1).max(5242880),
});
export class ReceiptFailure extends Error {
  constructor(
    public readonly code: string,
    public readonly status = 400,
    public readonly uncertain = false,
  ) {
    super(code);
  }
}
export function receiptFailure(error: unknown) {
  const problem =
    error instanceof ReceiptFailure
      ? error
      : error instanceof BookingFailure
        ? new ReceiptFailure(
            error.code,
            errorStatus[error.code],
            error.uncertain,
          )
        : new ReceiptFailure("temporarily_unavailable", 503, true);
  return Response.json(
    {
      status: "error",
      code: problem.code,
      ...(problem.uncertain ? { uncertain: true } : {}),
    },
    {
      status: problem.status,
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        Vary: "Cookie",
      },
    },
  );
}
function serviceClient(config: AuthConfig, signal: AbortSignal) {
  const key = process.env.MAW3ADY_SUPABASE_SERVICE_ROLE_KEY ?? "";
  let valid = key.startsWith("sb_secret_");
  try {
    valid ||=
      JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"))
        .role === "service_role";
  } catch {
    /* fail closed below */
  }
  if (!valid) throw new ReceiptFailure("temporarily_unavailable", 503);
  const client = createClient(config.supabaseUrl, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, { ...init, signal, cache: "no-store", redirect: "error" }),
    },
  });
  return { client, key };
}
async function rpc<T>(
  config: AuthConfig,
  bearer: string,
  name: string,
  args: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  service = false,
) {
  let response: Response;
  try {
    response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: service ? bearer : config.anonKey,
        Authorization: `Bearer ${bearer}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal,
      cache: "no-store",
      redirect: "error",
    });
  } catch {
    throw new ReceiptFailure("temporarily_unavailable", 503, true);
  }
  let value: unknown;
  try {
    value = await boundedJson(response, signal, 16384);
  } catch {
    throw new ReceiptFailure("temporarily_unavailable", 503, true);
  }
  if (!response.ok) {
    const known = z
      .object({ code: z.string(), message: z.string() })
      .safeParse(value);
    if (
      known.success &&
      known.data.code === `PT${response.status}` &&
      [
        "invalid_request",
        "not_authorized",
        "unavailable",
        "request_key_reused",
        "version_conflict",
        "invalid_transition",
        "upload_in_progress",
        "rate_limited",
      ].includes(known.data.message)
    )
      throw new ReceiptFailure(known.data.message, response.status);
    throw new ReceiptFailure("temporarily_unavailable", 503, true);
  }
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new ReceiptFailure("temporarily_unavailable", 503, true);
  return parsed.data;
}
export async function boundedReceiptBody(
  request: Request,
  signal: AbortSignal,
) {
  const limit = 6 * 1024 * 1024,
    declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit)
    throw new ReceiptFailure("request_too_large", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new ReceiptFailure("invalid_request");
  const chunks: Uint8Array[] = [];
  let total = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      if (signal.aborted)
        throw new ReceiptFailure("temporarily_unavailable", 503);
      const { value, done } = await reader.read();
      if (signal.aborted)
        throw new ReceiptFailure("temporarily_unavailable", 503);
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw new ReceiptFailure("request_too_large", 413);
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
export async function uploadReceipt(
  config: AuthConfig,
  token: string,
  userId: string,
  input: z.infer<typeof uploadInput>,
  bytes: Uint8Array,
  declared: { mime: string; name: string },
  signal: AbortSignal,
) {
  let validated;
  try {
    validated = validateReceiptSubmission(bytes, declared);
  } catch {
    throw new ReceiptFailure("invalid_receipt");
  }
  const { client, key } = serviceClient(config, signal);
  // This token was just validated by /auth/v1/user. Claims are used only by the
  // restricted finalizer, which independently checks the live session and actor.
  const claims = z
    .object({
      sub: z.uuid(),
      session_id: z.uuid(),
      exp: z.number(),
      aal: z.enum(["aal1", "aal2"]),
      amr: z.array(z.object({ method: z.string() }).passthrough()),
    })
    .passthrough()
    .safeParse(
      JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
      ),
    );
  if (!claims.success || claims.data.sub !== userId)
    throw new ReceiptFailure("not_authorized", 401);
  const asset = await rpc(
    config,
    token,
    "booking_receipt_reserve",
    {
      input: {
        ...input,
        mime: validated.mime,
        byte_size: validated.size,
        digest: validated.digest,
      },
    },
    reservation,
    signal,
  );
  if (asset.state === "finalized" && asset.result)
    return { ...asset.result, replayed: true };
  if (asset.state !== "reserved" || Date.parse(asset.expires_at) <= Date.now())
    throw new ReceiptFailure("invalid_transition", 409);
  const uploaded = await client.storage
    .from("deposit-receipts")
    .upload(asset.object_key, bytes, {
      contentType: validated.mime,
      upsert: false,
      cacheControl: "0",
    });
  if (uploaded.error) {
    // An upload may have succeeded before response loss. Recover only this exact
    // immutable object, and compare its actual bytes; never overwrite it.
    const existing = await client.storage
      .from("deposit-receipts")
      .download(asset.object_key);
    if (
      existing.error ||
      !existing.data ||
      existing.data.size !== validated.size
    )
      throw new ReceiptFailure("temporarily_unavailable", 503, true);
    const actual = validateReceipt(
      new Uint8Array(await existing.data.arrayBuffer()),
    );
    if (actual.digest !== validated.digest || actual.mime !== validated.mime)
      throw new ReceiptFailure("request_key_reused", 409);
  }
  return rpc(
    config,
    key,
    "booking_receipt_finalize",
    {
      input: {
        asset_id: asset.asset_id,
        digest: validated.digest,
        byte_size: validated.size,
        mime: validated.mime,
      },
      verified_claims: claims.data,
    },
    finalResult,
    signal,
    true,
  );
}
export async function receiptDownload(
  config: AuthConfig,
  token: string,
  assetId: string,
  signal: AbortSignal,
) {
  const asset = await rpc(
    config,
    token,
    "booking_receipt_download",
    { asset_id: assetId },
    download,
    signal,
  );
  const { client } = serviceClient(config, signal);
  const signed = await client.storage
    .from("deposit-receipts")
    .createSignedUrl(asset.object_key, 60, {
      download: `receipt.${asset.object_key.split(".").at(-1)}`,
    });
  if (signed.error || !signed.data)
    throw new ReceiptFailure("temporarily_unavailable", 503);
  const url = new URL(signed.data.signedUrl);
  if (
    url.origin !== config.supabaseUrl ||
    !url.pathname.startsWith("/storage/v1/object/sign/deposit-receipts/")
  )
    throw new ReceiptFailure("temporarily_unavailable", 503);
  return url.href;
}
export async function pendingReceipt(
  config: AuthConfig,
  token: string,
  appointmentId: string,
  signal: AbortSignal,
) {
  if (!z.uuid().safeParse(appointmentId).success)
    throw new ReceiptFailure("invalid_request");
  return rpc(
    config,
    token,
    "booking_receipt_pending",
    { appointment_id: appointmentId },
    z
      .strictObject({
        asset_id: z.uuid(),
        expires_at: z
          .string()
          .datetime({ offset: true })
          .refine((value) => value.endsWith("Z")),
      })
      .nullable(),
    signal,
  );
}
export async function abandonReceipt(
  config: AuthConfig,
  token: string,
  assetId: string,
  signal: AbortSignal,
) {
  return rpc(
    config,
    token,
    "booking_receipt_abandon",
    { asset_id: assetId },
    z.strictObject({ asset_id: z.uuid(), abandoned: z.boolean() }),
    signal,
  );
}
