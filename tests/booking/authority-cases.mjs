import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Deliberate SQL-predicate fixtures, not provider-issued sessions. The parent
// runner owns the disposable target; genuine-session cases run separately.
export async function runAuthorityCases(h) {
  const {
    db,
    fixture,
    actor,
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
    observedBlocked,
    onStage,
  } = h;
  const gate = await client(),
    worker = await client(),
    observer = await client(),
    membership = await client();
  const gatePid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
  const workerPid = (await worker.query("select pg_backend_pid() pid")).rows[0]
    .pid;
  const membershipPid = (await membership.query("select pg_backend_pid() pid"))
    .rows[0].pid;
  const checks = [];
  const pending = new Set();
  const caught = (promise) => {
    const wrapped = promise.then(
      (value) => ({ value }),
      (error) => ({ error }),
    );
    pending.add(wrapped);
    return wrapped;
  };
  function rejected(result, code, message) {
    assert.equal(
      result.error?.code,
      code,
      `${message}: ${result.error?.message ?? "unexpected success"}`,
    );
    assert.equal(result.error?.message, message);
    assert.equal(result.value, undefined);
  }
  async function setup(tag, selectedOwner = owner) {
    const user = await actor(`Fictional authority ${tag}`);
    await rpc(user, "customer_booking_profile_command", {
      request_id: randomUUID(),
      expected_version: null,
      full_name: user.name,
      phone: "+96170000000",
    });
    const c = await context(selectedOwner, approver, city, catalog, tag);
    const offer = await availability(user, c, date);
    assert(offer.slots.length);
    return { user, c, input: create(c, offer.quote, offer.slots[0]) };
  }
  async function effects(c) {
    const result = {};
    for (const relation of [
      "public.appointments",
      "public.appointment_revisions",
      "public.appointment_addons",
      "public.appointment_resources",
      "public.deposit_obligations",
      "public.deposit_attempts",
      "public.appointment_history",
      "public.shop_customers",
      "public.shop_customer_blocks",
      "maw3ady_private.booking_identity_history",
      "maw3ady_private.booking_command_receipts",
      "maw3ady_private.booking_audit",
      "maw3ady_private.booking_notification_intents",
    ])
      result[relation] = (
        await db.query(
          `select to_jsonb(t) value from ${relation} t where shop_id=$1 order by to_jsonb(t)::text`,
          [c.shop],
        )
      ).rows;
    result.identityReceipts = (
      await db.query(
        "select to_jsonb(t) value from maw3ady_private.booking_identity_receipts t where result->>'shop_id'=$1::text order by to_jsonb(t)::text",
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
  async function holdShop(c) {
    await gate.query("begin");
    await gate.query("set local statement_timeout='10s'");
    await gate.query("select id from public.shops where id=$1 for update", [
      c.shop,
    ]);
  }
  async function waitForDatabaseTime(sql, values) {
    const until = Date.now() + 3500;
    while (Date.now() < until) {
      if ((await observer.query(sql, values)).rows[0].expired) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error("Natural authority fixture deadline was not reached");
  }
  async function observedPair(waiter, holder) {
    const until = Date.now() + 4500;
    while (Date.now() < until) {
      const result = (
        await observer.query(
          "select $2=any(pg_blocking_pids($1)) blocked,min(l.waitstart)::text wait_started_at,extract(epoch from clock_timestamp()-min(l.waitstart))*1000 waited_ms from pg_locks l where l.pid=$1 and not l.granted",
          [waiter, holder],
        )
      ).rows[0];
      if (result.blocked && result.wait_started_at) return result;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error(
      "Expected independent database waiter/holder pair not observed",
    );
  }
  function cancellation(a) {
    return {
      operation: "cancel",
      acting_as: "owner",
      request_id: randomUUID(),
      appointment_id: a.appointment_id,
      expected_version: a.version,
      reason: "Fictional authority boundary cancellation",
    };
  }
  async function pauseReceipt(
    request,
    relation = "maw3ady_private.booking_command_receipts",
  ) {
    assert(
      [
        "maw3ady_private.booking_command_receipts",
        "maw3ady_private.booking_identity_receipts",
      ].includes(relation),
    );
    const suffix = request.replaceAll("-", ""),
      trigger = `authority_pause_${suffix}`,
      fn = `authority_pause_${suffix}`,
      key = `maw3ady.fixture.authority:${request}`;
    // Only this request pauses, after every command effect and RLS check. There
    // are no Auth triggers, production clock overrides or global configuration.
    await db.query(`create function pg_temp.${fn}() returns trigger language plpgsql set search_path='' as $$
      begin if new.request_id='${request}'::uuid then
        perform pg_advisory_xact_lock(hashtextextended('${key}',0));end if;return new;end $$`);
    try {
      await db.query(`create trigger ${trigger} after insert on ${relation}
        for each row execute function pg_temp.${fn}()`);
    } catch (error) {
      await db.query(`drop function pg_temp.${fn}()`);
      throw error;
    }
    return {
      key,
      async remove() {
        await db.query(`drop trigger ${trigger} on ${relation}`);
        await db.query(`drop function pg_temp.${fn}()`);
      },
    };
  }
  try {
    onStage("C12 natural Auth session expiry during an observed shop wait");
    {
      const { user, c, input } = await setup("authority-session-expiry"),
        before = await effects(c);
      const prior = (
        await db.query(
          "select not_after::text value from auth.sessions where id=$1",
          [user.session],
        )
      ).rows[0].value;
      try {
        await db.query(
          "update auth.sessions set not_after=clock_timestamp()+interval '1500 milliseconds' where id=$1 and user_id=$2",
          [user.session, user.id],
        );
        await holdShop(c);
        const waiting = caught(
          rpc(user, "booking_command", input, proof, worker),
        );
        await observedBlocked(observer, gatePid);
        await waitForDatabaseTime(
          "select not_after<=clock_timestamp() expired from auth.sessions where id=$1",
          [user.session],
        );
        await gate.query("commit");
        rejected(await waiting, "PT401", "not_authorized");
        assert.deepEqual(await effects(c), before);
      } finally {
        await gate.query("rollback");
        await db.query(
          "update auth.sessions set not_after=$2::timestamptz where id=$1",
          [user.session, prior],
        );
      }
      const accepted = await rpc(user, "booking_command", input, proof);
      await cancel(owner, accepted);
      checks.push(
        "C12 SQL fixture: a live session naturally expires while an observed shop lock blocks booking; fresh post-wait Auth denies PT401 with no effects; exact failed key succeeds after fixture restoration",
      );
    }

    onStage(
      "C12 exact trial boundary during wait with retained shop association",
    );
    {
      const { user, c, input } = await setup("authority-trial-expiry");
      const previous = await rpc(user, "booking_command", input, proof);
      await cancel(owner, previous);
      const offer = await availability(user, c, date),
        command = create(c, offer.quote, offer.slots[0]);
      const before = await effects(c);
      const saved = (
        await db.query(
          "select s.created_at::text created_at,u.trial_started_at::text trial_started_at,u.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
          [c.shop],
        )
      ).rows[0];
      try {
        await fixture(async () => {
          await db.query(
            "update public.shops set created_at=clock_timestamp()-interval '720 hours'+interval '1500 milliseconds' where id=$1",
            [c.shop],
          );
          await db.query(
            "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
            [c.shop],
          );
        });
        await holdShop(c);
        const waiting = caught(
          rpc(user, "booking_command", command, proof, worker),
        );
        await observedBlocked(observer, gatePid);
        await waitForDatabaseTime(
          "select trial_ends_at<=clock_timestamp() expired from public.subscriptions where shop_id=$1",
          [c.shop],
        );
        await gate.query("commit");
        rejected(await waiting, "PT403", "entitlement_unavailable");
        assert.deepEqual(await effects(c), before);
      } finally {
        await gate.query("rollback");
        await fixture(async () => {
          await db.query("update public.shops set created_at=$2 where id=$1", [
            c.shop,
            saved.created_at,
          ]);
          await db.query(
            "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
            [c.shop, saved.trial_started_at, saved.trial_ends_at],
          );
        });
      }
      await cancel(owner, await rpc(user, "booking_command", command, proof));
      checks.push(
        "C12 exact720-hour SQL trial fixture expires naturally across an observed shop wait; prior customer association retains lookup access, but new booking denies PT403 without effects; same key recovers after restoration",
      );
    }

    onStage("C12 owner membership revoked before fresh cancellation authority");
    {
      const selectedOwner = await actor(
          "Fictional owner before authority point",
        ),
        { user, c, input } = await setup(
          "authority-member-before",
          selectedOwner,
        ),
        booked = await rpc(user, "booking_command", input, proof),
        command = cancellation(booked),
        before = await effects(c);
      try {
        await holdShop(c);
        const waiting = caught(
          rpc(selectedOwner, "booking_command", command, undefined, worker),
        );
        await observedBlocked(observer, gatePid);
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
        await gate.query("commit");
        rejected(await waiting, "PT404", "unavailable");
        assert.deepEqual(await effects(c), before);
      } finally {
        await gate.query("rollback");
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
      }
      assert.equal(
        (await rpc(selectedOwner, "booking_command", command)).status,
        "cancelled",
      );
      checks.push(
        "C12 owner cancellation waits on shop before membership revocation commits; post-wait authority denies and original appointment/allocation/history/receipt/outbox remain identical",
      );
    }

    onStage(
      "C12 after-point membership serialization and documented Auth limitation",
    );
    {
      const selectedOwner = await actor(
          "Fictional owner after authority point",
        ),
        { user, c, input } = await setup(
          "authority-member-after",
          selectedOwner,
        ),
        booked = await rpc(user, "booking_command", input, proof),
        command = cancellation(booked),
        before = await effects(c),
        pause = await pauseReceipt(command.request_id);
      const prior = (
        await db.query(
          "select not_after::text value from auth.sessions where id=$1",
          [selectedOwner.session],
        )
      ).rows[0].value;
      let change;
      try {
        await gate.query("begin");
        await gate.query(
          "select pg_advisory_xact_lock(hashtextextended($1,0))",
          [pause.key],
        );
        const waiting = caught(
          rpc(selectedOwner, "booking_command", command, undefined, worker),
        );
        await observedBlocked(observer, gatePid);
        await membership.query("begin");
        await membership.query("set local statement_timeout='10s'");
        change = caught(
          membership.query(
            "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
        await observedBlocked(observer, workerPid);
        // This direct Auth-row fixture must complete while the ordinary booking
        // owns its membership row; application code takes no Auth row locks.
        await db.query(
          "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",
          [selectedOwner.session],
        );
        assert.equal(
          (
            await db.query(
              "select not_after<clock_timestamp() expired from auth.sessions where id=$1",
              [selectedOwner.session],
            )
          ).rows[0].expired,
          true,
        );
        assert.deepEqual(
          await effects(c),
          before,
          "all command effects remain invisible before commit",
        );
        await gate.query("commit");
        const accepted = await waiting;
        assert.equal(accepted.error, undefined);
        assert.equal(accepted.value.status, "cancelled");
        assert.equal((await change).error, undefined);
        await membership.query("commit");
        const after = await effects(c);
        assert.equal(
          after["maw3ady_private.booking_command_receipts"].length,
          before["maw3ady_private.booking_command_receipts"].length + 1,
        );
        await fail(
          () => rpc(selectedOwner, "booking_command", command),
          "PT401",
          "not_authorized",
        );
        assert.deepEqual(await effects(c), after);
      } finally {
        await gate.query("rollback");
        if (change) await change;
        await membership.query("rollback");
        await Promise.allSettled([...pending]);
        await pause.remove();
        await db.query(
          "update auth.sessions set not_after=$2::timestamptz where id=$1",
          [selectedOwner.session, prior],
        );
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
      }
      checks.push(
        "C12 request-specific AFTER receipt barrier proves membership revocation waits on the command's member lock, while later direct Auth revocation can commit; the already-authorized cancellation commits atomically, but exact retry then denies PT401 (not a commit-time Auth cancellation guarantee)",
      );
    }

    onStage("C12 shop block denies membership revoked across an observed wait");
    {
      const selectedOwner = await actor("Fictional block owner before point"),
        { user, c, input } = await setup(
          "authority-block-before",
          selectedOwner,
        ),
        booked = await rpc(user, "booking_command", input, proof),
        command = {
          operation: "shop_block",
          request_id: randomUUID(),
          shop_id: c.shop,
          user_id: user.id,
          expected_version: null,
          reason: "Fictional block authority before-point fixture",
        },
        before = await effects(c);
      try {
        await holdShop(c);
        const waiting = caught(
          rpc(
            selectedOwner,
            "booking_customer_block",
            command,
            undefined,
            worker,
          ),
        );
        await observedPair(workerPid, gatePid);
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
        await gate.query("commit");
        rejected(await waiting, "PT401", "not_authorized");
        assert.deepEqual(await effects(c), before);
      } finally {
        await gate.query("rollback");
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
      }
      const accepted = await rpc(
        selectedOwner,
        "booking_customer_block",
        command,
      );
      assert.equal(accepted.is_blocked, true);
      const after = await effects(c);
      assert.deepEqual(
        await rpc(selectedOwner, "booking_customer_block", command),
        { ...accepted, replayed: true },
      );
      assert.deepEqual(await effects(c), after);
      await cancel(selectedOwner, booked);
      checks.push(
        "C12 shop-block command waits on an observed shop lock while owner membership is revoked; fresh post-wait authority denies PT401 with unchanged block, identity history/receipt and appointment effects; restored same key succeeds and replays once",
      );
    }

    onStage(
      "C12 accepted shop block serializes membership revocation and exact retry",
    );
    {
      const selectedOwner = await actor("Fictional block owner after point"),
        { user, c, input } = await setup(
          "authority-block-after",
          selectedOwner,
        ),
        booked = await rpc(user, "booking_command", input, proof),
        command = {
          operation: "shop_block",
          request_id: randomUUID(),
          shop_id: c.shop,
          user_id: user.id,
          expected_version: null,
          reason: "Fictional block authority after-point fixture",
        },
        before = await effects(c),
        pause = await pauseReceipt(
          command.request_id,
          "maw3ady_private.booking_identity_receipts",
        );
      let change, accepted, after;
      try {
        await gate.query("begin");
        await gate.query(
          "select pg_advisory_xact_lock(hashtextextended($1,0))",
          [pause.key],
        );
        const waiting = caught(
          rpc(
            selectedOwner,
            "booking_customer_block",
            command,
            undefined,
            worker,
          ),
        );
        await observedPair(workerPid, gatePid);
        await membership.query("begin");
        await membership.query("set local statement_timeout='10s'");
        change = caught(
          membership.query(
            "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
        await observedPair(membershipPid, workerPid);
        assert.deepEqual(
          await effects(c),
          before,
          "uncommitted block and identity receipt/history remain invisible",
        );
        await gate.query("commit");
        const outcome = await waiting;
        assert.equal(outcome.error, undefined);
        accepted = outcome.value;
        assert.equal(accepted.is_blocked, true);
        assert.equal(accepted.version, 1);
        assert.equal((await change).error, undefined);
        await membership.query("commit");
        after = await effects(c);
        const changed = new Set([
          "public.shop_customer_blocks",
          "maw3ady_private.booking_identity_history",
          "identityReceipts",
        ]);
        for (const [relation, rows] of Object.entries(before)) {
          if (changed.has(relation))
            assert.equal(after[relation].length, rows.length + 1, relation);
          else assert.deepEqual(after[relation], rows, relation);
        }
        await fail(
          () => rpc(selectedOwner, "booking_customer_block", command),
          "PT404",
          "unavailable",
        );
        assert.deepEqual(await effects(c), after);
      } finally {
        await gate.query("rollback");
        if (change) await change;
        await membership.query("rollback");
        await Promise.allSettled([...pending]);
        await pause.remove();
        await fixture(() =>
          db.query(
            "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
            [c.shop, selectedOwner.id],
          ),
        );
      }
      assert.deepEqual(
        await rpc(selectedOwner, "booking_customer_block", command),
        { ...accepted, replayed: true },
      );
      assert.deepEqual(await effects(c), after);
      await cancel(selectedOwner, booked);
      checks.push(
        "C12 request-specific identity receipt barrier proves shop-block member-row ownership: independent membership revocation waits until one block/history/receipt commits, changes no appointment, denies the revoked exact replay, and restored authority replays without an effect",
      );
    }

    onStage("C12 five-second shop lock timeout and exact-key recovery");
    {
      const { user, c, input } = await setup("authority-lock-timeout"),
        before = await effects(c);
      await holdShop(c);
      try {
        const started = Date.now(),
          waiting = caught(rpc(user, "booking_command", input, proof, worker));
        await observedBlocked(observer, gatePid);
        rejected(await waiting, "PT503", "temporarily_unavailable");
        const elapsed = Date.now() - started;
        assert(
          elapsed >= 4500 && elapsed < 8000,
          `bounded five-second lock failure (${elapsed}ms)`,
        );
        assert.deepEqual(await effects(c), before);
      } finally {
        await gate.query("rollback");
      }
      const accepted = await rpc(user, "booking_command", input, proof);
      assert.deepEqual(await rpc(user, "booking_command", input, proof), {
        ...accepted,
        replayed: true,
      });
      await cancel(owner, accepted);
      checks.push(
        "C12 observed held-shop contention reaches the actual five-second database lock timeout as PT503 with zero partial effects; the same frozen key later books once and exact replay adds nothing",
      );
    }

    onStage(
      "C12 deliberately injected reverse-lock deadlock maps to retryable booking failure",
    );
    {
      const { user, c, input } = await setup("authority-injected-deadlock"),
        before = await effects(c),
        pause = await pauseReceipt(input.request_id);
      const timerSql =
        "select setting::integer milliseconds,unit from pg_settings where name='deadlock_timeout'";
      let inverted;
      try {
        const workerTimer = (await worker.query(timerSql)).rows[0],
          gateTimer = (await gate.query(timerSql)).rows[0];
        assert.deepEqual(
          workerTimer,
          gateTimer,
          "existing detector timers agree",
        );
        assert.equal(workerTimer.unit, "ms");
        assert(
          workerTimer.milliseconds >= 250 && workerTimer.milliseconds < 4000,
          "existing timer permits observation before the five-second lock bound",
        );
        // Both backends keep their existing detector settings. Start and observe
        // the booking wait first, then create the reverse edge while its earlier
        // timer is still pending. This deliberate cycle is outside the protocol.
        await gate.query("begin");
        await gate.query("set local statement_timeout='10s'");
        await gate.query(
          "select pg_advisory_xact_lock(hashtextextended($1,0))",
          [pause.key],
        );
        const waiting = caught(
          rpc(user, "booking_command", input, proof, worker),
        );
        await observedPair(workerPid, gatePid);
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(100, workerTimer.milliseconds / 5)),
        );
        const firstWait = await observedPair(workerPid, gatePid);
        assert(
          Number(firstWait.waited_ms) < workerTimer.milliseconds / 2,
          "booking wait is observed before its first detector timer",
        );
        const cycleStarted = Date.now();
        inverted = caught(
          gate.query("select id from public.shops where id=$1 for update", [
            c.shop,
          ]),
        );
        await observedPair(gatePid, workerPid);
        const cycle = (
          await observer.query(
            "select $1=any(pg_blocking_pids($2)) and $2=any(pg_blocking_pids($1)) cycle,(select min(waitstart) from pg_locks where pid=$2 and not granted)<(select min(waitstart) from pg_locks where pid=$1 and not granted) booking_wait_first",
            [gatePid, workerPid],
          )
        ).rows[0];
        assert.equal(
          cycle.cycle,
          true,
          "both sides of the deliberately injected lock cycle are observed",
        );
        assert.equal(
          cycle.booking_wait_first,
          true,
          "booking wait began before the inverted fixture wait",
        );
        rejected(await waiting, "PT503", "temporarily_unavailable");
        assert(
          Date.now() - cycleStarted < 4000,
          "existing deadlock detector, not five-second lock timeout, resolves the cycle",
        );
        assert.equal(
          (await inverted).error,
          undefined,
          "injected holder proceeds after booking deadlock victim rolls back",
        );
        await gate.query("rollback");
        assert.deepEqual(
          await effects(c),
          before,
          "deadlock rolls back even already-written history/outbox/receipt",
        );
      } finally {
        if (inverted) await inverted;
        await gate.query("rollback");
        await Promise.allSettled([...pending]);
        await pause.remove();
      }
      const accepted = await rpc(user, "booking_command", input, proof);
      await cancel(owner, accepted);
      checks.push(
        "C12 unchanged existing detector timers and observed booking-first wait order resolve a deliberately injected reverse-order cycle with booking PT503 and full rollback; exact-key recovery succeeds after injection removal (no privileged configuration change or valid-protocol deadlock claim)",
      );
    }
    return checks;
  } finally {
    await gate.query("rollback");
    await membership.query("rollback");
    await Promise.allSettled([...pending]);
    await worker.query("rollback");
    await observer.query("rollback");
  }
}
