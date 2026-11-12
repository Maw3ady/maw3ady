import { expect, it } from "vitest";
import { readdir } from "node:fs/promises";
import {
  bookingActionBodyLimit,
  checkBookingActionBody,
} from "@/lib/booking/middleware-body";
it("limits only the introduced form boundaries", () => {
  expect(bookingActionBodyLimit("/dashboard/resources/new")).toBe(32768);
  expect(bookingActionBodyLimit("/fixture-town/fixture-shop/book")).toBe(8192);
  for (const worker of [
    "/[citySlug]/[shopSlug]",
    "/[citySlug]/[shopSlug]/book",
    "/%5BcitySlug%5D/%5BshopSlug%5D/book",
    "/%5bcitySlug%5d/%5bshopSlug%5d",
  ])
    expect(bookingActionBodyLimit(worker)).toBe(8192);
  expect(bookingActionBodyLimit("/api/booking/receipt")).toBeNull();
  expect(bookingActionBodyLimit("/dashboard/services/new")).toBeNull();
  for (const publicPath of [
    "/Fictional/route/book",
    "/bad%20slug/shop",
    "/dashboard/unknown",
    "/api/anything/book",
    "/dashboard/booking-settings/book",
    "/dashboard%2Fresources/other/book",
    "/dashboard/resources%2Fother/book",
  ])
    expect(bookingActionBodyLimit(publicPath)).toBe(8192);
  expect(bookingActionBodyLimit("/dashboard/%72esources/new")).toBe(32768);
  expect(bookingActionBodyLimit("/dashboard/%73ervices/book")).toBeNull();
});
it("keeps every actual legacy page form outside the new body caps, including dynamic route precedence", async () => {
  const files = await readdir("app", { recursive: true });
  for (const filename of files) {
    const normalized = filename.replaceAll("\\", "/");
    if (!normalized.endsWith("/page.tsx")) continue;
    const segments = normalized
      .split("/")
      .slice(0, -1)
      .filter((part) => !part.startsWith("("));
    const route = `/${segments.map((part) => (part.startsWith("[") ? "book" : part)).join("/")}`;
    const expected =
      normalized.startsWith("[citySlug]/") ||
      /^(account\/bookings|dashboard\/appointments|admin\/customer-blocks)\//.test(
        normalized,
      )
        ? 8192
        : /^dashboard\/(resources|addons|booking-settings)\//.test(normalized)
          ? 32768
          : null;
    expect(bookingActionBodyLimit(route), normalized).toBe(expected);
  }
});
it("bounds a stream without a content length and preserves valid original bytes", async () => {
  const valid = new Request("https://example.test", {
    method: "POST",
    body: "12345678",
  });
  expect(
    await checkBookingActionBody(valid, 8, AbortSignal.timeout(1000)),
  ).toBe("ok");
  expect(await valid.text()).toBe("12345678");
  const large = new Request("https://example.test", {
    method: "POST",
    body: "123456789",
  });
  expect(
    await checkBookingActionBody(large, 8, AbortSignal.timeout(1000)),
  ).toBe("too_large");
});
it("fails closed on expired body deadline", async () => {
  const control = new AbortController();
  control.abort();
  expect(
    await checkBookingActionBody(
      new Request("https://example.test", { method: "POST", body: "x" }),
      8,
      control.signal,
    ),
  ).toBe("timeout");
});
