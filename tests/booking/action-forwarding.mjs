import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { chromium, expect } from "@playwright/test";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";
import { ok } from "../services/api.mjs";

/** Raw action bytes and credentials stay in memory; no manifests or action IDs are persisted. */
async function captureAction(page, submit) {
  const pending = page.waitForRequest(
    (request) =>
      request.method() === "POST" && Boolean(request.headers()["next-action"]),
  );
  await submit();
  const request = await pending;
  const body = request.postDataBuffer();
  assert(body?.length, "genuine browser action has a body");
  const headers = await request.allHeaders();
  assert(headers["content-type"].startsWith("multipart/form-data;"));
  const form = await new Request("http://fictional.invalid", {
    method: "POST",
    headers: { "content-type": headers["content-type"] },
    body,
  }).formData();
  const candidates = [];
  for (const value of form.values()) {
    if (typeof value !== "string") continue;
    try {
      const command = JSON.parse(value);
      if (command?.request_id && command?.operation)
        candidates.push({ command, serialized: value });
    } catch {
      // Other React form rows are not the application command.
    }
  }
  assert.equal(candidates.length, 1, "one genuine encoded command");
  const [{ command, serialized }] = candidates;
  assert.equal(body.toString("utf8").split(serialized).length, 2);
  return { body, headers, command, serialized };
}

function actionBytes(captured, command, minimumBytes = 0) {
  const replaced = Buffer.from(
    captured.body
      .toString("utf8")
      .replace(captured.serialized, JSON.stringify(command)),
  );
  // A multipart epilogue is ignored by the form parser. It changes only the
  // transport byte count, so a rejected business payload cannot hide a bypass.
  return Buffer.concat([
    replaced,
    Buffer.alloc(Math.max(0, minimumBytes - replaced.length), 0x20),
  ]);
}

async function sendAction(
  options,
  context,
  captured,
  route,
  body,
  settings = {},
) {
  const target = new URL(route, options.appUrl);
  assert.equal(target.origin, options.appUrl);
  assert.equal(target.protocol, "http:");
  assert.equal(target.hostname, "127.0.0.1");
  const cookies = await context.cookies(options.appUrl);
  const headers = {
    Origin: options.appUrl,
    Cookie: cookies.map(({ name, value }) => `${name}=${value}`).join("; "),
    "Content-Type": captured.headers["content-type"],
    "Next-Action": captured.headers["next-action"],
    Accept: "text/x-component",
    ...(captured.headers["next-router-state-tree"]
      ? { "Next-Router-State-Tree": captured.headers["next-router-state-tree"] }
      : {}),
    ...(settings.deadline
      ? { "X-Maw3ady-Booking-Deadline": String(settings.deadline) }
      : {}),
    ...(settings.chunked || settings.incomplete
      ? { "Transfer-Encoding": "chunked" }
      : { "Content-Length": String(body.length) }),
  };
  return new Promise((resolve, reject) => {
    let finished = false;
    const started = performance.now();
    const request = http.request(target, { method: "POST", headers });
    const watchdog = setTimeout(
      () =>
        finish(new Error("Action probe exceeded the 35-second outer bound")),
      35000,
    );
    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      request.destroy();
      if (error) reject(error);
      else resolve(result);
    }
    request.on("error", () =>
      finish(new Error("Action probe connection failed")),
    );
    request.on("response", (response) => {
      const chunks = [];
      let size = 0;
      response.on("data", (chunk) => {
        size += chunk.length;
        if (size > 1024 * 1024)
          finish(new Error("Action probe response exceeded its read bound"));
        else chunks.push(chunk);
      });
      response.on("error", () =>
        finish(new Error("Action probe response failed")),
      );
      response.on("end", () =>
        finish(null, {
          status: response.statusCode,
          contentType: response.headers["content-type"] ?? "",
          text: Buffer.concat(chunks).toString("utf8"),
          elapsedMs: Math.round(performance.now() - started),
        }),
      );
    });
    request.flushHeaders();
    if (settings.incomplete) request.write(body.subarray(0, 1));
    else if (settings.chunked) {
      request.write(body.subarray(0, Math.floor(body.length / 2)));
      request.end(body.subarray(Math.floor(body.length / 2)));
    } else request.end(body);
  });
}

