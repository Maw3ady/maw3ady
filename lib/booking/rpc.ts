import "server-only";
import { z } from "zod";
import type { AuthConfig } from "@/lib/auth/config";
import { BookingFailure } from "./policy";
import { boundedJson, providerError } from "./transport";

export type BookingRpc =
  | "admin_access_state"
  | "admin_landing"
  | "owner_shop_applications"
  | "customer_booking_notifications"
  | "public_shop_booking_profile"
  | "public_booking_services"
  | "appointment_booking_services"
  | "bookable_availability"
  | "appointment_reschedule_availability"
  | "booking_command"
  | "booking_appointments"
  | "booking_appointment_detail"
  | "booking_appointment_revision"
  | "booking_appointment_history"
  | "booking_deposit_attempts"
  | "customer_booking_profile"
  | "customer_booking_profile_command"
  | "booking_customer_restriction"
  | "booking_customer_block";

export async function bookingRpc<T>(
  config: AuthConfig,
  token: string | null,
  rpc: BookingRpc,
  input: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
  options: { mutation?: boolean; calendarProof?: string } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${config.supabaseUrl}/rest/v1/rpc/${rpc}`, {
      method: "POST",
      headers: {
        apikey: config.anonKey,
        Authorization: `Bearer ${token ?? config.anonKey}`,
        "Content-Type": "application/json",
        ...(options.calendarProof
          ? { "X-Maw3ady-Calendar": options.calendarProof }
          : {}),
      },
      body: JSON.stringify(input === undefined ? {} : { input }),
      cache: "no-store",
      redirect: "error",
      signal,
    });
  } catch {
    throw new BookingFailure("temporarily_unavailable", options.mutation);
  }
  let raw: unknown;
  try {
    raw = await boundedJson(
      response,
      signal,
      1048576,
      "calculation_limit_exceeded",
      "temporarily_unavailable",
    );
  } catch (error) {
    if (options.mutation)
      throw new BookingFailure("temporarily_unavailable", true);
    throw error;
  }
  if (!response.ok) {
    const error = providerError(raw, response.status);
    if (error)
      throw new BookingFailure(
        error,
        options.mutation && error === "temporarily_unavailable",
      );
    if (response.status === 401) throw new BookingFailure("not_authorized");
    throw new BookingFailure("temporarily_unavailable", options.mutation);
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success || signal.aborted)
    throw new BookingFailure("temporarily_unavailable", options.mutation);
  return parsed.data;
}
