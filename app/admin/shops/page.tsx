import { loadReviewQueue } from "@/lib/admin/shop-review/server";
import { reviewCopy as copy } from "@/lib/i18n/shop-review";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ShopQueue({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  let cursor: unknown = null;
  let invalid = false;
  if (Object.keys(params).some((k) => k !== "cursor")) invalid = true;
  if (params.cursor !== undefined) {
    try {
      if (typeof params.cursor !== "string") throw Error();
      cursor = JSON.parse(params.cursor);
    } catch {
      invalid = true;
    }
  }
  const queue = invalid ? null : await loadReviewQueue(cursor);
  return (
    <main id="main-content" className="account-main" tabIndex={-1}>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Full navigation discards the private queue and rechecks current admin authority. */}
      <a href="/admin">{copy.admin}</a>
      <h1>{copy.title}</h1>
      <p>{copy.boundary}</p>
      {!queue ? (
        <p role="alert">{invalid ? copy.invalidCursor : copy.unavailable}</p>
      ) : (
        <>
          {!queue.items.length && <p>{copy.empty}</p>}
          <div className="shop-applications">
            {queue.items.map((shop) => (
              <article
                className="account-card shop-review-card"
                key={shop.shop_id}
              >
                <p>
                  {shop.city}
                  {shop.neighborhood ? " · " + shop.neighborhood : ""} ·{" "}
                  {shop.region}
                </p>
                <h2>{shop.name}</h2>
                <p>
                  {copy.status.pending} ·{" "}
                  <time dateTime={shop.created_at}>
                    {new Date(shop.created_at).toLocaleString("en-GB", {
                      timeZone: "Asia/Beirut",
                    })}
                  </time>
                </p>
                <p>{shop.categories.join(", ")}</p>
                <p>
                  {copy.url}: /{shop.city_slug}/{shop.slug}
                </p>
                <a href={"/admin/shops/" + shop.shop_id}>
                  {copy.inspect} {shop.name}
                </a>
              </article>
            ))}
          </div>
          {queue.next_cursor && (
            <a
              href={
                "/admin/shops?cursor=" +
                encodeURIComponent(JSON.stringify(queue.next_cursor))
              }
            >
              {copy.next}
            </a>
          )}
        </>
      )}
    </main>
  );
}
