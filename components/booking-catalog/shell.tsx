import Link from "next/link";
import type { ReactNode } from "react";
import type { CatalogContext } from "@/lib/booking-catalog/policy";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import styles from "./catalog.module.css";
export function BookingCatalogShell({
  children,
  context,
  title = copy.title,
}: {
  children: ReactNode;
  context?: CatalogContext;
  title?: string;
}) {
  const query = context ? `?shop=${context.shop_id}` : "";
  return (
    <div className={`account-shell ${styles.catalog}`}>
      <header className="account-navigation">
        <Link href="/dashboard">{copy.dashboard}</Link>
        <Link href="/account">{copy.account}</Link>
      </header>
      <main id="main-content" className="account-main" tabIndex={-1}>
        <header className="auth-heading">
          <p className="auth-eyebrow">Maw3ady</p>
          <h1>{title}</h1>
          {context && <h2>{context.shop_name}</h2>}
          <p>{copy.boundary}</p>
        </header>
        <nav className="shop-links">
          <Link href={`/dashboard/resources${query}`}>{copy.resources}</Link>
          <Link href={`/dashboard/addons${query}`}>{copy.addons}</Link>
          <Link href={`/dashboard/booking-settings${query}`}>
            {copy.settings}
          </Link>
        </nav>
        {context && <p role="status">{copy[context.access.reason]}</p>}
        {children}
      </main>
    </div>
  );
}
export function ShopChoice({
  shops,
  path,
}: {
  shops: { shop_id: string; name: string }[];
  path: string;
}) {
  return (
    <form method="get" action={path} className="auth-form">
      <div className="auth-field">
        <label htmlFor="booking-shop">{copy.selectShop}</label>
        <select id="booking-shop" name="shop" required defaultValue="">
          <option value="" disabled>
            {copy.selectShop}
          </option>
          {shops.map((s) => (
            <option value={s.shop_id} key={s.shop_id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <button className="auth-button" disabled={!shops.length}>
        {copy.choose}
      </button>
      {!shops.length && <p>{copy.unavailable}</p>}
    </form>
  );
}
