import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { openFixtures } from "../booking/database.mjs";

// Predicate fixtures only. The parent guarded runner owns the disposable target;
// genuine provider-session/browser evidence is deliberately a separate lane.
export async function run({ connect, artifactDir }) {
  const f = await openFixtures({ connect }),
    checks = [];
  let stage = "catalog security metadata";
  let fixtureShop;
  try {
    const role = (
      await f.db.query(
        "select rolcanlogin,rolsuper,rolinherit,rolbypassrls,rolcreatedb,rolcreaterole from pg_roles where rolname='maw3ady_booking_catalog'",
      )
    ).rows[0];
    assert(role && Object.values(role).every((v) => v === false));
    for (const rel of [
      "public.resources",
      "public.addons",
      "public.resource_unavailability",
      "public.service_booking_configuration",
      "public.service_resource_requirements",
      "public.service_addons",
      "public.shop_booking_publication",
      "public.staff_booking_publication",
      "maw3ady_private.booking_catalog_history",
      "maw3ady_private.booking_catalog_mutations",
      "maw3ady_private.booking_catalog_history_addons",
      "maw3ady_private.booking_catalog_history_requirements",
    ]) {
      const flags = (
        await f.db.query(
          "select relrowsecurity,relforcerowsecurity from pg_class where oid=$1::regclass",
          [rel],
        )
      ).rows[0];
      assert(flags.relrowsecurity && flags.relforcerowsecurity);
      for (const actor of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await f.db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') value",
              [actor, rel],
            )
          ).rows[0].value,
          false,
        );
    }
    checks.push(
      "catalog capability nonlogin/noninherit/no-bypass; every current/history table forced RLS and raw client/service denials",
    );
    stage = "fictional catalog fixture";
    const owner = await f.actor("Fictional Catalog Owner"),
      foreignOwner = await f.actor("Fictional Other Catalog Owner"),
      manager = await f.actor("Fictional Catalog Manager"),
      unverified = await f.actor("Fictional Unverified Catalog Owner", false),
      admin = await f.actor("Fictional Catalog Approval");
    const approver = {
      user: admin.id,
      id: (
        await f.db.query(
          "insert into public.admin_users(user_id,role) values($1,'owner') returning id",
          [admin.id],
        )
      ).rows[0].id,
    };
    const catalog = `fictional-catalog-${randomUUID()}`,
      city = randomUUID(),
      citySlug = `fictional-catalog-${randomUUID().slice(0, 8)}`;
    await f.fixture(async () => {
      await f.db.query(
        "insert into public.geography_catalog_versions(id,source_description,active) values($1,'Fictional catalog acceptance',true)",
        [catalog],
      );
      await f.db.query(
        "insert into public.geography_localities(id,catalog_version,display_name,governorate,city_slug,active) values($1,$2,'Fictional Catalog Town','beirut',$3,true)",
        [city, catalog, citySlug],
      );
    });
    const c = await f.context(owner, approver, city, catalog, "catalog"),
      foreign = await f.context(
        foreignOwner,
        approver,
        city,
        catalog,
        "foreign-catalog",
      );
    fixtureShop = c.shop;
    await f.fixture(() =>
      f.db.query(
        "insert into public.shop_members(shop_id,user_id,role,accepted_at) values($1,$2,'manager',clock_timestamp())",
        [c.shop, manager.id],
      ),
    );
    const command = (operation, more = {}) => ({
      operation,
      shop_id: c.shop,
      request_id: randomUUID(),
      ...more,
    });
    const mutate = (input, user = owner, client) =>
      f.rpc(user, "mutate_owner_booking_catalog", input, undefined, client);
    const read = (kind, target) =>
      f.rpc(owner, "owner_booking_catalog", {
        shop_id: c.shop,
        kind,
        ...(target ? { target_id: target } : {}),
      });
    const settings = (service_id = c.service) =>
      f.rpc(owner, "owner_booking_settings", { shop_id: c.shop, service_id });
    const configFields = (head) => {
      const fields = { ...head };
      delete fields.service_id;
      delete fields.version;
      return fields;
    };
    for (const denied of [foreignOwner, manager])
      await f.fail(
        () =>
          f.rpc(denied, "owner_booking_catalog", {
            shop_id: c.shop,
            kind: "resource",
          }),
        "PT404",
        "catalog_unavailable",
      );
    await f.fail(
      () =>
        f.rpc(unverified, "owner_booking_catalog", {
          shop_id: c.shop,
          kind: "resource",
        }),
      "PT403",
      "not_authorized",
    );
    await f.fail(
      () => read("resource", foreign.resources[0]),
      "PT404",
      "catalog_unavailable",
    );
    await f.fail(
      () =>
        mutate(
          command("create_resource", {
            fields: {
              name: "Private room",
              description: null,
              display_order: 0,
              resource_type: "room",
            },
            actor_user_id: foreignOwner.id,
          }),
        ),
      "PT400",
      "invalid_catalog_request",
    );
    checks.push(
      "cross-shop detail, foreign owner, manager, unverified and protected-field denials",
    );

    stage = "catalog lifecycle, immutable histories and exact retries";
    const initial = command("create_resource", {
      fields: {
        name: "  Private room  ",
        description: null,
        display_order: 5,
        resource_type: "room",
      },
    });
    const created = await mutate(initial);
    assert.equal(created.version, 1);
    assert.equal(
      (await read("resource", created.entity_id)).items[0].is_active,
      false,
    );
    assert.deepEqual(
      await mutate({
        ...initial,
        fields: { ...initial.fields, name: "Private room" },
      }),
      { ...created, replayed: true },
    );
    await f.fail(
      () =>
        mutate({
          ...initial,
          fields: { ...initial.fields, name: "Different room" },
        }),
      "PT409",
      "catalog_key_reused",
    );
    const update = command("update_resource", {
      target_id: created.entity_id,
      expected_version: 1,
      fields: { name: "Quiet room", description: null, display_order: 5 },
    });
    const updated = await mutate(update);
    assert.equal(updated.version, 2);
    const resourceEvidence = async () =>
      (
        await f.db.query(
          "select (select to_jsonb(r) from public.resources r where r.id=$1) head,(select count(*) from maw3ady_private.booking_catalog_history where entity_id=$1) history,(select count(*) from maw3ady_private.booking_catalog_mutations where shop_id=$2) receipts,(select count(*) from public.audit_log where entity_id=$2 and action='booking.catalog_changed') audit",
          [created.entity_id, c.shop],
        )
      ).rows[0];
    const unchanged = await resourceEvidence();
    await f.fail(
      () =>
        mutate({ ...update, request_id: randomUUID(), expected_version: 2 }),
      "PT409",
      "catalog_unchanged",
    );
    assert.deepEqual(
      await resourceEvidence(),
      unchanged,
      "no-op leaves head/history/receipts/audit unchanged",
    );
    await f.db.query("begin");
    try {
      await f.db.query("set local statement_timeout='12s'");
      await f.db.query(
        "grant maw3ady_booking_catalog to postgres with inherit true,set true",
      );
      await f.db.query(
        "update public.resources set version=2147483647 where id=$1",
        [created.entity_id],
      );
      const exhausted = await resourceEvidence();
      await f.db.query("set local role authenticated");
      await f.db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(f.claims(owner)),
      ]);
      await f.db.query("savepoint catalog_exhaustion");
      await f.fail(
        () =>
          f.db.query("select public.mutate_owner_booking_catalog($1::jsonb)", [
            JSON.stringify({
              ...update,
              request_id: randomUUID(),
              expected_version: 2147483647,
              fields: { ...update.fields, name: "Exhausted fixture change" },
            }),
          ]),
        "PT409",
        "catalog_version_exhausted",
      );
      await f.db.query("rollback to savepoint catalog_exhaustion");
      await f.db.query("reset role");
      assert.deepEqual(
        await resourceEvidence(),
        exhausted,
        "exhausted version cannot partially mutate evidence",
      );
    } finally {
      await f.db.query("rollback");
    }
    assert.deepEqual(
      await resourceEvidence(),
      unchanged,
      "synthetic maximum-version fixture rolls back completely",
    );
    await f.fail(
      () => mutate({ ...update, request_id: randomUUID() }),
      "PT409",
      "catalog_changed",
    );
    await f.fail(
      () =>
        mutate(
          command("update_resource", {
            target_id: created.entity_id,
            expected_version: 2,
            fields: { ...update.fields, resource_type: "equipment" },
          }),
        ),
      "PT400",
      "invalid_catalog_request",
    );
    await mutate(
      command("set_resource_active", {
        target_id: created.entity_id,
        expected_version: 2,
        fields: { is_active: true },
      }),
    );
    const archived = await mutate(
      command("archive_resource", {
        target_id: created.entity_id,
        expected_version: 3,
      }),
    );
    assert.equal(archived.version, 4);
    const afterArchive = (await read("resource", created.entity_id)).items[0];
    assert(afterArchive.archived_at && !afterArchive.is_active);
    assert.deepEqual(await mutate(update), { ...updated, replayed: true });
    await f.fail(
      () =>
        mutate(
          command("set_resource_active", {
            target_id: created.entity_id,
            expected_version: 4,
            fields: { is_active: true },
          }),
        ),
      "PT409",
      "catalog_archived",
    );
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.booking_catalog_history where entity_id=$1",
          [created.entity_id],
        )
      ).rows[0].n,
      4,
    );
    await f.fail(
      () =>
        f.fixture(() =>
          f.db.query(
            "update maw3ady_private.booking_catalog_history set snapshot='{}' where entity_id=$1",
            [created.entity_id],
          ),
        ),
      "42501",
      "immutable_booking_catalog_history",
    );
    checks.push(
      "inactive creation, normalized exact retries, mismatch/no-op/version-exhaustion rejection without partial effects, optimistic versions, immutable resource type and terminal archive; four append-only snapshots",
    );

    stage = "add-ons and explicit relationship declarations";
    const addon = await mutate(
      command("create_addon", {
        fields: {
          name: "Free extra",
          description: null,
          display_order: 0,
          price_usd: "0",
          duration_minutes: 0,
        },
      }),
    );
    await f.fail(
      () =>
        f.fixture(() =>
          f.db.query(
            "insert into public.service_addons(shop_id,service_id,addon_id) values($1,$2,$3)",
            [c.shop, c.service, foreign.addon],
          ),
        ),
      "23503",
    );
    checks.push(
      "privileged negative service/add-on composite FK fixture rejects a foreign-shop add-on",
    );
    assert.equal(
      (await read("addon", addon.entity_id)).items[0].price_usd,
      "0.00",
    );
    const newService = randomUUID();
    await f.fixture(() =>
      f.db.query(
        "insert into public.services(id,shop_id,category,name,price_usd,duration_minutes,buffer_minutes,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'barber','Fictional configured-none service',50,30,0,true,$3,$3,clock_timestamp(),clock_timestamp())",
        [newService, c.shop, owner.id],
      ),
    );
    let head = (await settings(newService)).service.configuration;
    assert.equal(head.version, 0);
    assert.equal(head.requirements_configured, false);
    assert.equal(head.addons_configured, false);
    const explicit = {
      ...configFields(head),
      requirements_configured: true,
      addons_configured: true,
    };
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 0,
            fields: { ...explicit, addon_ids: [addon.entity_id] },
          }),
        ),
      "PT409",
      "selection_unavailable",
    );
    await mutate(
      command("configure_service", {
        target_id: newService,
        expected_version: 0,
        fields: explicit,
      }),
    );
    head = (await settings(newService)).service.configuration;
    assert(head.requirements_configured && head.addons_configured);
    assert.deepEqual(head.requirements, []);
    assert.deepEqual(head.addon_ids, []);
    await mutate(
      command("set_addon_active", {
        target_id: addon.entity_id,
        expected_version: 1,
        fields: { is_active: true },
      }),
    );
    const withExtra = { ...explicit, addon_ids: [addon.entity_id] };
    await mutate(
      command("configure_service", {
        target_id: newService,
        expected_version: 1,
        fields: withExtra,
      }),
    );
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 2,
            fields: { ...withExtra, addon_ids: [foreign.addon] },
          }),
        ),
      "PT409",
      "selection_unavailable",
    );
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 2,
            fields: {
              ...withExtra,
              addon_ids: [addon.entity_id, addon.entity_id],
            },
          }),
        ),
      "PT400",
      "invalid_catalog_request",
    );
    await mutate(
      command("archive_addon", {
        target_id: addon.entity_id,
        expected_version: 2,
      }),
    );
    await mutate(
      command("configure_service", {
        target_id: newService,
        expected_version: 2,
        fields: { ...withExtra, deposit_refund_deadline_hours: 25 },
      }),
    );
    const stale = await settings(newService);
    assert.equal(stale.configured_addons[0].entity_id, addon.entity_id);
    assert(stale.configured_addons[0].archived_at);
    await mutate(
      command("configure_service", {
        target_id: newService,
        expected_version: 3,
        fields: { ...explicit, deposit_refund_deadline_hours: 25 },
      }),
    );
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 4,
            fields: { ...withExtra, deposit_refund_deadline_hours: 25 },
          }),
        ),
      "PT409",
      "selection_unavailable",
    );
    for (const fields of [
      { ...explicit, requirements: [{ resource_type: "room", quantity: 11 }] },
      {
        ...explicit,
        requirements: [
          { resource_type: "room", quantity: 1 },
          { resource_type: "room", quantity: 1 },
        ],
      },
      { ...explicit, requires_deposit: true, deposit_amount_usd: "0" },
      { ...explicit, payment_deadline_hours: 11 },
    ])
      await f.fail(
        () =>
          mutate(
            command("configure_service", {
              target_id: newService,
              expected_version: 4,
              fields,
            }),
          ),
        "PT400",
        "invalid_catalog_request",
      );
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 4,
            fields: {
              ...explicit,
              requires_deposit: true,
              deposit_amount_usd: "50.01",
            },
          }),
        ),
      "PT409",
      "configuration_unavailable",
    );
    await f.fail(
      () =>
        mutate(
          command("configure_service", {
            target_id: newService,
            expected_version: 4,
            fields: {
              ...explicit,
              is_bookable_online: true,
              requirements: [{ resource_type: "equipment", quantity: 3 }],
            },
          }),
        ),
      "PT409",
      "configuration_unavailable",
    );
    checks.push(
      "explicit missing versus configured-none; exact free/zero extras; same-shop active attachment; stale retained link removal; duplicates, quantities, deposit bounds and insufficient-resource online denial",
    );

    stage = "resource unavailability UTC, corrections and cancellation";
    const date = (
      await f.db.query(
        "select to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+3,'YYYY-MM-DD') value",
      )
    ).rows[0].value;
    const periodIntent = command("create_unavailability", {
      resource_id: c.resources[0],
      fields: {
        kind: "all_day",
        start_date: date,
        end_date: date,
        reason: "Fictional maintenance",
      },
    });
    const period = await mutate(periodIntent);
    assert.deepEqual(await mutate(periodIntent), { ...period, replayed: true });
    const periodRead = () =>
      f.rpc(owner, "owner_resource_unavailability", {
        shop_id: c.shop,
        resource_id: c.resources[0],
        target_id: period.entity_id,
      });
    const addDate = (date, days) =>
      new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000)
        .toISOString()
        .slice(0, 10);
    const minutes = f.cal.calendarMinutes(date),
      boundary = (value) =>
        new Date(minutes.find((m) => m.date === value).instant).toISOString();
    const p = (await periodRead()).items[0];
    assert.equal(Date.parse(p.starts_at), Date.parse(boundary(date)));
    assert.equal(Date.parse(p.ends_at), Date.parse(boundary(addDate(date, 1))));
    assert.equal(p.resolution_version, 1);
    await f.fail(
      () => mutate({ ...periodIntent, request_id: randomUUID() }),
      "PT409",
      "period_duplicate",
    );
    const corrected = await mutate(
      command("correct_unavailability", {
        resource_id: c.resources[0],
        target_id: period.entity_id,
        expected_version: 1,
        fields: { ...periodIntent.fields, end_date: addDate(date, 1) },
      }),
    );
    assert.equal(corrected.version, 2);
    const correctedRead = (await periodRead()).items[0];
    const extendedBoundary = f.cal
      .calendarMinutes(addDate(date, 1))
      .find((minute) => minute.date === addDate(date, 2));
    assert.equal(correctedRead.fields.end_date, addDate(date, 1));
    assert.equal(Date.parse(correctedRead.ends_at), extendedBoundary.instant);
    assert.equal(correctedRead.starts_at, p.starts_at);
    assert.equal(
      (
        await f.db.query(
          "select snapshot->>'ends_at' value from maw3ady_private.booking_catalog_history where entity_id=$1 and version=1",
          [period.entity_id],
        )
      ).rows[0].value,
      p.ends_at,
      "correction retains the original UTC history",
    );
    await f.fail(
      () =>
        mutate(
          command("correct_unavailability", {
            resource_id: c.resources[0],
            target_id: period.entity_id,
            expected_version: 1,
            fields: { ...periodIntent.fields, reason: "Different reason" },
          }),
        ),
      "PT409",
      "catalog_changed",
    );
    await mutate(
      command("cancel_unavailability", {
        resource_id: c.resources[0],
        target_id: period.entity_id,
        expected_version: 2,
      }),
    );
    const cancelled = (await periodRead()).items[0];
    assert(cancelled.cancelled_at);
    assert.equal(cancelled.starts_at, p.starts_at);
    await f.fail(
      () =>
        mutate(
          command("correct_unavailability", {
            resource_id: c.resources[0],
            target_id: period.entity_id,
            expected_version: 3,
            fields: periodIntent.fields,
          }),
        ),
      "PT409",
      "catalog_archived",
    );
    await mutate({ ...periodIntent, request_id: randomUUID() });
    checks.push(
      "resource dated intervals resolve with UTC proof, exact retries/duplicate denial/version correction, terminal cancellation and re-create after release",
    );

    stage = "resource outage preserves an actual held appointment";
    await f.rpc(owner, "customer_booking_profile_command", {
      request_id: randomUUID(),
      expected_version: null,
      full_name: owner.name,
      phone: "+96170000000",
    });
    const bookingDate = addDate(date, 4),
      proof = await f.cal.calendarProof(bookingDate);
    const available = await f.rpc(
      owner,
      "bookable_availability",
      {
        shop_id: c.shop,
        service_id: c.service,
        addon_ids: [c.addon],
        staff_id: null,
        local_date: bookingDate,
      },
      proof,
    );
    const slot = available.slots[0];
    assert(slot);
    const appointment = await f.rpc(
      owner,
      "booking_command",
      {
        operation: "create",
        request_id: randomUUID(),
        shop_id: c.shop,
        service_id: c.service,
        addon_ids: [c.addon],
        staff_id: null,
        starts_at: slot.starts_at,
        quote_fingerprint: available.quote.fingerprint,
        customer_notes: null,
      },
      proof,
    );
    await f.fail(
      () =>
        f.fixture(() =>
          f.db.query(
            "insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version) values($1,$2,1,$3,'equipment','Fictional foreign resource',2)",
            [appointment.appointment_id, c.shop, foreign.resources[0]],
          ),
        ),
      "23503",
    );
    checks.push(
      "privileged negative appointment/resource composite FK fixture rejects a foreign-shop resource",
    );
    const calendar = f.cal.calendarMinutes(bookingDate);
    const wall = (instant) =>
      calendar.find((m) => m.instant === Date.parse(instant)).wall;
    const startWall = wall(slot.starts_at),
      endWall = wall(slot.occupied_ends_at);
    const outage = command("create_unavailability", {
      resource_id: c.resources[0],
      fields: {
        kind: "timed",
        start_local: startWall.slice(0, 16),
        end_local: endWall.slice(0, 16),
        start_offset: startWall.slice(16),
        end_offset: endWall.slice(16),
        reason: "Fictional conflicting maintenance",
      },
    });
    await f.fail(() => mutate(outage), "PT409", "appointment_conflict");
    await f.rpc(owner, "booking_command", {
      operation: "cancel",
      acting_as: "owner",
      request_id: randomUUID(),
      appointment_id: appointment.appointment_id,
      expected_version: 1,
      reason: "Fictional appointment cancellation",
    });
    await mutate(outage);
    checks.push(
      "actual two-resource add-on booking rejects overlapping resource outage; explicit appointment cancellation then permits the same outage intent",
    );

    stage = "independent version races, count bound and pagination";
    const pending = await mutate(
      command("create_resource", {
        fields: {
          name: "Race room",
          description: null,
          display_order: 0,
          resource_type: "room",
        },
      }),
    );
    const one = await f.client(),
      two = await f.client();
    const raced = await Promise.allSettled([
      mutate(
        command("update_resource", {
          target_id: pending.entity_id,
          expected_version: 1,
          fields: { name: "First room", description: null, display_order: 0 },
        }),
        owner,
        one,
      ),
      mutate(
        command("update_resource", {
          target_id: pending.entity_id,
          expected_version: 1,
          fields: { name: "Second room", description: null, display_order: 0 },
        }),
        owner,
        two,
      ),
    ]);
    assert.equal(raced.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      raced.find((r) => r.status === "rejected").reason.message,
      "catalog_changed",
    );
    await f.fixture(() =>
      f.db.query(
        "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) select gen_random_uuid(),$1,'room','Fictional bounded resource',n,1,false,$2,$2,clock_timestamp(),clock_timestamp() from generate_series(1,100-(select count(*)::int from public.resources where shop_id=$1 and archived_at is null)) n",
        [c.shop, owner.id],
      ),
    );
    await f.fail(
      () =>
        mutate(
          command("create_resource", {
            fields: {
              name: "Over limit",
              description: null,
              display_order: 0,
              resource_type: "room",
            },
          }),
        ),
      "PT409",
      "catalog_limit_reached",
    );
    let cursor = null,
      ids = [];
    do {
      const page = await f.rpc(owner, "owner_booking_catalog", {
        shop_id: c.shop,
        kind: "resource",
        page_size: 25,
        cursor,
      });
      ids.push(...page.items.map((r) => r.entity_id));
      cursor = page.next_cursor;
    } while (cursor);
    assert.equal(ids.length, 100);
    assert.equal(new Set(ids).size, 100);
    checks.push(
      "independent two-connection expected-version race has one success; 100-current resource cap and complete stable pagination",
    );

    stage = "post-expiry retained reads and exact receipts";
    await f.fixture(async () => {
      await f.db.query(
        "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
        [c.shop],
      );
      await f.db.query(
        "update public.subscriptions set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where subscriptions.shop_id=s.id and s.id=$1",
        [c.shop],
      );
    });
    assert.deepEqual(await mutate(initial), { ...created, replayed: true });
    const expired = await read("resource", created.entity_id);
    assert.equal(expired.context.access.can_write, false);
    assert.equal(expired.context.access.reason, "trial_expired");
    await f.fail(
      () =>
        mutate(
          command("create_addon", {
            fields: {
              name: "New expired extra",
              description: null,
              display_order: 0,
              price_usd: "1.00",
              duration_minutes: 0,
            },
          }),
        ),
      "PT403",
      "trial_expired",
    );
    checks.push(
      "expired original trial preserves authorized private reads and exact historical receipts while denying new configuration writes",
    );
    await fs.writeFile(
      path.join(artifactDir, "catalog-database-results.json"),
      JSON.stringify({ checks }, null, 2),
    );
    return checks;
  } catch (error) {
    // Preserve the original error first. A separate, bounded diagnostic reads
    // only this disposable fictional shop and never changes entitlement data.
    await fs
      .writeFile(
        path.join(artifactDir, "catalog-database-failure.json"),
        JSON.stringify(
          {
            stage,
            code: error.code,
            message: error.message,
            detail: error.detail,
            where: error.where,
            routine: error.routine,
            stack: error.stack,
          },
          null,
          2,
        ),
        { flag: "wx" },
      )
      .catch(() => {});
    if (fixtureShop)
      await f.db
        .query(
          "select current_setting('TimeZone') timezone,clock_timestamp()::text observed_at,s.created_at::text created_at,b.trial_started_at::text trial_started_at,b.trial_ends_at::text trial_ends_at,b.status::text subscription_status,b.trial_started_at=s.created_at exact_original_start,b.trial_ends_at=b.trial_started_at+interval '720 hours' exact_original_end,b.trial_started_at<=clock_timestamp() started,b.trial_ends_at>clock_timestamp() unexpired,b.current_period_start is null and b.current_period_end is null and not b.cancel_at_period_end and b.cancelled_at is null and b.cancellation_reason is null and b.suspended_at is null and b.suspended_by is null and b.suspension_reason is null and b.grace_period_ends_at is null and not b.annual_refund_used and b.annual_refund_used_at is null clean from public.shops s left join public.subscriptions b on b.shop_id=s.id where s.id=$1",
          [fixtureShop],
        )
        .then((result) =>
          fs.writeFile(
            path.join(
              artifactDir,
              "catalog-database-entitlement-diagnostic.json",
            ),
            JSON.stringify(
              {
                qualification:
                  "Post-failure diagnostic; not the original request snapshot",
                rows: result.rows,
              },
              null,
              2,
            ),
            { flag: "wx" },
          ),
        )
        .catch(() => {});
    throw error;
  } finally {
    await f.close();
  }
}
