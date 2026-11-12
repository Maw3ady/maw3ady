import { loadReviewQueue } from "@/lib/admin/shop-review/server";
import { reviewCopy } from "@/lib/i18n/shop-review";
import Link from "next/link";
import { redirect } from "next/navigation";
import { adminIdentity, adminLanding } from "@/lib/admin/server";
import { adminCopy as copy } from "@/lib/i18n/admin";
import { bookingCopy } from "@/lib/i18n/booking";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminPage() {
  const identity = await adminIdentity().catch(() => null);
  if (identity && identity.access !== "ready") redirect("/admin/mfa");
  const allowed = identity?.access === "ready" && (await adminLanding());
  const canReview = allowed && (await loadReviewQueue(null, 1)) !== null;
  return (
    <main id="main-content" className="account-main" tabIndex={-1}>
      <section className="account-card">
        <h1>{allowed ? copy.ready : copy.denied}</h1>
        {allowed && <p>{copy.boundary}</p>}
        <nav className="shop-links">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Full navigation rechecks authority and discards private page state. */}
          {canReview && <a href="/admin/shops">{reviewCopy.entry}</a>}
          {canReview && (
            <Link href="/admin/customer-blocks">
              {bookingCopy.platformTitle}
            </Link>
          )}
          <Link href="/account">{copy.account}</Link>
          {!allowed && <Link href="/login?returnTo=/admin">{copy.login}</Link>}
        </nav>
      </section>
    </main>
  );
}
