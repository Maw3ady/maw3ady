import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { modules } from "../availability/modules.mjs";
import { week } from "../availability/vectors.mjs";
import {
  checkScheduleWriters,
  checkResourceCalendar,
  checkStaffRanking,
} from "./calculator-cases.mjs";
import { checkCalculationLoad } from "./load-cases.mjs";
import { checkMenuPages } from "./menu-cases.mjs";
import { runRaces } from "./races.mjs";
import { runLifecycleCases } from "./lifecycle-cases.mjs";
import { runAuthorityCases } from "./authority-cases.mjs";
import { runBoundsCases } from "./bounds-cases.mjs";
import { runReadScopeCases } from "./read-scope-cases.mjs";
import { runRevisionCases } from "./revision-cases.mjs";
import { sqlError } from "./race-observations.mjs";

// The guarded harness supplies an already isolated disposable database. This
// module neither discovers credentials nor creates/stops infrastructure. SQL
// identities below test database predicates; genuine provider sessions have a
// separate API/browser acceptance lane.
export async function openFixtures({ connect }) {
  return run({ connect, fixturesOnly: true });
}

// A retained disposable target can host successive attempts. Each attempt owns
// its locality; never overwrite or adopt an earlier attempt's fictional rows.
export async function createBookingGeography(db) {
  const catalog = `fictional-booking-${randomUUID()}`,
    city = randomUUID(),
    citySlug = `fictional-${city}`;
  await db.query(
    "insert into public.geography_catalog_versions(id,source_description,active) values($1,'Fictional booking acceptance',true)",
    [catalog],
  );
  await db.query(
    "insert into public.geography_localities(id,catalog_version,display_name,governorate,city_slug,active) values($1,$2,'Fictional Booking City','beirut',$3,true)",
    [city, catalog, citySlug],
  );
  return { catalog, city, citySlug };
}

