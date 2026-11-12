import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { week } from "../availability/vectors.mjs";
import { raceObservations, sqlError } from "./race-observations.mjs";

// All writes under test use the ordinary authenticated RPCs. Fixture creation is
// explicitly injected; this module never owns infrastructure or credentials.
export async function runRaces(h) {
  const {
    db,
    fixture,
    actor,
    auth,
    rpc,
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
    onRaceProgress,
  } = h;
  const first = await client(),
    second = await client(),
    observer = await client();
  const firstPid = (await first.query("select pg_backend_pid() id")).rows[0].id;
  const checks = [];
  let currentCase;
  let originalErrors = [];
  function stage(value) {
    currentCase = value;
    originalErrors = [];
    onStage(value);
  }
  async function completed(shops, observation = null) {
    await onRaceProgress?.({
      case: currentCase,
      shop_ids: shops.map((shop) => shop.shop),
      completed_at: new Date().toISOString(),
      observation,
    });
  }
  const caught = (promise) =>
    promise.then(
      (value) => ({ value }),
      (error) => {
        originalErrors.push({
          ...(error.bookingOriginalSql ?? sqlError(error)),
          rollback_error: error.bookingRollback ?? null,
        });
        return { error };
      },
    );
  async function customer(label) {
    const user = await actor(`Fictional race ${label}`);
    await rpc(user, "customer_booking_profile_command", {
      request_id: randomUUID(),
      expected_version: null,
      full_name: user.name,
      phone: "+96170000000",
    });
    return user;
  }
  async function shop(label, units = 2) {
    const c = await context(
      owner,
      approver,
      city,
      catalog,
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 33)
        .replace(/-$/, ""),
    );
    await fixture(async () => {
      while (c.resources.length < units) {
        const id = randomUUID();
        await db.query(
          "insert into public.resources(id,shop_id,resource_type,name,display_order,version,is_active,created_by,updated_by,created_at,updated_at) values($1,$2,'equipment',$3,$4,1,true,$5,$5,clock_timestamp(),clock_timestamp())",
          [
            id,
            c.shop,
            `Fictional race unit ${c.resources.length + 1}`,
            c.resources.length,
            owner.id,
          ],
        );
        c.resources.push(id);
      }
    });
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from public.appointments where shop_id=$1",
          [c.shop],
        )
      ).rows[0].n,
      0,
    );
    return c;
  }
  async function beginBooking(user, input) {
    await auth(first, user, proof);
    return (
      await first.query("select public.booking_command($1) value", [
        JSON.stringify(input),
      ])
    ).rows[0].value;
  }
  async function allocationFacts(c, ids) {
    const rows = (
      await db.query(
        "select a.id,r.staff_id,r.starts_at,r.occupied_ends_at,count(ar.resource_id)::int quantity,count(distinct ar.resource_id)::int distinct_quantity from public.appointments a join public.appointment_revisions r on r.appointment_id=a.id and r.revision=a.current_revision left join public.appointment_resources ar on ar.appointment_id=a.id and ar.revision=a.current_revision where a.id=any($1::uuid[]) and a.shop_id=$2 group by a.id,r.staff_id,r.starts_at,r.occupied_ends_at",
        [ids, c.shop],
      )
    ).rows;
    assert.equal(rows.length, new Set(ids).size);
    assert(rows.every((r) => r.quantity === 2 && r.distinct_quantity === 2));
    const conflicts = (
      await db.query(
        "with held as (select a.id,r.staff_id,r.starts_at,r.occupied_ends_at,a.current_revision from public.appointments a join public.appointment_revisions r on r.appointment_id=a.id and r.revision=a.current_revision where a.shop_id=$1 and a.status='confirmed') select (select count(*)::int from held x join held y on x.id<y.id and x.staff_id=y.staff_id and x.starts_at<y.occupied_ends_at and x.occupied_ends_at>y.starts_at) staff,(select count(*)::int from held x join held y on x.id<y.id and x.starts_at<y.occupied_ends_at and x.occupied_ends_at>y.starts_at join public.appointment_resources rx on rx.appointment_id=x.id and rx.revision=x.current_revision join public.appointment_resources ry on ry.appointment_id=y.id and ry.revision=y.current_revision and ry.resource_id=rx.resource_id) resources",
        [c.shop],
      )
    ).rows[0];
    assert.deepEqual(conflicts, { staff: 0, resources: 0 });
    return rows;
  }
  try {
    for (const spec of [
      {
        name: "same explicit staff",
        units: 4,
        staff: 0,
        index: 0,
        success: false,
      },
      {
        name: "Any versus Any scarce resources",
        units: 2,
        staff: null,
        index: 0,
        success: false,
      },
      {
        name: "Any versus Any spare capacity",
        units: 4,
        staff: null,
        index: 0,
        success: true,
      },
      {
        name: "different overlapping starts",
        units: 2,
        staff: 1,
        index: 1,
        success: false,
      },
      {
        name: "two of three exclusive units",
        units: 3,
        staff: 1,
        index: 0,
        success: false,
      },
      {
        name: "adjacent nonoverlapping intervals",
        units: 2,
        staff: 0,
        index: 4,
        success: true,
      },
      {
        name: "same key initially empty",
        units: 2,
        staff: null,
        index: 0,
        success: true,
        replay: true,
      },
    ]) {
      stage(`C10 empty-target race: ${spec.name}`);
      const c = await shop(spec.name, spec.units),
        left = await customer(`${spec.name} first`),
        right = spec.replay ? left : await customer(`${spec.name} second`);
      const offer = await availability(left, c, date),
        a = create(
          c,
          offer.quote,
          offer.slots[0],
          spec.staff === null ? null : c.staff[0],
        );
      const b = spec.replay
        ? a
        : create(
            c,
            offer.quote,
            offer.slots[spec.index],
            spec.staff === null ? null : c.staff[spec.staff],
          );
      try {
        const committed = await beginBooking(left, a);
        const pending = caught(rpc(right, "booking_command", b, proof, second));
        await observedBlocked(observer, firstPid);
        await first.query("commit");
        const result = await pending;
        if (spec.success) {
          assert(
            result.value,
            `${spec.name}: ${result.error?.code}/${result.error?.message}`,
          );
          if (spec.replay)
            assert.deepEqual(result.value, { ...committed, replayed: true });
        } else {
          assert.equal(result.error?.code, "PT409");
          assert.equal(result.error?.message, "slot_unavailable");
        }
        const ids = [
          ...new Set([
            committed.appointment_id,
            ...(result.value ? [result.value.appointment_id] : []),
          ]),
        ];
        const facts = await allocationFacts(c, ids);
        if (spec.name === "Any versus Any spare capacity")
          assert.equal(new Set(facts.map((r) => r.staff_id)).size, 2);
        assert.equal(
          (
            await db.query(
              "select count(*)::int n from public.appointments where shop_id=$1",
              [c.shop],
            )
          ).rows[0].n,
          ids.length,
        );
        if (!spec.success)
          assert.equal(
            (
              await db.query(
                "select count(*)::int n from maw3ady_private.booking_command_receipts where actor_user_id=$1 and request_id=$2",
                [right.id, b.request_id],
              )
            ).rows[0].n,
            0,
          );
        for (const id of ids)
          await cancel(owner, { appointment_id: id, version: 1 });
      } finally {
        await first.query("rollback");
        await second.query("rollback");
      }
      await completed([c]);
    }
    checks.push(
      "observed ordinary-connection races on zero-appointment targets: explicit/Any contention, Any spare capacity, overlapping starts, full2-of3 resources, adjacency and same-key replay; every allocation is distinct and final staff/resources never overlap",
    );

    stage(
      "C10 independent shops progress while another booking is uncommitted",
    );
    {
      const a = await shop("independent first"),
        b = await shop("independent second"),
        left = await customer("independent first"),
        right = await customer("independent second");
      const qa = await availability(left, a, date),
        qb = await availability(right, b, date);
      try {
        const held = await beginBooking(left, create(a, qa.quote, qa.slots[0]));
        let timer;
        const next = await Promise.race([
          rpc(
            right,
            "booking_command",
            create(b, qb.quote, qb.slots[0]),
            proof,
            second,
          ),
          new Promise((_, reject) => {
            timer = setTimeout(
              () =>
                reject(Error("Independent shop waited behind unrelated shop")),
              4000,
            );
          }),
        ]).finally(() => clearTimeout(timer));
        assert.equal(next.status, "confirmed");
        await first.query("commit");
        await allocationFacts(a, [held.appointment_id]);
        await allocationFacts(b, [next.appointment_id]);
        await cancel(owner, held);
        await cancel(owner, next);
      } finally {
        await first.query("rollback");
        await second.query("rollback");
      }
      await completed([a, b]);
    }
    checks.push(
      "a different customer's independent shop commits while the first shop transaction remains open",
    );

    const period = {
      kind: "timed",
      start_local: `${date}T09:00`,
      end_local: `${date}T10:00`,
      start_offset: h.cal
        .calendarMinutes(date)
        .find((m) => m.wall.slice(11, 16) === "09:00")
        .wall.slice(16),
      end_offset: h.cal
        .calendarMinutes(date)
        .find((m) => m.wall.slice(11, 16) === "10:00")
        .wall.slice(16),
      reason: "Fictional writer race",
    };
    const laterWeek = week(
      Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [i, [["12:00", "18:00"]]]),
      ),
    );
    const cfg = (c, changes = {}) => ({
      is_bookable_online: true,
      requirements_configured: true,
      addons_configured: true,
      requirements: [{ resource_type: "equipment", quantity: 2 }],
      addon_ids: [c.addon],
      requires_deposit: false,
      deposit_amount_usd: null,
      payment_deadline_hours: null,
      payment_instructions: null,
      deposit_refundable: true,
      deposit_refund_deadline_hours: 24,
      ...changes,
    });
    const catalogWrite = (c, operation, fields, target_id, extra = {}) => ({
      sql: "select public.mutate_owner_booking_catalog($1) value",
      values: [
        JSON.stringify({
          operation,
          request_id: randomUUID(),
          shop_id: c.shop,
          ...(target_id
            ? { target_id, expected_version: 1 }
            : operation === "set_shop_publication"
              ? { expected_version: 1 }
              : {}),
          ...(fields ? { fields } : {}),
          ...extra,
        }),
      ],
    });
    const writers = [
      {
        name: "shop week",
        guard: true,
        make: (c) => ({
          sql: "select public.replace_owner_shop_hours($1,$2,1,$3) value",
          values: [randomUUID(), c.shop, JSON.stringify(laterWeek)],
        }),
      },
      {
        name: "staff week",
        guard: true,
        make: (c) => ({
          sql: "select public.mutate_owner_staff_schedule($1) value",
          values: [
            JSON.stringify({
              operation: "replace_week",
              request_id: randomUUID(),
              shop_id: c.shop,
              staff_id: c.staff[0],
              expected_version: 1,
              days: laterWeek.map((d) => ({
                ...d,
                state: d.state === "open" ? "working" : d.state,
              })),
            }),
          ],
        }),
      },
      {
        name: "shop closure",
        guard: true,
        make: (c) => ({
          sql: "select public.create_owner_shop_closure($1,$2,$3) value",
          values: [randomUUID(), c.shop, JSON.stringify(period)],
        }),
      },
      {
        name: "staff time off",
        guard: true,
        make: (c) => ({
          sql: "select public.mutate_owner_staff_schedule($1) value",
          values: [
            JSON.stringify({
              operation: "create_time_off",
              request_id: randomUUID(),
              shop_id: c.shop,
              staff_id: c.staff[0],
              fields: period,
            }),
          ],
        }),
      },
      {
        name: "resource outage",
        guard: true,
        make: (c) =>
          catalogWrite(c, "create_unavailability", period, null, {
            resource_id: c.resources[0],
          }),
      },
      {
        name: "resource deactivation",
        make: (c) =>
          catalogWrite(
            c,
            "set_resource_active",
            { is_active: false },
            c.resources[0],
          ),
      },
      {
        name: "resource quantity",
        units: 3,
        prepare: async (c) =>
          rpc(owner, "mutate_owner_booking_catalog", {
            operation: "create_unavailability",
            request_id: randomUUID(),
            shop_id: c.shop,
            resource_id: c.resources[2],
            fields: period,
          }),
        make: (c) =>
          catalogWrite(
            c,
            "configure_service",
            cfg(c, {
              requirements: [{ resource_type: "equipment", quantity: 3 }],
            }),
            c.service,
          ),
      },
      {
        name: "addon price",
        error: "quote_changed",
        make: (c) =>
          catalogWrite(
            c,
            "update_addon",
            {
              name: "Fictional extra",
              description: null,
              display_order: 0,
              price_usd: "8.25",
              duration_minutes: 15,
            },
            c.addon,
          ),
      },
      {
        name: "addon duration",
        error: "quote_changed",
        make: (c) =>
          catalogWrite(
            c,
            "update_addon",
            {
              name: "Fictional extra",
              description: null,
              display_order: 0,
              price_usd: "7.25",
              duration_minutes: 30,
            },
            c.addon,
          ),
      },
      {
        name: "addon compatibility",
        error: "invalid_request",
        code: "PT400",
        make: (c) =>
          catalogWrite(
            c,
            "configure_service",
            cfg(c, { addon_ids: [] }),
            c.service,
          ),
      },
      {
        name: "staff assignment",
        error: "unavailable",
        code: "PT404",
        make: (c) => ({
          sql: "select public.change_owner_staff($1,$2,$3,1,$4) value",
          values: [
            randomUUID(),
            c.shop,
            c.staff[0],
            JSON.stringify({
              operation: "update",
              fields: { name: "Fictional Person 1", display_order: 0 },
              service_ids: [],
            }),
          ],
        }),
      },
      {
        name: "staff lifecycle",
        error: "unavailable",
        code: "PT404",
        make: (c) => ({
          sql: "select public.change_owner_staff($1,$2,$3,1,$4) value",
          values: [
            randomUUID(),
            c.shop,
            c.staff[0],
            JSON.stringify({ operation: "set_active", is_active: false }),
          ],
        }),
      },
      {
        name: "service lifecycle",
        error: "unavailable",
        code: "PT404",
        make: (c) => ({
          sql: "select public.change_owner_service($1,$2,$3,1,$4) value",
          values: [
            randomUUID(),
            c.shop,
            c.service,
            JSON.stringify({ operation: "set_active", is_active: false }),
          ],
        }),
      },
      {
        name: "staff online",
        error: "unavailable",
        code: "PT404",
        retained: true,
        make: (c) =>
          catalogWrite(
            c,
            "set_staff_online",
            { is_bookable_online: false },
            c.staff[0],
          ),
      },
      {
        name: "service online",
        error: "unavailable",
        code: "PT404",
        retained: true,
        make: (c) =>
          catalogWrite(
            c,
            "configure_service",
            cfg(c, { is_bookable_online: false }),
            c.service,
          ),
      },
      {
        name: "shop publication",
        error: "unavailable",
        code: "PT404",
        retained: true,
        make: (c) =>
          catalogWrite(c, "set_shop_publication", {
            is_published: false,
            public_description: "Fictional local acceptance only",
          }),
      },
    ];
    async function write(statement, connection = second) {
      await auth(connection, owner, proof);
      try {
        const value = (await connection.query(statement.sql, statement.values))
          .rows[0].value;
        await connection.query("commit");
        return value;
      } catch (error) {
        error.bookingOriginalSql = sqlError(error);
        try {
          await connection.query("rollback");
        } catch (rollbackError) {
          error.bookingRollback = sqlError(rollbackError);
        }
        throw error;
      }
    }
    async function facts(id) {
      const values = {};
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
      ])
        values[table] = (
          await db.query(
            `select to_jsonb(t) value from ${table} t where ${table === "public.appointments" ? "id" : "appointment_id"}=$1 order by to_jsonb(t)::text`,
            [id],
          )
        ).rows;
      return values;
    }
    for (const spec of writers) {
      for (const mode of ["create", "reschedule", "booking_first"]) {
        stage(`C11 ordinary ${spec.name} writer race: ${mode}`);
        const c = await shop(`${spec.name}-${mode}`, spec.units ?? 2),
          user = await customer(`${spec.name}-${mode}`);
        const trace = raceObservations(currentCase, c, user, null);
        await trace.sample(second, "fresh_fixture_before_availability");
        if (spec.prepare)
          await trace.run("writer_fixture_preparation", () => spec.prepare(c));
        const offer = await trace.run("availability", () =>
          availability(user, c, date, c.staff[0]),
        );
        let original,
          before,
          input = create(c, offer.quote, offer.slots[0], c.staff[0]);
        if (mode === "reschedule") {
          original = await trace.run("reschedule_original_booking", () =>
            rpc(
              user,
              "booking_command",
              create(c, offer.quote, offer.slots[12], c.staff[0]),
              proof,
            ),
          );
          before = await facts(original.appointment_id);
          input = {
            operation: "reschedule",
            acting_as: "customer",
            owner_attested: false,
            request_id: randomUUID(),
            appointment_id: original.appointment_id,
            expected_version: original.version,
            service_id: c.service,
            addon_ids: [c.addon],
            staff_id: c.staff[0],
            starts_at: offer.slots[0].starts_at,
            quote_fingerprint: offer.quote.fingerprint,
          };
        }
        const statement = spec.make(c);
        trace.data.scope.request_id = input.request_id;
        trace.data.scope.requested_staff_id = input.staff_id ?? null;
        try {
          if (mode === "booking_first") {
            const booked = await trace.run("first_booking", () =>
              beginBooking(user, input),
            );
            trace.result("first_booking_result", booked);
            const waiting = caught(
              trace.run("waiting_writer", () => write(statement)),
            );
            await trace.run("observed_lock_barrier", () =>
              observedBlocked(observer, firstPid),
            );
            trace.data.lock_barrier = {
              observed: true,
              blocking_backend_pid: firstPid,
            };
            await trace.sample(observer, "lock_barrier_observer");
            await trace.run("first_commit", () => first.query("commit"));
            const result = await waiting;
            if (result.value) trace.result("writer_result", result.value);
            await trace.sample(
              second,
              "after_waiting_writer_commit_or_rollback",
            );
            if (spec.guard) {
              assert.equal(result.error?.code, "PT409");
              assert.equal(result.error?.message, "appointment_conflict");
            } else
              assert(
                result.value,
                `${spec.name}: ${result.error?.code}/${result.error?.message}`,
              );
            assert.deepEqual(
              (
                await db.query(
                  "select snapshot from public.appointment_revisions where appointment_id=$1 and revision=1",
                  [booked.appointment_id],
                )
              ).rows[0].snapshot.quote,
              offer.quote,
            );
            assert.deepEqual(await rpc(user, "booking_command", input, proof), {
              ...booked,
              replayed: true,
            });
            await allocationFacts(c, [booked.appointment_id]);
            await cancel(owner, booked);
          } else {
            await auth(first, owner, proof);
            const writer = await trace.run("first_writer", () =>
              first.query(statement.sql, statement.values),
            );
            trace.result("writer_result", writer.rows[0].value);
            const waiting = caught(
              trace.run("waiting_booking", () =>
                rpc(user, "booking_command", input, proof, second),
              ),
            );
            await trace.run("observed_lock_barrier", () =>
              observedBlocked(observer, firstPid),
            );
            trace.data.lock_barrier = {
              observed: true,
              blocking_backend_pid: firstPid,
            };
            await trace.sample(observer, "lock_barrier_observer");
            await trace.run("first_commit", () => first.query("commit"));
            const result = await waiting;
            if (result.value)
              trace.result("waiting_booking_result", result.value);
            await trace.sample(
              second,
              "after_waiting_booking_commit_or_rollback",
            );
            if (mode === "reschedule" && spec.retained) {
              assert(
                result.value,
                `${spec.name}: ${result.error?.code}/${result.error?.message}`,
              );
              assert.equal(result.value.version, 2);
              assert.deepEqual(
                (await facts(original.appointment_id))[
                  "public.appointment_revisions"
                ].find((r) => r.value.revision === 1),
                before["public.appointment_revisions"][0],
              );
              await cancel(owner, result.value);
            } else {
              assert.equal(
                result.error?.code,
                spec.code ?? "PT409",
                `${spec.name}/${mode}: ${result.error?.message}`,
              );
              assert.equal(
                result.error?.message,
                spec.error ?? "slot_unavailable",
              );
              if (original) {
                assert.deepEqual(await facts(original.appointment_id), before);
                await cancel(owner, original);
              } else
                assert.equal(
                  (
                    await db.query(
                      "select count(*)::int n from public.appointments where shop_id=$1",
                      [c.shop],
                    )
                  ).rows[0].n,
                  0,
                );
            }
          }
        } catch (error) {
          error.bookingRace = trace.data;
          throw error;
        } finally {
          await first.query("rollback");
          await second.query("rollback");
        }
        await completed([c], trace.data);
      }
    }
    checks.push(
      "observed ordinary RPC writer matrix covers shop/staff weeks, closures/time off/outages, resource lifecycle/quantity, addon price/duration/compatibility, staff assignment/lifecycle and shop/service/staff publication before create/move and after booking; B6 rejects contractions, retirement preserves snapshots, retained publication waivers remain valid",
    );

    for (const mode of ["create", "reschedule", "booking_first"]) {
      stage(`C11 ordinary shop-block race: ${mode}`);
      const c = await shop(`local-block-${mode}`),
        user = await customer(`local block ${mode}`);
      const trace = raceObservations(currentCase, c, user, null);
      await trace.sample(second, "fresh_fixture_before_availability");
      const offer = await trace.run("availability", () =>
        availability(user, c, date),
      );
      const original = await trace.run("original_booking", () =>
        rpc(
          user,
          "booking_command",
          create(c, offer.quote, offer.slots[12]),
          proof,
        ),
      );
      if (mode !== "reschedule")
        await trace.run("original_cancellation", () => cancel(owner, original));
      const before = await facts(original.appointment_id);
      const input =
        mode === "reschedule"
          ? {
              operation: "reschedule",
              acting_as: "customer",
              owner_attested: false,
              request_id: randomUUID(),
              appointment_id: original.appointment_id,
              expected_version: 1,
              service_id: c.service,
              addon_ids: [c.addon],
              staff_id: null,
              starts_at: offer.slots[0].starts_at,
              quote_fingerprint: offer.quote.fingerprint,
            }
          : create(c, offer.quote, offer.slots[0]);
      const block = {
        operation: "shop_block",
        request_id: randomUUID(),
        shop_id: c.shop,
        user_id: user.id,
        expected_version: null,
        reason: "Fictional local customer race block",
      };
      trace.data.scope.request_id = input.request_id;
      trace.data.scope.requested_staff_id = input.staff_id ?? null;
      try {
        if (mode === "booking_first") {
          const booked = await trace.run("first_booking", () =>
            beginBooking(user, input),
          );
          const waiting = caught(
            trace.run("waiting_block_writer", () =>
              rpc(owner, "booking_customer_block", block, undefined, second),
            ),
          );
          trace.result("first_booking_result", booked);
          await trace.run("observed_lock_barrier", () =>
            observedBlocked(observer, firstPid),
          );
          trace.data.lock_barrier = {
            observed: true,
            blocking_backend_pid: firstPid,
          };
          await trace.sample(observer, "lock_barrier_observer");
          await trace.run("first_commit", () => first.query("commit"));
          const result = await waiting;
          if (result.value) trace.result("writer_result", result.value);
          await trace.sample(second, "after_waiting_writer_commit_or_rollback");
          assert.equal(result.value?.is_blocked, true);
          assert.deepEqual(await rpc(user, "booking_command", input, proof), {
            ...booked,
            replayed: true,
          });
          const retained = (
            await db.query(
              "select status,version from public.appointments where id=$1",
              [booked.appointment_id],
            )
          ).rows[0];
          assert.deepEqual(retained, { status: "confirmed", version: 1 });
          const blocked = await caught(
            rpc(
              user,
              "booking_command",
              { ...input, request_id: randomUUID() },
              proof,
            ),
          );
          assert.equal(blocked.error?.code, "PT403");
          assert.equal(blocked.error?.message, "booking_not_allowed");
          await cancel(owner, booked);
        } else {
          await auth(first, owner);
          const writer = await trace.run("first_block_writer", () =>
            first.query("select public.booking_customer_block($1) value", [
              JSON.stringify(block),
            ]),
          );
          trace.result("writer_result", writer.rows[0].value);
          const waiting = caught(
            trace.run("waiting_booking", () =>
              rpc(user, "booking_command", input, proof, second),
            ),
          );
          await trace.run("observed_lock_barrier", () =>
            observedBlocked(observer, firstPid),
          );
          trace.data.lock_barrier = {
            observed: true,
            blocking_backend_pid: firstPid,
          };
          await trace.sample(observer, "lock_barrier_observer");
          await trace.run("first_commit", () => first.query("commit"));
          const rejected = await waiting;
          if (rejected.value)
            trace.result("waiting_booking_result", rejected.value);
          await trace.sample(
            second,
            "after_waiting_booking_commit_or_rollback",
          );
          assert.equal(rejected.error?.code, "PT403");
          assert.equal(rejected.error?.message, "booking_not_allowed");
          assert.deepEqual(await facts(original.appointment_id), before);
          assert.equal(
            (
              await db.query(
                "select count(*)::int n from maw3ady_private.booking_command_receipts where actor_user_id=$1 and request_id=$2",
                [user.id, input.request_id],
              )
            ).rows[0].n,
            0,
          );
          await rpc(owner, "booking_customer_block", {
            ...block,
            request_id: randomUUID(),
            operation: "shop_unblock",
            expected_version: 1,
          });
          const recovered = await rpc(user, "booking_command", input, proof);
          assert.equal(recovered.replayed, false);
          await cancel(owner, recovered);
        }
      } catch (error) {
        error.bookingRace = trace.data;
        throw error;
      } finally {
        await first.query("rollback");
        await second.query("rollback");
      }
      await completed([c], trace.data);
    }
    checks.push(
      "observed local shop-block versus create/move races deny new occupation and preserve every original appointment fact; reverse-order booking remains confirmed and exactly replayable after block; cancellation stays available and failed keys recover once after unblock",
    );

    stage("C14 competing reschedules preserve the losing original");
    {
      const c = await shop("competing moves"),
        left = await customer("move first"),
        right = await customer("move second"),
        offer = await availability(left, c, date);
      const a = await rpc(
          left,
          "booking_command",
          create(c, offer.quote, offer.slots[12]),
          proof,
        ),
        b = await rpc(
          right,
          "booking_command",
          create(c, offer.quote, offer.slots[20]),
          proof,
        ),
        before = await facts(b.appointment_id);
      const move = (booked) => ({
        operation: "reschedule",
        acting_as: "customer",
        owner_attested: false,
        request_id: randomUUID(),
        appointment_id: booked.appointment_id,
        expected_version: 1,
        service_id: c.service,
        addon_ids: [c.addon],
        staff_id: null,
        starts_at: offer.slots[0].starts_at,
        quote_fingerprint: offer.quote.fingerprint,
      });
      try {
        const moved = await beginBooking(left, move(a)),
          waiting = caught(
            rpc(right, "booking_command", move(b), proof, second),
          );
        await observedBlocked(observer, firstPid);
        await first.query("commit");
        const result = await waiting;
        assert.equal(result.error?.message, "slot_unavailable");
        assert.deepEqual(await facts(b.appointment_id), before);
        await allocationFacts(c, [a.appointment_id, b.appointment_id]);
        await cancel(owner, moved);
        await cancel(owner, b);
      } finally {
        await first.query("rollback");
        await second.query("rollback");
      }
      await completed([c]);
    }
    checks.push(
      "observed competing retained moves have one winner; the loser retains its complete original head, interval, allocations, deposit facts, history, audit, receipt and notification intents",
    );
    return checks;
  } catch (error) {
    error.bookingRace ??= { case: currentCase };
    error.bookingRace.original_sql_errors = originalErrors;
    throw error;
  }
}
