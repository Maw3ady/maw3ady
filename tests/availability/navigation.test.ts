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
const ids = vi.hoisted(() => ({
  a: "10000000-0000-4000-8000-000000000001",
  b: "10000000-0000-4000-8000-000000000002",
  service: "10000000-0000-4000-8000-000000000003",
}));
const calendar = vi.hoisted(() => ({ proof: vi.fn() }));
const options = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("@/lib/availability/calendar", async (original) => ({
  ...(await original<typeof import("@/lib/availability/calendar")>()),
  calendarProof: calendar.proof,
}));
vi.mock("@/lib/owner-staff/server", () => ({
  requireStaffIdentity: async () => ({}),
  staffShops: async () => [
    { shop_id: ids.a, name: "First fictional shop" },
    { shop_id: ids.b, name: "Second fictional shop" },
  ],
}));
vi.mock("@/lib/auth/server", () => ({
  getFormContext: async () => ({ csrfToken: "f".repeat(64) }),
}));
vi.mock("@/lib/availability/options", () => ({
  previewOptions: options.read,
}));
vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", props, children),
}));
import ScheduleFitPage from "@/app/dashboard/schedule-fit/page";
import { previewCopy } from "@/lib/i18n/availability";
beforeEach(() => {
  options.read.mockImplementation(async ({ kind }: { kind: string }) => ({
    items:
      kind === "services"
        ? [{ id: ids.service, name: "Fictional service" }]
        : [],
    next: null,
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  calendar.proof.mockReset();
  options.read.mockReset();
});
it("page departure discards selections and aborts pending previews before a cached document can return", async () => {
  let pendingSignal: AbortSignal | undefined;
  let resolvePreview!: (value: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init: RequestInit) => {
      pendingSignal = init.signal as AbortSignal;
      return new Promise<Response>((resolve) => {
        resolvePreview = resolve;
      });
    }),
  );
  render(
    await ScheduleFitPage({ searchParams: Promise.resolve({ shop: ids.a }) }),
  );
  await waitFor(() => expect(options.read).toHaveBeenCalledTimes(2));
  await waitFor(() =>
    expect(
      (screen.getByLabelText("Active service") as HTMLSelectElement).disabled,
    ).toBe(false),
  );
  fireEvent.change(screen.getByLabelText("Active service"), {
    target: { value: ids.service },
  });
  fireEvent.change(screen.getByLabelText("Start date in Beirut"), {
    target: { value: "2026-11-02" },
  });
  fireEvent.submit(
    screen.getByLabelText("Start date in Beirut").closest("form")!,
  );
  await waitFor(() => expect(pendingSignal).toBeDefined());
  fireEvent(window, new Event("pagehide"));
  expect(pendingSignal?.aborted).toBe(true);
  for (const label of ["Shop", "Active service", "Start date in Beirut"])
    expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe("");
  expect(screen.queryByText("Fictional service")).toBeNull();
  await act(async () => {
    resolvePreview(
      Response.json({ error: { code: "preview_denied" } }, { status: 403 }),
    );
  });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(document.querySelector(".schedule-fit-results")).toBeNull();
  expect(
    screen
      .getByLabelText("Start date in Beirut")
      .closest("form")
      ?.getAttribute("aria-busy"),
  ).toBe("false");
});
it("page departure invalidates late catalog responses and a new shop requires new choices", async () => {
  const pending: ((value: {
    items: { id: string; name: string }[];
    next: null;
  }) => void)[] = [];
  options.read.mockImplementation(
    () => new Promise((resolve) => pending.push(resolve)),
  );
  render(
    await ScheduleFitPage({ searchParams: Promise.resolve({ shop: ids.a }) }),
  );
  await waitFor(() => expect(pending).toHaveLength(2));
  fireEvent(window, new Event("pagehide"));
  await act(async () => {
    for (const resolve of pending)
      resolve({
        items: [{ id: ids.service, name: "Stale private label" }],
        next: null,
      });
  });
  expect((screen.getByLabelText("Shop") as HTMLSelectElement).value).toBe("");
  expect(screen.queryByText("Stale private label")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  options.read.mockResolvedValue({
    items: [{ id: ids.service, name: "Fresh private label" }],
    next: null,
  });
  fireEvent.change(screen.getByLabelText("Shop"), { target: { value: ids.b } });
  await waitFor(() => expect(options.read).toHaveBeenCalledTimes(4));
  await waitFor(() =>
    expect(screen.getAllByText("Fresh private label")).toHaveLength(2),
  );
  fireEvent(window, new PageTransitionEvent("pageshow", { persisted: true }));
  expect((screen.getByLabelText("Shop") as HTMLSelectElement).value).toBe("");
  expect(screen.queryByText("Fresh private label")).toBeNull();
  expect(
    (screen.getByLabelText("Start date in Beirut") as HTMLInputElement).value,
  ).toBe("");
});
it("a server-component rerender for another shop resets the retained client subtree and cancels its pending preview", async () => {
  let pendingSignal: AbortSignal | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init: RequestInit) => {
      pendingSignal = init.signal as AbortSignal;
      return new Promise(() => {});
    }),
  );
  const view = render(
    await ScheduleFitPage({ searchParams: Promise.resolve({ shop: ids.a }) }),
  );
  await waitFor(() =>
    expect(
      (screen.getByLabelText("Active service") as HTMLSelectElement).disabled,
    ).toBe(false),
  );
  fireEvent.change(screen.getByLabelText("Active service"), {
    target: { value: ids.service },
  });
  fireEvent.change(screen.getByLabelText("Start date in Beirut"), {
    target: { value: "2026-11-02" },
  });
  fireEvent.submit(
    screen.getByLabelText("Start date in Beirut").closest("form")!,
  );
  await waitFor(() => expect(pendingSignal).toBeDefined());
  // React rerender preserves component instances unless the actual page key changes.
  view.rerender(
    await ScheduleFitPage({ searchParams: Promise.resolve({ shop: ids.b }) }),
  );
  await waitFor(() =>
    expect((screen.getByLabelText("Shop") as HTMLSelectElement).value).toBe(
      ids.b,
    ),
  );
  expect(
    (screen.getByLabelText("Active service") as HTMLSelectElement).value,
  ).toBe("");
  expect(pendingSignal?.aborted).toBe(true);
  expect(document.querySelector(".schedule-fit-results")).toBeNull();
});
it("unavailable browser conversion fails closed with the timezone-specific error", async () => {
  calendar.proof.mockRejectedValue(
    new Error("unavailable presentation conversion"),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      Response.json({
        kind: "schedule_fit_preview",
        evaluated_at: "2026-10-24T00:00:00.000Z",
        timezone: "Asia/Beirut",
        shop: { shop_id: ids.a, name: "Fictional shop" },
        service: {
          service_id: ids.service,
          name: "Fictional service",
          duration_minutes: 30,
          buffer_minutes: 15,
        },
        query: { local_date: "2026-11-02", staff_id: null },
        rules: {
          slot_interval_minutes: 15,
          lead_time_minutes: 0,
          horizon_days: 30,
        },
        coverage: {
          appointments: "not_evaluated",
          resources: "not_evaluated",
          addons: "not_supported",
          booking_eligibility: "not_evaluated",
        },
        staff: [],
        candidates: [],
        complete: true,
      }),
    ),
  );
  render(
    await ScheduleFitPage({ searchParams: Promise.resolve({ shop: ids.a }) }),
  );
  await waitFor(() =>
    expect(
      (screen.getByLabelText("Active service") as HTMLSelectElement).disabled,
    ).toBe(false),
  );
  fireEvent.change(screen.getByLabelText("Active service"), {
    target: { value: ids.service },
  });
  fireEvent.change(screen.getByLabelText("Start date in Beirut"), {
    target: { value: "2026-11-02" },
  });
  fireEvent.submit(
    screen.getByLabelText("Start date in Beirut").closest("form")!,
  );
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toBe(
      previewCopy.errors.timezone_unavailable,
    ),
  );
  expect(document.querySelector(".schedule-fit-results")).toBeNull();
});
