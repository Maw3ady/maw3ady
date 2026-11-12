"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { calendarProof, previewToday } from "@/lib/availability/calendar";
import { bookingDeadline } from "./deadline";
import { bookingBearer } from "./identity";
import { bookingRpc, type BookingRpc } from "./rpc";
import {
  BookingFailure,
  commandInput,
  receiptSchema,
  profileInput,
  profileReceiptSchema,
  blockInput,
  blockReceiptSchema,
  type MutationResult,
} from "./policy";

async function mutate<T>(
  form: FormData,
  inputSchema: z.ZodType,
  resultSchema: z.ZodType<T>,
  rpc: BookingRpc,
): Promise<MutationResult<T>> {
  let dispatched = false;
  try {
    const requestHeaders = await headers();
    const signal = bookingDeadline(requestHeaders);
    const fields = formFields(form, ["csrfToken", "payload"]);
    if (
      !fields?.payload ||
      new TextEncoder().encode(fields.payload).byteLength > 8192
    )
      throw new BookingFailure(
        fields?.payload ? "request_too_large" : "invalid_request",
      );
    const config = authConfig(),
      jar = await cookies();
    if (
      !validCsrf(
        requestHeaders.get("origin"),
        config.origin,
        fields.csrfToken,
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      throw new BookingFailure("csrf");
    let raw: unknown;
    try {
      raw = JSON.parse(fields.payload);
    } catch {
      throw new BookingFailure("invalid_request");
    }
    const parsed = inputSchema.safeParse(raw);
    if (!parsed.success) throw new BookingFailure("invalid_request");
    const { token } = await bookingBearer(config, jar.getAll(), signal);
    let proof: string | undefined;
    if (rpc === "booking_command") {
      const command = commandInput.parse(parsed.data);
      if (
        command.operation === "create" ||
        command.operation === "reschedule"
      ) {
        try {
          proof = await calendarProof(
            previewToday(new Date(command.starts_at)),
          );
        } catch {
          throw new BookingFailure("timezone_unavailable");
        }
      }
    }
    dispatched = true;
    const receipt = await bookingRpc(
      config,
      token,
      rpc,
      parsed.data,
      resultSchema,
      signal,
      { mutation: true, calendarProof: proof },
    );
    if (rpc === "booking_command") {
      const command = commandInput.parse(parsed.data),
        result = receiptSchema.parse(receipt);
      if (
        result.operation !== command.operation ||
        (command.operation === "create"
          ? result.shop_id !== command.shop_id
          : result.appointment_id !== command.appointment_id)
      )
        throw new BookingFailure("temporarily_unavailable", true);
    } else if (rpc === "booking_customer_block") {
      const command = blockInput.parse(parsed.data),
        result = blockReceiptSchema.parse(receipt);
      if (
        result.user_id !== command.user_id ||
        result.shop_id !== command.shop_id ||
        result.is_blocked !== command.operation.endsWith("_block")
      )
        throw new BookingFailure("temporarily_unavailable", true);
    }
    revalidatePath("/account/bookings");
    revalidatePath("/dashboard/appointments");
    return { status: "success", receipt };
  } catch (error) {
    const failure =
      error instanceof BookingFailure
        ? error
        : new BookingFailure("temporarily_unavailable", dispatched);
    return {
      status: "error",
      code: failure.code,
      ...(failure.uncertain ||
      (dispatched && failure.code === "temporarily_unavailable")
        ? { uncertain: true }
        : {}),
    };
  }
}
export async function bookingAction(form: FormData) {
  return mutate(form, commandInput, receiptSchema, "booking_command");
}
export async function customerProfileAction(form: FormData) {
  return mutate(
    form,
    profileInput,
    profileReceiptSchema,
    "customer_booking_profile_command",
  );
}
export async function customerBlockAction(form: FormData) {
  return mutate(form, blockInput, blockReceiptSchema, "booking_customer_block");
}
