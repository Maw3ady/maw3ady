import { BookingShell } from "@/components/booking/shell";
import { AppointmentDetail } from "@/components/booking/appointment-detail";
import { getFormContext } from "@/lib/auth/server";
import {
  loadAppointment,
  loadAppointmentRevision,
  loadRestriction,
  requireBookingContext,
} from "@/lib/booking/server";
import { previewToday } from "@/lib/availability/calendar";
import { bookingCursor, bookingQuery } from "@/lib/booking/query";
import { attemptCursor, version } from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function OwnerAppointmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireBookingContext();
  const { id } = await params,
    query = bookingQuery(await searchParams),
    historyPage = bookingCursor(query.historyCursor, version),
    attemptsPage = bookingCursor(query.attemptsCursor, attemptCursor),
    revisionPage = bookingCursor(query.revision, version);
  const appointment =
    Object.keys(query).some(
      (key) =>
        key !== "shop" &&
        key !== "historyCursor" &&
        key !== "attemptsCursor" &&
        key !== "revision",
    ) ||
    !historyPage.valid ||
    !attemptsPage.valid ||
    typeof query.shop !== "string"
      ? null
      : await loadAppointment(
          { appointment_id: id, shop_id: query.shop },
          {
            historyCursor: historyPage.cursor,
            attemptsCursor: attemptsPage.cursor,
          },
        );
  const restriction =
    appointment?.mode === "owner"
      ? await loadRestriction({
          shop_id: appointment.shop_id,
          user_id: appointment.customer.user_id,
        })
      : null;
  const { csrfToken } = await getFormContext();
  // Optional history runs last so its deadline cannot discard current management.
  const historicalRevision =
    appointment && revisionPage.valid && revisionPage.cursor !== null
      ? await loadAppointmentRevision({
          appointment_id: id,
          shop_id: appointment.shop_id,
          revision: revisionPage.cursor,
        })
      : null;
  let today = "";
  try {
    today = previewToday(new Date());
  } catch {
    /* Retained appointment times remain visible. */
  }
  return (
    <BookingShell owner title={copy.details}>
      {appointment ? (
        <AppointmentDetail
          key={`${appointment.appointment_id}:${appointment.version}:${JSON.stringify(query)}`}
          appointment={appointment}
          csrfToken={csrfToken}
          initialDate={today}
          restriction={restriction}
          historyCursor={historyPage.cursor}
          attemptsCursor={attemptsPage.cursor}
          historicalRevision={historicalRevision}
          requestedRevision={revisionPage.cursor}
          revisionRequested={query.revision !== undefined}
        />
      ) : (
        <p role="alert" className={styles.warning}>
          {copy.privateUnavailable}
        </p>
      )}
    </BookingShell>
  );
}
