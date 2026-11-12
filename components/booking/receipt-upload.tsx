"use client";
import { useRef, useState } from "react";
import { z } from "zod";
import {
  instant,
  uuid,
  version,
  errorStatus,
  type Appointment,
  type BookingError,
  type MutationResult,
  type PendingReceiptRead,
} from "@/lib/booking/policy";
import { boundedJson } from "@/lib/booking/transport";
import { bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { useBookingMutation } from "./use-mutation";
import styles from "./booking.module.css";

const uploadReceipt = z
  .object({
    asset_id: uuid,
    appointment_id: uuid,
    version,
    changed_at: instant,
    replayed: z.boolean(),
  })
  .strict();
const successSchema = z
  .object({ status: z.literal("success"), receipt: uploadReceipt })
  .strict();
type UploadReceipt = z.infer<typeof uploadReceipt>;
const abandonResult = z
  .object({ asset_id: uuid, abandoned: z.boolean() })
  .strict();
const abandonedSchema = z
  .object({ status: z.literal("success"), result: abandonResult })
  .strict();
function failureResult(
  response: Response,
  raw: unknown,
): { status: "error"; code: BookingError; uncertain?: boolean } {
  const failure = z
    .object({
      status: z.literal("error"),
      code: z.string(),
      uncertain: z.boolean().optional(),
    })
    .strict()
    .safeParse(raw);
  if (
    failure.success &&
    !response.ok &&
    Object.hasOwn(errorStatus, failure.data.code)
  )
    return {
      status: "error",
      code: failure.data.code as BookingError,
      ...(failure.data.uncertain ? { uncertain: true } : {}),
    };
  return { status: "error", code: "temporarily_unavailable", uncertain: true };
}
export function ReceiptUpload({
  appointment,
  csrfToken,
  pendingReceipt = { status: "unavailable" },
}: {
  appointment: Appointment;
  csrfToken: string;
  pendingReceipt?: PendingReceiptRead;
}) {
  const [file, setFile] = useState<File | null>(null),
    [invalid, setInvalid] = useState(false);
  const frozenFile = useRef<File | null>(null);
  const attempt = appointment.deposit?.current_attempt;
  async function upload(
    form: FormData,
  ): Promise<MutationResult<UploadReceipt>> {
    if (!frozenFile.current)
      return { status: "error", code: "invalid_request" };
    form.set("file", frozenFile.current);
    const signal = AbortSignal.timeout(30000);
    try {
      const response = await fetch("/api/booking/receipt", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        body: form,
        signal,
      });
      const raw = await boundedJson(
        response,
        signal,
        65536,
        "temporarily_unavailable",
        "temporarily_unavailable",
      );
      const success = successSchema.safeParse(raw);
      if (
        response.ok &&
        success.success &&
        success.data.receipt.appointment_id === appointment.appointment_id
      )
        return success.data;
      return failureResult(response, raw);
    } catch {
      return {
        status: "error",
        code: "temporarily_unavailable",
        uncertain: true,
      };
    }
  }
  const mutation = useBookingMutation(csrfToken, upload, () =>
    window.location.reload(),
  );
  async function abandonUpload(
    form: FormData,
  ): Promise<MutationResult<z.infer<typeof abandonResult>>> {
    const signal = AbortSignal.timeout(30000);
    try {
      const input = z
        .object({ asset_id: uuid })
        .strict()
        .parse(JSON.parse(String(form.get("payload"))));
      const response = await fetch("/api/booking/receipt/abandon", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...input, csrfToken }),
      });
      const raw = await boundedJson(
        response,
        signal,
        65536,
        "temporarily_unavailable",
        "temporarily_unavailable",
      );
      const parsed = abandonedSchema.safeParse(raw);
      if (
        response.ok &&
        parsed.success &&
        parsed.data.result.asset_id === input.asset_id
      )
        return { status: "success", receipt: parsed.data.result };
      return failureResult(response, raw);
    } catch {
      return {
        status: "error",
        code: "temporarily_unavailable",
        uncertain: true,
      };
    }
  }
  const abandon = useBookingMutation(csrfToken, abandonUpload, () =>
    window.location.reload(),
  );
  if (
    appointment.mode !== "customer" ||
    !attempt ||
    !appointment.actions.includes("upload_receipt")
  )
    return null;
  if (pendingReceipt.status === "unavailable")
    return (
      <section className={styles.card}>
        <h2>{copy.upload}</h2>
        <p className={styles.warning} role="alert">
          {copy.receiptStatusUnavailable}
        </p>
        <button
          type="button"
          className={styles.secondary}
          onClick={() => window.location.reload()}
        >
          {copy.refreshReceipt}
        </button>
      </section>
    );
  const pending = pendingReceipt.reservation;
  if (pending)
    return (
      <section className={styles.card}>
        <h2>{copy.upload}</h2>
        <p className={styles.notice}>
          {copy.pendingReceipt}{" "}
          <time dateTime={pending.expires_at}>
            {bookingTime(pending.expires_at)}
          </time>
          .
        </p>
        <p>{copy.pendingReceiptHelp}</p>
        <button
          type="button"
          className={styles.secondary}
          disabled={
            !abandon.ready ||
            abandon.busy ||
            abandon.frozen !== null ||
            mutation.busy ||
            mutation.frozen !== null
          }
          onClick={() => void abandon.send({ asset_id: pending.asset_id })}
        >
          {abandon.busy ? copy.working : copy.abandonReceipt}
        </button>
        {abandon.feedback}
      </section>
    );
  return (
    <section className={styles.card}>
      <h2>{copy.upload}</h2>
      <p className={styles.muted}>{copy.receiptHelp}</p>
      {attempt.current_receipt_id && <p>{copy.receiptReplaced}</p>}
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          if (
            !file ||
            file.size === 0 ||
            file.size > 5 * 1024 * 1024 ||
            ![
              "image/jpeg",
              "image/png",
              "image/webp",
              "application/pdf",
            ].includes(file.type)
          ) {
            setInvalid(true);
            return;
          }
          frozenFile.current = file;
          void mutation.send({
            request_id: crypto.randomUUID(),
            appointment_id: appointment.appointment_id,
            attempt_id: attempt.attempt_id,
            expected_version: appointment.version,
            expected_attempt_version: attempt.version,
          });
        }}
      >
        <fieldset
          className={styles.fields}
          disabled={mutation.busy || mutation.frozen !== null}
        >
          <div className={styles.field}>
            <label htmlFor="booking-receipt-file">{copy.file}</label>
            <input
              id="booking-receipt-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              required
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setInvalid(false);
                mutation.setDirty(true);
              }}
            />
          </div>
          <button
            type="submit"
            className={styles.button}
            disabled={!mutation.ready || !file}
          >
            {mutation.busy ? copy.working : copy.upload}
          </button>
        </fieldset>
        {invalid && (
          <p role="alert" className={styles.warning}>
            {copy.receiptInvalid}
          </p>
        )}
        {mutation.feedback}
        {mutation.result?.status === "error" &&
          !mutation.result.uncertain &&
          !mutation.frozen && (
            <button
              type="button"
              className={styles.secondary}
              onClick={() => window.location.reload()}
            >
              {copy.refreshReceipt}
            </button>
          )}
      </form>
    </section>
  );
}
