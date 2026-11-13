// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/services/actions", () => ({ saveServiceAction: mocks.save }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));
vi.mock("next/link", () => ({
  default: (props: React.AnchorHTMLAttributes<HTMLAnchorElement>) =>
    React.createElement("a", props),
}));
import { ServiceForm } from "@/components/services/service-form";
import type { ServiceContext, ServiceDetail } from "@/lib/services/policy";
const shop = "00000000-0000-4000-8000-000000000001";
const id = "00000000-0000-4000-8000-000000000002";
const at = "2026-11-13T10:00:00.000Z";
const context: ServiceContext = {
  shop_id: shop,
  shop_name: "Fictional",
  categories: ["barber"],
  access: {
    can_write: true,
    reason: "trial_available",
    trial_started_at: at,
    trial_ends_at: "2026-12-13T10:00:00.000Z",
    evaluated_at: at,
  },
};
const service: ServiceDetail = {
  service_id: id,
  category: "barber",
  name: "Original",
  description: null,
  price_usd: "12.30",
  duration_minutes: 30,
  buffer_minutes: 0,
  display_order: 0,
  is_active: false,
  archived_at: null,
  version: 1,
  created_at: at,
  updated_at: at,
};
const success = {
  status: "success",
  receipt: {
    shop_id: shop,
    service_id: id,
    operation: "update",
    version: 2,
    changed_at: at,
    replayed: false,
  },
};
const name = () => screen.getByLabelText("Service name") as HTMLInputElement;
const view = (version = 1) =>
  React.createElement(ServiceForm, {
    key: `${id}:${version}`,
    context,
    service: {
      ...service,
      version,
      name: version === 1 ? "Original" : "Saved",
    },
    csrfToken: "a".repeat(64),
  });
async function submit() {
  await act(async () => fireEvent.submit(name().closest("form")!));
}
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps committed writes locked until fresh service state arrives, then preserves a dismissed new draft", async () => {
  mocks.save.mockResolvedValue(success);
  const rendered = render(view());
  fireEvent.change(name(), { target: { value: "Saved" } });
  await submit();
  expect(mocks.save).toHaveBeenCalledOnce();
  expect(name().matches(":disabled")).toBe(true);
  expect(mocks.refresh).toHaveBeenCalledOnce();
  expect(mocks.replace).not.toHaveBeenCalled();
  rendered.rerender(view(2));
  expect(name().matches(":disabled")).toBe(false);
  fireEvent.change(name(), { target: { value: "New unsaved draft" } });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.click(screen.getByRole("button", { name: "Activate privately" }));
  expect(confirm).toHaveBeenCalledOnce();
  expect(name().value).toBe("New unsaved draft");
  expect(mocks.save).toHaveBeenCalledOnce();
});

it("unlocks definite rejection while an uncertain outcome retains the same retry payload", async () => {
  mocks.save
    .mockResolvedValueOnce({ status: "error", code: "csrf" })
    .mockResolvedValueOnce({
      status: "error",
      code: "unknown",
      uncertain: true,
    })
    .mockResolvedValue(success);
  render(view());
  fireEvent.change(name(), { target: { value: "Saved" } });
  await submit();
  expect(name().matches(":disabled")).toBe(false);
  expect(name().value).toBe("Saved");
  await submit();
  expect(name().matches(":disabled")).toBe(true);
  const original = (mocks.save.mock.calls[1][0] as FormData).get("payload");
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: /retry/i })),
  );
  expect((mocks.save.mock.calls[2][0] as FormData).get("payload")).toBe(
    original,
  );
  expect(name().matches(":disabled")).toBe(true);
});
