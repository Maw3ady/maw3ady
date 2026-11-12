import assert from "node:assert/strict";
import { ok } from "../services/api.mjs";

// Only called with the guarded target and paused owned jobs. The temporary
// trigger belongs to this connection and is removed even when an assertion fails.
// This injects a real slow sink, not a synthetic QUERY_CANCELED exception.
export async function checkNotificationTimeout({ f, h, g }) {
  let drained = false;
  for (let page = 0; page < 100; page++) {
    const batch = ok(
      await h.service("booking_notification_claim", { batch_size: 25 }),
      "drain prior fictional notification intents",
    );
    if (!batch.length) {
      drained = true;
      break;
    }
    for (const item of batch)
      ok(
        await h.service("booking_notification_deliver", item),
        "deliver or suppress prior fictional notification",
      );
  }
  assert(drained, "bounded prior-intent drain completed");
  const customer = await f.account();
  await h.profile(customer);
  const appointment = await h.create(customer, g, 12);
  const intents = (
    await f.db.query(
      "select id,recipient_kind from maw3ady_private.booking_notification_intents where appointment_id=$1",
      [appointment.appointment_id],
    )
  ).rows;
  assert.equal(intents.length, 2);
  const target = intents.find((item) => item.recipient_kind === "customer").id;
  const owner = intents.find((item) => item.recipient_kind === "owner").id;
  const priorTimeout = (await f.db.query("show statement_timeout")).rows[0]
    .statement_timeout;
  let triggerCreated = false;
  const elapsed = [];
  try {
    await h.fixture(async (db) => {
      // Force an earlier successful delivery before the timed-out sink so the
      // test also proves a later timeout does not roll back prior deliveries.
      await db.query(
        "update maw3ady_private.booking_notification_delivery set updated_at=clock_timestamp()+interval '1 second' where intent_id=$1",
        [target],
      );
      await db.query(`create function pg_temp.booking_slow_sink_fixture()
        returns trigger language plpgsql as $$ begin
        if new.intent_id::text=current_setting('maw3ady.fixture.slow_intent',true)
        then perform pg_sleep(2);end if;return new;end $$`);
      await db.query(`create trigger booking_slow_sink_fixture
        before insert on public.booking_notifications for each row
        execute function pg_temp.booking_slow_sink_fixture()`);
    });
    triggerCreated = true;
    await f.db.query(
      "select set_config('maw3ady.fixture.slow_intent',$1,false)",
      [target],
    );
    for (let attempt = 1; attempt <= 5; attempt++) {
      await f.db.query("set statement_timeout='500ms'");
      const started = Date.now();
      try {
        const delivered = (
          await f.db.query(
            "select maw3ady_private.booking_deliver_notifications() count",
          )
        ).rows[0].count;
        if (attempt === 1) assert(delivered >= 1);
      } finally {
        elapsed.push(Date.now() - started);
        await f.db.query("select set_config('statement_timeout',$1,false)", [
          priorTimeout,
        ]);
      }
      assert(elapsed.at(-1) >= 400 && elapsed.at(-1) < 1800);
      assert.deepEqual(
        (
          await f.db.query(
            "select state,attempts,reason from maw3ady_private.booking_notification_delivery where intent_id=$1",
            [target],
          )
        ).rows[0],
        { state: "leased", attempts: attempt, reason: "delivery_timeout" },
      );
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int count from public.booking_notifications where intent_id=$1",
            [target],
          )
        ).rows[0].count,
        0,
      );
      assert.equal(
        (
          await f.db.query(
            "select count(*)::int count from public.booking_notifications where intent_id=$1",
            [owner],
          )
        ).rows[0].count,
        1,
      );
      await h.fixture((db) =>
        db.query(
          "update maw3ady_private.booking_notification_delivery set lease_until=clock_timestamp()-interval '1 microsecond' where intent_id=$1",
          [target],
        ),
      );
    }
    await f.db.query("select maw3ady_private.booking_deliver_notifications()");
    assert.deepEqual(
      (
        await f.db.query(
          "select state,attempts,reason from maw3ady_private.booking_notification_delivery where intent_id=$1",
          [target],
        )
      ).rows[0],
      { state: "failed", attempts: 5, reason: "retry_limit" },
    );
    return { outer_deadline_ms: 500, sink_delay_ms: 2000, elapsed_ms: elapsed };
  } finally {
    await f.db.query("select set_config('statement_timeout',$1,false)", [
      priorTimeout,
    ]);
    if (triggerCreated)
      await f.db.query(
        "drop trigger booking_slow_sink_fixture on public.booking_notifications",
      );
    await f.db.query(
      "drop function if exists pg_temp.booking_slow_sink_fixture()",
    );
    await f.db.query(
      "select set_config('maw3ady.fixture.slow_intent','',false)",
    );
  }
}
