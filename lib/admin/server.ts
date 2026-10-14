import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { verifiedIdentity } from "@/lib/auth/server";
import { accessSchema, type AdminAccess } from "./policy";

// Explicit forward-RPC contract, not a claim of live type generation.
// The guarded admin reconstruction must generate/verify database.types.ts.
type AdminDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & {
      admin_access_state: { Args: Record<PropertyKey, never>; Returns: string };
      admin_landing: {
        Args: Record<PropertyKey, never>;
        Returns: { authorized: boolean };
      };
    };
  };
};
export async function adminIdentity(writable = false) {
  const identity = await verifiedIdentity("session", writable);
  if (!identity) return null;
  // Same request-scoped HttpOnly client, widened only for the new RPC signatures.
  const client = identity.client as SupabaseClient<AdminDatabase>;
  const { data, error } = await client.rpc("admin_access_state");
  const parsed = accessSchema.safeParse(data);
  if (error || !parsed.success || parsed.data === "denied") return null;
  return { ...identity, client, access: parsed.data as AdminAccess };
}
export async function adminLanding() {
  try {
    const identity = await adminIdentity();
    if (!identity || identity.access !== "ready") return false;
    const { data, error } = await identity.client.rpc("admin_landing");
    return !error && data?.authorized === true;
  } catch {
    return false;
  }
}
