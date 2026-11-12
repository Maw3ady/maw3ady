// Complete paging and optional-projection failure use rollback-only fixtures.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
export async function checkMenuPages({
  db,
  fixture,
  claims,
  owner,
  customer,
  c,
  appointment,
  onStage = () => {},
}) {
  let phase = "fixture setup";
  const timings = [];
  const profiles = [];
  function mark(value) {
    phase = value;
    onStage(`menu pagination: ${value}`);
  }
  await fixture(async () => {
    await db.query("savepoint booking_menu_fixture");
    try {
      async function call(actor, name, input) {
        assert(/^[a-z_]+$/.test(name));
        await db.query("savepoint booking_menu_read");
        const began = performance.now();
        try {
          await db.query("select set_config('request.jwt.claims',$1,true)", [
            JSON.stringify(actor ? claims(actor) : {}),
          ]);
          await db.query(
            actor ? "set local role authenticated" : "set local role anon",
          );
          await db.query("set local statement_timeout='5s'");
          const result = (
            await db.query(`select public.${name}($1) value`, [
              JSON.stringify(input),
            ])
          ).rows[0].value;
          timings.push({
            phase,
            rpc: name,
            elapsed_ms: Math.round(performance.now() - began),
          });
          return result;
        } catch (error) {
          error.bookingMenu = {
            phase,
            rpc: name,
            elapsed_ms: Math.round(performance.now() - began),
            completed: timings.slice(-100),
            profiles,
          };
          throw error;
        } finally {
          await db.query("rollback to savepoint booking_menu_read");
          await db.query("release savepoint booking_menu_read");
        }
      }
      async function profile(label, sql, values) {
        mark(`bounded EXPLAIN ANALYZE: ${label}`);
        await db.query("savepoint booking_menu_profile");
        const began = performance.now();
        try {
          await db.query("select set_config('request.jwt.claims','{}',true)");
          await db.query("set local role maw3ady_booking_read");
          await db.query("set local statement_timeout='5s'");
          const plan = (
            await db.query(
              `explain(analyze,buffers,format json) ${sql}`,
              values,
            )
          ).rows[0]["QUERY PLAN"][0];
          const nodes = [];
          function collect(node) {
            nodes.push(
              Object.fromEntries(
                [
                  "Node Type",
                  "Relation Name",
                  "Actual Rows",
                  "Actual Loops",
                  "Actual Total Time",
                  "Rows Removed by Filter",
                  "Rows Removed by Join Filter",
                  "Shared Hit Blocks",
                  "Shared Read Blocks",
                ]
                  .filter((k) => node[k] !== undefined)
                  .map((k) => [k, node[k]]),
              ),
            );
            for (const child of node.Plans ?? []) collect(child);
          }
          collect(plan.Plan);
          profiles.push({
            label,
            planning_ms: plan["Planning Time"],
            execution_ms: plan["Execution Time"],
            nodes: nodes.slice(0, 100),
          });
        } catch (error) {
          error.bookingMenu = {
            phase,
            rpc: "EXPLAIN ANALYZE",
            elapsed_ms: Math.round(performance.now() - began),
            completed: timings.slice(-100),
            profiles,
          };
          throw error;
        } finally {
          await db.query("rollback to savepoint booking_menu_profile");
          await db.query("release savepoint booking_menu_profile");
        }
      }
      const services = [
        c.service,
        ...Array.from({ length: 52 }, () => randomUUID()),
      ];
      await db.query(
        "insert into public.services(id,shop_id,category,name,price_usd,duration_minutes,buffer_minutes,is_active,display_order,created_by,updated_by,created_at,updated_at) select id,$2,'barber','Fictional menu service '||ordinality,50,30,15,true,ordinality,$3,$3,clock_timestamp(),clock_timestamp() from unnest($1::uuid[]) with ordinality s(id,ordinality)",
        [services.slice(1), c.shop, owner.id],
      );
      await db.query(
        "insert into public.service_booking_configuration(service_id,shop_id,version,is_bookable_online,requirements_configured,addons_configured,requires_deposit,updated_at,updated_by) select id,$2,1,true,true,true,false,clock_timestamp(),$3 from unnest($1::uuid[]) id",
        [services.slice(1), c.shop, owner.id],
      );
      await db.query(
        "insert into public.service_resource_requirements(shop_id,service_id,resource_type,quantity) select $2,id,'equipment',2 from unnest($1::uuid[]) id",
        [services.slice(1), c.shop],
      );
      await db.query(
        "insert into public.staff_services(staff_id,shop_id,service_id) select $2,$3,id from unnest($1::uuid[]) id",
        [services.slice(1), c.staff[0], c.shop],
      );
      const profileInput = {
        city_slug: (
          await db.query("select city_slug from public.shops where id=$1", [
            c.shop,
          ])
        ).rows[0].city_slug,
        shop_slug: c.slug,
      };
      mark("53 services, plain first page");
      const plain = await call(
        null,
        "public_shop_booking_profile",
        profileInput,
      );
      assert.equal(plain.services.length, 25);
      assert(plain.services_next_cursor);
      const ids = plain.services.map((s) => s.service_id);
      let cursor = plain.services_next_cursor;
      while (cursor !== null) {
        mark(`53 services, plain continuation after ${ids.length}`);
        const page = await call(null, "public_booking_services", {
          shop_id: c.shop,
          cursor,
          page_size: 25,
        });
        assert(page.services.length <= 25);
        ids.push(...page.services.map((s) => s.service_id));
        cursor = page.next_cursor;
      }
      assert.deepEqual(new Set(ids), new Set(services));
      assert.equal(ids.length, 53);
      // A current appointment service remains pinned even when a replacement
      // page is elsewhere in the catalog.
      mark("plain retained detail and protected continuation");
      let d = await call(owner, "booking_appointment_detail", {
        appointment_id: appointment.appointment_id,
        shop_id: c.shop,
      });
      assert.equal(d.offering_options.selected_service.service_id, c.service);
      assert.equal(d.offering_options.page_loaded, false);
      assert.deepEqual(d.offering_options.services, []);
      const protectedPage = await call(
        customer,
        "appointment_booking_services",
        {
          appointment_id: appointment.appointment_id,
          shop_id: null,
          cursor: plain.services_next_cursor,
          page_size: 25,
        },
      );
      assert.equal(protectedPage.mode, "customer");
      assert.equal(protectedPage.services.length, 25);
      // Large descriptions force byte-based continuation before the requested
      // item count, with no truncation or duplicated/lost service.
      const extras = [
          c.addon,
          ...Array.from({ length: 99 }, () => randomUUID()),
        ],
        description = "\u{1f4a0}".repeat(1000);
      assert.equal([...description].length, 1000);
      assert.equal(Buffer.byteLength(description), 4000);
      await db.query("update public.addons set description=$2 where id=$1", [
        c.addon,
        description,
      ]);
      await db.query(
        "insert into public.addons(id,shop_id,name,description,display_order,price_usd,duration_minutes,version,is_active,created_by,updated_by,created_at,updated_at) select id,$2,'Fictional large-menu extra '||ordinality,$3,ordinality,0,0,1,true,$4,$4,clock_timestamp(),clock_timestamp() from unnest($1::uuid[]) with ordinality e(id,ordinality)",
        [extras.slice(1), c.shop, description, owner.id],
      );
      await db.query(
        "insert into public.service_addons(shop_id,service_id,addon_id) select $1,s,e from unnest($2::uuid[]) s cross join unnest($3::uuid[]) e on conflict do nothing",
        [c.shop, services, extras],
      );
      await profile(
        "previous addon join at100 compatible rows",
        "select coalesce(jsonb_agg(jsonb_build_object('addon_id',a.id,'name',a.name,'description',a.description,'price_usd',maw3ady_private.booking_money(a.price_usd),'duration_minutes',a.duration_minutes) order by a.display_order,a.id),'[]') from (select a.id,a.name,a.description,a.price_usd,a.duration_minutes,a.display_order from public.addons a join public.service_addons l on l.addon_id=a.id and l.shop_id=a.shop_id where l.shop_id=$1 and l.service_id=$2 and a.is_active and a.archived_at is null order by a.display_order,a.id limit 101) a",
        [c.shop, c.service],
      );
      await profile(
        "compatibility IDs only",
        "select addon_id from public.service_addons where shop_id=$1 and service_id=$2 order by addon_id limit 101",
        [c.shop, c.service],
      );
      await profile(
        "bounded addon projection preload",
        "select a.id,a.display_order,jsonb_build_object('addon_id',a.id,'name',a.name,'description',a.description,'price_usd',maw3ady_private.booking_money(a.price_usd),'duration_minutes',a.duration_minutes) value from public.addons a where a.shop_id=$1 and a.id=any($2::uuid[]) and a.is_active and a.archived_at is null",
        [c.shop, extras],
      );
      mark("53 services each100 maximum-Unicode addons, first page");
      const large = await call(
        null,
        "public_shop_booking_profile",
        profileInput,
      );
      assert(large.services.length > 0 && large.services.length < 25);
      assert(large.services_next_cursor);
      assert(Buffer.byteLength(JSON.stringify(large)) <= 1048576);
      const largeIds = large.services.map((s) => s.service_id);
      cursor = large.services_next_cursor;
      while (cursor !== null) {
        mark(`maximum-Unicode continuation after ${largeIds.length}`);
        const page = await call(null, "public_booking_services", {
          shop_id: c.shop,
          cursor,
          page_size: 25,
        });
        assert(Buffer.byteLength(JSON.stringify(page)) <= 1048576);
        largeIds.push(...page.services.map((s) => s.service_id));
        cursor = page.next_cursor;
      }
      assert.deepEqual(new Set(largeIds), new Set(services));
      assert.equal(largeIds.length, 53);
      mark("maximum-Unicode retained detail pin");
      d = await call(owner, "booking_appointment_detail", {
        appointment_id: appointment.appointment_id,
        shop_id: c.shop,
      });
      assert(Buffer.byteLength(JSON.stringify(d)) <= 1048576);
      assert.equal(d.offering_options.selected_service.addons.length, 100);
      await db.query("savepoint booking_retired_geography");
      mark("retired geography retains protected management");
      try {
        await db.query(
          "update public.geography_localities set active=false where id=(select city_id from public.shops where id=$1)",
          [c.shop],
        );
        for (const [actor, shop] of [
          [owner, c.shop],
          [customer, null],
        ]) {
          const retained = await call(actor, "booking_appointment_detail", {
            appointment_id: appointment.appointment_id,
            shop_id: shop,
          });
          assert(retained.actions.includes("cancel"));
          assert(!retained.actions.includes("reschedule"));
          assert.equal(retained.offering_options.selected_service, null);
          if (actor === owner)
            assert(retained.actions.includes("confirm_deposit"));
          let error;
          try {
            await call(actor, "appointment_booking_services", {
              appointment_id: appointment.appointment_id,
              shop_id: shop,
              cursor: null,
              page_size: 25,
            });
          } catch (caught) {
            error = caught;
          }
          assert.equal(error?.code, "PT404");
          assert.equal(error?.message, "unavailable");
        }
        const cancelled = await call(customer, "booking_command", {
          operation: "cancel",
          acting_as: "customer",
          request_id: randomUUID(),
          appointment_id: appointment.appointment_id,
          expected_version: appointment.version,
          reason: null,
        });
        assert.equal(cancelled.status, "cancelled");
      } finally {
        await db.query("rollback to savepoint booking_retired_geography");
        await db.query("release savepoint booking_retired_geography");
      }
      // All unpublished candidates produce a complete empty
      // public page, never a cursor derived from one of their private IDs.
      mark("all unpublished, no public cursor");
      await db.query(
        "update public.service_booking_configuration set is_bookable_online=false where shop_id=$1",
        [c.shop],
      );
      const hidden = await call(null, "public_booking_services", {
        shop_id: c.shop,
        cursor: null,
        page_size: 25,
      });
      assert.deepEqual(hidden.services, []);
      assert.equal(hidden.next_cursor, null);
      assert.equal(
        (await call(null, "public_shop_booking_profile", profileInput))
          .services_next_cursor,
        null,
      );
      await db.query(
        "update public.service_booking_configuration set is_bookable_online=true where shop_id=$1",
        [c.shop],
      );
      // A technical bound in the optional current-offering pin cannot strand
      // cancellation, status or deposit management for the existing appointment.
      mark("51-staff optional pin failure retains actual management");
      const overStaff = Array.from({ length: 49 }, () => randomUUID());
      await db.query(
        "insert into public.staff(id,shop_id,name,is_active,created_by,updated_by,created_at,updated_at) select id,$2,'Fictional bound person '||ordinality,true,$3,$3,clock_timestamp(),clock_timestamp() from unnest($1::uuid[]) with ordinality p(id,ordinality)",
        [overStaff, c.shop, owner.id],
      );
      await db.query(
        "insert into public.staff_services(staff_id,shop_id,service_id) select id,$2,$3 from unnest($1::uuid[]) id",
        [overStaff, c.shop, c.service],
      );
      d = await call(owner, "booking_appointment_detail", {
        appointment_id: appointment.appointment_id,
        shop_id: c.shop,
      });
      assert.equal(d.offering_options.selected_service, null);
      assert.equal(
        d.offering_options.unavailable_reason,
        "calculation_limit_exceeded",
      );
      assert(d.actions.includes("cancel"));
      assert(d.actions.includes("confirm_deposit"));
      const cancelled = await call(owner, "booking_command", {
        operation: "cancel",
        acting_as: "owner",
        request_id: randomUUID(),
        appointment_id: appointment.appointment_id,
        expected_version: appointment.version,
        reason: "Fictional bounded menu cancellation",
      });
      assert.equal(cancelled.status, "cancelled");
    } catch (error) {
      error.bookingMenu ??= { phase, completed: timings.slice(-100), profiles };
      throw error;
    } finally {
      await db.query("rollback to savepoint booking_menu_fixture");
      await db.query("release savepoint booking_menu_fixture");
    }
  });
  return {
    calls: timings.length,
    maximum_ms: Math.max(...timings.map((t) => t.elapsed_ms)),
    timings,
    profiles,
  };
}
