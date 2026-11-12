"use client";
import Link from "next/link";
import { useState } from "react";
import {
  type Addon,
  type Resource,
  type CatalogContext,
} from "@/lib/booking-catalog/policy";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import { useCatalogMutation } from "./use-mutation";
export function CatalogForm({
  kind,
  context,
  initial,
  csrfToken,
}: {
  kind: "resource" | "addon";
  context: CatalogContext;
  initial?: Resource | Addon;
  csrfToken: string;
}) {
  const base =
    kind === "resource" ? "/dashboard/resources" : "/dashboard/addons";
  const mutation = useCatalogMutation(
    csrfToken,
    (r) => `${base}/${r.receipt.entity_id}?shop=${context.shop_id}`,
  );
  const [name, setName] = useState(initial?.name ?? ""),
    [description, setDescription] = useState(initial?.description ?? "");
  const [order, setOrder] = useState(String(initial?.display_order ?? 0)),
    [type, setType] = useState(
      initial && "resource_type" in initial ? initial.resource_type : "room",
    );
  const [amount, setAmount] = useState(
    initial && "price_usd" in initial ? initial.price_usd : "0.00",
  );
  const [duration, setDuration] = useState(
    String(
      initial && "duration_minutes" in initial ? initial.duration_minutes : 0,
    ),
  );
  const locked =
    mutation.locked || !context.access.can_write || !!initial?.archived_at;
  const target = {
    shop_id: context.shop_id,
    target_id: initial?.entity_id,
    expected_version: initial?.version,
  };
  return (
    <section className="account-card">
      <h2>{initial ? copy.edit : copy.create}</h2>
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          void mutation.send({
            request_id: crypto.randomUUID(),
            shop_id: context.shop_id,
            ...(initial
              ? {
                  target_id: initial.entity_id,
                  expected_version: initial.version,
                }
              : {}),
            operation: `${initial ? "update" : "create"}_${kind}`,
            fields: {
              name,
              description: description || null,
              display_order: order === "" ? NaN : Number(order),
              ...(kind === "addon"
                ? {
                    price_usd: amount,
                    duration_minutes: duration === "" ? NaN : Number(duration),
                  }
                : initial
                  ? {}
                  : { resource_type: type }),
            },
          });
        }}
      >
        <fieldset disabled={locked} className="auth-form">
          <div className="auth-field">
            <label htmlFor="catalog-name">{copy.name}</label>
            <input
              id="catalog-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={200}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="catalog-description">{copy.description}</label>
            <input
              id="catalog-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </div>
          <div className="auth-field">
            <label htmlFor="catalog-order">{copy.order}</label>
            <input
              id="catalog-order"
              type="number"
              min={0}
              max={9999}
              step={1}
              value={order}
              required
              onChange={(e) => setOrder(e.target.value)}
            />
          </div>
          {kind === "resource" ? (
            <div className="auth-field">
              <label htmlFor="resource-type">{copy.type}</label>
              <select
                id="resource-type"
                value={type}
                disabled={!!initial}
                onChange={(e) => setType(e.target.value as typeof type)}
              >
                {Object.entries(copy.resourceTypes).map(([k, v]) => (
                  <option value={k} key={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div className="auth-field">
                <label htmlFor="addon-price">{copy.price}</label>
                <input
                  id="addon-price"
                  inputMode="decimal"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="addon-duration">{copy.duration}</label>
                <input
                  id="addon-duration"
                  type="number"
                  min={0}
                  max={720}
                  step={1}
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </div>
            </>
          )}
          <button className="auth-button">
            {initial ? copy.save : copy.create}
          </button>
        </fieldset>
      </form>
      {initial && (
        <div className="shop-links">
          <button
            type="button"
            className="auth-button"
            disabled={locked}
            onClick={() =>
              void mutation.send({
                ...target,
                request_id: crypto.randomUUID(),
                operation: `set_${kind}_active`,
                fields: { is_active: !initial.is_active },
              })
            }
          >
            {initial.is_active ? copy.deactivate : copy.activate}
          </button>
          <button
            type="button"
            className="auth-text-link"
            disabled={locked}
            onClick={() => {
              if (window.confirm(copy.archiveConfirm))
                void mutation.send({
                  ...target,
                  request_id: crypto.randomUUID(),
                  operation: `archive_${kind}`,
                });
            }}
          >
            {copy.archive}
          </button>
          {kind === "resource" && (
            <Link
              href={`${base}/${initial.entity_id}/unavailability?shop=${context.shop_id}`}
            >
              {copy.periods}
            </Link>
          )}
        </div>
      )}
      {mutation.feedback}
    </section>
  );
}
