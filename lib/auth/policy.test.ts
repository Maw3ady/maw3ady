import { describe, expect, it } from "vitest";
import {
  codeSchema,
  emailFailure,
  formFields,
  LocalRateLimiter,
  localReturnPath,
  nameSchema,
  passwordSchema,
  validCsrf,
} from "./policy";

describe("account request boundaries", () => {
  it("never presents transport or unknown provider failure as an email send", () => {
    expect(emailFailure(null)).toBeNull();
    expect(emailFailure({ status: 400, code: "user_not_found" })).toBeNull();
    for (const failure of [
      { status: 0 },
      {},
      { status: 503 },
      { status: 400, code: "unexpected_failure" },
    ])
      expect(emailFailure(failure)).toBe("unavailable");
    expect(emailFailure({ status: 429 })).toBe("rate");
    expect(
      emailFailure({ status: 400, code: "over_email_send_rate_limit" }),
    ).toBe("rate");
  });
  it("allows only implemented local return paths", () => {
    expect(localReturnPath(undefined)).toBe("/account");
    expect(localReturnPath("/")).toBe("/");
    expect(localReturnPath("/admin")).toBe("/admin");
    for (const value of [
      "https://evil.invalid",
      "//evil.invalid",
      "/\\evil.invalid",
      "/%2f%2fevil.invalid",
      "/account?token=example",
      "/account#code",
      "/account\n",
      "/admin/team",
      { path: "/account" },
      ["/admin", "https://evil.invalid"],
    ])
      expect(localReturnPath(value)).toBeNull();
  });
  it("requires exact origin and matching bounded CSRF values", () => {
    const token = "a".repeat(64);
    expect(
      validCsrf(
        "http://127.0.0.1:55425",
        "http://127.0.0.1:55425",
        token,
        token,
      ),
    ).toBe(true);
    for (const origin of [
      null,
      "null",
      "https://evil.invalid",
      "http://localhost:55425",
    ])
      expect(validCsrf(origin, "http://127.0.0.1:55425", token, token)).toBe(
        false,
      );
    expect(validCsrf("x", "x", "b".repeat(64), token)).toBe(false);
    expect(validCsrf("x", "x", undefined, token)).toBe(false);
  });
  it("rejects extra, duplicate and file-valued fields while tolerating framework metadata", () => {
    const form = new FormData();
    form.set("full_name", "Allowed");
    form.set("$ACTION_REF_0", "framework");
    expect(formFields(form, ["full_name"])).toEqual({ full_name: "Allowed" });
    form.set("user_id", "other");
    expect(formFields(form, ["full_name"])).toBeNull();
    form.delete("user_id");
    form.append("full_name", "duplicate");
    expect(formFields(form, ["full_name"])).toBeNull();
    form.delete("full_name");
    form.set("full_name", new Blob(["file"]));
    expect(formFields(form, ["full_name"])).toBeNull();
  });
  it("keeps display metadata within the database character/control contract", () => {
    expect(nameSchema.parse("  Amal  ")).toBe("Amal");
    expect(nameSchema.safeParse("😀".repeat(100)).success).toBe(true);
    for (const value of [
      " ",
      "A".repeat(101),
      "bad\nname",
      "bad\u007fname",
      { admin: true },
    ])
      expect(nameSchema.safeParse(value).success).toBe(false);
    expect(passwordSchema.safeParse("LongValidPassword7").success).toBe(true);
    for (const value of [
      "short",
      "a".repeat(20),
      "A".repeat(20),
      "Aa1".repeat(50),
    ])
      expect(passwordSchema.safeParse(value).success).toBe(false);
    expect(codeSchema.safeParse("012345").success).toBe(true);
    expect(codeSchema.safeParse("12345").success).toBe(false);
  });
  it("bounds cooldown, attempts, expiry and capacity without evicting active limits", () => {
    const limiter = new LocalRateLimiter(2);
    expect(limiter.take("one", 2, 1000, 100, 1)).toBe(true);
    expect(limiter.take("one", 2, 1000, 100, 2)).toBe(false);
    expect(limiter.take("one", 2, 1000, 100, 101)).toBe(true);
    expect(limiter.take("one", 2, 1000, 100, 300)).toBe(false);
    expect(limiter.take("two", 2, 1000, 0, 300)).toBe(true);
    expect(limiter.take("three", 2, 1000, 0, 300)).toBe(false);
    expect(limiter.take("three", 2, 1000, 0, 1002)).toBe(true);
  });
});
