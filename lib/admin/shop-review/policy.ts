import { z } from "zod";
import { categories } from "@/lib/shops/policy";

const instant = z.iso.datetime({ offset: true });
export const reviewToken = z.string().regex(/^v1:[a-f0-9]{64}$/);
export const rejectionReason = z
  .string()
  .refine((v) => !/\p{Cc}/u.test(v))
  .transform((v) => v.replace(/^ +| +$/g, ""))
  .refine((v) => [...v].length >= 10 && [...v].length <= 500);
export const decisionInput = z.discriminatedUnion("decision", [
  z.strictObject({
    request_id: z.uuid(),
    shop_id: z.uuid(),
    expected_review_token: reviewToken,
    decision: z.literal("approve"),
    rejection_reason: z.null(),
  }),
  z.strictObject({
    request_id: z.uuid(),
    shop_id: z.uuid(),
    expected_review_token: reviewToken,
    decision: z.literal("reject"),
    rejection_reason: rejectionReason,
  }),
]);
export type DecisionInput = z.infer<typeof decisionInput>;
export const cursorSchema = z.strictObject({
  created_at: instant,
  shop_id: z.uuid(),
});
export const queueRow = z.strictObject({
  shop_id: z.uuid(),
  name: z.string(),
  status: z.literal("pending"),
  created_at: instant,
  city: z.string(),
  region: z.string(),
  neighborhood: z.string().nullable(),
  city_slug: z.string(),
  slug: z.string(),
  categories: z.array(z.enum(categories)),
});
export const queueSchema = z.strictObject({
  items: z.array(queueRow),
  next_cursor: cursorSchema.nullable(),
});
export const decisionProjection = z.strictObject({
  outcome: z.enum(["active", "rejected"]),
  decided_at: instant,
  rejection_reason: z.string().nullable(),
});
export const detailSchema = z.strictObject({
  shop_id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  status: z.enum(["pending", "active", "rejected"]),
  created_at: instant,
  updated_at: instant,
  slug: z.string(),
  city_id: z.uuid(),
  catalog_version: z.string(),
  city_slug: z.string(),
  city: z.string(),
  region: z.string(),
  neighborhood_id: z.uuid().nullable(),
  neighborhood: z.string().nullable(),
  address_line: z.string().nullable(),
  country: z.literal("LB"),
  timezone: z.literal("Asia/Beirut"),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  categories: z.array(z.enum(categories)),
  trial_started_at: instant.nullable(),
  trial_ends_at: instant.nullable(),
  trial_remaining_days: z.number().int().nonnegative().nullable(),
  review_token: reviewToken.nullable(),
  approval_blockers: z.array(
    z.enum([
      "owner_unavailable",
      "geography_unavailable",
      "invalid_application_snapshot",
      "invalid_trial_snapshot",
    ]),
  ),
  decision: decisionProjection.nullable(),
});
export const decisionResult = z.strictObject({
  shop_id: z.uuid(),
  status: z.enum(["active", "rejected"]),
  decided_at: instant,
  rejection_reason: z.string().nullable(),
  replayed: z.boolean(),
});
export const reviewErrors = {
  invalid_review_request: "PT400",
  not_authorized: "PT403",
  application_unavailable: "PT404",
  application_changed: "PT409",
  application_not_eligible: "PT409",
  application_already_decided: "PT409",
  decision_key_reused: "PT409",
  temporarily_unavailable: "PT503",
} as const;
export type ReviewError = keyof typeof reviewErrors | "csrf" | "unknown";
export type ReviewResult =
  | { status: "success"; result: z.infer<typeof decisionResult> }
  | { status: "error"; code: ReviewError; uncertain?: boolean };
export function expectedReviewError(error: {
  message: string;
  code?: string;
}): keyof typeof reviewErrors | null {
  for (const [name, code] of Object.entries(reviewErrors))
    if (error.message === name && error.code === code)
      return name as keyof typeof reviewErrors;
  return null;
}
