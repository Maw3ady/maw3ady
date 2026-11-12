import type { Appointment, BookingQuote } from "@/lib/booking/policy";
import { remainingBalance } from "@/lib/booking/money";
import { bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";
export function DepositTerms({ terms }: { terms: BookingQuote["deposit"] }) {
  return terms.required ? (
    <div className={styles.notice}>
      <h3>
        {copy.deposit}: USD {terms.amount_usd}
      </h3>
      <p>{copy.offline}</p>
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
      <p>{copy.paymentRequired}</p>
    </div>
  ) : (
    <p className={styles.notice}>{copy.noDeposit}</p>
  );
}
export function QuoteSummary({
  quote,
  appointment,
}: {
  quote: BookingQuote;
  appointment?: Appointment;
}) {
  const current = appointment?.deposit?.current_attempt;
  const credit =
    current?.settlement === "held" &&
    current.received_amount_usd !== null &&
    current.received_amount_usd !== "0.00"
      ? current
      : null;
  const unpaid = appointment?.deposit?.earliest_unpaid_deadline;
  const balance = credit?.received_amount_usd
    ? remainingBalance(quote.total_amount_usd, credit.received_amount_usd)
    : null;
  return (
    <div className={styles.stack}>
      <h2>{copy.review}</h2>
      <div>
        <strong>{quote.service.name}</strong>
        <span> · USD {quote.service.price_usd}</span>
        {quote.addons.map((addon) => (
          <p key={addon.addon_id}>
            {addon.name} · USD {addon.price_usd}
          </p>
        ))}
      </div>
      <dl className={styles.facts}>
        <dt>{copy.treatment}</dt>
        <dd>
          {quote.treatment_duration_minutes} {copy.minutes}
        </dd>
        <dt>{copy.buffer}</dt>
        <dd>
          {quote.buffer_minutes} {copy.minutes}
        </dd>
        <dt>{copy.total}</dt>
        <dd className={styles.total}>USD {quote.total_amount_usd}</dd>
      </dl>
      {credit ? (
        <section className={styles.notice}>
          <h3>
            {copy.retainedCredit}: USD {credit.received_amount_usd}
          </h3>
          <p>{copy.retainedCreditHelp}</p>
          {balance !== null && (
            <p>
              {copy.balance}: USD {balance}
            </p>
          )}
          <p>{copy.originalRefundTerms}</p>
          <p>{credit.refundable ? copy.refundable : copy.nonrefundable}</p>
          {credit.refundable && (
            <p>
              {copy.refundCutoff}: {credit.refund_cutoff_hours} {copy.hours}
            </p>
          )}
        </section>
      ) : (
        <>
          <DepositTerms terms={quote.deposit} />
          {unpaid && quote.deposit.required && (
            <p className={styles.warning}>
              {copy.retainedDeadline}{" "}
              <time dateTime={unpaid}>{bookingTime(unpaid)}</time>.{" "}
              {copy.retainedDeadlineHelp}
            </p>
          )}
        </>
      )}
      <p className={styles.muted}>{copy.cancellation}</p>
    </div>
  );
}
