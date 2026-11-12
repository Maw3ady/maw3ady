import { occurrenceLabels, instantLabel } from "@/lib/availability/calendar";
import { displayInstant } from "@/lib/owner-hours/calendar";
export function bookingOccurrenceLabels(starts: string[]) {
  // SQL retains six fractional digits. The recurrence helper compares canonical
  // JavaScript ISO strings; normalize representation, never the actual instant.
  return occurrenceLabels(starts.map((value) => new Date(value).toISOString()));
}
export function bookingTime(value: string, proved = false) {
  return proved ? instantLabel(value) : displayInstant(value);
}
