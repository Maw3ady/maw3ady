import assert from "node:assert/strict";
import { runOwnerStaffSqlTests } from "../owner-staff/acceptance.mjs";
import { runOwnerHoursSqlTests } from "../owner-hours/acceptance.mjs";
export const scheduleRpcs = [
  "owner_staff_weekly_hours",
  "owner_staff_time_off",
  "owner_staff_time_off_detail",
  "mutate_owner_staff_schedule",
];
export const scheduleTables = [
  "public.staff_weekly_hours",
  "public.staff_time_off",
  "maw3ady_private.staff_weekly_hours_history",
  "maw3ady_private.staff_time_off_history",
  "maw3ady_private.staff_schedule_mutations",
];
export const week = () =>
  Array.from({ length: 7 }, (_, weekday) => ({
    weekday,
    state: "unconfigured",
    intervals: [],
  }));
export async function runStaffScheduleSqlTests(connect) {
  const db = await connect(),
    checks = [];
  try {
    for (const caller of [
      "postgres",
      "anon",
      "authenticated",
      "service_role",
      "maw3ady_staff_schedule_read",
      "maw3ady_staff_schedule_command",
    ])
      for (const owner of [
        "maw3ady_service_identity",
        "maw3ady_service_read",
        "maw3ady_service_command",
        "maw3ady_hours_read",
        "maw3ady_hours_command",
        "maw3ady_staff_read",
        "maw3ady_staff_command",
        "maw3ady_staff_schedule_read",
        "maw3ady_staff_schedule_command",
      ])
        assert.deepEqual(
          (
            await db.query(
              "select admin_option,inherit_option,set_option,grantor=10 and (select rolsuper from pg_roles where oid=grantor) bootstrap from pg_auth_members where member=$1::regrole and roleid=$2::regrole",
              [caller, owner],
            )
          ).rows,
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
          `${caller} -> ${owner}`,
        );
    await db.query("begin");
    await db.query(
      "grant maw3ady_staff_schedule_read,maw3ady_staff_schedule_command to postgres with inherit true,set true",
    );
    for (const role of [
      "maw3ady_staff_schedule_read",
      "maw3ady_staff_schedule_command",
    ]) {
      assert(
        Object.values(
          (
            await db.query(
              "select rolcanlogin,rolsuper,rolinherit,rolbypassrls,rolcreatedb,rolcreaterole,rolreplication from pg_roles where rolname=$1",
              [role],
            )
          ).rows[0],
        ).every((v) => v === false),
      );
      for (const table of ["auth.users", "auth.sessions", "auth.mfa_factors"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE') or has_table_privilege($1,$2,'DELETE,TRIGGER') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
        );
      for (const table of scheduleTables.slice(2))
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'UPDATE') or has_table_privilege($1,$2,'DELETE,TRUNCATE') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
        );
      for (const fn of [
        "public.create_owner_staff(uuid,uuid,jsonb,jsonb)",
        "public.replace_owner_shop_hours(uuid,uuid,integer,jsonb)",
      ])
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,$2,'EXECUTE') allowed",
              [role, fn],
            )
          ).rows[0].allowed,
          false,
        );
    }
    for (const table of scheduleTables) {
      const r = (
        await db.query(
          "select relrowsecurity,relforcerowsecurity from pg_class where oid=$1::regclass",
          [table],
        )
      ).rows[0];
      assert(r.relrowsecurity && r.relforcerowsecurity);
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
        );
    }
    const functions = (
      await db.query(
        "select p.oid::regprocedure::text signature,p.proname,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) owner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1)",
        [scheduleRpcs],
      )
    ).rows;
    assert.equal(functions.length, 4);
    for (const fn of functions) {
      assert(fn.prosecdef && fn.proconfig.includes('search_path=""'));
      assert.equal(
        fn.owner,
        fn.proname === "mutate_owner_staff_schedule"
          ? "maw3ady_staff_schedule_command"
          : "maw3ady_staff_schedule_read",
      );
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,$2,'EXECUTE') allowed",
              [role, fn.signature],
            )
          ).rows[0].allowed,
          role === "authenticated",
        );
    }
    for (const fn of (
      await db.query(
        "select p.oid::regprocedure::text signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and (p.proname like 'staff_schedule_%' or p.proname='deny_staff_schedule_history_mutation')",
      )
    ).rows)
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,$2,'EXECUTE') allowed",
              [role, fn.signature],
            )
          ).rows[0].allowed,
          false,
        );
    checks.push(
      "four restricted RPC owners, closed helpers/tables, five forced-RLS tables, immutable privileges and no Auth/account/old-command authority",
    );
    const rejects = async (sql, values, code = "PT400") => {
      await db.query("savepoint rejection");
      try {
        await assert.rejects(db.query(sql, values), (e) => e.code === code);
      } finally {
        await db.query("rollback to savepoint rejection");
      }
    };
    const w = week();
    w[0] = {
      weekday: 0,
      state: "working",
      intervals: [
        { start: "12:01", end: "14:09" },
        { start: "09:00", end: "12:01" },
      ],
    };
    assert.deepEqual(
      (
        await db.query("select maw3ady_private.staff_schedule_days($1) value", [
          JSON.stringify(w),
        ])
      ).rows[0].value[0].intervals,
      [{ start: "09:00", end: "14:09" }],
    );
    for (const value of [
      null,
      {},
      [],
      w.slice(1),
      [...w].reverse(),
      w.map((d, i) => (i ? d : { ...d, state: "open" })),
      w.map((d, i) => (i ? d : { ...d, state: "closed" })),
      w.map((d, i) => (i ? d : { ...d, extra: true })),
      w.map((d, i) =>
        i ? d : { ...d, intervals: [{ start: "22:00", end: "02:00" }] },
      ),
      w.map((d, i) =>
        i
          ? d
          : {
              ...d,
              intervals: Array.from({ length: 4 }, (_, n) => ({
                start: `0${n}:00`,
                end: `0${n + 1}:00`,
              })),
            },
      ),
    ])
      await rejects("select maw3ady_private.staff_schedule_days($1)", [
        JSON.stringify(value),
      ]);
    for (const reason of ["a\nb", "\u007f", "x".repeat(201)])
      await rejects("select maw3ady_private.staff_schedule_fields($1)", [
        JSON.stringify({
          kind: "all_day",
          start_date: "2026-01-01",
          end_date: "2026-01-01",
          reason,
        }),
      ]);
    assert.equal(
      (
        await db.query(
          "select maw3ady_private.staff_schedule_fields($1)->>'reason' reason",
          [
            JSON.stringify({
              kind: "all_day",
              start_date: "2026-01-01",
              end_date: "2026-01-01",
              reason: "  \u00e9\ud83d\ude0a  ",
            }),
          ],
        )
      ).rows[0].reason,
      "\u00e9\ud83d\ude0a",
    );
    const constraints = (
      await db.query(
        "select conrelid::regclass::text relation,confrelid::regclass::text target,pg_get_constraintdef(oid) definition,confdeltype from pg_constraint where contype='f' and conrelid=any($1::regclass[]) order by 1,2,3",
        [scheduleTables],
      )
    ).rows;
    assert(constraints.every((c) => c.confdeltype === "a"));
    for (const definition of [
      "FOREIGN KEY (staff_id, shop_id) REFERENCES staff(id, shop_id)",
      "FOREIGN KEY (staff_id, shop_id, weekly_version) REFERENCES maw3ady_private.staff_weekly_hours_history(staff_id, shop_id, version)",
      "FOREIGN KEY (time_off_id, staff_id, shop_id, time_off_version) REFERENCES maw3ady_private.staff_time_off_history(time_off_id, staff_id, shop_id, version)",
    ])
      assert(
        constraints.some((c) => c.definition === definition),
        definition,
      );
    checks.push(
      "staff-only day states, pre-merge cap, strict weekly normalization, Unicode/control validation, tenant/resource/version foreign keys and restrictive deletion",
    );
    await db.query("rollback");
    // New policies/helper grants/audit vocabulary affect shared foundations.
    const regressions = {
      staff: await runOwnerStaffSqlTests(connect),
      hours: await runOwnerHoursSqlTests(connect),
    };
    checks.push(
      "affected staff/shop-hours effective grants and pure calendar/DST helper regressions freshly passed",
    );
    return {
      checks,
      constraints,
      regressions,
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
