import Link from "next/link";
import { redirect } from "next/navigation";
import { adminIdentity, adminLanding } from "@/lib/admin/server";
import { adminCopy as copy } from "@/lib/i18n/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminPage() {
  const identity = await adminIdentity().catch(() => null);
  if (identity && identity.access !== "ready") redirect("/admin/mfa");
  const allowed = identity?.access === "ready" && (await adminLanding());
  return (
    <main id="main-content" className="account-main" tabIndex={-1}>
      <section className="account-card">
        <h1>{allowed ? copy.ready : copy.denied}</h1>
        {allowed && <p>{copy.boundary}</p>}
        <nav className="shop-links">
          <Link href="/account">{copy.account}</Link>
          {!allowed && <Link href="/login?returnTo=/admin">{copy.login}</Link>}
        </nav>
      </section>
    </main>
  );
}
