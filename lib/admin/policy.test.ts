import { describe, expect, it } from "vitest";
import { mfaInput, permittedFactor } from "./policy";
import { localReturnPath } from "../auth/policy";

const id = "11111111-1111-4111-8111-111111111111";
describe("admin TOTP input and abandonment boundary", () => {
  it("accepts only exact operations and six digits, without arbitrary challenges or actor fields", () => {
    expect(
      mfaInput.safeParse({ operation: "verify", factorId: id, code: "123456" })
        .success,
    ).toBe(true);
    for (const extra of [
      { userId: id },
      { challengeId: id },
      { role: "owner" },
      { secret: "private" },
    ])
      expect(
        mfaInput.safeParse({
          operation: "verify",
          factorId: id,
          code: "123456",
          ...extra,
        }).success,
      ).toBe(false);
    for (const code of [
      "12345",
      "1234567",
      " 123456",
      "１２３４５６",
      "1e0000",
    ])
      expect(
        mfaInput.safeParse({ operation: "verify", factorId: id, code }).success,
      ).toBe(false);
    expect(
      mfaInput.safeParse({ operation: "remove", factorId: id }).success,
    ).toBe(false);
  });
  it("rejects removal and foreign or non-TOTP factors", () => {
    expect(
      mfaInput.safeParse({ operation: "discard", factorId: id }).success,
    ).toBe(false);
    expect(permittedFactor(id, [], "aal2")).toBe(false);
    expect(
      permittedFactor(
        id,
        [{ id, factor_type: "phone", status: "verified" }],
        "aal1",
      ),
    ).toBe(false);
    expect(
      permittedFactor(
        id,
        [{ id, factor_type: "totp", status: "unverified" }],
        "aal2",
      ),
    ).toBe(false);
  });
  it("adds only the bounded admin entry to login redirects", () => {
    expect(localReturnPath("/admin")).toBe("/admin");
    for (const path of [
      "/admin/team",
      "/admin?secret=test",
      "//admin",
      "/admin/mfa",
    ])
      expect(localReturnPath(path)).toBeNull();
  });
});
