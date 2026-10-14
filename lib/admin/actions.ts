"use server";

import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { authConfig, cookieName } from "@/lib/auth/config";
import { formFields, validCsrf } from "@/lib/auth/policy";
import { permitAttempt } from "@/lib/auth/runtime";
import { adminIdentity } from "./server";
import { mfaInput, permittedFactor, type MfaResult } from "./policy";

export async function adminMfaAction(form: FormData): Promise<MfaResult> {
  try {
    // Next Server Actions are POST-only; this check is independent of middleware.
    const fields = formFields(form, [
      "csrfToken",
      "operation",
      "factorId",
      "code",
    ]);
    if (!fields) return { status: "error", code: "invalid" };
    const config = authConfig();
    if (
      !validCsrf(
        (await headers()).get("origin"),
        config.origin,
        fields.csrfToken,
        (await cookies()).get(cookieName("csrf", config.secure))?.value,
      )
    )
      return { status: "error", code: "csrf" };
    delete fields.csrfToken;
    const parsed = mfaInput.safeParse(fields);
    if (!parsed.success) return { status: "error", code: "invalid" };
    const identity = await adminIdentity(true);
    if (!identity) return { status: "error", code: "denied" };
    if (!permitAttempt("admin-mfa", identity.user.id, 10, 600_000))
      return { status: "error", code: "rate" };
    const { client } = identity;
    const { data: claims, error: claimsError } = await client.auth.getClaims();
    if (claimsError || claims?.claims.sub !== identity.user.id)
      return { status: "error", code: "denied" };
    const aal = claims.claims.aal;
    // getUser is a live provider request; never use cached list/state from the UI.
    const { data, error } = await client.auth.mfa.listFactors();
    if (error) return { status: "error", code: "unavailable" };
    const input = parsed.data;
    if (input.operation === "enroll") {
      if (
        identity.access !== "setup" ||
        aal !== "aal1" ||
        data.all.some((f) => f.status === "verified")
      )
        return { status: "error", code: "denied" };
      // Retain abandoned factors. Never race provider verification with removal.
      if (data.all.length >= 3) return { status: "error", code: "capacity" };
      const enrollment = await client.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `Maw3ady admin ${randomUUID()}`,
        issuer: "Maw3ady",
      });
      if (enrollment.error) return { status: "error", code: "unavailable" };
      // Revocation after provider work suppresses the sensitive response.
      if ((await adminIdentity(true))?.access !== "setup")
        return { status: "error", code: "denied" };
      return {
        status: "enrolled",
        factorId: enrollment.data.id,
        qr: enrollment.data.totp.qr_code,
        secret: enrollment.data.totp.secret,
      };
    }
    if (!permittedFactor(input.factorId, data.all, aal))
      return { status: "error", code: "denied" };
    // Challenge IDs never come from the browser; the provider binds the new
    // challenge to this caller's factor. Neither codes nor provider errors log.
    const challenge = await client.auth.mfa.challenge({
      factorId: input.factorId,
    });
    if (challenge.error) return { status: "error", code: "code" };
    const verification = await client.auth.mfa.verify({
      factorId: input.factorId,
      challengeId: challenge.data.id,
      code: input.code,
    });
    if (verification.error) return { status: "error", code: "code" };
    // verify writes the upgraded session through the existing cookie adapter.
    const checked = await adminIdentity(true);
    if (!checked || checked.access !== "ready")
      return { status: "error", code: "denied" };
    const landing = await checked.client.rpc("admin_landing");
    return !landing.error && landing.data?.authorized === true
      ? { status: "ready" }
      : { status: "error", code: "denied" };
  } catch {
    return { status: "error", code: "unavailable" };
  }
}
