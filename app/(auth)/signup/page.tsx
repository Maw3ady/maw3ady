import Link from "next/link";

import { SignupForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";

export default async function SignupPage() {
  const { csrfToken } = await getFormContext();
  return (
    <AuthShell {...authCopy.signup}>
      <SignupForm csrfToken={csrfToken} />
      <p className="auth-footer">
        {authCopy.signup.footer}{" "}
        <Link href="/login">{authCopy.navigation.login}</Link>
      </p>
    </AuthShell>
  );
}
