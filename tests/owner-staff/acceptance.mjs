import assert from "node:assert/strict";
export const staffRpcs = [
  "owner_staff_catalog",
  "owner_staff_detail",
  "owner_staff_service_options",
  "create_owner_staff",
  "change_owner_staff",
];
export const staffTables = [
  "public.staff",
  "public.staff_services",
  "maw3ady_private.staff_history",
  "maw3ady_private.staff_history_services",
  "maw3ady_private.staff_mutations",
];
export async function runOwnerStaffSqlTests(connect) {
  const db = await connect(),
    checks = [];
  try {
    for (const caller of [
      "postgres",
      "anon",
      "authenticated",
      "service_role",
      "maw3ady_staff_read",
      "maw3ady_staff_command",
    ]) {
      for (const owner of [
        "maw3ady_service_identity",
        "maw3ady_service_read",
        "maw3ady_service_command",
        "maw3ady_hours_read",
        "maw3ady_hours_command",
        "maw3ady_staff_read",
        "maw3ady_staff_command",
      ]) {
        const memberships = (
          await db.query(
            "select admin_option,inherit_option,set_option,grantor=10 and (select rolsuper from pg_roles where oid=grantor) bootstrap from pg_auth_members where member=$1::regrole and roleid=$2::regrole",
            [caller, owner],
          )
        ).rows;
        // PostgreSQL 17 retains a bootstrap ADMIN-only creator grant that a
        // non-superuser CREATEROLE actor cannot revoke. No effective INHERIT/SET
        // grant may remain; clients and staff roles have no membership at all.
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
      "grant maw3ady_staff_read,maw3ady_staff_command to postgres with inherit true,set true",
    );
    for (const role of ["maw3ady_staff_read", "maw3ady_staff_command"]) {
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
    for (const column of ["created_by", "updated_by", "archived_by"]) {
      assert.equal(
        (
          await db.query(
            "select has_column_privilege('maw3ady_staff_read','public.staff',$1,'SELECT') allowed",
            [column],
          )
        ).rows[0].allowed,
        false,
      );
      assert.equal(
        (
          await db.query(
            "select has_column_privilege('maw3ady_staff_command','public.staff',$1,'SELECT') allowed",
            [column],
          )
        ).rows[0].allowed,
        true,
      );
    }
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from information_schema.columns where table_schema='maw3ady_private' and table_name='staff_mutations' and column_name='id' and data_type='uuid' and is_nullable='NO' and column_default='gen_random_uuid()'",
        )
      ).rows[0].n,
      1,
    );
    for (const table of staffTables) {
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
    for (const table of staffTables.slice(2))
      for (const role of ["maw3ady_staff_read", "maw3ady_staff_command"])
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
        [staffRpcs],
      )
    ).rows;
    assert.equal(functions.length, 5);
    for (const fn of functions) {
      assert(fn.prosecdef && fn.proconfig.includes('search_path=""'));
      assert(
        ["maw3ady_staff_read", "maw3ady_staff_command"].includes(fn.owner),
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
        "select p.oid::regprocedure::text signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and (p.proname like 'staff_%' or p.proname in ('mutate_staff','deny_staff_history_mutation'))",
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
      "effective roles, five RPC owners/execution, helper closure, all five forced-RLS tables, immutable privileges and no Auth grants",
    );
    const rejects = async (sql, values, code = "PT400") => {
      await db.query("savepoint expected_rejection");
      try {
        await assert.rejects(db.query(sql, values), (e) => e.code === code);
      } finally {
        await db.query("rollback to savepoint expected_rejection");
      }
    };
    for (const value of [
      { name: "x" },
      { name: "  " },
      { name: "a\nb" },
      { name: "a".repeat(101) },
      { name: "Name", user_id: "x" },
      { name: "Name", display_order: 0.5 },
      { name: "Name", display_order: 10000 },
      { name: "Name", display_order: null },
    ])
      await rejects("select maw3ady_private.staff_fields($1,true)", [
        JSON.stringify(value),
      ]);
    assert.deepEqual(
      (
        await db.query("select maw3ady_private.staff_fields($1,true) value", [
          JSON.stringify({ name: "  ?quipe ??  " }),
        ])
      ).rows[0].value,
      { name: "?quipe ??", display_order: 0 },
    );
    await rejects("select maw3ady_private.staff_fields($1,false)", [
      JSON.stringify({ name: "Name" }),
    ]);
    const ids = Array.from(
      { length: 100 },
      (_, i) => "10000000-0000-4000-8000-" + String(i).padStart(12, "0"),
    );
    assert.equal(
      (
        await db.query("select cardinality(maw3ady_private.staff_ids($1)) n", [
          JSON.stringify(ids),
        ])
      ).rows[0].n,
      100,
    );
    for (const value of [
      null,
      {},
      [null],
      ["invalid"],
      [ids[0], ids[0]],
      [...ids, "20000000-0000-4000-8000-000000000000"],
    ])
      await rejects("select maw3ady_private.staff_ids($1)", [
        JSON.stringify(value),
      ]);
    const constraints = (
      await db.query(
        "select conrelid::regclass::text relation,confrelid::regclass::text target,pg_get_constraintdef(oid) definition,confdeltype from pg_constraint where contype='f' and conrelid=any($1::regclass[]) order by 1,2,3",
        [staffTables],
      )
    ).rows;
    assert(constraints.every((c) => c.confdeltype === "a"));
    assert(
      constraints.some(
        (c) =>
          c.relation === "staff_services" &&
          c.target === "services" &&
          c.definition.includes("(service_id, shop_id)"),
      ),
    );
    assert(
      constraints.some(
        (c) =>
          c.relation.endsWith("staff_history_services") &&
          c.definition.includes("(staff_id, shop_id, version)"),
      ),
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from information_schema.columns where table_schema='public' and table_name='staff' and column_name in ('user_id','member_id','role','email','phone','photo_url','is_bookable')",
        )
      ).rows[0].n,
      0,
    );
    checks.push(
      "strict fields and complete UUID set, 100 cap, control/Unicode validation, relational tenant/version FKs, restrictive deletion, no account link",
    );
    return {
      checks,
      constraints,
      provenance: (
        await db.query("select version(),clock_timestamp() observed_at")
      ).rows[0],
    };
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
