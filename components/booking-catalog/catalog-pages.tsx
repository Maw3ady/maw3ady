import Link from "next/link";
import { getFormContext } from "@/lib/auth/server";
import { uuid } from "@/lib/booking-catalog/policy";
import {
  bookingCatalogShops,
  loadBookingCatalog,
  loadResourcePeriods,
  requireCatalogIdentity,
} from "@/lib/booking-catalog/server";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import { displayInstant } from "@/lib/owner-hours/calendar";
import { BookingCatalogShell, ShopChoice } from "./shell";
import { CatalogForm } from "./catalog-form";
import { PeriodForm } from "./period-form";

export type Query = Record<string, string | string[] | undefined>;
export function exactQuery(query: Query, keys: string[]) {
  return Object.keys(query).every((k) =>
    k === "__staff_document"
      ? uuid.safeParse(query[k]).success
      : keys.includes(k) && typeof query[k] === "string",
  );
}
export async function CatalogList({
  kind,
  query,
}: {
  kind: "resource" | "addon";
  query: Query;
}) {
  await requireCatalogIdentity();
  const title = kind === "resource" ? copy.resources : copy.addons,
    base = kind === "resource" ? "/dashboard/resources" : "/dashboard/addons";
  if (
    !Object.keys(query).filter((k) => k !== "__staff_document").length &&
    exactQuery(query, [])
  )
    return (
      <BookingCatalogShell title={title}>
        <ShopChoice path={base} shops={await bookingCatalogShops()} />
      </BookingCatalogShell>
    );
  const data = exactQuery(query, ["shop", "filter", "after_order", "after_id"])
    ? await loadBookingCatalog({
        shop_id: query.shop,
        kind,
        filter: query.filter ?? "current",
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
      <BookingCatalogShell title={title}>
        <p role="alert">{copy.unavailable}</p>
      </BookingCatalogShell>
    );
  return (
    <BookingCatalogShell context={data.context} title={title}>
      <nav className="shop-links">
        {data.context.access.can_write && (
          <Link
            className="auth-button"
            href={`${base}/new?shop=${data.context.shop_id}`}
          >
            {copy.create}
          </Link>
        )}
        <Link href={base}>{copy.selectShop}</Link>
      </nav>
      <form method="get" className="auth-form">
        <input type="hidden" name="shop" value={data.context.shop_id} />
        <div className="auth-field">
          <label htmlFor="catalog-filter">{copy.filter}</label>
          <select
            id="catalog-filter"
            name="filter"
            defaultValue={
              typeof query.filter === "string" ? query.filter : "current"
            }
          >
            {Object.entries(copy.filters).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <button className="auth-button">{copy.apply}</button>
      </form>
      <div className="service-list">
        {data.items.length ? (
          data.items.map((item) => (
            <article key={item.entity_id} className="account-card">
              <p>
                {item.archived_at
                  ? copy.archived
                  : item.is_active
                    ? copy.active
                    : copy.inactive}
              </p>
              <h2>{item.name}</h2>
              {item.description && <p>{item.description}</p>}
              <p>
                {"resource_type" in item
                  ? copy.resourceTypes[item.resource_type]
                  : `USD ${item.price_usd} · ${item.duration_minutes} min`}
              </p>
              <Link
                href={`${base}/${item.entity_id}?shop=${data.context.shop_id}`}
              >
                {copy.edit}
              </Link>
            </article>
          ))
        ) : (
          <p>{copy.noItems}</p>
        )}
      </div>
      {data.next_cursor && (
        <Link
          href={`${base}?shop=${data.context.shop_id}&filter=${query.filter ?? "current"}&after_order=${data.next_cursor.display_order}&after_id=${data.next_cursor.entity_id}`}
        >
          {copy.next}
        </Link>
      )}
    </BookingCatalogShell>
  );
}
export async function CatalogEditor({
  kind,
  query,
  id,
}: {
  kind: "resource" | "addon";
  query: Query;
  id?: string;
}) {
  await requireCatalogIdentity();
  const data = exactQuery(query, ["shop"])
    ? await loadBookingCatalog({
        shop_id: query.shop,
        kind,
        ...(id ? { target_id: id } : { page_size: 1 }),
      })
    : null;
  if (!data || (id && !data.items.length))
    return (
      <BookingCatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </BookingCatalogShell>
    );
  return (
    <BookingCatalogShell
      context={data.context}
      title={kind === "resource" ? copy.resources : copy.addons}
    >
      <Link
        href={`/dashboard/${kind === "resource" ? "resources" : "addons"}?shop=${data.context.shop_id}`}
      >
        {copy.back}
      </Link>
      <CatalogForm
        kind={kind}
        context={data.context}
        initial={id ? data.items[0] : undefined}
        {...await getFormContext()}
      />
    </BookingCatalogShell>
  );
}
export async function ResourcePeriods({
  query,
  id,
}: {
  query: Query;
  id: string;
}) {
  await requireCatalogIdentity();
  const data = exactQuery(query, [
    "shop",
    "period",
    "filter",
    "after_start",
    "after_id",
  ])
    ? await loadResourcePeriods({
        shop_id: query.shop,
        resource_id: id,
        target_id: query.period ?? null,
        filter: query.filter ?? "current",
        cursor:
          query.after_start !== undefined || query.after_id !== undefined
            ? { starts_at: query.after_start, entity_id: query.after_id }
            : null,
      })
    : null;
  if (!data || (query.period && !data.items.length))
    return (
      <BookingCatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </BookingCatalogShell>
    );
  const base = `/dashboard/resources/${data.resource.entity_id}/unavailability?shop=${data.context.shop_id}`;
  return (
    <BookingCatalogShell
      context={data.context}
      title={`${data.resource.name} · ${copy.periods}`}
    >
      <Link
        href={`/dashboard/resources/${data.resource.entity_id}?shop=${data.context.shop_id}`}
      >
        {copy.back}
      </Link>
      {query.period ? (
        <>
          <Link href={base}>{copy.periods}</Link>
          <PeriodForm
            data={data}
            initial={data.items[0]}
            {...await getFormContext()}
          />
        </>
      ) : (
        <>
          <PeriodForm data={data} {...await getFormContext()} />
          <nav className="shop-links">
            <Link href={`${base}&filter=current`}>{copy.scheduled}</Link>
            <Link href={`${base}&filter=cancelled`}>{copy.cancelled}</Link>
          </nav>
          {data.items.length ? (
            data.items.map((p) => (
              <article key={p.entity_id} className="account-card">
                <p>{p.cancelled_at ? copy.cancelled : copy.scheduled}</p>
                <p>
                  {displayInstant(p.starts_at)} → {displayInstant(p.ends_at)}
                </p>
                <Link href={`${base}&period=${p.entity_id}`}>{copy.edit}</Link>
              </article>
            ))
          ) : (
            <p>{copy.noItems}</p>
          )}
          {data.next_cursor && (
            <Link
              href={`${base}&filter=${query.filter ?? "current"}&after_start=${encodeURIComponent(data.next_cursor.starts_at)}&after_id=${data.next_cursor.entity_id}`}
            >
              {copy.next}
            </Link>
          )}
        </>
      )}
    </BookingCatalogShell>
  );
}
