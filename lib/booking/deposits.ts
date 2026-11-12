import type { Appointment } from "./policy";

/** Pin the current obligation while browsing a complete page of older attempts. */
export function displayedAttempts(appointment: Appointment) {
  const deposit = appointment.deposit;
  if (!deposit) return [];
  return deposit.current_attempt
    ? [
        deposit.current_attempt,
        ...deposit.attempts.filter(
          (attempt) =>
            attempt.attempt_id !== deposit.current_attempt?.attempt_id,
        ),
      ]
    : deposit.attempts;
}
