import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { cookieName, cookieSettings, type AuthConfig } from "./config";
import type { AuthCookieKind } from "./contracts";

// Request scoped, never imported by client components. This module is also used
// by Next 15 middleware, which must propagate writes to request AND response.
export function authClient(
  config: AuthConfig,
  kind: AuthCookieKind,
  cookies: CookieMethodsServer,
) {
  return createServerClient<Database>(config.supabaseUrl, config.anonKey, {
    cookieOptions: {
      name: cookieName(kind, config.secure),
      ...cookieSettings(config.secure),
    },
    cookies,
    global: {
      fetch: async (input, init) => {
        try {
          return await fetch(input, {
            ...init,
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(12_000),
          });
        } catch {
          // Do not let SDK diagnostics print connection URLs or request details.
          throw new Error("Account provider request failed");
        }
      },
    },
  });
}
