"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { saveServiceAction } from "@/lib/services/actions";
import {
  mutationInput,
  type ServiceContext,
  type ServiceDetail,
  type ServiceMutation,
  type ServiceResult,
} from "@/lib/services/policy";
import { serviceCopy as copy } from "@/lib/i18n/services";
import { shopCopy } from "@/lib/i18n/shops";

export function ServiceForm({
  context,
  service,
  csrfToken,
}: {
  context: ServiceContext;
  service?: ServiceDetail;
  csrfToken: string;
}) {
  const router = useRouter();
  const [frozen, setFrozen] = useState<ServiceMutation | null>(null);
  const [result, setResult] = useState<ServiceResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const submitting = useRef(false);
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (result?.status === "error") message.current?.focus();
  }, [result]);
  const warning = dirty || frozen !== null;
  useEffect(() => {
    if (!warning) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const navigation = (e: MouseEvent) => {
      const target =
        e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (target && !window.confirm(copy.dirty)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", navigation, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", navigation, true);
    };
  }, [warning]);
  const canWrite = context.access.can_write && !service?.archived_at;
  async function send(request: ServiceMutation, retry = false) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setResult(null);
    // One immutable normalized request is retained across unknown outcomes.
    setFrozen(request);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set("payload", JSON.stringify(request));
    let outcome: ServiceResult;
    try {
      outcome = await saveServiceAction(form);
    } catch {
      outcome = { status: "error", code: "unknown", uncertain: true };
    }
    setResult(outcome);
    if (outcome.status === "success") {
      setFrozen(null);
      setDirty(false);
      // Keep this old version locked until the page mounts the committed
      // version. Otherwise a late refresh can replace a newly entered draft.
      if (service) router.refresh();
      else
        router.replace(
          `/dashboard/services/${outcome.receipt.service_id}?shop=${outcome.receipt.shop_id}`,
        );
    } else {
      setBusy(false);
      submitting.current = false;
      if (!outcome.uncertain && !retry) setFrozen(null);
    }
  }
  function change(operation: "archive" | "set_active") {
    if (
      !service ||
      !canWrite ||
      frozen ||
      (operation === "archive" && !confirmed)
    )
      return;
    if (dirty && !window.confirm(copy.dirty)) return;
    void send({
      kind: "change",
      request_id: crypto.randomUUID(),
      shop_id: context.shop_id,
      service_id: service.service_id,
      expected_version: service.version,
      change:
        operation === "archive"
          ? { operation }
          : { operation, is_active: !service.is_active },
    });
  }
  return (
    <section className="account-card">
      <h2>{service ? (canWrite ? copy.edit : copy.readOnly) : copy.create}</h2>
      <p>{copy.draft}</p>
      {service?.archived_at && <p>{copy.archivedNotice}</p>}
      <form
        className="auth-form"
        onChange={() => {
          setDirty(true);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (!canWrite || frozen || submitting.current) return;
          const f = new FormData(e.currentTarget);
          const fields = {
            category: f.get("category"),
            name: f.get("name"),
            description: f.get("description"),
            price_usd: f.get("price_usd"),
            duration_minutes: Number(f.get("duration_minutes")),
            buffer_minutes: Number(f.get("buffer_minutes")),
            display_order: Number(f.get("display_order")),
          };
          const parsed = mutationInput.safeParse(
            service
              ? {
                  kind: "change",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  service_id: service.service_id,
                  expected_version: service.version,
                  change: { operation: "update", fields },
                }
              : {
                  kind: "create",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  fields,
                },
          );
          if (!parsed.success) {
            setResult({ status: "error", code: "invalid_service_request" });
            return;
          }
          void send(parsed.data);
        }}
      >
        <fieldset
          disabled={!canWrite || busy || !!frozen}
          className="service-fields"
        >
          <div className="auth-field">
            <label htmlFor="service-category">{copy.category}</label>
            <select
              id="service-category"
              name="category"
              defaultValue={service?.category ?? ""}
              required
            >
              <option value="" disabled>
                {copy.category}
              </option>
              {context.categories.map((c) => (
                <option key={c} value={c}>
                  {shopCopy.categoryLabels[c]}
                </option>
              ))}
            </select>
          </div>
          <div className="auth-field">
            <label htmlFor="service-name">{copy.name}</label>
            <input
              id="service-name"
              name="name"
              defaultValue={service?.name ?? ""}
              required
            />
          </div>
          <div className="auth-field">
            <label htmlFor="service-description">{copy.description}</label>
            <input
              id="service-description"
              name="description"
              defaultValue={service?.description ?? ""}
            />
          </div>
          <div className="service-numbers">
            <div className="auth-field">
              <label htmlFor="service-price">{copy.price}</label>
              <input
                id="service-price"
                name="price_usd"
                inputMode="decimal"
                defaultValue={service?.price_usd ?? ""}
                required
                aria-describedby="service-price-help"
              />
              <small id="service-price-help">USD 0.00–10,000.00</small>
            </div>
            {(
              [
                [
                  "duration_minutes",
                  copy.duration,
                  5,
                  720,
                  service?.duration_minutes ?? 30,
                ],
                [
                  "buffer_minutes",
                  copy.buffer,
                  0,
                  60,
                  service?.buffer_minutes ?? 0,
                ],
                [
                  "display_order",
                  copy.order,
                  0,
                  9999,
                  service?.display_order ?? 0,
                ],
              ] as const
            ).map(([name, label, min, max, value]) => (
              <div className="auth-field" key={name}>
                <label htmlFor={`service-${name}`}>{label}</label>
                <input
                  id={`service-${name}`}
                  name={name}
                  type="number"
                  min={min}
                  max={max}
                  step="1"
                  defaultValue={value}
                  required
                />
              </div>
            ))}
          </div>
          {canWrite && (
            <button type="submit" className="auth-button">
              {busy ? copy.pending : service ? copy.save : copy.create}
            </button>
          )}
        </fieldset>
      </form>
      {service && canWrite && (
        <fieldset
          disabled={busy || !!frozen}
          className="service-fields service-lifecycle"
        >
          <legend>{service.is_active ? copy.active : copy.inactive}</legend>
          <button
            type="button"
            className="auth-button"
            onClick={() => change("set_active")}
          >
            {service.is_active ? copy.deactivate : copy.activate}
          </button>
          <label className="service-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {copy.archiveConfirm}
          </label>
          <button
            type="button"
            className="auth-button"
            disabled={!confirmed}
            onClick={() => change("archive")}
          >
            {copy.archive}
          </button>
        </fieldset>
      )}
      {result?.status === "error" && (
        <p role="alert" tabIndex={-1} ref={message}>
          {copy.errors[result.code]}
        </p>
      )}
      {result?.status === "success" && <p role="status">{copy.saved}</p>}
      {frozen && !busy && (
        <div role="status">
          <p>{copy.unknown}</p>
          <button
            type="button"
            className="auth-button"
            onClick={() => void send(frozen, true)}
          >
            {copy.retry}
          </button>
        </div>
      )}
      <nav className="shop-links">
        <Link href={`/dashboard/services?shop=${context.shop_id}`}>
          {copy.catalog}
        </Link>
        {service && (
          <button
            type="button"
            className="auth-text-link"
            onClick={() => {
              if (!warning || window.confirm(copy.dirty))
                window.location.reload();
            }}
          >
            {copy.reload}
          </button>
        )}
      </nav>
    </section>
  );
}
