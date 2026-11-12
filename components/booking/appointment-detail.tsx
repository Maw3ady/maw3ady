import Link from "next/link";
import type {
  Appointment,
  AttemptCursor,
  PendingReceiptRead,
  Restriction,
  AppointmentRevision,
} from "@/lib/booking/policy";
import { displayedAttempts } from "@/lib/booking/deposits";
import {
  appointmentDetailHref,
  type BookingListLocation,
} from "@/lib/booking/query";
import { bookingTime } from "@/lib/booking/calendar";
import { remainingBalance } from "@/lib/booking/money";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { AppointmentActions } from "./appointment-actions";
import { BookingWizard } from "./wizard";
import { ReceiptUpload } from "./receipt-upload";
import { RestrictionForm } from "./restriction-form";
import { AppointmentRevisionView } from "./appointment-revision";
import styles from "./booking.module.css";

export function AppointmentDetail({
  appointment: a,
  csrfToken,
  initialDate,
  restriction,
  pendingReceipt,
  historyCursor = null,
  attemptsCursor = null,
  historicalRevision = null,
  requestedRevision = null,
  revisionRequested = false,
}: {
  appointment: Appointment;
  csrfToken: string;
  initialDate: string;
  restriction?: Restriction | null;
  pendingReceipt?: PendingReceiptRead;
  historyCursor?: number | null;
  attemptsCursor?: AttemptCursor | null;
  historicalRevision?: AppointmentRevision | null;
  requestedRevision?: number | null;
  revisionRequested?: boolean;
}) {
  const owner = a.mode === "owner";
  const current = a.deposit?.current_attempt;
  const credit =
    a.status === "confirmed" && current?.settlement === "held"
      ? current.received_amount_usd
      : null;
  const balance = credit ? remainingBalance(a.total_amount_usd, credit) : null;
  const location: BookingListLocation = owner
    ? { mode: "owner", shopId: a.shop_id }
    : { mode: "customer" };
  return (
    <div className={styles.stack}>
      <Link
        href={
          owner
            ? `/dashboard/appointments?shop=${a.shop_id}`
            : "/account/bookings"
        }
      >
        {copy.back}
      </Link>
      {a.expiry_pending && (
        <p role="status" className={styles.warning}>
          {copy.expiry}
        </p>
      )}
      <div className={styles.grid}>
        <section className={styles.card}>
          <div className={styles.listHeader}>
            <h2>{a.service.name}</h2>
            <span className={styles.badge}>{copy[a.status]}</span>
          </div>
          <p>
            <strong>
              <time dateTime={a.starts_at}>{bookingTime(a.starts_at)}</time>
            </strong>
          </p>
          <p>
            {a.shop.name} · {a.staff.name}
          </p>
          <p className={styles.small}>{copy.timeZone}</p>
          <dl className={styles.facts}>
            <dt>{copy.service}</dt>
            <dd>USD {a.service.price_usd}</dd>
            {a.addons.map((addon) => (
              <div className={styles.factRow} key={addon.addon_id}>
                <dt>{addon.name}</dt>
                <dd>
                  USD {addon.price_usd} · +{addon.duration_minutes}{" "}
                  {copy.minutes}
                </dd>
              </div>
            ))}
            <dt>{copy.treatment}</dt>
            <dd>
              {a.service.duration_minutes +
                a.addons.reduce(
                  (sum, item) => sum + item.duration_minutes,
                  0,
                )}{" "}
              {copy.minutes}
            </dd>
            <dt>{copy.buffer}</dt>
            <dd>
              {a.service.buffer_minutes} {copy.minutes}
            </dd>
            <dt>{copy.until}</dt>
            <dd>{bookingTime(a.occupied_ends_at)}</dd>
            <dt>{copy.total}</dt>
            <dd className={styles.total}>USD {a.total_amount_usd}</dd>
            {balance !== null && (
              <div className={styles.factRow}>
                <dt>{copy.balance}</dt>
                <dd>USD {balance}</dd>
              </div>
            )}
          </dl>
          {a.customer_notes && (
            <p>
              {copy.notes}: {a.customer_notes}
            </p>
          )}
          {a.cancellation_reason && (
            <p>
              {copy.reason}: {a.cancellation_reason}
            </p>
          )}
          <p className={styles.small}>
            {copy.reference}: {a.appointment_id}
          </p>
        </section>
        <div className={styles.stack}>
          {owner && (
            <section className={styles.card}>
              <h2>{copy.customer}</h2>
              <p>{a.customer.name}</p>
              <p>{a.customer.email}</p>
              <p>{a.customer.phone}</p>
              <h3>{copy.resources}</h3>
              {a.resources.length ? (
                <ul>
                  {a.resources.map((resource) => (
                    <li key={resource.resource_id}>
                      {resource.name} · {resource.resource_type}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{copy.noResources}</p>
              )}
            </section>
          )}
          <AppointmentActions appointment={a} csrfToken={csrfToken} />
        </div>
      </div>
      {a.deposit && (
        <section className={styles.stack}>
          <h2>{copy.deposit}</h2>
          <nav className={styles.actions} aria-label={copy.depositPagination}>
            <Link
              href={appointmentDetailHref(
                location,
                a.appointment_id,
                historyCursor,
                null,
                requestedRevision,
              )}
            >
              {copy.latestAttempts}
            </Link>
            {a.deposit.attempts_next_cursor && (
              <Link
                href={appointmentDetailHref(
                  location,
                  a.appointment_id,
                  historyCursor,
                  a.deposit.attempts_next_cursor,
                  requestedRevision,
                )}
              >
                {copy.olderAttempts}
              </Link>
            )}
          </nav>
          <p>
            {copy.depositReference}: {a.deposit.reference}
          </p>
          <p className={styles.muted}>{copy.offline}</p>
          {displayedAttempts(a).map((attempt) => (
            <article className={styles.card} key={attempt.attempt_id}>
              <h3>
                {attempt.attempt_id === a.deposit?.current_attempt_id
                  ? copy.currentAttempt
                  : copy.previousAttempt}
              </h3>
              <p className={styles.small}>{attempt.attempt_id}</p>
              <dl className={styles.facts}>
                <dt>{copy.deposit}</dt>
                <dd>USD {attempt.amount_usd}</dd>
                <dt>{copy.deadline}</dt>
                <dd>
                  <time dateTime={attempt.payment_deadline}>
                    {bookingTime(attempt.payment_deadline)}
                  </time>
                </dd>
                <dt>{copy.received}</dt>
                <dd>USD {attempt.received_amount_usd ?? "0.00"}</dd>
                <dt>{copy.settlement}</dt>
                <dd>{copy.settlements[attempt.settlement]}</dd>
                <dt>{copy.reviewState}</dt>
                <dd>{copy.reviewStates[attempt.review_state]}</dd>
              </dl>
              <p>{attempt.payment_instructions}</p>
              <p>
                {attempt.refundable
                  ? `${copy.refundable} ${copy.refundCutoff}: ${attempt.refund_cutoff_hours} ${copy.hours}.`
                  : copy.nonrefundable}
              </p>
              {attempt.current_receipt_id && (
                <a
                  className={styles.secondary}
                  href={`/api/booking/receipt?asset_id=${attempt.current_receipt_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {copy.download}
                </a>
              )}
            </article>
          ))}
        </section>
      )}
      <ReceiptUpload
        appointment={a}
        csrfToken={csrfToken}
        pendingReceipt={pendingReceipt}
      />
      {a.actions.includes("reschedule") &&
        (a.offering_options.unavailable_reason ? (
          <p role="alert" className={styles.warning}>
            {copy.rescheduleMenuUnavailable}
          </p>
        ) : initialDate ? (
          <BookingWizard
            shop={a.shop}
            services={a.offering_options.services}
            csrfToken={csrfToken}
            authenticated
            customerReady
            initialDate={initialDate}
            appointment={a}
          />
        ) : (
          <p role="alert" className={styles.warning}>
            {copy.errors.timezone_unavailable}
          </p>
        ))}
      {owner && restriction && (
        <RestrictionForm restriction={restriction} csrfToken={csrfToken} />
      )}
      <section className={styles.card}>
        <h2>{copy.history}</h2>
        <nav className={styles.actions} aria-label={copy.historyPagination}>
          <Link
            href={appointmentDetailHref(
              location,
              a.appointment_id,
              null,
              attemptsCursor,
              requestedRevision,
            )}
          >
            {copy.latestHistory}
          </Link>
          {a.history_next_cursor !== null && (
            <Link
              href={appointmentDetailHref(
                location,
                a.appointment_id,
                a.history_next_cursor,
                attemptsCursor,
                requestedRevision,
              )}
            >
              {copy.olderHistory}
            </Link>
          )}
        </nav>
        <ol className={styles.stack}>
          {a.history.map((event, index) => (
            <li key={`${event.version}-${index}`}>
              <strong>
                {copy.historyLabels[
                  event.operation as keyof typeof copy.historyLabels
                ] ?? copy.actionSaved}
              </strong>{" "}
              ·{" "}
              <time dateTime={event.changed_at}>
                {bookingTime(event.changed_at)}
              </time>
              {event.reason && <p>{event.reason}</p>}
              <p>
                <Link
                  href={appointmentDetailHref(
                    location,
                    a.appointment_id,
                    historyCursor,
                    attemptsCursor,
                    event.revision,
                  )}
                  aria-current={
                    requestedRevision === event.revision ? "page" : undefined
                  }
                >
                  {copy.viewSavedTerms} {event.revision}
                </Link>
              </p>
            </li>
          ))}
        </ol>
      </section>
      {revisionRequested && (
        <div className={styles.stack}>
          <Link
            href={appointmentDetailHref(
              location,
              a.appointment_id,
              historyCursor,
              attemptsCursor,
            )}
          >
            {copy.closeSavedTerms}
          </Link>
          {historicalRevision ? (
            <AppointmentRevisionView revision={historicalRevision} />
          ) : (
            <p role="alert" className={styles.warning}>
              {copy.savedTermsUnavailable}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
