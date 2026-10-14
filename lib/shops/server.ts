import "server-only";
import { redirect } from "next/navigation";
import { verifiedIdentity } from "@/lib/auth/server";
import {
  catalogSchema,
  pendingSchema,
  ownerApplicationsSchema,
} from "./policy";

export async function requireShopIdentity() {
  const identity = await verifiedIdentity();
  if (!identity) redirect("/login");
  return identity;
}
export async function loadOnboardingCatalog() {
  const { client } = await requireShopIdentity();
  const { data, error } = await client.rpc("onboarding_catalog");
  if (error) return null;
  const parsed = catalogSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
export async function loadPendingApplications() {
  const { client } = await requireShopIdentity();
  const { data, error } = await client.rpc("pending_shop_applications");
  if (error) return null;
  const parsed = pendingSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export async function loadOwnerApplications() {
  const { client } = await requireShopIdentity();
  const { data, error } = await client.rpc("owner_shop_applications");
  if (error) return null;
  const parsed = ownerApplicationsSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
