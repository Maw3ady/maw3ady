"use server";

import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authMessages as messages } from "@/lib/i18n/auth-server";
import type { AuthFormState } from "./contracts";
import { authConfig, cookieName, cookieSettings } from "./config";
import {
  codeSchema,
  emailSchema,
  emailFailure,
  formFields,
  languageSchema,
  localReturnPath,
  nameSchema,
  passwordSchema,
  validCsrf,
} from "./policy";
import {
  clearAuthCookies,
  recoveryIdentity,
  sealState,
  openState,
  serverAuth,
  setPendingEmail,
  verifiedIdentity,
} from "./server";
import { consumeGrant, issueGrant, permitAttempt } from "./runtime";

type Outcome = AuthFormState | { destination: string };
const errorState = (message: string): AuthFormState => ({
  status: "error",
  message,
});

async function endRecoverySession() {
  const { client, config, jar } = await serverAuth("recovery", true);
  const grant = openState(
    jar.get(cookieName("recovery-grant", config.secure))?.value,
    "password-recovery",
    config.secret,
  );
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) return false;
  if (grant?.nonce) consumeGrant(grant.nonce);
  await clearAuthCookies("recovery");
  return true;
}

async function execute<T>(
  form: FormData,
  allowed: string[],
  schema: z.ZodType<T>,
  operation: (input: T) => Promise<Outcome>,
): Promise<AuthFormState> {
  let outcome: Outcome;
  try {
    const config = authConfig();
    const fields = formFields(form, ["csrfToken", ...allowed]);
    if (!fields) return errorState(messages.fields);
    const jar = await cookies();
    if (
      !validCsrf(
        (await headers()).get("origin"),
        config.origin,
        fields.csrfToken,
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      return errorState(messages.csrf);
    delete fields.csrfToken;
    const parsed = schema.safeParse(fields);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const name = String(issue.path[0] ?? "form");
        fieldErrors[name] ??= issue.message;
      }
      return { status: "error", message: messages.invalid, fieldErrors };
    }
    outcome = await operation(parsed.data);
  } catch {
    // No provider response, cookie contents, email, password, code or stack is
    // sent to the browser or logged. Redirect is deliberately outside this catch.
    return errorState(messages.unavailable);
  }
  if ("destination" in outcome) redirect(outcome.destination);
  return outcome;
}

function ephemeralClient() {
  const config = authConfig();
  return createClient(config.supabaseUrl, config.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (input, init) => {
        try {
          return await fetch(input, {
            ...init,
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(12_000),
          });
        } catch {
          throw new Error("Account provider request failed");
        }
      },
    },
  });
}

const signupSchema = z
  .object({
    full_name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    returnTo: z.string().optional(),
  })
  .strict();
export async function signupAction(_previous: AuthFormState, form: FormData) {
  return execute(
    form,
    ["full_name", "email", "password", "returnTo"],
    signupSchema,
    async (input) => {
      if (!localReturnPath(input.returnTo))
        return errorState(messages.redirect);
      if (!permitAttempt("signup-email", input.email, 3, 3600_000, 60_000))
        return errorState(messages.rate);
      const client = ephemeralClient();
      const { error } = await client.auth.signUp({
        email: input.email,
        password: input.password,
        options: { data: { full_name: input.full_name } },
      });
      if (error) return errorState(messages.signup);
      await setPendingEmail("signup", input.email);
      return { destination: "/verify" };
    },
  );
}

const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string()
      .min(1, messages.passwordRequired)
      .max(128, messages.passwordRequired),
    returnTo: z.string().optional(),
  })
  .strict();
export async function loginAction(_previous: AuthFormState, form: FormData) {
  return execute(
    form,
    ["email", "password", "returnTo"],
    loginSchema,
    async (input) => {
      const destination = localReturnPath(input.returnTo);
      if (!destination) return errorState(messages.redirect);
      if (!permitAttempt("login", input.email, 12, 900_000))
        return errorState(messages.rate);
      const { client } = await serverAuth("session", true);
      const { error } = await client.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      if (error) return errorState(messages.login);
      const { data, error: verificationError } = await client.auth.getUser();
      if (verificationError || !data.user?.email_confirmed_at) {
        await client.auth.signOut({ scope: "local" });
        await clearAuthCookies("session");
        return errorState(messages.login);
      }
      return { destination };
    },
  );
}

const emailOnly = z.object({ email: emailSchema }).strict();
export async function resendAction(_previous: AuthFormState, form: FormData) {
  return execute(form, ["email"], emailOnly, async ({ email }) => {
    if (!permitAttempt("signup-email", email, 3, 3600_000, 60_000))
      return errorState(messages.rate);
    const { error } = await ephemeralClient().auth.resend({
      type: "signup",
      email,
    });
    // Keep eligibility/account existence private; transport failures remain errors.
    const failure = emailFailure(error);
    if (failure) return errorState(messages[failure]);
    await setPendingEmail("signup", email);
    return { status: "success", message: messages.sent };
  });
}

const codeInput = z.object({ email: emailSchema, code: codeSchema }).strict();
export async function confirmAction(_previous: AuthFormState, form: FormData) {
  return execute(
    form,
    ["email", "code"],
    codeInput,
    async ({ email, code }) => {
      if (!permitAttempt("confirm", email, 6, 600_000))
        return errorState(messages.rate);
      const client = ephemeralClient();
      const { data, error } = await client.auth.verifyOtp({
        email,
        token: code,
        type: "signup",
      });
      if (error || !data.session || !data.user?.email_confirmed_at)
        return errorState(messages.code);
      // Confirmation proves email ownership; it does not silently log the browser
      // into a new account. Revoke the transient provider confirmation session.
      const { error: signoutError } = await client.auth.signOut({
        scope: "local",
      });
      if (signoutError) return errorState(messages.unavailable);
      return { destination: "/login?notice=confirmed" };
    },
  );
}

