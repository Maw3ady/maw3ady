import { ScheduleShell } from "@/components/owner-staff-schedules/schedule-shell";
import { TimeOffForm } from "@/components/owner-staff-schedules/time-off-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireScheduleIdentity,
  loadTimeOff,
} from "@/lib/owner-staff-schedules/server";
import { editorQuery } from "@/lib/owner-staff-schedules/policy";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function TimeOffPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; timeOffId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireScheduleIdentity();
  const query = editorQuery.safeParse(await searchParams);
  const path = await params;
  const data = query.success
    ? await loadTimeOff(query.data.shop, path.id, path.timeOffId)
    : null;
  if (!data)
    return (
      <ScheduleShell>
        <p role="alert">{copy.unavailable}</p>
      </ScheduleShell>
    );
  return (
    <ScheduleShell context={data.context}>
      <TimeOffForm
        key={`${data.context.shop_id}:${data.context.staff.staff_id}:${data.time_off.time_off_id}:${data.time_off.version}`}
        context={data.context}
        timeOff={data.time_off}
        {...await getFormContext()}
      />
    </ScheduleShell>
  );
}
