"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { verifiedIdentity } from "@/lib/auth/server";
import {
  expectedHoursError,
  mutationInput,
  receiptSchema,
  type HoursResult,
} from "./policy";

export async function saveHoursAction(form: FormData): Promise<HoursResult> {
  try {
    const fields = formFields(form, ["csrfToken", "payload"]);
    if (!fields) return { status: "error", code: "invalid_hours_request" };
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
      return { status: "error", code: "invalid_hours_request" };
    }
    const parsed = mutationInput.safeParse(raw);
    if (!parsed.success)
      return { status: "error", code: "invalid_hours_request" };
    const identity = await verifiedIdentity("session", true);
    if (!identity) return { status: "error", code: "not_authorized" };
    // Shape normalization only: DB replay MUST precede conversion/entitlement/cutoff.
    const request = parsed.data;
    const { kind, ...args } = request;
    const response =
      kind === "weekly" && "days" in args
        ? await identity.client.rpc("replace_owner_shop_hours", args)
        : kind === "create" && "fields" in args
          ? await identity.client.rpc("create_owner_shop_closure", args)
          : "change" in args
            ? await identity.client.rpc("change_owner_shop_closure", args)
            : null;
    if (!response) return { status: "error", code: "invalid_hours_request" };
    if (response.error) {
      const code = expectedHoursError(response.error);
      return code
        ? { status: "error", code }
        : { status: "error", code: "unknown", uncertain: true };
    }
    const receipt = receiptSchema.safeParse(response.data);
    if (!receipt.success)
      return { status: "error", code: "unknown", uncertain: true };
    revalidatePath("/dashboard/hours", "layout");
    return { status: "success", receipt: receipt.data };
  } catch {
    return { status: "error", code: "unknown", uncertain: true };
  }
}
