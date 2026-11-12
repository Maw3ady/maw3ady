import { addDays, isValid } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";

export const SHOP_ZONE = "Asia/Beirut";
// Date-only arithmetic uses a synthetic UTC calendar, never an elapsed shop day.
// date-fns constructs the same subclass and uses these explicit calendar methods.
class CalendarDate extends Date {
  getDate() {
    return this.getUTCDate();
  }
  setDate(day: number) {
    return this.setUTCDate(day);
  }
}
export function validDate(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new CalendarDate(`${value}T00:00:00Z`);
  return isValid(date) && date.toISOString().slice(0, 10) === value;
}
export function calendarAdd(value: string, days: number): string {
  if (!validDate(value) || !Number.isInteger(days))
    throw Error("invalid_hours_request");
  return addDays(new CalendarDate(`${value}T00:00:00Z`), days)
    .toISOString()
    .slice(0, 10);
}
export function calendarDistance(first: string, last: string): number {
  if (!validDate(first) || !validDate(last)) return NaN;
  return (
    (Date.parse(`${last}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) /
    86400000
  );
}
export function validWall(value: string): boolean {
  return (
    /^20\d{2}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(value) &&
    validDate(value.slice(0, 10))
  );
}
export function localToday(instant: string | Date): string {
  return formatInTimeZone(instant, SHOP_ZONE, "yyyy-MM-dd");
}
export function availableLocalToday(instant: string | Date): string | null {
  try {
    return localToday(instant);
  } catch {
    return null;
  }
}
let wallFormatter: Intl.DateTimeFormat | undefined;
function wallAt(instant: Date): string {
  // A host-local intermediate Date can normalize valid Beirut wall times into
  // a host DST gap. Read explicit-zone parts from the original instant instead.
  wallFormatter ??= new Intl.DateTimeFormat("en-GB", {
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
    wallFormatter.formatToParts(instant).map((part) => [part.type, part.value]),
  );
  // The pinned library resolves offset tokens using the original instant.
  const wall = `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}${formatInTimeZone(instant, SHOP_ZONE, "xxx")}`;
  if (
    !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d[+-]\d{2}:\d{2}$/.test(wall) ||
    Date.parse(`${wall.slice(0, 16)}:00${wall.slice(16)}`) !==
      Math.floor(instant.getTime() / 60000) * 60000
  )
    throw Error("timezone_unavailable");
  return wall;
}
export function displayInstant(instant: string): string {
  // Retained UTC facts remain usable if this runtime cannot format the zone.
  try {
    const date = new Date(instant),
      wall = wallAt(date),
      month = new Intl.DateTimeFormat("en-US", {
        timeZone: SHOP_ZONE,
        month: "short",
      }).format(date);
    return `${wall.slice(8, 10)} ${month} ${wall.slice(0, 4)} ${wall.slice(11, 16)} ${wall.slice(16)}`;
  } catch {
    return instant;
  }
}
export function resolveTimed(local: string, offset: string): string {
  if (
    !validWall(local) ||
    !/^[+-](0\d|1[0-4]):[0-5]\d$/.test(offset) ||
    (offset.slice(1, 3) === "14" && offset.slice(4) !== "00")
  )
    throw Error("invalid_hours_request");
  const minutes =
    (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4))) *
    (offset[0] === "-" ? -1 : 1);
  const instant = new Date(Date.parse(`${local}:00Z`) - minutes * 60000);
  if (wallAt(instant) !== local + offset) throw Error("invalid_local_time");
  return instant.toISOString();
}
export function timeChoices(local: string): { offset: string; utc: string }[] {
  if (!validWall(local)) return [];
  const anchor = Date.parse(`${local}:00Z`);
  // Discover offsets from actual runtime zone data, not hard-coded +02/+03 rules.
  const offsets = new Set<string>();
  for (let hour = -36; hour <= 36; hour++)
    offsets.add(formatInTimeZone(anchor + hour * 3600000, SHOP_ZONE, "xxx"));
  return [...offsets]
    .flatMap((offset) => {
      try {
        return [{ offset, utc: resolveTimed(local, offset) }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.utc.localeCompare(b.utc));
}

// Helper/fixture conversion only. The database independently resolves all-day writes.
export function dayBoundary(value: string): string {
  if (!validDate(value) && value !== "2100-01-01")
    throw Error("invalid_hours_request");
  const anchor = Date.parse(`${value}T00:00:00Z`);
  for (let minute = -18 * 60; minute < 42 * 60; minute++) {
    const candidate = anchor + minute * 60000;
    if (formatInTimeZone(candidate, SHOP_ZONE, "yyyy-MM-dd") === value)
      return new Date(candidate).toISOString();
  }
  throw Error("timezone_unavailable");
}
