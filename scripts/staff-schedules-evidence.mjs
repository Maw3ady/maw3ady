import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const sourceProject = "maw3ady-identity-20261023195035-c9ca61";
const sourceDigest =
  "67f744313de9c477be47b9d8f7682feb4404ddd85e94f170944d28691007179a";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const productionInput =
  /^(app\/|lib\/|components\/|middleware\.ts$|(?:next|tailwind)\.config\.ts$|(?:postcss|eslint)\.config\.mjs$|tsconfig\.json$|package(?:-lock)?\.json$|types\/)/;

// Only the reviewed source-list addition and early component-reuse branch may
// differ from Run02. All other captured orchestration/runtime inputs must match.
const reviewedExecutionChanges = {
  "scripts/test-identity-db.mjs": [
    "76fbd41089bd18cc70d241c88afc3e7500332b855ced82b5537aea4c7089d703",
    "7cd754158c7d7150441f1de64be6e89b40b224f3ba0384827e59735176cd59e8",
  ],
  "scripts/staff-schedules-harness.mjs": [
    "21c0a8500202787961a95d4cd649e99aa601125e4752cc1401db004f6a8e64c8",
    "be874a08c2b98758baca7f1cfc2fa114477638c8cc5086f8861544da35b7ef92",
  ],
};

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

// Run02 completed SQL/types and build, then failed an API list privacy assertion.
// Only those successful independent components can be reused. API/barrier/browser
// results from that failed run are never promoted to passes.
export async function staffScheduleEvidenceReuse(state, h, migrations) {
  let bytes;
  try {
    bytes = await fs.readFile(
      path.join(
        h.directory(sourceProject),
        "owner-staff-schedules-reconstruction.json",
      ),
    );
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  assert.equal(hash(bytes), sourceDigest, "Retained SQL/type report changed");
  const report = JSON.parse(bytes),
    prior = report.finalHashes,
    current = await h.sourceHashes(true);
  const executionInputs = [
    ...new Set([...Object.keys(current), ...Object.keys(prior)]),
  ].filter(
    (f) =>
      f.startsWith("scripts/") && f !== "scripts/staff-schedules-evidence.mjs",
  );
  if (
    executionInputs.some((f) => {
      if (current[f] && current[f] === prior[f]) return false;
      const pair = reviewedExecutionChanges[f];
      return !pair || prior[f] !== pair[0] || current[f] !== pair[1];
    })
  )
    return null;
  assert.equal(report.atomicity.length, 2);
  assert(
    report.atomicity.every(
      (a) => a.rollback === true && a.sqlstate === "22012",
    ),
  );
  assert.equal(report.checks.checks.length, 3);
  const sqlInputs = [
    ...migrations.map((f) => "supabase/migrations/" + f),
    "tests/owner-staff-schedules/acceptance.mjs",
    "tests/owner-staff/acceptance.mjs",
    "tests/owner-hours/acceptance.mjs",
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
    executionInputs: Object.fromEntries(
      executionInputs.map((f) => [f, current[f]]),
    ),
    reviewedExecutionChanges,
    sqlCoverage:
      "Run02's two rollback probes, fifteen-migration seed-free reset/reapplication, restricted grants/roles/FKs, affected staff/hours SQL assertions, advisors and generated types. Fresh installation/history and provider catalog/image/runtime parity are checked separately.",
    changedInputs: [
      ...new Set([...Object.keys(current), ...Object.keys(prior)]),
    ].filter((f) => current[f] !== prior[f]),
    differences:
      "API assertions changed and must run fresh. The added reuse module and reconstruction branch gate successful components; no migration or SQL assertion changed. No Run02 API/barrier/browser pass is claimed.",
    postgresVersion: report.checks.provenance.version,
    build: null,
  };
  const appFiles = [
    ...new Set([...Object.keys(current), ...Object.keys(prior)]),
  ].filter((f) => productionInput.test(f));
  if (appFiles.every((f) => current[f] && current[f] === prior[f])) {
    assert(
      !(await fs.readdir(h.root)).some(
        (name) => /^\.env(?:\.|$)/i.test(name) && name !== ".env.example",
      ),
      "Build reuse refuses repository dotenv input",
    );
    const processRecord = JSON.parse(
      await fs.readFile(
        path.join(h.directory(sourceProject), "application-process.json"),
        "utf8",
      ),
    );
    assert.equal(processRecord.status, "stopped");
    const actual = await buildHash(path.join(h.root, ".next"));
    if (actual === processRecord.buildHash)
      evidence.build = {
        buildHash: actual,
        inputs: Object.fromEntries(appFiles.map((f) => [f, current[f]])),
        coverage:
          "Run02 production build, identical artifact and bidirectional production/dependency inputs. Fresh owned startup and affected API/barrier/browser checks remain required.",
      };
  }
  return evidence;
}

export async function assertStaffSchedulePlatform(state, h, reuse) {
  const read = async (project, file) =>
    JSON.parse(
      await fs.readFile(path.join(h.directory(project), file), "utf8"),
    );
  assert.deepEqual(
    await read(state.project, "platform-catalog.json"),
    await read(reuse.sourceProject, "platform-catalog.json"),
    "SQL reuse requires identical provider catalog/roles/default privileges/Auth migration count",
  );
  const images = (report) =>
    report.services
      .map((s) => ({ image: s.image, imageId: s.imageId }))
      .sort((a, b) => a.image.localeCompare(b.image));
  assert.deepEqual(
    images(await read(state.project, "platform-services.json")),
    images(await read(reuse.sourceProject, "platform-services.json")),
    "SQL reuse requires identical provider images",
  );
}
