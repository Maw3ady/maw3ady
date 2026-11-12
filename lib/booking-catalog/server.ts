import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { authConfig } from "@/lib/auth/config";
import { bookingBearer } from "@/lib/booking/identity";
import { bookingDeadline } from "@/lib/booking/deadline";
import { catalogRpc } from "./rpc";
import { ownerApplicationsSchema } from "@/lib/shops/policy";
import {
  catalogInput,
  catalogSchema,
  settingsInput,
  settingsSchema,
  periodInput,
  periodsSchema,
} from "./policy";

export async function catalogIdentity() {
  noStore();
  try {
    const config = authConfig(),
      signal = bookingDeadline(await headers());
    return {
      config,
      signal,
      ...(await bookingBearer(config, (await cookies()).getAll(), signal)),
    };
  } catch {
    return null;
  }
}
export async function requireCatalogIdentity() {
  const identity = await catalogIdentity();
  if (!identity) redirect("/login?next=%2Fdashboard%2Fbooking-settings");
  return identity;
}
export async function loadBookingCatalog(input: unknown) {
  const parsed = catalogInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await catalogIdentity();
  if (!identity) return null;
  try {
    const data = await catalogRpc(
      identity.config,
      identity.token,
      "owner_booking_catalog",
      parsed.data,
      catalogSchema,
      identity.signal,
    );
    return data.context.shop_id === parsed.data.shop_id &&
      data.kind === parsed.data.kind &&
      (!parsed.data.target_id ||
        (data.items.length === 1 &&
          data.items[0].entity_id === parsed.data.target_id))
      ? data
      : null;
  } catch {
    return null;
  }
}
export async function loadBookingSettings(input: unknown) {
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await catalogIdentity();
  if (!identity) return null;
  try {
    const data = await catalogRpc(
      identity.config,
      identity.token,
      "owner_booking_settings",
      parsed.data,
      settingsSchema,
      identity.signal,
    );
    return data.context.shop_id === parsed.data.shop_id &&
      data.section === parsed.data.section &&
      (data.service?.entity_id ?? null) === parsed.data.service_id
      ? data
      : null;
  } catch {
    return null;
  }
}
export async function loadResourcePeriods(input: unknown) {
  const parsed = periodInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await catalogIdentity();
  if (!identity) return null;
  try {
    const data = await catalogRpc(
      identity.config,
      identity.token,
      "owner_resource_unavailability",
      parsed.data,
      periodsSchema,
      identity.signal,
    );
    return data.context.shop_id === parsed.data.shop_id &&
      data.resource.entity_id === parsed.data.resource_id &&
      (!parsed.data.target_id ||
        (data.items.length === 1 &&
          data.items[0].entity_id === parsed.data.target_id))
      ? data
      : null;
  } catch {
    return null;
  }
}
export async function bookingCatalogShops() {
  const identity = await catalogIdentity();
  if (!identity) return [];
  try {
    const data = await catalogRpc(
      identity.config,
      identity.token,
      "owner_shop_applications",
      undefined,
      ownerApplicationsSchema,
      identity.signal,
    );
    return data
      .filter((s) => s.status === "active")
      .map((s) => ({ shop_id: s.shop_id, name: s.name }));
  } catch {
    return [];
  }
}
