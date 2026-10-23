// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import NewStaffPage from "@/app/dashboard/staff/new/page";
const ids = {
  a: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  b: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  service: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
};
vi.mock("@/lib/owner-staff/server", () => ({
  requireStaffIdentity: async () => ({}),
  loadStaffCatalog: async ({ shop_id }: { shop_id: string }) => ({
    context: {
      shop_id,
      shop_name: "Fictional " + shop_id,
      access: {
        can_write: true,
        reason: "trial_available",
        trial_started_at: null,
        trial_ends_at: null,
        evaluated_at: "2026-10-23T13:00:00Z",
      },
    },
    items: [],
    next_cursor: null,
  }),
  loadStaffOptions: async ({ shop_id }: { shop_id: string }) => ({
    items: shop_id.startsWith("a")
      ? [
          {
            service_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
            name: "Shop A only",
            display_order: 0,
            is_active: true,
            version: 1,
          },
        ]
      : [],
    next_cursor: null,
  }),
}));
vi.mock("@/lib/auth/server", () => ({
  getFormContext: async () => ({ csrfToken: "a".repeat(64) }),
}));
vi.mock("@/lib/owner-staff/actions", () => ({
  saveStaffAction: vi.fn(),
  staffOptionsAction: vi.fn(),
}));
vi.mock("@/lib/owner-staff/navigation", () => ({
  guardEditorNavigation: (
    _warn: unknown,
    _confirm: unknown,
    _leave: unknown,
    ready: () => void,
  ) => {
    ready();
    return () => {};
  },
}));
afterEach(cleanup);
it("resets the actual create page editor when an approved same-route navigation selects a different shop", async () => {
  const page = render(
    await NewStaffPage({ searchParams: Promise.resolve({ shop: ids.a }) }),
  );
  await waitFor(() =>
    expect(
      (screen.getByLabelText("Staff name") as HTMLInputElement).disabled,
    ).toBe(false),
  );
  fireEvent.change(screen.getByLabelText("Staff name"), {
    target: { value: "Shop A draft" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /Shop A only/ }));
  expect(
    (screen.getByRole("checkbox", { name: /Shop A only/ }) as HTMLInputElement)
      .checked,
  ).toBe(true);
  page.rerender(
    await NewStaffPage({ searchParams: Promise.resolve({ shop: ids.b }) }),
  );
  expect((screen.getByLabelText("Staff name") as HTMLInputElement).value).toBe(
    "",
  );
  expect(screen.queryByRole("checkbox", { name: /Shop A only/ })).toBeNull();
  expect(screen.getByText(/Service assignments \(0\/100\)/)).toBeTruthy();
});
