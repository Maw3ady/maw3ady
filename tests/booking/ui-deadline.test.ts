import { afterEach, expect, it, vi } from "vitest";
import { bookingDeadline } from "@/lib/booking/deadline";
afterEach(() => vi.restoreAllMocks());
it("retains middleware elapsed time rather than resetting the request budget", () => {
  const now = 1800000000000;
  vi.spyOn(Date, "now").mockReturnValue(now);
  const timeout = vi.spyOn(AbortSignal, "timeout");
  const signal = bookingDeadline(
    new Headers({ "x-maw3ady-booking-deadline": String(now + 11000) }),
  );
  expect(timeout).toHaveBeenCalledWith(11000);
  expect(signal.aborted).toBe(false);
});
it("rejects missing, malformed, expired and extended deadline provenance", () => {
  const now = 1800000000000;
  vi.spyOn(Date, "now").mockReturnValue(now);
  for (const value of [
    null,
    "NaN",
    "1800000030000.0",
    String(now),
    String(now - 1),
    String(now + 30001),
  ])
    expect(() =>
      bookingDeadline(
        new Headers(
          value === null ? {} : { "x-maw3ady-booking-deadline": value },
        ),
      ),
    ).toThrow();
});
it("propagates client abort into the same remaining server deadline", () => {
  const external = new AbortController();
  const signal = bookingDeadline(
    new Headers({ "x-maw3ady-booking-deadline": String(Date.now() + 30000) }),
    external.signal,
  );
  external.abort();
  expect(signal.aborted).toBe(true);
});
