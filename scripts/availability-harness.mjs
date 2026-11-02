import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { staffScheduleMigrations } from "./staff-schedules-harness.mjs";
import { assertIdentityTypes } from "./onboarding-harness.mjs";
export const availabilityMigration =
  "20261024000442_owner_schedule_fit_preview.sql";
export const availabilityMigrations = [
  ...staffScheduleMigrations,
  availabilityMigration,
];

export async function reconstructAvailability(state, h) {
  assert(state.ownerAvailability && state.ownerStaffSchedules);
  await h.owned(state);
  // Only the new guarded target. Preserve all fifteen accepted source migrations.
  for (const file of staffScheduleMigrations.slice(1))
    await fs.copyFile(
      path.join(h.root, "supabase/migrations", file),
      path.join(state.workdir, "supabase/migrations", file),
    );
  state.migrations = staffScheduleMigrations;
  await h.saveState(state);
  await h.supabase(
    state,
    ["migration", "up", "--local", "--yes"],
    "availability-prerequisites",
  );
  const db = await h.connect(state),
    probes = [];
  try {
    const sql = await fs.readFile(
      path.join(h.root, "supabase/migrations", availabilityMigration),
      "utf8",
    );
    const snapshot = async () =>
      (
        await db.query(`select jsonb_build_object(
      'functions',(select jsonb_agg(to_jsonb(p) order by p.oid) from pg_proc p where pronamespace in ('public'::regnamespace,'maw3ady_private'::regnamespace)),
      'roles',(select jsonb_agg(to_jsonb(r) order by oid) from pg_roles r),
      'memberships',(select jsonb_agg(to_jsonb(m) order by roleid,member,grantor) from pg_auth_members m),
      'policies',(select jsonb_agg(to_jsonb(p) order by schemaname,tablename,policyname) from pg_policies p),
      'grants',(select jsonb_agg(jsonb_build_array(oid,relacl::text) order by oid) from pg_class where relnamespace in ('public'::regnamespace,'maw3ady_private'::regnamespace)),
      'indexes',(select jsonb_agg(to_jsonb(i) order by schemaname,indexname) from pg_indexes i where schemaname in ('public','maw3ady_private'))) value`)
      ).rows[0].value;
    const before = await snapshot();
    let error;
    try {
      await db.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
    } catch (e) {
      error = {
        code: e.code,
        message: e.message,
        position: e.position,
        context: e.where,
      };
    } finally {
      await db.query("rollback");
    }
    await h.json(
      path.join(
        h.directory(state.project),
        "availability-migration-first-probe.json",
      ),
      { at: new Date().toISOString(), error },
    );
    assert.equal(
      error?.code,
      "22012",
      `Availability migration probe: ${error?.code} ${error?.message}`,
    );
    assert.deepEqual(
      await snapshot(),
      before,
      "Migration rollback preserves full catalog and grants",
    );
    probes.push({ migration: availabilityMigration, rollback: true });
  } finally {
    await db.end();
  }
  await fs.copyFile(
    path.join(h.root, "supabase/migrations", availabilityMigration),
    path.join(state.workdir, "supabase/migrations", availabilityMigration),
  );
  state.migrations = availabilityMigrations;
  await h.saveState(state);
  await h.creationOperation(state, "reset", () =>
    h.supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "availability-reset",
    ),
  );
  await h.supabase(
    state,
    ["migration", "up", "--local"],
    "availability-apply-again",
  );
  const { runSql } = await import("../tests/availability/acceptance.mjs");
  const checks = await runSql(
    () => h.connect(state),
    (value) =>
      h.json(
        path.join(
          h.directory(state.project),
          "availability-sql-diagnostics.json",
        ),
        value,
      ),
  );
  await h.supabase(
    state,
    ["db", "advisors", "--local", "--type", "security", "--fail-on", "error"],
    "availability-security-advisors",
  );
  const generated = await h.supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "availability-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  assert(generated.includes("owner_schedule_fit"));
  const previousHashes = await h.sourceHashes(true);
  assert.deepEqual(previousHashes, state.sourceHashes);
  const prettier = await import("prettier"),
    file = path.join(h.root, "types/database.types.ts");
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
  state.availabilityReconstructed = true;
  await h.saveState(state);
  await h.json(
    path.join(h.directory(state.project), "availability-reconstruction.json"),
    { probes, checks, previousHashes, finalHashes },
  );
}
