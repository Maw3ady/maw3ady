import { describe, expect, it } from "vitest";
import {
  applicationSchema,
  emptyDraft,
  normalizeShopSlug,
  selectPendingApplication,
} from "./policy";
describe("onboarding input boundary", () => {
  const valid = {
    ...emptyDraft,
    name: "Cedar Example",
    slug: "  CEDAR  -- Studio ",
    categories: ["spa"],
    city_id: "11111111-1111-4111-8111-111111111111",
  };
  it("normalizes ASCII slugs without inventing or truncating them", () => {
    expect(normalizeShopSlug(valid.slug)).toBe("cedar-studio");
    for (const slug of ["a", "école", "a/b", "_next", "a".repeat(51), " x\ty "])
      expect(normalizeShopSlug(slug)).toBeNull();
    expect(normalizeShopSlug("login")).toBe("login");
  });
  it("accepts nullable subdivisions and normalizes the exact allowlist", () => {
    const result = applicationSchema.parse(valid);
    expect(result.neighborhood_id).toBeNull();
    expect(result.description).toBeNull();
    expect(result.slug).toBe("cedar-studio");
  });
  it("denies manufactured authority, duplicates, invalid parent identifiers and malformed contact", () => {
    for (const change of [
      { owner_id: valid.city_id },
      { status: "active" },
      { categories: ["spa", "spa"] },
      { name: "A\nB" },
      { neighborhood_id: "not-a-uuid" },
      { phone: "12345" },
      { email: "not-mail" },
    ])
      expect(applicationSchema.safeParse({ ...valid, ...change }).success).toBe(
        false,
      );
  });
});

describe("pending application selection", () => {
  const first = { shop_id: "11111111-1111-4111-8111-111111111111" };
  const second = { shop_id: "22222222-2222-4222-8222-222222222222" };
  it("automatically selects only a single permitted application", () => {
    expect(selectPendingApplication([first], undefined).selected).toBe(first);
    expect(selectPendingApplication([], undefined).selected).toBeNull();
    expect(
      selectPendingApplication([first, second], undefined).selected,
    ).toBeNull();
  });
  it("selects an explicitly requested permitted application", () => {
    expect(selectPendingApplication([first, second], second.shop_id)).toEqual({
      selected: second,
      unavailable: false,
    });
  });
  it("does not fall back to another shop for foreign or malformed selections", () => {
    for (const requested of [second.shop_id, "invalid", "", [first.shop_id]])
      expect(selectPendingApplication([first], requested)).toEqual({
        selected: null,
        unavailable: true,
      });
  });
});
