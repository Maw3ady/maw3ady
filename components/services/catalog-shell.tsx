import Link from "next/link";
import type { ReactNode } from "react";
import type { ServiceContext } from "@/lib/services/policy";
import { serviceCopy as copy } from "@/lib/i18n/services";

export function CatalogShell({
  children,
  context,
}: {
  children: ReactNode;
  context?: ServiceContext;
}) {
  const date = (v: string) =>
    new Intl.DateTimeFormat("en-LB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Beirut",
    }).format(new Date(v));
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
          <section className="account-card" aria-label="Catalog access">
            <p>{copy[context.access.reason]}</p>
            {context.access.trial_started_at && context.access.trial_ends_at ? (
              <dl className="shop-summary">
                <dt>{copy.trialStart}</dt>
                <dd>{date(context.access.trial_started_at)}</dd>
                <dt>{copy.trialEnd}</dt>
                <dd>{date(context.access.trial_ends_at)}</dd>
              </dl>
            ) : (
              <p>{copy.noDates}</p>
            )}
          </section>
        )}
        {children}
      </main>
    </div>
  );
}
