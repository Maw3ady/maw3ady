import {
  CatalogEditor,
  type Query,
} from "@/components/booking-catalog/catalog-pages";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function NewResourcePage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  return <CatalogEditor kind="resource" query={await searchParams} />;
}
