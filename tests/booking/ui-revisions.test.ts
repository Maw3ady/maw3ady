// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
const mocks = vi.hoisted(() => ({
  bearer: vi.fn(),
  deadline: vi.fn(),
  action: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ getAll: () => [] }),
}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("login redirect");
  },
}));
vi.mock("next/link", () => ({
  default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", props),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://fictional.invalid",
    supabaseUrl: "http://fictional.invalid",
    anonKey: "fictional-public-key",
    secure: false,
  }),
}));
vi.mock("@/lib/booking/identity", () => ({ bookingBearer: mocks.bearer }));
vi.mock("@/lib/booking/deadline", () => ({ bookingDeadline: mocks.deadline }));
vi.mock("@/lib/booking-receipts/server", () => ({ pendingReceipt: vi.fn() }));
vi.mock("@/lib/booking/actions", () => ({
  bookingAction: mocks.action,
  customerBlockAction: mocks.action,
}));
vi.mock("@/lib/booking/navigation", () => ({
  registerBookingNavigation: ({ ready }: { ready: () => void }) => {
    ready();
    return () => {};
  },
}));
import { loadAppointmentRevision } from "@/lib/booking/server";
import {
  appointmentRevisionInput,
  appointmentRevisionSchema,
  appointmentSchema,
  BookingFailure,
} from "@/lib/booking/policy";
import { appointmentDetailHref, bookingCursor } from "@/lib/booking/query";
import { AppointmentDetail } from "@/components/booking/appointment-detail";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { historicalRevision, ids, retainedAppointment } from "./ui-fixtures";

