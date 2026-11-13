import { NextResponse, type NextRequest } from "next/server";
import { authConfig, cookieName, cookieSettings } from "@/lib/auth/config";
import { authClient, authWithinDeadline } from "@/lib/auth/client";
import type { CookieOptions } from "@supabase/ssr";
import { authMessages } from "@/lib/i18n/auth-server";
import {
  bookingActionBodyLimit,
  checkBookingActionBody,
} from "@/lib/booking/middleware-body";

export async function middleware(request: NextRequest) {
  const actionRequest =
    request.method === "POST" && request.headers.has("next-action");
  if (
    request.nextUrl.pathname.startsWith("/api/") &&
    !request.nextUrl.pathname.startsWith("/api/booking/") &&
    !actionRequest
  )
    return NextResponse.next();
  // Next can forward a Server Action through a second middleware invocation.
  // Preserve its earlier deadline; an untrusted header can only shorten, never
  // extend, the maximum 30 seconds that includes body and provider work.
  const now = Date.now();
  const inherited = request.headers.get("x-maw3ady-booking-deadline");
  const deadline =
    inherited && /^[0-9]{13}$/.test(inherited)
      ? Math.min(Number(inherited), now + 30000)
      : now + 30000;
  request.headers.set("x-maw3ady-booking-deadline", String(deadline));
  const requestSignal =
    deadline <= now ? AbortSignal.abort() : AbortSignal.timeout(deadline - now);
  const bookingRequest =
    request.nextUrl.pathname.startsWith("/api/booking/") ||
    bookingActionBodyLimit(request.nextUrl.pathname) !== null ||
    actionRequest;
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
    if (
      !actionRequest &&
      request.nextUrl.pathname.startsWith("/api/booking/")
    ) {
      const receipt = [
        "/api/booking/receipt",
        "/api/booking/receipt/abandon",
      ].includes(request.nextUrl.pathname);
      return secureResponse(
        NextResponse.json(
          receipt
            ? { status: "error", code: "csrf" }
            : { error: { code: "csrf" } },
          { status: 403 },
        ),
      );
    }
    return secureResponse(new NextResponse(authMessages.csrf, { status: 403 }));
  }
  if (request.method === "POST") {
    // Bound the body at the first entry, before Next opens a forwarding fetch.
    // Unknown action destinations retain Next's pinned default 1 MiB ceiling;
    // their actual booking worker still enforces its stricter 8/32 KiB cap.
    const limit =
      bookingActionBodyLimit(request.nextUrl.pathname) ??
      (actionRequest ? 1024 * 1024 : null);
    if (limit !== null) {
      const checked = await checkBookingActionBody(
        request,
        limit,
        requestSignal,
      );
      if (checked !== "ok")
        return secureResponse(
          new NextResponse(null, {
            status: checked === "too_large" ? 413 : 503,
          }),
        );
    }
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
    if (bookingRequest && requestSignal.aborted)
      return secureResponse(new NextResponse(null, { status: 503 }));
    const base = cookieName(kind, settings.secure);
    if (
      !request.cookies
        .getAll()
        .some(({ name }) => name === base || name.startsWith(`${base}.`))
    )
      continue;
    const client = authClient(
      settings,
      kind,
      {
        getAll: () => request.cookies.getAll(),
        setAll: (cookies) => {
          // The SDK can finish a refresh after the request's bounded await has
          // ended. Such a completion cannot mutate request or response cookies.
          if (bookingRequest && requestSignal.aborted) return;
          for (const { name, value, options } of cookies) {
            if (options.maxAge === 0) request.cookies.delete(name);
            else request.cookies.set(name, value);
            updates.set(name, {
              value,
              options: { ...options, ...cookieSettings(settings.secure) },
            });
          }
        },
      },
      bookingRequest ? requestSignal : undefined,
    );
    try {
      const { error } = bookingRequest
        ? await authWithinDeadline(() => client.auth.getUser(), requestSignal)
        : await client.auth.getUser();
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
      if (bookingRequest && requestSignal.aborted)
        return secureResponse(new NextResponse(null, { status: 503 }));
      /* Protected reads and actions separately verify with Auth. */
    }
  }
  if (bookingRequest && requestSignal.aborted)
    return secureResponse(new NextResponse(null, { status: 503 }));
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
    // Actions can be posted to another page and forwarded to their real worker.
    // Keep ordinary legacy requests outside the new action deadline unchanged.
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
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
    "/api/booking/:path*",
    "/:citySlug/:shopSlug",
    "/:citySlug/:shopSlug/book",
  ],
};
