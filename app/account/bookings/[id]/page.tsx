import { BookingShell } from "@/components/booking/shell";
import { AppointmentDetail } from "@/components/booking/appointment-detail";
import { getFormContext } from "@/lib/auth/server";
import {
  loadAppointment,
  loadAppointmentRevision,
  loadPendingReceipt,
  requireBookingContext,
} from "@/lib/booking/server";
import { previewToday } from "@/lib/availability/calendar";
import { bookingCursor, bookingQuery } from "@/lib/booking/query";
import { attemptCursor, version } from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function CustomerAppointmentPage({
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
        key !== "historyCursor" &&
        key !== "attemptsCursor" &&
        key !== "revision",
    ) ||
    !historyPage.valid ||
    !attemptsPage.valid
      ? null
      : await loadAppointment(
          { appointment_id: id, shop_id: null },
          {
            historyCursor: historyPage.cursor,
            attemptsCursor: attemptsPage.cursor,
          },
        );
  const pendingReceipt = appointment?.actions.includes("upload_receipt")
    ? await loadPendingReceipt(id)
    : undefined;
  const { csrfToken } = await getFormContext();
  // Complete current management reads before optional history can use the
  // remaining request budget. Historical failure must not trigger a login redirect.
  const historicalRevision =
    appointment && revisionPage.valid && revisionPage.cursor !== null
      ? await loadAppointmentRevision({
          appointment_id: id,
          shop_id: null,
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
    <BookingShell title={copy.details}>
      {appointment ? (
        <AppointmentDetail
          key={`${appointment.appointment_id}:${appointment.version}:${JSON.stringify(query)}`}
          appointment={appointment}
          csrfToken={csrfToken}
          initialDate={today}
          pendingReceipt={pendingReceipt}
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
