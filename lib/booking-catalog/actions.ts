"use server";
import { cookies, headers } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { bookingBearer } from "@/lib/booking/identity";
import { bookingDeadline } from "@/lib/booking/deadline";
import { BookingFailure } from "@/lib/booking/policy";
import { catalogFormFields } from "./form";
import { catalogRpc, CatalogFailure } from "./rpc";
import { mutationInput, receiptSchema, type CatalogResult } from "./policy";
import { loadBookingSettings } from "./server";

async function authorizedPayload(
  form: FormData,
): Promise<
  { payload: unknown } | { error: "csrf" | "invalid_catalog_request" }
> {
  const fields = catalogFormFields(form);
  if (!fields) return { error: "invalid_catalog_request" };
  const config = authConfig();
  if (
    !validCsrf(
      (await headers()).get("origin"),
      config.origin,
      fields.csrfToken,
      (await cookies()).get(cookieName("csrf", config.secure))?.value,
    )
  )
    return { error: "csrf" };
  try {
    return { payload: JSON.parse(fields.payload) as unknown };
  } catch {
    return { error: "invalid_catalog_request" };
  }
}
export async function saveBookingCatalog(
  form: FormData,
): Promise<CatalogResult> {
  let dispatched = false;
  try {
    const signal = bookingDeadline(await headers());
    const input = await authorizedPayload(form);
    if ("error" in input) return { status: "error", code: input.error };
    const parsed = mutationInput.safeParse(input.payload);
    if (!parsed.success)
      return { status: "error", code: "invalid_catalog_request" };
    const config = authConfig(),
      identity = await bookingBearer(
        config,
        (await cookies()).getAll(),
        signal,
      );
    dispatched = true;
    const receipt = await catalogRpc(
      config,
      identity.token,
      "mutate_owner_booking_catalog",
      parsed.data,
      receiptSchema,
      signal,
      true,
    );
    if (
      receipt.shop_id !== parsed.data.shop_id ||
      receipt.operation !== parsed.data.operation ||
      ("target_id" in parsed.data &&
        receipt.entity_id !== parsed.data.target_id)
    )
      throw new CatalogFailure("unknown", true);
    return { status: "success", receipt };
  } catch (error) {
    if (error instanceof CatalogFailure)
      return {
        status: "error",
        code: error.code,
        ...(error.uncertain ? { uncertain: true } : {}),
      };
    if (error instanceof BookingFailure)
      return {
        status: "error",
        code:
          error.code === "not_authorized"
            ? "not_authorized"
            : "temporarily_unavailable",
        ...(dispatched ? { uncertain: true } : {}),
      };
    return {
      status: "error",
      code: "unknown",
      ...(dispatched ? { uncertain: true } : {}),
    };
  }
}
export async function bookingOptionsAction(form: FormData) {
  try {
    const input = await authorizedPayload(form);
    return "error" in input ? null : await loadBookingSettings(input.payload);
  } catch {
    return null;
  }
}
