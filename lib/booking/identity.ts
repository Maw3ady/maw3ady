import "server-only";
import { z } from "zod";
import { cookieName, type AuthConfig } from "@/lib/auth/config";
import { hoursCookieToken } from "@/lib/owner-hours/read-identity";
import { BookingFailure } from "./policy";
import { boundedJson } from "./transport";

export async function bookingBearer(
  config: AuthConfig,
  jar: { name: string; value: string }[],
  signal: AbortSignal,
) {
  const token = hoursCookieToken(jar, cookieName("session", config.secure));
  if (!token) throw new BookingFailure("not_authorized");
  let response: Response;
  try {
    response = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    throw new BookingFailure("temporarily_unavailable");
  }
  if (response.status >= 500 || response.status === 429)
    throw new BookingFailure("temporarily_unavailable");
  if (!response.ok) throw new BookingFailure("not_authorized");
  const raw = await boundedJson(
    response,
    signal,
    65536,
    "temporarily_unavailable",
    "temporarily_unavailable",
  );
  const user = z
    .object({
      id: z.uuid(),
      email: z.string().min(1),
      email_confirmed_at: z.string().min(1),
    })
    .safeParse(raw);
  if (!user.success) throw new BookingFailure("not_authorized");
  // Cookie claims remain untrusted. Use this identical provider-verified bearer
  // for the RPC; only middleware may refresh and persist session cookies.
  return { token, user: user.data };
}
