export function bookingActionBodyLimit(path: string): number | null {
  // Actions run before page-level slug validation. Match the actual public
  // dynamic route shapes, including noncanonical and literal Next worker paths.
  // Decode individual segments without turning an encoded slash into routing.
  const segments = path
    .replace(/\/$/, "")
    .split("/")
    .slice(1)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
  const [first, second] = segments;
  if (
    first === "dashboard" &&
    (second === "resources" ||
      second === "addons" ||
      (second === "booking-settings" && segments.length === 2))
  )
    return 32768;
  if (
    (first === "account" && second === "bookings") ||
    (first === "dashboard" && second === "appointments") ||
    (first === "admin" && second === "customer-blocks")
  )
    return 8192;
  if (segments.length === 2) {
    // Existing static pages/handlers take precedence over the public two-slug
    // page. Keep their legacy form bounds; an action from another worker is
    // forwarded before parsing and is bounded at that worker instead.
    if (
      [
        "/dashboard/hours",
        "/dashboard/services",
        "/dashboard/staff",
        "/dashboard/schedule-fit",
        "/admin/mfa",
        "/admin/shops",
        "/admin/access",
        "/api/health",
      ].includes(`/${first}/${second}`)
    )
      return null;
    return 8192;
  }
  if (segments.length === 3 && segments[2] === "book") {
    // These existing [id] pages win over /[citySlug]/[shopSlug]/book.
    if (
      (first === "dashboard" &&
        (second === "services" || second === "staff")) ||
      (first === "admin" && second === "shops")
    )
      return null;
    return 8192;
  }
  return null;
}
export async function checkBookingActionBody(
  request: Request,
  limit: number,
  signal: AbortSignal,
): Promise<"ok" | "too_large" | "timeout"> {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit)
    return "too_large";
  // Read a bounded clone before Next parses a Server Action. The original valid
  // stream remains available to Next; over-limit input never reaches its parser.
  const reader = request.clone().body?.getReader();
  if (!reader) return "ok";
  let size = 0;
  const cancel = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      if (signal.aborted) return "timeout";
      const { value, done } = await reader.read();
      if (signal.aborted) return "timeout";
      if (done) return "ok";
      size += value.byteLength;
      if (size > limit) return "too_large";
    }
  } catch {
    return "timeout";
  } finally {
    signal.removeEventListener("abort", cancel);
    cancel();
  }
}
