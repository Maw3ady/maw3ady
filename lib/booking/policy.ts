import { z } from "zod";
import { validDate } from "@/lib/owner-hours/calendar";
import { price } from "@/lib/services/policy";

export const uuid = z
  .string()
  .uuid()
  .transform((value) => value.toLowerCase());
export const version = z.number().int().min(1).max(2147483647);
export const instant = z
  .string()
  .datetime({ offset: true })
  .refine((value) => value.endsWith("Z"));
export const localDate = z
  .string()
  .refine((value) => validDate(value) && value < "2099-12-31");
export const plainText = (min: number, max: number) =>
  z
    .string()
    .transform((value) => value.replace(/^ +| +$/g, ""))
    .refine(
      (value) =>
        Array.from(value).length >= min &&
        Array.from(value).length <= max &&
        !/[\u0000-\u001f\u007f-\u009f]/u.test(value),
    );
const name = plainText(2, 100);
const description = plainText(0, 1000).nullable();
const amount = z
  .string()
  .regex(/^(0|[1-9][0-9]*)\.[0-9]{2}$/)
  .pipe(price);
export const addonIds = z
  .array(uuid)
  .max(10)
  .refine((ids) => new Set(ids).size === ids.length)
  .transform((ids) => [...ids].sort());
export const fingerprint = z.string().regex(/^[a-f0-9]{64}$/);
export const slug = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const menuInput = z
  .object({ city_slug: slug, shop_slug: slug })
  .strict();
export const serviceCursor = z
  .object({
    display_order: z.number().int().min(0).max(9999),
    service_id: uuid,
  })
  .strict();
export type ServiceCursor = z.infer<typeof serviceCursor>;
export const publicServicesInput = z
  .object({
    shop_id: uuid,
    cursor: serviceCursor.nullable(),
    page_size: z.number().int().min(1).max(50),
  })
  .strict();
export const availabilityInput = z
  .object({
    shop_id: uuid,
    service_id: uuid,
    addon_ids: addonIds,
    staff_id: uuid.nullable(),
    local_date: localDate,
  })
  .strict();
export const rescheduleAvailabilityInput = z
  .object({
    appointment_id: uuid,
    expected_version: version,
    service_id: uuid,
    addon_ids: addonIds,
    staff_id: uuid.nullable(),
    local_date: localDate,
  })
  .strict();
export const listCursor = z
  .object({ starts_at: instant, appointment_id: uuid })
  .strict();
export type AppointmentCursor = z.infer<typeof listCursor>;
export const notificationCursor = z
  .object({
    created_at: instant.refine((value) => /\.\d{6}Z$/.test(value)),
    intent_id: uuid,
  })
  .strict();
export type NotificationCursor = z.infer<typeof notificationCursor>;
export const notificationsInput = z
  .object({
    limit: z.number().int().min(1).max(50),
    cursor: notificationCursor.nullable(),
  })
  .strict();
export const appointmentsInput = z
  .object({
    shop_id: uuid.nullable(),
    cursor: listCursor.nullable(),
    page_size: z.number().int().min(1).max(50),
  })
  .strict();
export const appointmentInput = z
  .object({ appointment_id: uuid, shop_id: uuid.nullable() })
  .strict();
export const appointmentRevisionInput = appointmentInput
  .extend({ revision: version })
  .strict();
export const appointmentServicesInput = appointmentInput
  .extend({
    cursor: serviceCursor.nullable(),
    page_size: z.number().int().min(1).max(50),
  })
  .strict();
export const attemptCursor = z
  .object({ revision: version, attempt_id: uuid })
  .strict();
export type AttemptCursor = z.infer<typeof attemptCursor>;
export const appointmentHistoryInput = appointmentInput
  .extend({
    cursor: version.nullable(),
    page_size: z.number().int().min(1).max(50),
  })
  .strict();
export const depositAttemptsInput = appointmentInput
  .extend({
    cursor: attemptCursor.nullable(),
    page_size: z.number().int().min(1).max(50),
  })
  .strict();
export const profileInput = z
  .object({
    request_id: uuid,
    expected_version: version.nullable(),
    full_name: name,
    phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
  })
  .strict();
export const restrictionInput = z
  .object({ shop_id: uuid.nullable(), user_id: uuid })
  .strict();
