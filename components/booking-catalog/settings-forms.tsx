"use client";
import { useState } from "react";
import {
  type SettingsData,
  type Addon,
  addonSchema,
  staffOption,
} from "@/lib/booking-catalog/policy";
import type { z } from "zod";
import { bookingOptionsAction } from "@/lib/booking-catalog/actions";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import { useCatalogMutation } from "./use-mutation";

export function PublicationForm({
  data,
  csrfToken,
}: {
  data: SettingsData;
  csrfToken: string;
}) {
  const mutation = useCatalogMutation(csrfToken),
    [description, setDescription] = useState(
      data.publication.public_description ?? "",
    );
  return (
    <section className="account-card">
      <h2>{data.publication.is_published ? copy.published : copy.private}</h2>
      <p>{copy.publicFields}</p>
      <p>{copy.publicationNeeds}</p>
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          void mutation.send({
            request_id: crypto.randomUUID(),
            shop_id: data.context.shop_id,
            operation: "set_shop_publication",
            expected_version: data.publication.version,
            fields: {
              is_published: data.publication.is_published,
              public_description: description || null,
            },
          });
        }}
      >
        <fieldset
          disabled={mutation.locked || !data.context.access.can_write}
          className="auth-form"
        >
          <div className="auth-field">
            <label htmlFor="public-description">{copy.publicDescription}</label>
            <input
              id="public-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={4000}
            />
          </div>
          <button className="auth-button">{copy.save}</button>
          <button
            type="button"
            className="auth-button"
            onClick={() =>
              void mutation.send({
                request_id: crypto.randomUUID(),
                shop_id: data.context.shop_id,
                operation: "set_shop_publication",
                expected_version: data.publication.version,
                fields: {
                  is_published: !data.publication.is_published,
                  public_description: description || null,
                },
              })
            }
          >
            {data.publication.is_published ? copy.unpublish : copy.publish}
          </button>
        </fieldset>
      </form>
      {mutation.feedback}
    </section>
  );
}
export function StaffOnlineForm({
  staff,
  shopId,
  canWrite,
  csrfToken,
}: {
  staff: z.infer<typeof staffOption>;
  shopId: string;
  canWrite: boolean;
  csrfToken: string;
}) {
  const mutation = useCatalogMutation(csrfToken);
  return (
    <article className="account-card">
      <h2>{staff.name}</h2>
      <p>{staff.is_bookable_online ? copy.online : copy.private}</p>
      {!staff.weekly_configured && <p>{copy.weeklyMissing}</p>}
      <button
        type="button"
        className="auth-button"
        disabled={mutation.locked || !canWrite || !!staff.archived_at}
        onClick={() =>
          void mutation.send({
            request_id: crypto.randomUUID(),
            shop_id: shopId,
            target_id: staff.entity_id,
            expected_version: staff.version,
            operation: "set_staff_online",
            fields: { is_bookable_online: !staff.is_bookable_online },
          })
        }
      >
        {staff.is_bookable_online ? copy.disableOnline : copy.enableOnline}
      </button>
      {mutation.feedback}
    </article>
  );
}
export function ServiceConfigurationForm({
  data,
  csrfToken,
}: {
  data: SettingsData;
  csrfToken: string;
}) {
  const service = data.service;
  const config = service?.configuration;
  const mutation = useCatalogMutation(csrfToken);
  const [online, setOnline] = useState(config?.is_bookable_online ?? false),
    [resourceReady, setResourceReady] = useState(
      config?.requirements_configured ?? false,
    ),
    [addonReady, setAddonReady] = useState(config?.addons_configured ?? false);
  const [quantities, setQuantities] = useState<Record<string, number>>(
    Object.fromEntries(
      (config?.requirements ?? []).map((r) => [r.resource_type, r.quantity]),
    ),
  );
  const [selected, setSelected] = useState(config?.addon_ids ?? []);
  const [options, setOptions] = useState<Addon[]>(() => {
    const all = [
      ...data.configured_addons,
      ...data.items.flatMap((i) => {
        const p = addonSchema.safeParse(i);
        return p.success ? [p.data] : [];
      }),
    ];
    return [...new Map(all.map((a) => [a.entity_id, a])).values()];
  });
  const [cursor, setCursor] = useState(
      data.section === "addons" ? data.next_cursor : null,
    ),
    [loading, setLoading] = useState(false),
    [optionsError, setOptionsError] = useState(false);
  const [deposit, setDeposit] = useState(config?.requires_deposit ?? false),
    [amount, setAmount] = useState(config?.deposit_amount_usd ?? "");
  const [deadline, setDeadline] = useState(
      config?.payment_deadline_hours?.toString() ?? "",
    ),
    [instructions, setInstructions] = useState(
      config?.payment_instructions ?? "",
    );
  const [refundable, setRefundable] = useState(
      config?.deposit_refundable ?? true,
    ),
    [cutoff, setCutoff] = useState(
      String(config?.deposit_refund_deadline_hours ?? 24),
    );
  if (!service || !config) return <p>{copy.serviceMissing}</p>;
  const disabled =
    mutation.locked || !data.context.access.can_write || !!service.archived_at;
  async function more() {
    if (loading || !cursor) return;
    setLoading(true);
    setOptionsError(false);
    const form = new FormData();
    form.set("csrfToken", csrfToken);
    form.set(
      "payload",
      JSON.stringify({
        shop_id: data.context.shop_id,
        service_id: service?.entity_id,
        section: "addons",
        cursor,
        page_size: 50,
      }),
    );
    try {
      const response = await bookingOptionsAction(form);
      if (
        !response ||
        response.context.shop_id !== data.context.shop_id ||
        response.service?.entity_id !== service?.entity_id
      ) {
        setOptionsError(true);
        return;
      }
      const incoming = response.items.flatMap((i) => {
        const p = addonSchema.safeParse(i);
        return p.success ? [p.data] : [];
      });
      setOptions((old) => [
        ...new Map([...old, ...incoming].map((a) => [a.entity_id, a])).values(),
      ]);
      setCursor(response.next_cursor);
    } catch {
      setOptionsError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="account-card">
      <h2>{service.name}</h2>
      <p>{copy.configBounds}</p>
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          void mutation.send({
            request_id: crypto.randomUUID(),
            shop_id: data.context.shop_id,
            target_id: service.entity_id,
            expected_version: config.version,
            operation: "configure_service",
            fields: {
              is_bookable_online: online,
              requirements_configured: resourceReady,
              addons_configured: addonReady,
              requirements: Object.entries(quantities)
                .filter(([, q]) => q > 0)
                .map(([resource_type, quantity]) => ({
                  resource_type,
                  quantity,
                })),
              addon_ids: selected,
              requires_deposit: deposit,
              deposit_amount_usd: deposit ? amount : null,
              payment_deadline_hours: deadline === "" ? null : Number(deadline),
              payment_instructions: instructions || null,
              deposit_refundable: refundable,
              deposit_refund_deadline_hours:
                cutoff === "" ? NaN : Number(cutoff),
            },
          });
        }}
      >
        <fieldset className="auth-form" disabled={disabled}>
          <legend>{copy.requirements}</legend>
          {Object.entries(copy.resourceTypes).map(([k, v]) => (
            <div className="auth-field" key={k}>
              <label htmlFor={`quantity-${k}`}>
                {v} · {copy.quantity}
              </label>
              <select
                id={`quantity-${k}`}
                value={quantities[k] ?? 0}
                onChange={(e) =>
                  setQuantities({ ...quantities, [k]: Number(e.target.value) })
                }
              >
                {Array.from({ length: 11 }, (_, i) => (
                  <option value={i} key={i}>
                    {i === 0 ? copy.none : i}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <label>
            <input
              type="checkbox"
              checked={resourceReady}
              onChange={(e) => setResourceReady(e.target.checked)}
            />{" "}
            {copy.requirementsDeclared}
          </label>
        </fieldset>
        <fieldset className="auth-form" disabled={disabled}>
          <legend>{copy.compatibility}</legend>
          {options.map((a) => (
            <label key={a.entity_id}>
              <input
                type="checkbox"
                checked={selected.includes(a.entity_id)}
                disabled={
                  (!a.is_active || !!a.archived_at) &&
                  !selected.includes(a.entity_id)
                }
                onChange={(e) =>
                  setSelected((s) =>
                    e.target.checked
                      ? [...s, a.entity_id]
                      : s.filter((id) => id !== a.entity_id),
                  )
                }
              />{" "}
              {a.name} · USD {a.price_usd} · {a.duration_minutes} min
              {(!a.is_active || a.archived_at) && (
                <span> — {copy.staleAddon}</span>
              )}
            </label>
          ))}
          {cursor && (
            <button
              type="button"
              className="auth-text-link"
              disabled={loading}
              onClick={() => void more()}
            >
              {copy.loadMore}
            </button>
          )}
          {optionsError && <p role="alert">{copy.unavailable}</p>}
          <label>
            <input
              type="checkbox"
              checked={addonReady}
              onChange={(e) => setAddonReady(e.target.checked)}
            />{" "}
            {copy.addonDeclared}
          </label>
        </fieldset>
        <fieldset className="auth-form" disabled={disabled}>
          <legend>{copy.deposit}</legend>
          <p>{copy.depositHelp}</p>
          <p>
            {copy.defaultDeadline}:{" "}
            {data.defaults.payment_deadline_hours ?? copy.unconfigured}.{" "}
            {copy.defaultInstructions}:{" "}
            {data.defaults.payment_instructions ?? copy.unconfigured}
          </p>
          <label>
            <input
              type="checkbox"
              checked={deposit}
              onChange={(e) => setDeposit(e.target.checked)}
            />{" "}
            {copy.requiresDeposit}
          </label>
          {deposit && (
            <div className="auth-field">
              <label htmlFor="deposit-amount">{copy.depositAmount}</label>
              <input
                id="deposit-amount"
                inputMode="decimal"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          )}
          <div className="auth-field">
            <label htmlFor="deposit-deadline">{copy.deadline}</label>
            <input
              id="deposit-deadline"
              type="number"
              min={12}
              max={2160}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="deposit-instructions">{copy.instructions}</label>
            <input
              id="deposit-instructions"
              maxLength={4000}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
            />
          </div>
          <label>
            <input
              type="checkbox"
              checked={refundable}
              onChange={(e) => setRefundable(e.target.checked)}
            />{" "}
            {copy.refundable}
          </label>
          <div className="auth-field">
            <label htmlFor="refund-cutoff">{copy.refundCutoff}</label>
            <input
              id="refund-cutoff"
              type="number"
              min={0}
              max={720}
              required
              value={cutoff}
              onChange={(e) => setCutoff(e.target.value)}
            />
          </div>
        </fieldset>
        <fieldset disabled={disabled}>
          <label>
            <input
              type="checkbox"
              checked={online}
              onChange={(e) => setOnline(e.target.checked)}
            />{" "}
            {copy.online}
          </label>
          <button className="auth-button">{copy.save}</button>
        </fieldset>
      </form>
      {mutation.feedback}
    </section>
  );
}
