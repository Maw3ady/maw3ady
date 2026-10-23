import Link from "next/link";
import type { ReactNode } from "react";
import type { ScheduleContext } from "@/lib/owner-staff-schedules/policy";
import { displayInstant } from "@/lib/owner-hours/calendar";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";

export function ScheduleShell({
  context,
  children,
}: {
  context?: ScheduleContext;
  children: ReactNode;
}) {
  const base = context
    ? `/dashboard/staff/${context.staff.staff_id}`
    : "/dashboard/staff";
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
          {context && (
            <h2 style={{ overflowWrap: "anywhere" }}>
              {context.shop_name} · {context.staff.name}
            </h2>
          )}
          <p>{copy.boundary}</p>
        </header>
        {context && (
          <>
            <section className="account-card" aria-label={copy.title}>
              <p>{copy[context.access.reason]}</p>
              {context.staff.archived_at ? (
                <p>{copy.staffArchived}</p>
              ) : (
                !context.staff.is_active && <p>{copy.inactive}</p>
              )}
              {context.access.trial_ends_at && (
                <p>
                  {copy.trialEnd}:{" "}
                  {context.timezone_status === "supported"
                    ? displayInstant(context.access.trial_ends_at)
                    : context.access.trial_ends_at}
                </p>
              )}
              <p>{copy.independence}</p>
            </section>
            <nav className="shop-links">
              <Link href={`${base}/hours?shop=${context.shop_id}`}>
                {copy.weekly}
              </Link>
              <Link href={`${base}/time-off?shop=${context.shop_id}`}>
                {copy.timeOff}
              </Link>
              <Link href={`${base}?shop=${context.shop_id}`}>
                {copy.catalog}
              </Link>
              <Link href={`/dashboard/staff?shop=${context.shop_id}`}>
                {copy.select}
              </Link>
              <Link href={`/dashboard/hours?shop=${context.shop_id}`}>
                {copy.shopHours}
              </Link>
            </nav>
          </>
        )}
        {children}
      </main>
    </div>
  );
}
