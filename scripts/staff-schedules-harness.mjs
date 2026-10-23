import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { staffMigrations } from "./staff-harness.mjs";
import { assertIdentityTypes } from "./onboarding-harness.mjs";
import {
  staffScheduleEvidenceReuse,
  assertStaffSchedulePlatform,
} from "./staff-schedules-evidence.mjs";

export const staffScheduleMigrations = [
  ...staffMigrations,
  "20261023191308_owner_staff_schedules_storage.sql",
  "20261023191316_owner_staff_schedules_commands.sql",
];

export async function reconstructStaffSchedules(state, h) {
  assert(state.ownerStaffSchedules);
  const reuse = await staffScheduleEvidenceReuse(
    state,
    h,
    staffScheduleMigrations,
  );
  if (reuse) {
    await h.owned(state);
    await assertStaffSchedulePlatform(state, h, reuse);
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
      "owner-staff-schedules-current-install",
    );
    const db = await h.connect(state);
    try {
      assert.equal(
        (await db.query("select version() value")).rows[0].value,
        reuse.postgresVersion,
      );
      assert.deepEqual(
        (
          await db.query(
            "select version from supabase_migrations.schema_migrations order by version",
          )
        ).rows.map((r) => r.version),
        staffScheduleMigrations.map((f) => f.slice(0, 14)),
      );
    } finally {
      await db.end();
    }
    assert.deepEqual(await h.sourceHashes(true), state.sourceHashes);
    state.ownerStaffSchedulesReconstructed = true;
    state.staffBuildReused = !!reuse.build;
    await h.saveState(state);
    await h.json(
      path.join(
        h.directory(state.project),
        "owner-staff-schedules-reconstruction.json",
      ),
      {
        at: new Date().toISOString(),
        currentInstallation: "passed",
        providerParity: "passed",
        reusedSql: reuse,
        sourceHashes: state.sourceHashes,
      },
    );
    console.log(
      "Staff schedules: Run02 SQL/types reused with matching inputs and provider catalog/images; fresh fifteen-migration installation passed. Build reuse: " +
        state.staffBuildReused,
    );
    return;
  }
  // Reconstruct the accepted thirteen-migration baseline once, without rerunning
  // its unchanged broad suites. New staff schedule schema and affected behavior are fresh.
  for (const file of staffMigrations.slice(1))
    await fs.copyFile(
      path.join(h.root, "supabase/migrations", file),
      path.join(state.workdir, "supabase/migrations", file),
    );
  state.migrations = staffMigrations;
  await h.saveState(state);
  await h.supabase(
    state,
    ["migration", "up", "--local", "--yes"],
    "owner-staff-schedules-baseline",
  );
  await h.owned(state);
  const db = await h.connect(state);
  const atomicity = [];
  const snapshot = async () => {
    const result = {};
    for (const [key, sql] of Object.entries({
      tables:
        "select n.nspname,c.relname,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      columns:
        "select n.nspname,c.relname,a.attname,a.attacl::text from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private') and a.attnum>0 and not a.attisdropped and a.attacl is not null order by 1,2,3",
      functions:
        "select n.nspname,p.proname,pg_get_userbyid(p.proowner) owner,pg_get_functiondef(p.oid) definition,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      policies:
        "select * from pg_policies where schemaname in ('public','maw3ady_private') order by schemaname,tablename,policyname",
      constraints:
        "select conrelid::regclass::text relation,conname,pg_get_constraintdef(oid) definition from pg_constraint where connamespace in ('public'::regnamespace,'maw3ady_private'::regnamespace) order by 1,2",
      roles:
        "select rolname,rolcanlogin,rolinherit,rolbypassrls from pg_roles where rolname like 'maw3ady_%' order by 1",
      memberships:
        "select pg_get_userbyid(roleid) role,pg_get_userbyid(member) member,pg_get_userbyid(grantor) grantor,admin_option,inherit_option,set_option from pg_auth_members order by 1,2,3",
    }))
      result[key] = (await db.query(sql)).rows;
    return result;
  };
  try {
    await h.json(
      path.join(
        h.directory(state.project),
        "owner-staff-schedules-owner-preflight.json",
      ),
      (
        await db.query(
          "select current_user,session_user,has_schema_privilege('maw3ady_admin_access','auth','USAGE') auth_usage,has_schema_privilege('maw3ady_admin_access','maw3ady_private','USAGE') private_usage,pg_get_userbyid(proowner) helper_owner,proacl::text from pg_proc where oid='maw3ady_private.admin_access_state()'::regprocedure",
        )
      ).rows,
    );
    for (const file of staffScheduleMigrations.slice(-2)) {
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
        `Staff migration probe: ${file}: ${failure?.code} ${failure?.message}`,
      );
      assert.deepEqual(
        await snapshot(),
        before,
        "Staff migration must roll back catalog and grants",
      );
      atomicity.push({ file, sqlstate: failure.code, rollback: true });
      await db.query(sql);
      await fs.copyFile(
        path.join(h.root, "supabase/migrations", file),
        path.join(state.workdir, "supabase/migrations", file),
      );
      state.migrations = staffScheduleMigrations.slice(
        0,
        staffScheduleMigrations.indexOf(file) + 1,
      );
      await h.saveState(state);
    }
  } finally {
    await db.end();
  }
  state.migrations = staffScheduleMigrations;
  await h.saveState(state);
  await h.creationOperation(state, "reset", () =>
    h.supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "owner-staff-schedules-reset",
    ),
  );
  await h.supabase(
    state,
    ["migration", "up", "--local"],
    "owner-staff-schedules-apply-again",
  );
  const checked = await h.connect(state);
  try {
    assert.deepEqual(
      (
        await checked.query(
          "select version from supabase_migrations.schema_migrations order by version",
        )
      ).rows.map((r) => r.version),
      staffScheduleMigrations.map((f) => f.slice(0, 14)),
    );
  } finally {
    await checked.end();
  }
  const { runStaffScheduleSqlTests } =
    await import("../tests/owner-staff-schedules/acceptance.mjs");
  const checks = await runStaffScheduleSqlTests(() => h.connect(state));
  await h.supabase(
    state,
    ["db", "advisors", "--local", "--type", "security", "--fail-on", "error"],
    "owner-staff-schedules-security-advisors",
  );
  await h.owned(state);
  const before = await h.inventory();
  const generated = await h.supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "owner-staff-schedules-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  for (const name of [
    "owner_staff_weekly_hours",
    "owner_staff_time_off",
    "owner_staff_time_off_detail",
    "mutate_owner_staff_schedule",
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
  state.ownerStaffSchedulesReconstructed = true;
  await h.saveState(state);
  await h.json(
    path.join(
      h.directory(state.project),
      "owner-staff-schedules-reconstruction.json",
    ),
    { atomicity, checks, before, after, previousHashes, finalHashes },
  );
}
