// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { emptyWeek } from "@/lib/owner-staff-schedules/policy";
const mocks = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/owner-staff-schedules/server", () => ({
  requireScheduleIdentity: vi.fn(),
  loadWeek: mocks.load,
}));
vi.mock("@/lib/auth/server", () => ({
  getFormContext: async () => ({ csrfToken: "fixture" }),
}));
vi.mock("@/lib/owner-staff-schedules/actions", () => ({
  saveScheduleAction: mocks.save,
}));
vi.mock("@/lib/owner-hours/navigation", () => ({
  guardEditorNavigation: (
    _a: unknown,
    _b: unknown,
    _c: unknown,
    ready: () => void,
  ) => {
    ready();
    return () => {};
  },
}));
vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", props, children),
}));
import StaffHoursPage from "@/app/dashboard/staff/[id]/hours/page";
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it("catalog-only refresh preserves draft and frozen exact payload; target switch resets them", async () => {
  const id = "10000000-0000-4000-8000-000000000001",
    shop = "10000000-0000-4000-8000-000000000002";
  const data = {
    context: {
      shop_id: shop,
      shop_name: "Fictional",
      timezone: "Asia/Beirut",
      timezone_status: "supported",
      staff: {
        staff_id: id,
        name: "Original",
        version: 1,
        is_active: false,
        archived_at: null as string | null,
      },
      access: {
        can_write: true,
        reason: "trial_available",
        trial_started_at: null,
        trial_ends_at: null,
        evaluated_at: "2026-10-23T19:00:00.000000Z",
      },
    },
    weekly_hours: {
      version: 1,
      days: emptyWeek(),
      updated_at: "2026-10-23T19:00:00.000000Z",
    },
  };
  mocks.load.mockImplementation(async () => structuredClone(data));
  mocks.save.mockResolvedValue({
    status: "error",
    code: "unknown",
    uncertain: true,
  });
  const page = () =>
    StaffHoursPage({
      params: Promise.resolve({ id: data.context.staff.staff_id }),
      searchParams: Promise.resolve({ shop }),
    });
  const view = render(await page());
  const sunday = () =>
    screen.getByLabelText("Sunday", { exact: true }) as HTMLSelectElement;
  await waitFor(() => expect(sunday().disabled).toBe(false));
  fireEvent.change(sunday(), { target: { value: "non_working" } });
  data.context.staff.version = 2;
  data.context.staff.name = "Renamed";
  view.rerender(await page());
  expect(sunday().value).toBe("non_working");
  fireEvent.click(screen.getByRole("button", { name: "Save complete week" }));
  await screen.findByRole("button", { name: "Retry exact request" });
  const frozen = (mocks.save.mock.calls[0][0] as FormData).get("payload");
  expect(JSON.parse(String(frozen)).expected_version).toBe(1);
  data.context.staff.version = 3;
  data.context.staff.archived_at = "2026-10-23T19:01:00.000000Z";
  data.context.access.can_write = false;
  data.context.access.reason = "staff_archived";
  view.rerender(await page());
  fireEvent.click(screen.getByRole("button", { name: "Retry exact request" }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
  expect((mocks.save.mock.calls[1][0] as FormData).get("payload")).toBe(frozen);
  data.context.staff.staff_id = "10000000-0000-4000-8000-000000000003";
  data.context.staff.archived_at = null;
  data.context.access.can_write = true;
  data.context.access.reason = "trial_available";
  data.weekly_hours.version = 0;
  view.rerender(await page());
  expect(sunday().value).toBe("unconfigured");
  expect(
    screen.queryByRole("button", { name: "Retry exact request" }),
  ).toBeNull();
});
