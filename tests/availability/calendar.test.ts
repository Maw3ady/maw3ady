import { describe, expect, it } from "vitest";
import {
  calendarMinutes,
  calendarProof,
  occurrenceLabels,
  instantLabel,
} from "@/lib/availability/calendar";
import { inputSchema } from "@/lib/availability/policy";

describe("independent Beirut recurrence specifications", () => {
  it("keeps valid Beirut 02:00 through the host Paris spring gap", () => {
    const minute = calendarMinutes("2026-03-29").find(
      (m) => m.instant === Date.parse("2026-03-28T23:00:00Z"),
    );
    expect(minute?.wall).toBe("2026-03-29T02:00+03:00");
    expect(instantLabel("2026-03-28T23:00:00.000Z")).toBe(
      "29 Mar 2026 02:00 +03:00",
    );
    expect(occurrenceLabels(["2026-03-28T23:00:00.000Z"])).toEqual([null]);
  });
  for (const [date, first, next, count] of [
    ["2026-03-29", "2026-03-28T22:00:00.000Z", "2026-03-29T21:00:00.000Z", 92],
    ["2026-11-02", "2026-11-01T22:00:00.000Z", "2026-11-02T22:00:00.000Z", 96],
    ["2026-10-24", "2026-10-23T21:00:00.000Z", "2026-10-24T22:00:00.000Z", 100],
  ] as const)
    it(`${date}: all real grid instants, independent UTC envelope`, () => {
      const minutes = calendarMinutes(date),
        selected = minutes.filter((m) => m.date === date);
      expect(new Date(selected[0].instant).toISOString()).toBe(first);
      expect(new Date(selected.at(-1)!.instant + 60000).toISOString()).toBe(
        next,
      );
      expect(
        selected
          .filter((m) => m.minute % 15 === 0)
          .map((m) => new Date(m.instant).toISOString()),
      ).toEqual(
        Array.from({ length: count }, (_, i) =>
          new Date(Date.parse(first) + i * 900000).toISOString(),
        ),
      );
    });
  it("spring partial interval omits missing wall minutes", () => {
    expect(
      calendarMinutes("2026-03-29")
        .filter(
          (m) =>
            m.date === "2026-03-29" &&
            m.minute >= 30 &&
            m.minute < 90 &&
            m.minute % 15 === 0,
        )
        .map((m) => new Date(m.instant).toISOString()),
    ).toEqual(["2026-03-28T22:00:00.000Z", "2026-03-28T22:15:00.000Z"]);
  });
  it("fold partial interval retains excluded real gap and separate occurrence identity", () => {
    const minutes = calendarMinutes("2026-10-24").filter(
      (m) => m.date === "2026-10-24" && m.minute >= 1395 && m.minute < 1425,
    );
    expect(minutes).toHaveLength(60);
    expect(new Date(minutes[29].instant).toISOString()).toBe(
      "2026-10-24T20:44:00.000Z",
    );
    expect(new Date(minutes[30].instant).toISOString()).toBe(
      "2026-10-24T21:15:00.000Z",
    );
    expect(occurrenceLabels(["2026-10-24T21:30:00.000Z"])).toEqual(["second"]);
    expect(
      occurrenceLabels([
        "2026-10-24T20:30:00.000Z",
        "2026-10-24T21:30:00.000Z",
      ]),
    ).toEqual(["first", "second"]);
  });
  it("proof covers both dates and is deterministic", async () => {
    expect(await calendarProof("2026-11-02")).toMatch(/^[a-f0-9]{64}$/);
    expect(await calendarProof("2026-11-02")).toBe(
      await calendarProof("2026-11-02"),
    );
    expect(await calendarProof("2026-11-02")).not.toBe(
      await calendarProof("2026-11-03"),
    );
  });
  it("validates real dates, next working date and unknown policy inputs without coercion", () => {
    const query = {
      shop_id: "10000000-0000-4000-8000-000000000001",
      service_id: "10000000-0000-4000-8000-000000000002",
      staff_id: null,
      local_date: "2026-11-02",
    };
    expect(inputSchema.safeParse(query).success).toBe(true);
    for (const local_date of [
      "2026-02-30",
      "2099-12-31",
      "1999-12-31",
      "2026-1-01",
      " 2026-11-02",
    ])
      expect(inputSchema.safeParse({ ...query, local_date }).success).toBe(
        false,
      );
    for (const extra of [
      { addon_ids: [] },
      { cursor: null },
      { timezone: "UTC" },
      { now: "2026-01-01" },
    ])
      expect(inputSchema.safeParse({ ...query, ...extra }).success).toBe(false);
    expect(() => calendarMinutes("2099-12-31")).toThrow("invalid_request");
  });
});
