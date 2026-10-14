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
vi.mock("../server", () => ({ adminIdentity: mock.identity }));
import { decideShopAction } from "./actions";
const id = "11111111-1111-4111-8111-111111111111";
function form() {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    csrfToken: "a".repeat(64),
    request_id: id,
    shop_id: id,
    expected_review_token: "v1:" + "a".repeat(64),
    decision: "approve",
    rejection_reason: "",
  }))
    f.set(k, v);
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.origin = "http://127.0.0.1:3000";
  mock.identity.mockResolvedValue({
    access: "ready",
    client: { rpc: mock.rpc },
  });
});
describe("review Server Action", () => {
  it("denies CSRF, Origin, duplicate and protected fields before RPC", async () => {
    const forms = [form(), form(), form()];
    forms[0].set("csrfToken", "wrong");
    forms[1].append("decision", "reject");
    forms[2].set("actor_user_id", id);
    for (const f of forms)
      expect((await decideShopAction(f)).status).toBe("error");
    mock.origin = "https://attacker.invalid";
    expect((await decideShopAction(form())).status).toBe("error");
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("denies absent and AAL1 sessions", async () => {
    for (const identity of [null, { access: "challenge" }]) {
      mock.identity.mockResolvedValue(identity);
      expect(await decideShopAction(form())).toEqual({
        status: "error",
        code: "not_authorized",
      });
    }
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("sends only validated command data and returns exact result", async () => {
    mock.rpc.mockResolvedValue({
      error: null,
      data: {
        shop_id: id,
        status: "active",
        decided_at: "2026-10-14T12:00:00Z",
        rejection_reason: null,
        replayed: false,
      },
    });
    expect((await decideShopAction(form())).status).toBe("success");
    expect(mock.rpc.mock.calls[0][1]).not.toHaveProperty("csrfToken");
    expect(mock.rpc.mock.calls[0][1].rejection_reason).toBeNull();
  });
  it("preserves unknown outcomes and suppresses backend diagnostics", async () => {
    mock.rpc.mockRejectedValue(new Error("private receipt"));
    expect(await decideShopAction(form())).toEqual({
      status: "error",
      code: "unknown",
      uncertain: true,
    });
    mock.rpc.mockResolvedValue({
      error: { code: "PT409", message: "application_changed" },
      data: null,
    });
    expect(await decideShopAction(form())).toEqual({
      status: "error",
      code: "application_changed",
    });
  });
});
