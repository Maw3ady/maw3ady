// Focused complete-calculator vectors use literal UTC intervals independently
// of the production resolver. The injected harness owns all runtime resources.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { week } from "../availability/vectors.mjs";

export async function checkStaffRanking(h) {
  const {
    db,
    fixture,
    actor,
    rpc,
    context,
    owner,
    approver,
    city,
    catalog,
    cal,
    onStage,
  } = h;
  onStage("Any staff tuple and local-day workload state matrix");
  const c = await context(owner, approver, city, catalog, "any-rank"),
    user = await actor("Fictional Any Rank Customer");
  await rpc(user, "customer_booking_profile_command", {
    request_id: randomUUID(),
    expected_version: null,
    full_name: user.name,
    phone: "+96170000000",
  });
  const [low, high] = [...c.staff].sort();
  const date = "2026-11-02",
    stamp = "2026-11-02T07:00:00Z",
    proof = await cal.calendarProof(date);
  await fixture(async () => {
    await db.query("savepoint booking_rank_fixture");
    try {
      const customer = (
        await db.query("select id from public.customers where user_id=$1", [
          user.id,
        ])
      ).rows[0].id;
      await db.query(
        "insert into public.shop_customers(shop_id,customer_id,created_at) values($1,$2,'2026-10-31T00:00:00Z')",
        [c.shop, customer],
      );
      await db.query(
        "update public.shops set created_at='2026-10-31T00:00:00Z' where id=$1",
        [c.shop],
      );
      await db.query(
        "update public.subscriptions set trial_started_at='2026-10-31T00:00:00Z',trial_ends_at='2026-11-30T00:00:00Z' where shop_id=$1",
        [c.shop],
      );
      await db.query(
        "update public.services set duration_minutes=15,buffer_minutes=0 where id=$1",
        [c.service],
      );
      await db.query(
        "update public.staff set display_order=0,created_at='2026-11-01T00:00:00Z' where shop_id=$1",
        [c.shop],
      );
      async function seed(
        person,
        status,
        starts = "2026-11-02T06:00:00Z",
        review = null,
        deadline = null,
      ) {
        const id = randomUUID();
        await db.query(
          "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,cancellation_reason,cancellation_reason_code,created_by,created_at,updated_at) values($1,$2,$3,1,1,$4,case when $4='cancelled' then 'Fictional prior cancellation' end,case when $4='cancelled' then 'customer' end,$5,'2026-11-01T00:00:00Z','2026-11-02T06:30:00Z')",
          [id, c.shop, customer, status, user.id],
        );
        await db.query(
          "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) values($1,$2,1,$3,$4,$5,$5::timestamptz+interval '15 minutes',$5::timestamptz+interval '15 minutes',50,'{\"synthetic_rank_fixture\":true}',$6,'2026-11-01T00:00:00Z')",
          [id, c.shop, c.service, person, starts, user.id],
        );
        if (status === "pending_deposit") {
          const deposit = randomUUID(),
            attempt = randomUUID();
          await db.query(
            "insert into public.deposit_obligations(id,shop_id,appointment_id,reference,created_at) values($1,$2,$3,$4,'2026-11-01T00:00:00Z')",
            [deposit, c.shop, id, `FICTIONAL-RANK-${deposit}`],
          );
          await db.query(
            "insert into public.deposit_attempts(id,shop_id,appointment_id,deposit_id,revision,amount_usd,payment_deadline,payment_instructions,refundable,refund_cutoff_hours,review_state,created_at,updated_at) values($1,$2,$3,$4,1,20,$5,'Fictional offline instructions',true,24,$6,'2026-11-01T00:00:00Z','2026-11-01T00:00:00Z')",
            [attempt, c.shop, id, deposit, deadline, review],
          );
          await db.query(
            "update public.deposit_obligations set current_attempt_id=$2 where id=$1",
            [deposit, attempt],
          );
        }
        return id;
      }
      async function chosen(expected, label) {
        const result = (
          await db.query(
            "select maw3ady_private.booking_calculate($1,$2,'{}',null,$3,$4,false,null,$5) value",
            [c.shop, c.service, date, stamp, proof],
          )
        ).rows[0].value;
        const slot = result.slots.find(
          (s) => s.starts_at === "2026-11-02T08:00:00.000Z",
        );
        assert(
          slot,
          `${label}: literal10:00 shop-local /08:00UTC target is available`,
        );
        assert.equal(slot.staff_id, expected, label);
        assert.equal(slot.resource_ids.length, 2);
      }
      async function scenario(label, prepare, expected) {
        onStage(`Any staff ranking: ${label}`);
        await db.query("savepoint booking_rank_case");
        try {
          await prepare();
          await chosen(expected, label);
        } finally {
          await db.query("rollback to savepoint booking_rank_case");
          await db.query("release savepoint booking_rank_case");
        }
      }
      await scenario("UUID breaks exact tie", async () => {}, low);
      await scenario(
        "created_at precedes UUID",
        () =>
          db.query(
            "update public.staff set created_at='2026-11-01T01:00:00Z' where id=$1",
            [low],
          ),
        high,
      );
      await scenario(
        "day workload precedes created_at",
        async () => {
          await db.query(
            "update public.staff set created_at='2026-11-01T01:00:00Z' where id=$1",
            [high],
          );
          await seed(low, "confirmed");
        },
        high,
      );
      await scenario(
        "display_order precedes greater workload",
        async () => {
          await db.query(
            "update public.staff set display_order=1 where id=$1",
            [low],
          );
          await seed(high, "confirmed");
        },
        high,
      );
      for (const [status, review, deadline, counted] of [
        ["confirmed", null, null, true],
        ["completed", null, null, true],
        ["cancelled", null, null, false],
        ["no_show", null, null, false],
        ["pending_deposit", "pending", "2026-11-02T08:00:00Z", true],
        ["pending_deposit", "awaiting_review", "2026-11-02T08:00:00Z", true],
        ["pending_deposit", "rejected", "2026-11-02T08:00:00Z", true],
        ["pending_deposit", "pending", "2026-11-02T06:00:00Z", false],
      ])
        await scenario(
          `${status}/${review ?? "none"}/${counted ? "counts" : "excluded"}`,
          () =>
            seed(
              low,
              status,
              status === "pending_deposit"
                ? "2026-11-02T12:00:00Z"
                : "2026-11-02T06:00:00Z",
              review,
              deadline,
            ),
          counted ? high : low,
        );
      await scenario(
        "local-day workload includes previous UTC date",
        () => seed(low, "confirmed", "2026-11-01T23:00:00Z"),
        high,
      );
      await scenario(
        "previous local day is excluded",
        () => seed(low, "confirmed", "2026-11-01T21:00:00Z"),
        low,
      );
      await scenario(
        "only current revision contributes",
        async () => {
          const id = await seed(low, "confirmed");
          await db.query(
            "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) select appointment_id,shop_id,2,service_id,$2,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at from public.appointment_revisions where appointment_id=$1 and revision=1",
            [id, high],
          );
          await db.query(
            "update public.appointments set current_revision=2,version=2 where id=$1",
            [id],
          );
        },
        low,
      );
    } finally {
      await db.query("rollback to savepoint booking_rank_fixture");
      await db.query("release savepoint booking_rank_fixture");
    }
  });
  return [
    "independent nonoverlap Any-staff vectors prove display order, local-day workload, creation time and UUID precedence; confirmed/live pending/completed count, expired/cancelled/no-show and old revisions do not; UTC-date versus shop-local-date boundaries are literal; all synthetic state rolls back",
  ];
}

