import { ScheduleShell } from "@/components/owner-staff-schedules/schedule-shell";
import { WeeklyForm } from "@/components/owner-staff-schedules/weekly-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireScheduleIdentity,
  loadWeek,
} from "@/lib/owner-staff-schedules/server";
import { editorQuery } from "@/lib/owner-staff-schedules/policy";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function StaffHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireScheduleIdentity();
  const query = editorQuery.safeParse(await searchParams);
  const data = query.success
    ? await loadWeek(query.data.shop, (await params).id)
    : null;
  if (!data)
    return (
      <ScheduleShell>
        <p role="alert">{copy.unavailable}</p>
      </ScheduleShell>
    );
  return (
    <ScheduleShell context={data.context}>
      <WeeklyForm
        key={`${data.context.shop_id}:${data.context.staff.staff_id}:${data.weekly_hours.version}`}
        context={data.context}
        week={data.weekly_hours}
        {...await getFormContext()}
      />
    </ScheduleShell>
  );
}
