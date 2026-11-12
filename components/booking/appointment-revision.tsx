import type { AppointmentRevision } from "@/lib/booking/policy";
import { bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";

/** An immutable record only. All management controls use the current appointment. */
export function AppointmentRevisionView({
  revision: r,
}: {
  revision: AppointmentRevision;
}) {
  const terms = r.deposit_terms;
  return (
    <section className={styles.card} aria-labelledby="saved-appointment-terms">
      <h3 id="saved-appointment-terms">
        {copy.savedTerms} {r.revision}
      </h3>
      <p className={styles.notice}>{copy.savedTermsHelp}</p>
      <p className={styles.small}>
        {copy.savedAt}:{" "}
        <time dateTime={r.created_at}>{bookingTime(r.created_at)}</time>
      </p>
      <p>
        <strong>{r.shop.name}</strong> · {r.staff.name}
      </p>
      <p>
        <time dateTime={r.starts_at}>{bookingTime(r.starts_at)}</time>
      </p>
      <p className={styles.small}>{copy.timeZone}</p>
      <dl className={styles.facts}>
        <dt>{r.service.name}</dt>
        <dd>USD {r.service.price_usd}</dd>
        {r.addons.map((addon) => (
          <div className={styles.factRow} key={addon.addon_id}>
            <dt>{addon.name}</dt>
            <dd>
              USD {addon.price_usd} · +{addon.duration_minutes} {copy.minutes}
            </dd>
          </div>
        ))}
        <dt>{copy.treatment}</dt>
        <dd>
          {r.service.duration_minutes +
            r.addons.reduce(
              (sum, addon) => sum + addon.duration_minutes,
              0,
            )}{" "}
          {copy.minutes}
        </dd>
        <dt>{copy.treatmentUntil}</dt>
        <dd>{bookingTime(r.treatment_ends_at)}</dd>
        <dt>{copy.buffer}</dt>
        <dd>
          {r.service.buffer_minutes} {copy.minutes}
        </dd>
        <dt>{copy.until}</dt>
        <dd>{bookingTime(r.occupied_ends_at)}</dd>
        <dt>{copy.total}</dt>
        <dd className={styles.total}>USD {r.total_amount_usd}</dd>
        <dt>{copy.staff}</dt>
        <dd>{r.requested_staff_id === null ? copy.anyStaff : r.staff.name}</dd>
      </dl>
      {r.customer_notes && (
        <p>
          {copy.notes}: {r.customer_notes}
        </p>
      )}
      <h4>{copy.savedDepositTerms}</h4>
      {terms.required ? (
        <>
          <p>
            {copy.deposit}: USD {terms.amount_usd}
          </p>
          <p>{terms.instructions}</p>
          <p>
            {copy.paymentWindow}: {terms.payment_window_hours} {copy.hours}
          </p>
          <p>{terms.refundable ? copy.refundable : copy.nonrefundable}</p>
          {terms.refundable && (
            <p>
              {copy.refundCutoff}: {terms.refund_cutoff_hours} {copy.hours}
            </p>
          )}
        </>
      ) : (
        <p>{copy.noSavedDeposit}</p>
      )}
      <p>{copy.cancellation}</p>
      {r.mode === "owner" && (
        <>
          <h4>{copy.savedContact}</h4>
          <p>
            {r.customer.name} · {r.customer.email} · {r.customer.phone}
          </p>
          <h4>{copy.savedResources}</h4>
          {r.resources.length ? (
            <ul>
              {r.resources.map((resource) => (
                <li key={resource.resource_id}>
                  {resource.name} · {resource.resource_type}
                </li>
              ))}
            </ul>
          ) : (
            <p>{copy.noResources}</p>
          )}
        </>
      )}
    </section>
  );
}
