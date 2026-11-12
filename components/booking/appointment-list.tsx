import Link from "next/link";
import type { AppointmentList, NotificationCursor } from "@/lib/booking/policy";
import { bookingListHref, type BookingListLocation } from "@/lib/booking/query";
import { bookingTime } from "@/lib/booking/calendar";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";

export function AppointmentListView({
  list,
  notificationCursor = null,
}: {
  list: AppointmentList;
  notificationCursor?: NotificationCursor | null;
}) {
  const base =
    list.mode === "owner" ? "/dashboard/appointments" : "/account/bookings";
  const shop =
    list.mode === "owner" && list.shop_id ? `shop=${list.shop_id}` : "";
  const location: BookingListLocation =
    list.mode === "owner" && list.shop_id
      ? { mode: "owner", shopId: list.shop_id }
      : { mode: "customer" };
  return (
    <section className={styles.stack}>
      <p className={styles.small}>{copy.timeZone}</p>
      {!list.appointments.length && (
        <p className={styles.notice}>{copy.emptyBookings}</p>
      )}
      <div className={styles.list}>
        {list.appointments.map((appointment) => (
          <article className={styles.card} key={appointment.appointment_id}>
            <div className={styles.listHeader}>
              <h2>{appointment.service_name}</h2>
              <span className={styles.badge}>{copy[appointment.status]}</span>
            </div>
            <p>
              {appointment.shop_name} · {appointment.staff_name}
            </p>
            <p>
              <time dateTime={appointment.starts_at}>
                {bookingTime(appointment.starts_at)}
              </time>
            </p>
            <p className={styles.muted}>
              {copy.total}: USD {appointment.total_amount_usd}
            </p>
            <Link
              className={styles.secondary}
              href={`${base}/${appointment.appointment_id}${shop ? `?${shop}` : ""}`}
            >
              {copy.details}
            </Link>
          </article>
        ))}
      </div>
      <nav className={styles.actions} aria-label={copy.pagination}>
        <Link href={bookingListHref(location, null, notificationCursor)}>
          {copy.first}
        </Link>
        {list.next_cursor && (
          <Link
            href={bookingListHref(
              location,
              list.next_cursor,
              notificationCursor,
            )}
          >
            {copy.next}
          </Link>
        )}
      </nav>
    </section>
  );
}
