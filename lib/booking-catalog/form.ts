// Catalog configuration may include the complete bounded compatibility set.
// Do not enlarge the legacy authentication form parser's smaller value limit.
export function catalogFormFields(
  form: FormData,
): { csrfToken: string; payload: string } | null {
  const values = new Map<string, string>();
  for (const [key, value] of form) {
    if (key.startsWith("$ACTION_")) continue;
    if (
      !["csrfToken", "payload"].includes(key) ||
      values.has(key) ||
      typeof value !== "string"
    )
      return null;
    if (key === "csrfToken" && !/^[a-f0-9]{64}$/.test(value)) return null;
    if (
      key === "payload" &&
      (!value || new TextEncoder().encode(value).byteLength > 32768)
    )
      return null;
    values.set(key, value);
  }
  const csrfToken = values.get("csrfToken"),
    payload = values.get("payload");
  return csrfToken && payload ? { csrfToken, payload } : null;
}
