import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";

export default async function ForgotPasswordPage() {
  const { csrfToken } = await getFormContext();
  return (
    <AuthShell {...authCopy.forgot}>
      <ForgotPasswordForm csrfToken={csrfToken} />
      <p className="auth-footer">
        {authCopy.forgot.haveCode}{" "}
        <Link href="/recover">{authCopy.forgot.enterCode}</Link>
      </p>
      <p className="auth-footer">
        <Link href="/login">{authCopy.navigation.backToLogin}</Link>
      </p>
    </AuthShell>
  );
}
