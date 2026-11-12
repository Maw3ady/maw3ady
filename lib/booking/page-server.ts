import "server-only";
import { z } from "zod";
import { accessSchema } from "@/lib/admin/policy";
import { ownerApplicationsSchema } from "@/lib/shops/policy";
import { bookingContext, requireBookingContext } from "./server";
import { bookingRpc } from "./rpc";
import {
  appointmentsSchema,
  listCursor,
  notificationCursor,
  notificationsSchema,
  restrictionSchema,
  uuid,
} from "./policy";
import { bookingCursor, bookingQuery } from "./query";

type PageQuery = Record<string, string | string[] | undefined>;
const landingSchema = z.strictObject({ authorized: z.literal(true) });
const shopsSchema = ownerApplicationsSchema.transform((items) =>
  items
    .filter((shop) => shop.status === "active")
    .map((shop) => ({ shop_id: shop.shop_id.toLowerCase(), name: shop.name })),
);

/** A page verifies its provider identity once; every subsequent read shares that bearer and deadline. */
export async function loadPlatformBlocksPage(raw: PageQuery) {
  const query = bookingQuery(raw),
    parsed = uuid.safeParse(query.user),
    valid = !Object.keys(query).some((key) => key !== "user") && parsed.success;
  const unavailable = {
    query,
    mfaRequired: false,
    allowed: false,
    restriction: null,
  };
  try {
    const c = await bookingContext();
    const access = await bookingRpc(
      c.config,
      c.token,
      "admin_access_state",
      undefined,
      accessSchema,
      c.signal,
    );
    if (access === "setup" || access === "challenge")
      return { ...unavailable, mfaRequired: true };
    if (access !== "ready") return unavailable;
    await bookingRpc(
      c.config,
      c.token,
      "admin_landing",
      undefined,
      landingSchema,
      c.signal,
    );
    let restriction: z.infer<typeof restrictionSchema> | null = null;
    if (valid) {
      try {
        const result = await bookingRpc(
          c.config,
          c.token,
          "booking_customer_restriction",
          { shop_id: null, user_id: parsed.data },
          restrictionSchema,
          c.signal,
        );
        if (result.user_id === parsed.data && result.shop_id === null)
          restriction = result;
      } catch {
        // A current owner-role administrator is still required by this RPC.
        // Other ready admin roles get no restriction data or private reason.
      }
    }
    return { ...unavailable, allowed: true, restriction };
  } catch {
    return unavailable;
  }
}

export async function loadOwnerAppointmentsPage(raw: PageQuery) {
  const c = await requireBookingContext(),
    query = bookingQuery(raw),
    appointmentsPage = bookingCursor(query.cursor, listCursor),
    notificationsPage = bookingCursor(
      query.notificationCursor,
      notificationCursor,
    );
  let valid =
    !Object.keys(query).some(
      (key) =>
        key !== "shop" && key !== "cursor" && key !== "notificationCursor",
    ) &&
    appointmentsPage.valid &&
    notificationsPage.valid;
  let shops: z.infer<typeof shopsSchema> = [];
  let unavailable = false;
  try {
    // This existing projection's RLS requires active, accepted owner membership.
    // Trial expiry does not remove a shop or prevent retained appointment reads.
    shops = await bookingRpc(
      c.config,
      c.token,
      "owner_shop_applications",
      undefined,
      shopsSchema,
      c.signal,
    );
  } catch {
    unavailable = true;
  }
  const shop =
    typeof query.shop === "string" && uuid.safeParse(query.shop).success
      ? query.shop.toLowerCase()
      : query.shop === undefined && shops.length === 1
        ? shops[0].shop_id
        : null;
  if (query.shop !== undefined && !shop) valid = false;
  const [list, notifications] = await Promise.all([
    valid && !unavailable && shop && shops.some((item) => item.shop_id === shop)
      ? bookingRpc(
          c.config,
          c.token,
          "booking_appointments",
          { shop_id: shop, cursor: appointmentsPage.cursor, page_size: 20 },
          appointmentsSchema,
          c.signal,
        )
          .then((result) =>
            result.shop_id === shop && result.mode === "owner" ? result : null,
          )
          .catch(() => null)
      : null,
    valid && !unavailable
      ? bookingRpc(
          c.config,
          c.token,
          "customer_booking_notifications",
          { limit: 25, cursor: notificationsPage.cursor },
          notificationsSchema,
          c.signal,
        ).catch(() => null)
      : null,
  ]);
  return {
    shops,
    shop,
    valid,
    unavailable,
    list,
    notifications,
    appointmentCursor: appointmentsPage.cursor,
    notificationCursor: notificationsPage.cursor,
  };
}
