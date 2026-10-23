import Link from "next/link";
import { CatalogShell } from "@/components/owner-staff/catalog-shell";
import { schedulesCopy } from "@/lib/i18n/owner-staff-schedules";
import { StaffForm } from "@/components/owner-staff/staff-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireStaffIdentity,
  loadStaffDetail,
  loadStaffOptions,
} from "@/lib/owner-staff/server";
import { staffCopy as copy } from "@/lib/i18n/owner-staff";
import { editorQuery } from "@/lib/owner-staff/policy";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function StaffDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaffIdentity();
  const query = editorQuery.safeParse(await searchParams);
  const detail = query.success
    ? await loadStaffDetail({
        shop_id: query.data.shop,
        staff_id: (await params).id,
      })
    : null;
  if (!detail)
    return (
      <CatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </CatalogShell>
    );
  const options = await loadStaffOptions({ shop_id: detail.context.shop_id });
  return (
    <CatalogShell context={detail.context}>
      <nav className="shop-links">
        <Link
          href={`/dashboard/staff/${detail.staff.staff_id}/hours?shop=${detail.context.shop_id}`}
        >
          {schedulesCopy.weekly}
        </Link>
        <Link
          href={`/dashboard/staff/${detail.staff.staff_id}/time-off?shop=${detail.context.shop_id}`}
        >
          {schedulesCopy.timeOff}
        </Link>
      </nav>
      <StaffForm
        key={`${detail.staff.staff_id}:${detail.staff.version}`}
        context={detail.context}
        staff={detail.staff}
        options={options}
        {...await getFormContext()}
      />
    </CatalogShell>
  );
}
