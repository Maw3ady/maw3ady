import { ResetPasswordForm } from "@/components/auth/account-forms";
import { AuthShell } from "@/components/auth/auth-shell";
import { getFormContext, requireRecovery } from "@/lib/auth/server";
import { authCopy } from "@/lib/i18n/auth";

export default async function ResetPasswordPage() {
  await requireRecovery();
  const { csrfToken } = await getFormContext();
  return (
    <AuthShell {...authCopy.reset}>
      <ResetPasswordForm csrfToken={csrfToken} />
    </AuthShell>
  );
}
