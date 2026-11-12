import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { appointmentFacts } from "./lifecycle-cases.mjs";

// The harness owns the disposable target. Catalog changes below are explicitly
// labelled source fixtures; booking, rescheduling and every read use ordinary
// authenticated RPCs. No historical appointment or revision is rewritten.
export async function runRevisionCases(h) {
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
    onStage,
  } = h;
  const checks = [],
    customer = await actor("Fictional retained revision customer"),
    otherCustomer = await actor("Fictional foreign revision customer"),
    foreignOwner = await actor("Fictional foreign revision owner"),
    manager = await actor("Fictional revision manager"),
    staff = await actor("Fictional revision staff"),
    c = await context(owner, approver, city, catalog, "revision-history"),
    second = await context(owner, approver, city, catalog, "revision-second"),
    foreign = await context(
      foreignOwner,
      approver,
      city,
      catalog,
      "revision-foreign",
    );
  for (const user of [customer, otherCustomer])
    await rpc(user, "customer_booking_profile_command", {
      request_id: randomUUID(),
      expected_version: null,
      full_name: user.name,
      phone: "+96170000000",
    });
  await fixture(async () => {
    for (const [user, role] of [
      [manager, "manager"],
      [staff, "staff"],
    ])
      await db.query(
        "insert into public.shop_members(shop_id,user_id,role,accepted_at) values($1,$2,$3,clock_timestamp())",
        [c.shop, user.id, role],
      );
  });
  const offer = await availability(customer, c, date),
    booked = await rpc(
      customer,
      "booking_command",
      create(c, offer.quote, offer.slots[0], c.staff[0]),
      proof,
    ),
    input = {
      appointment_id: booked.appointment_id,
      shop_id: null,
      revision: 1,
    };
  const read = (user, revision = 1, shop = null) =>
    rpc(user, "booking_appointment_revision", {
      ...input,
      revision,
      shop_id: shop,
    });
  onStage("C14 immutable revision projections before and after rescheduling");
  const firstCustomer = await read(customer),
    firstOwner = await read(owner, 1, c.shop),
    publicKeys = [
      "mode",
      "appointment_id",
      "shop_id",
      "revision",
      "created_at",
      "shop",
      "service",
      "addons",
      "staff",
      "requested_staff_id",
      "starts_at",
      "treatment_ends_at",
      "occupied_ends_at",
      "total_amount_usd",
      "customer_notes",
      "deposit_terms",
      "cancellation_policy",
    ].sort();
  assert.deepEqual(Object.keys(firstCustomer).sort(), publicKeys);
  assert.deepEqual(
    Object.keys(firstOwner).sort(),
    [...publicKeys, "customer", "resources"].sort(),
  );
  assert.equal(firstCustomer.mode, "customer");
  assert.equal(firstOwner.mode, "owner");
  assert.equal(firstCustomer.revision, 1);
  assert.equal(firstCustomer.total_amount_usd, "57.25");
  assert.equal(firstCustomer.requested_staff_id, c.staff[0]);
  assert.equal(firstCustomer.staff.staff_id, c.staff[0]);
  assert.equal(firstCustomer.deposit_terms.required, false);
  assert.equal(firstCustomer.cancellation_policy, "before_start_v1");
  assert.equal(firstOwner.customer.name, customer.name);
  assert.equal(firstOwner.resources.length, 2);
  assert.deepEqual(
    firstOwner.resources.map((r) => r.resource_id).sort(),
    [...c.resources].sort(),
  );
  const {
    customer: omittedCustomer,
    resources: omittedResources,
    ...shared
  } = firstOwner;
  assert(omittedCustomer && omittedResources);
  assert.deepEqual({ ...shared, mode: "customer" }, firstCustomer);

  await fixture(async () => {
    await db.query(
      "update public.services set name='Fictional revised treatment',price_usd=65,duration_minutes=45,buffer_minutes=10 where id=$1",
      [c.service],
    );
    await db.query(
      "update public.addons set name='Fictional revised extra',price_usd=17.50,duration_minutes=20 where id=$1",
      [c.addon],
    );
    await db.query(
      "update public.staff set name='Fictional renamed former staff' where id=$1",
      [c.staff[0]],
    );
    await db.query(
      "update public.resources set name='Private renamed equipment' where id=any($1::uuid[])",
      [c.resources],
    );
    await db.query(
      "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12,payment_instructions='Fictional revised offline instructions' where service_id=$1",
      [c.service],
    );
  });
  const moving = {
      appointment_id: booked.appointment_id,
      expected_version: 1,
      service_id: c.service,
      addon_ids: [c.addon],
      staff_id: c.staff[1],
      local_date: date,
    },
    moveOffer = await rpc(
      customer,
      "appointment_reschedule_availability",
      moving,
      proof,
    );
  assert(moveOffer.slots.length > 2);
  const moved = await rpc(
    customer,
    "booking_command",
    {
      operation: "reschedule",
      request_id: randomUUID(),
      appointment_id: booked.appointment_id,
      expected_version: 1,
      service_id: c.service,
      addon_ids: [c.addon],
      staff_id: c.staff[1],
      starts_at: moveOffer.slots[2].starts_at,
      quote_fingerprint: moveOffer.quote.fingerprint,
      acting_as: "customer",
      owner_attested: false,
    },
    proof,
  );
  assert.equal(moved.status, "pending_deposit");
  const secondCustomer = await read(customer, 2),
    secondOwner = await read(owner, 2, c.shop);
  assert.equal(secondCustomer.total_amount_usd, "82.50");
  assert.equal(secondCustomer.service.name, "Fictional revised treatment");
  assert.equal(secondCustomer.addons[0].name, "Fictional revised extra");
  assert.equal(secondCustomer.staff.staff_id, c.staff[1]);
  assert.equal(secondCustomer.requested_staff_id, c.staff[1]);
  assert.equal(secondCustomer.deposit_terms.required, true);
  assert.equal(secondCustomer.deposit_terms.amount_usd, "20.00");
  assert.equal(
    secondCustomer.deposit_terms.instructions,
    "Fictional revised offline instructions",
  );
  assert.equal(
    Date.parse(secondCustomer.treatment_ends_at) -
      Date.parse(secondCustomer.starts_at),
    65 * 60_000,
  );
  assert.equal(
    Date.parse(secondCustomer.occupied_ends_at) -
      Date.parse(secondCustomer.treatment_ends_at),
    10 * 60_000,
  );
  assert(
    secondOwner.resources.every((r) => r.name === "Private renamed equipment"),
  );
  assert.deepEqual(await read(customer), firstCustomer);
  assert.deepEqual(await read(owner, 1, c.shop), firstOwner);
  const history = await rpc(customer, "booking_appointment_history", {
    appointment_id: booked.appointment_id,
    shop_id: null,
    cursor: null,
    page_size: 25,
  });
  assert.deepEqual(
    history.items.map(({ operation, revision }) => ({ operation, revision })),
    [
      { operation: "reschedule", revision: 2 },
      { operation: "create", revision: 1 },
    ],
  );
  checks.push(
    "ordinary create and reschedule retain separately readable original/current commercial terms, staff, UTC intervals, deposit terms and owner-only resource snapshots after catalog edits; history identifies the immutable revision without operative status/actions",
  );

  onStage("C07 historical revision current identity and explicit tenant scope");
  const before = await appointmentFacts(db, booked.appointment_id);
  for (const [user, shop] of [
    [otherCustomer, null],
    [foreignOwner, c.shop],
    [foreignOwner, foreign.shop],
    [owner, null],
    [owner, second.shop],
    [manager, c.shop],
    [staff, c.shop],
  ])
    await fail(() => read(user, 1, shop), "PT404", "unavailable");
  await fail(() => read(customer, 3), "PT404", "unavailable");
  for (const revision of [null, 0, -1, 1.5, "1", 2147483648])
    await fail(() => read(customer, revision), "PT400", "invalid_request");
  await fail(
    () =>
      rpc(customer, "booking_appointment_revision", {
        ...input,
        private_fields: true,
      }),
    "PT400",
    "invalid_request",
  );
  await fail(
    () =>
      rpc(customer, "booking_appointment_revision", {
        ...input,
        surplus: "x".repeat(4096),
      }),
    "PT413",
    "request_too_large",
  );
  await db.query("begin");
  try {
    await db.query("set local role anon");
    await fail(
      () =>
        db.query("select public.booking_appointment_revision($1::jsonb)", [
          JSON.stringify(input),
        ]),
      "42501",
    );
  } finally {
    await db.query("rollback");
  }
  const priorExpiry = (
    await db.query("select not_after from auth.sessions where id=$1", [
      customer.session,
    ])
  ).rows[0].not_after;
  try {
    await db.query(
      "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",
      [customer.session],
    );
    await fail(() => read(customer), "PT401", "not_authorized");
  } finally {
    await db.query("update auth.sessions set not_after=$2 where id=$1", [
      customer.session,
      priorExpiry,
    ]);
  }
  assert.deepEqual(await read(customer), firstCustomer);
  assert.deepEqual(await appointmentFacts(db, booked.appointment_id), before);
  checks.push(
    "retained revision reads enforce current identity and exact customer/owner tenant context; foreign customer, foreign or wrong selected shop, manager/staff, unknown revision and strict input bounds deny without effects; scoped synthetic session expiry is exactly restored",
  );

  onStage(
    "C14 retained revision access after retirement, expiry and suspension",
  );
  await cancel(owner, moved);
  await fixture(async () => {
    await db.query(
      "update public.shop_booking_publication set is_published=false where shop_id=$1",
      [c.shop],
    );
    await db.query("update public.services set is_active=false where id=$1", [
      c.service,
    ]);
    await db.query(
      "update public.staff set is_active=false where id=any($1::uuid[])",
      [c.staff],
    );
    await db.query(
      "update public.resources set is_active=false where id=any($1::uuid[])",
      [c.resources],
    );
    // Source-only entitlement fixture. No committed appointment timestamp or
    // commercial snapshot changes, and the original-trial interval stays exact.
    await db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [c.shop],
    );
    await db.query(
      "update public.subscriptions b set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where b.shop_id=s.id and s.id=$1",
      [c.shop],
    );
  });
  assert.deepEqual(await read(customer), firstCustomer);
  assert.deepEqual(await read(owner, 1, c.shop), firstOwner);
  assert.deepEqual(await read(customer, 2), secondCustomer);
  assert.deepEqual(await read(owner, 2, c.shop), secondOwner);
  const priorShop = (
    await db.query("select status from public.shops where id=$1", [c.shop])
  ).rows[0].status;
  try {
    await fixture(() =>
      db.query("update public.shops set status='suspended' where id=$1", [
        c.shop,
      ]),
    );
    assert.deepEqual(await read(customer), firstCustomer);
    await fail(() => read(owner, 1, c.shop), "PT404", "unavailable");
  } finally {
    await fixture(() =>
      db.query("update public.shops set status=$2 where id=$1", [
        c.shop,
        priorShop,
      ]),
    );
  }
  assert.deepEqual(await read(owner, 1, c.shop), firstOwner);
  checks.push(
    "past revisions remain unchanged and readable after cancellation, source retirement, unpublication and unavailable trial; customer retains own historical terms during shop suspension while owner access closes, then restores with current shop authority",
  );
  return checks;
}
