import { describe, it, expect } from "vitest";
import {
  daysSchema,
  emptyWeek,
  mutationInput,
  listInput,
  receiptSchema,
  expectedScheduleError,
  uuid,
} from "@/lib/owner-staff-schedules/policy";
import {
  timeChoices,
  dayBoundary,
  calendarAdd,
} from "@/lib/owner-hours/calendar";
const id = "10000000-0000-4000-8000-000000000001";
const target = { request_id: id, shop_id: id, staff_id: id };
describe("private staff schedule contract", () => {
  it("normalizes whole independent weeks and explicit Saturday/Sunday overnight parts", () => {
    const w = emptyWeek();
    w[6] = {
      weekday: 6,
      state: "working",
      intervals: [{ start: "22:07", end: "24:00" }],
    };
    w[0] = {
      weekday: 0,
      state: "working",
      intervals: [
        { start: "01:03", end: "02:09" },
        { start: "00:00", end: "01:03" },
      ],
    };
    const result = daysSchema.parse(w);
    expect(result[0].intervals).toEqual([{ start: "00:00", end: "02:09" }]);
    expect(result[6]).toEqual(w[6]);
    expect(result[1].state).toBe("unconfigured");
  });
  it.each(["open", "closed", null, " working "])(
    "rejects non-staff day state %s",
    (state) => {
      const w = emptyWeek();
      expect(
        daysSchema.safeParse(w.map((d, i) => (i ? d : { ...d, state })))
          .success,
      ).toBe(false);
    },
  );
  it.each(
    [
      [{ start: "22:00", end: "02:00" }],
      [{ start: "00:00", end: "00:00" }],
      [{ start: "24:00", end: "24:00" }],
      [{ start: "09:00:00", end: "10:00" }],
      [
        { start: "09:00", end: "10:00" },
        { start: "09:59", end: "11:00" },
      ],
      Array.from({ length: 4 }, (_, i) => ({
        start: `0${i}:00`,
        end: `0${i + 1}:00`,
      })),
    ].map((intervals) => [intervals]),
  )("rejects invalid intervals %j", (intervals) => {
    expect(
      daysSchema.safeParse(
        emptyWeek().map((d, i) =>
          i ? d : { ...d, state: "working", intervals },
        ),
      ).success,
    ).toBe(false);
  });
  it("strict operations, versions and lowercase UUIDs; no old catalog/hours payload", () => {
    const request = {
      ...target,
      operation: "replace_week",
      expected_version: 0,
      days: emptyWeek(),
    };
    expect(mutationInput.safeParse(request).success).toBe(true);
    for (const extra of [
      { actor_id: id },
      { catalog_version: 1 },
      { timezone: "Asia/Beirut" },
      { fields: {} },
      { expected_version: -1 },
      { expected_version: 2147483648 },
      { staff_id: null },
    ])
      expect(mutationInput.safeParse({ ...request, ...extra }).success).toBe(
        false,
      );
    expect(uuid.safeParse("ABCDEF00-0000-4000-8000-000000000001").success).toBe(
      false,
    );
    expect(
      mutationInput.safeParse({
        ...target,
        operation: "cancel_time_off",
        time_off_id: id,
        expected_version: 1,
        fields: {},
      }).success,
    ).toBe(false);
  });
  it("normalizes private reason only; no new-write clock check before replay", () => {
    const p = mutationInput.parse({
      ...target,
      operation: "create_time_off",
      fields: {
        kind: "all_day",
        start_date: "2020-01-01",
        end_date: "2020-01-01",
        reason: "  \u00e9\ud83d\ude0a  ",
      },
    });
    expect(p.operation).toBe("create_time_off");
    if (p.operation === "create_time_off")
      expect(p.fields.reason).toBe("\u00e9\ud83d\ude0a");
  });
  it("strict date windows, cursor precision and omitted-only defaults", () => {
    const q = {
      shop_id: id,
      staff_id: id,
      from_date: "2026-01-01",
      through_date: "2027-01-01",
    };
    expect(listInput.parse(q).page_size).toBe(25);
    for (const extra of [
      { through_date: "2027-01-02" },
      { from_date: "2026-02-30" },
      { filter: null },
      { page_size: null },
      { cursor: { time_off_id: id, starts_at: "2026-01-01T24:00:00Z" } },
      {
        cursor: { time_off_id: id, starts_at: "2026-01-01T00:00:00.1234567Z" },
      },
      { cursor: { time_off_id: id, starts_at: "2026-02-30T00:00:00Z" } },
    ])
      expect(listInput.safeParse({ ...q, ...extra }).success).toBe(false);
  });
  it("requires coherent receipts and known SQLSTATE/error pairs", () => {
    const r = {
      shop_id: id,
      staff_id: id,
      resource_kind: "weekly",
      time_off_id: null,
      operation: "replace_week",
      version: 1,
      changed_at: "2026-01-01T00:00:00.123456Z",
      replayed: true,
    };
    expect(receiptSchema.safeParse(r).success).toBe(true);
    expect(
      receiptSchema.safeParse({ ...r, operation: "create_time_off" }).success,
    ).toBe(false);
    expect(
      expectedScheduleError({ code: "PT409", message: "staff_archived" }),
    ).toBe("staff_archived");
    expect(
      expectedScheduleError({ code: "XX000", message: "staff_archived" }),
    ).toBeNull();
  });
  it("historical helper fixtures reject gaps and expose both fold choices, 23/25-hour calendar days", () => {
    expect(timeChoices("2026-03-29T00:30")).toEqual([]);
    expect(timeChoices("2026-10-24T23:30").map((c) => c.offset)).toEqual([
      "+03:00",
      "+02:00",
    ]);
    for (const [day, hours] of [
      ["2026-03-29", 23],
      ["2026-10-24", 25],
    ] as const)
      expect(
        Date.parse(dayBoundary(calendarAdd(day, 1))) -
          Date.parse(dayBoundary(day)),
      ).toBe(hours * 3600000);
  });
});
