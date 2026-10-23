import { CatalogShell } from "@/components/owner-staff/catalog-shell";
import { StaffForm } from "@/components/owner-staff/staff-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireStaffIdentity,
  loadStaffCatalog,
  loadStaffOptions,
} from "@/lib/owner-staff/server";
import { staffCopy as copy } from "@/lib/i18n/owner-staff";
import { editorQuery } from "@/lib/owner-staff/policy";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function NewStaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaffIdentity();
  const query = editorQuery.safeParse(await searchParams);
  const catalog = query.success
    ? await loadStaffCatalog({ shop_id: query.data.shop, page_size: 1 })
    : null;
  if (!catalog)
    return (
      <CatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </CatalogShell>
    );
  const options = await loadStaffOptions({ shop_id: catalog.context.shop_id });
  return (
    <CatalogShell context={catalog.context}>
      {catalog.context.access.can_write && (
        <StaffForm
          key={catalog.context.shop_id}
          context={catalog.context}
          options={options}
          {...await getFormContext()}
        />
      )}
    </CatalogShell>
  );
}
