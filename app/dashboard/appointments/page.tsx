import { BookingShell } from "@/components/booking/shell";
import { AppointmentListView } from "@/components/booking/appointment-list";
import { BookingUpdates } from "@/components/booking/notifications";
import { loadOwnerAppointmentsPage } from "@/lib/booking/page-server";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function OwnerAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const {
    shops,
    shop,
    valid,
    unavailable,
    list,
    notifications,
    appointmentCursor,
    notificationCursor,
  } = await loadOwnerAppointmentsPage(await searchParams);
  return (
    <BookingShell owner title={copy.appointments}>
      <div className={styles.stack}>
        {notifications && shop && (
          <BookingUpdates
            notifications={{
              ...notifications,
              items: notifications.items.filter(
                (event) =>
                  event.recipient_kind === "owner" && event.shop_id === shop,
              ),
            }}
            location={{ mode: "owner", shopId: shop }}
            appointmentCursor={appointmentCursor}
          />
        )}
        <form className={styles.card} method="get">
          <div className={styles.field}>
            <label htmlFor="appointment-shop">{copy.shop}</label>
            <select
              id="appointment-shop"
              name="shop"
              defaultValue={shop ?? ""}
              required
            >
              <option value="">{copy.selectShop}</option>
              {shops.map((item) => (
                <option key={item.shop_id} value={item.shop_id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <button className={styles.secondary} type="submit">
            {copy.selectShop}
          </button>
        </form>
        {list ? (
          <AppointmentListView
            list={list}
            notificationCursor={notificationCursor}
          />
        ) : shop || !valid || unavailable ? (
          <p role="alert" className={styles.warning}>
            {valid ? copy.privateUnavailable : copy.errors.invalid_request}
          </p>
        ) : (
          <p className={styles.notice}>{copy.selectShop}</p>
        )}
      </div>
    </BookingShell>
  );
}
