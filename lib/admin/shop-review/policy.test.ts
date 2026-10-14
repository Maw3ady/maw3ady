import { describe, it, expect } from "vitest";
import {
  decisionInput,
  rejectionReason,
  queueSchema,
  detailSchema,
  expectedReviewError,
} from "./policy";
const input = {
  request_id: "11111111-1111-4111-8111-111111111111",
  shop_id: "22222222-2222-4222-8222-222222222222",
  expected_review_token: "v1:" + "a".repeat(64),
  decision: "approve",
  rejection_reason: null,
};
describe("review contract validation", () => {
  it("rejects actor/status/audit extras and invalid decisions", () => {
    expect(decisionInput.safeParse(input).success).toBe(true);
    for (const extra of [
      { actor_user_id: input.shop_id },
      { approved_at: "now" },
      { decision: "active" },
      { rejection_reason: "unexpected" },
    ])
      expect(decisionInput.safeParse({ ...input, ...extra }).success).toBe(
        false,
      );
  });
  it("counts Unicode code points, rejects controls, trims only ASCII space", () => {
    expect(rejectionReason.parse("  " + "😀".repeat(10) + "  ")).toBe(
      "😀".repeat(10),
    );
    for (const text of [
      "😀".repeat(9),
      "x".repeat(501),
      "valid reason" + String.fromCharCode(10),
      "valid reason" + String.fromCharCode(133),
    ])
      expect(rejectionReason.safeParse(text).success).toBe(false);
    expect(
      decisionInput.safeParse({
        ...input,
        decision: "reject",
        rejection_reason: "Clear owner-visible reason",
      }).success,
    ).toBe(true);
  });
  it("rejects unapproved projection fields and raw backend errors", () => {
    expect(
      queueSchema.safeParse({ items: [], next_cursor: null, total: 10 })
        .success,
    ).toBe(false);
    expect(
      detailSchema.safeParse({ ...input, email_confirmed_at: "private" })
        .success,
    ).toBe(false);
    expect(
      expectedReviewError({
        code: "23505",
        message: "private receipt details",
      }),
    ).toBeNull();
    expect(
      expectedReviewError({ code: "PT409", message: "application_changed" }),
    ).toBe("application_changed");
  });
});
