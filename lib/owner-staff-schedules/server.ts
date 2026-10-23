import "server-only";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig, cookieName } from "@/lib/auth/config";
import { verifiedHoursReadIdentity } from "@/lib/owner-hours/read-identity";
import {
  uuid,
  weeklySchema,
  listInput,
  listSchema,
  detailSchema,
} from "./policy";

async function readIdentity() {
  const config = authConfig();
  return verifiedHoursReadIdentity(
    config,
    (await cookies()).getAll(),
    cookieName("session", config.secure),
  );
}
export async function requireScheduleIdentity() {
  noStore();
  const identity = await readIdentity();
  if (!identity) redirect("/login?next=%2Fdashboard%2Fstaff");
  return identity;
}
export async function loadWeek(shop: unknown, staff: unknown) {
  noStore();
  const parsed = z
    .object({ shop_id: uuid, staff_id: uuid })
    .strict()
    .safeParse({ shop_id: shop, staff_id: staff });
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_staff_weekly_hours",
    parsed.data,
  );
  const data = weeklySchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadTimeOffList(input: unknown) {
  noStore();
  const parsed = listInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_staff_time_off",
    parsed.data,
  );
  const data = listSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadTimeOff(
  shop: unknown,
  staff: unknown,
  item: unknown,
) {
  noStore();
  const parsed = z
    .object({ shop_id: uuid, staff_id: uuid, time_off_id: uuid })
    .strict()
    .safeParse({ shop_id: shop, staff_id: staff, time_off_id: item });
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_staff_time_off_detail",
    parsed.data,
  );
  const data = detailSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
