import { CatalogShell } from "@/components/services/catalog-shell";
import { ServiceForm } from "@/components/services/service-form";
import { getFormContext } from "@/lib/auth/server";
import {
  requireServiceIdentity,
  loadServiceDetail,
} from "@/lib/services/server";
import { serviceCopy as copy } from "@/lib/i18n/services";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ServiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireServiceIdentity();
  const query = await searchParams;
  const detail =
    Object.keys(query).length === 1
      ? await loadServiceDetail({
          shop_id: query.shop,
          service_id: (await params).id,
        })
      : null;
  if (!detail)
    return (
      <CatalogShell>
        <p role="alert">{copy.unavailable}</p>
      </CatalogShell>
    );
  return (
    <CatalogShell context={detail.context}>
      <ServiceForm
        key={`${detail.service.service_id}:${detail.service.version}`}
        context={detail.context}
        service={detail.service}
        {...await getFormContext()}
      />
    </CatalogShell>
  );
}
