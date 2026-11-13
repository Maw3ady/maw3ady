import assert from "node:assert/strict";

// Shared by full acceptance and the diagnostic-only path. These are the
// original response and timing assertions, not a relaxed diagnostic predicate.
export function assertDeadlineResponse(response, elapsed, kind) {
  assert.equal(
    response.status,
    503,
    `temporarily_unavailable: HTTP ${response.status}/${response.data?.code}`,
  );
  assert.equal(response.data?.message, "temporarily_unavailable");
  assert.equal(response.data?.details, null);
  assert.equal(response.data?.hint, null);
  assert(["read", "mutation"].includes(kind));
  if (kind === "read")
    assert(
      elapsed >= 4200 && elapsed < 8500,
      `Read timer elapsed ${elapsed}ms`,
    );
  else
    assert(
      elapsed >= 9000 && elapsed < 14000,
      `Mutation timer elapsed ${elapsed}ms`,
    );
}
