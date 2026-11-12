import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  bearer: vi.fn(),
  proof: vi.fn(),
  origin: "http://fictional.invalid",
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: () => ({ value: "a".repeat(64) }),
    getAll: () => [],
  }),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://fictional.invalid",
    supabaseUrl: "http://provider.invalid",
    anonKey: "fictional-public-key",
    secure: false,
  }),
  cookieName: () => "csrf",
}));
vi.mock("@/lib/booking/identity", () => ({ bookingBearer: mock.bearer }));
vi.mock("@/lib/availability/calendar", () => ({ calendarProof: mock.proof }));
import { POST } from "@/app/api/booking/[boundary]/route";
import { BookingFailure } from "@/lib/booking/policy";
import { availability, ids, menu, selection } from "./ui-fixtures";
function request(input: unknown = selection, boundary = "availability") {
  return new Request(`http://fictional.invalid/api/booking/${boundary}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin: mock.origin,
      "X-CSRF-Token": "a".repeat(64),
      "x-maw3ady-booking-deadline": String(Date.now() + 30000),
    },
    body: JSON.stringify(input),
  });
}
const context = (boundary = "availability") => ({
  params: Promise.resolve({ boundary }),
});
beforeEach(() => {
  vi.resetAllMocks();
  mock.origin = "http://fictional.invalid";
  mock.bearer.mockResolvedValue({ token: "same.verified.token" });
  mock.proof.mockResolvedValue("c".repeat(64));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("pages public and protected offerings with exact scope and no scheduling proof", async () => {
  const page = {
    services: menu.services,
    next_cursor: { display_order: 0, service_id: ids.service },
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ shop_id: ids.shop, ...page }));
  vi.stubGlobal("fetch", fetcher);
  const publicInput = { shop_id: ids.shop, cursor: null, page_size: 25 };
  const publicResponse = await POST(
    request(publicInput, "services"),
    context("services"),
  );
  expect(publicResponse.status).toBe(200);
  expect(mock.bearer).not.toHaveBeenCalled();
  expect(mock.proof).not.toHaveBeenCalled();
  expect(publicResponse.headers.get("X-Maw3ady-Calendar")).toBeNull();
  expect(String(fetcher.mock.calls[0][0])).toMatch(/public_booking_services$/);
  const protectedInput = {
    appointment_id: ids.appointment,
    shop_id: ids.shop,
    cursor: null,
    page_size: 25,
  };
  fetcher.mockResolvedValueOnce(
    Response.json({ mode: "owner", appointment_id: ids.appointment, ...page }),
  );
  expect(
    (
      await POST(
        request(protectedInput, "reschedule-services"),
        context("reschedule-services"),
      )
    ).status,
  ).toBe(200);
  expect(
    new Headers(fetcher.mock.calls[1][1].headers).get("authorization"),
  ).toBe("Bearer same.verified.token");
  expect(String(fetcher.mock.calls[1][0])).toMatch(
    /appointment_booking_services$/,
  );
  for (const wrong of [
    { mode: "customer", appointment_id: ids.appointment, ...page },
    { mode: "owner", appointment_id: ids.user, ...page },
    {
      mode: "owner",
      appointment_id: ids.appointment,
      ...page,
      staff_hours: [],
    },
  ]) {
    fetcher.mockResolvedValueOnce(Response.json(wrong));
    expect(
      (
        await POST(
          request(protectedInput, "reschedule-services"),
          context("reschedule-services"),
        )
      ).status,
    ).toBe(503);
  }
  mock.bearer.mockRejectedValueOnce(new BookingFailure("not_authorized"));
  const calls = fetcher.mock.calls.length;
  expect(
    (
      await POST(
        request(protectedInput, "reschedule-services"),
        context("reschedule-services"),
      )
    ).status,
  ).toBe(401);
  expect(fetcher).toHaveBeenCalledTimes(calls);
});
it("keeps anonymous projections explicit and does not ask for a customer session", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json(availability));
  vi.stubGlobal("fetch", fetcher);
  const response = await POST(request(), context());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(availability);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  expect(response.headers.get("x-maw3ady-calendar")).toBe("c".repeat(64));
  expect(mock.bearer).not.toHaveBeenCalled();
  expect(
    new Headers(fetcher.mock.calls[0][1].headers).get("authorization"),
  ).toBe("Bearer fictional-public-key");
});
it("requires verified same-token customer authority and rejects extra or misbound projections", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  mock.bearer.mockRejectedValueOnce(new BookingFailure("not_authorized"));
  expect(
    (
      await POST(
        request(selection, "customer-availability"),
        context("customer-availability"),
      )
    ).status,
  ).toBe(401);
  expect(fetcher).not.toHaveBeenCalled();
  for (const result of [
    { ...availability, customer_eligibility: "not_evaluated" },
    { ...availability, customer_eligibility: "evaluated", staff_hours: [] },
    {
      ...availability,
      customer_eligibility: "evaluated",
      quote: {
        ...availability.quote,
        service: { ...availability.quote.service, service_id: ids.user },
      },
    },
  ]) {
    fetcher.mockResolvedValueOnce(Response.json(result));
    const response = await POST(
      request(selection, "customer-availability"),
      context("customer-availability"),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: { code: "temporarily_unavailable" },
    });
  }
  expect(
    new Headers(fetcher.mock.calls[0][1].headers).get("authorization"),
  ).toBe("Bearer same.verified.token");
});
it("denies CSRF, oversize, incompatible shape and unknown boundaries before RPC", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  mock.origin = "https://attacker.invalid";
  expect((await POST(request(), context())).status).toBe(403);
  mock.origin = "http://fictional.invalid";
  expect(
    (await POST(request({ ...selection, notes: "é".repeat(3000) }), context()))
      .status,
  ).toBe(413);
  expect(
    (await POST(request({ ...selection, owner: true }), context())).status,
  ).toBe(400);
  expect((await POST(request(), context("private-schedule"))).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
});
it("uses appointment-version-bound reschedule input without trusting caller shop or customer", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ ...availability, customer_eligibility: "evaluated" }),
      ),
  );
  const input = {
    appointment_id: ids.appointment,
    expected_version: 3,
    service_id: ids.service,
    addon_ids: [ids.addon],
    staff_id: null,
    local_date: selection.local_date,
  };
  expect(
    (
      await POST(
        request(input, "reschedule-availability"),
        context("reschedule-availability"),
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await POST(
        request({ ...input, shop_id: ids.shop }, "reschedule-availability"),
        context("reschedule-availability"),
      )
    ).status,
  ).toBe(400);
});
