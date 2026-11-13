import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { ok } from "../services/api.mjs";
import { assertHostedOptions } from "../../scripts/hosted-booking-target.mjs";

export function receiptHarness(options, g) {
  const owned = () => {
    if (options.hostedTarget) assertHostedOptions(options);
  };
  owned();
  const { f, context: c } = g;
  f.secrets.push(options.serviceRoleKey);
  const storage = "deposit-receipts";
  const signal = () => AbortSignal.timeout(35000);
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  const claims = (actor) =>
    JSON.parse(
      Buffer.from(
        actor.session.access_token.split(".")[1],
        "base64url",
      ).toString(),
    );
  function event(path, response, data) {
    f.events.push({
      path,
      method: "POST",
      status: response.status,
      code: typeof data?.code === "string" ? data.code : null,
    });
  }
  async function raw(
    actor,
    name,
    args = {},
    trusted = false,
    { refreshSession = true } = {},
  ) {
    owned();
    if (actor && refreshSession) await g.refreshActor(actor);
    const token = trusted
      ? options.serviceRoleKey
      : (actor?.session?.access_token ?? options.anonKey);
    const response = await fetch(`${options.apiUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: trusted ? token : options.anonKey,
        ...(!options.hostedTarget || (!trusted && actor?.session?.access_token)
          ? { Authorization: `Bearer ${token}` }
          : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: signal(),
      redirect: "error",
    });
    const data = await response.json();
    event(`/rest/v1/rpc/${name}`, response, data);
    return { status: response.status, data };
  }
  const service = (name, args) => raw(null, name, args, true);
  async function sessionCookie(actor, refreshSession = true) {
    owned();
    if (actor && refreshSession) await g.refreshActor(actor);
    const csrf = randomBytes(32).toString("hex");
    return {
      csrf,
      cookie: `maw3ady-csrf=${csrf}${actor ? `; maw3ady-session=base64-${Buffer.from(JSON.stringify(actor.session)).toString("base64url")}` : ""}`,
    };
  }
  async function upload(actor, input, file, changes = {}) {
    const { csrf, cookie } = await sessionCookie(actor),
      body = new FormData();
    body.append("csrfToken", changes.csrf ?? csrf);
    body.append("payload", JSON.stringify(input));
    body.append(
      "file",
      new Blob([file.bytes], { type: changes.mime ?? file.mime }),
      changes.name ?? file.name,
    );
    if (changes.extra) body.append("extra", "denied");
    const response = await fetch(`${options.appUrl}/api/booking/receipt`, {
      method: "POST",
      headers: { Origin: changes.origin ?? options.appUrl, Cookie: cookie },
      body,
      redirect: "error",
      signal: signal(),
    });
    const data = await response.json();
    assert(response.headers.get("cache-control")?.includes("no-store"));
    assert.equal(response.headers.get("etag"), null);
    event("/api/booking/receipt", response, data);
    return { status: response.status, data };
  }
  async function download(actor, id, { refreshSession = true } = {}) {
    const { cookie } = await sessionCookie(actor, refreshSession);
    const response = await fetch(
      `${options.appUrl}/api/booking/receipt?asset_id=${id}`,
      { headers: { Cookie: cookie }, redirect: "manual", signal: signal() },
    );
    assert(response.headers.get("cache-control")?.includes("no-store"));
    assert.equal(response.headers.get("etag"), null);
    let data = null;
    if (response.status === 303) {
      const location = response.headers.get("location"),
        url = new URL(location);
      assert.equal(url.origin, options.apiUrl);
      assert(url.pathname.startsWith(`/storage/v1/object/sign/${storage}/`));
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      const token = url.searchParams.get("token");
      assert(token);
      f.secrets.push(location, token);
      data = {
        location,
        claims: JSON.parse(
          Buffer.from(token.split(".")[1], "base64url").toString(),
        ),
      };
    } else data = await response.json();
    event("/api/booking/receipt/download", response, data);
    return { status: response.status, data };
  }
  async function abandon(actor, assetId, rawBody) {
    const { csrf, cookie } = await sessionCookie(actor);
    const response = await fetch(
      `${options.appUrl}/api/booking/receipt/abandon`,
      {
        method: "POST",
        headers: {
          Origin: options.appUrl,
          Cookie: cookie,
          "Content-Type": "application/json",
        },
        body: rawBody ?? JSON.stringify({ csrfToken: csrf, asset_id: assetId }),
        signal: signal(),
        redirect: "error",
      },
    );
    const data = await response.json();
    event("/api/booking/receipt/abandon", response, data);
    return { status: response.status, data };
  }
  async function object(
    key,
    { method = "GET", bytes, mime, actor, trusted = true, upsert = false } = {},
  ) {
    owned();
    const token = trusted
      ? options.serviceRoleKey
      : (actor?.session?.access_token ?? options.anonKey);
    const response = await fetch(
      `${options.apiUrl}/storage/v1/object/${storage}/${key}`,
      {
        method,
        headers: {
          apikey: trusted ? token : options.anonKey,
          ...(!options.hostedTarget ||
          (!trusted && actor?.session?.access_token)
            ? { Authorization: `Bearer ${token}` }
            : {}),
          ...(mime ? { "Content-Type": mime } : {}),
          ...(upsert ? { "x-upsert": "true" } : {}),
        },
        body: bytes,
        signal: signal(),
        redirect: "error",
      },
    );
    const body = new Uint8Array(await response.arrayBuffer());
    return { status: response.status, ok: response.ok, bytes: body };
  }
  async function remove(key) {
    owned();
    const response = await fetch(
      `${options.apiUrl}/storage/v1/object/${storage}`,
      {
        method: "DELETE",
        headers: {
          apikey: options.serviceRoleKey,
          ...(!options.hostedTarget
            ? { Authorization: `Bearer ${options.serviceRoleKey}` }
            : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ prefixes: [key] }),
        redirect: "error",
        signal: signal(),
      },
    );
    assert(response.ok, "trusted exact owned-object cleanup");
    await response.arrayBuffer();
  }
  async function detail(actor, id, shop = null) {
    return ok(
      await g.call(actor, "booking_appointment_detail", {
        appointment_id: id,
        shop_id: shop,
      }),
      "receipt appointment detail",
    );
  }
  async function input(actor, id) {
    const value = await detail(actor, id),
      attempt = value.deposit.attempts.find(
        (t) => t.attempt_id === value.deposit.current_attempt_id,
      );
    assert(attempt, "current deposit attempt");
    return {
      request_id: randomUUID(),
      appointment_id: id,
      attempt_id: attempt.attempt_id,
      expected_version: value.version,
      expected_attempt_version: attempt.version,
    };
  }
  const tuple = (file) => ({
    mime: file.mime,
    byte_size: file.bytes.length,
    digest: digest(file.bytes),
  });
  async function reserve(actor, value, file) {
    return raw(actor, "booking_receipt_reserve", {
      input: { ...value, ...tuple(file) },
    });
  }
  async function finalize(actor, asset, file, changes = {}) {
    // Match the trusted server: verify the exact bearer with Auth before using its
    // claims. This helper never manufactures Auth users, sessions, factors or AAL.
    const verified = await f.request("/auth/v1/user", {
      token: actor.session.access_token,
    });
    assert.equal(
      verified.status,
      200,
      "genuine provider verification before trusted finalization",
    );
    assert.equal(verified.data.id, actor.id);
    return service("booking_receipt_finalize", {
      input: { asset_id: asset.asset_id, ...tuple(file), ...changes },
      verified_claims: claims(actor),
    });
  }
  async function create(actor, ctx = g, offset = 4) {
    const target = ctx.context,
      date = ctx.day(offset);
    const offer = ok(
      await ctx.call(
        actor,
        "bookable_availability",
        {
          shop_id: target.shop.id,
          service_id: target.service,
          addon_ids: target.addonIds,
          staff_id: null,
          local_date: date,
        },
        date,
      ),
      "receipt genuine availability",
    );
    assert(offer.slots.length, "available fictional receipt slot");
    const booking = ok(
      await ctx.call(
        actor,
        "booking_command",
        {
          operation: "create",
          request_id: randomUUID(),
          shop_id: target.shop.id,
          service_id: target.service,
          addon_ids: target.addonIds,
          staff_id: null,
          starts_at: offer.slots[0].starts_at,
          quote_fingerprint: offer.quote.fingerprint,
          customer_notes: "Fictional private receipt acceptance",
        },
        date,
      ),
      "genuine pending deposit booking",
    );
    assert.equal(booking.status, "pending_deposit");
    return booking;
  }
  async function command(actor, a, operation, fields = {}) {
    return g.call(actor, "booking_command", {
      operation,
      request_id: randomUUID(),
      appointment_id: a.appointment_id,
      expected_version: a.version,
      ...fields,
    });
  }
  async function profile(actor) {
    return ok(
      await g.call(actor, "customer_booking_profile_command", {
        request_id: randomUUID(),
        expected_version: null,
        full_name: "Fictional Receipt Customer",
        phone: "+96170000002",
      }),
      "receipt customer profile",
    );
  }
  async function fixture(action) {
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_booking_receipt,maw3ady_booking_receipt_job,maw3ady_booking_delivery,maw3ady_shop_command to postgres with inherit true,set true",
      );
      const result = await action(f.db);
      await f.db.query(
        "revoke maw3ady_booking_receipt,maw3ady_booking_receipt_job,maw3ady_booking_delivery,maw3ady_shop_command from postgres",
      );
      await f.db.query("commit");
      return result;
    } catch (error) {
      await f.db.query("rollback");
      throw error;
    }
  }
  async function blocked(pid, count = 1) {
    const deadline = Date.now() + 4000;
    while (Date.now() < deadline) {
      const n = (
        await f.db.query(
          "select count(*)::int n from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
          [pid],
        )
      ).rows[0].n;
      if (n >= count) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error(
      "Genuine receipt request did not reach the observed independent SQL lock barrier",
    );
  }
  function denied(response, status, code, route = false) {
    assert.equal(
      response.status,
      status,
      `Expected ${status}/${code}, received ${response.status}/${response.data?.code ?? "none"}`,
    );
    assert.equal(route ? response.data.code : response.data.message, code);
    if (!route) {
      assert.equal(response.data.details, null);
      assert.equal(response.data.hint, null);
    }
  }
  return {
    f,
    c,
    raw,
    service,
    upload,
    download,
    abandon,
    object,
    remove,
    detail,
    input,
    tuple,
    reserve,
    finalize,
    create,
    command,
    profile,
    fixture,
    blocked,
    denied,
    claims,
    digest,
  };
}
