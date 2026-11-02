import assert from "node:assert/strict";

const DAY = 86400000;
const HOUR = 3600000;
const reference = Date.parse("2026-11-02T00:00:00Z");
const dayString = (ms) => new Date(ms).toISOString().slice(0, 10);

// Independent fixture oracle: tzdb 2025c Lebanon rules (last Sunday of March
// and October). Only ordinary weeks with one known +02/+03 offset are chosen.
// Historical transition vectors stay literal in vectors.mjs. No application
// resolver, preview output, modified system clock or production clock input.
function ordinaryOffset(date) {
  const year = Number(date.slice(0, 4));
  const lastSunday = (month) => {
    const last = new Date(Date.UTC(year, month + 1, 0));
    return last.getTime() - last.getUTCDay() * DAY;
  };
  const spring = dayString(lastSunday(2));
  const fold = dayString(lastSunday(9) - DAY);
  if (date === spring || date === fold) return null;
  return date > spring && date < fold ? 3 : 2;
}

export function liveCalendar(today) {
  assert(/^20\d{2}-\d{2}-\d{2}$/.test(today));
  const anchor = Date.parse(`${today}T00:00:00Z`);
  assert.equal(dayString(anchor), today);
  for (let distance = 1; distance <= 21; distance++) {
    const monday = anchor + distance * DAY;
    if (new Date(monday).getUTCDay() !== 1) continue;
    const days = Array.from({ length: 11 }, (_, i) =>
      dayString(monday + (i - 1) * DAY),
    );
    const offsets = days.map(ordinaryOffset);
    if (
      days.at(-1) >= "2099-12-31" ||
      offsets[0] === null ||
      offsets.some((o) => o !== offsets[0])
    )
      continue;
    const hours = offsets[0];
    const calendarDelta = monday - reference;
    const instantDelta = calendarDelta + (2 - hours) * HOUR;
    const date = (value) =>
      dayString(Date.parse(`${value}T00:00:00Z`) + calendarDelta);
    const instant = (value) =>
      new Date(Date.parse(value) + instantDelta).toISOString();
    const wall = (value) => date(value.slice(0, 10)) + value.slice(10);
    const vector = (value) => {
      if (Array.isArray(value)) return value.map(vector);
      if (value && typeof value === "object")
        return Object.fromEntries(
          Object.entries(value).map(([k, v]) => [k, vector(v)]),
        );
      if (typeof value !== "string" || !/^2026-11-\d{2}(?:T|$)/.test(value))
        return value;
      return value.endsWith("Z") ? instant(value) : wall(value);
    };
    return {
      today,
      monday: dayString(monday),
      offset: `+0${hours}:00`,
      date,
      instant,
      wall,
      vector,
      evidence: {
        databaseToday: today,
        monday: dayString(monday),
        offset: `+0${hours}:00`,
        reference:
          "tzdb 2025c Lebanon rules; literal winter examples translated by UTC arithmetic",
      },
    };
  }
  throw Error("No supported ordinary fixture week in the live preview horizon");
}

export async function liveCalendarFromDatabase(db) {
  const { rows } = await db.query(
    "select (statement_timestamp() at time zone 'Asia/Beirut')::date::text today",
  );
  return liveCalendar(rows[0].today);
}
