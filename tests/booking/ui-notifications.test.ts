import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  bearer: vi.fn(),
  rpc: vi.fn(),
  pending: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "x-maw3ady-booking-deadline": String(Date.now() + 30000) }),
  cookies: async () => ({ getAll: () => [] }),
}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("login redirect");
  },
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({ origin: "http://fictional.invalid" }),
}));
vi.mock("@/lib/booking/identity", () => ({ bookingBearer: mock.bearer }));
vi.mock("@/lib/booking/rpc", () => ({ bookingRpc: mock.rpc }));
vi.mock("@/lib/booking-receipts/server", () => ({
  pendingReceipt: mock.pending,
}));
import {
  loadAppointment,
  loadBookingNotifications,
  loadPendingReceipt,
} from "@/lib/booking/server";
import { appointmentSchema } from "@/lib/booking/policy";
import {
  availability,
  ids,
  retainedAppointment,
  retainedAttempt,
} from "./ui-fixtures";
beforeEach(() => {
  vi.resetAllMocks();
  mock.bearer.mockResolvedValue({ token: "identical.verified.token" });
  mock.rpc.mockResolvedValue({ items: [], next_cursor: null });
  mock.pending.mockResolvedValue(null);
});
it("loads complete protected history and attempt pages without losing the current obligation or global deadline", async () => {
  const old = {
    ...retainedAttempt,
    attempt_id: ids.request,
    revision: 2,
    settlement: "refund_due",
  };
  const detail = appointmentSchema.parse(retainedAppointment);
  mock.rpc
    .mockResolvedValueOnce(detail)
    .mockResolvedValueOnce({
      mode: "customer",
      appointment_id: ids.appointment,
      items: [],
      next_cursor: null,
    })
    .mockResolvedValueOnce({
      mode: "customer",
      appointment_id: ids.appointment,
      items: [old],
      next_cursor: null,
    });
  const result = await loadAppointment(
    { appointment_id: ids.appointment, shop_id: null },
    {
      historyCursor: 30,
      attemptsCursor: { revision: 3, attempt_id: ids.request },
    },
  );
  expect(result?.deposit?.current_attempt?.attempt_id).toBe(ids.attempt);
  expect(result?.deposit?.attempts[0].attempt_id).toBe(ids.request);
  expect(mock.rpc.mock.calls.map((call) => call[2])).toEqual([
    "booking_appointment_detail",
    "booking_appointment_history",
    "booking_deposit_attempts",
  ]);
  expect(mock.rpc.mock.calls[1][3]).toEqual({
    appointment_id: ids.appointment,
    shop_id: null,
    cursor: 30,
    page_size: 25,
  });
  for (const call of mock.rpc.mock.calls) {
    expect(call[1]).toBe("identical.verified.token");
    expect(call[5]).toBe(mock.bearer.mock.calls[0][2]);
  }
});
it("fails a private detail page closed if a subpage belongs to another mode", async () => {
  mock.rpc
    .mockResolvedValueOnce(appointmentSchema.parse(retainedAppointment))
    .mockResolvedValueOnce({
      mode: "owner",
      appointment_id: ids.appointment,
      items: [],
      next_cursor: null,
    });
  expect(
    await loadAppointment(
      { appointment_id: ids.appointment, shop_id: null },
      { historyCursor: 30, attemptsCursor: null },
    ),
  ).toBeNull();
});
it("distinguishes a verified empty upload reservation from a failed private status read", async () => {
  expect(await loadPendingReceipt(ids.appointment)).toEqual({
    status: "ready",
    reservation: null,
  });
  expect(mock.pending.mock.calls[0][1]).toBe("identical.verified.token");
  expect(mock.pending.mock.calls[0][2]).toBe(ids.appointment);
  expect(mock.pending.mock.calls[0][3]).toBe(mock.bearer.mock.calls[0][2]);
  mock.pending.mockRejectedValueOnce(new Error("private read unavailable"));
  expect(await loadPendingReceipt(ids.appointment)).toEqual({
    status: "unavailable",
  });
  mock.pending.mockResolvedValueOnce({
    asset_id: ids.request,
    expires_at: "invalid",
  });
  expect(await loadPendingReceipt(ids.appointment)).toEqual({
    status: "unavailable",
  });
});
it("uses the same verified bearer and bounded canonical cursor for a private notification page", async () => {
  const input = {
    limit: 25,
    cursor: { created_at: availability.evaluated_at, intent_id: ids.request },
  };
  expect(await loadBookingNotifications(input)).toEqual({
    items: [],
    next_cursor: null,
  });
  expect(mock.rpc.mock.calls[0][1]).toBe("identical.verified.token");
  expect(mock.rpc.mock.calls[0][2]).toBe("customer_booking_notifications");
  expect(mock.rpc.mock.calls[0][3]).toEqual(input);
  expect(mock.rpc.mock.calls[0][5]).toBe(mock.bearer.mock.calls[0][2]);
});
it("rejects unknown cursor authority and requires current verified identity before reading", async () => {
  expect(
    await loadBookingNotifications({
      limit: 25,
      cursor: null,
      user_id: ids.user,
    }),
  ).toBeNull();
  expect(mock.rpc).not.toHaveBeenCalled();
  mock.bearer.mockRejectedValueOnce(new Error("revoked identity"));
  await expect(
    loadBookingNotifications({ limit: 25, cursor: null }),
  ).rejects.toThrow("login redirect");
  expect(mock.rpc).not.toHaveBeenCalled();
});
