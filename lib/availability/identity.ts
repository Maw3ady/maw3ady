import "server-only";
import { z } from "zod";
import type { AuthConfig } from "@/lib/auth/config";
import { cookieName } from "@/lib/auth/config";
import { hoursCookieToken } from "@/lib/owner-hours/read-identity";
import { PreviewFailure } from "./policy";

// Same provider-verified bearer pattern as retained hours/staff reads. Middleware
// still owns refresh. Transport failures are distinguished from denied identity.
export async function previewBearer(
  config: AuthConfig,
  cookies: { name: string; value: string }[],
  signal: AbortSignal,
) {
  const token = hoursCookieToken(cookies, cookieName("session", config.secure));
  if (!token) throw new PreviewFailure("authentication_required");
  let response: Response;
  try {
    response = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    throw new PreviewFailure("preview_unavailable");
  }
  if (response.status >= 500 || response.status === 429)
    throw new PreviewFailure("preview_unavailable");
  if (!response.ok) throw new PreviewFailure("authentication_required");
  const identity = z
    .object({
      id: z.uuid(),
      email: z.string().min(1),
      email_confirmed_at: z.string().min(1),
    })
    .safeParse(await response.json());
  if (!identity.success) throw new PreviewFailure("authentication_required");
  return token;
}
