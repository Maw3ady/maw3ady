import { expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ install: vi.fn() }));
vi.mock("@/lib/owner-staff/navigation", () => ({
  guardEditorNavigation: mock.install,
}));
import { registerBookingNavigation } from "@/lib/booking/navigation";
it("coordinates all page forms so a clean first form cannot bypass another dirty form", () => {
  const cleanup = vi.fn();
  mock.install.mockImplementation(
    (_warn, _confirm, _accept, ready: () => void) => {
      ready();
      return cleanup;
    },
  );
  const first = { warn: () => false, accepted: vi.fn(), ready: vi.fn() },
    second = { warn: () => true, accepted: vi.fn(), ready: vi.fn() };
  const removeFirst = registerBookingNavigation(first),
    removeSecond = registerBookingNavigation(second);
  expect(mock.install).toHaveBeenCalledOnce();
  expect(first.ready).toHaveBeenCalledOnce();
  expect(second.ready).toHaveBeenCalledOnce();
  const [warn, , accepted] = mock.install.mock.calls[0] as [
    () => boolean,
    () => boolean,
    () => void,
  ];
  expect(warn()).toBe(true);
  accepted();
  expect(first.accepted).toHaveBeenCalledOnce();
  expect(second.accepted).toHaveBeenCalledOnce();
  removeSecond();
  expect(warn()).toBe(false);
  expect(cleanup).not.toHaveBeenCalled();
  removeFirst();
  expect(cleanup).toHaveBeenCalledOnce();
});
