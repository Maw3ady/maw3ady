"use client";
import { useEffect, useRef, useState } from "react";
import { decideShopAction } from "@/lib/admin/shop-review/actions";
import {
  decisionInput,
  type DecisionInput,
  type ReviewResult,
} from "@/lib/admin/shop-review/policy";
import { reviewCopy as copy } from "@/lib/i18n/shop-review";

export function ShopDecisionForm({
  shopId,
  token,
  csrfToken,
  canApprove,
}: {
  shopId: string;
  token: string;
  csrfToken: string;
  canApprove: boolean;
}) {
  // SSR controls stay disabled until controlled state and handlers are ready.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [decision, setDecision] = useState<"approve" | "reject">(
    canApprove ? "approve" : "reject",
  );
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [frozen, setFrozen] = useState<DecisionInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    const input =
      frozen ??
      decisionInput.safeParse({
        request_id: crypto.randomUUID(),
        shop_id: shopId,
        expected_review_token: token,
        decision,
        rejection_reason: decision === "approve" ? null : reason,
      }).data;
    if (!input || !confirmed) {
      setResult({ status: "error", code: "invalid_review_request" });
      setTimeout(() => message.current?.focus(), 0);
      return;
    }
    setFrozen(input);
    setBusy(true);
    setResult(null);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    for (const [key, value] of Object.entries(input))
      form.set(key, value ?? "");
    let outcome: ReviewResult;
    try {
      outcome = await decideShopAction(form);
    } catch {
      outcome = { status: "error", code: "unknown", uncertain: true };
    }
    setResult(outcome);
    setBusy(false);
    if (
      outcome.status === "error" &&
      !outcome.uncertain &&
      outcome.code === "invalid_review_request"
    )
      setFrozen(null);
    setTimeout(() => message.current?.focus(), 0);
  }
  if (result?.status === "success")
    return (
      <p role="status" tabIndex={-1} ref={message}>
        {copy.success}
      </p>
    );
  return (
    <form onSubmit={submit} className="auth-form">
      <p>{copy.draft}</p>
      <fieldset
        className="shop-categories"
        disabled={!ready || busy || !!frozen}
      >
        <legend>{copy.choose}</legend>
        <label>
          <input
            type="radio"
            name="decision"
            value="approve"
            checked={decision === "approve"}
            disabled={!canApprove}
            onChange={() => setDecision("approve")}
          />
          {copy.approve}
        </label>
        <label>
          <input
            type="radio"
            name="decision"
            value="reject"
            checked={decision === "reject"}
            onChange={() => setDecision("reject")}
          />
          {copy.reject}
        </label>
        {decision === "reject" && (
          <div className="auth-field">
            <label htmlFor="rejection-reason">{copy.reason}</label>
            <textarea
              id="rejection-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby="reason-hint"
            />
            <p id="reason-hint">{copy.reasonHint}</p>
          </div>
        )}
        <label>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />
          {copy.confirm}
        </label>
      </fieldset>
      {result?.status === "error" && (
        <p role="alert" tabIndex={-1} ref={message}>
          {copy.errors[result.code]}
        </p>
      )}
      <button className="auth-button" disabled={!ready || busy} type="submit">
        {!ready
          ? copy.preparing
          : busy
            ? copy.working
            : frozen
              ? copy.retry
              : copy.record}
      </button>
    </form>
  );
}
