import { isValidElement, type ComponentProps } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({
  deadline: "",
  pendingReceipt: vi.fn(),
  formContext: vi.fn(),
  redirect: vi.fn(() => {
    throw new Error("login redirect");
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "x-maw3ady-booking-deadline": request.deadline }),
  cookies: async () => ({
    getAll: () => [
      {
        name: "maw3ady-session",
        value: JSON.stringify({ access_token: "same.provider-verified.token" }),
      },
    ],
  }),
}));
vi.mock("next/navigation", () => ({ redirect: request.redirect }));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://fictional.invalid",
    supabaseUrl: "http://fictional.invalid",
    anonKey: "fictional-public-key",
    secret: "fictional-unused",
    secure: false,
  }),
  cookieName: () => "maw3ady-session",
}));
vi.mock("@/lib/auth/server", () => ({ getFormContext: request.formContext }));
vi.mock("@/lib/booking-receipts/server", () => ({
  pendingReceipt: request.pendingReceipt,
}));
vi.mock("@/components/booking/appointment-detail", () => ({
  AppointmentDetail: () => null,
}));
vi.mock("@/components/booking/shell", () => ({ BookingShell: () => null }));

import CustomerAppointmentPage from "@/app/account/bookings/[id]/page";
import OwnerAppointmentPage from "@/app/dashboard/appointments/[id]/page";
import { AppointmentDetail } from "@/components/booking/appointment-detail";
import { appointmentSchema } from "@/lib/booking/policy";
import { ids, retainedAppointment } from "./ui-fixtures";

const now = 1800000000000;
let currentTime: number;
let budget: AbortController;
beforeEach(() => {
  vi.resetAllMocks();
  currentTime = now;
  budget = new AbortController();
  request.deadline = String(now + 11000);
  request.formContext.mockResolvedValue({ csrfToken: "a".repeat(64) });
  request.pendingReceipt.mockResolvedValue(null);
  vi.spyOn(Date, "now").mockImplementation(() => currentTime);
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(budget.signal);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each(["customer", "owner"] as const)(
  "keeps the actual %s detail page and current management when optional history exhausts its inherited deadline",
  async (mode) => {
    const appointment = appointmentSchema.parse({
      ...retainedAppointment,
      mode,
      actions: mode === "customer" ? ["upload_receipt", "cancel"] : ["cancel"],
      ...(mode === "owner"
        ? {
            customer: {
              user_id: ids.user,
              name: "Fictional customer",
              phone: "+96170000000",
              email: "fictional@example.invalid",
            },
            resources: [],
          }
        : {}),
    });
    const restriction = {
      user_id: ids.user,
      shop_id: ids.shop,
      version: null,
      is_blocked: false,
      reason: null,
    };
    let historyStarted!: () => void;
    const started = new Promise<void>((resolve) => (historyStarted = resolve));
    const cancelled = vi.fn();
    const paths: string[] = [];
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      const pathname = new URL(String(url)).pathname;
      paths.push(pathname);
      if (pathname === "/auth/v1/user")
        return Response.json({
          id: ids.user,
          email: "fictional@example.invalid",
          email_confirmed_at: "2026-01-01T00:00:00Z",
        });
      if (pathname.endsWith("/booking_appointment_detail"))
        return Response.json(appointment);
      if (pathname.endsWith("/booking_customer_restriction"))
        return Response.json(restriction);
      if (pathname.endsWith("/booking_appointment_revision")) {
        historyStarted();
        return new Response(new ReadableStream({ cancel: cancelled }));
      }
      throw new Error("Unexpected private read");
    });
    vi.stubGlobal("fetch", fetcher);
    const page =
      mode === "customer" ? CustomerAppointmentPage : OwnerAppointmentPage;
    const pending = page({
      params: Promise.resolve({ id: ids.appointment }),
      searchParams: Promise.resolve({
        revision: "1",
        ...(mode === "owner" ? { shop: ids.shop } : {}),
      }),
    });
    await started;
    // Expire both the absolute deadline and the in-flight transport signal. A
    // later requireBookingContext would now redirect instead of rendering.
    currentTime = now + 11000;
    budget.abort();
    const result = await pending;
    expect(request.redirect).not.toHaveBeenCalled();
    expect(cancelled).toHaveBeenCalledOnce();
    expect(isValidElement<{ children: unknown }>(result)).toBe(true);
    const detail = result.props.children;
    if (!isValidElement<ComponentProps<typeof AppointmentDetail>>(detail))
      throw new Error("Expected retained appointment detail");
    expect(detail.type).toBe(AppointmentDetail);
    expect(detail.props).toMatchObject({
      appointment,
      historicalRevision: null,
      requestedRevision: 1,
      revisionRequested: true,
      csrfToken: "a".repeat(64),
      ...(mode === "customer"
        ? { pendingReceipt: { status: "ready", reservation: null } }
        : { restriction }),
    });
    expect(detail.props.appointment.actions).toContain("cancel");
    expect(request.formContext).toHaveBeenCalledOnce();
    expect(paths.at(-1)).toBe("/rest/v1/rpc/booking_appointment_revision");
    if (mode === "customer")
      expect(request.pendingReceipt).toHaveBeenCalledOnce();
    else expect(paths).toContain("/rest/v1/rpc/booking_customer_restriction");
  },
);
