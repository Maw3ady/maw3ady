// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
const mocks = vi.hoisted(() => ({ action: vi.fn(), proof: vi.fn() }));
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
vi.mock("@/lib/availability/calendar", async (original) => ({
  ...(await original<typeof import("@/lib/availability/calendar")>()),
  calendarProof: mocks.proof,
}));
vi.mock("next/link", () => ({
  default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", props),
}));
import { useBookingMutation } from "@/components/booking/use-mutation";
import { BookingWizard } from "@/components/booking/wizard";
import { QuoteSummary } from "@/components/booking/quote";
import { BookingUpdates } from "@/components/booking/notifications";
import { ReceiptUpload } from "@/components/booking/receipt-upload";
import { AppointmentDetail } from "@/components/booking/appointment-detail";
import {
  menuSchema,
  appointmentSchema,
  quoteSchema,
  type MutationResult,
} from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import {
  availability,
  create,
  ids,
  menu,
  quote,
  retainedAppointment,
  retainedAttempt,
} from "./ui-fixtures";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.proof.mockResolvedValue("c".repeat(64));
});
it("focuses committed availability results without depending on a timer", async () => {
  vi.useFakeTimers();
  try {
    const parsed = menuSchema.parse(menu);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () =>
        Response.json(availability, {
          headers: { "X-Maw3ady-Calendar": "c".repeat(64) },
        }),
      ),
    );
    render(
      React.createElement(BookingWizard, {
        shop: parsed.shop,
        services: parsed.services,
        csrfToken: "a".repeat(64),
        authenticated: false,
        customerReady: false,
        initialDate: availability.local_date,
      }),
    );
    fireEvent.change(screen.getByLabelText(copy.service), {
      target: { value: ids.service },
    });
    for (let round = 0; round < 2; round++) {
      fireEvent.click(screen.getByLabelText(/Fictional extra/));
      await act(async () => {
        fireEvent.submit(screen.getByLabelText(copy.date).closest("form")!);
      });
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: copy.slots }),
      );
      fireEvent.click(screen.getByLabelText(/Fictional extra/));
      expect(screen.queryByRole("heading", { name: copy.slots })).toBeNull();
    }
  } finally {
    vi.useRealTimers();
  }
});
it("replaces service pages while retaining the chosen service and add-ons, including an empty traversable page", async () => {
  const parsed = menuSchema.parse(menu),
    other = {
      ...parsed.services[0],
      service_id: ids.user,
      name: "Second fictional service",
    },
    cursor = { display_order: 1, service_id: ids.service },
    next = { display_order: 2, service_id: ids.user };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        shop_id: ids.shop,
        services: [other],
        next_cursor: next,
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ shop_id: ids.shop, services: [], next_cursor: next }),
    )
    .mockResolvedValueOnce(
      Response.json({
        shop_id: ids.user,
        services: [other],
        next_cursor: null,
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  render(
    React.createElement(BookingWizard, {
      shop: parsed.shop,
      services: parsed.services,
      servicesCursor: cursor,
      csrfToken: "a".repeat(64),
      authenticated: false,
      customerReady: false,
      initialDate: "2027-01-10",
    }),
  );
  fireEvent.change(screen.getByLabelText(copy.service), {
    target: { value: ids.service },
  });
  fireEvent.click(screen.getByLabelText(/Fictional extra/));
  fireEvent.click(screen.getByRole("button", { name: copy.moreServices }));
  await screen.findByRole("option", { name: /Second fictional service/ });
  expect((screen.getByLabelText(copy.service) as HTMLSelectElement).value).toBe(
    ids.service,
  );
  expect(
    (screen.getByLabelText(/Fictional extra/) as HTMLInputElement).checked,
  ).toBe(true);
  expect(screen.getByText(copy.selectedServiceKept)).toBeTruthy();
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
    shop_id: ids.shop,
    cursor,
    page_size: 25,
  });
  fireEvent.click(screen.getByRole("button", { name: copy.moreServices }));
  await screen.findByText(copy.noServicesPage);
  expect(
    screen.queryByRole("option", { name: /Second fictional service/ }),
  ).toBeNull();
  expect(
    (
      screen.getByRole("button", {
        name: copy.moreServices,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  expect(
    (screen.getByLabelText(/Fictional extra/) as HTMLInputElement).checked,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: copy.firstServices }));
  await screen.findByText(copy.errors.temporarily_unavailable);
  expect(
    screen.queryByRole("option", { name: /Second fictional service/ }),
  ).toBeNull();
});
it("loads protected offering pages independently with the current selected service pinned", async () => {
  const appointment = appointmentSchema.parse(retainedAppointment);
  const fetcher = vi.fn().mockImplementation(async () =>
    Response.json({
      mode: "customer",
      appointment_id: ids.appointment,
      services: [],
      next_cursor: null,
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  render(
    React.createElement(
      React.StrictMode,
      null,
      React.createElement(BookingWizard, {
        shop: appointment.shop,
        services: appointment.offering_options.services,
        appointment,
        csrfToken: "a".repeat(64),
        authenticated: true,
        customerReady: true,
        initialDate: "2027-01-10",
      }),
    ),
  );
  await screen.findByText(copy.noServicesPage);
  expect(fetcher.mock.calls.at(-1)![0]).toBe(
    "/api/booking/reschedule-services",
  );
  expect(JSON.parse(fetcher.mock.calls.at(-1)![1].body)).toEqual({
    appointment_id: ids.appointment,
    shop_id: null,
    cursor: null,
    page_size: 25,
  });
  expect((screen.getByLabelText(copy.service) as HTMLSelectElement).value).toBe(
    ids.service,
  );
  expect(
    (screen.getByLabelText(/Fictional extra/) as HTMLInputElement).checked,
  ).toBe(true);
});
it("keeps cancellation and deposit management available when optional reschedule configuration exceeds its bound", () => {
  const appointment = appointmentSchema.parse({
    ...retainedAppointment,
    actions: ["cancel", "reschedule"],
    offering_options: {
      ...retainedAppointment.offering_options,
      selected_service: null,
      unavailable_reason: "calculation_limit_exceeded",
    },
  });
  render(
    React.createElement(AppointmentDetail, {
      appointment,
      csrfToken: "a".repeat(64),
      initialDate: "2027-01-10",
    }),
  );
  expect(screen.getByText(copy.rescheduleMenuUnavailable)).toBeTruthy();
  expect(screen.getByRole("option", { name: copy.cancel })).toBeTruthy();
  expect(screen.getByText(copy.currentAttempt)).toBeTruthy();
  expect(screen.queryByLabelText(copy.service)).toBeNull();
});
it.each([
  { name: "missing", outcome: undefined },
  { name: "null", outcome: null },
  { name: "empty", outcome: {} },
  { name: "unknown error", outcome: { status: "error", code: "unknown" } },
  {
    name: "uncertain PT503",
    outcome: {
      status: "error",
      code: "temporarily_unavailable",
      uncertain: true,
    },
  },
  {
    name: "client abort",
    outcome: { status: "error", code: "unknown", uncertain: true },
  },
  { name: "missing receipt", outcome: { status: "success" } },
])(
  "retains exact retry for a $name resolved action outcome",
  async ({ outcome }) => {
    const success = vi.fn();
    const action = vi
      .fn<(form: FormData) => Promise<MutationResult<{ id: string }>>>()
      .mockImplementation(
        async () => outcome as MutationResult<{ id: string }>,
      );
    function Harness() {
      const mutation = useBookingMutation("csrf", action, success);
      return React.createElement(
        "div",
        null,
        React.createElement(
          "button",
          { onClick: () => void mutation.send(create) },
          "Send malformed",
        ),
        mutation.feedback,
      );
    }
    render(React.createElement(Harness));
    fireEvent.click(screen.getByText("Send malformed"));
    await screen.findByText(copy.retryHelp);
    expect(success).not.toHaveBeenCalled();
    expect(action).toHaveBeenCalledTimes(1);
    const original = action.mock.calls[0][0].get("payload");
    fireEvent.click(screen.getByRole("button", { name: copy.retry }));
    await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
    expect(action.mock.calls[1][0].get("payload")).toBe(original);
  },
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function pendingAppointment() {
  const attempt = {
    ...retainedAttempt,
    review_state: "pending",
    settlement: "none",
    received_amount_usd: "0.00",
  };
  return appointmentSchema.parse({
    ...retainedAppointment,
    status: "pending_deposit",
    actions: ["upload_receipt"],
    deposit: {
      ...retainedAppointment.deposit,
      current_attempt: attempt,
      earliest_unpaid_deadline: attempt.payment_deadline,
      attempts: [attempt],
    },
  });
}
it("requires a successful reservation read before enabling a new upload", () => {
  render(
    React.createElement(ReceiptUpload, {
      appointment: pendingAppointment(),
      csrfToken: "a".repeat(64),
      pendingReceipt: { status: "unavailable" },
    }),
  );
  expect(screen.getByRole("alert").textContent).toBe(
    copy.receiptStatusUnavailable,
  );
  expect(screen.queryByLabelText(copy.file)).toBeNull();
  expect(
    screen.getByRole("button", { name: copy.refreshReceipt }),
  ).toBeTruthy();
});
it("can abandon an unfinished upload after reload and freezes an uncertain exact retry", async () => {
  const fetcher = vi.fn().mockRejectedValue(new Error("response lost"));
  vi.stubGlobal("fetch", fetcher);
  render(
    React.createElement(ReceiptUpload, {
      appointment: pendingAppointment(),
      csrfToken: "a".repeat(64),
      pendingReceipt: {
        status: "ready",
        reservation: {
          asset_id: ids.request,
          expires_at: availability.evaluated_at,
        },
      },
    }),
  );
  expect(screen.queryByLabelText(copy.file)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: copy.abandonReceipt }));
  await screen.findByText(copy.retryHelp);
  expect(
    (
      screen.getByRole("button", {
        name: copy.abandonReceipt,
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(fetcher.mock.calls[0][0]).toBe("/api/booking/receipt/abandon");
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
    asset_id: ids.request,
    csrfToken: "a".repeat(64),
  });
  fireEvent.click(screen.getByRole("button", { name: copy.retry }));
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
  expect(fetcher.mock.calls[1][1].body).toBe(fetcher.mock.calls[0][1].body);
});
it("keeps older notifications reachable on a filtered empty page without resetting appointment pagination", () => {
  const next = {
    created_at: availability.evaluated_at,
    intent_id: ids.request,
  };
  const cursor = {
    starts_at: availability.slots[0].starts_at,
    appointment_id: ids.appointment,
  };
  render(
    React.createElement(BookingUpdates, {
      notifications: { items: [], next_cursor: next },
      location: { mode: "owner", shopId: ids.shop },
      appointmentCursor: cursor,
    }),
  );
  expect(screen.getByText(copy.noUpdates)).toBeTruthy();
  const url = new URL(
    screen.getByRole("link", { name: copy.olderUpdates }).getAttribute("href")!,
    "https://fictional.invalid",
  );
  expect(JSON.parse(url.searchParams.get("cursor")!)).toEqual(cursor);
  expect(JSON.parse(url.searchParams.get("notificationCursor")!)).toEqual(next);
  expect(url.searchParams.get("shop")).toBe(ids.shop);
  const first = new URL(
    screen
      .getByRole("link", { name: copy.latestUpdates })
      .getAttribute("href")!,
    "https://fictional.invalid",
  );
  expect(first.searchParams.get("notificationCursor")).toBeNull();
  expect(JSON.parse(first.searchParams.get("cursor")!)).toEqual(cursor);
});
it("shows carried confirmed credit and its original refund terms instead of asking for another deposit", () => {
  const changedQuote = quoteSchema.parse({
    ...quote,
    deposit: {
      ...quote.deposit,
      required: true,
      amount_usd: "5.00",
      instructions: "Fictional new instructions",
      refundable: true,
    },
  });
  render(
    React.createElement(QuoteSummary, {
      quote: changedQuote,
      appointment: appointmentSchema.parse({
        ...retainedAppointment,
        deposit: { ...retainedAppointment.deposit, attempts: [] },
      }),
    }),
  );
  expect(screen.getByText(copy.retainedCreditHelp)).toBeTruthy();
  expect(screen.getByText(copy.nonrefundable)).toBeTruthy();
  expect(screen.getByText(`${copy.balance}: USD 32.50`)).toBeTruthy();
  expect(screen.queryByText("Fictional new instructions")).toBeNull();
});
it("shows the retained unpaid deadline when a reschedule still requires a deposit", () => {
  const changedQuote = quoteSchema.parse({
    ...quote,
    deposit: {
      ...quote.deposit,
      required: true,
      amount_usd: "5.00",
      instructions: "Fictional instructions",
    },
  });
  const original = retainedAppointment.deposit.attempts[0];
  const appointment = appointmentSchema.parse({
    ...retainedAppointment,
    status: "pending_deposit",
    deposit: {
      ...retainedAppointment.deposit,
      earliest_unpaid_deadline: original.payment_deadline,
      current_attempt: {
        ...original,
        review_state: "pending",
        settlement: "none",
        received_amount_usd: "0.00",
      },
      attempts: [
        {
          ...original,
          review_state: "pending",
          settlement: "none",
          received_amount_usd: "0.00",
        },
      ],
    },
  });
  render(
    React.createElement(QuoteSummary, { quote: changedQuote, appointment }),
  );
  expect(
    screen.getByText(copy.retainedDeadlineHelp, { exact: false }),
  ).toBeTruthy();
  expect(document.querySelector("time")?.getAttribute("datetime")).toBe(
    original.payment_deadline,
  );
  expect(screen.queryByText(copy.retainedCreditHelp)).toBeNull();
});
it("freezes a lost response and retries the identical request without accepting a second command", async () => {
  const action = vi
    .fn<(form: FormData) => Promise<MutationResult<{ id: string }>>>()
    .mockResolvedValue({
      status: "error",
      code: "temporarily_unavailable",
      uncertain: true,
    });
  function Harness() {
    const mutation = useBookingMutation("csrf", action, vi.fn());
    return React.createElement(
      "div",
      null,
      React.createElement(
        "button",
        {
          onClick: () => void mutation.send(create),
          disabled:
            !mutation.ready || mutation.busy || mutation.frozen !== null,
        },
        "Send booking",
      ),
      mutation.feedback,
    );
  }
  render(React.createElement(Harness));
  fireEvent.click(screen.getByText("Send booking"));
  await screen.findByText(copy.retryHelp);
  expect((screen.getByText("Send booking") as HTMLButtonElement).disabled).toBe(
    true,
  );
  const original = action.mock.calls[0][0].get("payload");
  fireEvent.click(screen.getByText(copy.retry));
  await waitFor(() => expect(action).toHaveBeenCalledTimes(2));
  expect(action.mock.calls[1][0].get("payload")).toBe(original);
  expect(JSON.parse(String(original))).toEqual(create);
});
it("clears a quote on selection changes and ignores an earlier pending availability response", async () => {
  const parsedMenu = menuSchema.parse(menu);
  let resolve!: (value: Response) => void;
  const fetcher = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<Response>((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValueOnce(
      Response.json(
        {
          ...availability,
          quote: {
            ...availability.quote,
            addons: [],
            treatment_duration_minutes: 30,
            total_amount_usd: "30.00",
          },
          slots: [
            {
              ...availability.slots[0],
              treatment_ends_at: "2027-01-10T10:30:00Z",
              occupied_ends_at: "2027-01-10T10:45:00Z",
            },
          ],
        },
        { headers: { "X-Maw3ady-Calendar": "c".repeat(64) } },
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  render(
    React.createElement(BookingWizard, {
      shop: parsedMenu.shop,
      services: parsedMenu.services,
      csrfToken: "a".repeat(64),
      authenticated: false,
      customerReady: false,
      initialDate: "2027-01-10",
    }),
  );
  fireEvent.change(screen.getByLabelText(copy.service), {
    target: { value: ids.service },
  });
  fireEvent.click(screen.getByLabelText(/Fictional extra/));
  fireEvent.submit(screen.getByLabelText(copy.date).closest("form")!);
  await waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByLabelText(/Fictional extra/));
  await act(async () => {
    resolve(
      Response.json(availability, {
        headers: { "X-Maw3ady-Calendar": "c".repeat(64) },
      }),
    );
  });
  expect(screen.queryByText(copy.review)).toBeNull();
  fireEvent.submit(screen.getByLabelText(copy.date).closest("form")!);
  await screen.findByText(copy.review, {}, { timeout: 5000 });
  fireEvent.change(screen.getByLabelText(copy.date), {
    target: { value: "2027-01-11" },
  });
  expect(screen.queryByText(copy.review)).toBeNull();
});
it("invalidates availability when a page leaves and never revives a cached quote", async () => {
  const parsedMenu = menuSchema.parse(menu),
    fetcher = vi.fn().mockResolvedValue(Response.json(availability));
  vi.stubGlobal("fetch", fetcher);
  render(
    React.createElement(BookingWizard, {
      shop: parsedMenu.shop,
      services: parsedMenu.services,
      csrfToken: "a".repeat(64),
      authenticated: false,
      customerReady: false,
      initialDate: "2027-01-10",
    }),
  );
  fireEvent(window, new Event("pagehide"));
  expect(screen.queryByLabelText(copy.service)).toBeNull();
  expect(screen.getByText(copy.refresh)).toBeTruthy();
  expect(fetcher).not.toHaveBeenCalled();
});
