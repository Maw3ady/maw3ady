import "server-only";
import { createClient } from "@supabase/supabase-js";
import { stringFromBase64URL } from "@supabase/ssr";
import { z } from "zod";
import type { Database } from "@/types/database.types";
import type { AuthConfig } from "@/lib/auth/config";

type Cookie = { name: string; value: string };
const tokenSchema = z
  .string()
  .max(16384)
  .regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
const providerIdentity = z.object({
  id: z.uuid(),
  email: z.string().min(1),
  email_confirmed_at: z.string().min(1),
});

// Cookie contents supply only a candidate bearer. Never trust their user,
// expiry, AMR or session metadata as authority. Reject ambiguous chunk layouts.
export function hoursCookieToken(
  cookies: Cookie[],
  base: string,
): string | null {
  try {
    const parts = cookies.filter(
      ({ name }) => name === base || name.startsWith(`${base}.`),
    );
    if (
      !parts.length ||
      parts.length > 8 ||
      new Set(parts.map((p) => p.name)).size !== parts.length
    )
      return null;
    let value: string;
    if (parts.some((p) => p.name === base)) {
      if (parts.length !== 1) return null;
      value = parts[0].value;
    } else {
      const ordered = parts.sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      );
      if (ordered.some((p, i) => p.name !== `${base}.${i}`)) return null;
      value = ordered.map((p) => p.value).join("");
    }
    if (value.length > 32768) return null;
    const parsed: unknown = JSON.parse(
      value.startsWith("base64-") ? stringFromBase64URL(value.slice(7)) : value,
    );
    const token = z.object({ access_token: tokenSchema }).safeParse(parsed);
    return token.success ? token.data.access_token : null;
  } catch {
    return null;
  }
}

export async function verifiedHoursReadIdentity(
  config: Pick<AuthConfig, "supabaseUrl" | "anonKey">,
  cookies: Cookie[],
  base: string,
) {
  const token = hoursCookieToken(cookies, base);
  if (!token) return null;
  const privateFetch: typeof fetch = async (input, init) => {
    try {
      return await fetch(input, {
        ...init,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw new Error("Hours provider request failed");
    }
  };
  try {
    const response = await privateFetch(`${config.supabaseUrl}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    const user = providerIdentity.safeParse(await response.json());
    if (!user.success) return null;
    // Middleware owns refresh and cookie persistence. Reads use the identical
    // provider-verified token and cannot initiate a hidden refresh between Auth
    // verification and RPC. Database live authority/real JWT expiry still apply.
    const client = createClient<Database>(config.supabaseUrl, config.anonKey, {
      accessToken: async () => token,
      global: { fetch: privateFetch },
    });
    return { client, user: user.data };
  } catch {
    return null;
  }
}
