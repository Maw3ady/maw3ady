import {
  ResourcePeriods,
  type Query,
} from "@/components/booking-catalog/catalog-pages";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ResourcePeriodsPage({
  searchParams,
  params,
}: {
  searchParams: Promise<Query>;
  params: Promise<{ id: string }>;
}) {
  return <ResourcePeriods query={await searchParams} id={(await params).id} />;
}