export const blockInput = restrictionInput
  .extend({
    request_id: uuid,
    operation: z.enum([
      "shop_block",
      "shop_unblock",
      "platform_block",
      "platform_unblock",
    ]),
    expected_version: version.nullable(),
    reason: plainText(5, 500),
  })
  .strict()
  .refine(
    (value) => value.operation.startsWith("shop_") === (value.shop_id !== null),
  );

const commandHead = {
  request_id: uuid,
  appointment_id: uuid,
  expected_version: version,
};
const selection = {
  service_id: uuid,
  addon_ids: addonIds,
  staff_id: uuid.nullable(),
  starts_at: instant.refine((value) => /:00(?:\.0+)?Z$/.test(value)),
  quote_fingerprint: fingerprint,
};
export const commandInput = z
  .discriminatedUnion("operation", [
    z
      .object({
        operation: z.literal("create"),
        request_id: uuid,
        shop_id: uuid,
        ...selection,
        customer_notes: plainText(1, 1000).nullable(),
      })
      .strict(),
    z
      .object({
        operation: z.literal("reschedule"),
        acting_as: z.enum(["customer", "owner"]),
        ...commandHead,
        ...selection,
        owner_attested: z.boolean(),
      })
      .strict(),
    z
      .object({
        operation: z.literal("cancel"),
        acting_as: z.enum(["customer", "owner"]),
        ...commandHead,
        reason: plainText(5, 500).nullable(),
      })
      .strict(),
    z.object({ operation: z.literal("complete"), ...commandHead }).strict(),
    z.object({ operation: z.literal("no_show"), ...commandHead }).strict(),
    z
      .object({
        operation: z.literal("confirm_deposit"),
        ...commandHead,
        attempt_id: uuid,
        received_attested: z.literal(true),
      })
      .strict(),
    z
      .object({
        operation: z.literal("reject_receipt"),
        ...commandHead,
        attempt_id: uuid,
        reason: plainText(5, 500),
      })
      .strict(),
    z
      .object({
        operation: z.literal("acknowledge_late_funds"),
        ...commandHead,
        attempt_id: uuid,
        reason: plainText(5, 500),
        received_attested: z.literal(true),
      })
      .strict(),
    z
      .object({
        operation: z.literal("record_refund"),
        ...commandHead,
        attempt_id: uuid,
        reason: plainText(5, 500),
        refunded_attested: z.literal(true),
      })
      .strict(),
  ])
  .superRefine((value, ctx) => {
    if (
      (value.operation === "cancel" &&
        value.acting_as === "owner" &&
        value.reason === null) ||
      (value.operation === "reschedule" &&
        value.owner_attested !== (value.acting_as === "owner"))
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Selected actor context requires the corresponding reason or attestation",
      });
    }
  });
