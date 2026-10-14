import "server-only";
import { redirect } from "next/navigation";
import { verifiedIdentity } from "@/lib/auth/server";
import {
  catalogInput,
  catalogSchema,
  detailInput,
  detailSchema,
} from "./policy";

export async function requireServiceIdentity() {
  const value = await verifiedIdentity();
  if (!value) redirect("/login");
  return value;
}
export async function loadServiceCatalog(raw: unknown) {
  const { client } = await requireServiceIdentity();
  const input = catalogInput.safeParse(raw);
  if (!input.success) return null;
  // Nullable default cursor is omitted rather than overriding generated types.
  const { cursor, ...args } = input.data;
  const { data, error } = await client.rpc("owner_service_catalog", {
    ...args,
    ...(cursor ? { cursor } : {}),
  });
  if (error) return null;
  const result = catalogSchema.safeParse(data);
  return result.success ? result.data : null;
}
export async function loadServiceDetail(raw: unknown) {
  const { client } = await requireServiceIdentity();
  const input = detailInput.safeParse(raw);
  if (!input.success) return null;
  const { data, error } = await client.rpc("owner_service_detail", input.data);
  if (error) return null;
  const result = detailSchema.safeParse(data);
  return result.success ? result.data : null;
}
