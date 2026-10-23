import "server-only";
import { redirect } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { cookies } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { ownerApplicationsSchema } from "@/lib/shops/policy";
import { verifiedHoursReadIdentity } from "@/lib/owner-hours/read-identity";
import {
  catalogInput,
  catalogSchema,
  detailInput,
  detailSchema,
  optionsInput,
  optionsSchema,
} from "./policy";

// Reuse the accepted identical-bearer boundary without modifying hours behavior.
async function readIdentity() {
  noStore();
  const config = authConfig();
  return verifiedHoursReadIdentity(
    config,
    (await cookies()).getAll(),
    cookieName("session", config.secure),
  );
}
export async function requireStaffIdentity() {
  const identity = await readIdentity();
  if (!identity) redirect("/login?next=%2Fdashboard%2Fstaff");
  return identity;
}
export async function loadStaffCatalog(input: unknown) {
  const parsed = catalogInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_staff_catalog",
    parsed.data,
  );
  const data = catalogSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadStaffDetail(input: unknown) {
  const parsed = detailInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc("owner_staff_detail", parsed.data);
  const data = detailSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function loadStaffOptions(input: unknown) {
  const parsed = optionsInput.safeParse(input);
  if (!parsed.success) return null;
  const identity = await readIdentity();
  if (!identity) return null;
  const response = await identity.client.rpc(
    "owner_staff_service_options",
    parsed.data,
  );
  const data = optionsSchema.safeParse(response.data);
  return !response.error && data.success ? data.data : null;
}
export async function staffShops() {
  const identity = await readIdentity();
  if (!identity) return [];
  const response = await identity.client.rpc("owner_shop_applications");
  const parsed = ownerApplicationsSchema.safeParse(response.data);
  const candidates =
    !response.error && parsed.success
      ? parsed.data.filter((s) => s.status === "active")
      : [];
  const results = await Promise.all(
    candidates.map((s) =>
      loadStaffCatalog({ shop_id: s.shop_id, page_size: 1 }),
    ),
  );
  return results.flatMap((r) =>
    r ? [{ shop_id: r.context.shop_id, name: r.context.shop_name }] : [],
  );
}
