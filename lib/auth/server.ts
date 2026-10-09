import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { authConfig, cookieName, cookieSettings } from "./config";
import { authClient } from "./client";
import type { AuthCookieKind } from "./contracts";
import { hasGrant } from "./runtime";

export async function serverAuth(
  kind: AuthCookieKind = "session",
  writable = false,
) {
  const config = authConfig();
  const jar = await cookies();
  const client = authClient(config, kind, {
    getAll: () => jar.getAll(),
    setAll: (updates) => {
      if (!writable)
        throw new Error("Session refresh requires a writable request");
      for (const { name, value, options } of updates)
        jar.set(name, value, { ...options, ...cookieSettings(config.secure) });
    },
  });
  return { client, config, jar };
}

export async function getFormContext() {
  const config = authConfig();
  return {
    csrfToken:
      (await cookies()).get(cookieName("csrf", config.secure))?.value ?? "",
  };
}

type SignedState = {
  purpose: string;
  expires: number;
  email?: string;
  userId?: string;
  sessionId?: string;
  nonce?: string;
};

export function sealState(value: SignedState, secret: string): string {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
}

export function openState(
  value: string | undefined,
  purpose: string,
  secret: string,
): SignedState | null {
  try {
    if (!value || value.length > 2048) return null;
    const [payload, supplied, extra] = value.split(".");
    if (extra || !payload || !supplied) return null;
    const expected = createHmac("sha256", secret).update(payload).digest();
    const actual = Buffer.from(supplied, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return null;
    const state = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as SignedState;
    if (
      state.purpose !== purpose ||
      !Number.isFinite(state.expires) ||
      state.expires <= Date.now()
    )
      return null;
    return state;
  } catch {
    return null;
  }
}

export async function setPendingEmail(
  kind: "signup" | "recovery",
  email: string,
) {
  const config = authConfig();
  (await cookies()).set(
    cookieName(`pending-${kind}`, config.secure),
    sealState(
      { purpose: kind, email, expires: Date.now() + 600_000 },
      config.secret,
    ),
    { ...cookieSettings(config.secure), maxAge: 600 },
  );
}

export async function getPendingEmail(kind: "signup" | "recovery") {
  const config = authConfig();
  const state = openState(
    (await cookies()).get(cookieName(`pending-${kind}`, config.secure))?.value,
    kind,
    config.secret,
  );
  return typeof state?.email === "string" ? state.email : null;
}

export async function clearAuthCookies(kind: AuthCookieKind) {
  const config = authConfig();
  const jar = await cookies();
  const base = cookieName(kind, config.secure);
  for (const item of jar.getAll())
    if (
      item.name === base ||
      item.name.startsWith(`${base}.`) ||
      item.name === `${base}-code-verifier`
    )
      jar.set(item.name, "", { ...cookieSettings(config.secure), maxAge: 0 });
  if (kind === "recovery")
    jar.set(cookieName("recovery-grant", config.secure), "", {
      ...cookieSettings(config.secure),
      maxAge: 0,
    });
}

export async function verifiedIdentity(
  kind: AuthCookieKind = "session",
  writable = false,
) {
  const context = await serverAuth(kind, writable);
  const { data, error } = await context.client.auth.getUser();
  if (
    error ||
    !data.user?.id ||
    !data.user.email ||
    !data.user.email_confirmed_at
  )
    return null;
  return { ...context, user: data.user };
}

export async function requireAccount() {
  let identity;
  try {
    identity = await verifiedIdentity();
  } catch {
    redirect("/login");
  }
  if (!identity) redirect("/login");
  const { data: profile, error } = await identity.client
    .from("user_profiles")
    .select("full_name, preferred_language")
    .eq("user_id", identity.user.id)
    .single();
  if (error || !profile)
    throw new Error("Your account could not be loaded. Please try again.");
  return {
    user: { id: identity.user.id, email: identity.user.email! },
    profile,
  };
}

export async function recoveryIdentity(writable = false) {
  const context = await verifiedIdentity("recovery", writable);
  if (!context) return null;
  const state = openState(
    context.jar.get(cookieName("recovery-grant", context.config.secure))?.value,
    "password-recovery",
    context.config.secret,
  );
  if (
    !state?.sessionId ||
    state.userId !== context.user.id ||
    !state.nonce ||
    !hasGrant(state.nonce)
  )
    return null;
  const { data, error } = await context.client.auth.getClaims();
  if (
    error ||
    !data ||
    data.claims.sub !== context.user.id ||
    data.claims.session_id !== state.sessionId
  )
    return null;
  return { ...context, grant: state };
}

export async function requireRecovery() {
  try {
    if (await recoveryIdentity()) return;
  } catch {
    /* fail closed */
  }
  redirect("/forgot-password");
}
