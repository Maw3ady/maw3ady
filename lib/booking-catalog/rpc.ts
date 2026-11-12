import "server-only";
import { z } from "zod";
import type { AuthConfig } from "@/lib/auth/config";
import { boundedJson } from "@/lib/booking/transport";
import { expectedCatalogError, type CatalogError } from "./policy";

export class CatalogFailure extends Error {
  constructor(
    public readonly code: CatalogError | "unknown",
    public readonly uncertain = false,
  ) {
    super(code);
  }
}
type Rpc =
  | "mutate_owner_booking_catalog"
  | "owner_booking_catalog"
  | "owner_booking_settings"
  | "owner_resource_unavailability"
  | "owner_shop_applications";
export async function catalogRpc<T>(
  config: AuthConfig,
  token: string,
  rpc: Rpc,
  input: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  mutation = false,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${rpc}`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input === undefined ? {} : { input }),
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    throw new CatalogFailure("temporarily_unavailable", mutation);
  }
  let raw: unknown;
  try {
    raw = await boundedJson(
      response,
      signal,
      1048576,
      "calculation_limit_exceeded",
      "temporarily_unavailable",
    );
  } catch {
    throw new CatalogFailure("temporarily_unavailable", mutation);
  }
  if (!response.ok) {
    const parsed = z
      .object({ code: z.string(), message: z.string() })
      .safeParse(raw);
    const code = parsed.success ? expectedCatalogError(parsed.data) : null;
    if (
      code &&
      parsed.success &&
      response.status === Number(parsed.data.code.slice(2))
    )
      throw new CatalogFailure(
        code,
        mutation && code === "temporarily_unavailable",
      );
    if (response.status === 401) throw new CatalogFailure("not_authorized");
    throw new CatalogFailure("unknown", mutation);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success || signal.aborted)
    throw new CatalogFailure("unknown", mutation);
  return parsed.data;
}