export async function run(options) {
  const g = await setupGenuine(options);
  const { f, customer, owner, context: c } = g;
  const checks = [],
    evidence = [];
  let browser,
    stage = "capture genuine booking action";
  const scopedState = async () => {
    const result = {};
    for (const relation of [
      "public.appointments",
      "public.appointment_revisions",
      "public.appointment_resources",
      "public.appointment_addons",
      "public.deposit_obligations",
      "public.deposit_attempts",
      "public.appointment_history",
      "maw3ady_private.booking_command_receipts",
      "maw3ady_private.booking_audit",
      "maw3ady_private.booking_notification_intents",
      "public.resources",
      "maw3ady_private.booking_catalog_mutations",
      "maw3ady_private.booking_catalog_history",
    ]) {
      const rows = (
        await f.db.query(
          `select to_jsonb(t) value from ${relation} t where shop_id=$1 order by to_jsonb(t)::text`,
          [c.shop.id],
        )
      ).rows;
      result[relation] = {
        count: rows.length,
        sha256: createHash("sha256").update(JSON.stringify(rows)).digest("hex"),
      };
    }
    return result;
  };
  const commandReceipt = async (id) =>
    (
      await f.db.query(
        "select result from maw3ady_private.booking_command_receipts where actor_user_id=$1 and request_id=$2",
        [customer.id, id],
      )
    ).rows[0]?.result;
  const cancel = async (receipt) =>
    ok(
      await g.call(owner, "booking_command", {
        operation: "cancel",
        acting_as: "owner",
        request_id: randomUUID(),
        appointment_id: receipt.appointment_id,
        expected_version: receipt.version,
        reason: "Fictional action forwarding acceptance cancellation",
      }),
      "release positive-control appointment",
    );
  const rememberCookies = async (context) => {
    const cookies = await context.cookies();
    f.remember(await sessionFromCookies(cookies));
    f.secrets.push(...cookies.map(({ value }) => value));
  };
  const record = (label, response) => {
    evidence.push({
      label,
      status: response.status,
      contentType: response.contentType,
      elapsedMs: response.elapsedMs,
    });
  };
  const rejected = (response, direct = false) => {
    assert(
      !response.contentType.startsWith("text/x-component"),
      "bounded rejection must not execute and render the action",
    );
    if (direct) assert.equal(response.status, 413);
    else
      assert(
        response.status === 503 ||
          response.status === 413 ||
          (response.status === 200 && response.text === "{}"),
        "Next may mask forwarded middleware 413/503 as an empty JSON result",
      );
  };
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const customerContext = await browser.newContext(),
      ownerContext = await browser.newContext();
    const customerPage = await customerContext.newPage(),
      ownerPage = await ownerContext.newPage();
    for (const page of [customerPage, ownerPage]) {
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(45000);
      page.on("dialog", (dialog) => dialog.accept());
    }
    const login = async (page, actor) => {
      await page.goto(`${options.appUrl}/login`);
      await page.getByLabel("Email address", { exact: true }).fill(actor.email);
      await page.getByLabel("Password", { exact: true }).fill(actor.password);
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await page.waitForURL("**/account");
      await rememberCookies(page.context());
    };
    await login(customerPage, customer);
    const bookPath = `/${c.citySlug}/${c.shopSlug}/book`;
    await customerPage.goto(`${options.appUrl}${bookPath}`);
    await customerPage
      .getByLabel("Service", { exact: true })
      .selectOption(c.service);
    await customerPage.getByLabel(/Fictional finishing extra/).check();
    await customerPage
      .getByLabel("Date in Beirut", { exact: true })
      .fill(c.date);
    await customerPage
      .getByRole("button", { name: "Find available times", exact: true })
      .click();
    await expect(
      customerPage.getByRole("heading", {
        name: "Review your appointment",
        exact: true,
      }),
    ).toBeVisible();
    await customerPage.getByRole("radio").first().check();
    await customerPage
      .getByLabel(
        "I have reviewed the price, time, cancellation and deposit terms.",
        { exact: true },
      )
      .check();
    const booking = await captureAction(customerPage, () =>
      customerPage
        .getByRole("button", { name: "Confirm booking", exact: true })
        .click(),
    );
    await customerPage.waitForURL(/\/account\/bookings\/[a-f\d-]{36}$/);
    await rememberCookies(customerContext);
    assert.equal(booking.command.operation, "create");
    await cancel(await commandReceipt(booking.command.request_id));

    const freshBooking = async () => {
      const availability = ok(
        await g.call(
          customer,
          "bookable_availability",
          {
            shop_id: c.shop.id,
            service_id: c.service,
            addon_ids: c.addonIds,
            staff_id: booking.command.staff_id,
            local_date: c.date,
          },
          c.date,
        ),
        "still eligible current free-slot probe",
      );
      assert(
        availability.slots.some(
          (slot) => slot.starts_at === booking.command.starts_at,
        ),
      );
      assert.equal(
        availability.quote.fingerprint,
        booking.command.quote_fingerprint,
      );
      return { ...booking.command, request_id: randomUUID() };
    };
    for (const route of [
      "/account",
      "/",
      "/Fictional/route/book",
      "/bad%20slug/shop",
      "/api/anything/book",
      "/dashboard/booking-settings/book",
    ]) {
      stage = `valid booking action forwarded from ${route}`;
      const command = await freshBooking();
      const response = await sendAction(
        options,
        customerContext,
        booking,
        route,
        actionBytes(booking, command),
      );
      record(stage, response);
      const receipt = await commandReceipt(command.request_id);
      assert(
        receipt?.appointment_id,
        "fresh cross-path action actually creates one appointment",
      );
      assert(response.contentType.startsWith("text/x-component"));
      await cancel(receipt);
      checks.push(
        `${stage}: genuine captured action and fresh key succeed, then explicit cancellation releases occupancy`,
      );
      for (const chunked of [false, true]) {
        stage = `8KiB booking body via ${route}, ${chunked ? "chunked" : "declared"}`;
        const fresh = await freshBooking(),
          before = await scopedState();
        const rejectedResponse = await sendAction(
          options,
          customerContext,
          booking,
          route,
          actionBytes(booking, fresh, 8193),
          { chunked },
        );
        record(stage, rejectedResponse);
        assert.deepEqual(
          await scopedState(),
          before,
          "oversized fresh action leaves all scoped booking state unchanged",
        );
        assert.equal(await commandReceipt(fresh.request_id), undefined);
        rejected(rejectedResponse);
        checks.push(stage);
      }
      stage = `incomplete booking body via ${route} keeps inherited 1500ms deadline`;
      const fresh = await freshBooking(),
        before = await scopedState();
      const responseSlow = await sendAction(
        options,
        customerContext,
        booking,
        route,
        actionBytes(booking, fresh),
        { incomplete: true, deadline: Date.now() + 1500 },
      );
      record(stage, responseSlow);
      assert(
        responseSlow.elapsedMs < 5000,
        "forwarding must not reset the earlier budget",
      );
      assert.deepEqual(await scopedState(), before);
      assert.equal(await commandReceipt(fresh.request_id), undefined);
      rejected(responseSlow);
      checks.push(stage);
    }
    stage = "caller cannot extend the 30-second streaming deadline";
    console.log(`Booking action forwarding: ${stage}`);
    const fresh = await freshBooking(),
      before = await scopedState();
    const capped = await sendAction(
      options,
      customerContext,
      booking,
      "/",
      actionBytes(booking, fresh),
      { incomplete: true, deadline: Date.now() + 90000 },
    );
    record(stage, capped);
    assert(capped.elapsedMs >= 29000 && capped.elapsedMs < 34000);
    assert.deepEqual(await scopedState(), before);
    assert.equal(await commandReceipt(fresh.request_id), undefined);
    rejected(capped);
    checks.push(stage);

    stage = "capture genuine current-version resource update";
    await login(ownerPage, owner);
    const resourcePath = `/dashboard/resources/${c.resources[0]}?shop=${c.shop.id}`;
    await ownerPage.goto(`${options.appUrl}${resourcePath}`);
    await ownerPage
      .getByLabel("Description (optional)", { exact: true })
      .fill("Fictional action forwarding control");
    const loaded = ownerPage.waitForEvent("load");
    const catalog = await captureAction(ownerPage, () =>
      ownerPage
        .getByRole("button", { name: "Save changes", exact: true })
        .click(),
    );
    await loaded;
    await rememberCookies(ownerContext);
    assert.equal(catalog.command.operation, "update_resource");
    const freshCatalog = async () => ({
      ...catalog.command,
      request_id: randomUUID(),
      expected_version: (
        await f.db.query("select version from public.resources where id=$1", [
          c.resources[0],
        ])
      ).rows[0].version,
      fields: {
        ...catalog.command.fields,
        description: `Fictional accepted probe ${randomUUID()}`,
      },
    });
    for (const route of ["/account", "/"]) {
      stage = `valid current-version catalog action forwarded from ${route}`;
      const command = await freshCatalog();
      const control = await sendAction(
        options,
        ownerContext,
        catalog,
        route,
        actionBytes(catalog, command),
      );
      record(stage, control);
      assert.equal(
        (
          await f.db.query("select version from public.resources where id=$1", [
            c.resources[0],
          ])
        ).rows[0].version,
        command.expected_version + 1,
      );
      assert(control.contentType.startsWith("text/x-component"));
      checks.push(stage);
      for (const chunked of [false, true]) {
        stage = `32KiB catalog body via ${route}, ${chunked ? "chunked" : "declared"}`;
        const candidate = await freshCatalog(),
          initial = await scopedState();
        const denied = await sendAction(
          options,
          ownerContext,
          catalog,
          route,
          actionBytes(catalog, candidate, 32769),
          { chunked },
        );
        record(stage, denied);
        assert.deepEqual(
          await scopedState(),
          initial,
          "oversized current-version catalog action has no persisted effect",
        );
        rejected(denied);
        checks.push(stage);
      }
    }
    return { checks, evidence, at: new Date().toISOString() };
  } catch (error) {
    await fs
      .writeFile(
        path.join(
          options.artifactDir,
          "booking-action-forwarding-first-failure.json",
        ),
        JSON.stringify(
          {
            stage,
            checks,
            evidence,
            error: error instanceof Error ? error.name : "unknown",
            message: f.secrets
              .filter(Boolean)
              .reduce(
                (value, secret) => value.replaceAll(secret, "[redacted]"),
                String(error?.message ?? "unknown"),
              )
              .slice(0, 1500),
          },
          null,
          2,
        ),
        { flag: "wx" },
      )
      .catch(() => {});
    throw new Error(
      `Booking action forwarding failed at ${stage}; ${error instanceof Error ? error.name : "unknown"}`,
    );
  } finally {
    await browser?.close();
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
