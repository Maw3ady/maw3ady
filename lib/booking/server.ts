import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { authConfig } from "@/lib/auth/config";
import { bookingBearer } from "./identity";
import { bookingRpc } from "./rpc";
import { bookingDeadline } from "./deadline";
import { pendingReceipt } from "@/lib/booking-receipts/server";
import {
  appointmentInput,
  appointmentSchema,
  appointmentsInput,
  appointmentsSchema,
  menuInput,
  menuSchema,
  profileSchema,
  restrictionInput,
  restrictionSchema,
  notificationsSchema,
  notificationsInput,
  pendingReceiptSchema,
  uuid,
  type PendingReceiptRead,
  appointmentHistoryInput,
  appointmentHistorySchema,
  depositAttemptsInput,
  depositAttemptsSchema,
  type AttemptCursor,
  appointmentRevisionInput,
  appointmentRevisionSchema,
} from "./policy";

export async function loadPendingReceipt(
  raw: unknown,
): Promise<PendingReceiptRead> {
  const c = await requireBookingContext(),
    parsed = uuid.safeParse(raw);
  if (!parsed.success || !c.token) return { status: "unavailable" };
  try {
    const result = await pendingReceipt(
      c.config,
      c.token,
      parsed.data,
      c.signal,
    );
    return { status: "ready", reservation: pendingReceiptSchema.parse(result) };
  } catch {
    return { status: "unavailable" };
  }
}

export async function loadBookingNotifications(raw: unknown) {
  const c = await requireBookingContext();
  const parsed = notificationsInput.safeParse(raw);
  if (!parsed.success) return null;
  try {
    return await bookingRpc(
      c.config,
      c.token,
      "customer_booking_notifications",
      parsed.data,
      notificationsSchema,
      c.signal,
    );
  } catch {
    return null;
  }
}

export async function bookingContext(required = true) {
  const config = authConfig(),
    signal = bookingDeadline(await headers());
  const jar = await cookies();
  try {
    return {
      config,
      signal,
      ...(await bookingBearer(config, jar.getAll(), signal)),
    };
  } catch (error) {
    if (required) throw error;
    return { config, signal, token: null, user: null };
  }
}
export async function requireBookingContext() {
  try {
    return await bookingContext();
  } catch {
    redirect("/login?returnTo=/account/bookings");
  }
}
export async function loadBookingMenu(raw: unknown) {
  const parsed = menuInput.safeParse(raw);
  if (!parsed.success) return null;
  const config = authConfig();
  try {
    return await bookingRpc(
      config,
      null,
      "public_shop_booking_profile",
      parsed.data,
      menuSchema,
      bookingDeadline(await headers()),
    );
  } catch {
    return null;
  }
}
export async function loadCustomerProfile(required = true) {
  const c = required
    ? await requireBookingContext()
    : await bookingContext(false);
  if (!c.token) return null;
  try {
    return await bookingRpc(
      c.config,
      c.token,
      "customer_booking_profile",
      undefined,
      profileSchema,
      c.signal,
    );
  } catch {
    return null;
  }
}
export async function loadAppointments(raw: unknown) {
  const c = await requireBookingContext(),
    parsed = appointmentsInput.safeParse(raw);
  if (!parsed.success) return null;
  try {
    const result = await bookingRpc(
      c.config,
      c.token,
      "booking_appointments",
      parsed.data,
      appointmentsSchema,
      c.signal,
    );
    return result.shop_id === parsed.data.shop_id &&
      result.mode === (parsed.data.shop_id === null ? "customer" : "owner")
      ? result
      : null;
  } catch {
    return null;
  }
}
export async function loadAppointment(
  raw: unknown,
  pages: {
    historyCursor: number | null;
    attemptsCursor: AttemptCursor | null;
  } = { historyCursor: null, attemptsCursor: null },
) {
  const c = await requireBookingContext(),
    parsed = appointmentInput.safeParse(raw);
  if (!parsed.success) return null;
  try {
    const result = await bookingRpc(
      c.config,
      c.token,
      "booking_appointment_detail",
      parsed.data,
      appointmentSchema,
      c.signal,
    );
    if (
      result.appointment_id !== parsed.data.appointment_id ||
      (parsed.data.shop_id === null
        ? result.mode !== "customer"
        : result.mode !== "owner" || result.shop_id !== parsed.data.shop_id)
    )
      return null;
    if (pages.historyCursor !== null) {
      const input = appointmentHistoryInput.parse({
        ...parsed.data,
        cursor: pages.historyCursor,
        page_size: 25,
      });
      const history = await bookingRpc(
        c.config,
        c.token,
        "booking_appointment_history",
        input,
        appointmentHistorySchema,
        c.signal,
      );
      if (
        history.appointment_id !== result.appointment_id ||
        history.mode !== result.mode
      )
        return null;
      result.history = history.items;
      result.history_next_cursor = history.next_cursor;
    }
    if (pages.attemptsCursor !== null) {
      if (!result.deposit) return null;
      const input = depositAttemptsInput.parse({
        ...parsed.data,
        cursor: pages.attemptsCursor,
        page_size: 25,
      });
      const attempts = await bookingRpc(
        c.config,
        c.token,
        "booking_deposit_attempts",
        input,
        depositAttemptsSchema,
        c.signal,
      );
      if (
        attempts.appointment_id !== result.appointment_id ||
        attempts.mode !== result.mode
      )
        return null;
      result.deposit.attempts = attempts.items;
      result.deposit.attempts_next_cursor = attempts.next_cursor;
    }
    return result;
  } catch {
    return null;
  }
}
export async function loadRestriction(raw: unknown) {
  const c = await requireBookingContext(),
    parsed = restrictionInput.safeParse(raw);
  if (!parsed.success) return null;
  try {
    const result = await bookingRpc(
      c.config,
      c.token,
      "booking_customer_restriction",
      parsed.data,
      restrictionSchema,
      c.signal,
    );
    return result.user_id === parsed.data.user_id &&
      result.shop_id === parsed.data.shop_id
      ? result
      : null;
  } catch {
    return null;
  }
}

/** Historical reads never replace the current appointment or its command version. */
export async function loadAppointmentRevision(raw: unknown) {
  const parsed = appointmentRevisionInput.safeParse(raw);
  if (!parsed.success) return null;
  try {
    const c = await bookingContext();
    const result = await bookingRpc(
      c.config,
      c.token,
      "booking_appointment_revision",
      parsed.data,
      appointmentRevisionSchema,
      c.signal,
    );
    return result.appointment_id === parsed.data.appointment_id &&
      result.revision === parsed.data.revision &&
      (parsed.data.shop_id === null
        ? result.mode === "customer"
        : result.mode === "owner" && result.shop_id === parsed.data.shop_id)
      ? result
      : null;
  } catch {
    return null;
  }
}
