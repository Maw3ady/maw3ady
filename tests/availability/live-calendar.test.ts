import { expect, it } from "vitest";
import { liveCalendar } from "./live-calendar.mjs";
import { vectors } from "./vectors.mjs";

it("moves ordinary examples into a future week without changing the literal oracle", () => {
  const saved = JSON.stringify(vectors);
  const live = liveCalendar("2026-11-02");
  expect(live.monday).toBe("2026-11-09");
  expect(live.offset).toBe("+02:00");
  const result = live.vector(vectors[0]);
  expect(result.expected).toEqual([
    ["2026-11-09T07:00:00.000Z", [vectors[0].people[0].staff_id]],
    ["2026-11-09T07:15:00.000Z", [vectors[0].people[0].staff_id]],
    ["2026-11-09T09:00:00.000Z", vectors[0].people.map((p) => p.staff_id)],
    ["2026-11-09T09:15:00.000Z", vectors[0].people.map((p) => p.staff_id)],
  ]);
  expect(JSON.stringify(vectors)).toBe(saved);
  expect(live.vector(vectors[6])).toEqual(vectors[6]);
});

it("uses the independently specified summer offset and avoids transition weeks", () => {
  const summer = liveCalendar("2027-05-03");
  expect(summer.monday).toBe("2027-05-10");
  expect(summer.offset).toBe("+03:00");
  expect(summer.instant("2026-11-02T07:00:00Z")).toBe(
    "2027-05-10T06:00:00.000Z",
  );
  expect(summer.wall("2026-11-02T09:00")).toBe("2027-05-10T09:00");
  expect(liveCalendar("2027-03-20").monday).toBe("2027-04-05");
  expect(liveCalendar("2027-10-20").monday).toBe("2027-11-01");
});

it("finds a supported future ordinary week across the year and preserves the 30-day horizon", () => {
  for (let day = 0; day < 366; day++) {
    const today = new Date(Date.UTC(2026, 0, 1 + day))
      .toISOString()
      .slice(0, 10);
    const live = liveCalendar(today);
    expect(live.monday > today).toBe(true);
    expect(
      Date.parse(live.date("2026-11-10")) - Date.parse(today),
    ).toBeLessThanOrEqual(30 * 86400000);
  }
  expect(() => liveCalendar("2099-12-30")).toThrow(/No supported ordinary/);
});
