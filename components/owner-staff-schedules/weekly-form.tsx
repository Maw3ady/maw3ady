"use client";
import { useState } from "react";
import {
  type ScheduleContext,
  type Week,
  type Days,
  daysSchema,
} from "@/lib/owner-staff-schedules/policy";
import { schedulesCopy as copy } from "@/lib/i18n/owner-staff-schedules";
import { useScheduleMutation } from "./use-schedule-mutation";

export function WeeklyForm({
  context,
  week,
  csrfToken,
}: {
  context: ScheduleContext;
  week: Week;
  csrfToken: string;
}) {
  const [days, setDays] = useState<Days>(week.days);
  const mutation = useScheduleMutation(csrfToken);
  const preview = daysSchema.safeParse(days);
  function update(index: number, change: Partial<Days[number]>) {
    mutation.setDirty(true);
    setDays((previous) =>
      previous.map((day, i) => (i === index ? { ...day, ...change } : day)),
    );
  }
  return (
    <section className="account-card">
      <h2>{copy.weekly}</h2>
      <p>{copy.weekHelp}</p>
      <p>{copy.normalized}</p>
      <form
        className="auth-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!context.access.can_write || mutation.frozen || mutation.busy)
            return;
          void mutation.send({
            operation: "replace_week",
            request_id: crypto.randomUUID(),
            shop_id: context.shop_id,
            staff_id: context.staff.staff_id,
            expected_version: week.version,
            days,
          });
        }}
      >
        <fieldset
          disabled={
            !mutation.ready ||
            !context.access.can_write ||
            mutation.busy ||
            !!mutation.frozen
          }
          className="hours-fields"
        >
          {days.map((day, i) => (
            <fieldset key={i} className="hours-day">
              <legend>{copy.days[i]}</legend>
              <div className="auth-field">
                <label htmlFor={`state-${i}`}>{copy.days[i]}</label>
                <select
                  id={`state-${i}`}
                  value={day.state}
                  onChange={(e) => {
                    const state = e.target.value as Days[number]["state"];
                    if (
                      state === "unconfigured" &&
                      day.state !== "unconfigured" &&
                      !window.confirm(copy.unknownWarning)
                    )
                      return;
                    update(i, {
                      state,
                      intervals:
                        state === "working"
                          ? day.intervals.length
                            ? day.intervals
                            : [{ start: "", end: "" }]
                          : [],
                    });
                  }}
                >
                  {Object.entries(copy.states).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {day.intervals.map((interval, j) => (
                <div className="hours-interval" key={j}>
                  {(["start", "end"] as const).map((key) => (
                    <div className="auth-field" key={key}>
                      <label htmlFor={`${key}-${i}-${j}`}>
                        {copy.days[i]} {copy[key]} {j + 1}
                      </label>
                      <input
                        id={`${key}-${i}-${j}`}
                        value={interval[key]}
                        placeholder="HH:mm"
                        inputMode="numeric"
                        maxLength={5}
                        required
                        onChange={(e) =>
                          update(i, {
                            intervals: day.intervals.map((v, n) =>
                              n === j ? { ...v, [key]: e.target.value } : v,
                            ),
                          })
                        }
                      />
                    </div>
                  ))}
                  <button
                    type="button"
                    className="auth-text-link"
                    aria-label={`${copy.removeInterval} ${copy.days[i]} ${j + 1}`}
                    disabled={day.intervals.length === 1}
                    onClick={() =>
                      update(i, {
                        intervals: day.intervals.filter((_, n) => n !== j),
                      })
                    }
                  >
                    {copy.removeInterval}
                  </button>
                </div>
              ))}
              {day.state === "working" && (
                <button
                  type="button"
                  className="auth-text-link"
                  aria-label={`${copy.addInterval} ${copy.days[i]}`}
                  disabled={day.intervals.length >= 3}
                  onClick={() =>
                    update(i, {
                      intervals: [...day.intervals, { start: "", end: "" }],
                    })
                  }
                >
                  {copy.addInterval}
                </button>
              )}
            </fieldset>
          ))}
          {preview.success && (
            <section aria-label={copy.normalizationPreview}>
              <h3>{copy.normalizationPreview}</h3>
              <ul>
                {preview.data.map((day) => (
                  <li key={day.weekday}>
                    {copy.days[day.weekday]}: {copy.states[day.state]}
                    {day.intervals.map((v) => ` ${v.start}–${v.end}`).join(",")}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <button className="auth-button" type="submit">
            {mutation.busy ? copy.saving : copy.saveWeek}
          </button>
        </fieldset>
      </form>
      {mutation.feedback}
    </section>
  );
}
