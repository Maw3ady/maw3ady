import { notFound } from "next/navigation";
import { loadReviewDetail } from "@/lib/admin/shop-review/server";
import { getFormContext } from "@/lib/auth/server";
import { reviewCopy as copy } from "@/lib/i18n/shop-review";
import { ShopDecisionForm } from "@/components/admin/shop-decision-form";
export const dynamic = "force-dynamic";
export const revalidate = 0;
const date = (value: string) =>
  new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Beirut" });
export default async function ApplicationDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const shop = await loadReviewDetail((await params).id);
  if (!shop) notFound();
  const { csrfToken } = await getFormContext();
  return (
    <main id="main-content" className="account-main" tabIndex={-1}>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Leave the private decision page with a fresh server request. */}
      <a href="/admin/shops">{copy.back}</a>
      <article className="account-card shop-review-card">
        <p>{copy.detail}</p>
        <h1>{shop.name}</h1>
        <p>{copy.status[shop.status]}</p>
        <p>{copy.boundary}</p>
        <dl className="shop-summary">
          <dt>{copy.description}</dt>
          <dd>{shop.description ?? copy.missing}</dd>
          <dt>{copy.submitted}</dt>
          <dd>{date(shop.created_at)}</dd>
          <dt>{copy.updated}</dt>
          <dd>{date(shop.updated_at)}</dd>
          <dt>{copy.location}</dt>
          <dd>
            {[
              shop.city,
              shop.region,
              shop.neighborhood,
              shop.address_line,
              shop.country,
            ]
              .filter(Boolean)
              .join(" · ")}
          </dd>
          <dt>{copy.categories}</dt>
          <dd>{shop.categories.join(", ")}</dd>
          <dt>{copy.url}</dt>
          <dd>
            /{shop.city_slug}/{shop.slug}
          </dd>
        </dl>
        <h2>{copy.contact}</h2>
        <p>{shop.phone ?? copy.missing}</p>
        <p>{shop.email ?? copy.missing}</p>
        <section className="shop-trial">
          <h2>{copy.trial}</h2>
          {shop.trial_started_at && shop.trial_ends_at ? (
            <>
              <p>
                {copy.started}: {date(shop.trial_started_at)}
              </p>
              <p>
                {copy.ends}: {date(shop.trial_ends_at)}
              </p>
              <p>
                {shop.trial_remaining_days
                  ? shop.trial_remaining_days + " " + copy.remaining
                  : copy.expired}
              </p>
            </>
          ) : (
            <p>{copy.missingTrial}</p>
          )}
        </section>
        {shop.decision ? (
          <section>
            <h2>{copy.decided}</h2>
            <p role="status">{copy.success}</p>
            <p>{date(shop.decision.decided_at)}</p>
            {shop.decision.rejection_reason && (
              <p>{shop.decision.rejection_reason}</p>
            )}
          </section>
        ) : (
          <>
            {!!shop.approval_blockers.length && (
              <section>
                <h2>{copy.blockers}</h2>
                <ul>
                  {shop.approval_blockers.map((b) => (
                    <li key={b}>{copy.block[b]}</li>
                  ))}
                </ul>
              </section>
            )}
            {shop.review_token && (
              <ShopDecisionForm
                shopId={shop.shop_id}
                token={shop.review_token}
                csrfToken={csrfToken}
                canApprove={!shop.approval_blockers.length}
              />
            )}
          </>
        )}
        <a href={"/admin/shops/" + shop.shop_id}>{copy.reload}</a>
      </article>
    </main>
  );
}
