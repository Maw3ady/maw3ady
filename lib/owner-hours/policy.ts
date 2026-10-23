import { z } from "zod";
import { calendarDistance, validDate, validWall } from "./calendar";

export const uuid = z
  .string()
  .uuid()
  .transform((v) => v.toLowerCase());
export const editorQuery = z
  .object({ shop: uuid, __hours_document: uuid.optional() })
  .strict();
const version = z.number().int().min(1).max(2147483647);
const weeklyVersion = z.number().int().min(0).max(2147483647);
export const date = z.string().refine(validDate);
const wall = z.string().refine(validWall);
const offset = z
  .string()
  .regex(/^[+-](0\d|1[0-4]):[0-5]\d$/)
  .refine((v) => v.slice(1, 3) !== "14" || v.slice(4) === "00");
const instant = z.string().datetime();
const interval = z
  .object({
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/),
  })
  .strict()
  .refine((v) => v.start < v.end);
const day = z
  .object({
    weekday: z.number().int().min(0).max(6),
    state: z.enum(["unconfigured", "closed", "open"]),
    intervals: z.array(interval).max(3),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.state === "open" ? !v.intervals.length : !!v.intervals.length)
      ctx.addIssue({ code: "custom", message: "Invalid day state" });
    const sorted = [...v.intervals].sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    if (sorted.some((v, i) => i > 0 && sorted[i - 1].end > v.start))
      ctx.addIssue({ code: "custom", message: "Overlapping intervals" });
  })
  .transform((v) => {
    const intervals: { start: string; end: string }[] = [];
    for (const item of [...v.intervals].sort((a, b) =>
      a.start.localeCompare(b.start),
    )) {
      const previous = intervals.at(-1);
      if (previous?.end === item.start) previous.end = item.end;
      else intervals.push({ ...item });
    }
    return { ...v, intervals };
  });
export const daysSchema = z
  .array(day)
  .length(7)
  .refine((v) => v.every((d, i) => d.weekday === i));
export type Days = z.infer<typeof daysSchema>;
export const emptyWeek = (): Days =>
  Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    state: "unconfigured",
    intervals: [],
  }));
const reason = z
  .string()
  .transform((v) => v.replace(/^ +| +$/g, ""))
  .refine(
    (v) => [...v].length <= 200 && !/[\u0000-\u001f\u007f-\u009f]/u.test(v),
  )
  .nullable()
  .transform((v) => v || null);
export const closureFields = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("all_day"),
      start_date: date,
      end_date: date,
      reason,
    })
    .strict()
    .refine(
      (v) =>
        calendarDistance(v.start_date, v.end_date) >= 0 &&
        calendarDistance(v.start_date, v.end_date) <= 30,
    ),
  z
    .object({
      kind: z.literal("timed"),
      start_local: wall,
      end_local: wall,
      start_offset: offset,
      end_offset: offset,
      reason,
    })
    .strict(),
]);
export type ClosureFields = z.infer<typeof closureFields>;
export const mutationInput = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("weekly"),
      request_id: uuid,
      shop_id: uuid,
      expected_version: weeklyVersion,
      days: daysSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("create"),
      request_id: uuid,
      shop_id: uuid,
      fields: closureFields,
    })
    .strict(),
  z
    .object({
      kind: z.literal("change"),
      request_id: uuid,
      shop_id: uuid,
      closure_id: uuid,
      expected_version: version,
      change: z.discriminatedUnion("operation", [
        z
          .object({ operation: z.literal("correct"), fields: closureFields })
          .strict(),
        z.object({ operation: z.literal("cancel") }).strict(),
      ]),
    })
    .strict(),
]);
export const contextSchema = z
  .object({
    shop_id: uuid,
    shop_name: z.string(),
    timezone: z.literal("Asia/Beirut").nullable(),
    timezone_status: z.enum(["supported", "unavailable"]),
    access: z
      .object({
        can_write: z.boolean(),
        reason: z.enum([
          "trial_available",
          "trial_expired",
          "entitlement_unavailable",
          "timezone_unavailable",
        ]),
        trial_started_at: instant.nullable(),
        trial_ends_at: instant.nullable(),
        evaluated_at: instant,
      })
      .strict(),
  })
  .strict();
export const weekSchema = z
  .object({
    version: weeklyVersion,
    days: daysSchema,
    updated_at: instant.nullable(),
  })
  .strict();
export const weeklySchema = z
  .object({ context: contextSchema, weekly_hours: weekSchema })
  .strict();
const period = z.union([
  z.object({ start_date: date, end_date: date }).strict(),
  z
    .object({
      start_local: wall,
      end_local: wall,
      start_offset: offset,
      end_offset: offset,
    })
    .strict(),
]);
export const closureItemSchema = z
  .object({
    closure_id: uuid,
    version,
    kind: z.enum(["all_day", "timed"]),
    period,
    timezone: z.literal("Asia/Beirut"),
    starts_at: instant,
    ends_at: instant,
    status: z.enum(["scheduled", "cancelled"]),
  })
  .strict();
export const closureDetailSchema = closureItemSchema.extend({
  reason,
  created_at: instant,
  updated_at: instant,
  cancelled_at: instant.nullable(),
});
export const detailSchema = z
  .object({ context: contextSchema, closure: closureDetailSchema })
  .strict();
export const cursorSchema = z
  .object({ starts_at: instant, closure_id: uuid })
  .strict();
export const listInput = z
  .object({
    shop_id: uuid,
    from_date: date,
    through_date: date,
    filter: z.enum(["current", "cancelled", "all"]).default("current"),
    cursor: cursorSchema.nullable().default(null),
    page_size: z.number().int().min(1).max(50).default(25),
  })
  .strict()
  .refine(
    (v) =>
      calendarDistance(v.from_date, v.through_date) >= 0 &&
      calendarDistance(v.from_date, v.through_date) <= 365,
  );
export const listSchema = z
  .object({
    context: contextSchema,
    items: z.array(closureItemSchema),
    next_cursor: cursorSchema.nullable(),
  })
  .strict();
export const receiptSchema = z
  .object({
    shop_id: uuid,
    resource_kind: z.enum(["weekly", "closure"]),
    closure_id: uuid.nullable(),
    operation: z.enum([
      "replace_weekly",
      "create_closure",
      "correct_closure",
      "cancel_closure",
    ]),
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
const errors = {
  invalid_hours_request: "PT400",
  invalid_local_time: "PT400",
  not_authorized: "PT403",
  hours_unavailable: "PT404",
  trial_expired: "PT403",
  entitlement_unavailable: "PT503",
  timezone_unavailable: "PT503",
  temporarily_unavailable: "PT503",
  hours_changed: "PT409",
  hours_key_reused: "PT409",
  hours_unchanged: "PT409",
  closure_duplicate: "PT409",
  closure_started: "PT409",
  closure_cancelled: "PT409",
} as const;
export type HoursError = keyof typeof errors;
export function expectedHoursError(error: {
  code?: string;
  message?: string;
}): HoursError | null {
  const key = error.message as HoursError;
  return Object.hasOwn(errors, key) && errors[key] === error.code ? key : null;
}
export type HoursContext = z.infer<typeof contextSchema>;
export type Week = z.infer<typeof weekSchema>;
export type ClosureDetail = z.infer<typeof closureDetailSchema>;
export type HoursMutation = z.infer<typeof mutationInput>;
export type HoursResult =
  | { status: "success"; receipt: z.infer<typeof receiptSchema> }
  | {
      status: "error";
      code: HoursError | "csrf" | "unknown";
      uncertain?: boolean;
    };
