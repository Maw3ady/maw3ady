// The guarded caller supplies the isolated connection; this module owns no runtime.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { week } from "../availability/vectors.mjs";

// A synthetic bounded-state fixture, deliberately separate from command/lifecycle
// evidence. All rows and role/timeout settings roll back, including on timeout.
export async function checkCalculationLoad({
  db,
  fixture,
  claims,
  owner,
  customer,
  cal,
  dst,
  onStage = () => {},
}) {
  const date = "2026-10-24",
    stamp = "2026-10-01T00:00:00Z",
    start = "2026-10-23T21:00:00Z";
  const proof = await cal.calendarProof(date);
  let elapsed;
  let phase = "setup",
    phaseStart = performance.now(),
    guardElapsed;
  const timings = [];
  function mark(value) {
    timings.push({
      phase,
      elapsed_ms: Math.round(performance.now() - phaseStart),
    });
    phase = value;
    phaseStart = performance.now();
    onStage(`maximum load: ${value}`);
  }
  await fixture(async () => {
    await db.query("savepoint booking_load_fixture");
    try {
      mark("shop and staff/resource source setup");
      await db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(owner)),
      ]);
      await db.query("update public.shops set created_at=$2 where id=$1", [
        dst.shop,
        stamp,
      ]);
      await db.query(
        "update public.subscriptions set trial_started_at=$2,trial_ends_at=$2::timestamptz+interval '720 hours' where shop_id=$1",
        [dst.shop, stamp],
      );
      await db.query(
        "update public.services set duration_minutes=15,buffer_minutes=0 where id=$1",
        [dst.service],
      );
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
      const people = [
        ...dst.staff,
        ...Array.from({ length: 48 }, () => randomUUID()),
      ];
      const resources = [
        ...dst.resources,
        ...Array.from({ length: 98 }, () => randomUUID()),
      ];
      await db.query(
        "insert into public.staff(id,shop_id,name,display_order,is_active,created_by,updated_by,created_at,updated_at) select id,$2,'Fictional load person '||ordinality,0,true,$3,$3,$4,$4 from unnest($1::uuid[]) with ordinality s(id,ordinality)",
        [people.slice(2), dst.shop, owner.id, stamp],
      );
      await db.query(
        "insert into public.staff_services(staff_id,shop_id,service_id) select id,$2,$3 from unnest($1::uuid[]) id",
        [people.slice(2), dst.shop, dst.service],
      );
      await db.query(
        "insert into public.staff_booking_publication(staff_id,shop_id,version,is_bookable_online,updated_at,updated_by) select id,$2,1,true,$3,$4 from unnest($1::uuid[]) id",
        [people.slice(2), dst.shop, stamp, owner.id],
      );
      await db.query(
        "insert into public.staff_weekly_hours(staff_id,shop_id,version,timezone,days,updated_at,updated_by) select id,$2,1,'Asia/Beirut',$3,$4,$5 from unnest($1::uuid[]) id",
        [
          people.slice(2),
          dst.shop,
          JSON.stringify(week(allDay, true)),
          stamp,
          owner.id,
        ],
      );
      await db.query(
        "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) select id,$2,'equipment','Fictional load unit '||ordinality,ordinality+2,1,true,$3,$3,$4,$4 from unnest($1::uuid[]) with ordinality r(id,ordinality)",
        [resources.slice(2), dst.shop, owner.id, stamp],
      );
      const customerId = (
        await db.query("select id from public.customers where user_id=$1", [
          customer.id,
        ])
      ).rows[0].id;
      await db.query(
        "insert into public.shop_customers(shop_id,customer_id,created_at) values($1,$2,$3) on conflict do nothing",
        [dst.shop, customerId, stamp],
      );
      // Twenty-five occupied staff each use four different units per fifteen
      // minutes across the 100-start fold day. Another 25 staff are free, forcing
      // resource evaluation rather than short-circuiting on staff occupancy.
      mark("2500 heads and10000 allocation rows setup");
      await db.query(
        "create temporary table booking_load_rows on commit drop as select gen_random_uuid() id,i%25 person,i/25 slot from generate_series(0,2499) i",
      );
      await db.query(
        "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at) select id,$1,$2,1,1,'confirmed',$3,$4,$4 from booking_load_rows",
        [dst.shop, customerId, customer.id, stamp],
      );
      await db.query(
        "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,requested_staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,customer_notes,created_by,created_at) select id,$1,1,$2,($3::uuid[])[person+1],null,$4::timestamptz+slot*interval '15 minutes',$4::timestamptz+(slot+1)*interval '15 minutes',$4::timestamptz+(slot+1)*interval '15 minutes',50,jsonb_build_object('synthetic_load_fixture',true),null,$5,$6 from booking_load_rows",
        [dst.shop, dst.service, people, start, customer.id, stamp],
      );
      await db.query(
        "insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version) select l.id,$1,1,r.id,r.resource_type,r.name,r.version from booking_load_rows l cross join generate_series(1,4) q join public.resources r on r.id=($2::uuid[])[l.person*4+q]",
        [dst.shop, resources],
      );
      // Each resource has ten distinct one-minute exceptions after the booked
      // day, inside the calculator's next-day occupied-interval envelope.
      mark("1000 historical exceptions with guards enabled");
      await db.query(
        "insert into public.resource_unavailability(id,shop_id,resource_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at) select gen_random_uuid(),$1,($2::uuid[])[i%100+1],1,'Asia/Beirut',jsonb_build_object('kind','timed','start_local',to_char(t at time zone 'Asia/Beirut','YYYY-MM-DD\"T\"HH24:MI'),'end_local',to_char((t+interval '1 minute') at time zone 'Asia/Beirut','YYYY-MM-DD\"T\"HH24:MI'),'start_offset','+02:00','end_offset','+02:00','reason','Fictional load exception'),t,t+interval '1 minute','+02:00','+02:00',$3,$3,$4,$4 from (select i,'2026-10-25T01:00:00Z'::timestamptz+(i/100)*interval '1 minute' t from generate_series(0,999) i) p",
        [dst.shop, resources, owner.id, stamp],
      );
      assert.deepEqual(
        (
          await db.query(
            "select (select count(*)::int from public.staff where shop_id=$1 and is_active) staff,(select count(*)::int from public.resources where shop_id=$1 and is_active) resources,(select count(*)::int from public.resource_unavailability where shop_id=$1 and cancelled_at is null) exceptions,(select count(*)::int from public.appointment_resources where shop_id=$1) allocations",
            [dst.shop],
          )
        ).rows[0],
        { staff: 50, resources: 100, exceptions: 1000, allocations: 10000 },
      );
      async function read(expectedError) {
        await db.query("savepoint booking_load_read");
        const began = performance.now();
        let value, error;
        try {
          await db.query("set local role maw3ady_booking_read");
          await db.query("set local statement_timeout='5s'");
          value = (
            await db.query(
              "select maw3ady_private.booking_calculate($1,$2,'{}',null,$3,$4,false,null,$5) value",
              [dst.shop, dst.service, date, stamp, proof],
            )
          ).rows[0].value;
        } catch (caught) {
          error = caught;
        } finally {
          await db.query("rollback to savepoint booking_load_read");
          await db.query("release savepoint booking_load_read");
        }
        const duration = performance.now() - began;
        if (error)
          error.bookingLoad = {
            phase,
            expected_bound_rejection: Boolean(expectedError),
            elapsed_ms: Math.round(duration),
            staff: 50,
            resources: 100,
            exceptions: 1000,
            allocations: 10000,
            completed: timings,
          };
        if (expectedError) {
          assert(error);
          if (
            error.code !== "PT422" ||
            error.message !== "calculation_limit_exceeded"
          )
            throw error;
          assert.equal(error.code, "PT422");
          assert.equal(error.message, "calculation_limit_exceeded");
        } else {
          if (error) throw error;
          assert.deepEqual(value.slots, []);
          assert(duration < 5000);
        }
        return duration;
      }
      mark("exact maximum complete read under5s");
      elapsed = await read();
      async function overflow(name, setup) {
        await db.query("savepoint booking_load_overflow");
        try {
          mark(`${name} overflow setup`);
          await setup();
          mark(`${name} overflow rejection under5s`);
          await read(true);
        } finally {
          await db.query("rollback to savepoint booking_load_overflow");
          await db.query("release savepoint booking_load_overflow");
        }
      }
      await overflow("staff51", async () => {
        const id = randomUUID();
        await db.query(
          "insert into public.staff(id,shop_id,name,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'Fictional overflow person',true,$3,$3,$4,$4)",
          [id, dst.shop, owner.id, stamp],
        );
        await db.query(
          "insert into public.staff_services(staff_id,shop_id,service_id) values($1,$2,$3)",
          [id, dst.shop, dst.service],
        );
        await db.query(
          "insert into public.staff_booking_publication(staff_id,shop_id,version,is_bookable_online,updated_at,updated_by) values($1,$2,1,true,$3,$4)",
          [id, dst.shop, stamp, owner.id],
        );
      });
      await overflow("resources101", () =>
        db.query(
          "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'equipment','Fictional overflow unit',100,1,true,$3,$3,$4,$4)",
          [randomUUID(), dst.shop, owner.id, stamp],
        ),
      );
      await overflow("exceptions1001", () =>
        db.query(
          "insert into public.resource_unavailability(id,shop_id,resource_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at) values($1,$2,$3,1,'Asia/Beirut',$4,'2026-10-25T01:11:00Z','2026-10-25T01:12:00Z','+02:00','+02:00',$5,$5,$6,$6)",
          [
            randomUUID(),
            dst.shop,
            resources[0],
            JSON.stringify({
              kind: "timed",
              start_local: "2026-10-25T03:11",
              end_local: "2026-10-25T03:12",
              start_offset: "+02:00",
              end_offset: "+02:00",
              reason: "Fictional overflow exception",
            }),
            owner.id,
            stamp,
          ],
        ),
      );
      await overflow("allocations10001", async () => {
        const id = randomUUID();
        await db.query(
          "insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at) values($1,$2,$3,1,1,'confirmed',$4,$5,$5)",
          [id, dst.shop, customerId, customer.id, stamp],
        );
        await db.query(
          "insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,starts_at,treatment_ends_at,occupied_ends_at,total_amount_usd,snapshot,created_by,created_at) values($1,$2,1,$3,$4,'2026-10-24T22:15:00Z','2026-10-24T22:30:00Z','2026-10-24T22:30:00Z',50,'{\"synthetic_load_fixture\":true}',$5,$6)",
          [id, dst.shop, dst.service, people[0], customer.id, stamp],
        );
        await db.query(
          "insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version) values($1,$2,1,$3,'equipment','Fictional overflow allocation',1)",
          [id, dst.shop, resources[0]],
        );
      });
      mark("ordinary future outage after2500 historical heads under10s");
      await db.query("savepoint booking_load_writer");
      try {
        // A separate current-time operator fixture proves the guard can process
        // one legitimate future edit with large retained history. No timestamps
        // or allocations on the historical appointment facts are rewritten.
        await db.query(
          "update public.shops set created_at=clock_timestamp()-interval '1 hour' where id=$1",
          [dst.shop],
        );
        await db.query(
          "update public.subscriptions b set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where b.shop_id=s.id and s.id=$1",
          [dst.shop],
        );
        const future = (
          await db.query(
            "select to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+1,'YYYY-MM-DD') as local_date",
          )
        ).rows[0].local_date;
        const offset = cal
          .calendarMinutes(future)
          .find((m) => m.wall.slice(11, 16) === "09:00")
          .wall.slice(16);
        const command = {
          operation: "create_unavailability",
          request_id: randomUUID(),
          shop_id: dst.shop,
          resource_id: resources[0],
          fields: {
            kind: "timed",
            start_local: `${future}T09:00`,
            end_local: `${future}T09:01`,
            start_offset: offset,
            end_offset: offset,
            reason: "Fictional bounded historical-load guard",
          },
        };
        await db.query("set local statement_timeout='10s'");
        await db.query("set local role authenticated");
        const began = performance.now();
        const result = (
          await db.query(
            "select public.mutate_owner_booking_catalog($1) value",
            [JSON.stringify(command)],
          )
        ).rows[0].value;
        guardElapsed = performance.now() - began;
        assert.equal(result.version, 1);
        assert.equal(result.replayed, false);
        assert(guardElapsed < 10000);
      } finally {
        await db.query("rollback to savepoint booking_load_writer");
        await db.query("release savepoint booking_load_writer");
      }
      mark("complete");
    } catch (error) {
      error.bookingLoad ??= {
        phase,
        elapsed_ms: Math.round(performance.now() - phaseStart),
        completed: timings,
      };
      throw error;
    } finally {
      await db.query("rollback to savepoint booking_load_fixture");
      await db.query("release savepoint booking_load_fixture");
    }
  });
  return {
    max_load_ms: Math.round(elapsed),
    ordinary_guard_ms: Math.round(guardElapsed),
    timings,
  };
}
