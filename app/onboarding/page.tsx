import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { OnboardingWizard } from "@/components/shops/onboarding-wizard";
import { getFormContext } from "@/lib/auth/server";
import { loadOnboardingCatalog } from "@/lib/shops/server";
import { shopCopy as copy } from "@/lib/i18n/shops";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export default async function OnboardingPage() {
  const catalog = await loadOnboardingCatalog();
  const { csrfToken } = await getFormContext();
  return (
    <AuthShell
      eyebrow={copy.eyebrow}
      title={copy.title}
      description={copy.description}
    >
      {catalog?.length ? (
        <OnboardingWizard catalog={catalog} csrfToken={csrfToken} />
      ) : (
        <p className="auth-notice" role="status">
          {copy.unavailable}
        </p>
      )}
      <nav className="shop-links">
        <Link href="/account">{copy.account}</Link>
        <Link href="/dashboard">{copy.applications}</Link>
      </nav>
    </AuthShell>
  );
}
