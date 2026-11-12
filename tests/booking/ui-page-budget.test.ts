import { afterEach, beforeEach, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({ deadline: "" }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "x-maw3ady-booking-deadline": request.deadline }),
  cookies: async () => ({
    getAll: () => [
      {
        name: "maw3ady-session",
        value: JSON.stringify({ access_token: "same.provider-verified.token" }),
      },
    ],
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("login redirect");
  },
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://fictional.invalid",
    supabaseUrl: "http://fictional.invalid",
    anonKey: "fictional-public-key",
    secret: "fictional-unused",
    secure: false,
  }),
  cookieName: () => "maw3ady-session",
}));
vi.mock("@/lib/booking-receipts/server", () => ({
  pendingReceipt: vi.fn(),
}));
import {
  loadOwnerAppointmentsPage,
  loadPlatformBlocksPage,
} from "@/lib/booking/page-server";
import { availability, ids } from "./ui-fixtures";

const now = 1800000000000;
const user = {
  id: ids.user,
  email: "fictional@example.invalid",
  email_confirmed_at: "2026-01-01T00:00:00Z",
};
const application = {
  shop_id: ids.shop,
  name: "Fictional retained shop",
  slug: "fictional-retained-shop",
  city_slug: "fictional-coast",
  description: null,
  city: "Fictional coast",
  region: "Fictional region",
  neighborhood: null,
  address_line: "Private fictional address",
  phone: null,
  email: null,
  status: "active",
  categories: ["hair_salon"],
  created_at: "2026-01-01T00:00:00Z",
  trial_started_at: "2026-01-01T00:00:00Z",
  trial_ends_at: "2026-01-31T00:00:00Z",
  trial_remaining_days: 0,
  decision: {
    outcome: "active",
    decided_at: "2026-01-02T00:00:00Z",
    rejection_reason: null,
  },
};
const appointments = {
  mode: "owner",
  shop_id: ids.shop,
  appointments: [],
  next_cursor: null,
};
const notifications = { items: [], next_cursor: null };
const restriction = {
  user_id: ids.user,
  shop_id: null,
  version: 1,
  is_blocked: true,
  reason: "Private fictional restriction reason",
};
let budget: AbortController;
beforeEach(() => {
  budget = new AbortController();
  request.deadline = String(now + 11000);
  vi.spyOn(Date, "now").mockReturnValue(now);
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(budget.signal);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function responses(...values: unknown[]) {
  const fetcher = vi.fn();
  for (const value of values)
    fetcher.mockResolvedValueOnce(Response.json(value));
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
function sharedRequest(fetcher: ReturnType<typeof responses>, paths: string[]) {
  expect(
    fetcher.mock.calls.map(([url]) => new URL(String(url)).pathname),
  ).toEqual(
    paths.map((path) =>
      path === "user" ? "/auth/v1/user" : `/rest/v1/rpc/${path}`,
    ),
  );
  expect(AbortSignal.timeout).toHaveBeenCalledExactlyOnceWith(11000);
  for (const [, raw] of fetcher.mock.calls) {
    const init = raw as RequestInit;
    expect(init.signal).toBe(budget.signal);
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("error");
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer same.provider-verified.token",
    );
  }
}

it("verifies the admin once and uses the inherited budget through both current MFA guards and exact private lookup", async () => {
  const fetcher = responses(user, "ready", { authorized: true }, restriction);
  const result = await loadPlatformBlocksPage({ user: ids.user });
  expect(result).toMatchObject({
    allowed: true,
    mfaRequired: false,
    restriction,
  });
  sharedRequest(fetcher, [
    "user",
    "admin_access_state",
    "admin_landing",
    "booking_customer_restriction",
  ]);
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({});
  expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({});
  expect(JSON.parse(fetcher.mock.calls[3][1].body)).toEqual({
    input: { shop_id: null, user_id: ids.user },
  });
});

it.each(["setup", "challenge"])(
  "retains the %s MFA redirect without reading private restrictions",
  async (access) => {
    const fetcher = responses(user, access);
    expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
      allowed: false,
      mfaRequired: true,
      restriction: null,
    });
    sharedRequest(fetcher, ["user", "admin_access_state"]);
  },
);

it("denies a non-admin or a revoked landing guard without a restriction lookup", async () => {
  const fetcher = responses(user, "denied");
  expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
    allowed: false,
    mfaRequired: false,
    restriction: null,
  });
  expect(fetcher).toHaveBeenCalledTimes(2);
  fetcher.mockClear();
  fetcher
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json("ready"))
    .mockResolvedValueOnce(Response.json({ authorized: false }));
  expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
    allowed: false,
    restriction: null,
  });
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it("does not expose a denied owner-role restriction or a mismatched private projection", async () => {
  const fetcher = responses(user, "ready", { authorized: true });
  fetcher.mockResolvedValueOnce(
    Response.json({ code: "PT404", message: "unavailable" }, { status: 404 }),
  );
  expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
    allowed: true,
    restriction: null,
  });
  fetcher
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json("ready"))
    .mockResolvedValueOnce(Response.json({ authorized: true }))
    .mockResolvedValueOnce(
      Response.json({ ...restriction, user_id: ids.request }),
    );
  expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
    allowed: true,
    restriction: null,
  });
});

