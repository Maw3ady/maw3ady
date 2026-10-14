import { describe, expect, it } from "vitest";
import {
  catalogInput,
  changeInput,
  createInput,
  detailSchema,
  expectedServiceError,
  price,
  receiptSchema,
  serviceFields,
} from "@/lib/services/policy";

const shop = "00000000-0000-4000-8000-000000000001";
const request = "00000000-0000-4000-8000-000000000002";
const service = "00000000-0000-4000-8000-000000000003";
const fields = {
  category: "barber",
  name: "Cut",
  description: null,
  price_usd: "12.30",
  duration_minutes: 30,
  buffer_minutes: 0,
  display_order: 0,
};
describe("private owner service contract", () => {
  it("uses exact decimal strings and never rounds or coerces money", () => {
    for (const [input, output] of [
      ["0", "0.00"],
      ["1.2", "1.20"],
      ["9999.99", "9999.99"],
      ["10000.00", "10000.00"],
    ])
      expect(price.parse(input)).toBe(output);
    for (const input of [
      12.3,
      "01",
      "+1",
      "-0",
      ".2",
      "1.",
      "1e2",
      "1.234",
      "10000.01",
      " 1",
      "1,00",
      "NaN",
      "Infinity",
      "oops",
      "",
    ])
      expect(price.safeParse(input).success).toBe(false);
  });
  it("counts Unicode code points, preserves case and internal spacing, and trims ASCII spaces only", () => {
    expect(
      serviceFields.parse({
        ...fields,
        name: "  É💈  Cut  ",
        description: "  ",
      }).name,
    ).toBe("É💈  Cut");
    expect(
      serviceFields.parse({ ...fields, name: "💈".repeat(100) }).name,
    ).toHaveLength(200);
    expect(
      serviceFields.safeParse({ ...fields, name: "💈".repeat(101) }).success,
    ).toBe(false);
    expect(serviceFields.parse({ ...fields, name: " X " }).name).toBe(" X ");
    for (const c of ["\0", "\t", "\n", "\r", "\u007f", "\u0085", "\u009f"])
      for (const field of ["name", "description"])
        expect(
          serviceFields.safeParse({ ...fields, [field]: `A${c}B` }).success,
        ).toBe(false);
    expect(
      serviceFields.safeParse({ ...fields, description: "a".repeat(1001) })
        .success,
    ).toBe(false);
  });
  it("uses exact limits and defaults only for create", () => {
    expect(
      createInput.parse({
        request_id: request,
        shop_id: shop,
        fields: {
          category: "spa",
          name: "Massage",
          price_usd: "0",
          duration_minutes: 5,
        },
      }).fields,
    ).toMatchObject({
      description: null,
      buffer_minutes: 0,
      display_order: 0,
      price_usd: "0.00",
    });
    expect(
      serviceFields.safeParse({
        ...fields,
        duration_minutes: 720,
        buffer_minutes: 60,
        display_order: 9999,
      }).success,
    ).toBe(true);
    for (const [field, values] of Object.entries({
      duration_minutes: [4, 721, 5.5, "30", null, true],
      buffer_minutes: [-1, 61, "0"],
      display_order: [-1, 10000, 0.1],
    }))
      for (const value of values)
        expect(
          serviceFields.safeParse({ ...fields, [field]: value }).success,
        ).toBe(false);
    for (const field of ["description", "buffer_minutes", "display_order"]) {
      const raw: Record<string, unknown> = { ...fields };
      delete raw[field];
      expect(serviceFields.safeParse(raw).success).toBe(false);
    }
  });
  it("rejects protected, unknown and mixed fields and lifecycle operations", () => {
    for (const field of [
      "shop_id",
      "id",
      "is_active",
      "created_by",
      "version",
      "deleted_at",
      "is_bookable_online",
      "deposit",
      "staff_id",
      "photo_url",
    ])
      expect(
        createInput.safeParse({
          request_id: request,
          shop_id: shop,
          fields: { ...fields, [field]: shop },
        }).success,
      ).toBe(false);
    const base = {
      request_id: request,
      shop_id: shop,
      service_id: service,
      expected_version: 1,
    };
    for (const change of [
      { operation: "archive", is_active: false },
      { operation: "restore" },
      { operation: "set_active", is_active: "true" },
      { operation: "update", fields, actor: shop },
    ])
      expect(changeInput.safeParse({ ...base, change }).success).toBe(false);
    expect(
      changeInput.safeParse({
        ...base,
        expected_version: 0,
        change: { operation: "archive" },
      }).success,
    ).toBe(false);
    expect(
      changeInput.safeParse({
        ...base,
        expected_version: 2147483648,
        change: { operation: "archive" },
      }).success,
    ).toBe(false);
  });
  it("requires explicit shop selectors and strict bounded cursors", () => {
    expect(catalogInput.safeParse({}).success).toBe(false);
    expect(catalogInput.parse({ shop_id: shop })).toEqual({
      shop_id: shop,
      filter: "current",
      cursor: null,
      page_size: 25,
    });
    for (const raw of [
      { page_size: 51 },
      { page_size: "25" },
      { filter: "all" },
      { cursor: { display_order: 0 } },
      { cursor: { display_order: 0, service_id: service, shop_id: shop } },
    ])
      expect(catalogInput.safeParse({ shop_id: shop, ...raw }).success).toBe(
        false,
      );
  });
  it("accepts only minimal receipts and known database error pairs", () => {
    const receipt = {
      shop_id: shop,
      service_id: service,
      operation: "create",
      version: 1,
      changed_at: "2026-10-14T12:00:00Z",
      replayed: true,
    };
    expect(receiptSchema.parse(receipt)).toEqual(receipt);
    expect(
      receiptSchema.safeParse({ ...receipt, actor_user_id: shop }).success,
    ).toBe(false);
    expect(
      expectedServiceError({ code: "PT409", message: "service_changed" }),
    ).toBe("service_changed");
    expect(
      expectedServiceError({ code: "XX000", message: "service_changed" }),
    ).toBeNull();
    expect(
      expectedServiceError({ code: "PT503", message: "private diagnostics" }),
    ).toBeNull();
    expect(
      detailSchema.safeParse({ service: receipt, context: {} }).success,
    ).toBe(false);
  });
});
