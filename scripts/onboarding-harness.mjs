import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";

export const identityMigration = "20261009000001_identity_foundation.sql";
export const onboardingMigrations = [
  identityMigration,
  "20261010000001_onboarding_reference_data.sql",
  "20261010000002_pending_shop_aggregate.sql",
  "20261010000003_onboarding_commands.sql",
];
const identityShapes = {
  user_profiles:
    "11fff214288cc4f3f9fcd38aff3c0ef14f95da62035349a752659349ee16fe3d",
  admin_users:
    "219c02292c2f8435b9b552f778f3c8a8e4eb393ba0ce3e59ef690ae18b3d7d07",
  user_language:
    "a89aa24d2c30af2d73a453269d2749b0e9767565d492d96a047338d9074fcff1",
  admin_role:
    "2771496d873720c5763046c008e20eabdb8da3a5fe8ed9da37bb9d9223579734",
};
export function assertIdentityTypes(source) {
  const tree = ts.createSourceFile(
    "database.types.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  assert.equal(
    tree.parseDiagnostics.length,
    0,
    "Generated type syntax changed",
  );
  const database = tree.statements.find(
    (s) => s.name?.text === "Database",
  )?.type;
  const publicSchema = database?.members?.find(
    (m) => m.name?.text === "public",
  )?.type;
  for (const [group, names] of [
    ["Tables", ["user_profiles", "admin_users"]],
    ["Enums", ["user_language", "admin_role"]],
  ]) {
    const members = publicSchema?.members?.find((m) => m.name?.text === group)
      ?.type?.members;
    for (const name of names) {
      const text = members
        ?.find((m) => m.name?.text === name)
        ?.getText(tree)
        .replace(/[;\s]/g, "");
      assert(text, "Required identity type missing");
      assert.equal(
        createHash("sha256").update(text).digest("hex"),
        identityShapes[name],
        `Committed identity type shape changed: ${name}`,
      );
    }
  }
}

