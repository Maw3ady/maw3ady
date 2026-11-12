"use client";
import { useState } from "react";
import { bookingAction } from "@/lib/booking/actions";
import {
  commandInput,
  type Appointment,
  type BookingCommand,
} from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { useBookingMutation } from "./use-mutation";
import styles from "./booking.module.css";
import { displayedAttempts } from "@/lib/booking/deposits";

type Transition = Exclude<BookingCommand["operation"], "create" | "reschedule">;
const labels: Record<Transition, string> = {
  cancel: copy.cancel,
  complete: copy.complete,
  no_show: copy.no_show_action,
  confirm_deposit: copy.confirm_deposit,
  reject_receipt: copy.reject_receipt,
  acknowledge_late_funds: copy.acknowledge_late_funds,
  record_refund: copy.record_refund,
};
export function AppointmentActions({
  appointment,
  csrfToken,
}: {
  appointment: Appointment;
  csrfToken: string;
}) {
  const [operation, setOperation] = useState<Transition | "">(""),
    [attemptId, setAttemptId] = useState(""),
    [reason, setReason] = useState(""),
    [attested, setAttested] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [invalid, setInvalid] = useState(false);
  const mutation = useBookingMutation(csrfToken, bookingAction, () =>
    window.location.reload(),
  );
  const allowed = appointment.actions.filter((action): action is Transition =>
    Object.hasOwn(labels, action),
  );
  const needsAttempt =
    operation === "confirm_deposit" ||
    operation === "reject_receipt" ||
    operation === "acknowledge_late_funds" ||
    operation === "record_refund";
  const needsReason =
    operation === "cancel" ||
    operation === "reject_receipt" ||
    operation === "acknowledge_late_funds" ||
    operation === "record_refund";
  const needsAttestation =
    operation === "confirm_deposit" ||
    operation === "acknowledge_late_funds" ||
    operation === "record_refund";
  const attempts = displayedAttempts(appointment).filter((attempt) =>
    operation === "record_refund"
      ? attempt.settlement === "refund_due"
      : operation === "acknowledge_late_funds"
        ? attempt.review_state === "released" &&
          attempt.received_amount_usd === "0.00" &&
          attempt.settlement === "none"
        : attempt.attempt_id === appointment.deposit?.current_attempt_id,
  );
  async function submit() {
    if (!operation || !confirmed || (needsAttestation && !attested)) return;
    const raw = {
      operation,
      ...(operation === "cancel" ? { acting_as: appointment.mode } : {}),
      request_id: crypto.randomUUID(),
      appointment_id: appointment.appointment_id,
      expected_version: appointment.version,
      ...(needsAttempt ? { attempt_id: attemptId } : {}),
      ...(needsReason ? { reason: reason.trim() || null } : {}),
      ...(operation === "confirm_deposit" ||
      operation === "acknowledge_late_funds"
        ? { received_attested: attested }
        : {}),
      ...(operation === "record_refund" ? { refunded_attested: attested } : {}),
    };
    const parsed = commandInput.safeParse(raw);
    setInvalid(!parsed.success);
    if (parsed.success) await mutation.send(parsed.data);
  }
  if (!allowed.length) return null;
  return (
    <section className={styles.card}>
      <h2>{copy.manage}</h2>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset
          className={styles.fields}
          disabled={mutation.busy || mutation.frozen !== null}
        >
          <div className={styles.field}>
            <label htmlFor="appointment-action">{copy.action}</label>
            <select
              id="appointment-action"
              required
              value={operation}
              onChange={(event) => {
                setOperation(event.target.value as Transition | "");
                setAttemptId("");
                setReason("");
                setAttested(false);
                setConfirmed(false);
                setInvalid(false);
                mutation.setDirty(true);
              }}
            >
              <option value="">{copy.chooseAction}</option>
              {allowed.map((action) => (
                <option key={action} value={action}>
                  {labels[action]}
                </option>
              ))}
            </select>
          </div>
          {operation === "acknowledge_late_funds" && (
            <p className={styles.warning}>{copy.lateFunds}</p>
          )}
          {needsAttempt && (
            <div className={styles.field}>
              <p className={styles.small}>{copy.attemptsOnPage}</p>
              <label htmlFor="deposit-attempt">{copy.attempt}</label>
              <select
                id="deposit-attempt"
                required
                value={attemptId}
                onChange={(event) => {
                  setAttemptId(event.target.value);
                  setAttested(false);
                  setConfirmed(false);
                }}
              >
                <option value="">{copy.chooseAttempt}</option>
                {attempts.map((attempt) => (
                  <option key={attempt.attempt_id} value={attempt.attempt_id}>
                    {attempt.attempt_id} · USD{" "}
                    {operation === "record_refund"
                      ? attempt.received_amount_usd
                      : attempt.amount_usd}
                  </option>
                ))}
              </select>
            </div>
          )}
          {needsReason && (
            <div className={styles.field}>
              <label htmlFor="appointment-reason">
                {copy.appointmentReason}
                {operation === "cancel" && appointment.mode === "customer"
                  ? ` (${copy.optional})`
                  : ""}
              </label>
              <input
                id="appointment-reason"
                type="text"
                required={
                  operation !== "cancel" || appointment.mode === "owner"
                }
                minLength={5}
                maxLength={1000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          )}
          {needsAttestation && (
            <label className={styles.check}>
              <input
                type="checkbox"
                required
                checked={attested}
                onChange={(event) => setAttested(event.target.checked)}
              />
              <span>
                {operation === "record_refund"
                  ? copy.refundedAttested
                  : copy.receivedAttested}
              </span>
            </label>
          )}
          {operation && (
            <label className={styles.check}>
              <input
                type="checkbox"
                required
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
              />
              <span>
                {labels[operation]}: {copy.actionConfirm}
              </span>
            </label>
          )}
          <button
            className={styles.button}
            type="submit"
            disabled={
              !mutation.ready ||
              !operation ||
              !confirmed ||
              (needsAttempt && !attemptId) ||
              (needsAttestation && !attested)
            }
          >
            {mutation.busy ? copy.working : copy.actionConfirm}
          </button>
        </fieldset>
        {invalid && (
          <p role="alert" className={styles.warning}>
            {copy.errors.invalid_request}
          </p>
        )}
        {mutation.feedback}
      </form>
    </section>
  );
}
