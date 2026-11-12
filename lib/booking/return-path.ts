const reserved = new Set([
  "login",
  "signup",
  "logout",
  "forgot-password",
  "reset-password",
  "verify-email",
  "verify",
  "recover",
  "auth",
  "admin",
  "account",
  "dashboard",
  "api",
  "assets",
  "onboarding",
  "book",
]);

/** A canonical public shop route only; no encoded, query, fragment or absolute URLs. */
export function bookingReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 208) return null;
  const match =
    /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)(\/book)?$/.exec(
      value,
    );
  return match &&
    match[1].length <= 100 &&
    match[2].length <= 100 &&
    !reserved.has(match[1])
    ? value
    : null;
}