export async function forgotPasswordAction(
  _previous: AuthFormState,
  form: FormData,
) {
  return execute(form, ["email"], emailOnly, async ({ email }) => {
    if (!permitAttempt("recovery-email", email, 3, 3600_000, 60_000))
      return errorState(messages.rate);
    const { error } = await ephemeralClient().auth.resetPasswordForEmail(email);
    const failure = emailFailure(error);
    if (failure) return errorState(messages[failure]);
    await setPendingEmail("recovery", email);
    return { destination: "/recover" };
  });
}

export async function verifyRecoveryAction(
  _previous: AuthFormState,
  form: FormData,
) {
  return execute(
    form,
    ["email", "code"],
    codeInput,
    async ({ email, code }) => {
      if (!permitAttempt("verify-recovery", email, 6, 600_000))
        return errorState(messages.rate);
      const { client, config, jar } = await serverAuth("recovery", true);
      const { data, error } = await client.auth.verifyOtp({
        email,
        token: code,
        type: "recovery",
      });
      if (error || !data.session || !data.user?.email_confirmed_at)
        return errorState(messages.code);
      const { data: claims, error: claimsError } =
        await client.auth.getClaims();
      if (
        claimsError ||
        !claims ||
        typeof claims.claims.session_id !== "string" ||
        claims.claims.sub !== data.user.id
      ) {
        await client.auth.signOut({ scope: "local" });
        await clearAuthCookies("recovery");
        return errorState(messages.recovery);
      }
      const nonce = randomBytes(32).toString("hex");
      const expires = Date.now() + 600_000;
      if (!issueGrant(nonce, expires)) {
        await client.auth.signOut({ scope: "local" });
        await clearAuthCookies("recovery");
        return errorState(messages.unavailable);
      }
      jar.set(
        cookieName("recovery-grant", config.secure),
        sealState(
          {
            purpose: "password-recovery",
            userId: data.user.id,
            sessionId: claims.claims.session_id,
            nonce,
            expires,
          },
          config.secret,
        ),
        { ...cookieSettings(config.secure), maxAge: 600 },
      );
      return { destination: "/reset-password" };
    },
  );
}

const resetSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .strict()
  .refine((input) => input.password === input.confirmPassword, {
    message: messages.passwordMatch,
    path: ["confirmPassword"],
  });
export async function resetPasswordAction(
  _previous: AuthFormState,
  form: FormData,
) {
  return execute(
    form,
    ["password", "confirmPassword"],
    resetSchema,
    async ({ password }) => {
      const identity = await recoveryIdentity(true);
      if (!identity) return errorState(messages.recovery);
      // A reset ends any ordinary session in this browser too. Revoke its refresh
      // capability before deleting cookies, without touching other browsers.
      const ordinary = await serverAuth("session", true);
      const { error: ordinarySignoutError } =
        await ordinary.client.auth.signOut({ scope: "local" });
      if (ordinarySignoutError) return errorState(messages.unavailable);
      if (!consumeGrant(identity.grant.nonce!))
        return errorState(messages.recovery);
      const { error } = await identity.client.auth.updateUser({ password });
      if (error) {
        await identity.client.auth.signOut({ scope: "local" });
        await clearAuthCookies("recovery");
        return errorState(messages.password);
      }
      const { error: signoutError } = await identity.client.auth.signOut({
        scope: "local",
      });
      await clearAuthCookies("recovery");
      // The browser must explicitly authenticate with its new password. Do not
      // turn recovery authority into an ordinary application session.
      await clearAuthCookies("session");
      if (signoutError) return errorState(messages.unavailable);
      return { destination: "/login?notice=reset" };
    },
  );
}

const profileSchema = z
  .object({ full_name: nameSchema, preferred_language: languageSchema })
  .strict();
export async function updateProfileAction(
  _previous: AuthFormState,
  form: FormData,
) {
  return execute(
    form,
    ["full_name", "preferred_language"],
    profileSchema,
    async (input) => {
      const identity = await verifiedIdentity("session", true);
      if (!identity) return errorState(messages.unauthorized);
      if (!permitAttempt("profile", identity.user.id, 30, 60_000))
        return errorState(messages.rate);
      const { data, error } = await identity.client
        .from("user_profiles")
        .update({
          full_name: input.full_name,
          preferred_language: input.preferred_language,
        })
        .eq("user_id", identity.user.id)
        .select("full_name, preferred_language")
        .single();
      if (error || !data) return errorState(messages.unavailable);
      revalidatePath("/account");
      return { status: "success", message: messages.profileSaved };
    },
  );
}

export async function logoutAction(_previous: AuthFormState, form: FormData) {
  return execute(form, [], z.object({}).strict(), async () => {
    if (!(await endRecoverySession())) return errorState(messages.signout);
    const { client } = await serverAuth("session", true);
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return errorState(messages.signout);
    await clearAuthCookies("session");
    const config = authConfig();
    const jar = await cookies();
    for (const kind of ["signup", "recovery"])
      jar.set(cookieName(`pending-${kind}`, config.secure), "", {
        ...cookieSettings(config.secure),
        maxAge: 0,
      });
    return { destination: "/login?notice=signed-out" };
  });
}
