import { z } from "zod";
import { shopCopy } from "../i18n/shops";

export const categories = [
  "barber",
  "hair_salon",
  "nails",
  "makeup",
  "spa",
] as const;
export function normalizeShopSlug(input: string): string | null {
  if (!/^[A-Za-z0-9 -]+$/.test(input)) return null;
  const value = input
    .toLowerCase()
    .replace(/[ -]+/g, "-")
    .replace(/^-|-$/g, "");
  return value.length >= 3 && value.length <= 50 ? value : null;
}
const control = /[\u0000-\u001f\u007f]/;
const optionalText = (maximum: number, message: string) =>
  z
    .string()
    .max(maximum, message)
    .refine((v) => !control.test(v), message)
    .transform((v) => v.trim() || null);
export const applicationSchema = z.strictObject({
  name: z
    .string()
    .refine((v) => !control.test(v), shopCopy.validation.name)
    .transform((v) => v.trim())
    .pipe(
      z
        .string()
        .min(2, shopCopy.validation.name)
        .max(100, shopCopy.validation.name),
    ),
  slug: z
    .string()
    .transform(normalizeShopSlug)
    .refine((v) => v !== null, shopCopy.validation.slug)
    .transform((v) => v!),
  description: optionalText(1000, shopCopy.validation.description),
  categories: z
    .array(z.enum(categories))
    .min(1, shopCopy.validation.categories)
    .max(5, shopCopy.validation.categories)
    .refine((v) => new Set(v).size === v.length, shopCopy.validation.categories)
    .transform((v) => [...v].sort()),
  city_id: z.uuid(shopCopy.validation.city_id),
  neighborhood_id: z
    .union([z.uuid(), z.literal("")])
    .transform((v) => v || null),
  address_line: optionalText(200, shopCopy.validation.address_line),
  phone: z
    .union([
      z.string().regex(/^\+[0-9]{8,15}$/, shopCopy.validation.phone),
      z.literal(""),
    ])
    .transform((v) => v || null),
  email: z
    .union([
      z.email(shopCopy.validation.email).max(254, shopCopy.validation.email),
      z.literal(""),
    ])
    .transform((v) => v.toLowerCase() || null),
});
export type ApplicationDraft = z.input<typeof applicationSchema>;
export const emptyDraft: ApplicationDraft = {
  name: "",
  slug: "",
  description: "",
  categories: [],
  city_id: "",
  neighborhood_id: "",
  address_line: "",
  phone: "",
  email: "",
};
export const catalogSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    city_slug: z.string(),
    governorate: z.string(),
    neighborhoods: z.array(z.object({ id: z.uuid(), name: z.string() })),
  }),
);
export type Locality = z.infer<typeof catalogSchema>[number];
export function selectPendingApplication<T extends { shop_id: string }>(
  applications: T[],
  requested: unknown,
) {
  if (requested === undefined)
    return {
      selected: applications.length === 1 ? applications[0] : null,
      unavailable: false,
    };
  const parsed = z.uuid().safeParse(requested);
  const selected = parsed.success
    ? (applications.find((shop) => shop.shop_id === parsed.data) ?? null)
    : null;
  return { selected, unavailable: selected === null };
}
export const pendingSchema = z.array(
  z.object({
    shop_id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    city_slug: z.string(),
    description: z.string().nullable(),
    city: z.string(),
    region: z.string(),
    neighborhood: z.string().nullable(),
    address_line: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    status: z.literal("pending"),
    categories: z.array(z.enum(categories)),
    created_at: z.string(),
    trial_started_at: z.string(),
    trial_ends_at: z.string(),
    trial_remaining_days: z.number().int().nonnegative(),
  }),
);
export type ShopActionState =
  | { status: "success"; shopId: string }
  | {
      status: "error";
      code: keyof typeof shopCopy.errors;
      uncertain?: boolean;
    };

export const ownerApplicationsSchema = z.array(
  z.strictObject({
    ...pendingSchema.element.shape,
    status: z.enum(["pending", "active", "rejected"]),
    trial_started_at: z.string().nullable(),
    trial_ends_at: z.string().nullable(),
    trial_remaining_days: z.number().int().nonnegative().nullable(),
    decision: z
      .strictObject({
        outcome: z.enum(["active", "rejected"]),
        decided_at: z.string(),
        rejection_reason: z.string().nullable(),
      })
      .nullable(),
  }),
);
