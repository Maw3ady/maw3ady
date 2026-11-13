import assert from "node:assert/strict";

// Cross-machine deadlines must be evaluated by the database that owns them.
// The host's monotonic clock bounds observation; its UTC offset is irrelevant.
export async function waitForDatabaseDeadline(
  readRemainingMilliseconds,
  maximumWaitMs,
  timing = {
    now: () => performance.now(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  },
) {
  assert(maximumWaitMs > 0 && maximumWaitMs <= 180000);
  const started = timing.now();
  for (;;) {
    const remaining = await readRemainingMilliseconds();
    assert(
      Number.isFinite(remaining),
      "Database deadline measurement required",
    );
    assert(
      timing.now() - started <= maximumWaitMs,
      "Database deadline observation exceeded its bound",
    );
    if (remaining <= 0) return;
    const budget = maximumWaitMs - (timing.now() - started);
    assert(budget > 0, "Database deadline did not arrive within its bound");
    await timing.sleep(Math.min(remaining, 1000, budget));
  }
}
