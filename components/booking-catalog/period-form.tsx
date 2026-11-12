"use client";
import { useState } from "react";
import type { PeriodData } from "@/lib/booking-catalog/policy";
import { displayInstant, timeChoices } from "@/lib/owner-hours/calendar";
import { bookingCatalogCopy as copy } from "@/lib/i18n/booking-catalog";
import { useCatalogMutation } from "./use-mutation";

function WallInput({
  id,
  label,
  value,
  offset,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  offset: string;
  onChange: (wall: string, offset: string) => void;
}) {
  let choices: ReturnType<typeof timeChoices> = [],
    unavailable = false;
  try {
    choices = timeChoices(value);
  } catch {
    unavailable = true;
  }
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="datetime-local"
        step={60}
        required
        value={value}
        onChange={(e) => {
          let next: ReturnType<typeof timeChoices> = [];
          try {
            next = timeChoices(e.target.value);
          } catch {
            /* Render unavailable state. */
          }
          onChange(e.target.value, next.length === 1 ? next[0].offset : "");
        }}
      />
      {unavailable ? (
        <p role="alert">{copy.errors.timezone_unavailable}</p>
      ) : value && !choices.length ? (
        <p role="alert">{copy.gap}</p>
      ) : choices.length > 1 ? (
        <>
          <label htmlFor={`${id}-occurrence`}>
            {label} · {copy.chooseOccurrence}
          </label>
          <select
            id={`${id}-occurrence`}
            required
            value={offset}
            onChange={(e) => onChange(value, e.target.value)}
          >
            <option value="" disabled>
              {copy.chooseOccurrence}
            </option>
            {choices.map((c) => (
              <option key={c.offset} value={c.offset}>
                {c.offset} · {c.utc}
              </option>
            ))}
          </select>
        </>
      ) : (
        choices.length === 1 && (
          <p>
            {choices[0].offset} · {choices[0].utc}
          </p>
        )
      )}
    </div>
  );
}
export function PeriodForm({
  data,
  initial,
  csrfToken,
}: {
  data: PeriodData;
  initial?: PeriodData["items"][number];
  csrfToken: string;
}) {
  const fields = initial?.fields;
  const [kind, setKind] = useState<"all_day" | "timed">(
    fields?.kind ?? "all_day",
  );
  const [startDate, setStartDate] = useState(
      fields?.kind === "all_day" ? fields.start_date : "",
    ),
    [endDate, setEndDate] = useState(
      fields?.kind === "all_day" ? fields.end_date : "",
    );
  const [startLocal, setStartLocal] = useState(
      fields?.kind === "timed" ? fields.start_local : "",
    ),
    [endLocal, setEndLocal] = useState(
      fields?.kind === "timed" ? fields.end_local : "",
    );
  const [startOffset, setStartOffset] = useState(
      fields?.kind === "timed" ? fields.start_offset : "",
    ),
    [endOffset, setEndOffset] = useState(
      fields?.kind === "timed" ? fields.end_offset : "",
    );
  const [reason, setReason] = useState(fields?.reason ?? "");
  const mutation = useCatalogMutation(
    csrfToken,
    () =>
      `/dashboard/resources/${data.resource.entity_id}/unavailability?shop=${data.context.shop_id}`,
  );
  const canWrite =
    data.context.access.can_write &&
    !data.resource.archived_at &&
    (!initial ||
      (!initial.cancelled_at &&
        Date.parse(initial.starts_at) >
          Date.parse(data.context.access.evaluated_at)));
  return (
    <section className="account-card">
      <h2>{initial ? copy.correct : copy.newPeriod}</h2>
      <p>{copy.periodHelp}</p>
      {initial && (
        <>
          <p>
            {displayInstant(initial.starts_at)} →{" "}
            {displayInstant(initial.ends_at)} ·{" "}
            {initial.cancelled_at ? copy.cancelled : copy.scheduled}
          </p>
          <p>
            {copy.recordedUtc}: {initial.starts_at} → {initial.ends_at}
          </p>
        </>
      )}
      {!canWrite && <p>{copy.periodFrozen}</p>}
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!canWrite) return;
          void mutation.send({
            request_id: crypto.randomUUID(),
            shop_id: data.context.shop_id,
            resource_id: data.resource.entity_id,
            ...(initial
              ? {
                  operation: "correct_unavailability",
                  target_id: initial.entity_id,
                  expected_version: initial.version,
                }
              : { operation: "create_unavailability" }),
            fields:
              kind === "all_day"
                ? { kind, start_date: startDate, end_date: endDate, reason }
                : {
                    kind,
                    start_local: startLocal,
                    end_local: endLocal,
                    start_offset: startOffset,
                    end_offset: endOffset,
                    reason,
                  },
          });
        }}
      >
        <fieldset disabled={mutation.locked || !canWrite} className="auth-form">
          <div className="auth-field">
            <label htmlFor="period-kind">{copy.periodKind}</label>
            <select
              id="period-kind"
              value={kind}
              onChange={(e) =>
                setKind(e.target.value === "timed" ? "timed" : "all_day")
              }
            >
              <option value="all_day">{copy.allDay}</option>
              <option value="timed">{copy.timed}</option>
            </select>
          </div>
          {kind === "all_day" ? (
            <>
              <div className="auth-field">
                <label htmlFor="period-start-date">{copy.startDate}</label>
                <input
                  id="period-start-date"
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="period-end-date">{copy.endDate}</label>
                <input
                  id="period-end-date"
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <WallInput
                id="period-start"
                label={copy.startLocal}
                value={startLocal}
                offset={startOffset}
                onChange={(v, o) => {
                  setStartLocal(v);
                  setStartOffset(o);
                }}
              />
              <WallInput
                id="period-end"
                label={copy.endLocal}
                value={endLocal}
                offset={endOffset}
                onChange={(v, o) => {
                  setEndLocal(v);
                  setEndOffset(o);
                }}
              />
            </>
          )}
          <div className="auth-field">
            <label htmlFor="period-reason">{copy.reason}</label>
            <input
              id="period-reason"
              maxLength={400}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <button className="auth-button">
            {initial ? copy.save : copy.newPeriod}
          </button>
        </fieldset>
      </form>
      {initial && (
        <button
          type="button"
          className="auth-text-link"
          disabled={mutation.locked || !canWrite}
          onClick={() => {
            if (window.confirm(copy.cancelConfirm))
              void mutation.send({
                request_id: crypto.randomUUID(),
                shop_id: data.context.shop_id,
                resource_id: data.resource.entity_id,
                target_id: initial.entity_id,
                expected_version: initial.version,
                operation: "cancel_unavailability",
              });
          }}
        >
          {copy.cancelPeriod}
        </button>
      )}
      {mutation.feedback}
    </section>
  );
}
