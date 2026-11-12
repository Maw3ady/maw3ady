import { z } from "zod";
import { price } from "@/lib/services/policy";
import { closureFields, uuid } from "@/lib/owner-hours/policy";

export { uuid };
const text = (min: number, max: number) =>
  z
    .string()
    .transform((v) => v.replace(/^ +| +$/g, ""))
    .refine(
      (v) =>
        [...v].length >= min &&
        [...v].length <= max &&
        !/[\u0000-\u001f\u007f-\u009f]/u.test(v),
    );
const nullableText = (max: number) =>
  z.union([z.null(), text(0, max)]).transform((v) => v || null);
export const version = z.number().int().min(0).max(2147483647);
export const resourceType = z.enum(["room", "station", "equipment"]);
const commonFields = {
  name: text(2, 100),
  description: nullableText(1000),
  display_order: z.number().int().min(0).max(9999),
};
export const resourceFields = z
  .object({ ...commonFields, resource_type: resourceType })
  .strict();
export const resourceUpdateFields = z.object(commonFields).strict();
export const addonFields = z
  .object({
    ...commonFields,
    price_usd: price,
    duration_minutes: z.number().int().min(0).max(720),
  })
  .strict();
export const requirementsSchema = z
  .array(
    z
      .object({
        resource_type: resourceType,
        quantity: z.number().int().min(1).max(10),
      })
      .strict(),
  )
  .max(3)
  .refine(
    (v) =>
      new Set(v.map((r) => r.resource_type)).size === v.length &&
      v.reduce((n, r) => n + r.quantity, 0) <= 30,
  )
  .transform((v) =>
    [...v].sort((a, b) => a.resource_type.localeCompare(b.resource_type)),
  );
export const addonIds = z
  .array(uuid)
  .max(100)
  .refine((v) => new Set(v).size === v.length)
  .transform((v) => [...v].sort());
export const configurationFields = z
  .object({
    is_bookable_online: z.boolean(),
    requirements_configured: z.boolean(),
    addons_configured: z.boolean(),
    requirements: requirementsSchema,
    addon_ids: addonIds,
    requires_deposit: z.boolean(),
    deposit_amount_usd: price.nullable(),
    payment_deadline_hours: z.number().int().min(12).max(2160).nullable(),
    payment_instructions: nullableText(2000),
    deposit_refundable: z.boolean(),
    deposit_refund_deadline_hours: z.number().int().min(0).max(720),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      (!v.requirements_configured && v.requirements.length) ||
      (!v.addons_configured && v.addon_ids.length) ||
      (v.is_bookable_online &&
        (!v.requirements_configured || !v.addons_configured)) ||
      (v.requires_deposit
        ? v.deposit_amount_usd === null || v.deposit_amount_usd === "0.00"
        : v.deposit_amount_usd !== null)
    )
      ctx.addIssue({
        code: "custom",
        message: "Incomplete offering configuration",
      });
  });
