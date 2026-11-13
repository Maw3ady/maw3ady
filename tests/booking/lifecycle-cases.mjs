import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { waitForDatabaseDeadline } from "../../scripts/acceptance-deadline.mjs";

export async function appointmentFacts(db, id) {
  const result = {};
  for (const table of [
    "public.appointments",
    "public.appointment_revisions",
    "public.appointment_addons",
    "public.appointment_resources",
    "public.deposit_obligations",
    "public.deposit_attempts",
    "public.appointment_history",
    "maw3ady_private.booking_command_receipts",
    "maw3ady_private.booking_audit",
    "maw3ady_private.booking_notification_intents",
    "public.booking_notifications",
  ])
    result[table] = (
      await db.query(
        `select to_jsonb(t) value from ${table} t where ${table === "public.appointments" ? "id" : "appointment_id"}=$1 order by to_jsonb(t)::text`,
        [id],
      )
    ).rows;
  result.delivery = (
    await db.query(
      "select to_jsonb(d) value from maw3ady_private.booking_notification_delivery d join maw3ady_private.booking_notification_intents i on i.id=d.intent_id where i.appointment_id=$1 order by d.intent_id",
      [id],
    )
  ).rows;
  return result;
}

export async function runLifecycleCases(h) {
  const {
    db,
    fixture,
    actor,
    auth,
    rpc,
    fail,
    client,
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
    historical,
    observedBlocked,
    onStage,
  } = h;
  const checks = [];
  const user = await actor("Fictional lifecycle retry customer");
  await rpc(user, "customer_booking_profile_command", {
    request_id: randomUUID(),
    expected_version: null,
    full_name: user.name,
    phone: "+96170000000",
  });
  const c = await context(owner, approver, city, catalog, "lifecycle-retries");
  await fixture(() =>
    db.query(
      "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12 where service_id=$1",
      [c.service],
    ),
  );
  onStage(
    "C13 exact confirm/cancel/refund replay across configuration and entitlement",
  );
  const offer = await availability(user, c, date),
    booked = await rpc(
      user,
      "booking_command",
      create(c, offer.quote, offer.slots[0]),
      proof,
    );
  const attempt = (await detail(owner, booked.appointment_id, c.shop)).deposit
    .current_attempt;
  const confirmation = {
    operation: "confirm_deposit",
    request_id: randomUUID(),
    appointment_id: booked.appointment_id,
    expected_version: 1,
    attempt_id: attempt.attempt_id,
    received_attested: true,
  };
  const confirmed = await rpc(owner, "booking_command", confirmation);
  await rpc(owner, "mutate_owner_booking_catalog", {
    operation: "configure_service",
    request_id: randomUUID(),
    shop_id: c.shop,
    target_id: c.service,
    expected_version: 1,
    fields: {
      is_bookable_online: true,
      requirements_configured: true,
      addons_configured: true,
      requirements: [{ resource_type: "equipment", quantity: 2 }],
      addon_ids: [c.addon],
      requires_deposit: false,
      deposit_amount_usd: null,
      payment_deadline_hours: null,
      payment_instructions: null,
      deposit_refundable: false,
      deposit_refund_deadline_hours: 0,
    },
  });
  assert.deepEqual(await rpc(owner, "booking_command", confirmation), {
    ...confirmed,
    replayed: true,
  });
  const cancellation = {
    operation: "cancel",
    acting_as: "owner",
    request_id: randomUUID(),
    appointment_id: booked.appointment_id,
    expected_version: confirmed.version,
    reason: "Fictional exact cancellation",
  };
  const cancelled = await rpc(owner, "booking_command", cancellation);
  assert.deepEqual(await rpc(owner, "booking_command", cancellation), {
    ...cancelled,
    replayed: true,
  });
  await fail(
    () =>
      rpc(owner, "booking_command", {
        ...cancellation,
        reason: "Different cancellation reason",
      }),
    "PT409",
    "request_key_reused",
  );
  await fail(
    () =>
      rpc(owner, "booking_command", {
        operation: "complete",
        request_id: cancellation.request_id,
        appointment_id: booked.appointment_id,
        expected_version: cancelled.version,
      }),
    "PT409",
    "request_key_reused",
  );
  const fresh = await availability(user, c, date),
    another = await rpc(
      user,
      "booking_command",
      create(c, fresh.quote, fresh.slots[0]),
      proof,
    );
  await fail(
    () =>
      rpc(owner, "booking_command", {
        ...cancellation,
        appointment_id: another.appointment_id,
        expected_version: another.version,
      }),
    "PT409",
    "request_key_reused",
  );
  const refund = {
    operation: "record_refund",
    request_id: randomUUID(),
    appointment_id: booked.appointment_id,
    expected_version: cancelled.version,
    attempt_id: attempt.attempt_id,
    reason: "Actual full fictional refund",
    refunded_attested: true,
  };
  const refunded = await rpc(owner, "booking_command", refund);
  assert.deepEqual(await rpc(owner, "booking_command", refund), {
    ...refunded,
    replayed: true,
  });
  const settled = await appointmentFacts(db, booked.appointment_id);
  await fixture(async () => {
    await db.query(
      "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
      [c.shop],
    );
    await db.query(
      "update public.subscriptions b set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where b.shop_id=s.id and s.id=$1",
      [c.shop],
    );
  });
  for (const [input, result] of [
    [confirmation, confirmed],
    [cancellation, cancelled],
    [refund, refunded],
  ])
    assert.deepEqual(await rpc(owner, "booking_command", input), {
      ...result,
      replayed: true,
    });
  assert.deepEqual(await appointmentFacts(db, booked.appointment_id), settled);
  await cancel(owner, another);
  checks.push(
    "lost-result confirmation, cancellation and actual-refund commands replay exactly after configuration/status/trial changes; changed payload, operation and target reject key reuse with no duplicate money/history/notification effects",
  );

  onStage("C15 expiry from every unconfirmed review state");
  for (const state of ["pending", "awaiting_review", "rejected"]) {
    const expired = await historical(
      booked.appointment_id,
      "pending_deposit",
      120,
      -1,
    );
    if (state !== "pending")
      await fixture(() =>
        db.query(
          "update public.deposit_attempts set review_state=$2 where id=$1",
          [expired.attempt_id, state],
        ),
      );
    const changed = await fixture(
      async () =>
        (await db.query("select maw3ady_private.booking_expire(100) n")).rows[0]
          .n,
    );
    assert.equal(changed, 1);
    const value = await detail(owner, expired.appointment_id, c.shop);
    assert.equal(value.status, "cancelled");
    assert.equal(value.expiry_pending, false);
    assert.equal(value.deposit.current_attempt.review_state, "released");
    assert.equal(
      (
        await db.query(
          "select cancellation_reason_code from public.appointments where id=$1",
          [expired.appointment_id],
        )
      ).rows[0].cancellation_reason_code,
      "deposit_expiry",
    );
    assert.equal(
      await fixture(
        async () =>
          (await db.query("select maw3ady_private.booking_expire(100) n"))
            .rows[0].n,
      ),
      0,
    );
  }
  checks.push(
    "pending, awaiting-review and rejected historical holds each expire once, release occupancy and complete the same audited cancellation path",
  );

  const first = await client(),
    second = await client(),
    observer = await client();
  const pid = (await first.query("select pg_backend_pid() id")).rows[0].id;
  const caught = (p) =>
    p.then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
  async function beginJob(connection) {
    await connection.query("begin");
    await connection.query("set local role maw3ady_booking_job");
    await connection.query("set local statement_timeout='12s'");
  }
  async function job(connection) {
    await beginJob(connection);
    try {
      const n = (
        await connection.query("select maw3ady_private.booking_expire(100) n")
      ).rows[0].n;
      await connection.query("commit");
      return n;
    } catch (e) {
      await connection.query("rollback");
      throw e;
    }
  }
  try {
    onStage("C15 confirmation first survives deadline and competing expiry");
    const pending = await historical(
      booked.appointment_id,
      "pending_deposit",
      120,
      0.08,
    );
    await db.query(
      "grant maw3ady_booking_job to postgres with inherit true,set true",
    );
    const input = {
      operation: "confirm_deposit",
      request_id: randomUUID(),
      appointment_id: pending.appointment_id,
      expected_version: 1,
      attempt_id: pending.attempt_id,
      received_attested: true,
    };
    await auth(first, owner);
    const result = (
      await first.query("select public.booking_command($1) value", [
        JSON.stringify(input),
      ])
    ).rows[0].value;
    await waitForDatabaseDeadline(
      async () =>
        Number(
          (
            await db.query(
              "select extract(epoch from payment_deadline-clock_timestamp())*1000+150 remaining_ms from public.deposit_attempts where id=$1",
              [pending.attempt_id],
            )
          ).rows[0].remaining_ms,
        ),
      8000,
    );
    const waiting = caught(job(second));
    await observedBlocked(observer, pid);
    await first.query("commit");
    assert.equal((await waiting).value, 0);
    assert.equal(
      (await detail(owner, pending.appointment_id, c.shop)).status,
      "confirmed",
    );
    assert.deepEqual(await rpc(owner, "booking_command", input), {
      ...result,
      replayed: true,
    });
    const cancelled = await cancel(owner, result);
    await rpc(owner, "booking_command", {
      operation: "record_refund",
      request_id: randomUUID(),
      appointment_id: pending.appointment_id,
      expected_version: cancelled.version,
      attempt_id: pending.attempt_id,
      reason: "Actual full confirmation-race refund",
      refunded_attested: true,
    });

    onStage("C15 expiry first denies competing confirmation and resurrection");
    const expired = await historical(
      booked.appointment_id,
      "pending_deposit",
      120,
      -1,
    );
    await db.query(
      "grant maw3ady_booking_job to postgres with inherit true,set true",
    );
    await beginJob(first);
    assert.equal(
      (await first.query("select maw3ady_private.booking_expire(100) n"))
        .rows[0].n,
      1,
    );
    const confirmationInput = {
      operation: "confirm_deposit",
      request_id: randomUUID(),
      appointment_id: expired.appointment_id,
      expected_version: 1,
      attempt_id: expired.attempt_id,
      received_attested: true,
    };
    const confirming = caught(
      rpc(owner, "booking_command", confirmationInput, undefined, second),
    );
    await observedBlocked(observer, pid);
    await first.query("commit");
    assert.equal((await confirming).error?.message, "version_conflict");
    await fail(
      () =>
        rpc(owner, "booking_command", {
          ...confirmationInput,
          request_id: randomUUID(),
          expected_version: 2,
        }),
      "PT409",
      "invalid_transition",
    );
    assert.equal(
      (await detail(owner, expired.appointment_id, c.shop)).status,
      "cancelled",
    );
  } finally {
    await first.query("rollback");
    await second.query("rollback");
    await db.query("revoke maw3ady_booking_job from postgres");
  }
  checks.push(
    "observed independent confirmation-versus-expiry races in both orders: confirmed funds survive later deadline; committed expiry defeats stale and refreshed confirmation without resurrection",
  );

  onStage(
    "C14 post-history failed move rolls back every effect and retains original",
  );
  const f = await context(
    owner,
    approver,
    city,
    catalog,
    "move-postwrite-fault",
  );
  await fixture(() =>
    db.query(
      "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12 where service_id=$1",
      [f.service],
    ),
  );
  const q = await availability(user, f, date),
    original = await rpc(
      user,
      "booking_command",
      create(f, q.quote, q.slots[0]),
      proof,
    ),
    before = await appointmentFacts(db, original.appointment_id);
  const move = {
    operation: "reschedule",
    acting_as: "customer",
    owner_attested: false,
    request_id: randomUUID(),
    appointment_id: original.appointment_id,
    expected_version: 1,
    service_id: f.service,
    addon_ids: [f.addon],
    staff_id: null,
    starts_at: q.slots[4].starts_at,
    quote_fingerprint: q.quote.fingerprint,
  };
  await db.query(
    "create function maw3ady_private.booking_acceptance_move_fault() returns trigger language plpgsql set search_path='' as $fn$ begin if new.request_id::text=tg_argv[0] then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;return new;end $fn$",
  );
  try {
    await db.query(
      `create trigger booking_acceptance_move_fault after insert on maw3ady_private.booking_command_receipts for each row execute function maw3ady_private.booking_acceptance_move_fault('${move.request_id}')`,
    );
    await fail(
      () => rpc(user, "booking_command", move, proof),
      "PT503",
      "temporarily_unavailable",
    );
    assert.deepEqual(
      await appointmentFacts(db, original.appointment_id),
      before,
    );
  } finally {
    await db.query(
      "drop trigger if exists booking_acceptance_move_fault on maw3ady_private.booking_command_receipts",
    );
    await db.query(
      "drop function if exists maw3ady_private.booking_acceptance_move_fault()",
    );
  }
  const recovered = await rpc(user, "booking_command", move, proof);
  assert.equal(recovered.replayed, false);
  assert.equal(recovered.version, 2);
  assert.deepEqual(await rpc(user, "booking_command", move, proof), {
    ...recovered,
    replayed: true,
  });
  await cancel(owner, recovered);
  checks.push(
    "a request-specific disposable fault after revision/allocation/deposit/history/audit/outbox writes rolls back all move effects; the original remains exact and the same key later succeeds once",
  );
  return checks;
}