export async function run({
  connect,
  artifactDir,
  fixturesOnly = false,
  completedPrefix,
}) {
  if (completedPrefix !== undefined) {
    assert(
      !fixturesOnly,
      "A fixture-only session cannot reuse acceptance checks",
    );
    assert(Array.isArray(completedPrefix) && completedPrefix.length === 32);
    assert(
      completedPrefix.every(
        (check) => typeof check === "string" && check.length > 0,
      ),
    );
  }
  const db = await connect();
  const clients = [db];
  // Only the outer evidence verifier may supply this source-qualified prefix.
  // This module always executes the whole previously incomplete race/tail lane.
  const checks = completedPrefix ? [...completedPrefix] : [];
  const raceProgress = [];
  const { cal } = await modules();
  let stage = "security catalog";
  const fixtureRoles = [
    "maw3ady_shop_command",
    "maw3ady_service_command",
    "maw3ady_staff_command",
    "maw3ady_hours_command",
    "maw3ady_staff_schedule_command",
    "maw3ady_booking_read",
    "maw3ady_booking_command",
    "maw3ady_booking_catalog",
    "maw3ady_booking_job",
  ].join(",");
  async function client() {
    const c = await connect();
    clients.push(c);
    return c;
  }
  async function closePhaseClients() {
    // Sequential phases do not share their independent race connections. Keep
    // every connection within a race, then release it before the next phase.
    // A failed close remains registered for the outer cleanup attempt.
    for (const c of clients.slice(1)) {
      await c.query("rollback");
      await c.end();
      clients.splice(clients.indexOf(c), 1);
    }
  }
  async function fixture(action) {
    await db.query("begin");
    try {
      await db.query(
        `grant ${fixtureRoles} to postgres with inherit true,set true`,
      );
      const value = await action(db);
      await db.query(`revoke ${fixtureRoles} from postgres`);
      await db.query("commit");
      return value;
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
  }
  async function actor(name, verified = true) {
    const user = { id: randomUUID(), session: randomUUID(), name };
    await db.query(
      "insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,is_anonymous) values($1,$2,case when $3 then clock_timestamp() else null end,$4,false)",
      [
        user.id,
        `${user.id}@booking.invalid`,
        verified,
        JSON.stringify({ full_name: name }),
      ],
    );
    await db.query(
      "insert into auth.sessions(id,user_id,created_at,updated_at,aal) values($1,$2,clock_timestamp(),clock_timestamp(),'aal1')",
      [user.session, user.id],
    );
    return user;
  }
  function claims(user) {
    return {
      sub: user.id,
      role: "authenticated",
      aal: "aal1",
      amr: [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }],
      session_id: user.session,
      exp: Math.floor(Date.now() / 1000) + 7200,
    };
  }
  async function auth(c, user, proof, claimChanges = {}) {
    await c.query("begin");
    await c.query("set local statement_timeout='12s'");
    await c.query("set local role authenticated");
    await c.query(
      "select set_config('request.jwt.claims',$1,true),set_config('request.headers',$2,true)",
      [
        JSON.stringify({ ...claims(user), ...claimChanges }),
        JSON.stringify(proof ? { "x-maw3ady-calendar": proof } : {}),
      ],
    );
  }
  async function rpc(user, name, input, proof, c = db, claimChanges = {}) {
    assert(/^[a-z_]+$/.test(name));
    await auth(c, user, proof, claimChanges);
    try {
      const result = (
        await c.query(`select public.${name}($1::jsonb) value`, [
          JSON.stringify(input),
        ])
      ).rows[0].value;
      await c.query("commit");
      return result;
    } catch (error) {
      error.bookingOriginalSql = sqlError(error);
      try {
        await c.query("rollback");
      } catch (rollbackError) {
        error.bookingRollback = sqlError(rollbackError);
      }
      throw error;
    }
  }
  async function fail(action, code, message) {
    let error;
    try {
      await action();
    } catch (caught) {
      error = caught;
    }
    assert(error, `Expected rejection ${code}/${message}`);
    assert.equal(error.code, code, `SQLSTATE for ${message}: ${error.message}`);
    if (message) assert.equal(error.message, message);
  }
  async function roleProbe(role, user, action) {
    assert(["maw3ady_booking_read", "maw3ady_booking_command"].includes(role));
    await db.query("begin");
    try {
      await db.query(`grant ${role} to postgres with inherit false,set true`);
      await db.query(`set local role ${role}`);
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(user)),
      ]);
      return await action(db);
    } finally {
      await db.query("rollback");
    }
  }
  const noStaff = null;
  function query(c, date, staff = noStaff, addons = [c.addon]) {
    return {
      shop_id: c.shop,
      service_id: c.service,
      addon_ids: addons,
      staff_id: staff,
      local_date: date,
    };
  }
  async function availability(
    user,
    c,
    date,
    staff = noStaff,
    addons = [c.addon],
  ) {
    return rpc(
      user,
      "bookable_availability",
      query(c, date, staff, addons),
      await cal.calendarProof(date),
    );
  }
  function create(c, quote, slot, staff = noStaff, addons = [c.addon]) {
    return {
      operation: "create",
      request_id: randomUUID(),
      shop_id: c.shop,
      service_id: c.service,
      addon_ids: addons,
      staff_id: staff,
      starts_at: slot.starts_at,
      quote_fingerprint: quote.fingerprint,
      customer_notes: "Fictional local acceptance",
    };
  }
  async function detail(user, id, shop = null) {
    return rpc(user, "booking_appointment_detail", {
      appointment_id: id,
      shop_id: shop,
    });
  }
  async function transition(user, a, operation, more = {}) {
    return rpc(user, "booking_command", {
      operation,
      request_id: randomUUID(),
      appointment_id: a.appointment_id,
      expected_version: a.version,
      ...more,
    });
  }
  async function cancel(user, a, acting_as = "owner") {
    return transition(user, a, "cancel", {
      acting_as,
      reason: "Fictional acceptance cancellation",
    });
  }
  async function context(owner, approver, city, catalog, tag) {
    const c = {
      owner,
      shop: randomUUID(),
      service: randomUUID(),
      addon: randomUUID(),
      staff: [randomUUID(), randomUUID()],
      resources: [randomUUID(), randomUUID()],
      slug: `booking-${tag}-${randomUUID().slice(0, 8)}`,
    };
    await fixture(async () => {
      await db.query(
        "insert into public.shops(id,name,slug,city_id,catalog_version,city_slug,city,region,status,approved_at,approved_by,submitted_by) select $1,$2,$3,$4,$5,l.city_slug,l.display_name,l.governorate,'active',statement_timestamp(),$6,$7 from public.geography_localities l where l.id=$4",
        [
          c.shop,
          `Fictional Booking ${tag}`,
          c.slug,
          city,
          catalog,
          approver.id,
          owner.id,
        ],
      );
      await db.query(
        "insert into maw3ady_private.shop_application_decisions(shop_id,actor_user_id,actor_admin_id,actor_role,request_id,payload_hash,review_token,outcome,decided_at) select id,$2,$3,'owner',$4,repeat('0',64),'v1:'||repeat('0',64),'active',approved_at from public.shops where id=$1",
        [c.shop, approver.user, approver.id, randomUUID()],
      );
      await db.query(
        "insert into public.shop_members(shop_id,user_id,role,accepted_at) values($1,$2,'owner',clock_timestamp())",
        [c.shop, owner.id],
      );
      await db.query("insert into public.shop_categories values($1,'barber')", [
        c.shop,
      ]);
      await db.query(
        "insert into public.subscriptions(shop_id,price_usd,trial_started_at,trial_ends_at) select id,35,created_at,created_at+interval '720 hours' from public.shops where id=$1",
        [c.shop],
      );
      await db.query(
        "insert into public.shop_deposit_settings(shop_id,payment_instructions) values($1,'Fictional bank reference only')",
        [c.shop],
      );
      await db.query(
        "insert into public.services(id,shop_id,category,name,price_usd,duration_minutes,buffer_minutes,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'barber','Fictional treatment',50,30,15,true,$3,$3,clock_timestamp(),clock_timestamp())",
        [c.service, c.shop, owner.id],
      );
      await db.query(
        "insert into public.addons(id,shop_id,name,display_order,price_usd,duration_minutes,version,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'Fictional extra',0,7.25,15,1,true,$3,$3,clock_timestamp(),clock_timestamp())",
        [c.addon, c.shop, owner.id],
      );
      await db.query(
        "insert into public.service_booking_configuration(service_id,shop_id,version,is_bookable_online,requirements_configured,addons_configured,requires_deposit,updated_at,updated_by) values($1,$2,1,true,true,true,false,clock_timestamp(),$3)",
        [c.service, c.shop, owner.id],
      );
      await db.query(
        "insert into public.service_resource_requirements values($1,$2,'equipment',2)",
        [c.shop, c.service],
      );
      await db.query("insert into public.service_addons values($1,$2,$3)", [
        c.shop,
        c.service,
        c.addon,
      ]);
      await db.query(
        "insert into public.shop_booking_publication(shop_id,version,is_published,public_description,updated_at,updated_by) values($1,1,true,'Fictional local acceptance only',clock_timestamp(),$2)",
        [c.shop, owner.id],
      );
      const opening = Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [i, [["09:00", "18:00"]]]),
      );
      await db.query(
        "insert into public.shop_weekly_hours(shop_id,version,timezone,days,updated_at,updated_by) values($1,1,'Asia/Beirut',$2,clock_timestamp(),$3)",
        [c.shop, JSON.stringify(week(opening)), owner.id],
      );
      for (let i = 0; i < 2; i++) {
        await db.query(
          "insert into public.staff(id,shop_id,name,display_order,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,$3,0,true,$4,$4,clock_timestamp()+make_interval(secs=>$5),clock_timestamp())",
          [c.staff[i], c.shop, `Fictional Person ${i + 1}`, owner.id, i],
        );
        await db.query("insert into public.staff_services values($1,$2,$3)", [
          c.staff[i],
          c.shop,
          c.service,
        ]);
        await db.query(
          "insert into public.staff_booking_publication(staff_id,shop_id,version,is_bookable_online,updated_at,updated_by) values($1,$2,1,true,clock_timestamp(),$3)",
          [c.staff[i], c.shop, owner.id],
        );
        await db.query(
          "insert into public.staff_weekly_hours(staff_id,shop_id,version,timezone,days,updated_at,updated_by) values($1,$2,1,'Asia/Beirut',$3,clock_timestamp(),$4)",
          [c.staff[i], c.shop, JSON.stringify(week(opening, true)), owner.id],
        );
        await db.query(
          "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'equipment',$3,$4,1,true,$5,$5,clock_timestamp(),clock_timestamp())",
          [c.resources[i], c.shop, `Private equipment ${i + 1}`, i, owner.id],
        );
      }
    });
    return c;
  }
  async function observedBlocked(c, blockingPid) {
    const until = Date.now() + 4500;
    while (Date.now() < until) {
      if (
        (
          await c.query(
            "select exists(select 1 from pg_stat_activity where $1=any(pg_blocking_pids(pid))) value",
            [blockingPid],
          )
        ).rows[0].value
      )
        return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    throw Error(
      "Independent connection did not reach the expected database lock barrier",
    );
  }
  async function historical(source, status, startMinutes, deadlineMinutes) {
    // A separately named historical fixture, never an UPDATE of a committed
    // booking or immutable term. This gives time transitions a finite test.
    const id = randomUUID(),
      deposit = randomUUID(),
      attempt = randomUUID();
    await fixture(async () => {
      const s = (
        await db.query(
          "select a.customer_id,a.created_by initial_actor,v.*,t.amount_usd,t.refundable,t.refund_cutoff_hours,t.payment_instructions from public.appointments a join public.appointment_revisions v on v.appointment_id=a.id and v.revision=a.current_revision join public.deposit_obligations d on d.appointment_id=a.id join public.deposit_attempts t on t.id=d.current_attempt_id where a.id=$1",
          [source],
        )
      ).rows[0];
      assert(s);
      const sourceSession = (
        await db.query(
          "select id from auth.sessions where user_id=$1 and (not_after is null or not_after>clock_timestamp()) order by created_at desc limit 1",
          [s.initial_actor],
        )
      ).rows[0];
      assert(
        sourceSession,
        "Historical fixture requires the source actor's live session",
      );
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(
          claims({ id: s.initial_actor, session: sourceSession.id }),
        ),
      ]);
      const stamp = (
        await db.query("select clock_timestamp() value")
      ).rows[0].value.getTime();
      const deadline = new Date(stamp + deadlineMinutes * 60000).toISOString();
      const created = new Date(
        Date.parse(deadline) -
          s.snapshot.quote.deposit.payment_window_hours * 3600000,
      ).toISOString();
      const starts = new Date(
        Math.floor(stamp / 60000) * 60000 + startMinutes * 60000,
      ).toISOString();
      await db.query(
        "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at) values($1,$2,$3,1,1,$4,$5,$6,$6)",
        [id, s.shop_id, s.customer_id, status, s.initial_actor, created],
      );
      await db.query(
        "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,requested_staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,customer_notes,created_by,created_at) select $1,shop_id,1,service_id,staff_id,requested_staff_id,$3::timestamptz,$3::timestamptz+(treatment_ends_at-starts_at),$3::timestamptz+(occupied_ends_at-starts_at),total_amount_usd,jsonb_set(snapshot,'{starts_local}',to_jsonb(to_char($3::timestamptz at time zone 'Asia/Beirut','YYYY-MM-DD\"T\"HH24:MI'))),customer_notes,$6,$5 from public.appointment_revisions where appointment_id=$2 and revision=$4",
        [id, source, starts, s.revision, created, s.initial_actor],
      );
      await db.query(
        "insert into public.appointment_addons select $1,shop_id,1,addon_id,snapshot from public.appointment_addons where appointment_id=$2 and revision=$3",
        [id, source, s.revision],
      );
      await db.query(
        "insert into public.appointment_resources select $1,shop_id,1,resource_id,resource_type,name_snapshot,resource_version from public.appointment_resources where appointment_id=$2 and revision=$3",
        [id, source, s.revision],
      );
      await db.query(
        "insert into public.deposit_obligations(id,shop_id,appointment_id,reference,created_at) values($1,$2,$3,$4,$5)",
        [deposit, s.shop_id, id, `FIXTURE-${id}`, created],
      );
      await db.query(
        "insert into public.deposit_attempts(id,shop_id,appointment_id,deposit_id,revision,amount_usd,payment_deadline,payment_instructions,refundable,refund_cutoff_hours,review_state,settlement,received_amount_usd,created_at,updated_at) values($1,$2,$3,$4,1,$9,$5,$10,$11,$12,$6,$7,$8,$13,$13)",
        [
          attempt,
          s.shop_id,
          id,
          deposit,
          deadline,
          status === "confirmed" ? "confirmed" : "pending",
          status === "confirmed" ? "held" : "none",
          status === "confirmed" ? s.amount_usd : 0,
          s.amount_usd,
          s.payment_instructions,
          s.refundable,
          s.refund_cutoff_hours,
          created,
        ],
      );
      await db.query(
        "update public.deposit_obligations set current_attempt_id=$2 where id=$1",
        [deposit, attempt],
      );
      await db.query(
        "insert into public.appointment_history(shop_id,appointment_id,actor_user_id,operation,revision,version,details,created_at) values($1,$2,$3,'create',1,1,$4,$5)",
        [
          s.shop_id,
          id,
          s.initial_actor,
          JSON.stringify({ status, historical_fixture: true }),
          created,
        ],
      );
    });
    return { appointment_id: id, version: 1, status, attempt_id: attempt };
  }
  async function close() {
    await Promise.allSettled(
      clients.map(async (c) => {
        await c.query("rollback").catch(() => {});
        await c.end();
      }),
    );
  }
  if (fixturesOnly)
    return {
      db,
      client,
      fixture,
      actor,
      claims,
      auth,
      rpc,
      fail,
      context,
      historical,
      close,
      cal,
    };
  try {
    if (!completedPrefix) {
      for (const name of [
        "maw3ady_booking_read",
        "maw3ady_booking_command",
        "maw3ady_booking_job",
      ]) {
        const flags = (
          await db.query(
            "select rolcanlogin,rolsuper,rolinherit,rolbypassrls,rolcreatedb,rolcreaterole from pg_roles where rolname=$1",
            [name],
          )
        ).rows[0];
        assert(flags && Object.values(flags).every((value) => value === false));
        for (const role of ["anon", "authenticated", "service_role"])
          assert.equal(
            (
              await db.query(
                "select pg_has_role($1,$2,'USAGE') or pg_has_role($1,$2,'SET') value",
                [role, name],
              )
            ).rows[0].value,
            false,
          );
      }
      for (const table of [
        "appointments",
        "appointment_revisions",
        "appointment_addons",
        "appointment_resources",
        "deposit_obligations",
        "deposit_attempts",
        "appointment_history",
      ]) {
        const flags = (
          await db.query(
            "select relrowsecurity,relforcerowsecurity from pg_class where oid=$1::regclass",
            [`public.${table}`],
          )
        ).rows[0];
        assert(flags.relrowsecurity && flags.relforcerowsecurity);
        for (const role of ["anon", "authenticated", "service_role"])
          assert.equal(
            (
              await db.query(
                "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') value",
                [role, `public.${table}`],
              )
            ).rows[0].value,
            false,
          );
      }
      assert.deepEqual(
        (
          await db.query(
            "select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and p.proname like 'booking_%' and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))",
          )
        ).rows,
        [],
      );
      checks.push(
        "forced RLS, direct raw-table denials, nonlogin capabilities and private-helper denials",
      );
      const privateRelations = [
        "appointments",
        "appointment_revisions",
        "appointment_addons",
        "appointment_resources",
        "deposit_obligations",
        "deposit_attempts",
        "appointment_history",
      ];
      assert.deepEqual(
        (
          await db.query(
            "select pubname,schemaname,tablename from pg_publication_tables where schemaname='public' and tablename=any($1::text[])",
            [privateRelations],
          )
        ).rows,
        [],
      );
      assert.deepEqual(
        (
          await db.query(
            "select distinct v.relname from pg_class raw join pg_namespace n on n.oid=raw.relnamespace join pg_depend d on d.refobjid=raw.oid join pg_rewrite w on w.oid=d.objid join pg_class v on v.oid=w.ev_class where n.nspname='public' and raw.relname=any($1::text[]) and v.relkind in ('v','m') and (has_table_privilege('anon',v.oid,'SELECT') or has_table_privilege('authenticated',v.oid,'SELECT'))",
            [privateRelations],
          )
        ).rows,
        [],
      );
      checks.push(
        "booking scheduling, revision, allocation, deposit and history tables have no Realtime publication or readable dependent-view projection",
      );
    }

    stage = "fictional SQL fixture setup";
    const owner = await actor("Fictional Booking Owner"),
      admin = await actor("Fictional Approval Actor"),
      unverified = await actor("Fictional Unverified", false);
    const customers = [];
    for (let i = 0; i < 8; i++)
      customers.push(await actor(`Fictional Customer ${i + 1}`));
    const approver = {
      user: admin.id,
      id: (
        await db.query(
          "insert into public.admin_users(user_id,role) values($1,'owner') returning id",
          [admin.id],
        )
      ).rows[0].id,
    };
    const { catalog, city, citySlug } = await fixture(() =>
      createBookingGeography(db),
    );
    for (const user of customers)
      await rpc(user, "customer_booking_profile_command", {
        request_id: randomUUID(),
        expected_version: null,
        full_name: user.name,
        phone: "+96170000000",
      });
    const c = await context(owner, approver, city, catalog, "primary");
    const date = (
      await db.query(
        "select to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+7,'YYYY-MM-DD') value",
      )
    ).rows[0].value;
    const proof = await cal.calendarProof(date);

    const concurrentHarness = {
      db,
      fixture,
      actor,
      claims,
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
      cal,
      onStage: (value) => {
        stage = value;
      },
      onRaceProgress: async (value) => {
        raceProgress.push(value);
        if (artifactDir)
          await fs.writeFile(
            path.join(artifactDir, "booking-race-progress.json"),
            JSON.stringify({ completed_cases: raceProgress }, null, 2),
          );
      },
    };

    if (!completedPrefix) {
      stage = "quote, truthful slots, exact retry and projections";
      const offer = await availability(customers[0], c, date);
      assert.equal(offer.quote.total_amount_usd, "57.25");
      assert.equal(offer.quote.treatment_duration_minutes, 45);
      assert.equal(offer.quote.buffer_minutes, 15);
      assert.equal(offer.slots.length, 33); // 09:00 through 17:00 inclusive, every 15 minutes.
      assert(
        offer.slots.every(
          (slot) =>
            Object.keys(slot).sort().join(",") ===
            "occupied_ends_at,starts_at,treatment_ends_at",
        ),
      );
      const command = create(c, offer.quote, offer.slots[0]);
      const booked = await rpc(customers[0], "booking_command", command, proof);
      assert.equal(booked.status, "confirmed");
      const replay = await rpc(customers[0], "booking_command", command, proof);
      assert.deepEqual(replay, { ...booked, replayed: true });
      await fail(
        () =>
          rpc(
            customers[0],
            "booking_command",
            { ...command, customer_notes: "Different payload" },
            proof,
          ),
        "PT409",
        "request_key_reused",
      );
      const customerView = await detail(customers[0], booked.appointment_id);
      assert.equal(customerView.mode, "customer");
      assert(!("customer" in customerView));
      assert(!("resources" in customerView));
      assert.equal(customerView.staff.staff_id, c.staff[0]);
      const ownerView = await detail(owner, booked.appointment_id, c.shop);
      assert.equal(ownerView.customer.user_id, customers[0].id);
      assert.equal(ownerView.resources.length, 2);
      assert.deepEqual(
        new Set(ownerView.resources.map((r) => r.resource_id)),
        new Set(c.resources),
      );
      const foreign = await context(
        owner,
        approver,
        city,
        catalog,
        "composite-fk-denials",
      );
      for (const [column, value] of [
        ["service_id", foreign.service],
        ["staff_id", foreign.staff[0]],
        ["requested_staff_id", foreign.staff[0]],
      ]) {
        await fail(
          () =>
            fixture(() =>
              db.query(
                `insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,requested_staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) select appointment_id,shop_id,999,${column === "service_id" ? "$2" : "service_id"},${column === "staff_id" ? "$2" : "staff_id"},${column === "requested_staff_id" ? "$2" : "requested_staff_id"},starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at from public.appointment_revisions where appointment_id=$1 and revision=1`,
                [booked.appointment_id, value],
              ),
            ),
          "23503",
        );
      }
      for (const [shop, resource] of [
        [c.shop, foreign.resources[0]],
        [foreign.shop, foreign.resources[0]],
      ])
        await fail(
          () =>
            fixture(() =>
              db.query(
                "insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version) values($1,$2,1,$3,'equipment','Fictional foreign tuple',1)",
                [booked.appointment_id, shop, resource],
              ),
            ),
          "23503",
        );
      await fail(
        () =>
          fixture(async () => {
            const id = randomUUID();
            await db.query(
              "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at) select $2,$3,customer_id,1,1,'confirmed',created_by,created_at,updated_at from public.appointments where id=$1",
              [booked.appointment_id, id, foreign.shop],
            );
            await db.query(
              "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) select $2,$3,1,$4,$5,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at from public.appointment_revisions where appointment_id=$1 and revision=1",
              [
                booked.appointment_id,
                id,
                foreign.shop,
                foreign.service,
                foreign.staff[0],
              ],
            );
            await db.query("set constraints all immediate");
          }),
        "23503",
      );
      checks.push(
        "composite database foreign keys independently reject foreign service/staff/requested-staff, resource/revision shop tuples and missing same-shop customer association; every negative fixture rolls back",
      );
      const retainedResources = (
        await db.query(
          "select resource_id,name_snapshot,resource_version from public.appointment_resources where appointment_id=$1 order by resource_id",
          [booked.appointment_id],
        )
      ).rows;
      await fixture(() =>
        db.query(
          "update public.resources set name='Renamed fictional resource',version=version+1 where id=$1",
          [c.resources[0]],
        ),
      );
      assert.deepEqual(
        (
          await db.query(
            "select resource_id,name_snapshot,resource_version from public.appointment_resources where appointment_id=$1 order by resource_id",
            [booked.appointment_id],
          )
        ).rows,
        retainedResources,
      );
      const after = await availability(customers[1], c, date, c.staff[1]);
      assert(
        !after.slots.some((slot) => slot.starts_at === command.starts_at),
        "Shared resource quantity must block a different free staff member",
      );
      assert(
        after.slots.some(
          (slot) => slot.starts_at === ownerView.occupied_ends_at,
        ),
        "Half-open resource boundaries allow exact adjacency",
      );
      const ownList = await rpc(customers[0], "booking_appointments", {
        shop_id: null,
        cursor: null,
        page_size: 1,
      });
      assert.equal(ownList.appointments.length, 1);
      assert.equal(
        (
          await rpc(customers[1], "booking_appointments", {
            shop_id: null,
            cursor: null,
            page_size: 10,
          })
        ).appointments.length,
        0,
      );
      await fail(
        () => detail(customers[1], booked.appointment_id),
        "PT404",
        "unavailable",
      );
      await roleProbe("maw3ady_booking_command", customers[1], async () => {
        const changed = await db.query(
          "update public.appointments set status='cancelled',cancellation_reason='Foreign mutation',cancellation_reason_code='customer' where id=$1 returning id",
          [booked.appointment_id],
        );
        assert.equal(
          changed.rowCount,
          0,
          "RLS must independently hide a foreign customer's appointment from mutation",
        );
      });
      await fail(
        () =>
          roleProbe("maw3ady_booking_command", customers[1], () =>
            db.query(
              "insert into maw3ady_private.booking_command_receipts(actor_user_id,request_id,shop_id,appointment_id,payload_hash,payload,result,created_at) values($1,$2,$3,$4,repeat('0',64),'{}','{}',clock_timestamp())",
              [customers[1].id, randomUUID(), c.shop, booked.appointment_id],
            ),
          ),
        "42501",
      );
      await fail(
        () => detail(unverified, booked.appointment_id),
        "PT401",
        "not_authorized",
      );
      for (const claimChanges of [
        { amr: [{ method: "otp" }] },
        { amr: [{ method: "password" }, { method: "recovery" }] },
        { exp: 1 },
        { session_id: randomUUID() },
      ])
        await fail(
          () =>
            rpc(
              customers[0],
              "booking_appointment_detail",
              { appointment_id: booked.appointment_id, shop_id: null },
              undefined,
              db,
              claimChanges,
            ),
          "PT401",
          "not_authorized",
        );
      await db.query(
        "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",
        [customers[0].session],
      );
      await fail(
        () => detail(customers[0], booked.appointment_id),
        "PT401",
        "not_authorized",
      );
      await db.query("update auth.sessions set not_after=null where id=$1", [
        customers[0].session,
      ]);
      await fail(
        () =>
          rpc(
            customers[0],
            "booking_command",
            {
              ...command,
              request_id: randomUUID(),
              addon_ids: [c.addon, c.addon],
            },
            proof,
          ),
        "PT400",
        "invalid_request",
      );
      await fail(
        () =>
          rpc(
            customers[1],
            "booking_command",
            { ...command, request_id: randomUUID(), staff_id: c.staff[1] },
            proof,
          ),
        "PT409",
        "slot_unavailable",
      );
      checks.push(
        "full two-resource allocation with add-on price/duration and trailing buffer; exact retry, payload mismatch, half-open boundary and tenant/customer privacy",
      );
      checks.push(
        "database identity denials: unverified, OTP-only, recovery, expired JWT, mismatched session and current session expiry",
      );

      stage = "B6 existing schedule writers preserve commitments";
      const closed = week(
        Object.fromEntries(
          Array.from({ length: 7 }, (_, i) => [i, [["12:00", "18:00"]]]),
        ),
      );
      await fail(
        async () => {
          await auth(db, owner);
          try {
            await db.query(
              "select public.replace_owner_shop_hours($1,$2,1,$3)",
              [randomUUID(), c.shop, JSON.stringify(closed)],
            );
          } finally {
            await db.query("rollback");
          }
        },
        "PT409",
        "appointment_conflict",
      );
      await fail(
        () =>
          fixture(() =>
            db.query(
              "update public.staff_weekly_hours set days=$2 where staff_id=$1",
              [c.staff[0], JSON.stringify(week({}, true))],
            ),
          ),
        "PT409",
        "appointment_conflict",
      );
      checks.push(
        "shop and staff week contraction guards reject loss of a live occupied interval",
      );
      await checkScheduleWriters({
        db,
        auth,
        owner,
        c,
        rpc,
        fail,
        cal,
        date,
        ownerView,
      });
      checks.push(
        "live timed shop closure, staff time off and resource outage commands reject buffer-only conflicts and permit exact occupied-end adjacency",
      );

      stage = "current configuration and rollback-safe rescheduling";
      await fixture(() =>
        db.query(
          "update public.addons set price_usd=8.25,version=version+1 where id=$1",
          [c.addon],
        ),
      );
      await fail(
        () =>
          rpc(
            customers[1],
            "booking_command",
            {
              ...command,
              request_id: randomUUID(),
              starts_at: offer.slots[8].starts_at,
            },
            proof,
          ),
        "PT409",
        "quote_changed",
      );
      const rescheduleQuery = {
        appointment_id: booked.appointment_id,
        expected_version: 1,
        service_id: c.service,
        addon_ids: [c.addon],
        staff_id: null,
        local_date: date,
      };
      const changed = await rpc(
        customers[0],
        "appointment_reschedule_availability",
        rescheduleQuery,
        proof,
      );
      assert.equal(changed.quote.total_amount_usd, "58.25");
      await fail(
        () =>
          rpc(
            customers[0],
            "booking_command",
            {
              operation: "reschedule",
              request_id: randomUUID(),
              appointment_id: booked.appointment_id,
              expected_version: 1,
              service_id: c.service,
              addon_ids: [c.addon],
              staff_id: null,
              starts_at: changed.slots[4].starts_at,
              quote_fingerprint: offer.quote.fingerprint,
              acting_as: "customer",
              owner_attested: false,
            },
            proof,
          ),
        "PT409",
        "quote_changed",
      );
      assert.equal(
        (await detail(customers[0], booked.appointment_id)).starts_at,
        command.starts_at,
      );
      const moved = await rpc(
        owner,
        "booking_command",
        {
          operation: "reschedule",
          request_id: randomUUID(),
          appointment_id: booked.appointment_id,
          expected_version: 1,
          service_id: c.service,
          addon_ids: [c.addon],
          staff_id: null,
          starts_at: changed.slots[4].starts_at,
          quote_fingerprint: changed.quote.fingerprint,
          acting_as: "owner",
          owner_attested: true,
        },
        proof,
      );
      assert.equal(moved.version, 2);
      assert.equal(
        (await detail(owner, booked.appointment_id, c.shop)).customer.email,
        ownerView.customer.email,
      );
      assert.equal(
        (
          await db.query(
            "select count(*)::int n from public.appointment_revisions where appointment_id=$1",
            [booked.appointment_id],
          )
        ).rows[0].n,
        2,
      );
      await cancel(owner, moved);
      assert.equal(
        (
          await db.query(
            "select cancellation_reason_code from public.appointments where id=$1",
            [moved.appointment_id],
          )
        ).rows[0].cancellation_reason_code,
        "shop",
      );
      assert(
        (await availability(customers[1], c, date)).slots.some(
          (slot) => slot.starts_at === command.starts_at,
        ),
      );
      checks.push(
        "stale commercial terms reject, failed reschedule preserves the original, owner move creates immutable current-value revision, cancellation releases all occupancy",
      );

      stage = "selection, aggregate and configuration bounds";
      await fail(
        () => availability(customers[1], c, date, randomUUID()),
        "PT404",
        "unavailable",
      );
      await fail(
        () => availability(customers[1], c, date, null, [randomUUID()]),
        "PT400",
        "invalid_request",
      );
      await fail(
        () =>
          availability(
            customers[1],
            c,
            date,
            null,
            Array.from({ length: 11 }, () => randomUUID()),
          ),
        "PT400",
        "invalid_request",
      );
      await fixture(() =>
        db.query("update public.addons set is_active=false where id=$1", [
          c.addon,
        ]),
      );
      await fail(
        () => availability(customers[1], c, date),
        "PT400",
        "invalid_request",
      );
      await fixture(() =>
        db.query(
          "update public.addons set is_active=true,price_usd=10000 where id=$1",
          [c.addon],
        ),
      );
      await fail(
        () => availability(customers[1], c, date),
        "PT422",
        "selection_limit_exceeded",
      );
      await fixture(() =>
        db.query(
          "update public.addons set price_usd=8.25,duration_minutes=720 where id=$1",
          [c.addon],
        ),
      );
      await fail(
        () => availability(customers[1], c, date),
        "PT422",
        "selection_limit_exceeded",
      );
      await fixture(() =>
        db.query("update public.addons set duration_minutes=15 where id=$1", [
          c.addon,
        ]),
      );
      await fixture(() =>
        db.query(
          "update public.service_resource_requirements set quantity=3 where service_id=$1",
          [c.service],
        ),
      );
      assert.equal((await availability(customers[1], c, date)).slots.length, 0);
      await fixture(() =>
        db.query(
          "update public.service_resource_requirements set quantity=2 where service_id=$1",
          [c.service],
        ),
      );
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requirements_configured=false,is_bookable_online=false where service_id=$1",
          [c.service],
        ),
      );
      await fail(
        () => availability(customers[1], c, date),
        "PT404",
        "unavailable",
      );
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requirements_configured=true,is_bookable_online=true where service_id=$1",
          [c.service],
        ),
      );
      checks.push(
        "unknown/inactive/duplicate/over-count selections reject; exact monetary/duration aggregate bounds and insufficient full resource quantity; unconfigured differs from explicit configuration",
      );

      stage = "current public geography and category invariants";
      for (const table of [
        "geography_localities",
        "geography_catalog_versions",
      ]) {
        const id = table === "geography_localities" ? city : catalog;
        await fixture(() =>
          db.query(`update public.${table} set active=false where id=$1`, [id]),
        );
        try {
          await fail(
            () => availability(customers[1], c, date),
            "PT404",
            "unavailable",
          );
          await fail(
            () =>
              rpc(customers[1], "public_shop_booking_profile", {
                city_slug: citySlug,
                shop_slug: c.slug,
              }),
            "PT404",
            "unavailable",
          );
          await fail(
            () =>
              rpc(
                customers[1],
                "booking_command",
                { ...command, request_id: randomUUID() },
                proof,
              ),
            "PT404",
            "unavailable",
          );
        } finally {
          await fixture(() =>
            db.query(`update public.${table} set active=true where id=$1`, [
              id,
            ]),
          );
        }
      }
      await fail(
        () =>
          fixture(() =>
            db.query(
              "delete from public.shop_categories where shop_id=$1 and category='barber'",
              [c.shop],
            ),
          ),
        "23503",
      );
      checks.push(
        "active locality/catalog are rechecked for profile, slots and booking; service-category FK prevents dangling publication; resource name/version snapshots survive catalog edits",
      );

      stage = "independent empty-slot and exact-retry races";
      const current = await availability(customers[1], c, date);
      const one = create(c, current.quote, current.slots[0], c.staff[0]),
        two = create(c, current.quote, current.slots[0], c.staff[1]);
      const primary = await client(),
        secondary = await client(),
        observer = await client();
      await auth(primary, customers[1], proof);
      const winner = (
        await primary.query("select public.booking_command($1) value", [
          JSON.stringify(one),
        ])
      ).rows[0].value;
      const blockingPid = (await primary.query("select pg_backend_pid() pid"))
        .rows[0].pid;
      const competing = rpc(
        customers[2],
        "booking_command",
        two,
        proof,
        secondary,
      ).then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      await observedBlocked(observer, blockingPid);
      await primary.query("commit");
      const loser = await competing;
      assert.equal(loser.error?.code, "PT409");
      assert.equal(loser.error?.message, "slot_unavailable");
      assert.equal(
        (
          await db.query(
            "select count(*)::int n from public.appointments a join public.appointment_revisions r on r.appointment_id=a.id and r.revision=a.current_revision where a.shop_id=$1 and a.status='confirmed' and r.starts_at=$2",
            [c.shop, one.starts_at],
          )
        ).rows[0].n,
        1,
      );
      await cancel(owner, winner);
      const exact = create(c, current.quote, current.slots[0]);
      await auth(primary, customers[3], proof);
      const first = (
        await primary.query("select public.booking_command($1) value", [
          JSON.stringify(exact),
        ])
      ).rows[0].value;
      const retrying = rpc(
        customers[3],
        "booking_command",
        exact,
        proof,
        secondary,
      ).then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      await observedBlocked(observer, blockingPid);
      await primary.query("commit");
      assert.deepEqual((await retrying).value, { ...first, replayed: true });
      await cancel(owner, first);
      checks.push(
        "observed independent-connection empty-slot race has one winner despite different staff; simultaneous response-loss retry returns one identical receipt",
      );

      stage = "post-wait identity and configuration rechecks";
      const gate = await client();
      await gate.query("begin");
      await gate.query("select id from public.shops where id=$1 for update", [
        c.shop,
      ]);
      const gatePid = (await gate.query("select pg_backend_pid() pid")).rows[0]
        .pid;
      const blocked = create(c, current.quote, current.slots[0]);
      const waitingCommand = rpc(
        customers[6],
        "booking_command",
        blocked,
        proof,
        secondary,
      ).then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      await observedBlocked(observer, gatePid);
      await observer.query(
        "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",
        [customers[6].session],
      );
      await gate.query("commit");
      assert.equal((await waitingCommand).error?.code, "PT401");
      await db.query("update auth.sessions set not_after=null where id=$1", [
        customers[6].session,
      ]);
      await gate.query("begin");
      await gate.query("select id from public.shops where id=$1 for update", [
        c.shop,
      ]);
      const staleWait = rpc(
        customers[6],
        "booking_command",
        { ...blocked, request_id: randomUUID() },
        proof,
        secondary,
      ).then(
        (value) => ({ value }),
        (error) => ({ error }),
      );
      await observedBlocked(observer, gatePid);
      await gate.query(
        "update public.addons set price_usd=9.25,version=version+1 where id=$1",
        [c.addon],
      );
      await gate.query("commit");
      assert.equal((await staleWait).error?.message, "quote_changed");
      await fixture(() =>
        db.query(
          "update public.addons set price_usd=8.25,version=version+1 where id=$1",
          [c.addon],
        ),
      );
      checks.push(
        "observed shop-lock waits recheck current session authority and current selected commercial configuration after the wait",
      );

      stage =
        "deposit confirmation, reschedule credit, cancellation and late funds";
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12,payment_instructions='Fictional deposit instructions',deposit_refundable=true,deposit_refund_deadline_hours=24,version=version+1 where service_id=$1",
          [c.service],
        ),
      );
      const depOffer = await availability(customers[4], c, date);
      const pending = await rpc(
        customers[4],
        "booking_command",
        create(c, depOffer.quote, depOffer.slots[0]),
        proof,
      );
      assert.equal(pending.status, "pending_deposit");
      let d = await detail(owner, pending.appointment_id, c.shop);
      const attempt = d.deposit.attempts[0];
      assert.equal(attempt.amount_usd, "20.00");
      assert.equal(attempt.review_state, "pending");
      assert(Date.parse(attempt.payment_deadline) < Date.parse(d.starts_at));
      await fail(
        () =>
          roleProbe("maw3ady_booking_command", customers[4], () =>
            db.query(
              "update public.deposit_attempts set review_state='confirmed',received_amount_usd=amount_usd,settlement='held',version=version+1 where id=$1",
              [attempt.attempt_id],
            ),
          ),
        "42501",
        "deposit_owner_required",
      );
      const confirmed = await transition(owner, pending, "confirm_deposit", {
        attempt_id: attempt.attempt_id,
        received_attested: true,
      });
      assert.equal(confirmed.status, "confirmed");
      await fail(
        () =>
          transition(owner, confirmed, "acknowledge_late_funds", {
            attempt_id: attempt.attempt_id,
            reason: "Already confirmed money",
            received_attested: true,
          }),
        "PT409",
        "invalid_transition",
      );
      await fixture(async () => {
        await db.query(
          "update public.service_booking_configuration set requires_deposit=false,deposit_amount_usd=null where service_id=$1",
          [c.service],
        );
        await db.query("update public.services set price_usd=10 where id=$1", [
          c.service,
        ]);
      });
      await fail(
        () =>
          rpc(
            customers[4],
            "appointment_reschedule_availability",
            {
              ...rescheduleQuery,
              appointment_id: pending.appointment_id,
              expected_version: confirmed.version,
            },
            proof,
          ),
        "PT409",
        "deposit_adjustment_required",
      );
      assert.equal(
        (await detail(customers[4], pending.appointment_id)).version,
        confirmed.version,
      );
      await fixture(async () => {
        await db.query("update public.services set price_usd=50 where id=$1", [
          c.service,
        ]);
        await db.query(
          "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=25 where service_id=$1",
          [c.service],
        );
      });
      await fail(
        () =>
          rpc(
            customers[4],
            "appointment_reschedule_availability",
            {
              ...rescheduleQuery,
              appointment_id: pending.appointment_id,
              expected_version: confirmed.version,
            },
            proof,
          ),
        "PT409",
        "deposit_adjustment_required",
      );
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set deposit_amount_usd=20,deposit_refundable=false where service_id=$1",
          [c.service],
        ),
      );
      const creditQuote = await rpc(
        customers[4],
        "appointment_reschedule_availability",
        {
          ...rescheduleQuery,
          appointment_id: pending.appointment_id,
          expected_version: confirmed.version,
        },
        proof,
      );
      const carried = await rpc(
        customers[4],
        "booking_command",
        {
          operation: "reschedule",
          request_id: randomUUID(),
          appointment_id: pending.appointment_id,
          expected_version: confirmed.version,
          service_id: c.service,
          addon_ids: [c.addon],
          staff_id: null,
          starts_at: creditQuote.slots[8].starts_at,
          quote_fingerprint: creditQuote.quote.fingerprint,
          acting_as: "customer",
          owner_attested: false,
        },
        proof,
      );
      const creditDetail = await detail(customers[4], carried.appointment_id);
      assert.equal(creditDetail.deposit.attempts.length, 1);
      assert.equal(creditDetail.deposit.current_attempt_id, attempt.attempt_id);
      assert.equal(creditDetail.deposit.attempts[0].refundable, true);
      const cancelled = await cancel(customers[4], carried, "customer");
      assert.equal(
        (
          await db.query(
            "select cancellation_reason_code from public.appointments where id=$1",
            [carried.appointment_id],
          )
        ).rows[0].cancellation_reason_code,
        "customer",
      );
      d = await detail(owner, pending.appointment_id, c.shop);
      assert.equal(d.deposit.attempts[0].settlement, "refund_due");
      const refunded = await transition(owner, cancelled, "record_refund", {
        attempt_id: attempt.attempt_id,
        reason: "Fictional refund recorded",
        refunded_attested: true,
      });
      assert.equal(
        (await detail(owner, pending.appointment_id, c.shop)).deposit
          .attempts[0].settlement,
        "refunded",
      );
      await fail(
        () =>
          transition(owner, refunded, "record_refund", {
            attempt_id: attempt.attempt_id,
            reason: "Duplicate refund forbidden",
            refunded_attested: true,
          }),
        "PT409",
        "invalid_transition",
      );
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set deposit_refundable=true where service_id=$1",
          [c.service],
        ),
      );
      const secondPending = await rpc(
        customers[5],
        "booking_command",
        create(c, depOffer.quote, depOffer.slots[0]),
        proof,
      );
      const old = (await detail(owner, secondPending.appointment_id, c.shop))
        .deposit.attempts[0];
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requires_deposit=false,deposit_amount_usd=null,version=version+1 where service_id=$1",
          [c.service],
        ),
      );
      const noDeposit = await rpc(
        customers[5],
        "appointment_reschedule_availability",
        { ...rescheduleQuery, appointment_id: secondPending.appointment_id },
        proof,
      );
      const withoutDeposit = await rpc(
        customers[5],
        "booking_command",
        {
          operation: "reschedule",
          request_id: randomUUID(),
          appointment_id: secondPending.appointment_id,
          expected_version: 1,
          service_id: c.service,
          addon_ids: [c.addon],
          staff_id: null,
          starts_at: noDeposit.slots[4].starts_at,
          quote_fingerprint: noDeposit.quote.fingerprint,
          acting_as: "customer",
          owner_attested: false,
        },
        proof,
      );
      const acknowledged = await transition(
        owner,
        withoutDeposit,
        "acknowledge_late_funds",
        {
          attempt_id: old.attempt_id,
          reason: "Late full original amount received",
          received_attested: true,
        },
      );
      d = await detail(owner, secondPending.appointment_id, c.shop);
      assert.equal(d.status, "confirmed");
      assert.equal(d.deposit.current_attempt_id, null);
      assert.equal(d.deposit.attempts[0].settlement, "refund_due");
      assert.equal(d.deposit.attempts[0].received_amount_usd, "20.00");
      await transition(owner, acknowledged, "record_refund", {
        attempt_id: old.attempt_id,
        reason: "Full superseded amount refunded",
        refunded_attested: true,
      });
      checks.push(
        "deposit holds immediately; invalid credit/top-up moves preserve original; confirmed credit retains one immutable attempt and original refundable terms; exact full refund/duplicate denials; superseded late funds are refund-only beside newer no-deposit booking",
      );

      stage = "expiry boundary, duplicate workers and terminal transitions";
      const expired = await historical(
        pending.appointment_id,
        "pending_deposit",
        1440,
        -1,
      );
      const projected = await detail(customers[4], expired.appointment_id);
      assert.equal(projected.status, "cancelled");
      assert.equal(projected.expiry_pending, true);
      await fail(
        () =>
          transition(owner, expired, "confirm_deposit", {
            attempt_id: expired.attempt_id,
            received_attested: true,
          }),
        "PT409",
        "invalid_transition",
      );
      await fixture(async () => {
        const states = (
          await db.query(
            "select maw3ady_private.booking_occupies('confirmed',null,null,clock_timestamp()) confirmed_without_deposit,maw3ady_private.booking_occupies('pending_deposit','pending',null,clock_timestamp()) missing_deadline,maw3ady_private.booking_occupies('pending_deposit','released',clock_timestamp()+interval '1 hour',clock_timestamp()) released,maw3ady_private.booking_occupies('completed','confirmed',clock_timestamp()+interval '1 hour',clock_timestamp()) completed",
          )
        ).rows[0];
        assert.deepEqual(states, {
          confirmed_without_deposit: true,
          missing_deadline: false,
          released: false,
          completed: false,
        });
        const boundary = (
          await db.query(
            "select maw3ady_private.booking_holds(appointment_id,payment_deadline-interval '1 microsecond') before,maw3ady_private.booking_holds(appointment_id,payment_deadline) equal,maw3ady_private.booking_holds(appointment_id,payment_deadline+interval '1 microsecond') after from public.deposit_attempts where id=$1",
            [expired.attempt_id],
          )
        ).rows[0];
        assert.deepEqual(boundary, {
          before: true,
          equal: false,
          after: false,
        });
        const cutoff = (
          await db.query(
            "select maw3ady_private.booking_customer_refundable(true,24,'2026-11-03T09:00:00Z','2026-11-02T08:59:59.999999Z') before,maw3ady_private.booking_customer_refundable(true,24,'2026-11-03T09:00:00Z','2026-11-02T09:00:00Z') equal,maw3ady_private.booking_customer_refundable(true,24,'2026-11-03T09:00:00Z','2026-11-02T09:00:00.000001Z') after,maw3ady_private.booking_customer_refundable(false,24,'2026-11-03T09:00:00Z','2026-11-01T09:00:00Z') nonrefundable",
          )
        ).rows[0];
        assert.deepEqual(cutoff, {
          before: true,
          equal: true,
          after: false,
          nonrefundable: false,
        });
      });
      await db.query(
        "grant maw3ady_booking_job to postgres with inherit true,set true",
      );
      try {
        await primary.query("begin");
        await primary.query("set local statement_timeout='12s'");
        await primary.query("set local role maw3ady_booking_job");
        assert.equal(
          (await primary.query("select maw3ady_private.booking_expire(100) n"))
            .rows[0].n,
          1,
        );
        const duplicate = (async () => {
          await secondary.query("begin");
          await secondary.query("set local statement_timeout='12s'");
          await secondary.query("set local role maw3ady_booking_job");
          try {
            const n = (
              await secondary.query(
                "select maw3ady_private.booking_expire(100) n",
              )
            ).rows[0].n;
            await secondary.query("commit");
            return n;
          } catch (error) {
            await secondary.query("rollback");
            throw error;
          }
        })();
        await observedBlocked(observer, blockingPid);
        await primary.query("commit");
        assert.equal(await duplicate, 0);
      } finally {
        await primary.query("rollback");
        await secondary.query("rollback");
        await db.query("revoke maw3ady_booking_job from postgres");
      }
      const materialized = await detail(owner, expired.appointment_id, c.shop);
      assert.equal(materialized.status, "cancelled");
      assert.equal(materialized.expiry_pending, false);
      assert.equal(materialized.version, 2);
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
        materialized.history.filter((h) => h.operation === "deposit_expired")
          .length,
        1,
      );
      const late = await transition(
        owner,
        materialized,
        "acknowledge_late_funds",
        {
          attempt_id: expired.attempt_id,
          reason: "Late expired hold funds received",
          received_attested: true,
        },
      );
      await transition(owner, late, "record_refund", {
        attempt_id: expired.attempt_id,
        reason: "Expired hold full refund",
        refunded_attested: true,
      });
      const running = await historical(
        pending.appointment_id,
        "confirmed",
        -30,
        -180,
      );
      await fail(
        () => transition(owner, running, "complete"),
        "PT409",
        "invalid_transition",
      );
      const missed = await transition(owner, running, "no_show");
      assert.equal(missed.status, "no_show");
      assert.equal(
        (await detail(owner, running.appointment_id, c.shop)).deposit
          .attempts[0].settlement,
        "forfeited",
      );
      await fail(() => cancel(owner, missed), "PT409", "invalid_transition");
      const past = await historical(
        pending.appointment_id,
        "confirmed",
        -120,
        -180,
      );
      const completed = await transition(owner, past, "complete");
      assert.equal(completed.status, "completed");
      assert.equal(
        (await detail(owner, past.appointment_id, c.shop)).deposit.attempts[0]
          .settlement,
        "applied",
      );
      checks.push(
        "deadline microsecond/equality occupancy, effective expiry before worker, observed duplicate worker race, late-funds completion, no-show and occupied-end completion with terminal denials",
      );
      for (const [minutes, settlement] of [
        [1442, "refund_due"],
        [1438, "forfeited"],
      ]) {
        const funded = await historical(
          pending.appointment_id,
          "confirmed",
          minutes,
          -1,
        );
        const cancelled = await cancel(customers[4], funded, "customer");
        const value = await detail(owner, funded.appointment_id, c.shop);
        assert.equal(value.deposit.current_attempt.refundable, true);
        assert.equal(value.deposit.current_attempt.settlement, settlement);
        if (settlement === "refund_due")
          await transition(owner, cancelled, "record_refund", {
            attempt_id: funded.attempt_id,
            reason: "Actual full cutoff fixture refund",
            refunded_attested: true,
          });
      }
      checks.push(
        "immutable refundable terms use the current appointment start: exact 24-hour cutoff/+1 microsecond predicate and real customer cancellations outside/inside cutoff, followed by actual refund recording",
      );

      stage =
        "shop blocks and retained management after entitlement/publication expiry";
      const shopBlock = await rpc(owner, "booking_customer_block", {
        operation: "shop_block",
        request_id: randomUUID(),
        shop_id: c.shop,
        user_id: customers[5].id,
        expected_version: null,
        reason: "Fictional operational block",
      });
      assert.equal(shopBlock.is_blocked, true);
      const retained = await detail(customers[5], secondPending.appointment_id);
      await fail(
        () =>
          rpc(
            customers[5],
            "appointment_reschedule_availability",
            {
              ...rescheduleQuery,
              appointment_id: retained.appointment_id,
              expected_version: retained.version,
            },
            proof,
          ),
        "PT403",
        "booking_not_allowed",
      );
      assert.equal(
        (await detail(customers[5], retained.appointment_id)).version,
        retained.version,
      );
      await rpc(owner, "booking_customer_block", {
        operation: "shop_unblock",
        request_id: randomUUID(),
        shop_id: c.shop,
        user_id: customers[5].id,
        expected_version: 1,
        reason: "Fictional operational unblock",
      });
      const entitlement = (
        await db.query(
          "select s.created_at::text created_at,b.trial_started_at::text trial_started_at,b.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions b on b.shop_id=s.id where s.id=$1",
          [c.shop],
        )
      ).rows[0];
      await fixture(async () => {
        await db.query(
          "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
          [c.shop],
        );
        await db.query(
          "update public.subscriptions b set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where b.shop_id=s.id and s.id=$1",
          [c.shop],
        );
        await db.query(
          "update public.shop_booking_publication set is_published=false where shop_id=$1",
          [c.shop],
        );
        await db.query(
          "update public.service_booking_configuration set is_bookable_online=false where service_id=$1",
          [c.service],
        );
        await db.query(
          "update public.staff_booking_publication set is_bookable_online=false where shop_id=$1",
          [c.shop],
        );
      });
      await fail(
        () => availability(customers[5], c, date),
        "PT404",
        "unavailable",
      );
      await fail(
        () =>
          rpc(
            customers[6],
            "booking_command",
            { ...blocked, request_id: randomUUID() },
            proof,
          ),
        "PT404",
        "unavailable",
      );
      await fail(
        () =>
          rpc(
            customers[5],
            "booking_command",
            { ...blocked, request_id: randomUUID() },
            proof,
          ),
        "PT403",
        "entitlement_unavailable",
      );
      const retainedQuote = await rpc(
        customers[5],
        "appointment_reschedule_availability",
        {
          ...rescheduleQuery,
          appointment_id: retained.appointment_id,
          expected_version: retained.version,
        },
        proof,
      );
      await fail(
        () =>
          rpc(
            customers[5],
            "appointment_reschedule_availability",
            {
              ...rescheduleQuery,
              appointment_id: retained.appointment_id,
              expected_version: retained.version,
              addon_ids: [],
            },
            proof,
          ),
        "PT403",
        "entitlement_unavailable",
      );
      const retainedMove = await rpc(
        customers[5],
        "booking_command",
        {
          operation: "reschedule",
          request_id: randomUUID(),
          appointment_id: retained.appointment_id,
          expected_version: retained.version,
          service_id: c.service,
          addon_ids: [c.addon],
          staff_id: null,
          starts_at: retainedQuote.slots[0].starts_at,
          quote_fingerprint: retainedQuote.quote.fingerprint,
          acting_as: "customer",
          owner_attested: false,
        },
        proof,
      );
      await cancel(owner, retainedMove);
      await fixture(async () => {
        await db.query("update public.shops set created_at=$2 where id=$1", [
          c.shop,
          entitlement.created_at,
        ]);
        await db.query(
          "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
          [c.shop, entitlement.trial_started_at, entitlement.trial_ends_at],
        );
        await db.query(
          "update public.shop_booking_publication set is_published=true where shop_id=$1",
          [c.shop],
        );
        await db.query(
          "update public.service_booking_configuration set is_bookable_online=true where service_id=$1",
          [c.service],
        );
        await db.query(
          "update public.staff_booking_publication set is_bookable_online=true where shop_id=$1",
          [c.shop],
        );
      });
      checks.push(
        "shop blocks deny new occupation without hiding retained detail; expired/unpublished/private offerings still support constrained same-selection moves and owner cancellation",
      );

      stage = "dual-role customer and owner financial authorization";
      await rpc(owner, "customer_booking_profile_command", {
        request_id: randomUUID(),
        expected_version: null,
        full_name: owner.name,
        phone: "+96170000002",
      });
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,deposit_refundable=false where service_id=$1",
          [c.service],
        ),
      );
      const selfOffer = await availability(owner, c, date);
      for (const acting_as of ["customer", "owner"]) {
        const ownHold = await rpc(
          owner,
          "booking_command",
          create(c, selfOffer.quote, selfOffer.slots[0]),
          proof,
        );
        const asCustomer = await detail(owner, ownHold.appointment_id),
          asOwner = await detail(owner, ownHold.appointment_id, c.shop);
        assert.equal(asCustomer.mode, "customer");
        assert.equal(asOwner.mode, "owner");
        assert(!("resources" in asCustomer));
        const target = asCustomer.deposit.current_attempt_id;
        const funded = await transition(owner, ownHold, "confirm_deposit", {
          attempt_id: target,
          received_attested: true,
        });
        const ended = await cancel(owner, funded, acting_as);
        const outcome = await detail(owner, ownHold.appointment_id, c.shop);
        assert.equal(
          outcome.deposit.attempts[0].settlement,
          acting_as === "customer" ? "forfeited" : "refund_due",
        );
        assert.equal(
          (
            await db.query(
              "select cancellation_reason_code from public.appointments where id=$1",
              [ownHold.appointment_id],
            )
          ).rows[0].cancellation_reason_code,
          acting_as === "customer" ? "customer" : "shop",
        );
        if (acting_as === "owner")
          await transition(owner, ended, "record_refund", {
            attempt_id: target,
            reason: "Self-owned shop cancellation refund",
            refunded_attested: true,
          });
      }
      await fail(
        () => detail(owner, booked.appointment_id),
        "PT404",
        "unavailable",
      );
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requires_deposit=false,deposit_amount_usd=null,deposit_refundable=true where service_id=$1",
          [c.service],
        ),
      );
      checks.push(
        "explicit dual-role context controls private projection and funded cancellation disposition; customer action forfeits nonrefundable credit, shop action records refund due then actual refund",
      );

      stage = "complete retained history and deposit pagination";
      const paged = await context(owner, approver, city, catalog, "pagination");
      await fixture(() =>
        db.query(
          "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=20,payment_deadline_hours=12 where service_id=$1",
          [paged.service],
        ),
      );
      const pageOffer = await availability(customers[7], paged, date);
      let pageBooking = await rpc(
        customers[7],
        "booking_command",
        create(paged, pageOffer.quote, pageOffer.slots[0]),
        proof,
      );
      const originalPageDetail = await detail(
        customers[7],
        pageBooking.appointment_id,
      );
      const firstPageAttempt = originalPageDetail.deposit.current_attempt;
      let lastPageCommand;
      for (let revision = 2; revision <= 53; revision++) {
        lastPageCommand = {
          operation: "reschedule",
          request_id: randomUUID(),
          appointment_id: pageBooking.appointment_id,
          expected_version: pageBooking.version,
          service_id: paged.service,
          addon_ids: [paged.addon],
          staff_id: null,
          starts_at: pageOffer.slots[revision % 2 === 0 ? 4 : 0].starts_at,
          quote_fingerprint: pageOffer.quote.fingerprint,
          acting_as: "customer",
          owner_attested: false,
        };
        pageBooking = await rpc(
          customers[7],
          "booking_command",
          lastPageCommand,
          proof,
        );
      }
      assert.deepEqual(
        await rpc(customers[7], "booking_command", lastPageCommand, proof),
        { ...pageBooking, replayed: true },
      );
      const pageDetail = await detail(
        owner,
        pageBooking.appointment_id,
        paged.shop,
      );
      assert.equal(pageDetail.history.length, 25);
      assert.equal(pageDetail.deposit.attempts.length, 25);
      assert.equal(pageDetail.deposit.current_attempt.revision, 53);
      assert.equal(
        pageDetail.deposit.current_attempt.attempt_id,
        pageDetail.deposit.current_attempt_id,
      );
      assert.equal(
        pageDetail.deposit.earliest_unpaid_deadline,
        firstPageAttempt.payment_deadline,
      );
      for (const [name, first, cursorField] of [
        [
          "booking_appointment_history",
          pageDetail.history,
          "history_next_cursor",
        ],
        [
          "booking_deposit_attempts",
          pageDetail.deposit.attempts,
          "attempts_next_cursor",
        ],
      ]) {
        const values = [...first];
        let cursor =
          cursorField === "history_next_cursor"
            ? pageDetail[cursorField]
            : pageDetail.deposit[cursorField];
        assert(cursor);
        while (cursor !== null) {
          const page = await rpc(owner, name, {
            appointment_id: pageBooking.appointment_id,
            shop_id: paged.shop,
            cursor,
            page_size: 25,
          });
          assert.equal(page.mode, "owner");
          assert(page.items.length <= 25);
          values.push(...page.items);
          cursor = page.next_cursor;
        }
        assert.equal(values.length, 53);
        assert.deepEqual(
          values.map((v) =>
            name === "booking_appointment_history" ? v.version : v.revision,
          ),
          Array.from({ length: 53 }, (_, i) => 53 - i),
        );
        await fail(
          () =>
            rpc(customers[1], name, {
              appointment_id: pageBooking.appointment_id,
              shop_id: null,
              cursor: null,
              page_size: 50,
            }),
          "PT404",
          "unavailable",
        );
        await fail(
          () =>
            rpc(owner, name, {
              appointment_id: pageBooking.appointment_id,
              shop_id: paged.shop,
              cursor: null,
              page_size: 51,
            }),
          "PT400",
          "invalid_request",
        );
      }
      const oldestAcknowledged = await transition(
        owner,
        pageBooking,
        "acknowledge_late_funds",
        {
          attempt_id: firstPageAttempt.attempt_id,
          reason: "Full oldest paged obligation received",
          received_attested: true,
        },
      );
      const oldestRefunded = await transition(
        owner,
        oldestAcknowledged,
        "record_refund",
        {
          attempt_id: firstPageAttempt.attempt_id,
          reason: "Full oldest paged obligation returned",
          refunded_attested: true,
        },
      );
      const afterOldMoney = await detail(
        owner,
        pageBooking.appointment_id,
        paged.shop,
      );
      assert.equal(
        afterOldMoney.deposit.current_attempt_id,
        pageDetail.deposit.current_attempt_id,
      );
      assert.equal(afterOldMoney.status, "pending_deposit");
      stage =
        "complete service menu pagination and bounded retained management";
      const menuTiming = await checkMenuPages({
        db,
        fixture,
        claims,
        owner,
        customer: customers[7],
        c: paged,
        appointment: oldestRefunded,
        onStage: (value) => {
          stage = value;
        },
      });
      if (artifactDir)
        await fs.writeFile(
          path.join(artifactDir, "booking-menu-timings.json"),
          JSON.stringify(menuTiming, null, 2),
        );
      checks.push(
        `53 public/retained offerings remain completely pageable at item and Unicode byte limits (${menuTiming.calls} actual5s reads, worst${menuTiming.maximum_ms}ms); unpublished candidates expose no cursor; a bounded pin failure preserves actual cancellation and deposit management`,
      );
      await cancel(owner, oldestRefunded);
      checks.push(
        "53 actual deposit-bearing revisions remain completely pageable with current attempt and global deadline independent of pages; oldest released attempt supports refund-only money effects, and response-loss move retry is exact",
      );

      stage = "independent booking calendar and DST envelopes";
      const dst = await context(
        owner,
        approver,
        city,
        catalog,
        "calendar-vectors",
      );
      const allDay = Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [i, [["00:00", "24:00"]]]),
      );
      await fixture(async () => {
        await db.query(
          "update public.services set duration_minutes=15,buffer_minutes=0 where id=$1",
          [dst.service],
        );
        await db.query(
          "update public.shop_weekly_hours set days=$2 where shop_id=$1",
          [dst.shop, JSON.stringify(week(allDay))],
        );
        await db.query(
          "update public.staff_weekly_hours set days=$2 where shop_id=$1",
          [dst.shop, JSON.stringify(week(allDay, true))],
        );
      });
      for (const [date, stamp, utcStart, count] of [
        ["2026-03-29", "2026-03-01T00:00:00Z", "2026-03-28T22:00:00Z", 92],
        ["2026-10-24", "2026-10-01T00:00:00Z", "2026-10-23T21:00:00Z", 100],
        ["2026-11-02", "2026-11-01T00:00:00Z", "2026-11-01T22:00:00Z", 96],
      ]) {
        await fixture(async () => {
          await db.query("update public.shops set created_at=$2 where id=$1", [
            dst.shop,
            stamp,
          ]);
          await db.query(
            "update public.subscriptions set trial_started_at=$2,trial_ends_at=$2::timestamptz+interval '720 hours' where shop_id=$1",
            [dst.shop, stamp],
          );
          const value = (
            await db.query(
              "select maw3ady_private.booking_calculate($1,$2,'{}',null,$3,$4,false,null,$5) value",
              [
                dst.shop,
                dst.service,
                date,
                stamp,
                await cal.calendarProof(date),
              ],
            )
          ).rows[0].value;
          // UTC envelopes and arithmetic are independent literals; no application
          // timezone resolver generates expected starts or interval endpoints.
          assert.deepEqual(
            value.slots.map((s) => s.starts_at),
            Array.from({ length: count }, (_, i) =>
              new Date(Date.parse(utcStart) + i * 900000).toISOString(),
            ),
          );
          assert(
            value.slots.every(
              (s) =>
                s.resource_ids.length === 2 &&
                new Set(s.resource_ids).size === 2 &&
                Date.parse(s.occupied_ends_at) - Date.parse(s.starts_at) ===
                  900000,
            ),
          );
        });
      }
      checks.push(
        "independent literal 23/24/25-hour UTC envelopes through complete booking calculator with two resources; synthetic private clocks only, no public clock override",
      );
      await checkResourceCalendar({
        db,
        fixture,
        cal,
        dst,
        owner,
        customer: customers[7],
      });
      checks.push(
        "full calculator distinguishes first/second/both fold appointment staff and resource occupancy, preserves the second fold for a first-fold outage, rejects gap bridging and resource buffer-only overlap, and accepts both exact half-open boundaries",
      );
      checks.push(
        "private-clock calculator literals cover inclusive60-minute notice/+1 microsecond, inclusive local date+30 versus+31, and full12-hour payment deadline strictly before the first offered start",
      );
      checks.push(...(await runReadScopeCases(concurrentHarness)));
      checks.push(...(await runRevisionCases(concurrentHarness)));
      stage = "maximum complete calculation load and overflow bounds";
      const load = await checkCalculationLoad({
        db,
        fixture,
        claims,
        owner,
        customer: customers[7],
        cal,
        dst,
        onStage: (value) => {
          stage = value;
        },
      });
      if (artifactDir)
        await fs.writeFile(
          path.join(artifactDir, "booking-load-timings.json"),
          JSON.stringify(load, null, 2),
        );
      checks.push(
        `complete 25-hour/100-start calculation with 50 staff,100 resources,1000 exceptions,10000 allocation rows passed the real 5s SQL deadline (${load.max_load_ms}ms); each +1 bound rejects; ordinary future outage with2500 historical heads passed10s (${load.ordinary_guard_ms}ms); all synthetic state rolls back`,
      );
      checks.push(...(await checkStaffRanking(concurrentHarness)));
      checks.push(...(await runBoundsCases(concurrentHarness)));
    }
    assert.equal(
      checks.length,
      32,
      "The complete pre-race acceptance prefix has32 groups",
    );
    await closePhaseClients();
    stage = "C10/C11/C14 race connection setup";
    checks.push(...(await runRaces(concurrentHarness)));
    await closePhaseClients();
    stage = "C13/C14/C15 lifecycle setup";
    checks.push(...(await runLifecycleCases(concurrentHarness)));
    await closePhaseClients();
    stage = "C06/C12 authority connection setup";
    checks.push(...(await runAuthorityCases(concurrentHarness)));
    await closePhaseClients();

    stage = "atomic history, audit and notification intent";
    if (completedPrefix) {
      const current = await availability(customers[0], c, date);
      assert(current.slots.length > 0);
      const anchor = await rpc(
        customers[0],
        "booking_command",
        create(c, current.quote, current.slots[0]),
        proof,
      );
      assert.equal(anchor.status, "confirmed");
      await cancel(owner, anchor);
    }
    const counts = (
      await db.query(
        "select (select count(*)::int from public.appointment_history h where h.shop_id=$1) history,(select count(*)::int from maw3ady_private.booking_audit h where h.shop_id=$1) audit,(select count(distinct event_id)::int from maw3ady_private.booking_notification_intents h where h.shop_id=$1) notification_events",
        [c.shop],
      )
    ).rows[0];
    assert(counts.history > 0, "Atomic effects are checked on a real booking");
    assert.equal(counts.history, counts.audit);
    assert.equal(counts.history, counts.notification_events);
    checks.push(
      "each committed revision/transition has one immutable history event, audit row and atomic notification intent",
    );
    return checks;
  } catch (error) {
    if (artifactDir)
      await fs.writeFile(
        path.join(artifactDir, "booking-db-first-failure.json"),
        JSON.stringify(
          {
            stage,
            checks,
            reused_prefix_count: completedPrefix?.length ?? 0,
            completed_race_cases: raceProgress,
            error: {
              ...sqlError(error),
              booking_load: error.bookingLoad ?? null,
              booking_menu: error.bookingMenu ?? null,
              booking_race: error.bookingRace ?? null,
              booking_rollback: error.bookingRollback ?? null,
            },
          },
          null,
          2,
        ),
      );
    throw error;
  } finally {
    await close();
  }
}
