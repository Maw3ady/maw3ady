import { BookingFailure } from "./policy";

/** Middleware clamps an inherited deadline to at most 30 seconds; earlier deadlines only shorten the request. Missing provenance fails closed. */
export function bookingDeadline(
  headers: Pick<Headers, "get">,
  external?: AbortSignal,
): AbortSignal {
  const value = headers.get("x-maw3ady-booking-deadline");
  const now = Date.now();
  if (!value || !/^[0-9]{13}$/.test(value))
    throw new BookingFailure("temporarily_unavailable");
  const remaining = Number(value) - now;
  if (!Number.isSafeInteger(remaining) || remaining <= 0 || remaining > 30000)
    throw new BookingFailure("temporarily_unavailable");
  const timer = AbortSignal.timeout(remaining);
  return external ? AbortSignal.any([external, timer]) : timer;
}
