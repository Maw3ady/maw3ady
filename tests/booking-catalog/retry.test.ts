// @vitest-environment jsdom
import { createElement } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
const mock = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@/lib/booking-catalog/actions", () => ({
  saveBookingCatalog: mock.save,
}));
vi.mock("@/lib/owner-staff/navigation", () => ({
  guardEditorNavigation: (
    _warning: unknown,
    _confirm: unknown,
    _leave: unknown,
    ready: () => void,
  ) => {
    ready();
    return () => {};
  },
}));
import { useCatalogMutation } from "@/components/booking-catalog/use-mutation";
const id = "11111111-1111-4111-8111-111111111111";
const payload = {
  request_id: id,
  shop_id: id,
  operation: "create_resource",
  fields: {
    name: "Quiet room",
    description: null,
    display_order: 0,
    resource_type: "room",
  },
};
function TestForm() {
  const mutation = useCatalogMutation("csrf");
  return createElement(
    "div",
    null,
    createElement(
      "button",
      { onClick: () => void mutation.send(payload), disabled: mutation.locked },
      "Save fixture",
    ),
    mutation.feedback,
  );
}
afterEach(() => {
  cleanup();
  mock.save.mockReset();
});
it.each([
  undefined,
  null,
  {},
  { status: "not-a-result" },
  { status: "success", receipt: {} },
  { status: "error", code: "private-provider-text" },
  { status: "error", code: "unknown", uncertain: "false" },
])(
  "keeps malformed resolved action results in an exact retry state (%j)",
  async (outcome) => {
    mock.save.mockResolvedValue(outcome);
    render(createElement(TestForm));
    fireEvent.click(screen.getByRole("button", { name: "Save fixture" }));
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Retry the same request",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Save fixture",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Retry the same request" }),
    );
    await waitFor(() => expect(mock.save).toHaveBeenCalledTimes(2));
    expect(
      mock.save.mock.calls.map((args) => (args[0] as FormData).get("payload")),
    ).toEqual(Array(2).fill(JSON.stringify(payload)));
  },
);
it("freezes the exact payload after response loss and bounds explicit retries without discarding the key", async () => {
  mock.save.mockResolvedValue({
    status: "error",
    code: "unknown",
    uncertain: true,
  });
  render(createElement(TestForm));
  fireEvent.click(screen.getByRole("button", { name: "Save fixture" }));
  await waitFor(() => expect(mock.save).toHaveBeenCalledTimes(1));
  for (let i = 0; i < 3; i++) {
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Retry the same request",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Retry the same request" }),
    );
    await waitFor(() => expect(mock.save).toHaveBeenCalledTimes(i + 2));
  }
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: "Retry the same request",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true),
  );
  expect(
    (screen.getByRole("button", { name: "Save fixture" }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(
    screen.getByText(/Three exact retries have been attempted/),
  ).toBeTruthy();
  expect(
    mock.save.mock.calls.map((args) => (args[0] as FormData).get("payload")),
  ).toEqual(Array(4).fill(JSON.stringify(payload)));
});
