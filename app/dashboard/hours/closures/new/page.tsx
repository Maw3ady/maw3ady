import { HoursShell } from "@/components/owner-hours/hours-shell";
import { ClosureForm } from "@/components/owner-hours/closure-form";
import { getFormContext } from "@/lib/auth/server";
import { loadWeek, requireHoursIdentity } from "@/lib/owner-hours/server";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";
import { editorQuery } from "@/lib/owner-hours/policy";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function NewClosurePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireHoursIdentity();
  const query = await searchParams;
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
      <ClosureForm
        key={data.context.shop_id}
        context={data.context}
        {...await getFormContext()}
      />
    </HoursShell>
  );
}
