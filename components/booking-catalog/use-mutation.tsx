"use client";
import { useEffect, useRef, useState } from "react";
import { saveBookingCatalog } from "@/lib/booking-catalog/actions";
import {
  mutationInput,
  catalogResultSchema,
  type CatalogMutation,
  type CatalogResult,
} from "@/lib/booking-catalog/policy";
import { guardEditorNavigation } from "@/lib/owner-staff/navigation";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";

export function useCatalogMutation(
  csrfToken: string,
  destination?: (
    result: Extract<CatalogResult, { status: "success" }>,
  ) => string,
) {
  const [frozen, setFrozen] = useState<CatalogMutation | null>(null);
  const [result, setResult] = useState<CatalogResult | null>(null);
  const [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [ready, setReady] = useState(false),
    [retries, setRetries] = useState(0);
  const sending = useRef(false),
    warning = useRef(false),
    leaving = useRef(false),
    message = useRef<HTMLParagraphElement>(null);
  warning.current = dirty || frozen !== null;
  useEffect(() => {
    if (result) message.current?.focus();
  }, [result]);
  useEffect(
    () =>
      guardEditorNavigation(
        () => warning.current,
        () => window.confirm(copy.dirty),
        () => {
          leaving.current = true;
          window.setTimeout(() => {
            leaving.current = false;
          }, 0);
        },
        () => setReady(true),
      ),
    [],
  );
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (warning.current && !leaving.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);
  async function send(raw: unknown, retry = false) {
    if (!ready || sending.current || (retry && retries >= 3)) return;
    const parsed = mutationInput.safeParse(raw);
    if (!parsed.success) {
      setResult({ status: "error", code: "invalid_catalog_request" });
      return;
    }
    sending.current = true;
    setBusy(true);
    setResult(null);
    setFrozen(parsed.data);
    if (retry) setRetries((r) => r + 1);
    else setRetries(0);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("payload", JSON.stringify(parsed.data));
    let outcome: CatalogResult;
    try {
      // Forwarded action failures can resolve with no usable Flight result.
      // Treat every malformed result as uncertain and retain the exact command.
      const returned: unknown = await saveBookingCatalog(form);
      const checked = catalogResultSchema.safeParse(returned);
      outcome = checked.success
        ? checked.data
        : { status: "error", code: "unknown", uncertain: true };
    } catch {
      outcome = { status: "error", code: "unknown", uncertain: true };
    }
    setResult(outcome);
    if (outcome.status === "success") {
      warning.current = false;
      leaving.current = true;
      if (destination) window.location.replace(destination(outcome));
      else window.location.reload();
      return;
    }
    sending.current = false;
    setBusy(false);
    if (!outcome.uncertain && !retry) setFrozen(null);
  }
  const feedback = (
    <>
      <p>{copy.draft}</p>
      {result && (
        <p
          tabIndex={-1}
          ref={message}
          role={result.status === "error" ? "alert" : "status"}
        >
          {result.status === "success" ? copy.saved : copy.errors[result.code]}
        </p>
      )}
      {frozen && (
        <div role="status">
          <p>{retries >= 3 ? copy.retryLimit : copy.retryHelp}</p>
          <button
            type="button"
            className="auth-button"
            disabled={busy || retries >= 3}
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
          if (!warning.current || window.confirm(copy.dirty)) {
            warning.current = false;
            leaving.current = true;
            window.location.reload();
          }
        }}
      >
        {copy.reload}
      </button>
    </>
  );
  return {
    send,
    busy,
    locked: !ready || busy || frozen !== null,
    setDirty,
    feedback,
  };
}
