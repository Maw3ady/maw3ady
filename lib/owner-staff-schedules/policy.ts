import { z } from "zod";
import {
  closureFields,
  daysSchema as shopDays,
} from "@/lib/owner-hours/policy";
import { calendarDistance, validDate } from "@/lib/owner-hours/calendar";

// Match SQL exactly: canonical lowercase syntax, no cast/coercion/trim.
export const uuid = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
export const editorQuery = z
  .object({ shop: uuid, __hours_document: uuid.optional() })
  .strict();
const version = z.number().int().min(1).max(2147483647);
const weeklyVersion = z.number().int().min(0).max(2147483647);
export const date = z.string().refine(validDate);
const instant = z
  .string()
  .datetime()
  .regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,6})?Z$/);
const staffDay = z
  .object({
    weekday: z.number().int().min(0).max(6),
    state: z.enum(["unconfigured", "non_working", "working"]),
    intervals: z
      .array(z.object({ start: z.string(), end: z.string() }).strict())
      .max(3),
  })
  .strict();
export const daysSchema = z
  .array(staffDay)
  .length(7)
  .transform((days) =>
    days.map((d) => ({
      ...d,
      state:
        d.state === "working"
          ? "open"
          : d.state === "non_working"
            ? "closed"
            : "unconfigured",
    })),
  )
  .pipe(shopDays)
  .transform((days) =>
    days.map((d) => ({
      ...d,
      state:
        d.state === "open"
          ? ("working" as const)
          : d.state === "closed"
            ? ("non_working" as const)
            : ("unconfigured" as const),
    })),
  );
export type Days = z.infer<typeof daysSchema>;
export const emptyWeek = (): Days =>
  Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    state: "unconfigured",
    intervals: [],
  }));
export const timeOffFields = closureFields;
export type TimeOffFields = z.infer<typeof timeOffFields>;
const target = { request_id: uuid, shop_id: uuid, staff_id: uuid };
export const mutationInput = z.discriminatedUnion("operation", [
  z
    .object({
      ...target,
      operation: z.literal("replace_week"),
      expected_version: weeklyVersion,
      days: daysSchema,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("create_time_off"),
      fields: timeOffFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("correct_time_off"),
      time_off_id: uuid,
      expected_version: version,
      fields: timeOffFields,
    })
    .strict(),
  z
    .object({
      ...target,
      operation: z.literal("cancel_time_off"),
      time_off_id: uuid,
      expected_version: version,
    })
    .strict(),
]);
export const contextSchema = z
  .object({
    shop_id: uuid,
    shop_name: z.string(),
    timezone: z.literal("Asia/Beirut").nullable(),
    timezone_status: z.enum(["supported", "unavailable"]),
    staff: z
      .object({
        staff_id: uuid,
        name: z.string(),
        version,
        is_active: z.boolean(),
        archived_at: instant.nullable(),
      })
      .strict(),
    access: z
      .object({
        can_write: z.boolean(),
        reason: z.enum([
          "timezone_unavailable",
          "trial_expired",
          "entitlement_unavailable",
          "staff_archived",
          "trial_available",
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
      start_local: z.string(),
      end_local: z.string(),
      start_offset: z.string(),
      end_offset: z.string(),
    })
    .strict(),
]);
const timeOffShape = {
  time_off_id: uuid,
  version,
  kind: z.enum(["all_day", "timed"]),
  period,
  timezone: z.literal("Asia/Beirut"),
  starts_at: instant,
  ends_at: instant,
  status: z.enum(["scheduled", "cancelled"]),
};
const validPeriod = (v: {
  kind: "all_day" | "timed";
  period: z.infer<typeof period>;
}) =>
  timeOffFields.safeParse({ kind: v.kind, ...v.period, reason: null }).success;
export const timeOffItemSchema = z
  .object(timeOffShape)
  .strict()
  .refine(validPeriod);
export const timeOffDetailSchema = z
  .object({
    ...timeOffShape,
    reason: z.string().nullable(),
    created_at: instant,
    updated_at: instant,
    cancelled_at: instant.nullable(),
  })
  .strict()
  .refine(validPeriod);
export const detailSchema = z
  .object({ context: contextSchema, time_off: timeOffDetailSchema })
  .strict();
export const cursorSchema = z
  .object({ starts_at: instant, time_off_id: uuid })
  .strict();
export const listInput = z
  .object({
    shop_id: uuid,
    staff_id: uuid,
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
    items: z.array(timeOffItemSchema),
    next_cursor: cursorSchema.nullable(),
  })
  .strict();
export const receiptSchema = z
  .object({
    shop_id: uuid,
    staff_id: uuid,
    resource_kind: z.enum(["weekly", "time_off"]),
    time_off_id: uuid.nullable(),
    operation: z.enum([
      "replace_week",
      "create_time_off",
      "correct_time_off",
      "cancel_time_off",
    ]),
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict()
  .refine((v) =>
    v.operation === "replace_week"
      ? v.resource_kind === "weekly" && v.time_off_id === null
      : v.resource_kind === "time_off" && v.time_off_id !== null,
  );
const errors = {
  invalid_staff_schedule_request: "PT400",
  invalid_local_time: "PT400",
  not_authorized: "PT403",
  staff_schedule_unavailable: "PT404",
  trial_expired: "PT403",
  entitlement_unavailable: "PT503",
  timezone_unavailable: "PT503",
  temporarily_unavailable: "PT503",
  staff_archived: "PT409",
  schedule_changed: "PT409",
  schedule_key_reused: "PT409",
  schedule_unchanged: "PT409",
  schedule_version_exhausted: "PT409",
  time_off_duplicate: "PT409",
  time_off_cancelled: "PT409",
  time_off_started: "PT409",
} as const;
export type ScheduleError = keyof typeof errors;
export function expectedScheduleError(error: {
  code?: string;
  message?: string;
}): ScheduleError | null {
  const key = error.message as ScheduleError;
  return Object.hasOwn(errors, key) && errors[key] === error.code ? key : null;
}
export type ScheduleContext = z.infer<typeof contextSchema>;
export type Week = z.infer<typeof weekSchema>;
export type TimeOffDetail = z.infer<typeof timeOffDetailSchema>;
export type ScheduleMutation = z.infer<typeof mutationInput>;
export type ScheduleResult =
  | { status: "success"; receipt: z.infer<typeof receiptSchema> }
  | {
      status: "error";
      code: ScheduleError | "csrf" | "unknown";
      uncertain?: boolean;
    };
