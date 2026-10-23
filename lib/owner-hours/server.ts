import "server-only";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { cookies } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { ownerApplicationsSchema } from "@/lib/shops/policy";
import { verifiedHoursReadIdentity } from "./read-identity";
import { z } from "zod";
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

export async function requireHoursIdentity() {
  noStore();
  const identity = await readIdentity();
  if (!identity) redirect("/login?next=%2Fdashboard%2Fhours");
  return identity;
}
export async function loadWeek(shop: unknown) {
  noStore();
  const parsed = uuid.safeParse(shop);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc("owner_shop_hours", {
    shop_id: parsed.data,
  });
  const data = weeklySchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadClosures(input: unknown) {
  noStore();
  const parsed = listInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_shop_closures",
    parsed.data,
  );
  const data = listSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadClosure(shop: unknown, closure: unknown) {
  noStore();
  const parsed = z
    .object({ shop_id: uuid, closure_id: uuid })
    .strict()
    .safeParse({ shop_id: shop, closure_id: closure });
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_shop_closure_detail",
    parsed.data,
  );
  const data = detailSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function hoursShops() {
  const identity = await readIdentity();
  if (!identity) return [];
  const response = await identity.client.rpc("owner_shop_applications");
  const parsed = ownerApplicationsSchema.safeParse(response.data);
  const candidates =
    !response.error && parsed.success
      ? parsed.data.filter((s) => s.status === "active")
      : [];
  const results = await Promise.all(candidates.map((s) => loadWeek(s.shop_id)));
  return results.flatMap((r) =>
    r ? [{ shop_id: r.context.shop_id, name: r.context.shop_name }] : [],
  );
}
