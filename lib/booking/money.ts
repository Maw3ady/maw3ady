/** Display arithmetic only; the transaction independently derives and retains all amounts. */
export function remainingBalance(total: string, credit: string): string | null {
  if (
    ![total, credit].every((value) =>
      /^(0|[1-9][0-9]{0,4})\.[0-9]{2}$/.test(value),
    )
  )
    return null;
  const cents = (value: string) => BigInt(value.replace(".", ""));
  const remaining = cents(total) - cents(credit);
  if (remaining < BigInt(0) || cents(total) > BigInt(1000000)) return null;
  return `${remaining / BigInt(100)}.${String(remaining % BigInt(100)).padStart(2, "0")}`;
}
