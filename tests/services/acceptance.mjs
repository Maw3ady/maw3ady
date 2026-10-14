import assert from "node:assert/strict";

export async function runOwnerServiceSqlTests(connect) {
  const db = await connect();
  const checks = [];
  try {
    const roles = [
      "maw3ady_service_identity",
      "maw3ady_service_read",
      "maw3ady_service_command",
    ];
    for (const role of roles) {
      const r = (
        await db.query(
          "select rolcanlogin,rolsuper,rolinherit,rolbypassrls from pg_roles where rolname=$1",
          [role],
        )
      ).rows[0];
      assert(r && Object.values(r).every((v) => v === false));
      for (const caller of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select pg_has_role($1,$2,'USAGE') or pg_has_role($1,$2,'SET') allowed",
              [caller, role],
            )
          ).rows[0].allowed,
          false,
        );
    }
    for (const table of [
      "public.services",
      "public.service_price_history",
      "maw3ady_private.service_mutations",
    ]) {
      const r = (
        await db.query(
          "select relrowsecurity,relforcerowsecurity from pg_class where oid=$1::regclass",
          [table],
        )
      ).rows[0];
      assert(r.relrowsecurity && r.relforcerowsecurity);
      for (const caller of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege($1,$2,'DELETE,TRUNCATE,TRIGGER') allowed",
              [caller, table],
            )
          ).rows[0].allowed,
          false,
        );
    }
    for (const role of roles.slice(1))
      for (const table of ["auth.users", "auth.sessions", "auth.mfa_factors"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT,INSERT,UPDATE') allowed",
              [role, table],
            )
          ).rows[0].allowed,
          false,
        );
    for (const table of ["auth.users", "auth.sessions"])
      assert.equal(
        (
          await db.query(
            "select has_any_column_privilege('maw3ady_service_identity',$1,'INSERT,UPDATE') or has_table_privilege('maw3ady_service_identity',$1,'DELETE,TRUNCATE,TRIGGER') allowed",
            [table],
          )
        ).rows[0].allowed,
        false,
      );
    for (const [table, column] of [
      ["public.services", "version"],
      ["public.services", "deleted_at"],
      ["public.service_price_history", "id"],
      ["maw3ady_private.service_mutations", "normalization_version"],
      ["public.audit_log", "actor_admin_id"],
    ])
      assert.equal(
        (
          await db.query(
            "select has_column_privilege('maw3ady_service_command',$1,$2,'INSERT') allowed",
            [table, column],
          )
        ).rows[0].allowed,
        false,
      );
    const rpc = (
      await db.query(
        "select p.proname,p.prosecdef,p.provolatile,pg_get_userbyid(p.proowner) owner,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') anon,has_function_privilege('authenticated',p.oid,'EXECUTE') caller from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('owner_service_catalog','owner_service_detail','create_owner_service','change_owner_service') order by 1",
      )
    ).rows;
    assert.equal(rpc.length, 4);
    for (const r of rpc) {
      assert(
        r.prosecdef &&
          !r.anon &&
          r.caller &&
          r.proconfig.includes('search_path=""'),
      );
      const writing =
        r.proname.startsWith("create_") || r.proname.startsWith("change_");
      assert.equal(
        r.owner,
        writing ? "maw3ady_service_command" : "maw3ady_service_read",
      );
      assert.equal(r.provolatile, writing ? "v" : "s");
    }
    const exposed = (
      await db.query(
        "select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and (p.proname like '%service%' or p.proname='normalize_service_fields') and (has_function_privilege('anon',p.oid,'EXECUTE') or has_function_privilege('authenticated',p.oid,'EXECUTE'))",
      )
    ).rows;
    assert.deepEqual(exposed, []);
    for (const role of roles)
      assert.equal(
        (
          await db.query(
            "select pg_has_role(current_user,$1,'USAGE') or pg_has_role(current_user,$1,'SET') allowed",
            [role],
          )
        ).rows[0].allowed,
        false,
      );
    const identity = (
      await db.query(
        "select pronargs,prosecdef,pg_get_userbyid(proowner) owner,proconfig from pg_proc where oid='maw3ady_private.service_actor()'::regprocedure",
      )
    ).rows[0];
    assert(
      identity.pronargs === 0 &&
        identity.prosecdef &&
        identity.owner === "maw3ady_service_identity" &&
        identity.proconfig.includes('search_path=""'),
    );
    const index = (
      await db.query(
        "select indexdef from pg_indexes where schemaname='public' and indexname='services_shop_order'",
      )
    ).rows[0];
    assert(index?.indexdef.includes("(shop_id, display_order, id)"));
    for (const relation of [
      "public.services",
      "public.service_price_history",
      "maw3ady_private.service_mutations",
    ]) {
      const constraints = (
        await db.query(
          "select pg_get_constraintdef(oid) value from pg_constraint where conrelid=$1::regclass",
          [relation],
        )
      ).rows.map((r) => r.value);
      assert(
        constraints.some(
          (c) => c.startsWith("FOREIGN KEY") && c.includes("shop_id"),
        ),
      );
      assert(constraints.some((c) => c.startsWith("UNIQUE")));
    }
    checks.push(
      "closed direct grants, forced RLS, four restricted RPCs, caller-only identity owner without Auth writes",
    );
    await db.query("begin");
    await db.query(
      "grant maw3ady_service_read to postgres with inherit false,set true",
    );
    await db.query("set local role maw3ady_service_read");
    const start = "2026-01-01T00:00:00Z",
      end = "2026-01-31T00:00:00Z";
    for (const [t, status, clean, expected] of [
      [
        "2025-12-31T23:59:59.999999Z",
        "trialing",
        true,
        "entitlement_unavailable",
      ],
      [start, "trialing", true, "trial_available"],
      ["2026-01-30T23:59:59.999999Z", "trialing", true, "trial_available"],
      [end, "trialing", true, "trial_expired"],
      ["2026-01-31T00:00:00.000001Z", "trialing", true, "trial_expired"],
      [start, "expired", true, "entitlement_unavailable"],
      [end, "expired", true, "trial_expired"],
      [start, "active", true, "entitlement_unavailable"],
      [end, "past_due", true, "entitlement_unavailable"],
      [start, "trialing", false, "entitlement_unavailable"],
    ])
      assert.equal(
        (
          await db.query(
            "select maw3ady_private.service_trial_access($1,$1,$2,$3,$4,$5) result",
            [start, end, status, clean, t],
          )
        ).rows[0].result,
        expected,
      );
    await db.query("rollback");
    checks.push(
      "exact original-trial start/end microsecond boundaries; stale statuses and untrusted grace/paid state deny",
    );
    assert.equal(
      (await db.query("select count(*)::int n from public.services")).rows[0].n,
      0,
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from public.geography_localities",
        )
      ).rows[0].n,
      0,
    );
    assert.equal(
      (await db.query("select count(*)::int n from public.admin_users")).rows[0]
        .n,
      0,
    );
    checks.push("seed-free service/catalog/admin state");
    return checks;
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
