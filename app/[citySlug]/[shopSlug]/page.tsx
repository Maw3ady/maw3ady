import { BookingShell } from "@/components/booking/shell";
import { BookingWizard } from "@/components/booking/wizard";
import { CustomerProfileForm } from "@/components/booking/profile-form";
import {
  bookingContext,
  loadBookingMenu,
  loadCustomerProfile,
} from "@/lib/booking/server";
import { previewToday } from "@/lib/availability/calendar";
import { getFormContext } from "@/lib/auth/server";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "@/components/booking/booking.module.css";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function PublicShopPage({
  params,
}: {
  params: Promise<{ citySlug: string; shopSlug: string }>;
}) {
  const { citySlug, shopSlug } = await params;
  const menu = await loadBookingMenu({
    city_slug: citySlug,
    shop_slug: shopSlug,
  });
  if (!menu)
    return (
      <BookingShell title={copy.shopTitle}>
        <p role="alert" className={styles.warning}>
          {copy.privateUnavailable}
        </p>
      </BookingShell>
    );
  const context = await bookingContext(false),
    profile = context.user ? await loadCustomerProfile(false) : null;
  const { csrfToken } = await getFormContext();
  let today: string | null = null;
  try {
    today = previewToday(new Date());
  } catch {
    /* No guessed dates when the timezone bridge is unavailable. */
  }
  return (
    <BookingShell
      title={menu.shop.name}
      eyebrow={`${menu.shop.city} · ${menu.shop.region}`}
      description={menu.shop.public_description ?? undefined}
    >
      {menu.shop.neighborhood && (
        <p className={styles.muted}>{menu.shop.neighborhood}</p>
      )}
      {context.user && profile && !profile.customer && (
        <CustomerProfileForm profile={profile} csrfToken={csrfToken} />
      )}
      {!today ? (
        <p role="alert" className={styles.warning}>
          {copy.errors.timezone_unavailable}
        </p>
      ) : !menu.services.length && menu.services_next_cursor === null ? (
        <p className={styles.notice}>{copy.noServices}</p>
      ) : (
        <BookingWizard
          shop={menu.shop}
          services={menu.services}
          servicesCursor={menu.services_next_cursor}
          csrfToken={csrfToken}
          authenticated={context.user !== null}
          customerReady={Boolean(profile?.customer)}
          initialDate={today}
        />
      )}
    </BookingShell>
  );
}