it("expires a stalled MFA guard within the original page budget and never proceeds to the private lookup", async () => {
  let started!: () => void;
  const waiting = new Promise<void>((resolve) => (started = resolve));
  const cancelled = vi.fn();
  const fetcher = responses(user);
  fetcher.mockImplementationOnce(() => {
    started();
    return Promise.resolve(
      new Response(new ReadableStream({ cancel: cancelled })),
    );
  });
  const result = loadPlatformBlocksPage({ user: ids.user });
  await waiting;
  budget.abort();
  expect(await result).toMatchObject({ allowed: false, restriction: null });
  expect(cancelled).toHaveBeenCalledOnce();
  sharedRequest(fetcher, ["user", "admin_access_state"]);
});

it("uses one bearer and deadline for the owner selector, retained appointments after trial expiry and paged notifications", async () => {
  const fetcher = responses(user, [application], appointments, notifications);
  const notification = {
    created_at: availability.evaluated_at,
    intent_id: ids.request,
  };
  const cursor = {
    starts_at: availability.slots[0].starts_at,
    appointment_id: ids.appointment,
  };
  const result = await loadOwnerAppointmentsPage({
    cursor: JSON.stringify(cursor),
    notificationCursor: JSON.stringify(notification),
  });
  expect(result).toMatchObject({
    shops: [{ shop_id: ids.shop, name: application.name }],
    shop: ids.shop,
    valid: true,
    unavailable: false,
    list: appointments,
    notifications,
    appointmentCursor: cursor,
    notificationCursor: notification,
  });
  expect(JSON.stringify(result)).not.toContain(application.address_line);
  sharedRequest(fetcher, [
    "user",
    "owner_shop_applications",
    "booking_appointments",
    "customer_booking_notifications",
  ]);
  expect(JSON.parse(fetcher.mock.calls[2][1].body)).toEqual({
    input: { shop_id: ids.shop, cursor, page_size: 20 },
  });
  expect(JSON.parse(fetcher.mock.calls[3][1].body)).toEqual({
    input: { limit: 25, cursor: notification },
  });
});

it("does not read appointments for a foreign or unapproved shop and rejects a response from another mode", async () => {
  const fetcher = responses(user, [application], notifications);
  expect(await loadOwnerAppointmentsPage({ shop: ids.request })).toMatchObject({
    shop: ids.request,
    list: null,
  });
  expect(
    fetcher.mock.calls.some(([url]) =>
      String(url).endsWith("booking_appointments"),
    ),
  ).toBe(false);
  fetcher.mockClear();
  fetcher
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(
      Response.json([{ ...application, status: "pending" }]),
    )
    .mockResolvedValueOnce(Response.json(notifications));
  expect(await loadOwnerAppointmentsPage({ shop: ids.shop })).toMatchObject({
    shops: [],
    list: null,
  });
  expect(
    fetcher.mock.calls.some(([url]) =>
      String(url).endsWith("booking_appointments"),
    ),
  ).toBe(false);
  fetcher.mockClear();
  fetcher
    .mockResolvedValueOnce(Response.json(user))
    .mockResolvedValueOnce(Response.json([application]))
    .mockResolvedValueOnce(Response.json({ ...appointments, mode: "customer" }))
    .mockResolvedValueOnce(Response.json(notifications));
  expect(await loadOwnerAppointmentsPage({})).toMatchObject({ list: null });
});

it("cancels both parallel owner reads when their shared remaining budget expires", async () => {
  const cancellations = [vi.fn(), vi.fn()];
  let started!: () => void;
  const waiting = new Promise<void>((resolve) => (started = resolve));
  let dispatched = 0;
  const fetcher = responses(user, [application]);
  fetcher.mockImplementation(() => {
    const cancel = cancellations[dispatched++];
    if (dispatched === 2) started();
    return Promise.resolve(new Response(new ReadableStream({ cancel })));
  });
  const pending = loadOwnerAppointmentsPage({});
  await waiting;
  budget.abort();
  expect(await pending).toMatchObject({ list: null, notifications: null });
  for (const cancel of cancellations) expect(cancel).toHaveBeenCalledOnce();
  sharedRequest(fetcher, [
    "user",
    "owner_shop_applications",
    "booking_appointments",
    "customer_booking_notifications",
  ]);
});

it("reports an unavailable shop read instead of pretending it was empty, without further calls", async () => {
  const fetcher = responses(user);
  fetcher.mockResolvedValueOnce(
    new Response("upstream failure", { status: 503 }),
  );
  expect(await loadOwnerAppointmentsPage({})).toMatchObject({
    unavailable: true,
    shops: [],
    list: null,
    notifications: null,
  });
  sharedRequest(fetcher, ["user", "owner_shop_applications"]);
});

it("rejects an exhausted inherited deadline before any provider or RPC call", async () => {
  request.deadline = String(now);
  const fetcher = responses();
  expect(await loadPlatformBlocksPage({ user: ids.user })).toMatchObject({
    allowed: false,
  });
  await expect(loadOwnerAppointmentsPage({})).rejects.toThrow("login redirect");
  expect(fetcher).not.toHaveBeenCalled();
  expect(AbortSignal.timeout).not.toHaveBeenCalled();
});
