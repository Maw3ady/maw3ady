import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Ordinary RPC bookings followed by explicit internal-role policy probes on the
// caller-owned disposable target. These use synthetic database identity facts,
// not provider-issued sessions. Every temporary scope, role and Auth change is
// rolled back; no infrastructure is created or discovered here.
export async function runReadScopeCases(h) {
  const {
    db,
    fixture,
    actor,
    claims,
    rpc,
    context,
    owner,
    approver,
    city,
    catalog,
    date,
    proof,
    availability,
    create,
    onStage,
  } = h;
  const tables = [
    "appointments",
    "appointment_revisions",
    "appointment_addons",
    "appointment_resources",
    "deposit_obligations",
    "deposit_attempts",
    "shops",
    "shop_categories",
    "shop_members",
    "subscriptions",
    "services",
    "staff",
    "staff_services",
    "shop_weekly_hours",
    "staff_weekly_hours",
    "shop_closures",
    "staff_time_off",
    "resources",
    "addons",
    "resource_unavailability",
    "service_booking_configuration",
    "service_resource_requirements",
    "service_addons",
    "shop_booking_publication",
    "staff_booking_publication",
    "shop_deposit_settings",
  ];
  onStage?.("calculation RLS scope fixture setup bookings");
  const customer = await actor("Fictional scoped-read customer"),
    otherOwner = await actor("Fictional scoped-read other owner");
  await rpc(customer, "customer_booking_profile_command", {
    request_id: randomUUID(),
    expected_version: null,
    full_name: customer.name,
    phone: "+96170000000",
  });
  const first = await context(owner, approver, city, catalog, "read-scope-a"),
    second = await context(owner, approver, city, catalog, "read-scope-b"),
    foreign = await context(
      otherOwner,
      approver,
      city,
      catalog,
      "read-scope-foreign",
    );
  const shops = [first, second, foreign],
    ids = shops.map((shop) => shop.shop),
    quotes = new Map();
  for (const shop of shops) {
    await fixture(() =>
      db.query(
        "update public.service_booking_configuration set requires_deposit=true,deposit_amount_usd=10,payment_deadline_hours=12,payment_instructions='Fictional scoped-read payment' where service_id=$1",
        [shop.service],
      ),
    );
    const offered = await availability(customer, shop, date);
    assert(offered.slots.length);
    quotes.set(shop.shop, offered.quote);
    const booked = await rpc(
      customer,
      "booking_command",
      create(shop, offered.quote, offered.slots[0]),
      proof,
    );
    assert.equal(booked.status, "pending_deposit");
  }
  const signature = "maw3ady_private.booking_authorized_read_shop()";
  onStage?.("calculation RLS hint grants and unchanged ordinary denials");
  const flags = (
    await db.query(
      "select p.prosecdef,p.provolatile,r.rolname,r.rolbypassrls,r.rolcanlogin,p.proconfig from pg_proc p join pg_roles r on r.oid=p.proowner where p.oid=$1::regprocedure",
      [signature],
    )
  ).rows[0];
  assert.equal(flags.prosecdef, true);
  assert.equal(flags.provolatile, "s");
  assert.equal(flags.rolname, "maw3ady_booking_identity");
  assert.equal(flags.rolbypassrls, false);
  assert.equal(flags.rolcanlogin, false);
  assert(flags.proconfig.includes('search_path=""'));
  for (const role of [
    "anon",
    "authenticated",
    "service_role",
    "maw3ady_booking_catalog",
    "maw3ady_booking_job",
  ])
    assert.equal(
      (
        await db.query("select has_function_privilege($1,$2,'EXECUTE') value", [
          role,
          signature,
        ])
      ).rows[0].value,
      false,
      `${role} has no scoped-read helper capability`,
    );
  for (const role of ["maw3ady_booking_read", "maw3ady_booking_command"])
    assert.equal(
      (
        await db.query("select has_function_privilege($1,$2,'EXECUTE') value", [
          role,
          signature,
        ])
      ).rows[0].value,
      true,
    );
  for (const role of ["anon", "authenticated", "service_role"])
    for (const table of tables)
      assert.equal(
        (
          await db.query(
            "select has_any_column_privilege($1,$2,'SELECT') value",
            [role, `public.${table}`],
          )
        ).rows[0].value,
        false,
        `${role} has no direct raw ${table} read`,
      );
  for (const role of ["anon", "authenticated"]) {
    await db.query("begin");
    try {
      await db.query(`set local role ${role}`);
      await db.query(
        "select set_config('maw3ady.booking_read_shop',$1,true),set_config('request.jwt.claims',$2,true)",
        [first.shop, JSON.stringify(claims(owner))],
      );
      await assert.rejects(
        db.query(`select ${signature}`),
        (error) => error.code === "42501",
      );
    } finally {
      await db.query("rollback");
    }
  }

  async function setClaims(user) {
    await db.query("select set_config('request.jwt.claims',$1,true)", [
      JSON.stringify(user ? claims(user) : {}),
    ]);
  }
  async function hint(value) {
    await db.query("select set_config('maw3ady.booking_read_shop',$1,true)", [
      value,
    ]);
  }
  async function visible(table) {
    assert(tables.includes(table));
    const column = table === "shops" ? "id" : "shop_id";
    return (
      await db.query(
        `select distinct ${column} as shop_id from public.${table} where ${column}=any($1::uuid[]) order by shop_id`,
        [ids],
      )
    ).rows.map((row) => row.shop_id);
  }
  async function allVisible(expected) {
    for (const table of tables)
      assert.deepEqual(await visible(table), [...expected].sort(), table);
  }
  await fixture(async () => {
    await db.query("savepoint booking_scope_policy_fixture");
    let prepared = false;
    try {
      // Populate every affected source policy. These literal historical rows
      // are isolated inside this savepoint; no writer guard is disabled and
      // they cannot overlap the ordinary future setup bookings above.
      const fields = JSON.stringify({
        kind: "timed",
        start_local: "2026-01-02T02:00",
        end_local: "2026-01-02T03:00",
        start_offset: "+02:00",
        end_offset: "+02:00",
        reason: "Fictional scope policy exception",
      });
      for (const shop of shops)
        for (const [table, childColumn, childId] of [
          ["shop_closures", null, null],
          ["staff_time_off", "staff_id", shop.staff[0]],
          ["resource_unavailability", "resource_id", shop.resources[0]],
        ])
          await db.query(
            `insert into public.${table}(id,shop_id,${childColumn ? `${childColumn},` : ""}version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
            values($1,$2,${childColumn ? "$5," : ""}1,'Asia/Beirut',$3,'2026-01-02T00:00:00Z','2026-01-02T01:00:00Z','+02:00','+02:00',$4,$4,clock_timestamp(),clock_timestamp())`,
            [
              randomUUID(),
              shop.shop,
              fields,
              shop.owner.id,
              ...(childColumn ? [childId] : []),
            ],
          );
      // Public eligibility is an existing internal read-scope branch. A hint
      // narrows that branch too; ordinary callers still have no raw grants.
      await setClaims(null);
      for (const role of ["maw3ady_booking_read", "maw3ady_booking_command"]) {
        await db.query(`set local role ${role}`);
        await hint("");
        await allVisible(ids);
        for (const selected of [first.shop, second.shop, foreign.shop]) {
          await hint(selected);
          await allVisible([selected]);
        }
        await db.query("reset role");
      }
      // Hide all three public offers so only the retained owner/customer
      // branches authorize these probes. This change is never committed.
      await db.query(
        "update public.shop_booking_publication set is_published=false where shop_id=any($1::uuid[])",
        [ids],
      );
      await setClaims(owner);
      for (const role of ["maw3ady_booking_read", "maw3ady_booking_command"]) {
        await db.query(`set local role ${role}`);
        await hint("");
        await allVisible([first.shop, second.shop]);
        for (const selected of [first.shop, second.shop]) {
          await hint(selected);
          await allVisible([selected]);
        }
        for (const invalid of [
          foreign.shop,
          randomUUID(),
          "not-a-uuid",
          "true",
        ]) {
          await hint(invalid);
          await allVisible([]);
        }
        await db.query("reset role");
      }
      onStage?.("calculation RLS prepared-plan scope and identity isolation");
      await db.query("set local role maw3ady_booking_read");
      await db.query("set local plan_cache_mode='force_generic_plan'");
      const branches = tables.map((table) => {
        const column = table === "shops" ? "id" : "shop_id";
        return `select distinct '${table}'::text table_name,${column} as shop_id from public.${table} where ${column}=any($1)`;
      });
      await db.query(
        `prepare booking_read_scope_probe(uuid[]) as select * from (${branches.join(" union all ")}) scoped order by table_name collate "C",shop_id`,
      );
      prepared = true;
      // The fixed prepared query is reused after context and identity changes.
      // Shop literals below are generated fixture UUIDs, never user input.
      const argument = `array[${ids.map((id) => `'${id}'::uuid`).join(",")}]`;
      const preparedRead = async (expected) =>
        assert.deepEqual(
          (await db.query(`execute booking_read_scope_probe(${argument})`))
            .rows,
          [...tables]
            .sort()
            .flatMap((table) =>
              [...expected]
                .sort()
                .map((shop) => ({ table_name: table, shop_id: shop })),
            ),
        );
      for (const role of ["maw3ady_booking_read", "maw3ady_booking_command"]) {
        await db.query(`set local role ${role}`);
        await setClaims(owner);
        for (const selected of [first.shop, second.shop, first.shop]) {
          await hint(selected);
          await preparedRead([selected]);
        }
        for (const invalid of [foreign.shop, randomUUID(), "not-a-uuid"]) {
          await hint(invalid);
          await preparedRead([]);
        }
        await hint(foreign.shop);
        await setClaims(customer);
        await preparedRead([foreign.shop]);
        await hint("");
        await preparedRead(ids);
        await setClaims(null);
        await hint(first.shop);
        await preparedRead([]);
        await setClaims({ ...owner, session: randomUUID() });
        await preparedRead([]);
        await setClaims(owner);
        await preparedRead([first.shop]);
        await db.query("reset role");
        await db.query("savepoint booking_scope_expired_session");
        try {
          await db.query(
            "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1 and user_id=$2",
            [owner.session, owner.id],
          );
          await db.query(`set local role ${role}`);
          await preparedRead([]);
        } finally {
          await db.query("rollback to savepoint booking_scope_expired_session");
          await db.query("release savepoint booking_scope_expired_session");
        }
        await db.query(`set local role ${role}`);
        await preparedRead([first.shop]);
        await db.query("reset role");
      }
    } finally {
      await db.query("rollback to savepoint booking_scope_policy_fixture");
      await db.query("release savepoint booking_scope_policy_fixture");
      if (prepared) await db.query("deallocate booking_read_scope_probe");
    }
  });

  onStage?.("calculation RLS target-hint restoration and same-statement reuse");
  await fixture(async () => {
    await db.query("savepoint booking_scope_restore_fixture");
    try {
      await setClaims(owner);
      await db.query("set local role maw3ady_booking_read");
      const prior = "untrusted-caller-scope";
      await hint(prior);
      const calculate =
        "maw3ady_private.booking_calculate($1,$2,$3::uuid[],null,$4,statement_timestamp(),false,null,$5)";
      const params = (shop) => [
        shop.shop,
        shop.service,
        [shop.addon],
        date,
        proof,
      ];
      for (const shop of [first, second]) {
        const result = (
          await db.query(`select ${calculate} value`, params(shop))
        ).rows[0].value;
        assert.deepEqual(result.quote, quotes.get(shop.shop));
        assert(result.slots.length);
        assert.equal(
          (
            await db.query(
              "select current_setting('maw3ady.booking_read_shop',true) value",
            )
          ).rows[0].value,
          prior,
        );
      }
      const both = (
        await db.query(
          `select ${calculate} first_value,maw3ady_private.booking_calculate($6,$7,$8::uuid[],null,$4,statement_timestamp(),false,null,$5) second_value`,
          [...params(first), second.shop, second.service, [second.addon]],
        )
      ).rows[0];
      assert.deepEqual(both.first_value.quote, quotes.get(first.shop));
      assert.deepEqual(both.second_value.quote, quotes.get(second.shop));
      await db.query("savepoint booking_scope_rejected_calculation");
      try {
        await assert.rejects(
          db.query(`select ${calculate}`, [...params(first).slice(0, 4), null]),
          (error) => error.code === "PT503",
        );
      } finally {
        await db.query(
          "rollback to savepoint booking_scope_rejected_calculation",
        );
        await db.query("release savepoint booking_scope_rejected_calculation");
      }
      assert.equal(
        (
          await db.query(
            "select current_setting('maw3ady.booking_read_shop',true) value",
          )
        ).rows[0].value,
        prior,
      );
      await db.query("savepoint booking_scope_timed_calculation");
      try {
        await db.query("set local statement_timeout='1ms'");
        await assert.rejects(
          db.query(`select ${calculate}`, params(first)),
          (error) => error.code === "57014",
        );
      } finally {
        await db.query("rollback to savepoint booking_scope_timed_calculation");
        await db.query("release savepoint booking_scope_timed_calculation");
      }
      assert.equal(
        (
          await db.query(
            "select current_setting('maw3ady.booking_read_shop',true) value",
          )
        ).rows[0].value,
        prior,
      );
    } finally {
      await db.query("rollback to savepoint booking_scope_restore_fixture");
      await db.query("release savepoint booking_scope_restore_fixture");
    }
  });
  return [
    "scoped calculation RLS covers all26 occupancy/source tables including shops.id and19 source shop_id paths: empty hint retains public/owner/customer scope, exact authorized hint narrows, foreign/nonexistent/malformed hints deny; ordinary raw/helper grants remain closed",
    "generic prepared RLS plans across all26 tables and both internal read/command roles reauthorize target and actor on every statement, including anonymous, mismatched session and unchanged-claims session expiry with exact rollback restoration",
    "calculator target scope restores its caller value after success/error and a real statement timeout, and two different-shop calls in one statement retain independent current quotes; fixture identities are database-only, not provider-session evidence",
  ];
}
