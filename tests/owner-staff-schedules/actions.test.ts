import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  identity: vi.fn(),
  rpc: vi.fn(),
  origin: "http://127.0.0.1:3000",
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: mock.origin }),
  cookies: async () => ({ get: () => ({ value: "a".repeat(64) }) }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({ origin: "http://127.0.0.1:3000", secure: false }),
  cookieName: () => "csrf",
}));
vi.mock("@/lib/auth/server", () => ({ verifiedIdentity: mock.identity }));
import { saveScheduleAction } from "@/lib/owner-staff-schedules/actions";
import { emptyWeek } from "@/lib/owner-staff-schedules/policy";
const id = "11111111-1111-4111-8111-111111111111";
const request = {
  operation: "replace_week",
  request_id: id,
  shop_id: id,
  staff_id: id,
  expected_version: 0,
  days: emptyWeek(),
};
const form = (payload: unknown = request) => {
  const f = new FormData();
  f.set("csrfToken", "a".repeat(64));
  f.set("payload", JSON.stringify(payload));
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  mock.origin = "http://127.0.0.1:3000";
  mock.identity.mockResolvedValue({ client: { rpc: mock.rpc } });
});
describe("private staff schedule action", () => {
  it("rejects CSRF/Origin, duplicate form keys, protected and malformed payloads before RPC", async () => {
    const bad = [form(), form(), form({ ...request, actor: id }), form()];
    bad[0].set("csrfToken", "wrong");
    bad[1].append("payload", "{}");
    bad[3].set("payload", "not JSON");
    for (const f of bad)
      expect((await saveScheduleAction(f)).status).toBe("error");
    mock.origin = "https://attacker.invalid";
    expect((await saveScheduleAction(form())).status).toBe("error");
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("requires verified current server identity and leaves final capability to SQL", async () => {
    mock.identity.mockResolvedValue(null);
    expect(await saveScheduleAction(form())).toEqual({
      status: "error",
      code: "not_authorized",
    });
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("dispatches shape-only historical intent for receipt recovery, with no conversion or current-time preflight", async () => {
    const fields = {
      kind: "timed",
      start_local: "2026-03-29T00:30",
      end_local: "2026-03-29T01:30",
      start_offset: "+02:00",
      end_offset: "+03:00",
      reason: null,
    };
    mock.rpc.mockResolvedValue({
      data: {
        shop_id: id,
        staff_id: id,
        resource_kind: "time_off",
        time_off_id: id,
        operation: "create_time_off",
        version: 1,
        changed_at: "2026-03-01T12:00:00Z",
        replayed: true,
      },
      error: null,
    });
    expect(
      (
        await saveScheduleAction(
          form({
            operation: "create_time_off",
            shop_id: id,
            staff_id: id,
            request_id: id,
            fields,
          }),
        )
      ).status,
    ).toBe("success");
    expect(mock.rpc).toHaveBeenCalledWith("mutate_owner_staff_schedule", {
      input: {
        operation: "create_time_off",
        shop_id: id,
        staff_id: id,
        request_id: id,
        fields,
      },
    });
  });
  it("keeps uncertain outcomes retryable and sanitizes backend details", async () => {
    mock.rpc.mockRejectedValue(Error("private reason"));
    expect(await saveScheduleAction(form())).toEqual({
      status: "error",
      code: "unknown",
      uncertain: true,
    });
    mock.rpc.mockResolvedValue({
      error: { code: "PT409", message: "schedule_changed" },
    });
    expect(await saveScheduleAction(form())).toEqual({
      status: "error",
      code: "schedule_changed",
    });
    mock.rpc.mockResolvedValue({
      data: { private_reason: "hidden" },
      error: null,
    });
    expect(await saveScheduleAction(form())).toEqual({
      status: "error",
      code: "unknown",
      uncertain: true,
    });
  });
});
