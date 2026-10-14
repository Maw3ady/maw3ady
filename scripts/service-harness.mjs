import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { reviewMigrations } from "./shop-review-harness.mjs";
import { assertIdentityTypes } from "./onboarding-harness.mjs";

export const serviceMigrations = [
  ...reviewMigrations,
  "20261014160502_owner_service_storage.sql",
  "20261014160503_owner_service_commands.sql",
];

export async function reconstructOwnerServices(state, h) {
  assert(state.ownerServices && state.shopReviewReconstructed);
  await h.owned(state);
  const db = await h.connect(state);
  const atomicity = [];
  const snapshot = async () => {
    const result = {};
    for (const [key, sql] of Object.entries({
      tables:
        "select n.nspname,c.relname,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      functions:
        "select n.nspname,p.proname,pg_get_functiondef(p.oid) definition,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      policies:
        "select * from pg_policies where schemaname in ('public','maw3ady_private') order by schemaname,tablename,policyname",
      constraints:
        "select conrelid::regclass::text relation,conname,pg_get_constraintdef(oid) definition from pg_constraint where connamespace in ('public'::regnamespace,'maw3ady_private'::regnamespace) order by 1,2",
      roles:
        "select rolname,rolcanlogin,rolinherit,rolbypassrls from pg_roles where rolname like 'maw3ady_%' order by 1",
    }))
      result[key] = (await db.query(sql)).rows;
    return result;
  };
  try {
    await h.json(
      path.join(
        h.directory(state.project),
        "owner-service-owner-preflight.json",
      ),
      (
        await db.query(
          "select current_user,session_user,has_schema_privilege('maw3ady_admin_access','auth','USAGE') auth_usage,has_schema_privilege('maw3ady_admin_access','maw3ady_private','USAGE') private_usage,pg_get_userbyid(proowner) helper_owner,proacl::text from pg_proc where oid='maw3ady_private.admin_access_state()'::regprocedure",
        )
      ).rows,
    );
    for (const file of serviceMigrations.slice(-2)) {
      const sql = await fs.readFile(
        path.join(h.root, "supabase/migrations", file),
        "utf8",
      );
      const before = await snapshot();
      let failure;
      try {
        await db.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
      } catch (e) {
        failure = {
          code: e.code,
          message: e.message,
          position: e.position,
          context: e.where,
        };
        await h.json(
          path.join(h.directory(state.project), file + ".probe.json"),
          failure,
        );
      } finally {
        await db.query("rollback");
      }
      assert.equal(
        failure?.code,
        "22012",
        `Service migration probe: ${file}: ${failure?.code} ${failure?.message}`,
      );
      assert.deepEqual(
        await snapshot(),
        before,
        "Service migration must roll back catalog and grants",
      );
      atomicity.push({ file, sqlstate: failure.code, rollback: true });
      await db.query(sql);
      await fs.copyFile(
        path.join(h.root, "supabase/migrations", file),
        path.join(state.workdir, "supabase/migrations", file),
      );
      state.migrations = serviceMigrations.slice(
        0,
        serviceMigrations.indexOf(file) + 1,
      );
      await h.saveState(state);
    }
  } finally {
    await db.end();
  }
  state.migrations = serviceMigrations;
  await h.saveState(state);
  await h.creationOperation(state, "reset", () =>
    h.supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "owner-service-reset",
    ),
  );
  await h.supabase(
    state,
    ["migration", "up", "--local"],
    "owner-service-apply-again",
  );
  const checked = await h.connect(state);
  try {
    assert.deepEqual(
      (
        await checked.query(
          "select version from supabase_migrations.schema_migrations order by version",
        )
      ).rows.map((r) => r.version),
      serviceMigrations.map((f) => f.slice(0, 14)),
    );
  } finally {
    await checked.end();
  }
  const { runOwnerServiceSqlTests } =
    await import("../tests/services/acceptance.mjs");
  const checks = await runOwnerServiceSqlTests(() => h.connect(state));
  await h.supabase(
    state,
    ["db", "advisors", "--local", "--type", "security", "--fail-on", "error"],
    "owner-service-security-advisors",
  );
  await h.owned(state);
  const before = await h.inventory();
  const generated = await h.supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "owner-service-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  for (const name of [
    "owner_service_catalog",
    "owner_service_detail",
    "create_owner_service",
    "change_owner_service",
  ])
    assert(generated.includes(name));
  await h.owned(state);
  const after = await h.inventory();
  assert.deepEqual(
    after.containers.map((c) => c.id).sort(),
    before.containers.map((c) => c.id).sort(),
  );
  assert.deepEqual(after.volumes, before.volumes);
  const previousHashes = await h.sourceHashes(true);
  assert.deepEqual(previousHashes, state.sourceHashes);
  const prettier = await import("prettier");
  const file = path.join(h.root, "types/database.types.ts");
  await fs.writeFile(
    file,
    await prettier.format(generated, {
      ...(await prettier.resolveConfig(file)),
      filepath: file,
    }),
  );
  const finalHashes = await h.sourceHashes(true);
  assert.deepEqual(
    {
      ...finalHashes,
      "types/database.types.ts": previousHashes["types/database.types.ts"],
    },
    previousHashes,
  );
  state.sourceHashes = finalHashes;
  state.ownerServicesReconstructed = true;
  await h.saveState(state);
  await h.json(
    path.join(h.directory(state.project), "owner-service-reconstruction.json"),
    { atomicity, checks, before, after, previousHashes, finalHashes },
  );
}
