import { CatalogShell } from "@/components/services/catalog-shell";
import { ServiceForm } from "@/components/services/service-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireServiceIdentity,
  loadServiceCatalog,
} from "@/lib/services/server";
import { serviceCopy as copy } from "@/lib/i18n/services";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function NewServicePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireServiceIdentity();
  const query = await searchParams;
  const catalog =
    Object.keys(query).length === 1
      ? await loadServiceCatalog({ shop_id: query.shop, page_size: 1 })
      : null;
  if (!catalog)
    return (
      <CatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </CatalogShell>
    );
  return (
    <CatalogShell context={catalog.context}>
      {catalog.context.access.can_write && (
        <ServiceForm context={catalog.context} {...await getFormContext()} />
      )}
    </CatalogShell>
  );
}