export type BookingCommand = z.infer<typeof commandInput>;
export const operations = [
  "create",
  "reschedule",
  "cancel",
  "complete",
  "no_show",
  "confirm_deposit",
  "reject_receipt",
  "acknowledge_late_funds",
  "record_refund",
] as const;
export const statusSchema = z.enum([
  "pending_deposit",
  "confirmed",
  "cancelled",
  "completed",
  "no_show",
]);
export const receiptSchema = z
  .object({
    appointment_id: uuid,
    shop_id: uuid,
    operation: z.enum(operations),
    version,
    status: statusSchema,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
export const profileSchema = z
  .object({
    customer: z
      .object({
        id: uuid,
        full_name: name,
        phone: z.string().regex(/^\+[1-9][0-9]{7,14}$/),
        version,
      })
      .strict()
      .nullable(),
  })
  .strict();
export const profileReceiptSchema = z
  .object({
    customer_id: uuid,
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
export const restrictionSchema = z
  .object({
    user_id: uuid,
    shop_id: uuid.nullable(),
    version: version.nullable(),
    is_blocked: z.boolean(),
    reason: plainText(5, 500).nullable(),
  })
  .strict();
export const blockReceiptSchema = z
  .object({
    user_id: uuid,
    shop_id: uuid.nullable(),
    version,
    is_blocked: z.boolean(),
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();

const serviceShape = {
  service_id: uuid,
  name,
  description,
  category: z.string().min(1).max(100),
  price_usd: amount,
  duration_minutes: z.number().int().min(5).max(720),
  buffer_minutes: z.number().int().min(0).max(60),
};
export const serviceSchema = z.object(serviceShape).strict();
export const addonSchema = z
  .object({
    addon_id: uuid,
    name,
    description,
    price_usd: amount,
    duration_minutes: z.number().int().min(0).max(720),
  })
  .strict();
export const staffSchema = z.object({ staff_id: uuid, name }).strict();
export const depositTermsSchema = z
  .object({
    required: z.boolean(),
    amount_usd: amount.nullable(),
    payment_window_hours: z.number().int().min(12).max(2160),
    instructions: plainText(1, 2000).nullable(),
    applies_to_total: z.literal(true),
    refundable: z.boolean(),
    refund_cutoff_hours: z.number().int().min(0).max(720),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.required
        ? value.amount_usd === null ||
          value.amount_usd === "0.00" ||
          value.instructions === null
        : value.amount_usd !== null || value.instructions !== null
    )
      ctx.addIssue({ code: "custom", message: "Invalid deposit terms" });
  });
export const menuServiceSchema = serviceSchema
  .extend({
    addons: z.array(addonSchema).max(100),
    staff: z.array(staffSchema).max(50),
    deposit: depositTermsSchema,
    cancellation_policy: z.literal("before_start_v1"),
  })
  .strict();
export type MenuService = z.infer<typeof menuServiceSchema>;
export const publicServicesSchema = z
  .object({
    shop_id: uuid,
    services: z.array(menuServiceSchema).max(50),
    next_cursor: serviceCursor.nullable(),
  })
  .strict();
export const appointmentServicesSchema = z
  .object({
    mode: z.enum(["customer", "owner"]),
    appointment_id: uuid,
    services: z.array(menuServiceSchema).max(50),
    next_cursor: serviceCursor.nullable(),
  })
  .strict();
export const menuSchema = z
  .object({
    shop: z
      .object({
        shop_id: uuid,
        name: plainText(1, 200),
        city: z.string().min(1).max(200),
        city_slug: slug,
        slug,
        region: z.string().min(1).max(100),
        neighborhood: z.string().max(200).nullable(),
        timezone: z.literal("Asia/Beirut"),
        categories: z.array(z.string().max(100)),
        public_description: plainText(0, 2000).nullable(),
      })
      .strict(),
    services: z.array(menuServiceSchema).max(25),
    services_next_cursor: serviceCursor.nullable(),
  })
  .strict();
export const quoteSchema = z
  .object({
    fingerprint,
    currency: z.literal("USD"),
    service: serviceSchema,
    addons: z.array(addonSchema).max(10),
    total_amount_usd: amount,
    treatment_duration_minutes: z.number().int().min(5).max(720),
    buffer_minutes: z.number().int().min(0).max(60),
    deposit: depositTermsSchema,
    cancellation_policy: z.literal("before_start_v1"),
  })
  .strict()
  .superRefine((value, ctx) => {
    const cents = (value: string) => BigInt(value.replace(".", ""));
    if (
      new Set(value.addons.map((item) => item.addon_id)).size !==
        value.addons.length ||
      value.treatment_duration_minutes !==
        value.service.duration_minutes +
          value.addons.reduce((sum, item) => sum + item.duration_minutes, 0) ||
      value.buffer_minutes !== value.service.buffer_minutes ||
      cents(value.total_amount_usd) !==
        cents(value.service.price_usd) +
          value.addons.reduce(
            (sum, item) => sum + cents(item.price_usd),
            BigInt(0),
          ) ||
      (value.deposit.required &&
        cents(value.deposit.amount_usd!) > cents(value.service.price_usd))
    )
      ctx.addIssue({ code: "custom", message: "Invalid quote arithmetic" });
  });
export const slotSchema = z
  .object({
    starts_at: instant,
    treatment_ends_at: instant,
    occupied_ends_at: instant,
  })
  .strict();
export const availabilitySchema = z
  .object({
    scope: z.literal("bookable_slots"),
    evaluated_at: instant,
    timezone: z.literal("Asia/Beirut"),
    local_date: localDate,
    quote: quoteSchema,
    slots: z.array(slotSchema).max(100),
    reservation: z.literal(false),
    customer_eligibility: z.enum(["not_evaluated", "evaluated"]),
  })
  .strict()
  .superRefine((value, ctx) => {
    let previous = -Infinity;
    for (const slot of value.slots) {
      const start = Date.parse(slot.starts_at);
      if (
        start <= previous ||
        start < Date.parse(value.evaluated_at) + 3600000 ||
        Date.parse(slot.treatment_ends_at) - start !==
          value.quote.treatment_duration_minutes * 60000 ||
        Date.parse(slot.occupied_ends_at) -
          Date.parse(slot.treatment_ends_at) !==
          value.quote.buffer_minutes * 60000
      )
        ctx.addIssue({ code: "custom", message: "Invalid slot interval" });
      previous = start;
    }
  });
const appointmentItem = z
  .object({
    appointment_id: uuid,
    version,
    status: statusSchema,
    starts_at: instant,
    occupied_ends_at: instant,
    shop_name: z.string(),
    service_name: name,
    staff_name: name,
    total_amount_usd: amount,
  })
  .strict();
export const appointmentsSchema = z
  .object({
    mode: z.enum(["customer", "owner"]),
    shop_id: uuid.nullable(),
    appointments: z.array(appointmentItem).max(50),
    next_cursor: listCursor.nullable(),
  })
  .strict();
export const attemptSchema = z
  .object({
    attempt_id: uuid,
    revision: version,
    version,
    amount_usd: amount,
    payment_deadline: instant,
    review_state: z.enum([
      "pending",
      "awaiting_review",
      "rejected",
      "confirmed",
      "released",
    ]),
    settlement: z.enum([
      "none",
      "held",
      "applied",
      "forfeited",
      "refund_due",
      "refunded",
    ]),
    received_amount_usd: amount.nullable(),
    refundable: z.boolean(),
    refund_cutoff_hours: z.number().int().min(0).max(720),
    payment_instructions: z.string(),
    current_receipt_id: uuid.nullable(),
  })
  .strict();
export const historyEventSchema = z
  .object({
    operation: z.string().min(1).max(100),
    version,
    revision: version,
    changed_at: instant,
    reason: z.string().nullable(),
  })
  .strict();
export const appointmentHistorySchema = z
  .object({
    mode: z.enum(["customer", "owner"]),
    appointment_id: uuid,
    items: z.array(historyEventSchema).max(50),
    next_cursor: version.nullable(),
  })
  .strict();
export const depositAttemptsSchema = z
  .object({
    mode: z.enum(["customer", "owner"]),
    appointment_id: uuid,
    items: z.array(attemptSchema).max(50),
    next_cursor: attemptCursor.nullable(),
  })
  .strict();
const detailShape = {
  appointment_id: uuid,
  shop_id: uuid,
  version,
  status: statusSchema,
  expiry_pending: z.boolean(),
  created_at: instant,
  updated_at: instant,
  shop: z
    .object({
      shop_id: uuid,
      name: z.string(),
      city_slug: slug,
      slug,
      timezone: z.literal("Asia/Beirut"),
    })
    .strict(),
  service: serviceSchema,
  addons: z.array(addonSchema).max(10),
  staff: staffSchema,
  requested_staff_id: uuid.nullable(),
  starts_at: instant,
  treatment_ends_at: instant,
  occupied_ends_at: instant,
  total_amount_usd: amount,
  customer_notes: z.string().nullable(),
  cancellation_reason: z.string().nullable(),
  deposit: z
    .object({
      reference: z.string().min(1).max(100),
      current_attempt_id: uuid.nullable(),
      current_attempt: attemptSchema.nullable(),
      earliest_unpaid_deadline: instant.nullable(),
      attempts: z.array(attemptSchema).max(25),
      attempts_next_cursor: attemptCursor.nullable(),
    })
    .strict()
    .nullable(),
  actions: z.array(z.enum([...operations, "upload_receipt"])),
  offering_options: z
    .object({
      services: z.array(menuServiceSchema).max(0),
      next_cursor: z.null(),
      page_loaded: z.literal(false),
      selected_service: menuServiceSchema.nullable(),
      unavailable_reason: z.literal("calculation_limit_exceeded").nullable(),
    })
    .strict(),
  history: z.array(historyEventSchema).max(25),
  history_next_cursor: version.nullable(),
};
export const appointmentSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("customer"), ...detailShape }).strict(),
  z
    .object({
      mode: z.literal("owner"),
      ...detailShape,
      customer: z
        .object({
          user_id: uuid,
          name,
          phone: z.string(),
          email: z.string().email(),
        })
        .strict(),
      resources: z
        .array(
          z
            .object({
              resource_id: uuid,
              name,
              resource_type: z.enum(["room", "station", "equipment"]),
            })
            .strict(),
        )
        .max(30),
    })
    .strict(),
]);
const revisionShape = {
  appointment_id: uuid,
  shop_id: uuid,
  revision: version,
  created_at: instant,
  shop: detailShape.shop,
  service: serviceSchema,
  addons: z.array(addonSchema).max(10),
  staff: staffSchema,
  requested_staff_id: uuid.nullable(),
  starts_at: instant,
  treatment_ends_at: instant,
  occupied_ends_at: instant,
  total_amount_usd: amount,
  customer_notes: z.string().nullable(),
  deposit_terms: depositTermsSchema,
  cancellation_policy: z.literal("before_start_v1"),
};
export const appointmentRevisionSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("customer"), ...revisionShape }).strict(),
  z
    .object({
      mode: z.literal("owner"),
      ...revisionShape,
      customer: z
        .object({
          user_id: uuid,
          name,
          phone: z.string(),
          email: z.string().email(),
        })
        .strict(),
      resources: z
        .array(
          z
            .object({
              resource_id: uuid,
              name,
              resource_type: z.enum(["room", "station", "equipment"]),
            })
            .strict(),
        )
        .max(30),
    })
    .strict(),
]);
export type BookingMenu = z.infer<typeof menuSchema>;
export type BookingQuote = z.infer<typeof quoteSchema>;
export type BookingAvailability = z.infer<typeof availabilitySchema>;
export type Appointment = z.infer<typeof appointmentSchema>;
export type AppointmentRevision = z.infer<typeof appointmentRevisionSchema>;
export type AppointmentList = z.infer<typeof appointmentsSchema>;
export type CustomerProfile = z.infer<typeof profileSchema>;
export type Restriction = z.infer<typeof restrictionSchema>;
export const pendingReceiptSchema = z
  .object({ asset_id: uuid, expires_at: instant })
  .strict()
  .nullable();
