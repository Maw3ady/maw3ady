"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { verifiedIdentity } from "@/lib/auth/server";
import { applicationSchema, type ShopActionState } from "./policy";

export async function submitShopAction(
  form: FormData,
): Promise<ShopActionState> {
  try {
    const fields = formFields(form, ["csrfToken", "request_id", "application"]);
    if (!fields) return { status: "error", code: "invalid_application" };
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
    const identity = await verifiedIdentity("session", true);
    if (!identity) return { status: "error", code: "not_authorized" };
    const request = z.uuid().safeParse(fields.request_id);
    let raw: unknown;
    try {
      raw = JSON.parse(fields.application);
    } catch {
      return { status: "error", code: "invalid_application" };
    }
    const application = applicationSchema.safeParse(raw);
    if (!request.success || !application.success)
      return { status: "error", code: "invalid_application" };
    const { data, error } = await identity.client.rpc(
      "submit_shop_application",
      { request_id: request.data, application: application.data },
    );
    if (error) {
      const expected = {
        invalid_application: "PT400",
        not_authorized: "PT403",
        shop_url_unavailable: "PT409",
        submission_key_reused: "PT409",
        submission_limit_reached: "PT429",
        temporarily_unavailable: "PT503",
      } as const;
      for (const [code, sqlstate] of Object.entries(expected))
        if (error.message === code && error.code === sqlstate)
          return { status: "error", code: code as keyof typeof expected };
      return { status: "error", code: "unknown", uncertain: true };
    }
    const result = z
      .object({ shop_id: z.uuid(), status: z.literal("pending") })
      .safeParse(data);
    if (!result.success)
      return { status: "error", code: "unknown", uncertain: true };
    revalidatePath("/dashboard");
    return { status: "success", shopId: result.data.shop_id };
  } catch {
    // A transport failure can occur after commit. Keep the original key/payload;
    // never log provider diagnostics or guess that a new submission is safe.
    return { status: "error", code: "unknown", uncertain: true };
  }
}