// Lifecycle authority stays in test-identity-db: every callback retains its
// workdir/engine/ownership checks. This module cannot select a database itself.
export async function reconstructOnboarding(state, harness) {
  const {
    root,
    directory,
    owned,
    connect,
    saveState,
    supabase,
    creationOperation,
    sourceHashes,
    inventory,
    json,
  } = harness;
  assert(
    state.onboarding && state.application && !state.onboardingReconstructed,
  );
  await owned(state);
  const source = path.join(root, "supabase", "migrations");
  assert.deepEqual(
    (await fs.readdir(source)).filter((f) => f.endsWith(".sql")).sort(),
    [
      ...onboardingMigrations,
      "20261013164639_admin_totp_access.sql",
      "20261014104622_shop_review_storage.sql",
      "20261014104624_shop_review_commands.sql",
      "20261014160502_owner_service_storage.sql",
      "20261014160503_owner_service_commands.sql",
      "20261022135405_owner_hours_storage.sql",
      "20261022135407_owner_hours_commands.sql",
    ],
  );
  const destination = path.join(state.workdir, "supabase", "migrations");
  const probe = await connect(state);
  const atomicity = [];
  async function catalogSnapshot() {
    const values = {};
    for (const [name, sql] of Object.entries({
      objects:
        "select n.nspname,c.relname,c.relkind,c.relrowsecurity,c.relforcerowsecurity,c.relacl::text from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      functions:
        "select n.nspname,p.proname,pg_get_functiondef(p.oid) as definition,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','maw3ady_private') order by 1,2",
      roles:
        "select rolname,rolcanlogin,rolsuper,rolbypassrls from pg_roles where rolname like 'maw3ady_%' order by 1",
      policies:
        "select * from pg_policies where schemaname in ('public','maw3ady_private') or policyname='maw3ady_shop_identity_read' order by schemaname,tablename,policyname",
    }))
      values[name] = (await probe.query(sql)).rows;
    return values;
  }
  try {
    for (const file of onboardingMigrations.slice(1)) {
      const sql = await fs.readFile(path.join(source, file), "utf8");
      assert.match(sql, /commit;\s*$/i);
      const before = await catalogSnapshot();
      let failure;
      try {
        await probe.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
      } catch (error) {
        failure = error;
      } finally {
        await probe.query("rollback");
      }
      assert.equal(
        failure?.code,
        "22012",
        `Migration atomicity probe failed before injection: ${file} (${failure?.code ?? "none"})`,
      );
      assert.deepEqual(
        await catalogSnapshot(),
        before,
        "Failed migration left application objects/privileges behind",
      );
      atomicity.push({
        file,
        sqlstate: failure.code,
        rollback: true,
        sourceHash: createHash("sha256").update(sql).digest("hex"),
      });
      // Establish this exact dependency for the next rollback probe only. The
      // fresh CLI reset below discards all probes and records normal migrations.
      await probe.query(sql);
    }
  } finally {
    await probe.end();
  }
  await json(
    path.join(directory(state.project), "onboarding-migration-atomicity.json"),
    atomicity,
  );
  for (const file of onboardingMigrations)
    await fs.copyFile(path.join(source, file), path.join(destination, file));
  state.migrations = onboardingMigrations;
  await saveState(state);
  await creationOperation(state, "reset", () =>
    supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "onboarding-reset",
    ),
  );
  await supabase(
    state,
    ["migration", "up", "--local"],
    "onboarding-apply-again",
  );
  const db = await connect(state);
  try {
    const history = (
      await db.query(
        "select version,name from supabase_migrations.schema_migrations order by version",
      )
    ).rows;
    assert.deepEqual(
      history.map((r) => r.version),
      onboardingMigrations.map((m) => m.slice(0, 14)),
    );
    await json(
      path.join(directory(state.project), "onboarding-migration-history.json"),
      history,
    );
  } finally {
    await db.end();
  }
  const { runOnboardingCatalogTests } =
    await import("../tests/onboarding/acceptance.mjs");
  const catalog = await runOnboardingCatalogTests(() => connect(state));
  await json(
    path.join(directory(state.project), "onboarding-catalog.json"),
    catalog,
  );
  // The pinned CLI's short-lived pg-meta helper uses this project's explicit
  // network and local config. No --db-url, --linked or remote identifier exists.
  // A timeout retains the existing uncertainCompletion stop-before-cleanup guard.
  await owned(state);
  const before = await inventory();
  await json(path.join(directory(state.project), "types-before.json"), before);
  const generated = await supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "onboarding-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  assert(
    generated.includes("submit_shop_application") &&
      generated.includes("geography_localities"),
    "Generated types omit the live onboarding catalog",
  );
  await owned(state);
  const after = await inventory();
  assert.deepEqual(
    after.containers.map((c) => c.id).sort(),
    before.containers.map((c) => c.id).sort(),
    "Type-generation helper did not exit cleanly",
  );
  assert.deepEqual(
    after.volumes,
    before.volumes,
    "Type generation changed volumes",
  );
  await json(path.join(directory(state.project), "types-after.json"), after);
  const typeFile = path.join(root, "types", "database.types.ts");
  const previousHashes = await sourceHashes(true);
  assert.deepEqual(previousHashes, state.sourceHashes);
  // Formatting is deterministic and produces the exact generated artifact the
  // build consumes. Only this recorded file may transition during acceptance.
  const prettier = await import("prettier");
  await fs.writeFile(
    typeFile,
    await prettier.format(generated, {
      ...(await prettier.resolveConfig(typeFile)),
      filepath: typeFile,
    }),
  );
  const finalHashes = await sourceHashes(true);
  assert.deepEqual(
    {
      ...finalHashes,
      "types/database.types.ts": previousHashes["types/database.types.ts"],
    },
    previousHashes,
    "Unrelated source changed during generation",
  );
  state.sourceHashes = finalHashes;
  state.onboardingReconstructed = true;
  await saveState(state);
  await json(path.join(directory(state.project), "onboarding-types.json"), {
    previousHashes,
    finalHashes,
    generatedFrom: state.project,
    catalogChecks: catalog.checks,
    passed: true,
  });
  console.log(
    "Onboarding reconstructed with zero locations; identity shapes preserved; live types generated.",
  );
}
