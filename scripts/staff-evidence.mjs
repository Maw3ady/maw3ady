import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

// Run02's SQL component and build succeeded before its first API group failed.
// Reuse is component-specific; it never converts that failed run into a pass.
const sourceProject = "maw3ady-identity-20261023133944-0d3bfc";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const productionInput =
  /^(app\/|lib\/|components\/|middleware\.ts$|(?:next|tailwind)\.config\.ts$|(?:postcss|eslint)\.config\.mjs$|tsconfig\.json$|package(?:-lock)?\.json$|types\/)/;

// Exact reviewed presentation-only pair: white text for the staff create link.
// API/SQL barriers never consume CSS; build/browser evidence must be fresh.
const reviewedContrastOnly = (file, current, prior) =>
  file === "app/globals.css" &&
  prior[file] ===
    "5900b0a0745e6c6c0670c5e3f793140a5c8eb342aa2957d6089c148415ec334b" &&
  current[file] ===
    "19fc72f1d6a549812be8bb84b23010acfd3414b00533aacb70715eb93f652460";

async function buildHash(folder) {
  const files = [];
  async function walk(current) {
    for (const entry of (
      await fs.readdir(current, { withFileTypes: true })
    ).sort((a, b) => a.name.localeCompare(b.name))) {
      assert(!entry.isSymbolicLink(), "Build must not contain symlinks");
      const file = path.join(current, entry.name),
        relative = path.relative(folder, file).replaceAll("\\", "/");
      if (/^(cache|diagnostics)(\/|$)/.test(relative) || relative === "trace")
        continue;
      if (entry.isDirectory()) await walk(file);
      else files.push([relative, hash(await fs.readFile(file))]);
    }
  }
  await walk(folder);
  return hash(JSON.stringify(files));
}

