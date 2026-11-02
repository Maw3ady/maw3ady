import { expect, it } from "vitest";
import { previewSchema } from "@/lib/availability/policy";
export function sampleProjection() {
  const shop = "10000000-0000-4000-8000-000000000001",
    service = "10000000-0000-4000-8000-000000000003",
    staff = "10000000-0000-4000-8000-000000000004";
  return {
    kind: "schedule_fit_preview",
    evaluated_at: "2026-10-24T00:00:00.123Z",
    timezone: "Asia/Beirut",
    shop: { shop_id: shop, name: "Fictional shop" },
    service: {
      service_id: service,
      name: "\u{1f600}".repeat(100),
      duration_minutes: 30,
      buffer_minutes: 15,
    },
    query: { local_date: "2026-11-02", staff_id: null },
    rules: {
      slot_interval_minutes: 15,
      lead_time_minutes: 0,
      horizon_days: 30,
    },
    coverage: {
      appointments: "not_evaluated",
      resources: "not_evaluated",
      addons: "not_supported",
      booking_eligibility: "not_evaluated",
    },
    staff: [{ staff_id: staff, name: "\u{1f600}".repeat(51) }],
    candidates: [
      {
        starts_at: "2026-11-02T07:00:00.000Z",
        service_ends_at: "2026-11-02T07:30:00.000Z",
        required_ends_at: "2026-11-02T07:45:00.000Z",
        qualifying_staff_ids: [staff],
      },
    ],
    complete: true,
  };
}
it("preserves accepted Unicode code-point names and rejects extra/private or inconsistent output", () => {
  const value = sampleProjection();
  expect(previewSchema.parse(value)).toEqual(value);
  expect(previewSchema.safeParse({ ...value, reason: "private" }).success).toBe(
    false,
  );
  const tooLong = structuredClone(value);
  tooLong.staff[0].name = "\u{1f600}".repeat(101);
  expect(previewSchema.safeParse(tooLong).success).toBe(false);
  const duplicate = structuredClone(value);
  duplicate.candidates.push(duplicate.candidates[0]);
  expect(previewSchema.safeParse(duplicate).success).toBe(false);
  const wrongEnd = structuredClone(value);
  wrongEnd.candidates[0].required_ends_at = "2026-11-02T07:44:00.000Z";
  expect(previewSchema.safeParse(wrongEnd).success).toBe(false);
});
