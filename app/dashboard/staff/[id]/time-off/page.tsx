import Link from "next/link";
import { ScheduleShell } from "@/components/owner-staff-schedules/schedule-shell";
import {
  loadTimeOffList,
  loadWeek,
  requireScheduleIdentity,
} from "@/lib/owner-staff-schedules/server";
import {
  calendarAdd,
  availableLocalToday,
  displayInstant,
} from "@/lib/owner-hours/calendar";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function TimeOffListPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireScheduleIdentity();
  const query = await searchParams;
  const { id } = await params;
  const valid = Object.keys(query).every(
    (k) =>
      ["shop", "from", "through", "filter", "after_start", "after_id"].includes(
        k,
      ) && typeof query[k] === "string",
  );
  const week = valid ? await loadWeek(query.shop, id) : null;
  if (!week)
    return (
      <ScheduleShell>
        <p role="alert">{copy.unavailable}</p>
      </ScheduleShell>
    );
  if (week.context.timezone_status !== "supported")
    return (
      <ScheduleShell context={week.context}>
        <p role="alert">{copy.timezone_unavailable}</p>
      </ScheduleShell>
    );
  const today = availableLocalToday(week.context.access.evaluated_at);
  if (!today)
    return (
      <ScheduleShell context={week.context}>
        <p role="alert">{copy.timezone_unavailable}</p>
      </ScheduleShell>
    );
  const from = typeof query.from === "string" ? query.from : today;
  const through =
    typeof query.through === "string"
      ? query.through
      : [calendarAdd(today, 30), "2099-12-31"].sort()[0];
  const filter = query.filter ?? "current";
  const data = await loadTimeOffList({
    shop_id: query.shop,
    staff_id: id,
    from_date: from,
    through_date: through,
    filter,
    cursor:
      query.after_start !== undefined || query.after_id !== undefined
        ? { starts_at: query.after_start, time_off_id: query.after_id }
        : null,
  });
  if (!data)
    return (
      <ScheduleShell context={week.context}>
        <p role="alert">{copy.unavailable}</p>
      </ScheduleShell>
    );
  const next = new URLSearchParams({
    shop: data.context.shop_id,
    from,
    through,
    filter: String(filter),
  });
  if (data.next_cursor) {
    next.set("after_start", data.next_cursor.starts_at);
    next.set("after_id", data.next_cursor.time_off_id);
  }
  return (
    <ScheduleShell context={data.context}>
      {data.context.access.can_write && (
        <Link
          className="auth-button"
          href={`/dashboard/staff/${data.context.staff.staff_id}/time-off/new?shop=${data.context.shop_id}`}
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
            <article key={c.time_off_id} className="account-card">
              <h2>
                <Link
                  href={`/dashboard/staff/${data.context.staff.staff_id}/time-off/${c.time_off_id}?shop=${data.context.shop_id}`}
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
        <Link
          href={`/dashboard/staff/${data.context.staff.staff_id}/time-off?${next}`}
        >
          {copy.next}
        </Link>
      )}
    </ScheduleShell>
  );
}
