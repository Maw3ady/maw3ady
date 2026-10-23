import Link from "next/link";
import { CatalogShell } from "@/components/owner-staff/catalog-shell";
import {
  requireStaffIdentity,
  loadStaffCatalog,
} from "@/lib/owner-staff/server";
import { staffShops } from "@/lib/owner-staff/server";
import { staffCopy as copy } from "@/lib/i18n/owner-staff";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function StaffCatalogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaffIdentity();
  const query = await searchParams;
  if (Object.keys(query).length === 0) {
    const shops = await staffShops();
    return (
      <CatalogShell>
        {!shops.length && <p>{copy.unavailable}</p>}
        <form method="get" action="/dashboard/staff" className="auth-form">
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
    ? await loadStaffCatalog({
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
                staff_id: query.after_id,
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
  const base = `/dashboard/staff?shop=${context.shop_id}&filter=${query.filter ?? "current"}`;
  return (
    <CatalogShell context={context}>
      <nav className="shop-links">
        {context.access.can_write && (
          <Link
            className="auth-button"
            href={`/dashboard/staff/new?shop=${context.shop_id}`}
          >
            {copy.create}
          </Link>
        )}
        <Link href="/dashboard/staff">{copy.select}</Link>
      </nav>
      <form className="auth-form" method="get">
        <input type="hidden" name="shop" value={context.shop_id} />
        <div className="auth-field">
          <label htmlFor="staff-filter">{copy.filter}</label>
          <select
            id="staff-filter"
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
      <div className="staff-list">
        {items.length ? (
          items.map((s) => (
            <article key={s.staff_id} className="account-card">
              <span>
                {s.archived_at
                  ? copy.archived
                  : s.is_active
                    ? copy.active
                    : copy.inactive}
              </span>
              <h2>
                <Link
                  href={`/dashboard/staff/${s.staff_id}?shop=${context.shop_id}`}
                >
                  {s.name}
                </Link>
              </h2>
            </article>
          ))
        ) : (
          <p>{copy.empty}</p>
        )}
      </div>
      <p>{copy.paging}</p>
      {next_cursor && (
        <Link
          href={`${base}&after_order=${next_cursor.display_order}&after_id=${next_cursor.staff_id}`}
        >
          {copy.next}
        </Link>
      )}
    </CatalogShell>
  );
}
