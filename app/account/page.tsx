import Link from "next/link";

import { LogoutForm, ProfileForm } from "@/components/auth/account-forms";
import { getFormContext, requireAccount } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";
import { en } from "@/lib/i18n/en";
import { shopCopy } from "@/lib/i18n/shops";
import { adminIdentity } from "@/lib/admin/server";
import { adminCopy } from "@/lib/i18n/admin";
import { bookingCopy } from "@/lib/i18n/booking";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AccountPage() {
  const { user, profile } = await requireAccount();
  const { csrfToken } = await getFormContext();
  const admin = await adminIdentity().catch(() => null);
  return (
    <div className="account-shell">
      <header className="account-navigation">
        <Link
          href="/"
          className="auth-wordmark"
          aria-label={authCopy.navigation.home}
        >
          {en.brand.name}
          <span aria-hidden="true">.</span>
        </Link>
        <span className="account-navigation-current">
          {authCopy.navigation.account}
        </span>
      </header>
      <main id="main-content" className="account-main" tabIndex={-1}>
        <header className="auth-heading account-heading">
          <p className="auth-eyebrow">{authCopy.account.eyebrow}</p>
          <h1>{authCopy.account.title}</h1>
          <p>{authCopy.account.description}</p>
        </header>
        <div className="account-grid">
          <section className="account-card">
            <h2>{bookingCopy.bookings}</h2>
            <Link href="/account/bookings">{bookingCopy.bookings}</Link>
          </section>
          <section
            className="account-card account-profile"
            aria-labelledby="profile-title"
          >
            <h2 id="profile-title">{authCopy.account.profileTitle}</h2>
            <p className="account-card-description">
              {authCopy.account.profileDescription}
            </p>
            <ProfileForm
              csrfToken={csrfToken}
              fullName={profile.full_name}
              preferredLanguage={profile.preferred_language}
            />
          </section>
          <div className="account-sidebar">
            {admin && (
              <section className="account-card">
                <Link href="/admin">{adminCopy.entry}</Link>
              </section>
            )}
            <section className="account-card">
              <h2>{shopCopy.applications}</h2>
              <nav className="shop-links">
                <Link href="/onboarding">{shopCopy.title}</Link>
                <Link href="/dashboard">{shopCopy.applications}</Link>
              </nav>
            </section>
            <section
              className="account-card account-email"
              aria-labelledby="email-title"
            >
              <h2 id="email-title">{authCopy.account.emailTitle}</h2>
              <p className="account-email-address">{user.email}</p>
              <span className="account-verified">
                {authCopy.account.emailVerified}
              </span>
              <p className="auth-field-hint">{authCopy.account.emailHint}</p>
            </section>
            <section className="account-card" aria-labelledby="security-title">
              <h2 id="security-title">{authCopy.account.securityTitle}</h2>
              <p className="account-card-description">
                {authCopy.account.securityDescription}
              </p>
              <Link href="/forgot-password" className="auth-text-link">
                {authCopy.account.resetLink}
              </Link>
            </section>
            <section
              className="account-card account-logout"
              aria-labelledby="logout-title"
            >
              <h2 id="logout-title">{authCopy.account.logoutTitle}</h2>
              <p className="account-card-description">
                {authCopy.account.logoutDescription}
              </p>
              <LogoutForm csrfToken={csrfToken} />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
