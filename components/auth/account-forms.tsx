"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";

import {
  confirmAction,
  forgotPasswordAction,
  loginAction,
  logoutAction,
  resendAction,
  resetPasswordAction,
  signupAction,
  updateProfileAction,
  verifyRecoveryAction,
} from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/contracts";
import { authCopy } from "@/lib/i18n/auth";

type FormAction = (
  previous: AuthFormState,
  formData: FormData,
) => Promise<AuthFormState>;

interface ActionFormProps {
  action: FormAction;
  csrfToken: string;
  name: string;
  submit: string;
  secondary?: boolean;
  children?: (state: AuthFormState) => ReactNode;
}

function ActionForm({
  action,
  csrfToken,
  name,
  submit,
  secondary,
  children,
}: ActionFormProps) {
  const [state, formAction, pending] = useActionState(action, {
    status: "idle",
  });
  const notice = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.status !== "idle") notice.current?.focus();
  }, [state]);
  useEffect(() => {
    const element = form.current;
    if (name !== "profile" || !element) return;
    // React suppresses synthetic events during its commit-time form reset, so
    // onReset cannot cancel that reset. A native listener preserves the edited
    // controlled profile fields, including the select's newly saved value.
    // Password/OTP forms retain their normal native completion clearing.
    const preserveProfile = (event: Event) => event.preventDefault();
    element.addEventListener("reset", preserveProfile);
    return () => element.removeEventListener("reset", preserveProfile);
  }, [name]);

  return (
    <form
      ref={form}
      action={formAction}
      className="auth-form"
      aria-label={name}
      aria-busy={pending}
      noValidate
    >
      <input type="hidden" name="csrfToken" value={csrfToken} />
      {state.status !== "idle" && (
        <div
          ref={notice}
          tabIndex={-1}
          className={`auth-notice auth-notice-${state.status}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          <p className="auth-notice-heading">
            {state.status === "error"
              ? authCopy.form.errorHeading
              : authCopy.form.successHeading}
          </p>
          {state.message && <p>{state.message}</p>}
          {state.fieldErrors && (
            <ul>
              {Object.entries(state.fieldErrors).map(([field, message]) => (
                <li key={field}>
                  <a href={`#${name}-${field}`}>{message}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {children?.(state)}
      <button
        className={`auth-button${secondary ? " auth-button-secondary" : ""}`}
        type="submit"
        disabled={pending}
      >
        {pending ? authCopy.form.working : submit}
      </button>
    </form>
  );
}

interface FieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "name" | "defaultValue"
> {
  name: string;
  form: string;
  label: string;
  hint?: string;
  error?: string;
  defaultValue?: string;
}

function Field({
  name,
  form,
  label,
  hint,
  error,
  defaultValue = "",
  ...input
}: FieldProps) {
  const [value, setValue] = useState(defaultValue);
  // Passwords and one-time codes stay in the native input only. React must not
  // mirror them into serialized value attributes or retain them after a submit.
  const sensitive =
    input.type === "password" || input.autoComplete === "one-time-code";
  const id = `${form}-${name}`;
  const descriptions = [
    hint ? `${id}-hint` : null,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...input}
        id={id}
        name={name}
        {...(sensitive
          ? { defaultValue: "" }
          : {
              value,
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                setValue(event.target.value),
            })}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={descriptions || undefined}
      />
      {hint && (
        <p id={`${id}-hint`} className="auth-field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="auth-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

const emailProps = {
  type: "email",
  autoComplete: "email",
  maxLength: 254,
  autoCapitalize: "none",
  spellCheck: false,
} as const;

export function SignupForm({ csrfToken }: { csrfToken: string }) {
  return (
    <ActionForm
      action={signupAction}
      csrfToken={csrfToken}
      name="signup"
      submit={authCopy.signup.submit}
    >
      {(state) => (
        <>
          <p className="auth-field-hint">{authCopy.form.requiredHint}</p>
          <input type="hidden" name="returnTo" value="/account" />
          <Field
            form="signup"
            name="full_name"
            label={authCopy.fields.fullName}
            autoComplete="name"
            maxLength={100}
            hint={authCopy.fields.nameHint}
            error={state.fieldErrors?.full_name}
          />
          <Field
            form="signup"
            name="email"
            label={authCopy.fields.email}
            {...emailProps}
            error={state.fieldErrors?.email}
          />
          <Field
            form="signup"
            name="password"
            label={authCopy.fields.password}
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            hint={authCopy.fields.passwordHint}
            error={state.fieldErrors?.password}
          />
          <p className="auth-field-hint">{authCopy.signup.note}</p>
        </>
      )}
    </ActionForm>
  );
}

export function LoginForm({
  csrfToken,
  returnTo,
}: {
  csrfToken: string;
  returnTo: string;
}) {
  return (
    <ActionForm
      action={loginAction}
      csrfToken={csrfToken}
      name="login"
      submit={authCopy.login.submit}
    >
      {(state) => (
        <>
          <input type="hidden" name="returnTo" value={returnTo} />
          <Field
            form="login"
            name="email"
            label={authCopy.fields.email}
            {...emailProps}
            error={state.fieldErrors?.email}
          />
          <Field
            form="login"
            name="password"
            label={authCopy.fields.password}
            type="password"
            autoComplete="current-password"
            maxLength={128}
            error={state.fieldErrors?.password}
          />
          <Link
            className="auth-text-link auth-inline-link"
            href="/forgot-password"
          >
            {authCopy.navigation.forgotPassword}
          </Link>
        </>
      )}
    </ActionForm>
  );
}

export function CodeForm({
  csrfToken,
  email,
  recovery = false,
}: {
  csrfToken: string;
  email: string | null;
  recovery?: boolean;
}) {
  const name = recovery ? "recover" : "verify";
  return (
    <ActionForm
      action={recovery ? verifyRecoveryAction : confirmAction}
      csrfToken={csrfToken}
      name={name}
      submit={recovery ? authCopy.recover.submit : authCopy.verify.submit}
    >
      {(state) => (
        <>
          <Field
            form={name}
            name="email"
            label={authCopy.fields.email}
            {...emailProps}
            defaultValue={email ?? ""}
            error={state.fieldErrors?.email}
          />
          <Field
            form={name}
            name="code"
            label={authCopy.fields.code}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            minLength={6}
            maxLength={6}
            hint={authCopy.fields.codeHint}
            error={state.fieldErrors?.code}
          />
        </>
      )}
    </ActionForm>
  );
}

export function ResendForm({
  csrfToken,
  email,
}: {
  csrfToken: string;
  email: string | null;
}) {
  return (
    <ActionForm
      action={resendAction}
      csrfToken={csrfToken}
      name="resend"
      submit={authCopy.verify.resendSubmit}
      secondary
    >
      {(state) => (
        <Field
          form="resend"
          name="email"
          label={authCopy.fields.email}
          {...emailProps}
          defaultValue={email ?? ""}
          error={state.fieldErrors?.email}
        />
      )}
    </ActionForm>
  );
}

export function ForgotPasswordForm({ csrfToken }: { csrfToken: string }) {
  return (
    <ActionForm
      action={forgotPasswordAction}
      csrfToken={csrfToken}
      name="forgot"
      submit={authCopy.forgot.submit}
    >
      {(state) => (
        <Field
          form="forgot"
          name="email"
          label={authCopy.fields.email}
          {...emailProps}
          error={state.fieldErrors?.email}
        />
      )}
    </ActionForm>
  );
}

export function ResetPasswordForm({ csrfToken }: { csrfToken: string }) {
  return (
    <ActionForm
      action={resetPasswordAction}
      csrfToken={csrfToken}
      name="reset"
      submit={authCopy.reset.submit}
    >
      {(state) => (
        <>
          <Field
            form="reset"
            name="password"
            label={authCopy.fields.newPassword}
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            hint={authCopy.fields.passwordHint}
            error={state.fieldErrors?.password}
          />
          <Field
            form="reset"
            name="confirmPassword"
            label={authCopy.fields.confirmPassword}
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            error={state.fieldErrors?.confirmPassword}
          />
        </>
      )}
    </ActionForm>
  );
}

function LanguageField({
  initial,
  error,
}: {
  initial: string;
  error?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="auth-field">
      <label htmlFor="profile-preferred_language">
        {authCopy.fields.language}
      </label>
      <select
        id="profile-preferred_language"
        name="preferred_language"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={`profile-preferred_language-hint${error ? " profile-preferred_language-error" : ""}`}
      >
        {Object.entries(authCopy.languages).map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
      <p id="profile-preferred_language-hint" className="auth-field-hint">
        {authCopy.fields.languageHint}
      </p>
      {error && (
        <p id="profile-preferred_language-error" className="auth-field-error">
          {error}
        </p>
      )}
    </div>
  );
}

export function ProfileForm({
  csrfToken,
  fullName,
  preferredLanguage,
}: {
  csrfToken: string;
  fullName: string | null;
  preferredLanguage: string;
}) {
  return (
    <ActionForm
      action={updateProfileAction}
      csrfToken={csrfToken}
      name="profile"
      submit={authCopy.account.submit}
    >
      {(state) => (
        <>
          <Field
            form="profile"
            name="full_name"
            label={authCopy.fields.fullName}
            defaultValue={fullName ?? ""}
            autoComplete="name"
            maxLength={100}
            hint={authCopy.fields.nameHint}
            error={state.fieldErrors?.full_name}
          />
          <LanguageField
            initial={preferredLanguage}
            error={state.fieldErrors?.preferred_language}
          />
        </>
      )}
    </ActionForm>
  );
}

export function LogoutForm({ csrfToken }: { csrfToken: string }) {
  return (
    <ActionForm
      action={logoutAction}
      csrfToken={csrfToken}
      name="logout"
      submit={authCopy.account.logout}
      secondary
    />
  );
}
