import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  createInput,
  changeInput,
  staffFields,
  serviceIds,
  catalogInput,
  optionsInput,
  detailSchema,
  optionsSchema,
  receiptSchema,
  expectedStaffError,
  editorQuery,
} from "@/lib/owner-staff/policy";
const shop = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const item = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const request = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const fields = { name: "Fictional staff", display_order: 0 };
const create = { request_id: request, shop_id: shop, fields };
const change = {
  request_id: request,
  shop_id: shop,
  staff_id: item,
  expected_version: 1,
  change: { operation: "update", fields, service_ids: [] },
};
describe("approved private staff contract", () => {
  it("normalizes only ASCII outer spaces and counts Unicode code points", () => {
    expect(staffFields.parse({ ...fields, name: "  É😀  Team  " }).name).toBe(
      "É😀  Team",
    );
    expect(
      staffFields.parse({ ...fields, name: "😀".repeat(100) }).name.length,
    ).toBe(200);
    expect(
      staffFields.safeParse({ ...fields, name: "😀".repeat(101) }).success,
    ).toBe(false);
    expect(staffFields.parse({ ...fields, name: " X " }).name).toBe(" X ");
    for (const name of [
      "x",
      "  ",
      "A\0B",
      "A\tB",
      "A\nB",
      "A\u007fB",
      "A\u0085B",
      "A\u009fB",
    ])
      expect(staffFields.safeParse({ ...fields, name }).success).toBe(false);
  });
  it("defaults only inactive-create input, canonicalizes UUID sets, and rejects duplicates", () => {
    expect(
      createInput.parse({ ...create, fields: { name: fields.name } }),
    ).toEqual({ ...create, service_ids: [] });
    expect(serviceIds.parse([item.toUpperCase(), shop])).toEqual([shop, item]);
    expect(serviceIds.safeParse([shop, shop.toUpperCase()]).success).toBe(
      false,
    );
    const hundred = Array.from({ length: 100 }, () => randomUUID());
    expect(serviceIds.parse(hundred)).toHaveLength(100);
    expect(serviceIds.safeParse([...hundred, randomUUID()]).success).toBe(
      false,
    );
    for (const bad of [null, {}, [null], [1], ["invalid"]])
      expect(serviceIds.safeParse(bad).success).toBe(false);
    expect(
      changeInput.safeParse({
        ...change,
        change: { operation: "update", fields },
      }).success,
    ).toBe(false);
    expect(
      changeInput.safeParse({
        ...change,
        change: {
          operation: "update",
          fields: { name: fields.name },
          service_ids: [],
        },
      }).success,
    ).toBe(false);
  });
  it("rejects protected fields and mixed lifecycle operations without coercion", () => {
    for (const key of [
      "user_id",
      "email",
      "phone",
      "role",
      "photo_url",
      "is_active",
      "is_bookable",
      "hours",
      "time_off",
      "version",
      "shop_id",
      "created_at",
    ])
      expect(
        createInput.safeParse({
          ...create,
          fields: { ...fields, [key]: "injected" },
        }).success,
      ).toBe(false);
    for (const extra of ["status", "user_id", "is_active"])
      expect(createInput.safeParse({ ...create, [extra]: true }).success).toBe(
        false,
      );
    for (const value of [-1, 10000, 0.1, "0", null])
      expect(
        staffFields.safeParse({ ...fields, display_order: value }).success,
      ).toBe(false);
    for (const value of [0, -1, 2147483648, "1", null])
      expect(
        changeInput.safeParse({ ...change, expected_version: value }).success,
      ).toBe(false);
    expect(
      changeInput.parse({ ...change, expected_version: 2147483647 }),
    ).toBeTruthy();
    for (const c of [
      { operation: "archive", fields },
      { operation: "set_active", is_active: "true" },
      { operation: "restore" },
      { operation: "set_active", is_active: true, service_ids: [] },
    ])
      expect(changeInput.safeParse({ ...change, change: c }).success).toBe(
        false,
      );
  });
  it("accepts only bounded keyset selectors and the harmless editor document marker", () => {
    expect(catalogInput.parse({ shop_id: shop })).toMatchObject({
      page_size: 25,
      filter: "current",
      cursor: null,
    });
    for (const bad of [
      { page_size: 0 },
      { page_size: 51 },
      { filter: "all" },
      { search: "private" },
      { cursor: { display_order: 0, staff_id: item, extra: 1 } },
    ])
      expect(catalogInput.safeParse({ shop_id: shop, ...bad }).success).toBe(
        false,
      );
    expect(
      optionsInput.safeParse({
        shop_id: shop,
        cursor: { display_order: 0, staff_id: item },
      }).success,
    ).toBe(false);
    expect(editorQuery.parse({ shop, __staff_document: item })).toEqual({
      shop,
      __staff_document: item,
    });
    expect(editorQuery.safeParse({ shop, name: "private draft" }).success).toBe(
      false,
    );
  });
  it("denies overbroad response projections and unmapped provider errors", () => {
    const at = "2026-10-23T13:00:00Z";
    const context = {
      shop_id: shop,
      shop_name: "Fictional",
      access: {
        can_write: false,
        reason: "trial_expired",
        trial_started_at: at,
        trial_ends_at: at,
        evaluated_at: at,
      },
    };
    const staff = {
      staff_id: item,
      ...fields,
      is_active: false,
      archived_at: null,
      version: 1,
      created_at: at,
      updated_at: at,
      assignments: [],
    };
    expect(detailSchema.parse({ context, staff }).staff.assignments).toEqual(
      [],
    );
    expect(
      detailSchema.safeParse({
        context,
        staff: { ...staff, created_by: request },
      }).success,
    ).toBe(false);
    expect(
      optionsSchema.safeParse({
        context,
        items: [
          {
            service_id: item,
            name: "Cut",
            display_order: 0,
            is_active: true,
            version: 1,
            price_usd: "1.00",
          },
        ],
        next_cursor: null,
      }).success,
    ).toBe(false);
    const receipt = {
      shop_id: shop,
      staff_id: item,
      operation: "create",
      version: 1,
      changed_at: at,
      replayed: true,
    };
    expect(receiptSchema.parse(receipt)).toEqual(receipt);
    expect(receiptSchema.safeParse({ ...receipt, id: request }).success).toBe(
      false,
    );
    expect(
      expectedStaffError({ code: "PT409", message: "assignment_unavailable" }),
    ).toBe("assignment_unavailable");
    expect(
      expectedStaffError({ code: "PT409", message: "staff_version_exhausted" }),
    ).toBe("staff_version_exhausted");
    expect(
      expectedStaffError({ code: "42501", message: "not_authorized" }),
    ).toBeNull();
    expect(
      expectedStaffError({ code: "XX000", message: "internal detail" }),
    ).toBeNull();
  });
});