const base = { request_id: uuid, shop_id: uuid };
const target = { ...base, target_id: uuid, expected_version: version };
export const mutationInput = z.discriminatedUnion("operation", [
  z
    .object({
      ...base,
      operation: z.literal("create_resource"),
      fields: resourceFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("update_resource"),
      fields: resourceUpdateFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("set_resource_active"),
      fields: z.object({ is_active: z.boolean() }).strict(),
    })
    .strict(),
  z.object({ ...target, operation: z.literal("archive_resource") }).strict(),
  z
    .object({
      ...base,
      operation: z.literal("create_addon"),
      fields: addonFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("update_addon"),
      fields: addonFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("set_addon_active"),
      fields: z.object({ is_active: z.boolean() }).strict(),
    })
    .strict(),
  z.object({ ...target, operation: z.literal("archive_addon") }).strict(),
  z
    .object({
      ...target,
      operation: z.literal("configure_service"),
      fields: configurationFields,
    })
    .strict(),
  z
    .object({
      ...base,
      expected_version: version,
      operation: z.literal("set_shop_publication"),
      fields: z
        .object({
          is_published: z.boolean(),
          public_description: nullableText(2000),
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("set_staff_online"),
      fields: z.object({ is_bookable_online: z.boolean() }).strict(),
    })
    .strict(),
  z
    .object({
      ...base,
      resource_id: uuid,
      operation: z.literal("create_unavailability"),
      fields: closureFields,
    })
    .strict(),
  z
    .object({
      ...target,
      resource_id: uuid,
      operation: z.literal("correct_unavailability"),
      fields: closureFields,
    })
    .strict(),
  z
    .object({
      ...target,
      resource_id: uuid,
      operation: z.literal("cancel_unavailability"),
    })
    .strict(),
]);
export type CatalogMutation = z.infer<typeof mutationInput>;
export const catalogInput = z
  .object({
    shop_id: uuid,
    kind: z.enum(["resource", "addon"]),
    filter: z
      .enum(["current", "active", "inactive", "archived"])
      .default("current"),
    target_id: uuid.nullable().default(null),
    cursor: z
      .object({
        display_order: z.number().int().min(0).max(9999),
        entity_id: uuid,
      })
      .strict()
      .nullable()
      .default(null),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
export const settingsInput = z
  .object({
    shop_id: uuid,
    service_id: uuid.nullable().default(null),
    section: z.enum(["shop", "services", "staff", "addons"]).default("shop"),
    cursor: catalogInput.shape.cursor,
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
export const periodInput = z
  .object({
    shop_id: uuid,
    resource_id: uuid,
    target_id: uuid.nullable().default(null),
    cursor: z
      .object({
        starts_at: z.string().datetime({ offset: true }),
        entity_id: uuid,
      })
      .strict()
      .nullable()
      .default(null),
    filter: z.enum(["current", "cancelled", "all"]).default("current"),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
const instant = z.string().datetime({ offset: true });
export const contextSchema = z
  .object({
    shop_id: uuid,
    shop_name: z.string(),
    timezone: z.literal("Asia/Beirut"),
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
const item = {
  entity_id: uuid,
  ...commonFields,
  version: version,
  is_active: z.boolean(),
  archived_at: instant.nullable(),
  created_at: instant,
  updated_at: instant,
};
export const resourceSchema = z
  .object({ ...item, resource_type: resourceType })
  .strict();
export const addonSchema = z
  .object({
    ...item,
    price_usd: price,
    duration_minutes: z.number().int().min(0).max(720),
  })
  .strict();
export const catalogSchema = z
  .object({
    context: contextSchema,
    kind: z.enum(["resource", "addon"]),
    items: z.array(z.union([resourceSchema, addonSchema])).max(50),
    next_cursor: catalogInput.shape.cursor,
  })
  .strict();
export type CatalogData = z.infer<typeof catalogSchema>;
export type CatalogContext = z.infer<typeof contextSchema>;
export type Resource = z.infer<typeof resourceSchema>;
export type Addon = z.infer<typeof addonSchema>;
export const configurationSchema = z
  .object({
    service_id: uuid,
    version,
    is_bookable_online: z.boolean(),
    requirements_configured: z.boolean(),
    addons_configured: z.boolean(),
    requirements: requirementsSchema,
    addon_ids: addonIds,
    requires_deposit: z.boolean(),
    deposit_amount_usd: price.nullable(),
    payment_deadline_hours: z.number().int().min(12).max(2160).nullable(),
    payment_instructions: nullableText(2000),
    deposit_refundable: z.boolean(),
    deposit_refund_deadline_hours: z.number().int().min(0).max(720),
  })
  .strict();
export const serviceOption = z
  .object({
    entity_id: uuid,
    name: z.string(),
    is_active: z.boolean(),
    archived_at: instant.nullable(),
    price_usd: price,
    duration_minutes: z.number().int(),
    buffer_minutes: z.number().int(),
    configuration: configurationSchema,
  })
  .strict();
export const staffOption = z
  .object({
    entity_id: uuid,
    name: z.string(),
    is_active: z.boolean(),
    archived_at: instant.nullable(),
    version,
    is_bookable_online: z.boolean(),
    weekly_configured: z.boolean(),
  })
  .strict();
export const settingsSchema = z
  .object({
    context: contextSchema,
    publication: z
      .object({
        version,
        is_published: z.boolean(),
        public_description: nullableText(2000),
      })
      .strict(),
    defaults: z
      .object({
        payment_deadline_hours: z.number().int().min(12).max(2160).nullable(),
        payment_instructions: nullableText(2000),
      })
      .strict(),
    service: serviceOption.nullable(),
    section: z.enum(["shop", "services", "staff", "addons"]),
    items: z.array(z.union([serviceOption, staffOption, addonSchema])).max(50),
    next_cursor: settingsInput.shape.cursor,
    configured_addons: z.array(addonSchema).max(100),
  })
  .strict();
export type SettingsData = z.infer<typeof settingsSchema>;
export const periodSchema = z
  .object({
    entity_id: uuid,
    resource_id: uuid,
    version,
    fields: closureFields,
    timezone: z.literal("Asia/Beirut"),
    starts_at: instant,
    ends_at: instant,
    resolution_version: z.literal(1),
    resolved_start_offset: z.string(),
    resolved_end_offset: z.string(),
    cancelled_at: instant.nullable(),
    created_at: instant,
    updated_at: instant,
  })
  .strict();
export const periodsSchema = z
  .object({
    context: contextSchema,
    resource: resourceSchema,
    items: z.array(periodSchema).max(50),
    next_cursor: periodInput.shape.cursor,
  })
  .strict();
export type PeriodData = z.infer<typeof periodsSchema>;
export const receiptSchema = z
  .object({
    shop_id: uuid,
    kind: z.enum([
      "resource",
      "addon",
      "service",
      "shop",
      "staff",
      "unavailability",
    ]),
    entity_id: uuid,
    operation: z.string(),
    version: version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
export const errors = {
  invalid_catalog_request: "PT400",
  invalid_local_time: "PT400",
  not_authorized: "PT403",
  trial_expired: "PT403",
  catalog_unavailable: "PT404",
  catalog_changed: "PT409",
  catalog_archived: "PT409",
  catalog_unchanged: "PT409",
  catalog_key_reused: "PT409",
  catalog_limit_reached: "PT409",
  catalog_version_exhausted: "PT409",
  selection_unavailable: "PT409",
  configuration_unavailable: "PT409",
  period_started: "PT409",
  period_duplicate: "PT409",
  appointment_conflict: "PT409",
  entitlement_unavailable: "PT503",
  timezone_unavailable: "PT503",
  temporarily_unavailable: "PT503",
} as const;
export type CatalogError = keyof typeof errors;
export function expectedCatalogError(error: {
  code?: string;
  message?: string;
}): CatalogError | null {
  const code = error.message as CatalogError;
  return Object.hasOwn(errors, code) && errors[code] === error.code
    ? code
    : null;
}
export const catalogResultSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("success"), receipt: receiptSchema }).strict(),
  z
    .object({
      status: z.literal("error"),
      code: z.union([
        z.enum(Object.keys(errors) as CatalogError[]),
        z.enum(["csrf", "unknown"]),
      ]),
      uncertain: z.boolean().optional(),
    })
    .strict(),
]);
export type CatalogResult = z.infer<typeof catalogResultSchema>;
