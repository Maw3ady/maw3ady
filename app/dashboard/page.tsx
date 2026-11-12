import Link from "next/link";
import { loadOwnerApplications } from "@/lib/shops/server";
import { selectPendingApplication } from "@/lib/shops/policy";
import { shopCopy as copy } from "@/lib/i18n/shops";
import { en } from "@/lib/i18n/en";
import { serviceCopy } from "@/lib/i18n/services";
import { loadServiceCatalog } from "@/lib/services/server";
import { loadWeek } from "@/lib/owner-hours/server";
import { hoursCopy } from "@/lib/i18n/owner-hours";
import { loadStaffCatalog } from "@/lib/owner-staff/server";
import { staffCopy } from "@/lib/i18n/owner-staff";
import { previewCopy } from "@/lib/i18n/availability";
import { bookingCopy } from "@/lib/i18n/booking";
import { bookingCatalogCopy as catalogCopy } from "@/lib/i18n/booking-catalog";
export const dynamic = "force-dynamic";
export const revalidate = 0;
const date = (value: string | null) =>
  new Intl.DateTimeFormat("en-LB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Beirut",
  }).format(new Date(value!));
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ shop?: string | string[] }>;
}) {
  const applications = await loadOwnerApplications();
  const { selected, unavailable } = selectPendingApplication(
    applications ?? [],
    (await searchParams).shop,
  );
  const serviceAccess =
    selected?.status === "active"
      ? await loadServiceCatalog({ shop_id: selected.shop_id, page_size: 1 })
      : null;
  const hoursAccess =
    selected?.status === "active" ? await loadWeek(selected.shop_id) : null;
  const staffAccess =
    selected?.status === "active"
      ? await loadStaffCatalog({ shop_id: selected.shop_id, page_size: 1 })
      : null;
  return (
    <div className="account-shell">
      <header className="account-navigation">
        <Link href="/" className="auth-wordmark">
          {en.brand.name}
          <span aria-hidden="true">.</span>
        </Link>
        <Link href="/account">{copy.account}</Link>
      </header>
      <main id="main-content" className="account-main" tabIndex={-1}>
        <header className="auth-heading">
          <p className="auth-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.dashboardTitle}</h1>
          <p>{copy.dashboardDescription}</p>
        </header>
        <nav className="shop-links">
          <Link href="/onboarding" className="auth-text-link">
            {copy.newApplication}
          </Link>
        </nav>
        {applications && applications.length > 1 && (
          <form action="/dashboard" method="get" className="auth-form">
            <div className="auth-field">
              <label htmlFor="pending-shop">{copy.selectApplication}</label>
              <select
                id="pending-shop"
                name="shop"
                defaultValue={selected?.shop_id ?? ""}
                required
              >
                <option value="" disabled>
                  {copy.selectApplication}
                </option>
                {applications.map((shop) => (
                  <option key={shop.shop_id} value={shop.shop_id}>
                    {shop.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="auth-button">
              {copy.viewApplication}
            </button>
          </form>
        )}
        {!applications ? (
          <p role="alert">{copy.failure}</p>
        ) : unavailable ? (
          <p role="alert">{copy.selectionUnavailable}</p>
        ) : !applications.length ? (
          <p>{copy.empty}</p>
        ) : !selected ? (
          <p>{copy.selectionHint}</p>
        ) : (
          <div className="shop-applications">
            {[selected].map((shop) => (
              <article
                key={shop.shop_id}
                className="account-card shop-review-card"
              >
                <span className="account-verified">
                  {copy.outcomes[shop.status]}
                </span>
                <h2>{shop.name}</h2>
                {serviceAccess && (
                  <nav
                    aria-label={catalogCopy.settings}
                    className="flex flex-wrap gap-4"
                  >
                    <Link href={`/dashboard/resources?shop=${shop.shop_id}`}>
                      {catalogCopy.resources}
                    </Link>
                    <Link href={`/dashboard/addons?shop=${shop.shop_id}`}>
                      {catalogCopy.addons}
                    </Link>
                    <Link
                      href={`/dashboard/booking-settings?shop=${shop.shop_id}`}
                    >
                      {catalogCopy.settings}
                    </Link>
                    <Link href={`/dashboard/appointments?shop=${shop.shop_id}`}>
                      {bookingCopy.appointments}
                    </Link>
                  </nav>
                )}
                {serviceAccess && (
                  <Link href={`/dashboard/services?shop=${shop.shop_id}`}>
                    {serviceCopy.title}
                  </Link>
                )}
                {shop.status === "rejected" && <p>{copy.rejectedBoundary}</p>}
                {staffAccess && (
                  <Link href={`/dashboard/staff?shop=${shop.shop_id}`}>
                    {staffCopy.title}
                  </Link>
                )}
                {staffAccess && (
                  <Link href={`/dashboard/schedule-fit?shop=${shop.shop_id}`}>
                    {previewCopy.title}
                  </Link>
                )}
                {hoursAccess && (
                  <Link href={`/dashboard/hours?shop=${shop.shop_id}`}>
                    {hoursCopy.title}
                  </Link>
                )}
                <p>{shop.description}</p>
                <dl className="shop-summary">
                  <dt>{copy.reservedUrl}</dt>
                  <dd>
                    /{shop.city_slug}/{shop.slug}
                  </dd>
                  <dt>{copy.categories}</dt>
                  <dd>
                    {shop.categories
                      .map((c) => copy.categoryLabels[c])
                      .join(", ")}
                  </dd>
                  <dt>{copy.city}</dt>
                  <dd>
                    {shop.city}
                    {shop.neighborhood ? ` · ${shop.neighborhood}` : ""}
                  </dd>
                  {shop.address_line && (
                    <>
                      <dt>{copy.address}</dt>
                      <dd>{shop.address_line}</dd>
                    </>
                  )}
                  {shop.phone && (
                    <>
                      <dt>{copy.phone}</dt>
                      <dd>{shop.phone}</dd>
                    </>
                  )}
                  {shop.email && (
                    <>
                      <dt>{copy.email}</dt>
                      <dd>{shop.email}</dd>
                    </>
                  )}
                  <dt>{copy.created}</dt>
                  <dd>{date(shop.created_at)}</dd>
                </dl>
                {shop.decision && (
                  <section>
                    <h3>{copy.decisionRecorded}</h3>
                    <p>{date(shop.decision.decided_at)}</p>
                    {shop.decision.rejection_reason && (
                      <p>{shop.decision.rejection_reason}</p>
                    )}
                  </section>
                )}
                <section className="shop-trial" aria-label={copy.trial}>
                  <h3>{copy.trial}</h3>
                  <p>
                    {copy.trialStart}:{" "}
                    {shop.trial_started_at
                      ? date(shop.trial_started_at)
                      : copy.missingTrial}
                  </p>
                  <p>
                    {copy.trialEnd}:{" "}
                    {shop.trial_ends_at
                      ? date(shop.trial_ends_at)
                      : copy.missingTrial}
                  </p>
                  <p>
                    {shop.trial_remaining_days === null
                      ? copy.missingTrial
                      : shop.trial_remaining_days
                        ? `${shop.trial_remaining_days} ${copy.remaining}`
                        : copy.expired}
                  </p>
                </section>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
