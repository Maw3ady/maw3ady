export type Intervals = Record<number, [string, string][]>;
export interface Period {
  starts_at: string;
  ends_at: string;
}
export interface Day {
  weekday: number;
  state: "working" | "open" | "unconfigured";
  intervals: { start: string; end: string }[];
}
export interface Person {
  staff_id: string;
  name: string;
  display_order: number;
  days: Day[];
  time_off: Period[];
}
export interface Vector {
  name: string;
  date: string;
  d: number;
  b: number;
  shop: Intervals;
  people: Person[];
  closures?: Period[];
  expected: [string, string[]][];
}
export const A: string;
export const B: string;
export const ordinary: string;
export const vectors: Vector[];
export function week(entries?: Intervals, staff?: boolean): Day[];
export function person(
  id: string,
  days: Intervals,
  time_off?: Period[],
): Person;
export function period(starts_at: string, ends_at: string): Period;
export function expectedCandidates(v: Vector): {
  starts_at: string;
  service_ends_at: string;
  required_ends_at: string;
  qualifying_staff_ids: string[];
}[];
