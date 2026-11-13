import { expect, it, vi } from "vitest";
import { waitForDatabaseDeadline } from "../../scripts/acceptance-deadline.mjs";

it("waits for observed database equality regardless of host wall-clock offset", async () => {
  let elapsed = 0;
  const read = vi
    .fn()
    .mockResolvedValueOnce(350)
    .mockResolvedValueOnce(1)
    .mockResolvedValueOnce(0);
  await waitForDatabaseDeadline(read, 1000, {
    now: () => elapsed,
    sleep: async (ms) => {
      elapsed += ms;
    },
  });
  expect(elapsed).toBe(351);
  expect(read).toHaveBeenCalledTimes(3);
});

it("fails a stalled deadline within monotonic budget instead of passing or polling indefinitely", async () => {
  let elapsed = 0;
  await expect(
    waitForDatabaseDeadline(async () => 100, 250, {
      now: () => elapsed,
      sleep: async (ms) => {
        elapsed += ms;
      },
    }),
  ).rejects.toThrow("within its bound");
  expect(elapsed).toBe(250);
});

it("rejects a missing database measurement", async () => {
  await expect(waitForDatabaseDeadline(async () => NaN, 1000)).rejects.toThrow(
    "measurement required",
  );
});
