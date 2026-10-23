import assert from "node:assert/strict";
export const hoursRpcs = [
  "owner_shop_hours",
  "replace_owner_shop_hours",
  "owner_shop_closures",
  "owner_shop_closure_detail",
  "create_owner_shop_closure",
  "change_owner_shop_closure",
];
export const hoursTables = [
  "public.shop_weekly_hours",
  "public.shop_closures",
  "maw3ady_private.shop_hours_history",
  "maw3ady_private.shop_closure_history",
  "maw3ady_private.hours_mutations",
];
export async function runOwnerHoursSqlTests(connect) {
  const db = await connect(),
    checks = [];
  try {
    for (const caller of [
      "postgres",
      "anon",
      "authenticated",
      "service_role",
      "maw3ady_hours_read",
      "maw3ady_hours_command",
    ]) {
      for (const owner of [
        "maw3ady_service_identity",
        "maw3ady_service_read",
        "maw3ady_service_command",
        "maw3ady_hours_read",
        "maw3ady_hours_command",
      ]) {
        const memberships = (
          await db.query(
            "select admin_option,inherit_option,set_option,grantor=10 and (select rolsuper from pg_roles where oid=grantor) bootstrap from pg_auth_members where member=$1::regrole and roleid=$2::regrole",
            [caller, owner],
          )
        ).rows;
        // PostgreSQL 17 retains a bootstrap ADMIN-only creator grant that a
        // non-superuser CREATEROLE actor cannot revoke. No effective INHERIT/SET
        // grant may remain; clients and hours roles have no membership at all.
        assert.deepEqual(
          memberships,
          caller === "postgres"
            ? [
                {
                  admin_option: true,
                  inherit_option: false,
                  set_option: false,
                  bootstrap: true,
                },
              ]
            : [],
          `Exact residual membership: ${caller} -> ${owner}`,
        );
      }
    }
    await db.query("begin");
    await db.query(
      "grant maw3ady_hours_read,maw3ady_hours_command to postgres with inherit true,set true",
    );
    for (const role of ["maw3ady_hours_read", "maw3ady_hours_command"]) {
      const flags = (
        await db.query(
          "select rolcanlogin,rolsuper,rolinherit,rolbypassrls,rolcreatedb,rolcreaterole,rolreplication from pg_roles where rolname=$1",
          [role],
        )
      ).rows[0];
      assert(flags && Object.values(flags).every((v) => v === false));
      for (const caller of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select pg_has_role($1,$2,'USAGE') or pg_has_role($1,$2,'SET') allowed",
              [caller, role],
            )
          ).rows[0].allowed,
          false,
          `Client cannot inherit or set role: ${caller} -> ${role}`,
        );
      for (const table of ["auth.users", "auth.sessions", "auth.mfa_factors"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
          `No Auth grants: ${role} ${table}`,
        );
    }
    for (const table of hoursTables) {
      const flags = (
        await db.query(
          "select relrowsecurity,relforcerowsecurity from pg_class where oid=$1::regclass",
          [table],
        )
      ).rows[0];
      assert(flags.relrowsecurity && flags.relforcerowsecurity);
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
          `No direct client table grants: ${role} ${table}`,
        );
    }
    for (const table of hoursTables.slice(2))
      for (const role of ["maw3ady_hours_read", "maw3ady_hours_command"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'UPDATE') or has_table_privilege($1,$2,'DELETE,TRUNCATE') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
          `Immutable history privileges: ${role} ${table}`,
        );
    const functions = (
      await db.query(
        "select p.oid::regprocedure::text signature,p.proname,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) owner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1)",
        [hoursRpcs],
      )
    ).rows;
    assert.equal(functions.length, 6);
    for (const fn of functions) {
      assert(fn.prosecdef && fn.proconfig.includes('search_path=""'));
      assert(
        ["maw3ady_hours_read", "maw3ady_hours_command"].includes(fn.owner),
      );
      for (const role of ["anon", "service_role", "authenticated"])
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,$2,'EXECUTE') allowed",
              [role, fn.signature],
            )
          ).rows[0].allowed,
          role === "authenticated",
          `RPC execute: ${role} ${fn.signature}`,
        );
    }
    const helpers = (
      await db.query(
        "select p.oid::regprocedure::text signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and (p.proname like 'hours_%' or p.proname in ('mutate_hours','deny_hours_history_mutation'))",
      )
    ).rows;
    for (const fn of helpers)
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,$2,'EXECUTE') allowed",
              [role, fn.signature],
            )
          ).rows[0].allowed,
          false,
          `Private helper execute: ${role} ${fn.signature}`,
        );
    checks.push(
      "effective roles, six RPC owners/execution, helper closure, all five forced-RLS tables, immutable privileges and no Auth grants",
    );
    const week = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      state: "unconfigured",
      intervals: [],
    }));
    week[0] = {
      weekday: 0,
      state: "open",
      intervals: [
        { start: "12:00", end: "14:00" },
        { start: "09:00", end: "12:00" },
      ],
    };
    assert.deepEqual(
      (
        await db.query("select maw3ady_private.hours_days($1) value", [
          JSON.stringify(week),
        ])
      ).rows[0].value[0].intervals,
      [{ start: "09:00", end: "14:00" }],
    );
    const rejects = async (sql, values, code = "PT400") => {
      await db.query("savepoint expected_rejection");
      try {
        await assert.rejects(db.query(sql, values), (e) => e.code === code);
      } finally {
        await db.query("rollback to savepoint expected_rejection");
      }
    };
    for (const intervals of [
      [{ start: "22:00", end: "02:00" }],
      [{ start: "00:00", end: "00:00" }],
      [{ start: "24:00", end: "24:00" }],
      [
        { start: "09:00", end: "12:00" },
        { start: "11:00", end: "14:00" },
      ],
      Array.from({ length: 4 }, (_, i) => ({
        start: `0${i}:00`,
        end: `0${i}:30`,
      })),
    ])
      await rejects("select maw3ady_private.hours_days($1)", [
        JSON.stringify(week.map((d, i) => (i ? d : { ...d, intervals }))),
      ]);
    await rejects("select maw3ady_private.hours_date('2026-02-30')");
    await rejects("select maw3ady_private.hours_date('2100-01-01')");
    checks.push(
      "strict seven-day normalization, overlap/overnight/count/minute/date denials",
    );
    for (const [local, offset, utc] of [
      ["2026-10-24T23:30", "+03:00", "2026-10-24T20:30:00.000Z"],
      ["2026-10-24T23:30", "+02:00", "2026-10-24T21:30:00.000Z"],
    ])
      assert.equal(
        (
          await db.query("select maw3ady_private.hours_timed($1,$2) value", [
            local,
            offset,
          ])
        ).rows[0].value.toISOString(),
        utc,
      );
    await rejects(
      "select maw3ady_private.hours_timed('2026-03-29T00:30','+02:00')",
    );
    await rejects(
      "select maw3ady_private.hours_timed('2026-03-29T00:30','+03:00')",
    );
    await rejects(
      "select maw3ady_private.hours_timed('2026-10-24T23:30','+04:00')",
    );
    for (const [date, utc] of [
      ["2026-03-29", "2026-03-28T22:00:00.000Z"],
      ["2026-03-30", "2026-03-29T21:00:00.000Z"],
      ["2026-10-24", "2026-10-23T21:00:00.000Z"],
      ["2026-10-25", "2026-10-24T22:00:00.000Z"],
    ])
      assert.equal(
        (
          await db.query(
            "select maw3ady_private.hours_day_boundary($1) value",
            [date],
          )
        ).rows[0].value.toISOString(),
        utc,
      );
    checks.push(
      "PostgreSQL Beirut gap/fold explicit offsets and 23/25-hour calendar-day vectors (helper tests only)",
    );
    const recurring = (
      await db.query(
        "select count(*)::integer minutes from generate_series('2026-10-24T19:00Z'::timestamptz,'2026-10-24T23:00Z'::timestamptz,interval '1 minute') t where (t at time zone 'Asia/Beirut')::time >= time '23:15' and (t at time zone 'Asia/Beirut')::time < time '23:45'",
      )
    ).rows[0].minutes;
    assert.equal(recurring, 60);
    checks.push(
      "future recurrence specification fixture includes both separated fold segments; no availability endpoint claimed",
    );
    return {
      checks,
      provenance: (
        await db.query(
          "select version(),current_setting('TimeZone') process_zone,clock_timestamp() observed_at",
        )
      ).rows[0],
    };
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
