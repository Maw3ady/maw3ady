import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  identity: vi.fn(),
  origin: "http://127.0.0.1:3000",
  permit: vi.fn(),
}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: mock.origin }),
  cookies: async () => ({ get: () => ({ value: "a".repeat(64) }) }),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({ origin: "http://127.0.0.1:3000", secure: false }),
  cookieName: () => "csrf",
}));
vi.mock("@/lib/auth/runtime", () => ({ permitAttempt: mock.permit }));
vi.mock("./server", () => ({ adminIdentity: mock.identity }));
import { adminMfaAction } from "./actions";

const id = "11111111-1111-4111-8111-111111111111";
const ok = (data: unknown) => ({ data, error: null });
function context(status = "unverified", aal = "aal1") {
  return {
    user: { id: "caller" },
    access: status === "verified" ? "challenge" : "setup",
    client: {
      rpc: vi.fn().mockResolvedValue(ok({ authorized: true })),
      auth: {
        getClaims: vi
          .fn()
          .mockResolvedValue(ok({ claims: { sub: "caller", aal } })),
        mfa: {
          listFactors: vi
            .fn()
            .mockResolvedValue(
              ok({ all: [{ id, status, factor_type: "totp" }] }),
            ),
          enroll: vi.fn().mockResolvedValue(
            ok({
              id,
              totp: {
                qr_code: "data:image/svg+xml;utf-8,fixture",
                secret: "FICTIONAL_TEST_ONLY",
              },
            }),
          ),
          challenge: vi
            .fn()
            .mockResolvedValue(ok({ id: "provider-owned-challenge" })),
          verify: vi.fn().mockResolvedValue(ok({})),
          unenroll: vi.fn().mockResolvedValue(ok({})),
        },
      },
    },
  };
}
function form(operation = "verify") {
  const f = new FormData();
  f.set("csrfToken", "a".repeat(64));
  f.set("operation", operation);
  if (operation !== "enroll") f.set("factorId", id);
  if (operation === "verify") f.set("code", "123456");
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.origin = "http://127.0.0.1:3000";
  mock.permit.mockReturnValue(true);
});
describe("protected admin server actions (offline provider doubles)", () => {
  it("rejects Origin/CSRF/duplicate and protected fields before authorization or provider mutation", async () => {
    const forms = [form(), form(), form()];
    forms[0].set("csrfToken", "wrong");
    forms[1].append("factorId", id);
    forms[2].set("userId", "victim");
    for (const f of forms)
      expect((await adminMfaAction(f)).status).toBe("error");
    mock.origin = "https://attacker.invalid";
    expect(await adminMfaAction(form())).toEqual({
      status: "error",
      code: "csrf",
    });
    expect(mock.identity).not.toHaveBeenCalled();
  });
  it("denies ordinary, revoked and unverified identities before accessing factors", async () => {
    mock.identity.mockResolvedValue(null);
    expect(await adminMfaAction(form())).toEqual({
      status: "error",
      code: "denied",
    });
  });
  it("binds verification to a live own factor and a server-created challenge", async () => {
    const c = context("verified");
    mock.identity
      .mockResolvedValueOnce(c)
      .mockResolvedValueOnce({ ...c, access: "ready" });
    expect(await adminMfaAction(form())).toEqual({ status: "ready" });
    expect(c.client.auth.mfa.verify).toHaveBeenCalledWith({
      factorId: id,
      challengeId: "provider-owned-challenge",
      code: "123456",
    });
    expect(c.client.rpc).toHaveBeenCalledWith("admin_landing");
  });
  it("suppresses provider diagnostics and denies post-verification membership revocation", async () => {
    const c = context();
    mock.identity.mockResolvedValueOnce(c).mockResolvedValueOnce(null);
    expect(await adminMfaAction(form())).toEqual({
      status: "error",
      code: "denied",
    });
    mock.identity.mockResolvedValue(c);
    c.client.auth.mfa.verify.mockRejectedValue(
      new Error("sensitive provider details"),
    );
    expect(await adminMfaAction(form())).toEqual({
      status: "error",
      code: "unavailable",
    });
  });
  it("retains abandoned factors, rejects removal and caps further setup", async () => {
    const c = context();
    mock.identity.mockResolvedValue(c);
    expect((await adminMfaAction(form("enroll"))).status).toBe("enrolled");
    expect(await adminMfaAction(form("discard"))).toEqual({
      status: "error",
      code: "invalid",
    });
    expect(c.client.auth.mfa.unenroll).not.toHaveBeenCalled();
    c.client.auth.mfa.listFactors.mockResolvedValue(
      ok({
        all: [1, 2, 3].map((n) => ({
          id: String(n),
          status: "unverified",
          factor_type: "totp",
        })),
      }),
    );
    expect(await adminMfaAction(form("enroll"))).toEqual({
      status: "error",
      code: "capacity",
    });
    const verified = context("verified");
    mock.identity.mockResolvedValue(verified);
    expect(await adminMfaAction(form("enroll"))).toEqual({
      status: "error",
      code: "denied",
    });
    expect(verified.client.auth.mfa.unenroll).not.toHaveBeenCalled();
  });
  it("rechecks authorization before exposing enrollment material", async () => {
    const c = context();
    c.client.auth.mfa.listFactors.mockResolvedValue(ok({ all: [] }));
    mock.identity.mockResolvedValueOnce(c).mockResolvedValueOnce(null);
    expect(await adminMfaAction(form("enroll"))).toEqual({
      status: "error",
      code: "denied",
    });
    mock.identity
      .mockResolvedValueOnce(c)
      .mockResolvedValueOnce({ ...c, access: "challenge" });
    expect(await adminMfaAction(form("enroll"))).toEqual({
      status: "error",
      code: "denied",
    });
    mock.identity.mockResolvedValue(c);
    expect((await adminMfaAction(form("enroll"))).status).toBe("enrolled");
  });
  it("denies cross-user factor attempts and applies the bounded local limiter", async () => {
    const c = context();
    c.client.auth.mfa.listFactors.mockResolvedValue(ok({ all: [] }));
    mock.identity.mockResolvedValue(c);
    expect(await adminMfaAction(form())).toEqual({
      status: "error",
      code: "denied",
    });
    expect(c.client.auth.mfa.challenge).not.toHaveBeenCalled();
    mock.permit.mockReturnValue(false);
    expect(await adminMfaAction(form("enroll"))).toEqual({
      status: "error",
      code: "rate",
    });
  });
});
