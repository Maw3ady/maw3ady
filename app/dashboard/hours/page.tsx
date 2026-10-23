import { HoursShell } from "@/components/owner-hours/hours-shell";
import { WeeklyForm } from "@/components/owner-hours/weekly-form";
import { getFormContext } from "@/lib/auth/server";
import {
  hoursShops,
  loadWeek,
  requireHoursIdentity,
} from "@/lib/owner-hours/server";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";
import { editorQuery } from "@/lib/owner-hours/policy";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function HoursPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireHoursIdentity();
  const query = await searchParams;
  if (!Object.keys(query).length) {
    const shops = await hoursShops();
    return (
      <HoursShell>
        {!shops.length && <p>{copy.unavailable}</p>}
        <form action="/dashboard/hours" method="get" className="auth-form">
          <div className="auth-field">
            <label htmlFor="hours-shop">{copy.select}</label>
            <select id="hours-shop" name="shop" defaultValue="" required>
              <option value="" disabled>
                {copy.select}
              </option>
              {shops.map((s) => (
                <option key={s.shop_id} value={s.shop_id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <button className="auth-button">{copy.choose}</button>
        </form>
      </HoursShell>
    );
  }
  const parsed = editorQuery.safeParse(query);
  const data = parsed.success ? await loadWeek(parsed.data.shop) : null;
  if (!data)
    return (
      <HoursShell>
        <p role="alert">{copy.unavailable}</p>
      </HoursShell>
    );
  return (
    <HoursShell context={data.context}>
      <WeeklyForm
        key={`${data.context.shop_id}:${data.weekly_hours.version}`}
        context={data.context}
        week={data.weekly_hours}
        {...await getFormContext()}
      />
    </HoursShell>
  );
}
