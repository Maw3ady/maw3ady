import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  identity: vi.fn(),
  rpc: vi.fn(),
  options: vi.fn(),
  origin: "http://127.0.0.1:3000",
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      origin: mock.origin,
      "x-maw3ady-booking-deadline": String(Date.now() + 30000),
    }),
  cookies: async () => ({
    get: () => ({ value: "a".repeat(64) }),
    getAll: () => [
      {
        name: "maw3ady-session",
        value: JSON.stringify({
          access_token: "fixture.token.signature",
          refresh_token: "never-use",
          user: { id: "untrusted-cookie-user" },
        }),
      },
    ],
  }),
}));
vi.mock("@/lib/auth/config", () => ({
  authConfig: () => ({
    origin: "http://127.0.0.1:3000",
    secure: false,
    supabaseUrl: "http://127.0.0.1:3001",
    anonKey: "fictional-anon",
    secret: "not-used",
  }),
  cookieName: (name: string) => `maw3ady-${name}`,
}));
vi.mock("@/lib/booking-catalog/server", () => ({
  loadBookingSettings: mock.options,
}));
import {
  saveBookingCatalog,
  bookingOptionsAction,
} from "@/lib/booking-catalog/actions";
import { catalogFormFields } from "@/lib/booking-catalog/form";
const id = "11111111-1111-4111-8111-111111111111";
const request = {
  request_id: id,
  shop_id: id,
  operation: "create_resource",
  fields: {
    name: "Quiet room",
    description: null,
    display_order: 0,
    resource_type: "room",
  },
};
const receipt = {
  shop_id: id,
  kind: "resource",
  entity_id: id,
  operation: "create_resource",
  version: 1,
  changed_at: "2026-11-02T12:00:00Z",
  replayed: false,
};
function form(payload: unknown = request) {
  const f = new FormData();
  f.set("csrfToken", "a".repeat(64));
  f.set("payload", JSON.stringify(payload));
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.origin = "http://127.0.0.1:3000";
  mock.identity.mockImplementation(() =>
    Response.json({
      id,
      email: "fictional@example.invalid",
      email_confirmed_at: "2026-11-02T12:00:00Z",
    }),
  );
  mock.rpc.mockImplementation(() => Response.json(receipt));
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) =>
      url.endsWith("/auth/v1/user")
        ? mock.identity(url, init)
        : mock.rpc(url, init),
    ),
  );
});
describe("booking catalog server action", () => {
  it("denies invalid CSRF, duplicate keys, protected fields and oversized UTF8 payloads before provider calls", async () => {
    const bad = [
      form(),
      form(),
      form({ ...request, actor: id }),
      form(),
      form({
        ...request,
        fields: { ...request.fields, description: "💈".repeat(9000) },
      }),
    ];
    bad[0].set("csrfToken", "wrong");
    bad[1].append("payload", "{}");
    bad[3].set("payload", "broken JSON");
    for (const f of bad)
      expect((await saveBookingCatalog(f)).status).toBe("error");
    mock.origin = "https://attacker.invalid";
    expect((await saveBookingCatalog(form())).status).toBe("error");
    expect(mock.rpc).not.toHaveBeenCalled();
    expect(mock.identity).not.toHaveBeenCalled();
  });
  it("uses one provider-verified bearer and one whole-request signal without refreshing from cookie claims", async () => {
    expect(await saveBookingCatalog(form())).toEqual({
      status: "success",
      receipt,
    });
    const identityInit = mock.identity.mock.calls[0][1] as RequestInit,
      rpcInit = mock.rpc.mock.calls[0][1] as RequestInit;
    expect(new Headers(identityInit.headers).get("Authorization")).toBe(
      "Bearer fixture.token.signature",
    );
    expect(new Headers(rpcInit.headers).get("Authorization")).toBe(
      "Bearer fixture.token.signature",
    );
    expect(identityInit.signal).toBe(rpcInit.signal);
    expect(rpcInit.cache).toBe("no-store");
    expect(rpcInit.redirect).toBe("error");
    expect(JSON.parse(String(rpcInit.body))).toEqual({ input: request });
    expect(fetch).toHaveBeenCalledTimes(2);
    mock.rpc.mockClear();
    mock.identity.mockImplementation(() =>
      Response.json({ message: "invalid" }, { status: 401 }),
    );
    expect(await saveBookingCatalog(form())).toEqual({
      status: "error",
      code: "not_authorized",
    });
    expect(mock.rpc).not.toHaveBeenCalled();
  });
  it("allows a complete 100-add-on replace beyond the old 4096-character form limit", async () => {
    const config = {
      request_id: id,
      shop_id: id,
      operation: "configure_service",
      target_id: id,
      expected_version: 0,
      fields: {
        is_bookable_online: false,
        requirements_configured: true,
        addons_configured: true,
        requirements: [],
        addon_ids: Array.from(
          { length: 100 },
          (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        ),
        requires_deposit: false,
        deposit_amount_usd: null,
        payment_deadline_hours: null,
        payment_instructions: null,
        deposit_refundable: true,
        deposit_refund_deadline_hours: 24,
      },
    };
    expect(JSON.stringify(config).length).toBeGreaterThan(4096);
    mock.rpc.mockImplementation(() =>
      Response.json({
        ...receipt,
        kind: "service",
        operation: "configure_service",
      }),
    );
    expect((await saveBookingCatalog(form(config))).status).toBe("success");
    expect(
      JSON.parse(String(mock.rpc.mock.calls[0][1].body)).input.fields.addon_ids,
    ).toHaveLength(100);
    const boundary = form();
    boundary.set("payload", "x".repeat(32768));
    expect(catalogFormFields(boundary)).not.toBeNull();
    boundary.set("payload", "x".repeat(32769));
    expect(catalogFormFields(boundary)).toBeNull();
    boundary.set("payload", "💈".repeat(8193));
    expect(catalogFormFields(boundary)).toBeNull();
  });
  it("leaves expired-trial and historical-intent replay to the locked database command", async () => {
    const intent = {
      request_id: id,
      shop_id: id,
      resource_id: id,
      operation: "create_unavailability",
      fields: {
        kind: "timed",
        start_local: "2026-03-29T00:30",
        end_local: "2026-03-29T01:30",
        start_offset: "+02:00",
        end_offset: "+03:00",
        reason: null,
      },
    };
    mock.rpc.mockImplementation(() =>
      Response.json({
        ...receipt,
        kind: "unavailability",
        operation: "create_unavailability",
        replayed: true,
      }),
    );
    expect((await saveBookingCatalog(form(intent))).status).toBe("success");
    expect(JSON.parse(String(mock.rpc.mock.calls[0][1].body))).toEqual({
      input: intent,
    });
  });
  it("keeps response loss, malformed success and private provider details uncertain, but returns approved conflicts", async () => {
    for (const makeResponse of [
      () => Response.json({ ...receipt, secret: "private" }),
      () =>
        Response.json({
          ...receipt,
          shop_id: "22222222-2222-4222-8222-222222222222",
        }),
      () =>
        Response.json(
          { code: "XX000", message: "private SQL" },
          { status: 500 },
        ),
    ]) {
      mock.rpc.mockImplementation(makeResponse);
      expect(await saveBookingCatalog(form())).toEqual({
        status: "error",
        code: "unknown",
        uncertain: true,
      });
    }
    mock.rpc.mockRejectedValue(Error("transport loss"));
    expect(await saveBookingCatalog(form())).toEqual({
      status: "error",
      code: "temporarily_unavailable",
      uncertain: true,
    });
    mock.rpc.mockImplementation(() =>
      Response.json(
        { code: "PT409", message: "catalog_changed" },
        { status: 409 },
      ),
    );
    expect(await saveBookingCatalog(form())).toEqual({
      status: "error",
      code: "catalog_changed",
    });
  });
  it("protects incremental configuration reads by the same CSRF boundary", async () => {
    mock.options.mockResolvedValue({ ok: true });
    expect(
      await bookingOptionsAction(form({ shop_id: id, section: "addons" })),
    ).toEqual({ ok: true });
    mock.options.mockClear();
    mock.origin = "https://attacker.invalid";
    expect(await bookingOptionsAction(form())).toBeNull();
    expect(mock.options).not.toHaveBeenCalled();
  });
});
