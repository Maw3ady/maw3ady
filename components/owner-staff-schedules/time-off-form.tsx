"use client";
import { useState } from "react";
import {
  type ScheduleContext,
  type TimeOffDetail,
} from "@/lib/owner-staff-schedules/policy";
import { timeChoices, displayInstant } from "@/lib/owner-hours/calendar";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";
import { useScheduleMutation } from "./use-schedule-mutation";

function WallInput({
  name,
  label,
  value,
  offset,
  onChange,
}: {
  name: string;
  label: string;
  value: string;
  offset: string;
  onChange: (local: string, offset: string) => void;
}) {
  let choices: ReturnType<typeof timeChoices> = [];
  let unavailable = false;
  try {
    choices = timeChoices(value);
  } catch {
    unavailable = true;
  }
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        type="datetime-local"
        step="60"
        required
        value={value}
        onChange={(e) => {
          const local = e.target.value;
          let next: ReturnType<typeof timeChoices> = [];
          try {
            next = timeChoices(local);
          } catch {
            /* Render the unavailable state. */
          }
          onChange(local, next.length === 1 ? next[0].offset : "");
        }}
      />
      {unavailable ? (
        <p role="alert">{copy.timezone_unavailable}</p>
      ) : value && !choices.length ? (
        <p role="alert">{copy.gap}</p>
      ) : choices.length > 1 ? (
        <>
          <p>{copy.fold}</p>
          <label htmlFor={`${name}-offset`}>
            {label} — {copy.chooseOccurrence}
          </label>
          <select
            id={`${name}-offset`}
            required
            value={offset}
            onChange={(e) => onChange(value, e.target.value)}
          >
            <option value="" disabled>
              {copy.chooseOccurrence}
            </option>
            {choices.map((choice, i) => (
              <option key={choice.offset} value={choice.offset}>
                {i === 0 ? copy.earlier : copy.later} · {choice.offset} ·{" "}
                {choice.utc}
              </option>
            ))}
          </select>
        </>
      ) : (
        choices.length === 1 && (
          <p>
            {copy.offset}: {choices[0].offset} · {copy.utc}: {choices[0].utc}
          </p>
        )
      )}
    </div>
  );
}
export function TimeOffForm({
  context,
  timeOff,
  csrfToken,
}: {
  context: ScheduleContext;
  timeOff?: TimeOffDetail;
  csrfToken: string;
}) {
  const initial = timeOff?.period;
  const [kind, setKind] = useState<"all_day" | "timed">(
    timeOff?.kind ?? "all_day",
  );
  const [startDate, setStartDate] = useState(
    initial && "start_date" in initial ? initial.start_date : "",
  );
  const [endDate, setEndDate] = useState(
    initial && "end_date" in initial ? initial.end_date : "",
  );
  const [startLocal, setStartLocal] = useState(
    initial && "start_local" in initial ? initial.start_local : "",
  );
  const [endLocal, setEndLocal] = useState(
    initial && "end_local" in initial ? initial.end_local : "",
  );
  const [startOffset, setStartOffset] = useState(
    initial && "start_offset" in initial ? initial.start_offset : "",
  );
  const [endOffset, setEndOffset] = useState(
    initial && "end_offset" in initial ? initial.end_offset : "",
  );
  const [reason, setReason] = useState(timeOff?.reason ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const mutation = useScheduleMutation(csrfToken);
  const canWrite =
    context.access.can_write &&
    (!timeOff ||
      (timeOff.status !== "cancelled" &&
        Date.parse(timeOff.starts_at) >
          Date.parse(context.access.evaluated_at)));
  return (
    <section className="account-card">
      <h2>{timeOff ? (canWrite ? copy.edit : copy.readOnly) : copy.create}</h2>
      <p>{copy.timeOffWarning}</p>
      <p>{copy.bounds}</p>
      {timeOff && (
        <p>
          {timeOff.status === "cancelled"
            ? copy.cancelled
            : Date.parse(timeOff.ends_at) <=
                Date.parse(context.access.evaluated_at)
              ? copy.past
              : Date.parse(timeOff.starts_at) <=
                  Date.parse(context.access.evaluated_at)
                ? copy.started
                : copy.scheduled}{" "}
          · {timeOff.timezone} ·{" "}
          {context.timezone_status === "supported"
            ? displayInstant(timeOff.starts_at)
            : timeOff.starts_at}{" "}
          →{" "}
          {context.timezone_status === "supported"
            ? displayInstant(timeOff.ends_at)
            : timeOff.ends_at}
        </p>
      )}
      <form
        className="auth-form"
        onChange={() => mutation.setDirty(true)}
        onSubmit={(e) => {
          e.preventDefault();
          if (!canWrite || mutation.frozen || mutation.busy) return;
          const fields =
            kind === "all_day"
              ? { kind, start_date: startDate, end_date: endDate, reason }
              : {
                  kind,
                  start_local: startLocal,
                  end_local: endLocal,
                  start_offset: startOffset,
                  end_offset: endOffset,
                  reason,
                };
          void mutation.send(
            timeOff
              ? {
                  operation: "correct_time_off",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  staff_id: context.staff.staff_id,
                  time_off_id: timeOff.time_off_id,
                  expected_version: timeOff.version,
                  fields,
                }
              : {
                  operation: "create_time_off",
                  request_id: crypto.randomUUID(),
                  shop_id: context.shop_id,
                  staff_id: context.staff.staff_id,
                  fields,
                },
          );
        }}
      >
        <fieldset
          className="hours-fields"
          disabled={
            !mutation.ready || !canWrite || mutation.busy || !!mutation.frozen
          }
        >
          <div className="auth-field">
            <label htmlFor="timeOff-kind">{copy.kind}</label>
            <select
              id="timeOff-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option value="all_day">{copy.allDay}</option>
              <option value="timed">{copy.timed}</option>
            </select>
          </div>
          {kind === "all_day" ? (
            <>
              <div className="auth-field">
                <label htmlFor="start-date">{copy.firstDate}</label>
                <input
                  id="start-date"
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="end-date">{copy.lastDate}</label>
                <input
                  id="end-date"
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          ) : (
            <>
              <WallInput
                name="start-local"
                label={copy.startLocal}
                value={startLocal}
                offset={startOffset}
                onChange={(local, offset) => {
                  setStartLocal(local);
                  setStartOffset(offset);
                }}
              />
              <WallInput
                name="end-local"
                label={copy.endLocal}
                value={endLocal}
                offset={endOffset}
                onChange={(local, offset) => {
                  setEndLocal(local);
                  setEndOffset(offset);
                }}
              />
            </>
          )}
          <div className="auth-field">
            <label htmlFor="timeOff-reason">{copy.reason}</label>
            <input
              id="timeOff-reason"
              value={reason}
              aria-describedby="reason-help"
              onChange={(e) => setReason(e.target.value)}
            />
            <p id="reason-help">{copy.reasonHelp}</p>
          </div>
          <button type="submit" className="auth-button">
            {mutation.busy ? copy.saving : copy.save}
          </button>
        </fieldset>
      </form>
      {timeOff && canWrite && (
        <fieldset
          className="hours-fields"
          disabled={!mutation.ready || mutation.busy || !!mutation.frozen}
        >
          <label className="hours-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {copy.confirmCancel}
          </label>
          <button
            className="auth-button"
            type="button"
            disabled={!confirmed}
            onClick={() => {
              if (!confirmed || (mutation.dirty && !window.confirm(copy.dirty)))
                return;
              void mutation.send({
                operation: "cancel_time_off",
                request_id: crypto.randomUUID(),
                shop_id: context.shop_id,
                staff_id: context.staff.staff_id,
                time_off_id: timeOff.time_off_id,
                expected_version: timeOff.version,
              });
            }}
          >
            {copy.cancel}
          </button>
        </fieldset>
      )}
      {mutation.feedback}
    </section>
  );
}
