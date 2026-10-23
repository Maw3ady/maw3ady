import { describe, expect, it } from "vitest";
import {
  emptyWeek,
  daysSchema,
  mutationInput,
  weekSchema,
  closureFields,
  listInput,
  editorQuery,
} from "@/lib/owner-hours/policy";
import {
  calendarAdd,
  validDate,
  resolveTimed,
  timeChoices,
  dayBoundary,
} from "@/lib/owner-hours/calendar";
const id = "00000000-0000-4000-8000-000000000001";
describe("private hours canonical inputs", () => {
  it("allows only a shop and optional UUID document marker on editor GET routes", () => {
    expect(editorQuery.safeParse({ shop: id }).success).toBe(true);
    expect(
      editorQuery.safeParse({ shop: id, __hours_document: id }).success,
    ).toBe(true);
    for (const bad of [
      { shop: id, __hours_document: "invalid" },
      { shop: id, __hours_document: [id, id] },
      { shop: [id, id], __hours_document: id },
      { __hours_document: id },
      { shop: id, __hours_document: id, extra: "value" },
    ])
      expect(editorQuery.safeParse(bad).success).toBe(false);
  });
  it("accepts virtual version zero and exact first-save input; rejects negative, extra and unordered fields", () => {
    expect(
      weekSchema.parse({ version: 0, days: emptyWeek(), updated_at: null })
        .version,
    ).toBe(0);
    const request = {
      kind: "weekly",
      request_id: id,
      shop_id: id,
      expected_version: 0,
      days: emptyWeek(),
    };
    expect(mutationInput.safeParse(request).success).toBe(true);
    for (const bad of [
      { ...request, expected_version: -1 },
      { ...request, actor: id },
      { ...request, days: emptyWeek().reverse() },
    ])
      expect(mutationInput.safeParse(bad).success).toBe(false);
  });
  it("normalizes adjacency and order but rejects overlap, duplicates, fourth interval and unsplit overnight", () => {
    const days = emptyWeek();
    days[0] = {
      weekday: 0,
      state: "open",
      intervals: [
        { start: "12:00", end: "14:00" },
        { start: "09:00", end: "12:00" },
      ],
    };
    expect(daysSchema.parse(days)[0].intervals).toEqual([
      { start: "09:00", end: "14:00" },
    ]);
    for (const intervals of [
      [{ start: "22:00", end: "02:00" }],
      [{ start: "24:00", end: "24:00" }],
      [{ start: "00:00", end: "00:00" }],
      [
        { start: "10:00", end: "12:00" },
        { start: "11:00", end: "13:00" },
      ],
      Array.from({ length: 4 }, (_, i) => ({
        start: `0${i}:00`,
        end: `0${i}:30`,
      })),
    ]) {
      days[0].intervals = intervals;
      expect(daysSchema.safeParse(days).success).toBe(false);
    }
  });
  it("allows explicit week-wrap splits, full day and one minute, with no spillover into closed days", () => {
    const days = emptyWeek();
    days[6] = {
      weekday: 6,
      state: "open",
      intervals: [{ start: "22:00", end: "24:00" }],
    };
    days[0] = {
      weekday: 0,
      state: "open",
      intervals: [{ start: "00:00", end: "02:00" }],
    };
    days[1] = {
      weekday: 1,
      state: "open",
      intervals: [{ start: "00:00", end: "24:00" }],
    };
    days[2] = {
      weekday: 2,
      state: "open",
      intervals: [{ start: "12:00", end: "12:01" }],
    };
    expect(daysSchema.safeParse(days).success).toBe(true);
    days[6].state = "closed";
    expect(daysSchema.safeParse(days).success).toBe(false);
  });
  it("validates real calendar dates, inclusive duration and Unicode reason independently of process timezone", () => {
    expect(validDate("2026-02-30")).toBe(false);
    expect(validDate("2000-02-29")).toBe(true);
    expect(validDate("2100-01-01")).toBe(false);
    expect(calendarAdd("2026-03-28", 2)).toBe("2026-03-30");
    const fields = {
      kind: "all_day",
      start_date: "2026-12-01",
      end_date: "2026-12-31",
      reason: "  Private 🪷  ",
    };
    expect(closureFields.parse(fields).reason).toBe("Private 🪷");
    for (const extra of [
      { end_date: "2027-01-01" },
      { reason: "a\nb" },
      { reason: "🪷".repeat(201) },
      { starts_at: "2026-12-01T00:00:00Z" },
    ])
      expect(closureFields.safeParse({ ...fields, ...extra }).success).toBe(
        false,
      );
    expect(
      closureFields.safeParse({ ...fields, reason: "🪷".repeat(200) }).success,
    ).toBe(true);
    expect(
      listInput.safeParse({
        shop_id: id,
        from_date: "2026-01-01",
        through_date: "2027-01-01",
      }).success,
    ).toBe(true);
    expect(
      listInput.safeParse({
        shop_id: id,
        from_date: "2026-01-01",
        through_date: "2027-01-02",
      }).success,
    ).toBe(false);
  });
  it("retains historical timed intent for exact replay without new-write conversion or time checks", () => {
    expect(
      mutationInput.safeParse({
        kind: "create",
        request_id: id,
        shop_id: id,
        fields: {
          kind: "timed",
          start_local: "2026-03-29T00:30",
          end_local: "2026-03-29T01:30",
          start_offset: "+02:00",
          end_offset: "+03:00",
          reason: null,
        },
      }).success,
    ).toBe(true);
  });
});
describe("Beirut timezone helper vectors (not future-write acceptance)", () => {
  it("rejects gaps and forged offsets, exposes both ordered fold choices", () => {
    expect(timeChoices("2026-03-29T00:30")).toEqual([]);
    expect(() => resolveTimed("2026-03-29T00:30", "+02:00")).toThrow(
      "invalid_local_time",
    );
    expect(() => resolveTimed("2026-10-24T23:30", "+04:00")).toThrow(
      "invalid_local_time",
    );
    expect(timeChoices("2026-10-24T23:30")).toEqual([
      { offset: "+03:00", utc: "2026-10-24T20:30:00.000Z" },
      { offset: "+02:00", utc: "2026-10-24T21:30:00.000Z" },
    ]);
  });
  it("resolves midnight gaps and 23/25-hour dates by calendar boundaries", () => {
    expect(dayBoundary("2026-03-29")).toBe("2026-03-28T22:00:00.000Z");
    expect(dayBoundary("2026-03-30")).toBe("2026-03-29T21:00:00.000Z");
    expect(dayBoundary("2026-10-24")).toBe("2026-10-23T21:00:00.000Z");
    expect(dayBoundary("2026-10-25")).toBe("2026-10-24T22:00:00.000Z");
  });
});
