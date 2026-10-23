import { expect, it, vi } from "vitest";
vi.mock("date-fns-tz", () => ({
  formatInTimeZone: () => {
    throw new RangeError("Unavailable timezone");
  },
}));
import {
  availableLocalToday,
  displayInstant,
  resolveTimed,
  timeChoices,
} from "@/lib/owner-hours/calendar";
it("retains UTC facts but fails calendar conversion closed when this runtime lacks the zone", () => {
  const instant = "2026-10-22T12:00:00Z";
  expect(displayInstant(instant)).toBe(instant);
  expect(availableLocalToday(instant)).toBeNull();
  expect(() => timeChoices("2026-10-24T23:30")).toThrow();
  expect(() => resolveTimed("2026-10-24T23:30", "+03:00")).toThrow();
});