const input = { appointment_id: ids.appointment, shop_id: null, revision: 1 };
let signal: AbortSignal;
beforeEach(() => {
  vi.resetAllMocks();
  signal = new AbortController().signal;
  mocks.deadline.mockReturnValue(signal);
  mocks.bearer.mockResolvedValue({
    token: "same.verified.token",
    user: { id: ids.user },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reads only an exact authorized immutable revision with the verified bearer and inherited budget", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json(historicalRevision));
  vi.stubGlobal("fetch", fetcher);
  expect(await loadAppointmentRevision(input)).toEqual(historicalRevision);
  expect(mocks.bearer).toHaveBeenCalledOnce();
  expect(fetcher).toHaveBeenCalledOnce();
  const [url, options] = fetcher.mock.calls[0];
  expect(String(url)).toMatch(/booking_appointment_revision$/);
  expect(JSON.parse(options.body)).toEqual({ input });
  expect(options.signal).toBe(signal);
  expect(options.cache).toBe("no-store");
  expect(new Headers(options.headers).get("authorization")).toBe(
    "Bearer same.verified.token",
  );
});

it("rejects invalid selectors and a revoked identity without dispatching a revision read", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  for (const revision of [0, -1, 2147483648, "1", null]) {
    expect(await loadAppointmentRevision({ ...input, revision })).toBeNull();
  }
  expect(
    await loadAppointmentRevision({ ...input, user_id: ids.user }),
  ).toBeNull();
  expect(mocks.bearer).not.toHaveBeenCalled();
  mocks.bearer.mockRejectedValue(new BookingFailure("not_authorized"));
  expect(await loadAppointmentRevision(input)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("keeps owner-only facts out of customer responses and rejects wrong revision, target or actor context", async () => {
  const owner = {
    ...historicalRevision,
    mode: "owner",
    customer: {
      user_id: ids.user,
      name: "Fictional customer",
      phone: "+96170000000",
      email: "fictional@example.invalid",
    },
    resources: [
      {
        resource_id: ids.request,
        name: "Fictional retained room",
        resource_type: "room",
      },
    ],
  };
  const fetcher = vi.fn().mockResolvedValue(Response.json(owner));
  vi.stubGlobal("fetch", fetcher);
  expect(
    await loadAppointmentRevision({ ...input, shop_id: ids.shop }),
  ).toEqual(owner);
  for (const wrong of [
    owner,
    { ...historicalRevision, revision: 2 },
    { ...historicalRevision, appointment_id: ids.request },
    { ...historicalRevision, customer: owner.customer },
    { ...historicalRevision, resources: owner.resources },
    { ...historicalRevision, actions: ["cancel"] },
    { ...historicalRevision, status: "confirmed" },
  ]) {
    fetcher.mockResolvedValue(Response.json(wrong));
    expect(await loadAppointmentRevision(input)).toBeNull();
  }
  fetcher.mockResolvedValue(Response.json({ ...owner, shop_id: ids.request }));
  expect(
    await loadAppointmentRevision({ ...input, shop_id: ids.shop }),
  ).toBeNull();
  expect(
    appointmentRevisionSchema.safeParse({ ...historicalRevision, version: 1 })
      .success,
  ).toBe(false);
});

it("leaves an unavailable historical read separate from current management", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json(
          { code: "PT404", message: "unavailable" },
          { status: 404 },
        ),
      ),
  );
  expect(await loadAppointmentRevision(input)).toBeNull();
  const appointment = appointmentSchema.parse({
    ...retainedAppointment,
    actions: ["cancel"],
  });
  render(
    React.createElement(AppointmentDetail, {
      appointment,
      csrfToken: "a".repeat(64),
      initialDate: "2027-01-10",
      historicalRevision: null,
      requestedRevision: 1,
      revisionRequested: true,
    }),
  );
  expect(screen.getByRole("alert").textContent).toBe(
    copy.savedTermsUnavailable,
  );
  expect(screen.getByRole("option", { name: copy.cancel })).toBeTruthy();
  expect(screen.getByText(copy.currentAttempt)).toBeTruthy();
});

it("shows immutable terms with no historical mutation controls and keeps commands on the current version", async () => {
  const appointment = appointmentSchema.parse({
    ...retainedAppointment,
    version: 9,
    actions: ["cancel"],
    history: [
      {
        operation: "create",
        version: 1,
        revision: 1,
        changed_at: historicalRevision.created_at,
        reason: null,
      },
    ],
  });
  const previous = appointmentRevisionSchema.parse({
    ...historicalRevision,
    service: {
      ...historicalRevision.service,
      name: "Fictional former treatment",
    },
  });
  mocks.action.mockResolvedValue({
    status: "error",
    code: "temporarily_unavailable",
    uncertain: true,
  });
  render(
    React.createElement(AppointmentDetail, {
      appointment,
      csrfToken: "a".repeat(64),
      initialDate: "2027-01-10",
      historicalRevision: previous,
      requestedRevision: 1,
      revisionRequested: true,
    }),
  );
  const saved = screen.getByRole("region", { name: `${copy.savedTerms} 1` });
  expect(within(saved).getByText("Fictional former treatment")).toBeTruthy();
  expect(within(saved).getByText(copy.noSavedDeposit)).toBeTruthy();
  expect(
    saved.querySelector("time[datetime='2027-01-10T10:00:00.000000Z']"),
  ).toBeTruthy();
  expect(within(saved).queryByRole("button")).toBeNull();
  expect(within(saved).queryByRole("combobox")).toBeNull();
  expect(
    screen
      .getByRole("link", { name: `${copy.viewSavedTerms} 1` })
      .getAttribute("href"),
  ).toContain("revision=1");
  fireEvent.change(screen.getByLabelText(copy.action), {
    target: { value: "cancel" },
  });
  fireEvent.click(
    screen.getByLabelText(`${copy.cancel}: ${copy.actionConfirm}`),
  );
  fireEvent.click(screen.getByRole("button", { name: copy.actionConfirm }));
  await waitFor(() => expect(mocks.action).toHaveBeenCalledOnce());
  expect(
    JSON.parse(String(mocks.action.mock.calls[0][0].get("payload"))),
  ).toMatchObject({
    appointment_id: ids.appointment,
    expected_version: 9,
    operation: "cancel",
    acting_as: "customer",
  });
});

it("preserves independent cursors and selected revision without permitting an unbounded selector", () => {
  const attempt = { revision: 3, attempt_id: ids.attempt };
  const url = new URL(
    appointmentDetailHref(
      { mode: "owner", shopId: ids.shop },
      ids.appointment,
      31,
      attempt,
      2,
    ),
    "https://fictional.invalid",
  );
  expect(url.searchParams.get("revision")).toBe("2");
  expect(url.searchParams.get("historyCursor")).toBe("31");
  expect(JSON.parse(url.searchParams.get("attemptsCursor")!)).toEqual(attempt);
  expect(url.searchParams.get("shop")).toBe(ids.shop);
  expect(
    bookingCursor(
      url.searchParams.get("revision"),
      appointmentRevisionInput.shape.revision,
    ),
  ).toEqual({ valid: true, cursor: 2 });
  for (const value of ["null", "[]", '"2"', "2147483648", ["1", "2"]])
    expect(
      bookingCursor(value, appointmentRevisionInput.shape.revision).valid,
    ).toBe(false);
});
