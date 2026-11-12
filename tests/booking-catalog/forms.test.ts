// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PeriodForm } from "@/components/booking-catalog/period-form";
import {
  PublicationForm,
  ServiceConfigurationForm,
} from "@/components/booking-catalog/settings-forms";
import type { PeriodData, SettingsData } from "@/lib/booking-catalog/policy";
const mock = vi.hoisted(() => ({ send: vi.fn(), options: vi.fn() }));
vi.mock("@/components/booking-catalog/use-mutation", () => ({
  useCatalogMutation: () => ({
    send: mock.send,
    setDirty: vi.fn(),
    locked: false,
    feedback: null,
  }),
}));
vi.mock("@/lib/booking-catalog/actions", () => ({
  bookingOptionsAction: mock.options,
}));
const id = "11111111-1111-4111-8111-111111111111",
  stamp = "2026-11-02T12:00:00Z";
const context = {
  shop_id: id,
  shop_name: "Fictional Studio",
  timezone: "Asia/Beirut",
  access: {
    can_write: true,
    reason: "trial_available",
    trial_started_at: stamp,
    trial_ends_at: "2026-12-02T12:00:00Z",
    evaluated_at: stamp,
  },
} as const;
const resource = {
  entity_id: id,
  name: "Quiet room",
  description: null,
  display_order: 0,
  resource_type: "room",
  version: 1,
  is_active: true,
  archived_at: null,
  created_at: stamp,
  updated_at: stamp,
} as const;
const periods: PeriodData = { context, resource, items: [], next_cursor: null };
const settings: SettingsData = {
  context,
  publication: { version: 0, is_published: false, public_description: null },
  defaults: { payment_deadline_hours: 48, payment_instructions: null },
  service: {
    entity_id: id,
    name: "Quiet service",
    is_active: true,
    archived_at: null,
    price_usd: "25.00",
    duration_minutes: 30,
    buffer_minutes: 10,
    configuration: {
      service_id: id,
      version: 0,
      is_bookable_online: false,
      requirements_configured: false,
      addons_configured: false,
      requirements: [],
      addon_ids: [],
      requires_deposit: false,
      deposit_amount_usd: null,
      payment_deadline_hours: null,
      payment_instructions: null,
      deposit_refundable: true,
      deposit_refund_deadline_hours: 24,
    },
  },
  section: "addons",
  items: [],
  next_cursor: null,
  configured_addons: [],
};
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
describe("owner booking forms", () => {
  it("requires an explicit repeated-time occurrence and shows recorded UTC separately", () => {
    render(createElement(PeriodForm, { data: periods, csrfToken: "test" }));
    fireEvent.change(screen.getByLabelText("Period type"), {
      target: { value: "timed" },
    });
    fireEvent.change(screen.getByLabelText("Start in Asia/Beirut"), {
      target: { value: "2027-10-30T23:30" },
    });
    const choice = screen.getByLabelText(
      "Start in Asia/Beirut · Choose an occurrence",
    ) as HTMLSelectElement;
    expect(choice.value).toBe("");
    expect(choice.required).toBe(true);
    expect(choice.options).toHaveLength(3);
    fireEvent.change(choice, { target: { value: "+03:00" } });
    fireEvent.change(screen.getByLabelText("End in Asia/Beirut (exclusive)"), {
      target: { value: "2027-10-31T01:00" },
    });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "Add unavailability" })
        .closest("form")!,
    );
    expect(mock.send.mock.calls[0][0].fields).toMatchObject({
      start_offset: "+03:00",
      end_offset: "+02:00",
    });
  });
  it("keeps started period facts readable with corrections disabled", () => {
    const initial: PeriodData["items"][number] = {
      entity_id: id,
      resource_id: id,
      version: 1,
      fields: {
        kind: "all_day",
        start_date: "2026-10-01",
        end_date: "2026-10-01",
        reason: null,
      },
      timezone: "Asia/Beirut",
      starts_at: "2026-09-30T21:00:00Z",
      ends_at: "2026-10-01T21:00:00Z",
      resolution_version: 1,
      resolved_start_offset: "+03:00",
      resolved_end_offset: "+03:00",
      cancelled_at: null,
      created_at: stamp,
      updated_at: stamp,
    };
    render(
      createElement(PeriodForm, { data: periods, initial, csrfToken: "test" }),
    );
    expect(screen.getByText(/Recorded UTC interval:/).textContent).toContain(
      initial.starts_at,
    );
    expect(
      (screen.getByLabelText("First date") as HTMLInputElement).closest(
        "fieldset",
      )?.disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Cancel unavailability",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("does not infer empty configuration and records intentional none only when checked", () => {
    render(
      createElement(ServiceConfigurationForm, {
        data: settings,
        csrfToken: "test",
      }),
    );
    const submit = screen
      .getByRole("button", { name: "Save changes" })
      .closest("form")!;
    fireEvent.submit(submit);
    expect(mock.send.mock.calls[0][0].fields).toMatchObject({
      requirements_configured: false,
      addons_configured: false,
      requirements: [],
      addon_ids: [],
    });
    fireEvent.click(
      screen.getByLabelText(/configured this service’s resource requirements/),
    );
    fireEvent.click(
      screen.getByLabelText(/configured this service’s compatible add-ons/),
    );
    fireEvent.submit(submit);
    expect(mock.send.mock.calls[1][0].fields).toMatchObject({
      requirements_configured: true,
      addons_configured: true,
      requirements: [],
      addon_ids: [],
    });
  });
  it("edits public description without silently changing publication", () => {
    render(
      createElement(PublicationForm, {
        data: {
          ...settings,
          publication: {
            version: 1,
            is_published: true,
            public_description: null,
          },
        },
        csrfToken: "test",
      }),
    );
    fireEvent.change(
      screen.getByLabelText("Public shop description (optional)"),
      { target: { value: "Quiet appointments" } },
    );
    fireEvent.submit(
      screen.getByRole("button", { name: "Save changes" }).closest("form")!,
    );
    expect(mock.send.mock.calls[0][0].fields).toEqual({
      is_published: true,
      public_description: "Quiet appointments",
    });
    fireEvent.click(screen.getByRole("button", { name: "Unpublish shop" }));
    expect(mock.send.mock.calls[1][0].fields.is_published).toBe(false);
  });
  it("retains complete selected compatibility while loading later option pages", async () => {
    const first = "22222222-2222-4222-8222-222222222222",
      selected = "33333333-3333-4333-8333-333333333333",
      last = "44444444-4444-4444-8444-444444444444";
    const addon = (entity_id: string, name: string) => ({
      entity_id,
      name,
      description: null,
      display_order: 0,
      price_usd: "1.00",
      duration_minutes: 0,
      version: 1,
      is_active: true,
      archived_at: null,
      created_at: stamp,
      updated_at: stamp,
    });
    const data: SettingsData = {
      ...settings,
      service: {
        ...settings.service!,
        configuration: {
          ...settings.service!.configuration,
          addons_configured: true,
          addon_ids: [selected],
        },
      },
      items: [addon(first, "First extra")],
      configured_addons: [addon(selected, "Already selected extra")],
      next_cursor: { display_order: 0, entity_id: first },
    };
    mock.options.mockResolvedValue({
      ...data,
      items: [addon(last, "Last extra")],
      next_cursor: null,
    });
    render(
      createElement(ServiceConfigurationForm, { data, csrfToken: "test" }),
    );
    expect(
      (screen.getByLabelText(/Already selected extra/) as HTMLInputElement)
        .checked,
    ).toBe(true);
    fireEvent.click(screen.getByLabelText(/First extra/));
    fireEvent.click(screen.getByRole("button", { name: "Load more add-ons" }));
    fireEvent.click(await screen.findByLabelText(/Last extra/));
    fireEvent.submit(
      screen.getByRole("button", { name: "Save changes" }).closest("form")!,
    );
    expect(new Set(mock.send.mock.calls[0][0].fields.addon_ids)).toEqual(
      new Set([first, selected, last]),
    );
    expect(
      JSON.parse(mock.options.mock.calls[0][0].get("payload")).cursor,
    ).toEqual(data.next_cursor);
  });
});
