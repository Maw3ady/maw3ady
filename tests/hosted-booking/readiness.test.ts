import { describe, expect, it } from "vitest";
import {
  assessHostedSample,
  intersectHostedOffset,
  assessAuthDate,
  assessHostedToken,
  type HostedSample,
} from "../../scripts/hosted-booking-readiness.mjs";
const sample = (ms: number): HostedSample => ({
  beforeNs: BigInt(ms) * BigInt(1000000),
  afterNs: BigInt(ms + 20) * BigInt(1000000),
  beforeMs: ms,
  afterMs: ms + 20,
  value: {
    backend_pid: 10,
    database_name: "postgres",
    current_user: "postgres",
    postmaster_started: "fixed",
    transaction_us: "0",
    transaction_read_only: "on",
    clock_us: String((ms + 10) * 1000),
  },
});
describe("bounded hosted database clock evidence", () => {
  it("requires actual issuer time and configured natural expiry to match database UTC", () => {
    expect(() =>
      assessHostedToken({ iat: 100, exp: 220 }, 100.1, 100.4),
    ).not.toThrow();
    expect(() =>
      assessHostedToken({ iat: 98, exp: 218 }, 100.1, 100.4),
    ).toThrow();
    expect(() =>
      assessHostedToken({ iat: 102, exp: 222 }, 100.1, 100.4),
    ).toThrow();
    expect(() =>
      assessHostedToken({ iat: 100, exp: 221 }, 100.1, 100.4),
    ).toThrow();
    expect(() =>
      assessHostedToken({ iat: 100, exp: 220 }, 100.1, 221),
    ).toThrow();
  });
  it("retains a stable independent host offset and rejects an unexplained correction", () => {
    const first = sample(100000),
      last = sample(200000);
    first.value.clock_us = String(Number(first.value.clock_us) - 550000);
    last.value.clock_us = String(Number(last.value.clock_us) - 550000);
    expect(assessHostedSample(first, first, last)).toHaveLength(2);
    const bounds = intersectHostedOffset(undefined, first);
    expect(intersectHostedOffset(bounds, last).upperNs < BigInt(0)).toBe(true);
    last.beforeMs += 100;
    last.afterMs += 100;
    expect(() => intersectHostedOffset(bounds, last)).toThrow();
  });
  it("compares HTTP Date to projected database UTC, only allowing its one-second representation", () => {
    const db = sample(100000);
    expect(() =>
      assessAuthDate(db, BigInt(101000000000), BigInt(101040000000), 101000),
    ).not.toThrow();
    expect(() =>
      assessAuthDate(db, BigInt(101000000000), BigInt(101040000000), 99000),
    ).toThrow();
  });
  it("uses measured latency bounds for adjacent and whole-window rates", () => {
    const first = sample(100000),
      last = sample(200000);
    expect(assessHostedSample(first, first, last)).toHaveLength(2);
  });
  it.each(["backward", "rate", "backend", "transaction", "writable", "host"])(
    "fails closed for %s",
    (kind) => {
      const first = sample(100000),
        last = sample(200000);
      if (kind === "backward") last.value.clock_us = "90000000";
      if (kind === "rate") {
        last.beforeNs += BigInt(1000000000);
        last.afterNs += BigInt(1000000000);
      }
      if (kind === "backend") last.value.backend_pid = 11;
      if (kind === "transaction") last.value.transaction_us = "1";
      if (kind === "writable") last.value.transaction_read_only = "off";
      if (kind === "host") last.afterMs = last.beforeMs - 1;
      expect(() => assessHostedSample(first, first, last)).toThrow();
    },
  );
});
