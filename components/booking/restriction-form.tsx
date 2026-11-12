"use client";
import { useState } from "react";
import { customerBlockAction } from "@/lib/booking/actions";
import { blockInput, type Restriction } from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { useBookingMutation } from "./use-mutation";
import styles from "./booking.module.css";

export function RestrictionForm({
  restriction,
  csrfToken,
}: {
  restriction: Restriction;
  csrfToken: string;
}) {
  const [reason, setReason] = useState("");
  const [invalid, setInvalid] = useState(false);
  const mutation = useBookingMutation(csrfToken, customerBlockAction, () =>
    window.location.reload(),
  );
  const platform = restriction.shop_id === null;
  return (
    <section className={styles.card}>
      <h2>{platform ? copy.platformTitle : copy.blockTitle}</h2>
      <p className={restriction.is_blocked ? styles.warning : styles.notice}>
        {restriction.is_blocked ? copy.blocked : copy.unblocked}
      </p>
      <p className={styles.muted}>{copy.blockHelp}</p>
      {restriction.reason && (
        <p>
          {copy.reason}: {restriction.reason}
        </p>
      )}
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = blockInput.safeParse({
            request_id: crypto.randomUUID(),
            user_id: restriction.user_id,
            shop_id: restriction.shop_id,
            expected_version: restriction.version,
            operation: `${platform ? "platform" : "shop"}_${restriction.is_blocked ? "unblock" : "block"}`,
            reason,
          });
          setInvalid(!parsed.success);
          if (parsed.success) void mutation.send(parsed.data);
        }}
      >
        <fieldset
          className={styles.fields}
          disabled={mutation.busy || mutation.frozen !== null}
        >
          <div className={styles.field}>
            <label htmlFor="restriction-reason">{copy.reason}</label>
            <input
              id="restriction-reason"
              type="text"
              required
              minLength={5}
              maxLength={1000}
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setInvalid(false);
                mutation.setDirty(true);
              }}
            />
          </div>
          <button
            className={styles.secondary}
            type="submit"
            disabled={!mutation.ready}
          >
            {mutation.busy
              ? copy.working
              : restriction.is_blocked
                ? copy.unblock
                : copy.block}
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