export type PendingReceiptRead =
  | { status: "ready"; reservation: z.infer<typeof pendingReceiptSchema> }
  | { status: "unavailable" };
export const notificationsSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            intent_id: uuid,
            appointment_id: uuid,
            shop_id: uuid,
            recipient_kind: z.enum(["customer", "owner"]),
            operation: z.string().min(1).max(100),
            created_at: instant,
          })
          .strict(),
      )
      .max(50),
    next_cursor: notificationCursor.nullable(),
  })
  .strict();
export type BookingNotifications = z.infer<typeof notificationsSchema>;
export const errorStatus = {
  invalid_receipt: 400,
  upload_in_progress: 409,
  invalid_request: 400,
  request_too_large: 413,
  not_authorized: 401,
  csrf: 403,
  unavailable: 404,
  booking_not_allowed: 403,
  entitlement_unavailable: 403,
  version_conflict: 409,
  quote_changed: 409,
  slot_unavailable: 409,
  appointment_conflict: 409,
  request_key_reused: 409,
  invalid_transition: 409,
  deposit_adjustment_required: 409,
  deadline_window_unavailable: 409,
  selection_limit_exceeded: 422,
  calculation_limit_exceeded: 422,
  rate_limited: 429,
  timezone_unavailable: 503,
  temporarily_unavailable: 503,
} as const;
export type BookingError = keyof typeof errorStatus;
export const errorSchema = z
  .object({
    error: z
      .object({
        code: z.enum(
          Object.keys(errorStatus) as [BookingError, ...BookingError[]],
        ),
        uncertain: z.boolean().optional(),
      })
      .strict(),
  })
  .strict();
export class BookingFailure extends Error {
  constructor(
    public code: BookingError,
    public uncertain = false,
  ) {
    super(code);
  }
}
export type MutationResult<T> =
  | { status: "success"; receipt: T }
  | { status: "error"; code: BookingError; uncertain?: boolean };
