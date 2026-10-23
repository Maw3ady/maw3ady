import { HoursShell } from "@/components/owner-hours/hours-shell";
import { ClosureForm } from "@/components/owner-hours/closure-form";
import { getFormContext } from "@/lib/auth/server";
import { loadClosure, requireHoursIdentity } from "@/lib/owner-hours/server";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";
import { editorQuery } from "@/lib/owner-hours/policy";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ClosurePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireHoursIdentity();
  const query = await searchParams;
  const parsed = editorQuery.safeParse(query);
  const data = parsed.success
    ? await loadClosure(parsed.data.shop, (await params).id)
    : null;
  if (!data)
    return (
      <HoursShell>
        <p role="alert">{copy.unavailable}</p>
      </HoursShell>
    );
  return (
    <HoursShell context={data.context}>
      <ClosureForm
        key={`${data.closure.closure_id}:${data.closure.version}`}
        context={data.context}
        closure={data.closure}
        {...await getFormContext()}
      />
    </HoursShell>
  );
}
