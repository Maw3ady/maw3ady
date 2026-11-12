import Link from "next/link";
import type {
  AppointmentCursor,
  BookingNotifications,
} from "@/lib/booking/policy";
import { bookingListHref, type BookingListLocation } from "@/lib/booking/query";
import { bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";
export function BookingUpdates({
  notifications,
  location,
  appointmentCursor,
}: {
  notifications: BookingNotifications;
  location: BookingListLocation;
  appointmentCursor: AppointmentCursor | null;
}) {
  return (
    <section className={styles.card}>
      <h2>{copy.updates}</h2>
      {notifications.items.length ? (
        <ul className={styles.stack}>
          {notifications.items.map((event) => (
            <li key={event.intent_id}>
              <Link
                href={
                  event.recipient_kind === "owner"
                    ? `/dashboard/appointments/${event.appointment_id}?shop=${event.shop_id}`
                    : `/account/bookings/${event.appointment_id}`
                }
              >
                {copy.historyLabels[
                  event.operation as keyof typeof copy.historyLabels
                ] ?? copy.actionSaved}
              </Link>
              <p className={styles.small}>
                <time dateTime={event.created_at}>
                  {bookingTime(event.created_at)}
                </time>
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>{copy.noUpdates}</p>
      )}
      <nav className={styles.actions} aria-label={copy.notificationPagination}>
        <Link href={bookingListHref(location, appointmentCursor, null)}>
          {copy.latestUpdates}
        </Link>
        {notifications.next_cursor && (
          <Link
            href={bookingListHref(
              location,
              appointmentCursor,
              notifications.next_cursor,
            )}
          >
            {copy.olderUpdates}
          </Link>
        )}
      </nav>
    </section>
  );
}
