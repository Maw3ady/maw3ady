import {
  CatalogList,
  type Query,
} from "@/components/booking-catalog/catalog-pages";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <CatalogList kind="resource" query={await searchParams} />;
}
