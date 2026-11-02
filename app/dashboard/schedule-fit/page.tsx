import Link from "next/link";
import { getFormContext } from "@/lib/auth/server";
import { requireStaffIdentity, staffShops } from "@/lib/owner-staff/server";
import { previewToday } from "@/lib/availability/calendar";
import { previewCopy as copy } from "@/lib/i18n/availability";
import { ScheduleFitPreview } from "@/components/availability/preview";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function ScheduleFitPage({
  searchParams,
}: {
  searchParams: Promise<{ shop?: string }>;
}) {
  await requireStaffIdentity();
  const shops = await staffShops(),
    { csrfToken } = await getFormContext(),
    query = await searchParams;
  const allowed =
    Object.keys(query).every((k) => k === "shop") &&
    (!query.shop || shops.some((s) => s.shop_id === query.shop));
  let date = "";
  try {
    date = previewToday(new Date());
  } catch {
    /* Conversion is never guessed. */
  }
  return (
    <div className="account-shell">
      <header className="account-navigation">
        <Link href="/dashboard">{copy.dashboard}</Link>
        <Link href="/account">{copy.account}</Link>
      </header>
      <main id="main-content" className="account-main" tabIndex={-1}>
        <header className="auth-heading">
          <p className="auth-eyebrow">Maw3ady</p>
          <h1>{copy.title}</h1>
          <p>{copy.boundary}</p>
          <p>{copy.baseOnly}</p>
        </header>
        {!shops.length || !allowed ? (
          <p role="alert">{copy.errors.preview_denied}</p>
        ) : !date ? (
          <p role="alert">{copy.errors.timezone_unavailable}</p>
        ) : (
          <ScheduleFitPreview
            key={`${query.shop ?? "select"}:${csrfToken}`}
            shops={shops}
            csrfToken={csrfToken}
            initialDate={date}
            initialShop={query.shop}
          />
        )}
      </main>
    </div>
  );
}
