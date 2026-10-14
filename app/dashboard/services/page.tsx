import Link from "next/link";
import { CatalogShell } from "@/components/services/catalog-shell";
import {
  requireServiceIdentity,
  loadServiceCatalog,
} from "@/lib/services/server";
import { loadOwnerApplications } from "@/lib/shops/server";
import { serviceCopy as copy } from "@/lib/i18n/services";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ServiceCatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireServiceIdentity();
  const query = await searchParams;
  if (Object.keys(query).length === 0) {
    const candidates =
      (await loadOwnerApplications())?.filter((s) => s.status === "active") ??
      [];
    const authorized = await Promise.all(
      candidates.map((s) =>
        loadServiceCatalog({ shop_id: s.shop_id, page_size: 1 }),
      ),
    );
    const shops = authorized.flatMap((c) =>
      c ? [{ shop_id: c.context.shop_id, name: c.context.shop_name }] : [],
    );
    return (
      <CatalogShell>
        {!shops.length && <p>{copy.unavailable}</p>}
        <form method="get" action="/dashboard/services" className="auth-form">
          <div className="auth-field">
            <label htmlFor="catalog-shop">{copy.select}</label>
            <select id="catalog-shop" name="shop" required defaultValue="">
              <option value="" disabled>
                {copy.select}
              </option>
              {shops.map((s) => (
                <option key={s.shop_id} value={s.shop_id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <button className="auth-button">{copy.choose}</button>
        </form>
      </CatalogShell>
    );
  }
  const validKeys = Object.keys(query).every(
    (k) =>
      ["shop", "filter", "after_order", "after_id"].includes(k) &&
      typeof query[k] === "string",
  );
  const catalog = validKeys
    ? await loadServiceCatalog({
        shop_id: query.shop,
        filter: query.filter ?? "current",
        cursor:
          query.after_order !== undefined || query.after_id !== undefined
            ? {
                display_order:
                  typeof query.after_order === "string" &&
                  /^\d{1,4}$/.test(query.after_order)
                    ? Number(query.after_order)
                    : -1,
                service_id: query.after_id,
              }
            : null,
      })
    : null;
  if (!catalog)
    return (
      <CatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </CatalogShell>
    );
  const { context, items, next_cursor } = catalog;
  const base = `/dashboard/services?shop=${context.shop_id}&filter=${query.filter ?? "current"}`;
  return (
    <CatalogShell context={context}>
      <nav className="shop-links">
        {context.access.can_write && (
          <Link
            className="auth-button"
            href={`/dashboard/services/new?shop=${context.shop_id}`}
          >
            {copy.create}
          </Link>
        )}
        <Link href="/dashboard/services">{copy.select}</Link>
      </nav>
      <form className="auth-form" method="get">
        <input type="hidden" name="shop" value={context.shop_id} />
        <div className="auth-field">
          <label htmlFor="service-filter">{copy.filter}</label>
          <select
            id="service-filter"
            name="filter"
            defaultValue={(query.filter as string) ?? "current"}
          >
            {Object.entries(copy.filters).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <button className="auth-button">{copy.apply}</button>
      </form>
      <div className="service-list">
        {items.length ? (
          items.map((s) => (
            <article key={s.service_id} className="account-card">
              <span>
                {s.archived_at
                  ? copy.archived
                  : s.is_active
                    ? copy.active
                    : copy.inactive}
              </span>
              <h2>
                <Link
                  href={`/dashboard/services/${s.service_id}?shop=${context.shop_id}`}
                >
                  {s.name}
                </Link>
              </h2>
              <p>
                USD {s.price_usd} · {s.duration_minutes} min ·{" "}
                {s.buffer_minutes} min trailing buffer
              </p>
            </article>
          ))
        ) : (
          <p>{copy.empty}</p>
        )}
      </div>
      <p>{copy.paging}</p>
      {next_cursor && (
        <Link
          href={`${base}&after_order=${next_cursor.display_order}&after_id=${next_cursor.service_id}`}
        >
          {copy.next}
        </Link>
      )}
    </CatalogShell>
  );
}
