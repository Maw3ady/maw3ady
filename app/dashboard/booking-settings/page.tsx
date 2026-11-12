import Link from "next/link";
import { getFormContext } from "@/lib/auth/server";
import {
  requireCatalogIdentity,
  loadBookingSettings,
  bookingCatalogShops,
} from "@/lib/booking-catalog/server";
import { serviceOption, staffOption } from "@/lib/booking-catalog/policy";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import {
  exactQuery,
  type Query,
} from "@/components/booking-catalog/catalog-pages";
import {
  BookingCatalogShell,
  ShopChoice,
} from "@/components/booking-catalog/shell";
import {
  PublicationForm,
  ServiceConfigurationForm,
  StaffOnlineForm,
} from "@/components/booking-catalog/settings-forms";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function BookingSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  await requireCatalogIdentity();
  const query = await searchParams;
  if (
    !Object.keys(query).filter((k) => k !== "__staff_document").length &&
    exactQuery(query, [])
  )
    return (
      <BookingCatalogShell>
        <ShopChoice
          path="/dashboard/booking-settings"
          shops={await bookingCatalogShops()}
        />
      </BookingCatalogShell>
    );
  const data = exactQuery(query, [
    "shop",
    "section",
    "service",
    "after_order",
    "after_id",
  ])
    ? await loadBookingSettings({
        shop_id: query.shop,
        section: query.service ? "addons" : (query.section ?? "shop"),
        service_id: query.service ?? null,
        cursor:
          query.after_order !== undefined || query.after_id !== undefined
            ? {
                display_order:
                  typeof query.after_order === "string" &&
                  /^\d{1,4}$/.test(query.after_order)
                    ? Number(query.after_order)
                    : -1,
                entity_id: query.after_id,
              }
            : null,
      })
    : null;
  if (!data)
    return (
      <BookingCatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </BookingCatalogShell>
    );
  const base = `/dashboard/booking-settings?shop=${data.context.shop_id}`;
  const form = await getFormContext();
  return (
    <BookingCatalogShell context={data.context}>
      <nav className="shop-links">
        <Link href={base}>{copy.settings}</Link>
        <Link href={`${base}&section=services`}>{copy.services}</Link>
        <Link href={`${base}&section=staff`}>{copy.staff}</Link>
        <Link href="/dashboard/booking-settings">{copy.selectShop}</Link>
      </nav>
      {data.service ? (
        <ServiceConfigurationForm data={data} {...form} />
      ) : data.section === "shop" ? (
        <PublicationForm data={data} {...form} />
      ) : (
        <div className="service-list">
          {!data.items.length && <p>{copy.noItems}</p>}
          {data.items.map((item) => {
            const service = serviceOption.safeParse(item);
            if (service.success)
              return (
                <article className="account-card" key={service.data.entity_id}>
                  <h2>{service.data.name}</h2>
                  <p>
                    {service.data.configuration.is_bookable_online
                      ? copy.online
                      : copy.private}
                  </p>
                  <Link href={`${base}&service=${service.data.entity_id}`}>
                    {copy.edit}
                  </Link>
                </article>
              );
            const staff = staffOption.safeParse(item);
            return staff.success ? (
              <StaffOnlineForm
                key={staff.data.entity_id}
                staff={staff.data}
                shopId={data.context.shop_id}
                canWrite={data.context.access.can_write}
                {...form}
              />
            ) : null;
          })}
        </div>
      )}
      {data.next_cursor && !data.service && (
        <Link
          href={`${base}&section=${data.section}&after_order=${data.next_cursor.display_order}&after_id=${data.next_cursor.entity_id}`}
        >
          {copy.next}
        </Link>
      )}
    </BookingCatalogShell>
  );
}
