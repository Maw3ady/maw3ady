import type { Vector } from "./vectors.mjs";

export interface LiveCalendar {
  today: string;
  monday: string;
  offset: string;
  date(value: string): string;
  instant(value: string): string;
  wall(value: string): string;
  vector(value: Vector): Vector;
  evidence: {
    databaseToday: string;
    monday: string;
    offset: string;
    reference: string;
  };
}
export function liveCalendar(today: string): LiveCalendar;
export function liveCalendarFromDatabase(db: {
  query(sql: string): Promise<{ rows: { today: string }[] }>;
}): Promise<LiveCalendar>;
