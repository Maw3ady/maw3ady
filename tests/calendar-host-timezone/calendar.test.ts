import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import vectors from "./vectors.json";
import {
  displayInstant,
  resolveTimed,
  timeChoices,
} from "@/lib/owner-hours/calendar";

type Probe = {
  host: string;
  timed: {
    local: string;
    choices: { offset: string; utc: string }[];
    resolutions: { value?: string; error?: string }[];
    labels: string[];
    dates: string[];
    forged: { error: string };
  }[];
  days: {
    date: string;
    start: string;
    end: string;
    before: string;
    first: string;
  }[];
  arithmetic: {
    leap: string;
    seam: string;
    distance: number;
    rollover: boolean;
    derivedInput: boolean;
  };
};
describe("concrete Beirut calendar semantics independent of the host timezone", () => {
  for (const host of [
    "UTC",
    "Asia/Beirut",
    "America/New_York",
    "Europe/Paris",
  ]) {
    it(`preserves exact instants, labels, gaps, folds and day bounds under ${host}`, () => {
      const actual: Probe = JSON.parse(
        execFileSync(
          process.execPath,
          [
            "--preserve-symlinks",
            "--preserve-symlinks-main",
            "tests/calendar-host-timezone/probe.mjs",
          ],
          {
            env: { ...process.env, TZ: host },
            encoding: "utf8",
            windowsHide: true,
          },
        ),
      );
      expect(actual.host).toBe(host);
      actual.timed.forEach((row, i) => {
        const expected = vectors.timed[i];
        expect(row.local).toBe(expected.local);
        expect(row.choices).toEqual(expected.choices);
        expect(row.resolutions).toEqual(
          expected.choices.map((c) => ({ value: c.utc })),
        );
        expect(row.labels).toEqual(expected.labels);
        expect(row.dates).toEqual(
          expected.choices.map(() => expected.local.slice(0, 10)),
        );
        expect(row.forged.error).toBe("invalid_local_time");
      });
      actual.days.forEach((row, i) => {
        const expected = vectors.days[i];
        expect(row.start).toBe(expected.start);
        expect(row.end).toBe(expected.end);
        expect((Date.parse(row.end) - Date.parse(row.start)) / 3600000).toBe(
          expected.hours,
        );
        expect(row.first).toBe(expected.date);
        expect(row.before).not.toBe(expected.date);
      });
      expect(actual.arithmetic).toEqual({
        leap: "2000-03-01",
        seam: "2027-01-01",
        distance: 1,
        rollover: false,
        derivedInput: false,
      });
    }, 30000);
  }
  it("retains strict input errors, missing-time rejection, offset requirements and UTC fallback", () => {
    for (const local of [
      "2026-02-30T12:00",
      "2026-03-29T24:00",
      "2026-03-29T02:00:00",
      "2026-03-29T02:00Z",
    ]) {
      expect(timeChoices(local)).toEqual([]);
      expect(() => resolveTimed(local, "+03:00")).toThrow(
        "invalid_hours_request",
      );
    }
    for (const offset of ["", "03:00", "+14:01", "+15:00"])
      expect(() => resolveTimed("2026-10-24T23:30", offset)).toThrow(
        "invalid_hours_request",
      );
    for (const offset of ["+02:00", "+03:00"])
      expect(() => resolveTimed("2027-03-28T00:30", offset)).toThrow(
        "invalid_local_time",
      );
    expect(displayInstant("not-an-instant")).toBe("not-an-instant");
  });
});
