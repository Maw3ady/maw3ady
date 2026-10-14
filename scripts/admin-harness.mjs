import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {
  assertIdentityTypes,
  onboardingMigrations,
} from "./onboarding-harness.mjs";

export const adminMigration = "20261013164639_admin_totp_access.sql";
export const allMigrations = [...onboardingMigrations, adminMigration];

// No target selection or credentials here: all callbacks retain the existing
// engine identity, ownership, source-integrity and cleanup guards.
export async function reconstructAdmin(state, harness) {
  const {
    root,
    owned,
    connect,
    supabase,
    creationOperation,
    saveState,
    sourceHashes,
    json,
    directory,
    inventory,
  } = harness;
  assert(state.admin && state.onboardingReconstructed);
  await owned(state);
  const sql = await fs.readFile(
    path.join(root, "supabase/migrations", adminMigration),
    "utf8",
  );
  const db = await connect(state);
  try {
    let code;
    try {
      await db.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
    } catch (error) {
      code = error.code;
    } finally {
      await db.query("rollback");
    }
    assert.equal(code, "22012", "Admin migration must reach rollback probe");
    const residual = (
      await db.query(
        "select to_regprocedure('public.admin_access_state()') as fn, exists(select 1 from pg_roles where rolname='maw3ady_admin_access') as role",
      )
    ).rows[0];
    assert.deepEqual(residual, { fn: null, role: false });
  } finally {
    await db.end();
  }
  await fs.copyFile(
    path.join(root, "supabase/migrations", adminMigration),
    path.join(state.workdir, "supabase/migrations", adminMigration),
  );
  state.migrations = allMigrations;
  await saveState(state);
  await creationOperation(state, "reset", () =>
    supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "admin-reset",
    ),
  );
  await supabase(state, ["migration", "up", "--local"], "admin-apply-again");
  const checked = await connect(state);
  try {
    assert.deepEqual(
      (
        await checked.query(
          "select version from supabase_migrations.schema_migrations order by version",
        )
      ).rows.map((r) => r.version),
      allMigrations.map((f) => f.slice(0, 14)),
    );
  } finally {
    await checked.end();
  }
  const { runAdminSqlTests } = await import("../tests/admin/acceptance.mjs");
  const checks = await runAdminSqlTests(() => connect(state));
  await supabase(
    state,
    ["db", "advisors", "--local", "--type", "security", "--fail-on", "error"],
    "admin-security-advisors",
  );
  await owned(state);
  const before = await inventory();
  const generated = await supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "admin-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  assert(
    generated.includes("admin_access_state") &&
      generated.includes("admin_landing"),
  );
  await owned(state);
  const after = await inventory();
  assert.deepEqual(
    after.containers.map((c) => c.id).sort(),
    before.containers.map((c) => c.id).sort(),
  );
  assert.deepEqual(after.volumes, before.volumes);
  const previousHashes = await sourceHashes(true);
  assert.deepEqual(previousHashes, state.sourceHashes);
  const prettier = await import("prettier");
  const file = path.join(root, "types/database.types.ts");
  await fs.writeFile(
    file,
    await prettier.format(generated, {
      ...(await prettier.resolveConfig(file)),
      filepath: file,
    }),
  );
  const finalHashes = await sourceHashes(true);
  assert.deepEqual(
    {
      ...finalHashes,
      "types/database.types.ts": previousHashes["types/database.types.ts"],
    },
    previousHashes,
  );
  state.sourceHashes = finalHashes;
  state.adminReconstructed = true;
  await saveState(state);
  await json(path.join(directory(state.project), "admin-reconstruction.json"), {
    checks,
    atomicRollback: true,
    before,
    after,
    previousHashes,
    finalHashes,
  });
}
