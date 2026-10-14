import Link from "next/link";
import { redirect } from "next/navigation";
import { MfaForm } from "@/components/admin/mfa-form";
import { adminIdentity } from "@/lib/admin/server";
import { getFormContext } from "@/lib/auth/server";
import { adminCopy as copy } from "@/lib/i18n/admin";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminMfaPage() {
  const identity = await adminIdentity().catch(() => null);
  if (!identity) redirect("/admin");
  if (identity.access === "ready") redirect("/admin");
  const { data, error } = await identity.client.auth.mfa.listFactors();
  if (error) throw new Error(copy.errors.unavailable);
  const { csrfToken } = await getFormContext();
  // Only own factor IDs/status. No secret is fetched or rendered by a GET.
  const factors = data.all
    .filter((f) => f.factor_type === "totp")
    .map((f) => ({ id: f.id, status: f.status }));
  return (
    <main id="main-content" className="account-main" tabIndex={-1}>
      <section
        className="account-card"
        style={{ maxWidth: "36rem", marginInline: "auto" }}
      >
        <h1>{identity.access === "setup" ? copy.setup : copy.challenge}</h1>
        <p>{copy.description}</p>
        <MfaForm csrfToken={csrfToken} factors={factors} />
        <Link href="/account">{copy.account}</Link>
      </section>
    </main>
  );
}
