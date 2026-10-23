"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { verifiedIdentity } from "@/lib/auth/server";
import {
  expectedScheduleError,
  mutationInput,
  receiptSchema,
  type ScheduleResult,
} from "./policy";

export async function saveScheduleAction(
  form: FormData,
): Promise<ScheduleResult> {
  try {
    const fields = formFields(form, ["csrfToken", "payload"]);
    if (!fields)
      return { status: "error", code: "invalid_staff_schedule_request" };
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
      return { status: "error", code: "invalid_staff_schedule_request" };
    }
    const parsed = mutationInput.safeParse(raw);
    if (!parsed.success)
      return { status: "error", code: "invalid_staff_schedule_request" };
    const identity = await verifiedIdentity("session", true);
    if (!identity) return { status: "error", code: "not_authorized" };
    // Pure normalization only. No time conversion or new-write check before replay.
    const response = await identity.client.rpc("mutate_owner_staff_schedule", {
      input: parsed.data,
    });
    if (response.error) {
      const code = expectedScheduleError(response.error);
      return code
        ? { status: "error", code }
        : { status: "error", code: "unknown", uncertain: true };
    }
    const receipt = receiptSchema.safeParse(response.data);
    if (!receipt.success)
      return { status: "error", code: "unknown", uncertain: true };
    revalidatePath(`/dashboard/staff/${parsed.data.staff_id}`, "layout");
    return { status: "success", receipt: receipt.data };
  } catch {
    return { status: "error", code: "unknown", uncertain: true };
  }
}
