import { z } from "zod";
import { categories } from "@/lib/shops/policy";

const uuid = z
  .string()
  .uuid()
  .transform((v) => v.toLowerCase());
const version = z.number().int().min(1).max(2147483647);
const text = (min: number, max: number) =>
  z
    .string()
    .transform((v) => v.replace(/^ +| +$/g, ""))
    .refine(
      (v) =>
        Array.from(v).length >= min &&
        Array.from(v).length <= max &&
        !/[\u0000-\u001f\u007f-\u009f]/u.test(v),
    );
export const price = z
  .string()
  .max(8)
  .regex(/^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$/)
  .refine((v) => {
    if (!/^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$/.test(v)) return false;
    const [whole, fraction = ""] = v.split(".");
    return (
      BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0")) <=
      BigInt(1000000)
    );
  })
  .transform((v) => {
    const [whole, fraction = ""] = v.split(".");
    return `${whole}.${fraction.padEnd(2, "0")}`;
  });
const description = z
  .union([z.null(), text(0, 1000)])
  .transform((v) => v || null);
const shape = {
  category: z.enum(categories),
  name: text(2, 100),
  description,
  price_usd: price,
  duration_minutes: z.number().int().min(5).max(720),
  buffer_minutes: z.number().int().min(0).max(60),
  display_order: z.number().int().min(0).max(9999),
};
export const serviceFields = z.object(shape).strict();
export const createFields = z
  .object({
    ...shape,
    description: description.default(null),
    buffer_minutes: shape.buffer_minutes.default(0),
    display_order: shape.display_order.default(0),
  })
  .strict();
export const serviceChange = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("update"), fields: serviceFields }).strict(),
  z
    .object({ operation: z.literal("set_active"), is_active: z.boolean() })
    .strict(),
  z.object({ operation: z.literal("archive") }).strict(),
]);
export const createInput = z
  .object({ request_id: uuid, shop_id: uuid, fields: createFields })
  .strict();
export const changeInput = z
  .object({
    request_id: uuid,
    shop_id: uuid,
    service_id: uuid,
    expected_version: version,
    change: serviceChange,
  })
  .strict();
export const mutationInput = z.discriminatedUnion("kind", [
  createInput.extend({ kind: z.literal("create") }),
  changeInput.extend({ kind: z.literal("change") }),
]);
export const catalogFilter = z.enum([
  "current",
  "active",
  "inactive",
  "archived",
]);
export const serviceCursor = z
  .object({ display_order: shape.display_order, service_id: uuid })
  .strict();
export const catalogInput = z
  .object({
    shop_id: uuid,
    filter: catalogFilter.default("current"),
    cursor: serviceCursor.nullable().default(null),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict();
export const detailInput = z
  .object({ shop_id: uuid, service_id: uuid })
  .strict();
const instant = z.string().datetime({ offset: true });
export const contextSchema = z
  .object({
    shop_id: uuid,
    shop_name: z.string(),
    categories: z.array(z.enum(categories)),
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
const itemShape = {
  service_id: uuid,
  category: shape.category,
  name: shape.name,
  price_usd: z.string().regex(/^(0|[1-9][0-9]*)\.[0-9]{2}$/),
  duration_minutes: shape.duration_minutes,
  buffer_minutes: shape.buffer_minutes,
  display_order: shape.display_order,
  is_active: z.boolean(),
  archived_at: instant.nullable(),
  version,
};
export const serviceItemSchema = z.object(itemShape).strict();
export const serviceDetailSchema = z
  .object({
    ...itemShape,
    description,
    created_at: instant,
    updated_at: instant,
  })
  .strict();
export const catalogSchema = z
  .object({
    context: contextSchema,
    items: z.array(serviceItemSchema),
    next_cursor: serviceCursor.nullable(),
  })
  .strict();
export const detailSchema = z
  .object({ context: contextSchema, service: serviceDetailSchema })
  .strict();
export const receiptSchema = z
  .object({
    shop_id: uuid,
    service_id: uuid,
    operation: z.enum(["create", "update", "set_active", "archive"]),
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
const errorCodes = {
  invalid_service_request: "PT400",
  not_authorized: "PT403",
  trial_expired: "PT403",
  service_unavailable: "PT404",
  service_changed: "PT409",
  service_key_reused: "PT409",
  service_archived: "PT409",
  service_unchanged: "PT409",
  entitlement_unavailable: "PT503",
  temporarily_unavailable: "PT503",
} as const;
export type ServiceError = keyof typeof errorCodes;
export function expectedServiceError(error: {
  code?: string;
  message?: string;
}): ServiceError | null {
  const code = error.message as ServiceError;
  return Object.hasOwn(errorCodes, code) && errorCodes[code] === error.code
    ? code
    : null;
}
export type ServiceFields = z.infer<typeof serviceFields>;
export type ServiceDetail = z.infer<typeof serviceDetailSchema>;
export type ServiceContext = z.infer<typeof contextSchema>;
export type ServiceMutation = z.infer<typeof mutationInput>;
export type ServiceResult =
  | { status: "success"; receipt: z.infer<typeof receiptSchema> }
  | {
      status: "error";
      code: ServiceError | "csrf" | "unknown";
      uncertain?: boolean;
    };
