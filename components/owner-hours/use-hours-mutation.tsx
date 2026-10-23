"use client";
import { useEffect, useRef, useState } from "react";
import { saveHoursAction } from "@/lib/owner-hours/actions";
import {
  mutationInput,
  type HoursMutation,
  type HoursResult,
} from "@/lib/owner-hours/policy";
import { hoursCopy as copy } from "@/lib/i18n/owner-hours";
import { guardEditorNavigation } from "@/lib/owner-hours/navigation";

export function useHoursMutation(csrfToken: string) {
  const [frozen, setFrozen] = useState<HoursMutation | null>(null);
  const [result, setResult] = useState<HoursResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [ready, setReady] = useState(false);
  const submitting = useRef(false);
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (result) message.current?.focus();
  }, [result]);
  const warning = dirty || frozen !== null;
  const warningRef = useRef(warning);
  const intentionalDeparture = useRef(false);
  warningRef.current = warning;
  useEffect(
    () =>
      guardEditorNavigation(
        () => warningRef.current,
        () => window.confirm(copy.dirty),
        () => {
          intentionalDeparture.current = true;
          // Native unload for this navigation fires immediately. A cancelled or
          // same-document navigation must not suppress a later reload.
          window.setTimeout(() => {
            intentionalDeparture.current = false;
          }, 0);
        },
        () => setReady(true),
      ),
    [],
  );
  useEffect(() => {
    const unload = (e: BeforeUnloadEvent) => {
      if (intentionalDeparture.current) {
        intentionalDeparture.current = false;
        return;
      }
      if (warningRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, []);
  async function send(raw: unknown, retry = false) {
    if (!ready || submitting.current) return;
    const parsed = mutationInput.safeParse(raw);
    if (!parsed.success) {
      setResult({ status: "error", code: "invalid_hours_request" });
      return;
    }
    submitting.current = true;
    setBusy(true);
    setResult(null);
    const request = parsed.data;
    setFrozen(request);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("payload", JSON.stringify(request));
    let outcome: HoursResult;
    try {
      outcome = await saveHoursAction(form);
    } catch {
      outcome = { status: "error", code: "unknown", uncertain: true };
    }
    setResult(outcome);
    if (outcome.status === "success") {
      setFrozen(null);
      setDirty(false);
      warningRef.current = false;
      const destination =
        outcome.receipt.resource_kind === "weekly"
          ? `/dashboard/hours?shop=${outcome.receipt.shop_id}`
          : `/dashboard/hours/closures/${outcome.receipt.closure_id}?shop=${outcome.receipt.shop_id}`;
      // Keep the old version locked until fresh facts arrive in a new document.
      // Re-enabling it before an asynchronous refresh can discard a new draft.
      window.location.replace(destination);
      return;
    }
    setBusy(false);
    submitting.current = false;
    if (!outcome.uncertain && !retry) setFrozen(null);
  }
  const feedback = (
    <>
      <p>{copy.draft}</p>
      {result && (
        <p
          ref={message}
          role={result.status === "error" ? "alert" : "status"}
          tabIndex={-1}
        >
          {result.status === "success" ? copy.saved : copy.errors[result.code]}
        </p>
      )}
      {frozen && (
        <div role="status">
          <p>{copy.retryHelp}</p>
          <button
            type="button"
            className="auth-button"
            disabled={busy}
            onClick={() => void send(frozen, true)}
          >
            {copy.retry}
          </button>
        </div>
      )}
      <button
        type="button"
        className="auth-text-link"
        disabled={busy}
        onClick={() => {
          if (!warning || window.confirm(copy.dirty)) {
            setDirty(false);
            setFrozen(null);
            warningRef.current = false;
            window.location.reload();
          }
        }}
      >
        {copy.reload}
      </button>
    </>
  );
  return { ready, frozen, busy, dirty, setDirty, send, feedback };
}
