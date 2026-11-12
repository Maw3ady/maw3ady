import { describe, expect, it } from "vitest";
import {
  addonFields,
  addonIds,
  catalogInput,
  configurationFields,
  mutationInput,
  periodInput,
  requirementsSchema,
  resourceFields,
  resourceUpdateFields,
  settingsInput,
  expectedCatalogError,
} from "@/lib/booking-catalog/policy";
const id = "11111111-1111-4111-8111-111111111111",
  other = "AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA";
const base = { name: "Quiet room", description: null, display_order: 0 };
const configuration = {
  is_bookable_online: false,
  requirements_configured: false,
  addons_configured: false,
  requirements: [],
  addon_ids: [],
  requires_deposit: false,
  deposit_amount_usd: null,
  payment_deadline_hours: null,
  payment_instructions: null,
  deposit_refundable: true,
  deposit_refund_deadline_hours: 24,
};
describe("booking catalog boundary", () => {
  it("distinguishes missing declarations from intentional none and rejects online incomplete offerings", () => {
    expect(
      configurationFields.parse(configuration).requirements_configured,
    ).toBe(false);
    expect(
      configurationFields.parse({
        ...configuration,
        requirements_configured: true,
        addons_configured: true,
        is_bookable_online: true,
      }).requirements,
    ).toEqual([]);
    for (const change of [
      { requirements_configured: undefined },
      { addons_configured: undefined },
      { is_bookable_online: true },
      { requirements: [{ resource_type: "room", quantity: 1 }] },
      { addon_ids: [id] },
    ])
      expect(
        configurationFields.safeParse({ ...configuration, ...change }).success,
      ).toBe(false);
  });
  it("enforces exclusive type quantities without coercion, duplicates or overflow", () => {
    const three = [
      { resource_type: "room", quantity: 10 },
      { resource_type: "equipment", quantity: 10 },
      { resource_type: "station", quantity: 10 },
    ];
    expect(requirementsSchema.parse(three).map((r) => r.resource_type)).toEqual(
      ["equipment", "room", "station"],
    );
    for (const value of [
      [{ resource_type: "room", quantity: 0 }],
      [{ resource_type: "room", quantity: 11 }],
      [{ resource_type: "room", quantity: 1.5 }],
      [{ resource_type: "room", quantity: "1" }],
      [three[0], three[0]],
      [{ resource_type: "person", quantity: 1 }],
    ])
      expect(requirementsSchema.safeParse(value).success).toBe(false);
  });
  it("treats compatibility as a canonical bounded set and rejects duplicate UUID spellings", () => {
    expect(addonIds.parse([other, id])).toEqual([id, other.toLowerCase()]);
    expect(addonIds.safeParse([other, other.toLowerCase()]).success).toBe(
      false,
    );
    const ids = Array.from(
      { length: 101 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    );
    expect(addonIds.parse(ids.slice(0, 100))).toHaveLength(100);
    expect(addonIds.safeParse(ids).success).toBe(false);
  });
  it("retains exact price strings and validates independent duration and Unicode bounds", () => {
    expect(
      addonFields.parse({ ...base, price_usd: "0", duration_minutes: 0 })
        .price_usd,
    ).toBe("0.00");
    expect(
      addonFields.parse({ ...base, price_usd: "10000", duration_minutes: 720 })
        .price_usd,
    ).toBe("10000.00");
    for (const change of [
      { price_usd: 1.2 },
      { price_usd: "1.234" },
      { price_usd: "10000.01" },
      { duration_minutes: 721 },
      { duration_minutes: -1 },
      { name: "💈".repeat(101) },
      { description: "x\nprivate" },
    ])
      expect(
        addonFields.safeParse({
          ...base,
          price_usd: "2.00",
          duration_minutes: 10,
          ...change,
        }).success,
      ).toBe(false);
    expect(
      resourceFields.parse({
        ...base,
        name: "  💈  Room  ",
        resource_type: "room",
      }).name,
    ).toBe("💈  Room");
    expect(
      resourceUpdateFields.safeParse({ ...base, resource_type: "room" })
        .success,
    ).toBe(false);
  });
  it("requires a positive deposit, exact boundaries and no caller derived totals", () => {
    expect(
      configurationFields.parse({
        ...configuration,
        requires_deposit: true,
        deposit_amount_usd: "0.01",
        payment_deadline_hours: 12,
        deposit_refund_deadline_hours: 720,
      }).deposit_amount_usd,
    ).toBe("0.01");
    for (const change of [
      { requires_deposit: true },
      { requires_deposit: true, deposit_amount_usd: "0" },
      { deposit_amount_usd: "1" },
      { payment_deadline_hours: 11 },
      { payment_deadline_hours: 2161 },
      { deposit_refund_deadline_hours: 721 },
      { deposit_applies_to_total: false },
      { total_price_usd: "99" },
    ])
      expect(
        configurationFields.safeParse({ ...configuration, ...change }).success,
      ).toBe(false);
  });
  it("accepts retained local intent without re-resolving historical times", () => {
    const request = {
      request_id: id,
      shop_id: id,
      resource_id: id,
      operation: "create_unavailability",
      fields: {
        kind: "timed",
        start_local: "2026-03-29T00:30",
        end_local: "2026-03-29T01:30",
        start_offset: "+02:00",
        end_offset: "+03:00",
        reason: null,
      },
    };
    expect(mutationInput.parse(request)).toEqual(request);
    expect(
      mutationInput.safeParse({ ...request, starts_at: "2026-03-28T22:30:00Z" })
        .success,
    ).toBe(false);
    expect(
      mutationInput.safeParse({
        ...request,
        fields: {
          kind: "all_day",
          start_date: "2027-01-01",
          end_date: "2027-02-01",
          reason: null,
        },
      }).success,
    ).toBe(false);
  });
  it("bounds reads, rejects cross-shape metadata and matches only approved errors", () => {
    expect(
      catalogInput.parse({ shop_id: id, kind: "resource" }).page_size,
    ).toBe(25);
    expect(
      settingsInput.safeParse({ shop_id: id, page_size: 51 }).success,
    ).toBe(false);
    expect(
      catalogInput.safeParse({ shop_id: id, kind: "addon", actor_user_id: id })
        .success,
    ).toBe(false);
    expect(
      periodInput.safeParse({
        shop_id: id,
        resource_id: id,
        cursor: { starts_at: "tomorrow", entity_id: id },
      }).success,
    ).toBe(false);
    expect(
      expectedCatalogError({ code: "PT409", message: "catalog_changed" }),
    ).toBe("catalog_changed");
    expect(
      expectedCatalogError({ code: "23505", message: "catalog_changed" }),
    ).toBeNull();
    expect(
      expectedCatalogError({ code: "PT503", message: "private SQL detail" }),
    ).toBeNull();
  });
});
