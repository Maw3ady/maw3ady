import { z } from "zod";

export const uuid = z
  .string()
  .uuid()
  .transform((v) => v.toLowerCase());
const version = z.number().int().min(1).max(2147483647);
const order = z.number().int().min(0).max(9999);
const name = z
  .string()
  .transform((v) => v.replace(/^ +| +$/g, ""))
  .refine(
    (v) =>
      Array.from(v).length >= 2 &&
      Array.from(v).length <= 100 &&
      !/[\u0000-\u001f\u007f-\u009f]/u.test(v),
  );
export const staffFields = z.object({ name, display_order: order }).strict();
export const serviceIds = z
  .array(uuid)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length)
  .transform((ids) => ids.toSorted());
export const createInput = z
  .object({
    request_id: uuid,
    shop_id: uuid,
    fields: z.object({ name, display_order: order.default(0) }).strict(),
    service_ids: serviceIds.default([]),
  })
  .strict();
export const staffChange = z.discriminatedUnion("operation", [
  z
    .object({
      operation: z.literal("update"),
      fields: staffFields,
      service_ids: serviceIds,
    })
    .strict(),
  z
    .object({ operation: z.literal("set_active"), is_active: z.boolean() })
    .strict(),
  z.object({ operation: z.literal("archive") }).strict(),
]);
export const changeInput = z
  .object({
    request_id: uuid,
    shop_id: uuid,
    staff_id: uuid,
    expected_version: version,
    change: staffChange,
  })
  .strict();
export const mutationInput = z.discriminatedUnion("kind", [
  createInput.extend({ kind: z.literal("create") }),
  changeInput.extend({ kind: z.literal("change") }),
]);
export const staffCursor = z
  .object({ display_order: order, staff_id: uuid })
  .strict();
export const serviceCursor = z
  .object({ display_order: order, service_id: uuid })
  .strict();
export const catalogInput = z
  .object({
    shop_id: uuid,
    filter: z
      .enum(["current", "active", "inactive", "archived"])
      .default("current"),
    cursor: staffCursor.nullable().default(null),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
export const optionsInput = z
  .object({
    shop_id: uuid,
    cursor: serviceCursor.nullable().default(null),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
export const detailInput = z.object({ shop_id: uuid, staff_id: uuid }).strict();
export const editorQuery = z
  .object({ shop: uuid, __staff_document: uuid.optional() })
  .strict();
const instant = z.string().datetime({ offset: true });
export const contextSchema = z
  .object({
    shop_id: uuid,
    shop_name: z.string(),
    access: z
      .object({
        can_write: z.boolean(),
        reason: z.enum([
          "trial_available",
          "trial_expired",
          "entitlement_unavailable",
        ]),
        trial_started_at: instant.nullable(),
        trial_ends_at: instant.nullable(),
        evaluated_at: instant,
      })
      .strict(),
  })
  .strict();
export const staffItemSchema = z
  .object({
    staff_id: uuid,
    name,
    display_order: order,
    is_active: z.boolean(),
    archived_at: instant.nullable(),
    version,
  })
  .strict();
export const assignmentSchema = z
  .object({
    service_id: uuid,
    service_name: name,
    service_version: version,
    service_is_active: z.boolean(),
    service_archived_at: instant.nullable(),
    catalog_eligible: z.boolean(),
  })
  .strict();
export const staffDetailSchema = staffItemSchema.extend({
  created_at: instant,
  updated_at: instant,
  assignments: z
    .array(assignmentSchema)
    .max(100)
    .refine((a) => new Set(a.map((s) => s.service_id)).size === a.length),
});
export const catalogSchema = z
  .object({
    context: contextSchema,
    items: z.array(staffItemSchema).max(50),
    next_cursor: staffCursor.nullable(),
  })
  .strict();
export const detailSchema = z
  .object({ context: contextSchema, staff: staffDetailSchema })
  .strict();
export const serviceOptionSchema = z
  .object({
    service_id: uuid,
    name,
    display_order: order,
    is_active: z.boolean(),
    version,
  })
  .strict();
export const optionsSchema = z
  .object({
    context: contextSchema,
    items: z.array(serviceOptionSchema).max(50),
    next_cursor: serviceCursor.nullable(),
  })
  .strict();
export const receiptSchema = z
  .object({
    shop_id: uuid,
    staff_id: uuid,
    operation: z.enum(["create", "update", "set_active", "archive"]),
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
const errorCodes = {
  invalid_staff_request: "PT400",
  not_authorized: "PT403",
  trial_expired: "PT403",
  staff_unavailable: "PT404",
  assignment_unavailable: "PT409",
  staff_changed: "PT409",
  staff_key_reused: "PT409",
  staff_archived: "PT409",
  staff_unchanged: "PT409",
  staff_version_exhausted: "PT409",
  entitlement_unavailable: "PT503",
  temporarily_unavailable: "PT503",
} as const;
export type StaffError = keyof typeof errorCodes;
export function expectedStaffError(error: {
  code?: string;
  message?: string;
}): StaffError | null {
  const code = error.message as StaffError;
  return Object.hasOwn(errorCodes, code) && errorCodes[code] === error.code
    ? code
    : null;
}
export type StaffContext = z.infer<typeof contextSchema>;
export type StaffDetail = z.infer<typeof staffDetailSchema>;
export type StaffMutation = z.infer<typeof mutationInput>;
export type ServiceOption = z.infer<typeof serviceOptionSchema>;
export type StaffOptions = z.infer<typeof optionsSchema>;
export type StaffResult =
  | { status: "success"; receipt: z.infer<typeof receiptSchema> }
  | {
      status: "error";
      code: StaffError | "csrf" | "unknown";
      uncertain?: boolean;
    };
