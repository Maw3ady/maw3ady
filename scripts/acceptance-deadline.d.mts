export function waitForDatabaseDeadline(
  readRemainingMilliseconds: () => Promise<number>,
  maximumWaitMs: number,
  timing?: { now(): number; sleep(ms: number): Promise<void> },
): Promise<void>;
