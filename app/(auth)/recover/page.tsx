import Link from "next/link";

import { CodeForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext, getPendingEmail } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";

export default async function RecoverPage() {
  const { csrfToken } = await getFormContext();
  const email = await getPendingEmail("recovery");
  return (
    <AuthShell {...authCopy.recover}>
      <CodeForm csrfToken={csrfToken} email={email} recovery />
      <p className="auth-footer">
        <Link href="/forgot-password">{authCopy.recover.newCode}</Link>
      </p>
      <p className="auth-footer">
        <Link href="/login">{authCopy.navigation.backToLogin}</Link>
      </p>
    </AuthShell>
  );
}
