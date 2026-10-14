"use server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { adminIdentity } from "../server";
import {
  decisionInput,
  decisionResult,
  expectedReviewError,
  type ReviewResult,
} from "./policy";

// PostgreSQL generated RPC argument types omit nullable text. Override only this
// documented input; the generated catalog file remains untouched.
type ReviewDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Omit<
      Database["public"]["Functions"],
      "decide_shop_application"
    > & {
      decide_shop_application: {
        Args: import("./policy").DecisionInput;
        Returns: Database["public"]["Functions"]["decide_shop_application"]["Returns"];
      };
    };
  };
};

export async function decideShopAction(form: FormData): Promise<ReviewResult> {
  try {
    const fields = formFields(form, [
      "csrfToken",
      "request_id",
      "shop_id",
      "expected_review_token",
      "decision",
      "rejection_reason",
    ]);
    if (!fields) return { status: "error", code: "invalid_review_request" };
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
    const { csrfToken: _csrf, ...raw } = fields;
    void _csrf;
    const input = decisionInput.safeParse({
      ...raw,
      rejection_reason:
        raw.decision === "approve" && raw.rejection_reason === ""
          ? null
          : raw.rejection_reason,
    });
    if (!input.success)
      return { status: "error", code: "invalid_review_request" };
    const identity = await adminIdentity(true);
    if (identity?.access !== "ready")
      return { status: "error", code: "not_authorized" };
    // Role, conflict and live assurance are independently checked by the RPC.
    const { data, error } = await (
      identity.client as SupabaseClient<ReviewDatabase>
    ).rpc("decide_shop_application", input.data);
    if (error) {
      const code = expectedReviewError(error);
      return code
        ? { status: "error", code }
        : { status: "error", code: "unknown", uncertain: true };
    }
    const result = decisionResult.safeParse(data);
    if (!result.success)
      return { status: "error", code: "unknown", uncertain: true };
    revalidatePath("/dashboard");
    revalidatePath("/admin/shops");
    revalidatePath(`/admin/shops/${input.data.shop_id}`);
    return { status: "success", result: result.data };
  } catch {
    return { status: "error", code: "unknown", uncertain: true };
  }
}
