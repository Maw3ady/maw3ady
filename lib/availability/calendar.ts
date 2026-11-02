import { formatInTimeZone } from "date-fns-tz";
import { calendarAdd, validDate, SHOP_ZONE } from "@/lib/owner-hours/calendar";

let formatter: Intl.DateTimeFormat | undefined;
function wallAt(instant: number | string): string {
  // date-fns-tz's intermediate wall Date uses host-local setters. A host DST
  // gap can normalize valid Beirut 02:00 to 03:00 (Paris, 2026-03-29).
  // Explicit Intl parts avoid that Date; the pinned library still supplies
  // offsets from original instants and date-fns supplies UTC date arithmetic.
  formatter ??= new Intl.DateTimeFormat("en-GB", {
    timeZone: SHOP_ZONE,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(new Date(instant)).map((p) => [p.type, p.value]),
  );
  const wall = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}${formatInTimeZone(instant, SHOP_ZONE, "xxx")}`;
  if (
    !/^(1999|20\d{2}|2100)-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d[+-]\d{2}:\d{2}$/.test(
      wall,
    ) ||
    Date.parse(`${wall.slice(0, 16)}:00${wall.slice(16)}`) !==
      Math.floor(new Date(instant).getTime() / 60000) * 60000
  )
    throw Error("timezone_unavailable");
  return wall;
}
export function previewToday(instant: Date): string {
  return wallAt(instant.getTime()).slice(0, 10);
}

export type CalendarMinute = {
  instant: number;
  date: string;
  weekday: number;
  minute: number;
  wall: string;
};

// A bounded inverse image, not a local-to-UTC cast with a default fold choice.
// The fixed envelope covers every supported offset; only two local dates survive.
export function calendarMinutes(date: string): CalendarMinute[] {
  if (!validDate(date) || date >= "2099-12-31") throw Error("invalid_request");
  const next = calendarAdd(date, 1),
    anchor = Date.parse(`${date}T00:00:00Z`);
  const result: CalendarMinute[] = [];
  try {
    for (let m = -1080; m < 3960; m++) {
      const instant = anchor + m * 60000;
      const wall = wallAt(instant);
      const local = wall.slice(0, 10);
      if (local !== date && local !== next) continue;
      result.push({
        instant,
        date: local,
        weekday: new Date(`${local}T00:00:00Z`).getUTCDay(),
        minute: Number(wall.slice(11, 13)) * 60 + Number(wall.slice(14, 16)),
        wall,
      });
    }
    if (
      result.length < 2760 ||
      result.length > 3000 ||
      result.some(
        (v, i) => i > 0 && v.instant !== result[i - 1].instant + 60000,
      ) ||
      !result.some((v) => v.date === date) ||
      !result.some((v) => v.date === next)
    )
      throw Error();
    return result;
  } catch {
    throw Error("timezone_unavailable");
  }
}
export async function calendarProof(date: string): Promise<string> {
  const text = calendarMinutes(date)
    .map((v) => `${v.instant / 60000}:${v.wall}`)
    .join("\n");
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(hash), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
export function instantLabel(value: string): string {
  // Callers verify the full two-date proof before rendering any local labels.
  const wall = wallAt(value),
    month = new Intl.DateTimeFormat("en-GB", {
      timeZone: SHOP_ZONE,
      month: "short",
    }).format(new Date(value));
  return `${wall.slice(8, 10)} ${month} ${wall.slice(0, 4)} ${wall.slice(11, 16)} ${wall.slice(16)}`;
}
export function occurrenceLabels(
  starts: string[],
): ("first" | "second" | null)[] {
  const dates = new Map<string, CalendarMinute[]>();
  return starts.map((value) => {
    const wall = wallAt(value).slice(0, 16),
      date = wall.slice(0, 10);
    if (!dates.has(date)) dates.set(date, calendarMinutes(date));
    const choices = dates
      .get(date)!
      .filter((m) => m.wall.slice(0, 16) === wall);
    if (choices.length < 2) return null;
    return new Date(choices[0].instant).toISOString() === value
      ? "first"
      : "second";
  });
}
