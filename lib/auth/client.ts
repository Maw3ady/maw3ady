import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { cookieName, cookieSettings, type AuthConfig } from "./config";
import type { AuthCookieKind } from "./contracts";

/** Bound SDK work as well as fetch: refresh backoff and SDK locks may outlive an aborted request. */
export async function authWithinDeadline<T>(
  operation: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (signal.aborted) throw new Error("Account request deadline expired");
  return new Promise<T>((resolve, reject) => {
    const expired = () => {
      signal.removeEventListener("abort", expired);
      reject(new Error("Account request deadline expired"));
    };
    signal.addEventListener("abort", expired, { once: true });
    // Attach both handlers even when an SDK ignores cancellation, so its later
    // settlement cannot become an unhandled rejection or authorize a response.
    void Promise.resolve()
      .then(() => {
        if (signal.aborted) throw new Error("Account request deadline expired");
        return operation();
      })
      .then(
        (value) => {
          signal.removeEventListener("abort", expired);
          if (signal.aborted)
            reject(new Error("Account request deadline expired"));
          else resolve(value);
        },
        (error: unknown) => {
          signal.removeEventListener("abort", expired);
          reject(error);
        },
      );
  });
}

// Request scoped, never imported by client components. This module is also used
// by Next 15 middleware, which must propagate writes to request AND response.
export function authClient(
  config: AuthConfig,
  kind: AuthCookieKind,
  cookies: CookieMethodsServer,
  requestSignal?: AbortSignal,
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
            signal: requestSignal
              ? AbortSignal.any([requestSignal, AbortSignal.timeout(12_000)])
              : AbortSignal.timeout(12_000),
          });
        } catch {
          // Do not let SDK diagnostics print connection URLs or request details.
          throw new Error("Account provider request failed");
        }
      },
    },
  });
}
