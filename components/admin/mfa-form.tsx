"use client";

import { useEffect, useRef, useState } from "react";
import { adminMfaAction } from "@/lib/admin/actions";
import type { MfaResult } from "@/lib/admin/policy";
import { adminCopy as copy } from "@/lib/i18n/admin";

export function MfaForm({
  csrfToken,
  factors,
}: {
  csrfToken: string;
  factors: { id: string; status: string }[];
}) {
  const [enrollment, setEnrollment] = useState<Extract<
    MfaResult,
    { status: "enrolled" }
  > | null>(null);
  const [error, setError] = useState<keyof typeof copy.errors | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const hide = () => setEnrollment(null);
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (error) message.current?.focus();
  }, [error]);
  async function submit(form: FormData) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    form.set("csrfToken", csrfToken);
    try {
      const result = await adminMfaAction(form);
      if (result.status === "enrolled") setEnrollment(result);
      else if (result.status === "error") {
        if (result.code !== "code" && result.code !== "invalid")
          setEnrollment(null);
        setError(result.code);
      } else {
        setEnrollment(null);
        // Full navigation discards secret/code state and rechecks authorization.
        window.location.assign("/admin");
      }
    } catch {
      setEnrollment(null);
      setError("unavailable");
    } finally {
      form.delete("code");
      locked.current = false;
      setBusy(false);
    }
  }
  const choices = enrollment
    ? [{ id: enrollment.factorId, status: "unverified" }]
    : factors;
  return (
    <div className="auth-form">
      <p className="auth-field-hint">{copy.warning}</p>
      {error && (
        <p ref={message} role="alert" tabIndex={-1}>
          {copy.errors[error]}
        </p>
      )}
      {enrollment && (
        <section aria-label={copy.setup}>
          {/* Provider image stays a data URL, never a remote image request or HTML injection. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enrollment.qr}
            alt={copy.qr}
            width={240}
            height={240}
            style={{ maxWidth: "100%", height: "auto" }}
          />
          <p>{copy.manual}</p>
          <output aria-label={copy.manual} style={{ overflowWrap: "anywhere" }}>
            {enrollment.secret}
          </output>
        </section>
      )}
      {!enrollment && !factors.some((f) => f.status === "verified") && (
        <form action={submit}>
          <input type="hidden" name="operation" value="enroll" />
          <button
            className="auth-button"
            disabled={busy || factors.length >= 3}
          >
            {busy ? copy.working : factors.length ? copy.another : copy.start}
          </button>
        </form>
      )}
      {choices.length > 0 && (
        <>
          {!enrollment && choices.some((f) => f.status === "unverified") && (
            <p>{copy.pending}</p>
          )}
          <form action={submit} className="auth-form">
            <input type="hidden" name="operation" value="verify" />
            <label htmlFor="admin-factor">{copy.factor}</label>
            <select
              id="admin-factor"
              name="factorId"
              className="auth-input"
              disabled={busy}
            >
              {choices.map((factor, i) => (
                <option key={factor.id} value={factor.id}>
                  {copy.factor} {i + 1}
                </option>
              ))}
            </select>
            <label htmlFor="admin-code">{copy.code}</label>
            <input
              id="admin-code"
              name="code"
              className="auth-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              minLength={6}
              maxLength={6}
              required
              disabled={busy}
            />
            <button className="auth-button" disabled={busy}>
              {busy ? copy.working : copy.verify}
            </button>
          </form>
        </>
      )}
      <p className="auth-field-hint">{copy.recovery}</p>
    </div>
  );
}
