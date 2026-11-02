import { z } from "zod";
import { validDate } from "@/lib/owner-hours/calendar";

export const uuid = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
export const inputSchema = z
  .object({
    shop_id: uuid,
    service_id: uuid,
    staff_id: uuid.nullable(),
    local_date: z.string().refine((v) => validDate(v) && v < "2099-12-31"),
  })
  .strict();
export type PreviewInput = z.infer<typeof inputSchema>;
const instant = z
  .string()
  .regex(/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
  .refine(
    (v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v,
  );
const gridInstant = instant.refine((v) => v.slice(17) === "00.000Z");
const name = z
  .string()
  .refine((v) => Array.from(v).length >= 2 && Array.from(v).length <= 100);
export const previewSchema = z
  .object({
    kind: z.literal("schedule_fit_preview"),
    evaluated_at: instant,
    timezone: z.literal("Asia/Beirut"),
    shop: z
      .object({ shop_id: uuid, name: z.string().min(1).max(200) })
      .strict(),
    service: z
      .object({
        service_id: uuid,
        name,
        duration_minutes: z.number().int().min(5).max(720),
        buffer_minutes: z.number().int().min(0).max(60),
      })
      .strict(),
    query: z
      .object({
        local_date: inputSchema.shape.local_date,
        staff_id: uuid.nullable(),
      })
      .strict(),
    rules: z
      .object({
        slot_interval_minutes: z.literal(15),
        lead_time_minutes: z.literal(0),
        horizon_days: z.literal(30),
      })
      .strict(),
    coverage: z
      .object({
        appointments: z.literal("not_evaluated"),
        resources: z.literal("not_evaluated"),
        addons: z.literal("not_supported"),
        booking_eligibility: z.literal("not_evaluated"),
      })
      .strict(),
    staff: z.array(z.object({ staff_id: uuid, name }).strict()).max(50),
    candidates: z
      .array(
        z
          .object({
            starts_at: gridInstant,
            service_ends_at: gridInstant,
            required_ends_at: gridInstant,
            qualifying_staff_ids: z.array(uuid).min(1).max(50),
          })
          .strict(),
      )
      .max(100),
    complete: z.literal(true),
  })
  .strict()
  .superRefine((r, ctx) => {
    const ids = r.staff.map((s) => s.staff_id),
      used = new Set<string>();
    let previous = "";
    let bad = new Set(ids).size !== ids.length;
    for (const c of r.candidates) {
      const indexes = c.qualifying_staff_ids.map((id) => ids.indexOf(id));
      bad ||=
        c.starts_at <= previous ||
        Date.parse(c.starts_at) <= Date.parse(r.evaluated_at) ||
        Date.parse(c.service_ends_at) - Date.parse(c.starts_at) !==
          r.service.duration_minutes * 60000 ||
        Date.parse(c.required_ends_at) - Date.parse(c.service_ends_at) !==
          r.service.buffer_minutes * 60000 ||
        indexes.some((v, i) => v < 0 || (i > 0 && v <= indexes[i - 1])) ||
        (r.query.staff_id !== null &&
          c.qualifying_staff_ids.some((id) => id !== r.query.staff_id));
      previous = c.starts_at;
      c.qualifying_staff_ids.forEach((id) => used.add(id));
    }
    bad ||= used.size !== ids.length;
    if (bad)
      ctx.addIssue({ code: "custom", message: "Invalid preview projection" });
  });
export type Preview = z.infer<typeof previewSchema>;
export const errorStatus = {
  invalid_request: 400,
  authentication_required: 401,
  preview_denied: 403,
  selection_unavailable: 404,
  request_too_large: 413,
  preview_limit_exceeded: 422,
  timezone_unavailable: 503,
  preview_unavailable: 503,
} as const;
export type PreviewError = keyof typeof errorStatus;
export const errorSchema = z
  .object({
    error: z
      .object({
        code: z.enum(
          Object.keys(errorStatus) as [PreviewError, ...PreviewError[]],
        ),
      })
      .strict(),
  })
  .strict();
export class PreviewFailure extends Error {
  constructor(public code: PreviewError) {
    super(code);
  }
}
