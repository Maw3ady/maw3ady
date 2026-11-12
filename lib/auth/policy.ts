import { z } from "zod";
import { authMessages as messages } from "../i18n/auth-server";
import { bookingReturnPath } from "../booking/return-path";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .email(messages.email);
export const nameSchema = z
  .string()
  .transform((value) => value.replace(/^ +| +$/g, ""))
  .refine(
    (value) =>
      [...value].length >= 1 &&
      [...value].length <= 100 &&
      !/[\u0000-\u001f\u007f-\u009f]/u.test(value),
    messages.name,
  );
export const passwordSchema = z
  .string()
  .min(12, messages.passwordRule)
  .max(128, messages.passwordRule)
  .regex(/[A-Z]/, messages.passwordRule)
  .regex(/[a-z]/, messages.passwordRule)
  .regex(/[0-9]/, messages.passwordRule);
export const codeSchema = z.string().regex(/^\d{6}$/, messages.codeRule);
export const languageSchema = z.enum(["en", "ar", "fr"], {
  error: messages.language,
});

export function localReturnPath(input: unknown): string | null {
  if (input === undefined || input === "") return "/account";
  // Explicit implemented destinations only. Do not accept encoded paths,
  // protocol-relative URLs, backslashes, query strings or arbitrary callbacks.
  return typeof input === "string" &&
    ([
      "/account",
      "/account/bookings",
      "/",
      "/onboarding",
      "/dashboard",
      "/dashboard/appointments",
      "/admin",
    ].includes(input) ||
      bookingReturnPath(input) !== null)
    ? input
    : null;
}

export function validCsrf(
  origin: string | null,
  expectedOrigin: string,
  supplied: unknown,
  stored: string | undefined,
): boolean {
  if (
    origin !== expectedOrigin ||
    typeof supplied !== "string" ||
    !stored ||
    !/^[a-f0-9]{64}$/.test(stored) ||
    supplied.length !== stored.length
  )
    return false;
  let difference = 0;
  for (let i = 0; i < stored.length; i++)
    difference |= supplied.charCodeAt(i) ^ stored.charCodeAt(i);
  return difference === 0;
}

export function formFields(
  data: FormData,
  allowed: string[],
): Record<string, string> | null {
  const result: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  for (const [key, value] of data) {
    if (key.startsWith("$ACTION_")) continue;
    if (
      !allowed.includes(key) ||
      key in result ||
      typeof value !== "string" ||
      value.length > 4096
    )
      return null;
    result[key] = value;
  }
  return result;
}

export class LocalRateLimiter {
  private readonly entries = new Map<
    string,
    { count: number; expires: number; last: number }
  >();
  constructor(private readonly capacity = 4096) {}
  take(
    key: string,
    maximum: number,
    windowMs: number,
    cooldownMs = 0,
    now = Date.now(),
  ): boolean {
    for (const [entryKey, value] of this.entries)
      if (value.expires <= now) this.entries.delete(entryKey);
    const existing = this.entries.get(key);
    if (
      existing &&
      (existing.count >= maximum || now - existing.last < cooldownMs)
    )
      return false;
    if (!existing && this.entries.size >= this.capacity) return false;
    this.entries.set(key, {
      count: (existing?.count ?? 0) + 1,
      expires: existing?.expires ?? now + windowMs,
      last: now,
    });
    return true;
  }
}

export function emailFailure(
  error: { status?: number; code?: string } | null,
): "rate" | "unavailable" | null {
  if (!error) return null;
  if (
    error.status === 429 ||
    error.code === "over_email_send_rate_limit" ||
    error.code === "over_request_rate_limit"
  )
    return "rate";
  // These account-eligibility responses must not enumerate users. Network
  // failures (including SDK status 0), timeouts and unknown provider errors are
  // never converted into a successful send notice.
  if (
    error.status &&
    error.status >= 400 &&
    error.status < 500 &&
    [
      "user_not_found",
      "email_not_confirmed",
      "email_exists",
      "user_already_exists",
    ].includes(error.code ?? "")
  )
    return null;
  return "unavailable";
}
