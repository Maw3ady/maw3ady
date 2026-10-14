import { NextResponse, type NextRequest } from "next/server";
import { authConfig, cookieName, cookieSettings } from "@/lib/auth/config";
import { authClient } from "@/lib/auth/client";
import type { CookieOptions } from "@supabase/ssr";
import { authMessages } from "@/lib/i18n/auth-server";

export async function middleware(request: NextRequest) {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const policy = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'`;
  const secureResponse = (response: NextResponse) => {
    response.headers.set(
      "Cache-Control",
      "private, no-store, max-age=0, must-revalidate",
    );
    response.headers.set("Pragma", "no-cache");
    response.headers.set("Expires", "0");
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("X-Content-Type-Options", "nosniff");
    response.headers.set("X-Frame-Options", "DENY");
    response.headers.set("Content-Security-Policy", policy);
    response.headers.append("Vary", "Cookie");
    return response;
  };
  let settings;
  try {
    settings = authConfig();
  } catch {
    return secureResponse(
      new NextResponse(authMessages.unavailable, {
        status: 503,
      }),
    );
  }
  if (
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !== settings.origin
  ) {
    return secureResponse(new NextResponse(authMessages.csrf, { status: 403 }));
  }
  // Reject credential-bearing callback parameters entirely. Email codes are
  // submitted by POST; GET URLs never carry session or recovery authority.
  if (
    [...request.nextUrl.searchParams.keys()].some((key) =>
      /token|code|password|session|recovery|secret|factor|challenge/i.test(key),
    )
  ) {
    const safe = NextResponse.redirect(new URL("/login", settings.origin), 303);
    return secureResponse(safe);
  }
  const updates = new Map<string, { value: string; options: CookieOptions }>();
  const csrfName = cookieName("csrf", settings.secure);
  if (!/^[a-f0-9]{64}$/.test(request.cookies.get(csrfName)?.value ?? "")) {
    const token = [...crypto.getRandomValues(new Uint8Array(32))]
      .map((value) => value.toString(16).padStart(2, "0"))
      .join("");
    request.cookies.set(csrfName, token);
    updates.set(csrfName, {
      value: token,
      options: { ...cookieSettings(settings.secure), maxAge: 86400 },
    });
  }
  for (const kind of ["session", "recovery"] as const) {
    const base = cookieName(kind, settings.secure);
    if (
      !request.cookies
        .getAll()
        .some(({ name }) => name === base || name.startsWith(`${base}.`))
    )
      continue;
    const client = authClient(settings, kind, {
      getAll: () => request.cookies.getAll(),
      setAll: (cookies) => {
        for (const { name, value, options } of cookies) {
          request.cookies.set(name, value);
          updates.set(name, {
            value,
            options: { ...options, ...cookieSettings(settings.secure) },
          });
        }
      },
    });
    try {
      const { error } = await client.auth.getUser();
      if (error && error.status !== undefined && error.status < 500) {
        for (const { name } of request.cookies.getAll())
          if (
            name === base ||
            name.startsWith(`${base}.`) ||
            name === `${base}-code-verifier`
          ) {
            request.cookies.delete(name);
            updates.set(name, {
              value: "",
              options: { ...cookieSettings(settings.secure), maxAge: 0 },
            });
          }
      }
    } catch {
      /* Protected reads and actions separately verify with Auth. */
    }
  }
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", policy);
  const response = secureResponse(
    NextResponse.next({ request: { headers: request.headers } }),
  );
  for (const [name, { value, options }] of updates)
    response.cookies.set(name, value, options);
  return response;
}

export const config = {
  // Stable since Next 15.5; the pinned SDK reads Node runtime metadata.
  runtime: "nodejs",
  matcher: [
    "/signup",
    "/login",
    "/verify",
    "/forgot-password",
    "/recover",
    "/reset-password",
    "/account/:path*",
    "/onboarding/:path*",
    "/dashboard/:path*",
    "/auth/:path*",
    "/admin/:path*",
  ],
};
