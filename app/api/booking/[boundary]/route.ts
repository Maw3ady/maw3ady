import { cookies } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { calendarProof } from "@/lib/availability/calendar";
import { bookingBearer } from "@/lib/booking/identity";
import { bookingRpc } from "@/lib/booking/rpc";
import {
  availabilityInput,
  rescheduleAvailabilityInput,
  availabilitySchema,
  restrictionInput,
  restrictionSchema,
  publicServicesInput,
  publicServicesSchema,
  appointmentServicesInput,
  appointmentServicesSchema,
  BookingFailure,
} from "@/lib/booking/policy";
import { boundedJson, failureResponse } from "@/lib/booking/transport";
import { bookingDeadline } from "@/lib/booking/deadline";
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(
  request: Request,
  context: { params: Promise<{ boundary: string }> },
) {
  try {
    const signal = bookingDeadline(request.headers, request.signal);
    const { boundary } = await context.params;
    if (
      ![
        "availability",
        "customer-availability",
        "reschedule-availability",
        "restriction",
        "services",
        "reschedule-services",
      ].includes(boundary) ||
      new URL(request.url).search ||
      request.headers.get("content-type")?.split(";")[0].trim() !==
        "application/json"
    )
      throw new BookingFailure("invalid_request");
    const config = authConfig(),
      jar = await cookies();
    if (
      !validCsrf(
        request.headers.get("origin"),
        config.origin,
        request.headers.get("x-csrf-token"),
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      throw new BookingFailure("csrf");
    const raw = await boundedJson(request, signal, 4096);
    const token =
      boundary === "availability" || boundary === "services"
        ? null
        : (await bookingBearer(config, jar.getAll(), signal)).token;
    if (boundary === "services") {
      const input = publicServicesInput.safeParse(raw);
      if (!input.success) throw new BookingFailure("invalid_request");
      const result = await bookingRpc(
        config,
        token,
        "public_booking_services",
        input.data,
        publicServicesSchema,
        signal,
      );
      if (result.shop_id !== input.data.shop_id)
        throw new BookingFailure("temporarily_unavailable");
      return Response.json(result, {
        headers: {
          "Cache-Control": "private, no-store",
          Vary: "Cookie",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (boundary === "reschedule-services") {
      const input = appointmentServicesInput.safeParse(raw);
      if (!input.success) throw new BookingFailure("invalid_request");
      const result = await bookingRpc(
        config,
        token,
        "appointment_booking_services",
        input.data,
        appointmentServicesSchema,
        signal,
      );
      if (
        result.appointment_id !== input.data.appointment_id ||
        result.mode !== (input.data.shop_id === null ? "customer" : "owner")
      )
        throw new BookingFailure("temporarily_unavailable");
      return Response.json(result, {
        headers: {
          "Cache-Control": "private, no-store",
          Vary: "Cookie",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (boundary === "restriction") {
      const input = restrictionInput.safeParse(raw);
      if (!input.success) throw new BookingFailure("invalid_request");
      const result = await bookingRpc(
        config,
        token,
        "booking_customer_restriction",
        input.data,
        restrictionSchema,
        signal,
      );
      if (
        result.user_id !== input.data.user_id ||
        result.shop_id !== input.data.shop_id
      )
        throw new BookingFailure("temporarily_unavailable");
      return Response.json(result, {
        headers: {
          "Cache-Control": "private, no-store",
          Vary: "Cookie",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    const input = (
      boundary === "reschedule-availability"
        ? rescheduleAvailabilityInput
        : availabilityInput
    ).safeParse(raw);
    if (!input.success) throw new BookingFailure("invalid_request");
    let proof: string;
    try {
      proof = await calendarProof(input.data.local_date);
    } catch {
      throw new BookingFailure("timezone_unavailable");
    }
    const result = await bookingRpc(
      config,
      token,
      boundary === "reschedule-availability"
        ? "appointment_reschedule_availability"
        : "bookable_availability",
      input.data,
      availabilitySchema,
      signal,
      { calendarProof: proof },
    );
    if (
      result.local_date !== input.data.local_date ||
      result.quote.service.service_id !== input.data.service_id ||
      result.quote.addons
        .map((item) => item.addon_id)
        .sort()
        .join(",") !== input.data.addon_ids.join(",") ||
      result.customer_eligibility !== (token ? "evaluated" : "not_evaluated")
    )
      throw new BookingFailure("temporarily_unavailable");
    return Response.json(result, {
      headers: {
        "Cache-Control": "private, no-store",
        Vary: "Cookie",
        "X-Maw3ady-Calendar": proof,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return failureResponse(error);
  }
}
export function GET() {
  return failureResponse(new BookingFailure("invalid_request"));
}