export async function staffEvidenceReuse(state, h, migrations) {
  const dir = h.directory(sourceProject);
  let bytes, report;
  try {
    bytes = await fs.readFile(
      path.join(dir, "owner-staff-reconstruction.json"),
    );
    report = JSON.parse(bytes);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  assert.equal(report.atomicity.length, 2);
  assert(
    report.atomicity.every(
      (a) => a.rollback === true && a.sqlstate === "22012",
    ),
  );
  assert.equal(report.checks.checks.length, 2);
  const current = await h.sourceHashes(true),
    prior = report.finalHashes;
  const sqlInputs = [
    ...migrations.map((f) => "supabase/migrations/" + f),
    "tests/owner-staff/acceptance.mjs",
    "types/database.types.ts",
    "package.json",
    "package-lock.json",
  ];
  if (sqlInputs.some((f) => !prior[f] || current[f] !== prior[f])) return null;
  const evidence = {
    at: new Date().toISOString(),
    sourceProject,
    sourceReportSha256: hash(bytes),
    sqlInputs: Object.fromEntries(sqlInputs.map((f) => [f, current[f]])),
    sqlCoverage:
      "Run02 rollback probes, thirteen-migration seed-free reset, restricted grants/roles/FKs, advisors and generated types. Current disposable catalog installation/history is verified separately.",
    changedInputs: Object.keys(current).filter((f) => current[f] !== prior[f]),
    differences:
      "Acceptance-only corrections require fresh affected components. API and boundary evidence are separately gated against Run07 and Run09; browser runs fresh. Runner changes add explicit hash-gated component reuse; no implementation or SQL assertion changed. No Run02 API/browser evidence is reused.",
    build: null,
  };
  const appFiles = Object.keys(current).filter((f) => productionInput.test(f));
  if (
    appFiles.every((f) => current[f] === prior[f]) &&
    Object.keys(prior)
      .filter((f) => productionInput.test(f))
      .every((f) => current[f] === prior[f])
  ) {
    const processRecord = JSON.parse(
      await fs.readFile(path.join(dir, "application-process.json"), "utf8"),
    );
    assert.equal(processRecord.status, "stopped");
    const actual = await buildHash(path.join(h.root, ".next"));
    if (actual === processRecord.buildHash)
      evidence.build = {
        buildHash: actual,
        inputs: Object.fromEntries(appFiles.map((f) => [f, current[f]])),
        coverage:
          "Run02 production build; identical artifact bytes and application/dependency inputs. Fresh owned preview startup and all affected runtime assertions still required.",
      };
  }
  await h.json(
    path.join(h.directory(state.project), "owner-staff-reuse.json"),
    evidence,
  );
  return evidence;
}

// Run07's API component completed before its JWT barrier fixture failed.
// Only independent barrier/browser tests and this explicitly reviewed reuse
// orchestration may differ; every API, fixture, implementation and dependency
// input must match in both directions. The failed barrier is never reused.
export async function staffApiEvidenceReuse(current, root) {
  const project = "maw3ady-identity-20261023143438-39d00f";
  const file = path.join(
    root,
    ".supabase/identity-tests",
    project,
    "owner-staff-api-results.json",
  );
  let bytes;
  try {
    bytes = await fs.readFile(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const prior = JSON.parse(bytes);
  assert.equal(prior.passed, true);
  assert.equal(prior.checks.length, 8);
  // The runner exception is exactly the independently reviewed import and
  // API-call wrapper, not permission to change options, fixtures or runtime.
  if (
    prior.sourceHashes["scripts/test-identity-db.mjs"] !==
      "f3b38a3b3879c9ae788a52685ea6ae277b76c468b4434047071b8d3e18faf6bb" ||
    current["scripts/test-identity-db.mjs"] !==
      "dcaeecb6081a4e70eae262cc17b8ed1aa985b8b1c0a351c4f01e953b3982ba3c"
  )
    return null;
  const independentChanges = new Set([
    "tests/owner-staff/boundaries.mjs",
    "tests/owner-staff/browser.mjs",
    "scripts/staff-evidence.mjs",
    "scripts/test-identity-db.mjs",
  ]);
  const all = [
    ...new Set([...Object.keys(current), ...Object.keys(prior.sourceHashes)]),
  ];
  if (
    all.some(
      (f) =>
        !independentChanges.has(f) &&
        current[f] !== prior.sourceHashes[f] &&
        !reviewedContrastOnly(f, current, prior.sourceHashes),
    )
  )
    return null;
  const changedInputs = all.filter((f) => current[f] !== prior.sourceHashes[f]);
  console.log(
    "Owner staff: Run07's eight API groups reused with unchanged backend inputs and exact reviewed CSS-only difference; boundaries have a separate gate and browser runs fresh.",
  );
  return {
    ...prior,
    originalSourceHashes: prior.sourceHashes,
    reused: {
      project,
      reportSha256: hash(bytes),
      changedInputs,
      coverage:
        "Eight API groups only. API/fixture/dependency/backend inputs are identical. Exact CSS hash pair permits only the reviewed staff-link contrast fix, requiring fresh build/browser evidence. Runner changes add reviewed reuse wrappers and credential-free startup diagnostics; runtime setup/options stay unchanged. Boundaries have their own gate. Run07 remains a failed run.",
    },
  };
}

export async function staffBoundaryEvidenceReuse(current, root) {
  const project = "maw3ady-identity-20261023145949-67c509";
  const file = path.join(
    root,
    ".supabase/identity-tests",
    project,
    "owner-staff-boundary-results.json",
  );
  let bytes;
  try {
    bytes = await fs.readFile(file);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  const prior = JSON.parse(bytes);
  assert.equal(prior.checks.length, 6);
  assert.equal(prior.barriers.length, 27);
  if (
    prior.sourceHashes["scripts/test-identity-db.mjs"] !==
      "68da9cb88be82c4d98ba1fc77cd15d774cb36434ac582998f691e3f8e0b3e8f4" ||
    current["scripts/test-identity-db.mjs"] !==
      "dcaeecb6081a4e70eae262cc17b8ed1aa985b8b1c0a351c4f01e953b3982ba3c"
  )
    return null;
  const independentChanges = new Set([
    "tests/owner-staff/browser.mjs",
    "scripts/staff-evidence.mjs",
    "scripts/test-identity-db.mjs",
  ]);
  const all = [
    ...new Set([...Object.keys(current), ...Object.keys(prior.sourceHashes)]),
  ];
  if (
    all.some(
      (f) =>
        !independentChanges.has(f) &&
        current[f] !== prior.sourceHashes[f] &&
        !reviewedContrastOnly(f, current, prior.sourceHashes),
    )
  )
    return null;
  console.log(
    "Owner staff: Run09's six boundary groups / 27 observed barriers reused with unchanged boundary inputs; browser acceptance runs fresh.",
  );
  return {
    ...prior,
    originalSourceHashes: prior.sourceHashes,
    reused: {
      project,
      reportSha256: hash(bytes),
      changedInputs: all.filter((f) => current[f] !== prior.sourceHashes[f]),
      coverage:
        "Six boundary groups and 27 completed barriers only. Boundary/API/shared fixture, backend, migration and dependency inputs match. Browser assertions, exact reviewed CSS contrast hash pair and pinned reuse/diagnostic wrapper differ. The CSS fix requires fresh build/browser checks. Run09's browser failure is never reused as a pass.",
    },
  };
}
