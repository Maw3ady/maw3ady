import Link from "next/link";

import { LoginForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext } from "@/lib/auth/server";
import { localReturnPath } from "@/lib/auth/policy";
import { authCopy } from "@/lib/i18n/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    notice?: string | string[];
    returnTo?: string | string[];
  }>;
}) {
  const { csrfToken } = await getFormContext();
  const { notice, returnTo } = await searchParams;
  const destination = localReturnPath(returnTo) ?? "/account";
  const message =
    notice === "confirmed" || notice === "reset" || notice === "signed-out"
      ? authCopy.login.notices[notice]
      : null;
  return (
    <AuthShell {...authCopy.login}>
      {message && (
        <p
          className="auth-notice auth-notice-success auth-login-notice"
          role="status"
        >
          {message}
        </p>
      )}
      <LoginForm csrfToken={csrfToken} returnTo={destination} />
      <p className="auth-footer">
        {authCopy.login.footer}{" "}
        <Link href="/signup">{authCopy.navigation.signup}</Link>
      </p>
      <p className="auth-footer auth-footer-subtle">
        {authCopy.login.unconfirmed}{" "}
        <Link href="/verify">{authCopy.login.verify}</Link>
      </p>
    </AuthShell>
  );
}
