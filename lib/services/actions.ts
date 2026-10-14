"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { verifiedIdentity } from "@/lib/auth/server";
import {
  expectedServiceError,
  mutationInput,
  receiptSchema,
  type ServiceResult,
} from "./policy";

export async function saveServiceAction(
  form: FormData,
): Promise<ServiceResult> {
  try {
    const fields = formFields(form, ["csrfToken", "payload"]);
    if (!fields) return { status: "error", code: "invalid_service_request" };
    const config = authConfig();
    if (
      !validCsrf(
        (await headers()).get("origin"),
        config.origin,
        fields.csrfToken,
        (await cookies()).get(cookieName("csrf", config.secure))?.value,
      )
    )
      return { status: "error", code: "csrf" };
    let raw: unknown;
    try {
      raw = JSON.parse(fields.payload ?? "");
    } catch {
      return { status: "error", code: "invalid_service_request" };
    }
    const parsed = mutationInput.safeParse(raw);
    if (!parsed.success)
      return { status: "error", code: "invalid_service_request" };
    const identity = await verifiedIdentity("session", true);
    if (!identity) return { status: "error", code: "not_authorized" };
    const { kind, ...args } = parsed.data;
    // Do not precheck entitlement: an authorized exact receipt replay survives expiry.
    const response =
      kind === "create" && "fields" in args
        ? await identity.client.rpc("create_owner_service", args)
        : "change" in args
          ? await identity.client.rpc("change_owner_service", args)
          : null;
    if (!response) return { status: "error", code: "invalid_service_request" };
    if (response.error) {
      const code = expectedServiceError(response.error);
      return code
        ? { status: "error", code }
        : { status: "error", code: "unknown", uncertain: true };
    }
    const result = receiptSchema.safeParse(response.data);
    if (!result.success)
      return { status: "error", code: "unknown", uncertain: true };
    revalidatePath("/dashboard/services");
    revalidatePath(`/dashboard/services/${result.data.service_id}`);
    return { status: "success", receipt: result.data };
  } catch {
    return { status: "error", code: "unknown", uncertain: true };
  }
}
