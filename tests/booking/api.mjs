import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { ok } from "../services/api.mjs";

export async function run(options, shared) {
  const g = shared ?? (await setupGenuine(options));
  const { f, owner, customer, reviewer, context: c } = g;
  const checks = [];
  let crossShop;
  let stage = "genuine public projection";
  const query = {
    shop_id: c.shop.id,
    service_id: c.service,
    addon_ids: c.addonIds,
    staff_id: null,
    local_date: c.date,
  };
  const expected = (response, status, message) => {
    assert.equal(
      response.status,
      status,
      `${message}: HTTP ${response.status}/${response.data?.code}`,
    );
    assert.equal(response.data?.message, message);
    assert.equal(response.data?.details, null);
    assert.equal(response.data?.hint, null);
  };
  const call = (actor, name, input, date) => g.call(actor, name, input, date);
  async function http(actor, boundary, input, extra = {}) {
    const csrf = randomBytes(32).toString("hex");
    const cookies = [`maw3ady-csrf=${csrf}`];
    if (actor)
      cookies.push(
        `maw3ady-session=base64-${Buffer.from(JSON.stringify(actor.session)).toString("base64url")}`,
      );
    const response = await fetch(`${options.appUrl}/api/booking/${boundary}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: options.appUrl,
        Cookie: cookies.join("; "),
        "X-CSRF-Token": csrf,
        ...extra.headers,
      },
      body: extra.body ?? JSON.stringify(input),
      redirect: "error",
      signal: AbortSignal.timeout(35000),
    });
    const data = await response.json();
    assert(response.headers.get("cache-control")?.includes("no-store"));
    assert.equal(response.headers.get("etag"), null);
    return {
      status: response.status,
      data,
      proof: response.headers.get("X-Maw3ady-Calendar"),
    };
  }
  async function detail(actor, id, shop = null) {
    return ok(
      await call(actor, "booking_appointment_detail", {
        appointment_id: id,
        shop_id: shop,
      }),
      "genuine detail",
    );
  }
  async function command(actor, input, date) {
    return ok(
      await call(actor, "booking_command", input, date),
      `genuine ${input.operation}`,
    );
  }
  function create(offer, index = 0, staff = null) {
    return {
      operation: "create",
      request_id: randomUUID(),
      shop_id: c.shop.id,
      service_id: c.service,
      addon_ids: c.addonIds,
      staff_id: staff,
      starts_at: offer.slots[index].starts_at,
      quote_fingerprint: offer.quote.fingerprint,
      customer_notes: "Fictional browser/API appointment",
    };
  }
  async function cancel(actor, a, acting_as = "owner") {
    return command(actor, {
      operation: "cancel",
      acting_as,
      request_id: randomUUID(),
      appointment_id: a.appointment_id,
      expected_version: a.version,
      reason: "Fictional API acceptance cancellation",
    });
  }
  async function state() {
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
    ])
      result[relation] = (
        await f.db.query(
          `select to_jsonb(t) value from ${relation} t where shop_id=$1 order by to_jsonb(t)::text`,
          [c.shop.id],
        )
      ).rows;
    return result;
  }
  async function waitForBlock(pid, count = 1) {
    const until = Date.now() + 4000;
    while (Date.now() < until) {
      if (
        (
          await f.db.query(
            "select count(*)>=$2 value from pg_stat_activity where $1=any(pg_blocking_pids(pid))",
            [pid, count],
          )
        ).rows[0].value
      )
        return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error(
      "Genuine REST request did not reach the observed SQL lock barrier",
    );
  }
  try {
    const publicProfile = ok(
      await call(null, "public_shop_booking_profile", {
        city_slug: c.citySlug,
        shop_slug: c.shopSlug,
      }),
      "anonymous public shop",
    );
    assert.deepEqual(
      Object.keys(publicProfile.shop).sort(),
      [
        "shop_id",
        "name",
        "city",
        "city_slug",
        "slug",
        "region",
        "neighborhood",
        "timezone",
        "categories",
        "public_description",
      ].sort(),
    );
    assert(
      publicProfile.services.some(
        (s) =>
          s.service_id === c.service &&
          s.addons.some((a) => a.addon_id === c.addonIds[0]),
      ),
    );
    assert(!JSON.stringify(publicProfile).includes(c.resources[0]));
    const publicOffer = ok(
      await call(null, "bookable_availability", query, c.date),
      "anonymous computed slots",
    );
    assert.equal(publicOffer.customer_eligibility, "not_evaluated");
    assert.equal(publicOffer.reservation, false);
    assert(publicOffer.slots.length > 0);
    assert(
      publicOffer.slots.every(
        (slot) =>
          Object.keys(slot).sort().join(",") ===
          "occupied_ends_at,starts_at,treatment_ends_at",
      ),
    );
    const before = await state();
    const again = ok(
      await call(null, "bookable_availability", query, c.date),
      "non-reserving repeat",
    );
    assert.deepEqual(again.slots, publicOffer.slots);
    assert.deepEqual(await state(), before);
    const firstParty = await http(null, "availability", query);
    assert.equal(firstParty.status, 200);
    assert.deepEqual(firstParty.data.slots, publicOffer.slots);
    assert.equal(firstParty.proof, await g.cal.calendarProof(c.date));
    const verified = await http(customer, "customer-availability", query);
    assert.equal(verified.status, 200);
    assert.equal(verified.data.customer_eligibility, "evaluated");
    for (const [boundary, input, extra, status, code] of [
      [
        "availability",
        { ...query, price_usd: "0.01" },
        {},
        400,
        "invalid_request",
      ],
      [
        "availability",
        query,
        { body: "x".repeat(4097) },
        413,
        "request_too_large",
      ],
      [
        "availability",
        query,
        { headers: { Origin: "https://untrusted.invalid" } },
        403,
        "csrf",
      ],
      ["customer-availability", query, {}, 401, "not_authorized"],
    ]) {
      const denied = await http(null, boundary, input, extra);
      assert.equal(denied.status, status);
      assert.equal(denied.data.error.code, code);
    }
    checks.push(
      "genuine anonymous/customer Data API and first-party HTTP projections, explicit eligibility, no reservation, strict validation/CSRF/size/auth/cache boundaries",
    );

    stage = "genuine customer books and owner sees";
    const input = create(publicOffer, 0, c.staff[0]);
    const booking = await command(customer, input, c.date);
    assert.equal(booking.status, "confirmed");
    assert.deepEqual(await command(customer, input, c.date), {
      ...booking,
      replayed: true,
    });
    expected(
      await call(
        customer,
        "booking_command",
        { ...input, customer_notes: "Changed payload" },
        c.date,
      ),
      409,
      "request_key_reused",
    );
    expected(
      await call(
        owner,
        "booking_command",
        { ...input, request_id: randomUUID(), customer_id: customer.id },
        c.date,
      ),
      400,
      "invalid_request",
    );
    const own = await detail(customer, booking.appointment_id),
      visible = await detail(owner, booking.appointment_id, c.shop.id);
    assert.equal(own.mode, "customer");
    assert(!("customer" in own));
    assert(!("resources" in own));
    assert.equal(visible.mode, "owner");
    assert.equal(visible.customer.user_id, customer.id);
    assert.equal(visible.customer.email, customer.email);
    assert.equal(visible.resources.length, 2);
    assert.deepEqual(
      new Set(visible.resources.map((r) => r.resource_id)),
      new Set(c.resources),
    );
    assert.equal(visible.staff.staff_id, c.staff[0]);
    assert.equal(visible.addons[0].addon_id, c.addonIds[0]);
    const other = await f.account();
    expected(
      await call(other, "booking_appointment_detail", {
        appointment_id: booking.appointment_id,
        shop_id: null,
      }),
      404,
      "unavailable",
    );
    for (const relation of [
      "appointments",
      "appointment_revisions",
      "appointment_resources",
      "staff_weekly_hours",
      "staff_time_off",
      "resource_unavailability",
    ])
      for (const actor of [customer, owner, other]) {
        const response = await f.request(`/rest/v1/${relation}?select=*`, {
          token: actor.session.access_token,
          method: "GET",
        });
        assert(
          [401, 403, 404].includes(response.status),
          `Raw ${relation} must not be exposed`,
        );
      }
    for (const actor of [null, customer, owner, other]) {
      const response = await f.request(
        // Allocations belong to immutable revisions. Disambiguate the history
        // relationship from the head's current-revision foreign key.
        "/rest/v1/appointments?select=*,appointment_revisions!appointment_revisions_appointment_id_shop_id_fkey(*,appointment_resources(*))",
        { token: actor?.session.access_token, method: "GET" },
      );
      assert(
        [401, 403, 404].includes(response.status),
        "A joined REST projection must not expose raw appointment, interval or allocation facts",
      );
    }
    await f.db.query(
      "insert into public.shop_members(shop_id,user_id,role,is_active,accepted_at) values($1,$2,'manager',true,clock_timestamp())",
      [c.shop.id, other.id],
    );
    expected(
      await call(other, "booking_appointments", {
        shop_id: c.shop.id,
        cursor: null,
        page_size: 25,
      }),
      404,
      "unavailable",
    );
    for (const name of [
      "booking_appointment_history",
      "booking_deposit_attempts",
    ]) {
      for (const [actor, shop, mode] of [
        [customer, null, "customer"],
        [owner, c.shop.id, "owner"],
      ]) {
        const page = ok(
          await call(actor, name, {
            appointment_id: booking.appointment_id,
            shop_id: shop,
            cursor: null,
            page_size: 25,
          }),
          "genuine protected booking page",
        );
        assert.equal(page.mode, mode);
        assert.equal(page.appointment_id, booking.appointment_id);
        assert.equal(page.next_cursor, null);
        assert.equal(
          page.items.length,
          name === "booking_appointment_history" ? 1 : 0,
        );
      }
      for (const [actor, shop] of [
        [other, null],
        [other, c.shop.id],
        [reviewer, c.shop.id],
        [owner, null],
        [customer, c.shop.id],
      ])
        expected(
          await call(actor, name, {
            appointment_id: booking.appointment_id,
            shop_id: shop,
            cursor: null,
            page_size: 25,
          }),
          404,
          "unavailable",
        );
      assert.equal(
        (
          await call(null, name, {
            appointment_id: booking.appointment_id,
            shop_id: null,
            cursor: null,
            page_size: 25,
          })
        ).status,
        401,
      );
      expected(
        await call(owner, name, {
          appointment_id: booking.appointment_id,
          shop_id: c.shop.id,
          cursor: null,
          page_size: 51,
        }),
        400,
        "invalid_request",
      );
    }
    const menuPage = ok(
      await call(null, "public_booking_services", {
        shop_id: c.shop.id,
        cursor: null,
        page_size: 25,
      }),
      "genuine public menu page",
    );
    assert.equal(menuPage.shop_id, c.shop.id);
    assert(menuPage.services.some((s) => s.service_id === c.service));
    assert.equal(menuPage.next_cursor, null);
    assert.equal(own.offering_options.page_loaded, false);
    assert.deepEqual(own.offering_options.services, []);
    assert.equal(own.offering_options.selected_service.service_id, c.service);
    for (const [actor, shop, mode] of [
      [customer, null, "customer"],
      [owner, c.shop.id, "owner"],
    ]) {
      const page = ok(
        await call(actor, "appointment_booking_services", {
          appointment_id: booking.appointment_id,
          shop_id: shop,
          cursor: null,
          page_size: 25,
        }),
        "genuine protected offering page",
      );
      assert.equal(page.mode, mode);
      assert(page.services.some((s) => s.service_id === c.service));
      assert.equal(page.next_cursor, null);
    }
    for (const [actor, shop] of [
      [other, null],
      [other, c.shop.id],
      [reviewer, c.shop.id],
      [owner, null],
      [customer, c.shop.id],
    ])
      expected(
        await call(actor, "appointment_booking_services", {
          appointment_id: booking.appointment_id,
          shop_id: shop,
          cursor: null,
          page_size: 25,
        }),
        404,
        "unavailable",
      );
    await cancel(owner, booking);
    checks.push(
      "genuine explicit-staff create with full add-on/resource selection; exact response-loss retry; owner-only contact/allocation; complete protected paging positive and customer/manager/admin/context denials; raw-table denials",
    );

    stage = "genuine platform blocks, customer Auth facts and retained reads";
    const second = await command(customer, create(publicOffer), c.date);
    const block = await call(reviewer, "booking_customer_block", {
      request_id: randomUUID(),
      operation: "platform_block",
      shop_id: null,
      user_id: customer.id,
      expected_version: null,
      reason: "Fictional platform acceptance block",
    });
    ok(block, "genuine MFA owner-admin block");
    expected(
      await call(customer, "bookable_availability", query, c.date),
      403,
      "booking_not_allowed",
    );
    assert.equal(
      (await detail(customer, second.appointment_id)).version,
      second.version,
    );
    expected(
      await call(
        owner,
        "appointment_reschedule_availability",
        {
          appointment_id: second.appointment_id,
          expected_version: second.version,
          service_id: c.service,
          addon_ids: c.addonIds,
          staff_id: null,
          local_date: c.date,
        },
        c.date,
      ),
      403,
      "booking_not_allowed",
    );
    ok(
      await call(reviewer, "booking_customer_block", {
        request_id: randomUUID(),
        operation: "platform_unblock",
        shop_id: null,
        user_id: customer.id,
        expected_version: 1,
        reason: "Fictional platform acceptance unblock",
      }),
      "genuine MFA unblock",
    );
    await f.db.query(
      "update auth.users set banned_until=clock_timestamp()+interval '1 hour' where id=$1",
      [customer.id],
    );
    try {
      expected(
        await call(customer, "booking_appointment_detail", {
          appointment_id: second.appointment_id,
          shop_id: null,
        }),
        401,
        "not_authorized",
      );
      expected(
        await call(
          owner,
          "appointment_reschedule_availability",
          {
            appointment_id: second.appointment_id,
            expected_version: second.version,
            service_id: c.service,
            addon_ids: c.addonIds,
            staff_id: null,
            local_date: c.date,
          },
          c.date,
        ),
        403,
        "booking_not_allowed",
      );
    } finally {
      await f.db.query("update auth.users set banned_until=null where id=$1", [
        customer.id,
      ]);
    }
    await cancel(owner, second);
    checks.push(
      "genuine MFA admin platform block/unblock; blocked customers retain own detail, new occupation denies; owner move rechecks current customer's live Auth facts",
    );

    stage = "independent first-booking versus absent-row global block races";
    crossShop = await setupGenuine(options);
    const cc = crossShop.context;
    const crossQuery = {
      shop_id: cc.shop.id,
      service_id: cc.service,
      addon_ids: cc.addonIds,
      staff_id: null,
      local_date: cc.date,
    };
    const crossOffer = ok(
      await crossShop.call(null, "bookable_availability", crossQuery, cc.date),
      "second genuine shop offering",
    );
    const crossInput = () => ({
      ...create(crossOffer),
      shop_id: cc.shop.id,
      service_id: cc.service,
      addon_ids: cc.addonIds,
    });
    const raceCustomer = await f.account();
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from public.customers where user_id=$1",
          [raceCustomer.id],
        )
      ).rows[0].n,
      0,
    );
    const guard = await options.connect();
    async function setGenuine(actor, proof) {
      await g.refreshActor(actor);
      const claims = JSON.parse(
        Buffer.from(actor.session.access_token.split(".")[1], "base64url"),
      );
      await guard.query("begin");
      await guard.query("set local statement_timeout='12s'");
      await guard.query("set local role authenticated");
      await guard.query(
        "select set_config('request.jwt.claims',$1,true),set_config('request.headers',$2,true)",
        [
          JSON.stringify(claims),
          JSON.stringify(proof ? { "x-maw3ady-calendar": proof } : {}),
        ],
      );
    }
    try {
      const blockInput = {
        request_id: randomUUID(),
        operation: "platform_block",
        shop_id: null,
        user_id: raceCustomer.id,
        expected_version: null,
        reason: "Fictional absent-row global guard race",
      };
      await setGenuine(reviewer);
      await guard.query("select public.booking_customer_block($1)", [
        JSON.stringify(blockInput),
      ]);
      const pid = (await guard.query("select pg_backend_pid() pid")).rows[0]
        .pid;
      const competing = call(raceCustomer, "customer_booking_profile_command", {
        request_id: randomUUID(),
        expected_version: null,
        full_name: "Fictional Global Guard Customer",
        phone: "+96170000001",
      });
      await waitForBlock(pid);
      await guard.query("commit");
      ok(
        await competing,
        "profile created after Auth-level block; profile editing remains permitted",
      );
      for (const response of await Promise.all([
        call(raceCustomer, "booking_command", create(publicOffer, 8), c.date),
        crossShop.call(raceCustomer, "booking_command", crossInput(), cc.date),
      ]))
        expected(response, 403, "booking_not_allowed");
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int n from public.appointments a join public.customers c on c.id=a.customer_id where c.user_id=$1",
            [raceCustomer.id],
          )
        ).rows[0].n,
        0,
      );
      ok(
        await call(reviewer, "booking_customer_block", {
          ...blockInput,
          request_id: randomUUID(),
          operation: "platform_unblock",
          expected_version: 1,
        }),
        "unblock global race customer",
      );
      await setGenuine(reviewer);
      await guard.query("select public.booking_customer_block($1)", [
        JSON.stringify({
          ...blockInput,
          request_id: randomUUID(),
          expected_version: 2,
        }),
      ]);
      const both = [
        call(raceCustomer, "booking_command", create(publicOffer, 8), c.date),
        crossShop.call(raceCustomer, "booking_command", crossInput(), cc.date),
      ];
      await waitForBlock(pid, 2);
      await guard.query("commit");
      for (const response of await Promise.all(both))
        expected(response, 403, "booking_not_allowed");
      ok(
        await call(reviewer, "booking_customer_block", {
          ...blockInput,
          request_id: randomUUID(),
          operation: "platform_unblock",
          expected_version: 3,
        }),
        "unblock both-shop race",
      );
      await setGenuine(raceCustomer, await g.cal.calendarProof(c.date));
      const first = (
        await guard.query("select public.booking_command($1) value", [
          JSON.stringify(create(publicOffer, 8)),
        ])
      ).rows[0].value;
      const blockAfter = call(reviewer, "booking_customer_block", {
        ...blockInput,
        request_id: randomUUID(),
        expected_version: 4,
      });
      await waitForBlock(pid);
      await guard.query("commit");
      ok(await blockAfter, "global block after committed booking");
      assert.equal(
        (await detail(raceCustomer, first.appointment_id)).status,
        "confirmed",
      );
      expected(
        await crossShop.call(
          raceCustomer,
          "booking_command",
          crossInput(),
          cc.date,
        ),
        403,
        "booking_not_allowed",
      );
      await cancel(owner, first);
      checks.push(
        "genuine MFA Auth-user block precedes customer profile creation without bypass; two shops concurrently wait behind the same global guard and both deny; booking first commits one retained appointment before block, with no implicit cancellation",
      );
    } finally {
      await guard.query("rollback");
      await guard.end();
    }

    stage = "genuine post-wait membership, session and entitlement authority";
    const authorityGate = await options.connect();
    async function heldShop() {
      await authorityGate.query("begin");
      await authorityGate.query(
        "select id from public.shops where id=$1 for update",
        [c.shop.id],
      );
      return (await authorityGate.query("select pg_backend_pid() id")).rows[0]
        .id;
    }
    try {
      const current = ok(
        await call(customer, "bookable_availability", query, c.date),
        "authority offering",
      );
      const memberAppointment = await command(
        customer,
        create(current),
        c.date,
      );
      const memberInput = {
        operation: "cancel",
        acting_as: "owner",
        request_id: randomUUID(),
        appointment_id: memberAppointment.appointment_id,
        expected_version: 1,
        reason: "Fictional membership barrier cancellation",
      };
      const memberBefore = await state();
      try {
        const pid = await heldShop(),
          waiting = call(owner, "booking_command", memberInput);
        await waitForBlock(pid);
        await f.db.query(
          "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
          [c.shop.id, owner.id],
        );
        await authorityGate.query("commit");
        expected(await waiting, 404, "unavailable");
        assert.deepEqual(await state(), memberBefore);
      } finally {
        await authorityGate.query("rollback");
        await f.db.query(
          "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
          [c.shop.id, owner.id],
        );
      }
      assert.equal((await command(owner, memberInput)).replayed, false);

      const expiring = await f.account();
      ok(
        await call(expiring, "customer_booking_profile_command", {
          request_id: randomUUID(),
          expected_version: null,
          full_name: "Fictional Expiring Session",
          phone: "+96170000002",
        }),
        "expiring genuine customer",
      );
      await g.refreshActor(expiring);
      const session = JSON.parse(
        Buffer.from(expiring.session.access_token.split(".")[1], "base64url"),
      ).session_id;
      const sessionInput = create(current),
        sessionBefore = await state();
      try {
        const pid = await heldShop();
        const expires = (
          await f.db.query(
            "update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1 returning not_after",
            [session],
          )
        ).rows[0].not_after.getTime();
        const waiting = call(expiring, "booking_command", sessionInput, c.date);
        await waitForBlock(pid);
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, expires - Date.now() + 150)),
        );
        await authorityGate.query("commit");
        expected(await waiting, 401, "not_authorized");
        assert.deepEqual(await state(), sessionBefore);
      } finally {
        await authorityGate.query("rollback");
        await f.db.query(
          "update auth.sessions set not_after=null where id=$1",
          [session],
        );
      }
      const sessionRecovered = await command(expiring, sessionInput, c.date);
      assert.equal(sessionRecovered.replayed, false);
      await cancel(owner, sessionRecovered);

      const trial = (
        await f.db.query(
          "select s.created_at::text created_at,b.trial_started_at::text trial_started_at,b.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions b on b.shop_id=s.id where s.id=$1",
          [c.shop.id],
        )
      ).rows[0];
      const trialInput = create(current),
        trialBefore = await state();
      try {
        await f.db.query("begin");
        await f.db.query(
          "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '2 seconds' where id=$1",
          [c.shop.id],
        );
        const expires = (
          await f.db.query(
            "update public.subscriptions b set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where b.shop_id=s.id and s.id=$1 returning b.trial_ends_at",
            [c.shop.id],
          )
        ).rows[0].trial_ends_at.getTime();
        await f.db.query("commit");
        const pid = await heldShop(),
          waiting = call(customer, "booking_command", trialInput, c.date);
        await waitForBlock(pid);
        await new Promise((resolve) =>
          setTimeout(resolve, Math.max(0, expires - Date.now() + 150)),
        );
        await authorityGate.query("commit");
        expected(await waiting, 403, "entitlement_unavailable");
        assert.deepEqual(await state(), trialBefore);
      } finally {
        await authorityGate.query("rollback");
        await f.db.query("rollback");
        await f.db.query("begin");
        await f.db.query("update public.shops set created_at=$2 where id=$1", [
          c.shop.id,
          trial.created_at,
        ]);
        await f.db.query(
          "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
          [c.shop.id, trial.trial_started_at, trial.trial_ends_at],
        );
        await f.db.query("commit");
      }
      const trialRecovered = await command(customer, trialInput, c.date);
      assert.equal(trialRecovered.replayed, false);
      await cancel(owner, trialRecovered);
      checks.push(
        "genuine provider sessions across observed shop waits recheck owner membership, naturally expiring session not_after and intact trial at the post-wait point; all denied effects roll back and the unchanged keys recover after fixture restoration",
      );
    } finally {
      await authorityGate.query("rollback");
      await authorityGate.end();
    }

    const deadlineFailures = [];
    let deadlineBegan;
    let deadlineEventStart = f.events.length;
    let deadlineRpc = "bookable_availability";
    const retainDeadlineFailure = async (error) => {
      deadlineFailures.push({ stage, error });
      await fs.appendFile(
        path.join(options.artifactDir, "booking-api-deadline-failures.jsonl"),
        JSON.stringify({
          stage,
          elapsedMs:
            deadlineBegan === undefined ? null : Date.now() - deadlineBegan,
          // Dispatch-only timing is separate from the original gate timer,
          // which also includes fixture refresh/calendar proof work.
          lastRequest:
            deadlineBegan === undefined
              ? null
              : (f.events
                  .slice(deadlineEventStart)
                  .findLast(
                    (event) =>
                      event.path === `/rest/v1/rpc/${deadlineRpc}` &&
                      Date.parse(event.startedAt) >= deadlineBegan,
                  ) ?? null),
          name: error.name,
          code: error.code,
          message: f.secrets
            .filter(Boolean)
            .reduce(
              (value, secret) => value.replaceAll(secret, "[redacted]"),
              String(error.message),
            )
            .slice(0, 1500),
        }) + "\n",
      );
    };
    stage = "PostgREST actual read statement deadline";
    const gate = await options.connect();
    try {
      await gate.query("begin");
      await gate.query("lock table public.services in access exclusive mode");
      const pid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
      const began = Date.now();
      deadlineBegan = began;
      deadlineEventStart = f.events.length;
      const waiting = call(null, "bookable_availability", query, c.date);
      await waitForBlock(pid);
      const response = await waiting,
        elapsed = Date.now() - began;
      expected(response, 503, "temporarily_unavailable");
      assert(
        elapsed >= 4200 && elapsed < 8500,
        `Read timer elapsed ${elapsed}ms`,
      );
      checks.push(
        `actual PostgREST read statement_timeout cancels an observed relation-lock wait (${elapsed}ms)`,
      );
    } catch (error) {
      // The independent mutation deadline still needs evidence. Preserve this
      // failure and fail the complete lane after both original assertions run.
      await retainDeadlineFailure(error);
    } finally {
      await gate.query("rollback");
      await gate.end();
    }

    stage = "PostgREST actual mutation deadline and atomic rollback";
    deadlineBegan = undefined;
    deadlineEventStart = f.events.length;
    deadlineRpc = "booking_command";
    const fresh = ok(
      await call(customer, "bookable_availability", query, c.date),
      "fresh timeout offering",
    );
    const timeoutInput = create(fresh),
      unchanged = await state();
    await f.db.query(
      "create function maw3ady_private.booking_acceptance_delay() returns trigger language plpgsql set search_path='' as $fn$ begin perform pg_catalog.pg_sleep(12);return new;end $fn$",
    );
    try {
      assert(/^[0-9a-f-]{36}$/i.test(timeoutInput.request_id));
      assert(/^[0-9a-f-]{36}$/i.test(customer.id));
      await f.db.query(
        `create trigger booking_acceptance_delay after insert on maw3ady_private.booking_command_receipts for each row when (new.request_id='${timeoutInput.request_id}'::uuid and new.actor_user_id='${customer.id}'::uuid) execute function maw3ady_private.booking_acceptance_delay()`,
      );
      const began = Date.now();
      deadlineBegan = began;
      deadlineEventStart = f.events.length;
      const response = await call(
          customer,
          "booking_command",
          timeoutInput,
          c.date,
        ),
        elapsed = Date.now() - began;
      expected(response, 503, "temporarily_unavailable");
      assert(
        elapsed >= 9000 && elapsed < 14000,
        `Mutation timer elapsed ${elapsed}ms`,
      );
      assert.deepEqual(await state(), unchanged);
      checks.push(
        `actual PostgREST mutation statement_timeout (${elapsed}ms) rolls back appointment/allocations/snapshot/receipt/history/audit/notification atomically`,
      );
    } catch (error) {
      await retainDeadlineFailure(error);
    } finally {
      await f.db.query(
        "drop trigger if exists booking_acceptance_delay on maw3ady_private.booking_command_receipts",
      );
      await f.db.query(
        "drop function if exists maw3ady_private.booking_acceptance_delay()",
      );
    }
    // Even an unexpected transport error must leave no partial mutation before
    // the original same-key recovery check. A failed deadline stays failed.
    assert.deepEqual(await state(), unchanged);
    const recovered = await command(customer, timeoutInput, c.date);
    assert.equal(recovered.replayed, false);
    await cancel(owner, recovered);
    checks.push(
      "same request safely succeeds after a timed-out rolled-back transaction; no phantom receipt or allocation",
    );
    if (deadlineFailures.length) {
      stage = deadlineFailures[0].stage;
      throw deadlineFailures[0].error;
    }
    return { checks, events: f.events, at: new Date().toISOString() };
  } catch (error) {
    await fs.writeFile(
      path.join(options.artifactDir, "booking-api-first-failure.json"),
      JSON.stringify(
        {
          stage,
          checks,
          error: {
            name: error.name,
            code: error.code,
            message: f.secrets
              .filter(Boolean)
              .reduce(
                (value, secret) => value.replaceAll(secret, "[redacted]"),
                String(error.message),
              )
              .slice(0, 1500),
          },
          events: f.events.slice(-15),
        },
        null,
        2,
      ),
    );
    throw error;
  } finally {
    if (crossShop) {
      await crossShop.f.db.end();
      options.assertCleanDiagnostics(crossShop.f.secrets);
      crossShop.f.secrets.length = 0;
    }
    if (!shared) {
      await f.db.end();
      options.assertCleanDiagnostics(f.secrets);
      f.secrets.length = 0;
    }
  }
}
