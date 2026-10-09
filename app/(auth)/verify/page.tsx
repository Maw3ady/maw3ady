import Link from "next/link";

import { CodeForm, ResendForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext, getPendingEmail } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";

export default async function VerifyPage() {
  const { csrfToken } = await getFormContext();
  const email = await getPendingEmail("signup");
  return (
    <AuthShell {...authCopy.verify}>
      <CodeForm csrfToken={csrfToken} email={email} />
      <section className="auth-resend" aria-labelledby="resend-title">
        <h2 id="resend-title">{authCopy.verify.resendTitle}</h2>
        <p>{authCopy.verify.resendDescription}</p>
        <ResendForm csrfToken={csrfToken} email={email} />
      </section>
      <p className="auth-footer">
        <Link href="/login">{authCopy.navigation.backToLogin}</Link>
      </p>
    </AuthShell>
  );
}
