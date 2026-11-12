import { describe, expect, it } from "vitest";
import {
  addonIds,
  availabilityInput,
  availabilitySchema,
  blockInput,
  commandInput,
  profileInput,
  quoteSchema,
  rescheduleAvailabilityInput,
  notificationCursor,
  notificationsInput,
  notificationsSchema,
  listCursor,
  appointmentHistoryInput,
  depositAttemptsInput,
  appointmentSchema,
  menuSchema,
  publicServicesInput,
  publicServicesSchema,
  appointmentServicesInput,
} from "@/lib/booking/policy";
import { bookingReturnPath } from "@/lib/booking/return-path";
import {
  appointmentDetailHref,
  bookingCursor,
  bookingListHref,
  bookingQuery,
} from "@/lib/booking/query";
import { displayedAttempts } from "@/lib/booking/deposits";
import { remainingBalance } from "@/lib/booking/money";
import { bookingOccurrenceLabels, bookingTime } from "@/lib/booking/calendar";
import {
  addon,
  availability,
  create,
  ids,
  quote,
  selection,
  retainedAppointment,
  retainedAttempt,
  menu,
} from "./ui-fixtures";

describe("booking application policy boundaries", () => {
  it("bounds service pages and keeps optional reschedule configuration separate from management", () => {
    const cursor = { display_order: 9999, service_id: ids.service };
    expect(
      publicServicesInput.safeParse({
        shop_id: ids.shop,
        cursor,
        page_size: 50,
      }).success,
    ).toBe(true);
    for (const raw of [
      {
        shop_id: ids.shop,
        cursor: { ...cursor, display_order: 10000 },
        page_size: 25,
      },
      {
        shop_id: ids.shop,
        cursor: { ...cursor, internal: true },
        page_size: 25,
      },
      { shop_id: ids.shop, cursor, page_size: 51 },
    ])
      expect(publicServicesInput.safeParse(raw).success).toBe(false);
    expect(
      appointmentServicesInput.safeParse({
        appointment_id: ids.appointment,
        shop_id: null,
        cursor: null,
        page_size: 25,
      }).success,
    ).toBe(true);
    expect(
      publicServicesSchema.safeParse({
        shop_id: ids.shop,
        services: [],
        next_cursor: cursor,
      }).success,
    ).toBe(true);
    expect(
      menuSchema.safeParse({
        ...menu,
        services: Array(26).fill(menu.services[0]),
      }).success,
    ).toBe(false);
    const detail = appointmentSchema.parse({
      ...retainedAppointment,
      offering_options: {
        ...retainedAppointment.offering_options,
        selected_service: null,
        unavailable_reason: "calculation_limit_exceeded",
      },
    });
    expect(detail.actions).toEqual(retainedAppointment.actions);
    expect(detail.deposit?.current_attempt_id).toBe(ids.attempt);
  });
  it("bounds private detail pages while pinning the current deposit separately", () => {
    const old = {
      ...retainedAttempt,
      attempt_id: ids.request,
      revision: 2,
      settlement: "refund_due",
    };
    const a = appointmentSchema.parse({
      ...retainedAppointment,
      deposit: { ...retainedAppointment.deposit, attempts: [old] },
    });
    expect(displayedAttempts(a).map((attempt) => attempt.attempt_id)).toEqual([
      ids.attempt,
      ids.request,
    ]);
    expect(
      displayedAttempts(appointmentSchema.parse(retainedAppointment)),
    ).toHaveLength(1);
    const scope = { appointment_id: ids.appointment, shop_id: null };
    expect(
      appointmentHistoryInput.safeParse({ ...scope, cursor: 30, page_size: 25 })
        .success,
    ).toBe(true);
    for (const cursor of [0, -1, "30", 2147483648])
      expect(
        appointmentHistoryInput.safeParse({ ...scope, cursor, page_size: 25 })
          .success,
      ).toBe(false);
    expect(
      depositAttemptsInput.safeParse({
        ...scope,
        cursor: { revision: 3, attempt_id: ids.request },
        page_size: 50,
      }).success,
    ).toBe(true);
    expect(
      depositAttemptsInput.safeParse({
        ...scope,
        cursor: { revision: 3, attempt_id: ids.request, shop_id: ids.shop },
        page_size: 25,
      }).success,
    ).toBe(false);
    const url = new URL(
      appointmentDetailHref(
        { mode: "owner", shopId: ids.shop },
        ids.appointment,
        30,
        { revision: 3, attempt_id: ids.request },
      ),
      "https://fictional.invalid",
    );
    expect(url.searchParams.get("historyCursor")).toBe("30");
    expect(JSON.parse(url.searchParams.get("attemptsCursor")!)).toEqual({
      revision: 3,
      attempt_id: ids.request,
    });
    expect(url.searchParams.get("shop")).toBe(ids.shop);
  });
  it("bounds notification pages and keeps the two list cursors separate", () => {
    const updates = {
      created_at: availability.evaluated_at,
      intent_id: ids.request,
    };
    const appointments = {
      starts_at: availability.slots[0].starts_at,
      appointment_id: ids.appointment,
    };
    expect(
      notificationsInput.safeParse({ limit: 50, cursor: updates }).success,
    ).toBe(true);
    for (const raw of [
      { limit: 0, cursor: null },
      { limit: 51, cursor: null },
      { limit: "25", cursor: null },
      { limit: 25, cursor: appointments },
      {
        limit: 25,
        cursor: { ...updates, created_at: "2027-01-09T10:00:00.000Z" },
      },
      { limit: 25, cursor: updates, user_id: ids.user },
    ])
      expect(notificationsInput.safeParse(raw).success).toBe(false);
    expect(bookingCursor(JSON.stringify(updates), notificationCursor)).toEqual({
      valid: true,
      cursor: updates,
    });
    for (const raw of [
      "x".repeat(513),
      "not-json",
      [JSON.stringify(updates)],
      JSON.stringify(appointments),
    ])
      expect(bookingCursor(raw, notificationCursor).valid).toBe(false);
    expect(bookingCursor(JSON.stringify(appointments), listCursor).valid).toBe(
      true,
    );
    const url = new URL(
      bookingListHref(
        { mode: "owner", shopId: ids.shop },
        appointments,
        updates,
      ),
      "https://fictional.invalid",
    );
    expect(url.pathname).toBe("/dashboard/appointments");
    expect(url.searchParams.get("shop")).toBe(ids.shop);
    expect(JSON.parse(url.searchParams.get("cursor")!)).toEqual(appointments);
    expect(JSON.parse(url.searchParams.get("notificationCursor")!)).toEqual(
      updates,
    );
    expect(notificationsSchema.safeParse([]).success).toBe(false);
    expect(
      notificationsSchema.safeParse({ items: [], next_cursor: updates })
        .success,
    ).toBe(true);
  });
  it("displays retained deposit balance exactly without floating point or negative credit", () => {
    expect(remainingBalance("0.30", "0.10")).toBe("0.20");
    expect(remainingBalance("10000.00", "9999.99")).toBe("0.01");
    expect(remainingBalance("5.00", "5.00")).toBe("0.00");
    expect(remainingBalance("4.99", "5.00")).toBeNull();
    expect(remainingBalance("1e2", "0.00")).toBeNull();
  });
  it("rejects supplied prices, duplicates, foreign shape, seconds and unbounded selections", () => {
    expect(commandInput.safeParse(create).success).toBe(true);
    expect(
      commandInput.safeParse({ ...create, total_amount_usd: "0.01" }).success,
    ).toBe(false);
    expect(
      commandInput.safeParse({ ...create, starts_at: "2027-01-10T10:00:01Z" })
        .success,
    ).toBe(false);
    expect(
      addonIds.safeParse([ids.addon, ids.addon.toUpperCase()]).success,
    ).toBe(false);
    expect(
      addonIds.safeParse(
        Array.from(
          { length: 11 },
          (_, index) =>
            `10000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        ),
      ).success,
    ).toBe(false);
    expect(
      availabilityInput.safeParse({ ...selection, local_date: "2027-02-29" })
        .success,
    ).toBe(false);
    expect(
      rescheduleAvailabilityInput.safeParse({
        ...selection,
        appointment_id: ids.appointment,
        expected_version: 1,
      }).success,
    ).toBe(false);
  });
  it("keeps customer/owner attestations, versions and exact restriction scope explicit", () => {
    const cancellation = {
      operation: "cancel",
      request_id: ids.request,
      appointment_id: ids.appointment,
      expected_version: 1,
      reason: null,
    };
    expect(commandInput.safeParse(cancellation).success).toBe(false);
    expect(
      commandInput.safeParse({ ...cancellation, acting_as: "customer" })
        .success,
    ).toBe(true);
    expect(
      commandInput.safeParse({ ...cancellation, acting_as: "manager" }).success,
    ).toBe(false);
    expect(
      commandInput.safeParse({
        operation: "confirm_deposit",
        request_id: ids.request,
        appointment_id: ids.appointment,
        expected_version: 1,
        attempt_id: ids.attempt,
        received_attested: false,
      }).success,
    ).toBe(false);
    expect(
      commandInput.safeParse({
        operation: "cancel",
        request_id: ids.request,
        appointment_id: ids.appointment,
        expected_version: 0,
        reason: null,
      }).success,
    ).toBe(false);
    expect(
      profileInput.safeParse({
        request_id: ids.request,
        expected_version: null,
        full_name: "Fictional Customer",
        phone: "+96170000000",
      }).success,
    ).toBe(true);
    expect(
      profileInput.safeParse({
        request_id: ids.request,
        expected_version: null,
        full_name: "Fictional Customer",
        phone: "+96170000000",
        user_id: ids.user,
      }).success,
    ).toBe(false);
    expect(
      blockInput.safeParse({
        request_id: ids.request,
        operation: "platform_block",
        shop_id: ids.shop,
        user_id: ids.user,
        expected_version: null,
        reason: "Fictional test reason",
      }).success,
    ).toBe(false);
  });
  it("checks exact price/duration arithmetic and rejects any private availability field", () => {
    expect(quoteSchema.safeParse(quote).success).toBe(true);
    for (const bad of [
      { ...quote, total_amount_usd: "37.49" },
      { ...quote, treatment_duration_minutes: 44 },
      { ...quote, buffer_minutes: 0 },
      { ...quote, addons: [addon, addon] },
      { ...quote, total_amount_usd: "10000.01" },
    ])
      expect(quoteSchema.safeParse(bad).success).toBe(false);
    expect(availabilitySchema.safeParse(availability).success).toBe(true);
    expect(
      availabilitySchema.safeParse({ ...availability, appointments: [] })
        .success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        ...availability,
        slots: [{ ...availability.slots[0], resource_ids: [ids.user] }],
      }).success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        ...availability,
        slots: [availability.slots[0], availability.slots[0]],
      }).success,
    ).toBe(false);
    expect(
      availabilitySchema.safeParse({
        ...availability,
        slots: [
          {
            ...availability.slots[0],
            occupied_ends_at: "2027-01-10T10:59:00Z",
          },
        ],
      }).success,
    ).toBe(false);
  });
  it("permits only canonical shop return routes and the harmless document marker", () => {
    expect(bookingReturnPath("/fictional-coast/fictional-shop/book")).toBe(
      "/fictional-coast/fictional-shop/book",
    );
    for (const value of [
      "//evil.invalid",
      "/admin/customer-blocks",
      "/verify/token",
      "/recover/token",
      "/account/bookings",
      "/api/booking",
      "/x/y?token=secret",
      "/x/y#secret",
      "/x/%2fy",
      "/x/y/unknown",
      "/x/../y",
      "/x/y\n",
      "https://evil.invalid/x/y",
    ])
      expect(bookingReturnPath(value)).toBeNull();
    expect(
      bookingQuery({ shop: ids.shop, __staff_document: ids.request }),
    ).toEqual({ shop: ids.shop });
    expect(bookingQuery({ __staff_document: "untrusted" })).toEqual({
      __staff_document: "untrusted",
    });
  });
  it("labels both retained Beirut fold instants with SQL microsecond rendering", () => {
    const instants = [
      "2026-10-24T20:30:00.000000Z",
      "2026-10-24T21:30:00.000000Z",
    ];
    expect(bookingOccurrenceLabels(instants)).toEqual(["first", "second"]);
    expect(bookingTime(instants[0], true)).toContain("+03:00");
    expect(bookingTime(instants[1], true)).toContain("+02:00");
  });
});
