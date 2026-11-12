"use client";
import { useState } from "react";
import { customerProfileAction } from "@/lib/booking/actions";
import { profileInput, type CustomerProfile } from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { useBookingMutation } from "./use-mutation";
import styles from "./booking.module.css";

export function CustomerProfileForm({
  profile,
  csrfToken,
}: {
  profile: CustomerProfile;
  csrfToken: string;
}) {
  const [fullName, setName] = useState(profile.customer?.full_name ?? ""),
    [phone, setPhone] = useState(profile.customer?.phone ?? ""),
    [invalid, setInvalid] = useState(false);
  const mutation = useBookingMutation(csrfToken, customerProfileAction, () =>
    window.location.reload(),
  );
  return (
    <section className={styles.card}>
      <h2>{copy.profileTitle}</h2>
      <p className={styles.muted}>{copy.profileIntro}</p>
      <form
        className={styles.stack}
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = profileInput.safeParse({
            request_id: crypto.randomUUID(),
            expected_version: profile.customer?.version ?? null,
            full_name: fullName,
            phone,
          });
          setInvalid(!parsed.success);
          if (parsed.success) void mutation.send(parsed.data);
        }}
      >
        <fieldset
          disabled={mutation.busy || mutation.frozen !== null}
          className={styles.fields}
        >
          <div className={styles.field}>
            <label htmlFor="booking-contact-name">{copy.fullName}</label>
            <input
              id="booking-contact-name"
              autoComplete="name"
              required
              value={fullName}
              maxLength={200}
              onChange={(event) => {
                setName(event.target.value);
                mutation.setDirty(true);
              }}
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="booking-contact-phone">{copy.phone}</label>
            <input
              id="booking-contact-phone"
              autoComplete="tel"
              type="tel"
              required
              value={phone}
              maxLength={16}
              aria-describedby="booking-phone-help"
              onChange={(event) => {
                setPhone(event.target.value);
                mutation.setDirty(true);
              }}
            />
            <p id="booking-phone-help" className={styles.muted}>
              {copy.phoneHelp}
            </p>
          </div>
          <button
            className={styles.button}
            disabled={!mutation.ready}
            type="submit"
          >
            {mutation.busy ? copy.working : copy.saveProfile}
          </button>
        </fieldset>
        {invalid && (
          <p role="alert" className={styles.warning}>
            {copy.errors.invalid_request}
          </p>
        )}
        {mutation.feedback}
        <p className={styles.small}>{copy.draft}</p>
      </form>
    </section>
  );
}
