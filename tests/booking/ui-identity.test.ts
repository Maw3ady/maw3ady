import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { bookingBearer } from "@/lib/booking/identity";
import { bookingRpc } from "@/lib/booking/rpc";
import { receiptSchema } from "@/lib/booking/policy";
import { create, ids, receipt } from "./ui-fixtures";
const config = {
  origin: "http://fictional.invalid",
  supabaseUrl: "http://fictional.invalid",
  anonKey: "fictional-public-key",
  secret: "fictional-unused",
  secure: false,
};
const cookie = {
  name: "maw3ady-session",
  value: JSON.stringify({
    access_token: "untrusted.cookie.candidate",
    user: { id: ids.user, email_confirmed_at: "forged" },
  }),
};
afterEach(() => {
  vi.unstubAllGlobals();
});
it("accepts only provider verified identity, then uses the identical bearer without a refresh leg", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        id: ids.user,
        email: "fictional@example.invalid",
        email_confirmed_at: "2027-01-01T00:00:00Z",
      }),
    )
    .mockResolvedValueOnce(Response.json(receipt));
  vi.stubGlobal("fetch", fetcher);
  const signal = new AbortController().signal;
  const identity = await bookingBearer(config, [cookie], signal);
  await bookingRpc(
    config,
    identity.token,
    "booking_command",
    create,
    receiptSchema,
    signal,
    { mutation: true },
  );
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    `${config.supabaseUrl}/auth/v1/user`,
    `${config.supabaseUrl}/rest/v1/rpc/booking_command`,
  ]);
  for (const [, init] of fetcher.mock.calls) {
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer untrusted.cookie.candidate",
    );
    expect(init.signal).toBe(signal);
  }
});
it("rejects unverified provider identities and ambiguous cookie layouts regardless of cookie metadata", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(
    Response.json({
      id: ids.user,
      email: "fictional@example.invalid",
      email_confirmed_at: null,
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  await expect(
    bookingBearer(config, [cookie], new AbortController().signal),
  ).rejects.toMatchObject({ code: "not_authorized" });
  await expect(
    bookingBearer(
      config,
      [cookie, { ...cookie, name: "maw3ady-session.0" }],
      new AbortController().signal,
    ),
  ).rejects.toMatchObject({ code: "not_authorized" });
  expect(fetcher).toHaveBeenCalledOnce();
});
it("propagates the total deadline to a stalled provider body", async () => {
  const cancelled = vi.fn(),
    timer = new AbortController();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(new ReadableStream({ cancel: cancelled })),
      ),
  );
  const pending = bookingBearer(config, [cookie], timer.signal);
  await Promise.resolve();
  await Promise.resolve();
  timer.abort();
  await expect(pending).rejects.toMatchObject({
    code: "temporarily_unavailable",
  });
  expect(cancelled).toHaveBeenCalledOnce();
});
