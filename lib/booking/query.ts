import type { z } from "zod";
import {
  uuid,
  type AppointmentCursor,
  type NotificationCursor,
  type AttemptCursor,
} from "./policy";

/** The accepted navigation fallback adds only this non-authoritative marker. */
export function bookingQuery(
  raw: Record<string, string | string[] | undefined>,
) {
  const result = { ...raw };
  if (
    result.__staff_document !== undefined &&
    uuid.safeParse(result.__staff_document).success
  )
    delete result.__staff_document;
  return result;
}

export function appointmentDetailHref(
  location: BookingListLocation,
  appointmentId: string,
  historyCursor: number | null,
  attemptsCursor: AttemptCursor | null,
  revision: number | null = null,
) {
  const query = new URLSearchParams();
  if (location.mode === "owner") query.set("shop", location.shopId);
  if (historyCursor !== null)
    query.set("historyCursor", JSON.stringify(historyCursor));
  if (attemptsCursor)
    query.set("attemptsCursor", JSON.stringify(attemptsCursor));
  if (revision !== null) query.set("revision", String(revision));
  const base =
    location.mode === "owner" ? "/dashboard/appointments" : "/account/bookings";
  return `${base}/${appointmentId}${query.size ? `?${query}` : ""}`;
}

export function bookingCursor<T>(value: unknown, schema: z.ZodType<T>) {
  if (value === undefined) return { valid: true, cursor: null };
  if (typeof value !== "string" || value.length > 512)
    return { valid: false, cursor: null };
  try {
    const parsed = schema.safeParse(JSON.parse(value));
    return parsed.success
      ? { valid: true, cursor: parsed.data }
      : { valid: false, cursor: null };
  } catch {
    return { valid: false, cursor: null };
  }
}

export type BookingListLocation =
  { mode: "customer" } | { mode: "owner"; shopId: string };
export function bookingListHref(
  location: BookingListLocation,
  cursor: AppointmentCursor | null,
  notifications: NotificationCursor | null,
) {
  const query = new URLSearchParams();
  if (location.mode === "owner") query.set("shop", location.shopId);
  if (cursor) query.set("cursor", JSON.stringify(cursor));
  if (notifications)
    query.set("notificationCursor", JSON.stringify(notifications));
  const base =
    location.mode === "owner" ? "/dashboard/appointments" : "/account/bookings";
  return `${base}${query.size ? `?${query}` : ""}`;
}
