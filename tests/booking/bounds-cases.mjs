import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { week } from "../availability/vectors.mjs";

// Source catalogs/weeks below are labelled SQL fixtures. Configuration, booking,
// retirement and cancellation use ordinary RPCs. The caller owns the runtime.
export async function runBoundsCases(h) {
  const {
    db,
    fixture,
    actor,
    rpc,
    fail,
    context,
    owner,
    approver,
    city,
    catalog,
    date,
    proof,
    availability,
    create,
    cancel,
    detail,
    onStage,
  } = h;
  const checks = [],
    user = await actor("Fictional positive boundary customer");
  await rpc(user, "customer_booking_profile_command", {
    request_id: randomUUID(),
    expected_version: null,
    full_name: user.name,
    phone: "+96170000000",
  });
  const c = await context(owner, approver, city, catalog, "positive-bounds"),
    addonIds = [c.addon, ...Array.from({ length: 9 }, () => randomUUID())],
    requirements = ["equipment", "room", "station"].map((resource_type) => ({
      resource_type,
      quantity: 10,
    })),
    extraResources = requirements.flatMap(({ resource_type }) =>
      Array.from(
        { length: resource_type === "equipment" ? 8 : 10 },
        (_, i) => ({
          id: randomUUID(),
          resource_type,
          name: `Fictional maximum ${resource_type} ${i + 1}`,
          display_order: i + (resource_type === "equipment" ? 2 : 0),
        }),
      ),
    ),
    resourceIds = [...c.resources, ...extraResources.map((r) => r.id)];
  const mutate = (operation, target_id, expected_version, fields) =>
    rpc(owner, "mutate_owner_booking_catalog", {
      operation,
      request_id: randomUUID(),
      shop_id: c.shop,
      target_id,
      expected_version,
      fields,
    });
  async function immutableFacts(id) {
    const result = {};
    for (const table of [
      "public.appointment_revisions",
      "public.appointment_addons",
      "public.appointment_resources",
    ])
      result[table] = (
        await db.query(
          `select to_jsonb(t) value from ${table} t where appointment_id=$1 order by to_jsonb(t)::text`,
          [id],
        )
      ).rows;
    return result;
  }
  async function shopFacts() {
    const result = {};
    for (const table of [
      "public.appointments",
      "public.appointment_revisions",
      "public.appointment_addons",
      "public.appointment_resources",
      "public.deposit_obligations",
      "public.deposit_attempts",
      "public.appointment_history",
      "public.shop_customers",
      "maw3ady_private.booking_command_receipts",
      "maw3ady_private.booking_audit",
      "maw3ady_private.booking_notification_intents",
    ])
      result[table] = (
        await db.query(
          `select to_jsonb(t) value from ${table} t where shop_id=$1 order by to_jsonb(t)::text`,
          [c.shop],
        )
      ).rows;
    result.delivery = (
      await db.query(
        "select to_jsonb(d) value from maw3ady_private.booking_notification_delivery d join maw3ady_private.booking_notification_intents i on i.id=d.intent_id where i.shop_id=$1 order by d.intent_id",
        [c.shop],
      )
    ).rows;
    result.notifications = (
      await db.query(
        "select to_jsonb(n) value from public.booking_notifications n join public.appointments a on a.id=n.appointment_id where a.shop_id=$1 order by n.intent_id",
        [c.shop],
      )
    ).rows;
    return result;
  }
  async function assertMaximumBooking(booked, expectedQuote) {
    assert.equal(booked.status, "confirmed");
    const revision = (
      await db.query(
        "select staff_id,requested_staff_id,total_amount_usd::text amount,extract(epoch from treatment_ends_at-starts_at)/60 treatment_minutes,extract(epoch from occupied_ends_at-treatment_ends_at)/60 buffer_minutes,extract(epoch from occupied_ends_at-starts_at)/60 occupied_minutes,snapshot from public.appointment_revisions where appointment_id=$1 and revision=1",
        [booked.appointment_id],
      )
    ).rows[0];
    assert.equal(Number(revision.amount), 10000);
    assert.equal(Number(revision.treatment_minutes), 720);
    assert.equal(Number(revision.buffer_minutes), 60);
    assert.equal(Number(revision.occupied_minutes), 780);
    assert.equal(revision.requested_staff_id, null);
    assert.equal(
      revision.staff_id,
      c.staff[0],
      "Any staff resolves to the qualifying first staff",
    );
    assert.deepEqual(revision.snapshot.quote, expectedQuote);
    assert.deepEqual(revision.snapshot.requirements, requirements);
    assert.equal(revision.snapshot.service_version, 1);
    assert.equal(revision.snapshot.configuration_version, 2);
    assert.deepEqual(
      revision.snapshot.addon_versions,
      Object.fromEntries(addonIds.map((id) => [id, 1])),
    );
    const allocations = (
      await db.query(
        "select a.resource_id,a.resource_type,a.name_snapshot,a.resource_version,r.name current_name,r.version current_version,r.shop_id from public.appointment_resources a join public.resources r on r.id=a.resource_id and r.shop_id=a.shop_id where a.appointment_id=$1 and a.revision=1 order by a.resource_id",
        [booked.appointment_id],
      )
    ).rows;
    assert.equal(allocations.length, 30);
    assert.deepEqual(
      new Set(allocations.map((r) => r.resource_id)),
      new Set(resourceIds),
    );
    for (const { resource_type, quantity } of requirements)
      assert.equal(
        allocations.filter((r) => r.resource_type === resource_type).length,
        quantity,
      );
    for (const unit of allocations) {
      assert.equal(unit.shop_id, c.shop);
      assert.equal(unit.name_snapshot, unit.current_name);
      assert.equal(unit.resource_version, unit.current_version);
    }
    const extras = (
      await db.query(
        "select a.addon_id,a.snapshot,s.name,s.price_usd::text price,s.duration_minutes,s.version from public.appointment_addons a join public.addons s on s.id=a.addon_id and s.shop_id=a.shop_id where a.appointment_id=$1 and a.revision=1 order by a.addon_id",
        [booked.appointment_id],
      )
    ).rows;
    assert.equal(extras.length, 10);
    assert.deepEqual(new Set(extras.map((a) => a.addon_id)), new Set(addonIds));
    assert.equal(
      extras.reduce((sum, a) => sum + a.snapshot.duration_minutes, 5),
      720,
    );
    for (const extra of extras) {
      assert.equal(extra.snapshot.addon_id, extra.addon_id);
      assert.equal(extra.snapshot.name, extra.name);
      assert.equal(extra.snapshot.price_usd, "1000.00");
      assert.equal(Number(extra.price), 1000);
      assert.equal(extra.snapshot.duration_minutes, extra.duration_minutes);
      assert.equal(extra.snapshot.version, extra.version);
    }
    const ownerView = await detail(owner, booked.appointment_id, c.shop),
      customerView = await detail(user, booked.appointment_id);
    assert.equal(ownerView.resources.length, 30);
    assert.equal(customerView.addons.length, 10);
    assert.equal(customerView.total_amount_usd, "10000.00");
    assert(!Object.hasOwn(customerView, "resources"));
  }

  onStage("C18 positive maximum source fixture: 30 resources and 10 add-ons");
  await fixture(async () => {
    await db.query(
      "update public.services set price_usd=0,duration_minutes=5,buffer_minutes=60 where id=$1",
      [c.service],
    );
    await db.query(
      "update public.addons set price_usd=1000,duration_minutes=71 where id=$1",
      [c.addon],
    );
    await db.query(
      "insert into public.addons(id,shop_id,name,display_order,price_usd,duration_minutes,version,is_active,created_by,updated_by,created_at,updated_at) select id,$2,'Fictional maximum extra '||ordinality,ordinality,1000,case when ordinality=9 then 76 else 71 end,1,true,$3,$3,clock_timestamp(),clock_timestamp() from unnest($1::uuid[]) with ordinality a(id,ordinality)",
      [addonIds.slice(1), c.shop, owner.id],
    );
    await db.query(
      "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) select id,$2,resource_type,name,display_order,1,true,$3,$3,clock_timestamp(),clock_timestamp() from jsonb_to_recordset($1::jsonb) r(id uuid,resource_type text,name text,display_order integer)",
      [JSON.stringify(extraResources), c.shop, owner.id],
    );
    const allDay = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [i, [["00:00", "24:00"]]]),
    );
    await db.query(
      "update public.shop_weekly_hours set days=$2 where shop_id=$1",
      [c.shop, JSON.stringify(week(allDay))],
    );
    await db.query(
      "update public.staff_weekly_hours set days=$2 where shop_id=$1",
      [c.shop, JSON.stringify(week(allDay, true))],
    );
  });
  const configured = await mutate("configure_service", c.service, 1, {
    is_bookable_online: true,
    requirements_configured: true,
    addons_configured: true,
    requirements,
    addon_ids: addonIds,
    requires_deposit: false,
    deposit_amount_usd: null,
    payment_deadline_hours: null,
    payment_instructions: null,
    deposit_refundable: true,
    deposit_refund_deadline_hours: 24,
  });
  assert.equal(configured.version, 2);
  const offer = await availability(user, c, date, null, addonIds);
  assert(offer.slots.length > 0);
  assert.equal(offer.quote.service.price_usd, "0.00");
  assert.equal(offer.quote.total_amount_usd, "10000.00");
  assert.equal(offer.quote.treatment_duration_minutes, 720);
  assert.equal(offer.quote.buffer_minutes, 60);
  assert.equal(offer.quote.addons.length, 10);
  const command = create(c, offer.quote, offer.slots[0], null, addonIds);
  onStage("C18 ordinary booking reaches every approved positive aggregate cap");
  const booked = await rpc(user, "booking_command", command, proof);
  await assertMaximumBooking(booked, offer.quote);
  const immutable = await immutableFacts(booked.appointment_id);
  // Privileged negative integrity fixtures still cannot rewrite booked facts.
  for (const [table, change] of [
    ["public.appointment_revisions", "total_amount_usd=9999"],
    ["public.appointment_addons", "snapshot='{}'::jsonb"],
    [
      "public.appointment_resources",
      "name_snapshot='Fictional attempted rewrite'",
    ],
  ])
    await fail(
      () =>
        fixture(() =>
          db.query(`update ${table} set ${change} where appointment_id=$1`, [
            booked.appointment_id,
          ]),
        ),
      "42501",
      "immutable_booking_history",
    );
  assert.deepEqual(await immutableFacts(booked.appointment_id), immutable);
  await cancel(owner, booked);
  const released = await availability(user, c, date, null, addonIds),
    freeSlot = released.slots.find(
      (slot) => slot.starts_at === command.starts_at,
    );
  assert(
    freeSlot,
    "cancellation releases the full 780-minute, 30-resource occupancy",
  );
  const retry = create(c, released.quote, freeSlot, null, addonIds),
    retiredId = extraResources.find((r) => r.resource_type === "station").id;
  const retired = await mutate("set_resource_active", retiredId, 1, {
    is_active: false,
  });
  try {
    onStage(
      "C18 one missing station rejects a fresh valid maximum booking atomically",
    );
    const unavailable = await availability(user, c, date, null, addonIds);
    assert.deepEqual(unavailable.slots, []);
    assert.equal(unavailable.quote.fingerprint, released.quote.fingerprint);
    const before = await shopFacts();
    await fail(
      () => rpc(user, "booking_command", retry, proof),
      "PT409",
      "slot_unavailable",
    );
    assert.deepEqual(await shopFacts(), before);
    assert.deepEqual(await immutableFacts(booked.appointment_id), immutable);
  } finally {
    await mutate("set_resource_active", retiredId, retired.version, {
      is_active: true,
    });
  }
  // The same failed key succeeds once supply is restored; the failed attempt did
  // not consume the key, create another head, or partially allocate any unit.
  const recovered = await rpc(user, "booking_command", retry, proof);
  await assertMaximumBooking(recovered, released.quote);
  assert.deepEqual(await immutableFacts(booked.appointment_id), immutable);
  await cancel(owner, recovered);
  checks.push(
    "C18 ordinary configuration and successful Any-staff booking reach 3 resource types x10 distinct units,10 selected add-ons,USD10000.00,720 treatment minutes and60 buffer minutes; authoritative same-shop allocations, versions and immutable snapshots match all caps",
    "C18 cancelling releases all30 units for the same780-minute interval; one ordinary station retirement yields zero slots and fresh-key PT409 with unchanged appointment/revision/allocation/receipt/history/audit/outbox state; restoration allows that identical failed key to book, preserving the original snapshots",
  );
  return checks;
}
