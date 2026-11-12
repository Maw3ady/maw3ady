import Link from "next/link";
import type { ReactNode } from "react";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import styles from "./booking.module.css";

export function BookingShell({
  title,
  description,
  eyebrow = copy.brand,
  owner = false,
  children,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  owner?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.shell}>
      <header className={styles.nav}>
        <Link className={styles.brand} href="/">
          Maw3ady.
        </Link>
        <nav className={styles.links} aria-label={copy.account}>
          <Link href="/account/bookings">{copy.bookings}</Link>
          <Link href={owner ? "/dashboard" : "/account"}>
            {owner ? copy.dashboard : copy.account}
          </Link>
        </nav>
      </header>
      <main id="main-content" className={styles.main} tabIndex={-1}>
        <header className={styles.heading}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </main>
    </div>
  );
}
