import Link from "next/link";
import { HoursShell } from "@/components/owner-hours/hours-shell";
import {
  loadClosures,
  loadWeek,
  requireHoursIdentity,
} from "@/lib/owner-hours/server";
import {
  calendarAdd,
  availableLocalToday,
  displayInstant,
} from "@/lib/owner-hours/calendar";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ClosuresPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireHoursIdentity();
  const query = await searchParams;
  const valid = Object.keys(query).every(
    (k) =>
      ["shop", "from", "through", "filter", "after_start", "after_id"].includes(
        k,
      ) && typeof query[k] === "string",
  );
  const week = valid ? await loadWeek(query.shop) : null;
  if (!week)
    return (
      <HoursShell>
        <p role="alert">{copy.unavailable}</p>
      </HoursShell>
    );
  if (week.context.timezone_status !== "supported")
    return (
      <HoursShell context={week.context}>
        <p role="alert">{copy.timezone_unavailable}</p>
      </HoursShell>
    );
  const today = availableLocalToday(week.context.access.evaluated_at);
  if (!today)
    return (
      <HoursShell context={week.context}>
        <p role="alert">{copy.timezone_unavailable}</p>
      </HoursShell>
    );
  const from = typeof query.from === "string" ? query.from : today;
  const through =
    typeof query.through === "string" ? query.through : calendarAdd(today, 30);
  const filter = query.filter ?? "current";
  const data = await loadClosures({
    shop_id: query.shop,
    from_date: from,
    through_date: through,
    filter,
    cursor:
      query.after_start !== undefined || query.after_id !== undefined
        ? { starts_at: query.after_start, closure_id: query.after_id }
        : null,
  });
  if (!data)
    return (
      <HoursShell context={week.context}>
        <p role="alert">{copy.unavailable}</p>
      </HoursShell>
    );
  const next = new URLSearchParams({
    shop: data.context.shop_id,
    from,
    through,
    filter: String(filter),
  });
  if (data.next_cursor) {
    next.set("after_start", data.next_cursor.starts_at);
    next.set("after_id", data.next_cursor.closure_id);
  }
  return (
    <HoursShell context={data.context}>
      {data.context.access.can_write && (
        <Link
          className="auth-button"
          href={`/dashboard/hours/closures/new?shop=${data.context.shop_id}`}
        >
          {copy.create}
        </Link>
      )}
      <form className="auth-form" method="get">
        <input type="hidden" name="shop" value={data.context.shop_id} />
        <div className="auth-field">
          <label htmlFor="from">{copy.from}</label>
          <input
            id="from"
            name="from"
            type="date"
            required
            defaultValue={from}
          />
        </div>
        <div className="auth-field">
          <label htmlFor="through">{copy.through}</label>
          <input
            id="through"
            name="through"
            type="date"
            required
            defaultValue={through}
          />
        </div>
        <div className="auth-field">
          <label htmlFor="filter">{copy.filter}</label>
          <select id="filter" name="filter" defaultValue={String(filter)}>
            {Object.entries(copy.filters).map(([v, label]) => (
              <option value={v} key={v}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <button className="auth-button">{copy.apply}</button>
      </form>
      <div className="service-list">
        {data.items.length ? (
          data.items.map((c) => (
            <article key={c.closure_id} className="account-card">
              <h2>
                <Link
                  href={`/dashboard/hours/closures/${c.closure_id}?shop=${data.context.shop_id}`}
                >
                  {"start_date" in c.period
                    ? `${c.period.start_date} → ${c.period.end_date}`
                    : `${c.period.start_local} ${c.period.start_offset} → ${c.period.end_local} ${c.period.end_offset}`}
                </Link>
              </h2>
              <p>
                {c.status === "cancelled"
                  ? copy.cancelled
                  : Date.parse(c.ends_at) <=
                      Date.parse(data.context.access.evaluated_at)
                    ? copy.past
                    : Date.parse(c.starts_at) <=
                        Date.parse(data.context.access.evaluated_at)
                      ? copy.started
                      : copy.scheduled}
              </p>
              <p>
                {displayInstant(c.starts_at)} → {displayInstant(c.ends_at)}
              </p>
            </article>
          ))
        ) : (
          <p>{copy.empty}</p>
        )}
      </div>
      <p>{copy.paging}</p>
      {data.next_cursor && (
        <Link href={`/dashboard/hours/closures?${next}`}>{copy.next}</Link>
      )}
    </HoursShell>
  );
}
