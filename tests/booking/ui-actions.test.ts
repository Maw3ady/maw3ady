import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  origin: "http://fictional.invalid",
  bearer: vi.fn(),
  rpc: vi.fn(),
  proof: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      origin: mock.origin,
      "x-maw3ady-booking-deadline": String(Date.now() + 30000),
    }),
  cookies: async () => ({
    get: () => ({ value: "a".repeat(64) }),
    getAll: () => [],
  }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({ origin: "http://fictional.invalid", secure: false }),
  cookieName: () => "csrf",
}));
vi.mock("@/lib/booking/identity", () => ({ bookingBearer: mock.bearer }));
vi.mock("@/lib/booking/rpc", () => ({ bookingRpc: mock.rpc }));
vi.mock("@/lib/availability/calendar", () => ({
  calendarProof: mock.proof,
  previewToday: () => "2027-01-10",
}));
import {
  bookingAction,
  customerBlockAction,
  customerProfileAction,
} from "@/lib/booking/actions";
import { BookingFailure } from "@/lib/booking/policy";
import { create, ids, receipt } from "./ui-fixtures";
function form(payload: unknown = create) {
  const value = new FormData();
  value.set("csrfToken", "a".repeat(64));
  value.set("payload", JSON.stringify(payload));
  return value;
}
beforeEach(() => {
  vi.resetAllMocks();
  mock.origin = "http://fictional.invalid";
  mock.bearer.mockResolvedValue({ token: "identical.verified.token" });
  mock.proof.mockResolvedValue("b".repeat(64));
  mock.rpc.mockResolvedValue(receipt);
});
it("rejects origin/CSRF/duplicate fields and supplied authority before dispatch", async () => {
  const wrongCsrf = form();
  wrongCsrf.set("csrfToken", "wrong");
  const duplicate = form();
  duplicate.append("payload", "{}");
  const injected = form({ ...create, actor_user_id: ids.user });
  for (const value of [wrongCsrf, duplicate, injected])
    expect((await bookingAction(value)).status).toBe("error");
  mock.origin = "https://attacker.invalid";
  expect(await bookingAction(form())).toEqual({
    status: "error",
    code: "csrf",
  });
  expect(mock.bearer).not.toHaveBeenCalled();
  expect(mock.rpc).not.toHaveBeenCalled();
});
it("passes one verified bearer and the selected-day proof without refreshing or trusting client prices", async () => {
  expect(await bookingAction(form())).toEqual({ status: "success", receipt });
  expect(mock.bearer).toHaveBeenCalledOnce();
  expect(mock.rpc).toHaveBeenCalledOnce();
  expect(mock.rpc.mock.calls[0][1]).toBe("identical.verified.token");
  expect(mock.rpc.mock.calls[0][3]).toEqual(create);
  expect(mock.rpc.mock.calls[0][6]).toEqual({
    mutation: true,
    calendarProof: "b".repeat(64),
  });
  expect(mock.rpc.mock.calls[0][5]).toBe(mock.bearer.mock.calls[0][2]);
});
it("distinguishes denial before dispatch, known conflict, and unknown outcome after dispatch", async () => {
  mock.bearer.mockRejectedValueOnce(new BookingFailure("not_authorized"));
  expect(await bookingAction(form())).toEqual({
    status: "error",
    code: "not_authorized",
  });
  expect(mock.rpc).not.toHaveBeenCalled();
  mock.rpc.mockRejectedValueOnce(new BookingFailure("quote_changed"));
  expect(await bookingAction(form())).toEqual({
    status: "error",
    code: "quote_changed",
  });
  mock.rpc.mockRejectedValueOnce(new Error("private provider detail"));
  expect(await bookingAction(form())).toEqual({
    status: "error",
    code: "temporarily_unavailable",
    uncertain: true,
  });
  mock.rpc.mockResolvedValueOnce({ ...receipt, shop_id: ids.user });
  expect(await bookingAction(form())).toEqual({
    status: "error",
    code: "temporarily_unavailable",
    uncertain: true,
  });
});
it("protects customer setup and shop/platform block payload scopes", async () => {
  expect(
    (
      await customerProfileAction(
        form({
          request_id: ids.request,
          expected_version: null,
          full_name: "Fictional Person",
          phone: "07000000",
        }),
      )
    ).status,
  ).toBe("error");
  expect(
    (
      await customerBlockAction(
        form({
          request_id: ids.request,
          expected_version: null,
          user_id: ids.user,
          shop_id: ids.shop,
          operation: "platform_block",
          reason: "Fictional reason",
        }),
      )
    ).status,
  ).toBe("error");
  expect(mock.rpc).not.toHaveBeenCalled();
});