export async function checkScheduleWriters({
  db,
  auth,
  owner,
  c,
  rpc,
  fail,
  cal,
  date,
  ownerView,
}) {
  const minutes = cal.calendarMinutes(date);
  const fields = (start, end) => {
    const from = minutes.find((m) => m.instant === Date.parse(start)).wall;
    const through = minutes.find((m) => m.instant === Date.parse(end)).wall;
    return {
      kind: "timed",
      start_local: from.slice(0, 16),
      end_local: through.slice(0, 16),
      start_offset: from.slice(16),
      end_offset: through.slice(16),
      reason: "Fictional B6 interval",
    };
  };
  const conflict = fields(
    ownerView.treatment_ends_at,
    ownerView.occupied_ends_at,
  );
  const touch = fields(
    ownerView.occupied_ends_at,
    new Date(Date.parse(ownerView.occupied_ends_at) + 900000).toISOString(),
  );
  async function oldRpc(sql, values) {
    await auth(db, owner);
    try {
      const v = (await db.query(sql, values)).rows[0].value;
      await db.query("commit");
      return v;
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
  }
  const createClosure = (period) =>
    oldRpc("select public.create_owner_shop_closure($1,$2,$3) value", [
      randomUUID(),
      c.shop,
      JSON.stringify(period),
    ]);
  const createTimeOff = (period) =>
    rpc(owner, "mutate_owner_staff_schedule", {
      operation: "create_time_off",
      request_id: randomUUID(),
      shop_id: c.shop,
      staff_id: ownerView.staff.staff_id,
      fields: period,
    });
  const createOutage = (period) =>
    rpc(owner, "mutate_owner_booking_catalog", {
      operation: "create_unavailability",
      request_id: randomUUID(),
      shop_id: c.shop,
      resource_id: c.resources[0],
      fields: period,
    });
  for (const call of [createClosure, createTimeOff, createOutage])
    await fail(() => call(conflict), "PT409", "appointment_conflict");
  // Exact occupied-end adjacency must remain possible for every writer.
  const closure = await createClosure(touch);
  await oldRpc("select public.change_owner_shop_closure($1,$2,$3,1,$4) value", [
    randomUUID(),
    c.shop,
    closure.closure_id,
    JSON.stringify({ operation: "cancel" }),
  ]);
  const timeOff = await createTimeOff(touch);
  await rpc(owner, "mutate_owner_staff_schedule", {
    operation: "cancel_time_off",
    request_id: randomUUID(),
    shop_id: c.shop,
    staff_id: ownerView.staff.staff_id,
    time_off_id: timeOff.time_off_id,
    expected_version: 1,
  });
  const outage = await createOutage(touch);
  await rpc(owner, "mutate_owner_booking_catalog", {
    operation: "cancel_unavailability",
    request_id: randomUUID(),
    shop_id: c.shop,
    resource_id: c.resources[0],
    target_id: outage.entity_id,
    expected_version: 1,
  });
}

export async function checkResourceCalendar({
  db,
  fixture,
  cal,
  dst,
  owner,
  customer,
}) {
  const calculate = async (date, stamp, selected = null) =>
    (
      await db.query(
        "select maw3ady_private.booking_calculate($1,$2,'{}',$6,$3,$4,false,null,$5) value",
        [
          dst.shop,
          dst.service,
          date,
          stamp,
          await cal.calendarProof(date),
          selected,
        ],
      )
    ).rows[0].value;
  async function configure(date, stamp, intervals, duration, buffer) {
    await db.query("update public.shops set created_at=$2 where id=$1", [
      dst.shop,
      stamp,
    ]);
    await db.query(
      "update public.subscriptions set trial_started_at=$2,trial_ends_at=$2::timestamptz+interval '720 hours' where shop_id=$1",
      [dst.shop, stamp],
    );
    await db.query(
      "update public.services set duration_minutes=$2,buffer_minutes=$3 where id=$1",
      [dst.service, duration, buffer],
    );
    const d = { [new Date(`${date}T00:00:00Z`).getUTCDay()]: intervals };
    await db.query(
      "update public.shop_weekly_hours set days=$2 where shop_id=$1",
      [dst.shop, JSON.stringify(week(d))],
    );
    await db.query(
      "update public.staff_weekly_hours set days=$2 where shop_id=$1",
      [dst.shop, JSON.stringify(week(d, true))],
    );
  }
  async function outage(start, end, startLocal, endLocal, offset) {
    const id = randomUUID();
    await db.query(
      "insert into public.resource_unavailability(id,shop_id,resource_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at) values($1,$2,$3,1,'Asia/Beirut',$4,$5,$6,$7,$7,$8,$8,clock_timestamp(),clock_timestamp())",
      [
        id,
        dst.shop,
        dst.resources[0],
        JSON.stringify({
          kind: "timed",
          start_local: startLocal,
          end_local: endLocal,
          start_offset: offset,
          end_offset: offset,
          reason: "Fictional literal UTC outage",
        }),
        start,
        end,
        offset,
        owner.id,
      ],
    );
    return id;
  }
  async function cancel(id) {
    await db.query(
      "update public.resource_unavailability set cancelled_at=clock_timestamp(),cancelled_by=$2 where id=$1",
      [id, owner.id],
    );
  }
  await fixture(async () => {
    await configure(
      "2026-10-24",
      "2026-10-01T00:00:00Z",
      [["23:15", "23:45"]],
      15,
      0,
    );
    assert.deepEqual(
      (await calculate("2026-10-24", "2026-10-01T00:00:00Z")).slots.map(
        (s) => s.starts_at,
      ),
      [
        "2026-10-24T20:15:00.000Z",
        "2026-10-24T20:30:00.000Z",
        "2026-10-24T21:15:00.000Z",
        "2026-10-24T21:30:00.000Z",
      ],
    );
    const firstFold = await outage(
      "2026-10-24T20:15:00Z",
      "2026-10-24T20:45:00Z",
      "2026-10-24T23:15",
      "2026-10-24T23:45",
      "+03:00",
    );
    assert.deepEqual(
      (await calculate("2026-10-24", "2026-10-01T00:00:00Z")).slots.map(
        (s) => s.starts_at,
      ),
      ["2026-10-24T21:15:00.000Z", "2026-10-24T21:30:00.000Z"],
    );
    await cancel(firstFold);
    // Labelled historical state is inserted only under a rollback savepoint.
    // Literal UTC values distinguish real appointment occupancy from exceptions.
    await db.query("savepoint booking_fold_appointments");
    try {
      const customerId = (
        await db.query("select id from public.customers where user_id=$1", [
          customer.id,
        ])
      ).rows[0].id;
      await db.query(
        "insert into public.shop_customers(shop_id,customer_id,created_at) values($1,$2,'2026-10-01T00:00:00Z') on conflict do nothing",
        [dst.shop, customerId],
      );
      async function held(start, end) {
        const id = randomUUID();
        await db.query(
          "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at) values($1,$2,$3,1,1,'confirmed',$4,'2026-10-01T00:00:00Z','2026-10-01T00:00:00Z')",
          [id, dst.shop, customerId, customer.id],
        );
        await db.query(
          "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) values($1,$2,1,$3,$4,$5,$6,$6,50,'{\"literal_fold_fixture\":true}',$7,'2026-10-01T00:00:00Z')",
          [id, dst.shop, dst.service, dst.staff[0], start, end, customer.id],
        );
        return id;
      }
      async function allocate(id) {
        await db.query(
          "insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version) select $1,shop_id,1,id,resource_type,name,version from public.resources where id=any($2::uuid[])",
          [id, dst.resources],
        );
      }
      const early = await held("2026-10-24T20:15:00Z", "2026-10-24T20:45:00Z");
      const starts = async (selected) =>
        (
          await calculate("2026-10-24", "2026-10-01T00:00:00Z", selected)
        ).slots.map((s) => s.starts_at);
      const secondFold = [
        "2026-10-24T21:15:00.000Z",
        "2026-10-24T21:30:00.000Z",
      ];
      assert.deepEqual(await starts(dst.staff[0]), secondFold);
      assert.equal(
        (await starts(dst.staff[1])).length,
        4,
        "Free staff initially retains both fold occurrences",
      );
      await allocate(early);
      assert.deepEqual(
        await starts(dst.staff[1]),
        secondFold,
        "First-fold allocations block another staff member only in that occurrence",
      );
      const late = await held("2026-10-24T21:15:00Z", "2026-10-24T21:45:00Z");
      await allocate(late);
      assert.deepEqual(
        await starts(null),
        [],
        "Distinct booked occurrences occupy both fold alternatives",
      );
    } finally {
      await db.query("rollback to savepoint booking_fold_appointments");
      await db.query("release savepoint booking_fold_appointments");
    }
    await db.query(
      "update public.services set duration_minutes=45 where id=$1",
      [dst.service],
    );
    assert.deepEqual(
      (await calculate("2026-10-24", "2026-10-01T00:00:00Z")).slots,
      [],
    );
    await configure(
      "2026-11-02",
      "2026-11-01T00:00:00Z",
      [["09:00", "11:00"]],
      30,
      15,
    );
    const bufferOnly = await outage(
      "2026-11-02T07:30:00Z",
      "2026-11-02T07:45:00Z",
      "2026-11-02T09:30",
      "2026-11-02T09:45",
      "+02:00",
    );
    assert.deepEqual(
      (await calculate("2026-11-02", "2026-11-01T00:00:00Z")).slots.map(
        (s) => s.starts_at,
      ),
      [
        "2026-11-02T07:45:00.000Z",
        "2026-11-02T08:00:00.000Z",
        "2026-11-02T08:15:00.000Z",
      ],
    );
    await cancel(bufferOnly);
    const endTouch = await outage(
      "2026-11-02T07:45:00Z",
      "2026-11-02T08:00:00Z",
      "2026-11-02T09:45",
      "2026-11-02T10:00",
      "+02:00",
    );
    assert.deepEqual(
      (await calculate("2026-11-02", "2026-11-01T00:00:00Z")).slots.map(
        (s) => s.starts_at,
      ),
      [
        "2026-11-02T07:00:00.000Z",
        "2026-11-02T08:00:00.000Z",
        "2026-11-02T08:15:00.000Z",
      ],
    );
    await cancel(endTouch);
    const allDay = Object.fromEntries(
      Array.from({ length: 7 }, (_, i) => [i, [["00:00", "24:00"]]]),
    );
    await db.query(
      "update public.shop_weekly_hours set days=$2 where shop_id=$1",
      [dst.shop, JSON.stringify(week(allDay))],
    );
    await db.query(
      "update public.staff_weekly_hours set days=$2 where shop_id=$1",
      [dst.shop, JSON.stringify(week(allDay, true))],
    );
    await db.query(
      "update public.services set duration_minutes=15,buffer_minutes=0 where id=$1",
      [dst.service],
    );
    // These literals deliberately straddle exact elapsed notice, a local-date
    // horizon, and a full payment window; no public caller can supply the clock.
    assert.equal(
      (await calculate("2026-11-02", "2026-11-02T06:00:00Z")).slots[0]
        .starts_at,
      "2026-11-02T07:00:00.000Z",
    );
    assert.equal(
      (await calculate("2026-11-02", "2026-11-02T06:00:00.000001Z")).slots[0]
        .starts_at,
      "2026-11-02T07:15:00.000Z",
    );
    assert.equal(
      (await calculate("2026-12-01", "2026-11-01T00:00:00Z")).slots.length,
      96,
    );
    await db.query("savepoint booking_horizon_boundary");
    let horizonError;
    try {
      await calculate("2026-12-02", "2026-11-01T00:00:00Z");
    } catch (error) {
      horizonError = error;
    } finally {
      await db.query("rollback to savepoint booking_horizon_boundary");
      await db.query("release savepoint booking_horizon_boundary");
    }
    assert.equal(horizonError?.code, "PT400");
    assert.equal(horizonError?.message, "invalid_request");
    await db.query(
      "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12 where service_id=$1",
      [dst.service],
    );
    const fullWindow = await calculate("2026-11-02", "2026-11-01T18:00:00Z");
    assert.equal(
      Date.parse(fullWindow.payment_deadline),
      Date.parse("2026-11-02T06:00:00Z"),
    );
    assert.equal(fullWindow.slots[0].starts_at, "2026-11-02T06:15:00.000Z");
    await db.query(
      "update public.service_booking_configuration set requires_deposit=false,deposit_amount_usd=null where service_id=$1",
      [dst.service],
    );
  });
}
