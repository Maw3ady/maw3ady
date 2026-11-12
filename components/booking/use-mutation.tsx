"use client";
import { useEffect, useRef, useState } from "react";
import type { MutationResult } from "@/lib/booking/policy";
import { bookingCopy as copy } from "@/lib/i18n/booking";
import { registerBookingNavigation } from "@/lib/booking/navigation";
import styles from "./booking.module.css";

export function useBookingMutation<T>(
  csrfToken: string,
  action: (form: FormData) => Promise<MutationResult<T>>,
  success: (receipt: T) => void,
) {
  const [frozen, setFrozen] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<MutationResult<T> | null>(null),
    [retries, setRetries] = useState(0),
    [dirty, setDirty] = useState(false),
    [ready, setReady] = useState(false);
  const submitting = useRef(false),
    intentional = useRef(false),
    warning = useRef(false),
    message = useRef<HTMLParagraphElement>(null);
  warning.current = dirty || frozen !== null;
  useEffect(() => {
    if (result) message.current?.focus();
  }, [result]);
  useEffect(
    () =>
      registerBookingNavigation({
        warn: () => warning.current,
        accepted: () => {
          intentional.current = true;
          window.setTimeout(() => {
            intentional.current = false;
          }, 0);
        },
        ready: () => setReady(true),
      }),
    [],
  );
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (warning.current && !intentional.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", unload);
    return () => window.removeEventListener("beforeunload", unload);
  }, []);
  async function send(raw: unknown, exactRetry = false) {
    if (!ready || submitting.current || (exactRetry && retries >= 3)) return;
    const payload = exactRetry ? frozen : JSON.stringify(raw);
    if (!payload || (frozen !== null && !exactRetry)) return;
    submitting.current = true;
    setBusy(true);
    setResult(null);
    setFrozen(payload);
    if (exactRetry) setRetries((count) => count + 1);
    else setRetries(0);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("payload", payload);
    let outcome: MutationResult<T>;
    try {
      const raw: unknown = await action(form);
      if (
        typeof raw !== "object" ||
        raw === null ||
        !("status" in raw) ||
        (raw.status === "success"
          ? !("receipt" in raw) ||
            raw.receipt === undefined ||
            raw.receipt === null
          : raw.status !== "error" ||
            !("code" in raw) ||
            typeof raw.code !== "string" ||
            !Object.hasOwn(copy.errors, raw.code) ||
            ("uncertain" in raw && typeof raw.uncertain !== "boolean"))
      )
        throw new Error("Invalid action outcome");
      outcome = raw as MutationResult<T>;
    } catch {
      outcome = {
        status: "error",
        code: "temporarily_unavailable",
        uncertain: true,
      };
    }
    setResult(outcome);
    if (outcome.status === "success") {
      setFrozen(null);
      setDirty(false);
      warning.current = false;
      intentional.current = true;
      success(outcome.receipt);
    } else if (!outcome.uncertain && !exactRetry) setFrozen(null);
    submitting.current = false;
    setBusy(false);
  }
  function discard() {
    if (!warning.current || window.confirm(copy.dirty)) {
      warning.current = false;
      intentional.current = true;
      window.location.reload();
    }
  }
  const feedback = (
    <>
      {result && (
        <p
          ref={message}
          tabIndex={-1}
          role={result.status === "error" ? "alert" : "status"}
          className={result.status === "error" ? styles.warning : styles.notice}
        >
          {result.status === "success"
            ? copy.actionSaved
            : copy.errors[result.code]}
        </p>
      )}
      {frozen && !busy && (
        <div className={styles.notice}>
          <p>{retries < 3 ? copy.retryHelp : copy.retryLimit}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.secondary}
              disabled={busy || retries >= 3}
              onClick={() => void send(null, true)}
            >
              {copy.retry}
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Recovering an uncertain mutation deliberately starts a new document and rechecks current authority. */}
            <a href="/account/bookings">{copy.bookings}</a>
          </div>
        </div>
      )}
      {frozen && (
        <button
          type="button"
          className={styles.secondary}
          disabled={busy}
          onClick={discard}
        >
          {copy.reload}
        </button>
      )}
    </>
  );
  return {
    ready,
    frozen,
    busy,
    result,
    dirty,
    setDirty,
    send,
    discard,
    feedback,
  };
}
