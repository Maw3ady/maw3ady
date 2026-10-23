import Link from "next/link";
import type { ReactNode } from "react";
import type { HoursContext } from "@/lib/owner-hours/policy";
import { displayInstant } from "@/lib/owner-hours/calendar";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";

export function HoursShell({
  context,
  children,
}: {
  context?: HoursContext;
  children: ReactNode;
}) {
  return (
    <div className="account-shell">
      <header className="account-navigation">
        <Link href="/dashboard">{copy.dashboard}</Link>
        <Link href="/account">{copy.account}</Link>
      </header>
      <main id="main-content" className="account-main" tabIndex={-1}>
        <header className="auth-heading">
          <p className="auth-eyebrow">Maw3ady</p>
          <h1>{copy.title}</h1>
          {context && <h2>{context.shop_name}</h2>}
          <p>{copy.boundary}</p>
        </header>
        {context && (
          <>
            <section className="account-card" aria-label={copy.title}>
              <p>{copy[context.access.reason]}</p>
              {context.access.trial_ends_at && (
                <p>
                  {copy.trialEnd}:{" "}
                  {context.timezone_status === "supported"
                    ? displayInstant(context.access.trial_ends_at)
                    : context.access.trial_ends_at}
                </p>
              )}
            </section>
            <nav className="shop-links">
              <Link href={`/dashboard/hours?shop=${context.shop_id}`}>
                {copy.weekly}
              </Link>
              <Link href={`/dashboard/hours/closures?shop=${context.shop_id}`}>
                {copy.closures}
              </Link>
              <Link href="/dashboard/hours">{copy.select}</Link>
            </nav>
          </>
        )}
        {children}
      </main>
    </div>
  );
}
