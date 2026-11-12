import { BookingShell } from "@/components/booking/shell";
import { AppointmentListView } from "@/components/booking/appointment-list";
import { CustomerProfileForm } from "@/components/booking/profile-form";
import { BookingUpdates } from "@/components/booking/notifications";
import { getFormContext } from "@/lib/auth/server";
import {
  loadAppointments,
  loadCustomerProfile,
  requireBookingContext,
  loadBookingNotifications,
} from "@/lib/booking/server";
import { listCursor, notificationCursor } from "@/lib/booking/policy";
import { bookingCursor, bookingQuery } from "@/lib/booking/query";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function CustomerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireBookingContext();
  const query = bookingQuery(await searchParams),
    appointmentsPage = bookingCursor(query.cursor, listCursor),
    notificationsPage = bookingCursor(
      query.notificationCursor,
      notificationCursor,
    ),
    valid =
      !Object.keys(query).some(
        (key) => key !== "cursor" && key !== "notificationCursor",
      ) &&
      appointmentsPage.valid &&
      notificationsPage.valid;
  const profile = await loadCustomerProfile(),
    list = valid
      ? await loadAppointments({
          shop_id: null,
          cursor: appointmentsPage.cursor,
          page_size: 20,
        })
      : null;
  const { csrfToken } = await getFormContext();
  const notifications = valid
    ? await loadBookingNotifications({
        limit: 25,
        cursor: notificationsPage.cursor,
      })
    : null;
  return (
    <BookingShell title={copy.bookings}>
      <div className={styles.stack}>
        {notifications && (
          <BookingUpdates
            notifications={{
              ...notifications,
              items: notifications.items.filter(
                (event) => event.recipient_kind === "customer",
              ),
            }}
            location={{ mode: "customer" }}
            appointmentCursor={appointmentsPage.cursor}
          />
        )}
        {profile && (
          <CustomerProfileForm profile={profile} csrfToken={csrfToken} />
        )}{" "}
        {list ? (
          <AppointmentListView
            list={list}
            notificationCursor={notificationsPage.cursor}
          />
        ) : (
          <p role="alert" className={styles.warning}>
            {valid ? copy.privateUnavailable : copy.errors.invalid_request}
          </p>
        )}
      </div>
    </BookingShell>
  );
}
