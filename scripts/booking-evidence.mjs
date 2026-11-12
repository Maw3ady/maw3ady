import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const project = "maw3ady-identity-20261105155513-d56b0a";
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

// These earlier runner/test changes are outside the independent build inputs.
const reviewedPairs = {
  "tests/booking/prerequisite-regressions.mjs": [
    undefined,
    "3c8fc8dcbea2cd67013b28d6399b446557a210a4930edc5040333ff912e88e90",
  ],
  "tests/booking/insert-diagnostic.mjs": [
    undefined,
    "0052c59a8205bfbef20d5e127aa2115ed6ee1985438741ab14e457e2e1d11301",
  ],
  "scripts/test-identity-db.mjs": [
    "4a0bf94e220f540d4607989553cca8d07b2737261e7b9ecaaacb8d6cec9ad4c1",
    "6303626ea43f6d2076f6b1f0dee7276737491af73b5b8256d5d605d6f175cff0",
  ],
  "scripts/booking-harness.mjs": [
    "b58f74f02edcc46bda8f1c8f72cc4f1636aba972cf32b2add861df0df98e222d",
    "f5ce3aa028a438407c24ff36e7227e78c11c2699ca05a5df6d21c7647e54d819",
  ],
  "tests/booking/load-cases.mjs": [
    "c0f217b9fdeeabb5945de85f26749021203a6e79f49d3ef911acf13d1d70b749",
    "b10ff8f9d2599ec300867d51628e4ed9e597f927b7854b75fe1464d592b57d1e",
  ],
};

// Integrated05 completed the rollback/catalog phases and exactly the 32
// database groups before runRaces. Its parent run FAILED and is never reused
// as a completed suite. Only these reviewed harness/diagnostic changes can
// differ; product code, SQL, fixtures used by the prefix and dependencies match.
// The exact readiness-helper addition and its import/call/manifest entry only
// gate later fixtures on the same reconstructed DB; they supply no acceptance.
const prefixReviewedPairs = {
  "scripts/test-identity-db.mjs": [
    "57e293bba9dc2f00f562d1d4faa89bfaecd7716e7e68481f29dbe34fc9cfb0d3",
    "6303626ea43f6d2076f6b1f0dee7276737491af73b5b8256d5d605d6f175cff0",
  ],
  "scripts/booking-harness.mjs": [
    "f5ce3aa028a438407c24ff36e7227e78c11c2699ca05a5df6d21c7647e54d819",
    "788024751f3011e9d997e02ae90e53c073dabdadc0e28388e07f9cb3b4626e47",
  ],
  "scripts/booking-readiness.mjs": [
    undefined,
    "bcc9803fc45824bc8ee665a986663229cef366a696c8c98ce1849451bc3c864a",
  ],
  "tests/booking/database.mjs": [
    "c92945ac5d89bb560c5d2944431e5af314968b029d3151825de0a7dda0e5c492",
    "606b20a2ca8b8440698feb1b67451b9659752996b0596bf4a6cea7402e2bbce4",
  ],
  "tests/booking/races.mjs": [
    "bd2ca2397a9f60940fe64c65fd68d003fe47f68e61d1820aa4b5a4935a39065f",
    "d3923c157f21b74827607f548995e1e06e0e0c93b53d9c4eb8d1791c4a70fad3",
  ],
  "tests/booking/race-observations.mjs": [
    undefined,
    "aa85f0f071955308f097126426c8c5a3126fb37eb384cbe05dd13701b4d15540",
  ],
};

// These changes are SQL/test-only and do not enter the compiled application.
// The SQL/read-scope pairs are NOT exceptions for database-phase reuse:
// those gates bind Integrated05, which freshly checked this changed migration.
const buildOnlyReviewedPairs = {
  ...prefixReviewedPairs,
  "supabase/migrations/20261102172645_booking_transactions_and_availability.sql":
    [
      "301e866fbbb18bcfd2d103448bfdadc62666cdb7716a85148f555c8debeced97",
      "d10638f85a9db640fdf199cab18561004a99dfc49b088afea9fd75f113fd892c",
    ],
  "tests/booking/read-scope-cases.mjs": [
    "9fb45db22bafc351d3020a5aef0e10c2a6d3679587b06c6088fa3aeebd4b3413",
    "785cad1c5dfc23205b3bf6934f212f163a8104009d1f15f535e54a971d3bbee9",
  ],
};

export async function bookingEvidenceReuse(state, h) {
  const dir = h.directory(project);
  const read = async (name) => {
    const bytes = await fs.readFile(path.join(dir, name));
    return { value: JSON.parse(bytes), sha256: digest(bytes) };
  };
  let atomicity,
    catalog,
    comparison,
    platform,
    failure,
    reconstruction,
    load,
    priorState;
  try {
    [
      atomicity,
      catalog,
      comparison,
      platform,
      failure,
      reconstruction,
      load,
      priorState,
    ] = await Promise.all([
      read("booking-migration-atomicity.json"),
      read("booking-catalog-database-results.json"),
      read("comparison.json"),
      read("booking-platform.json"),
      read("booking-db-first-failure.json"),
      read("booking-reconstruction.json"),
      read("booking-load-timings.json"),
      read("state.json"),
    ]);
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  assert.equal(
    atomicity.sha256,
    "0f135d74435bb7e58fe8e030903ff6916fed397a7c7480dbc90958aa97fc579b",
  );
  assert.equal(
    catalog.sha256,
    "f130967e5e26aeb9b030c5b593ac174ba34f551c45ddfd4d7000032ed91585fb",
  );
  for (const [artifact, hash] of [
    [
      failure,
      "e6fb5d58134b5f17135c73ad7db15b24bf10cdb4fc4bc09ffc57c2f6c7c73c42",
    ],
    [
      reconstruction,
      "b653a5dd40388920a77dc2d230437fb9c8570cca07cdffd4ae80f61ca1b972f6",
    ],
    [load, "3b414c58d25c3ea8060723cec20d1aad863d1971a4af6ff092c84a0afb7d3b8b"],
    [
      comparison,
      "bfd9c5522a895c0e19418e74f6e33978631c22c04f51a027e65618d78094ec13",
    ],
    [
      platform,
      "3107a8c000b92791b9c765e6bca5848457e762e01e73cd3437e830538a587da3",
    ],
    [
      priorState,
      "276149dda4b9eb6eec57ef60741f11c64597bb903d9fd2b4a5c72fa0bb77262b",
    ],
  ])
    assert.equal(artifact.sha256, hash);
  assert.deepEqual(comparison.value, { differences: [], autonomous: [] });
  assert.equal(atomicity.value.probes.length, 4);
  assert(
    atomicity.value.probes.every(
      (probe) => probe.rollback === true && probe.injected_sqlstate === "22012",
    ),
  );
  assert.equal(catalog.value.checks.length, 10);
  assert.equal(
    failure.value.stage,
    "C11 ordinary staff time off writer race: create",
  );
  assert.equal(failure.value.error.code, "ERR_ASSERTION");
  assert(
    failure.value.error.message.startsWith(
      "staff time off/create: entitlement_unavailable",
    ),
  );
  assert.equal(failure.value.checks.length, 32);
  assert.deepEqual(
    reconstruction.value.finalHashes,
    catalog.value.sourceHashes,
  );
  assert.deepEqual(priorState.value.sourceHashes, catalog.value.sourceHashes);
  assert.equal(priorState.value.project, project);
  const current = await h.sourceHashes(true);
  assert.deepEqual(current, state.sourceHashes);
  if (
    current["scripts/booking-readiness.mjs"] !==
    prefixReviewedPairs["scripts/booking-readiness.mjs"][1]
  )
    return null;
  assert.equal(
    current["scripts/booking-evidence.mjs"],
    digest(await fs.readFile(fileURLToPath(import.meta.url))),
  );
  const prior = catalog.value.sourceHashes;
  const all = [...new Set([...Object.keys(prior), ...Object.keys(current)])];
  for (const file of all) {
    if (
      file === "scripts/booking-evidence.mjs" &&
      prior[file] ===
        "2d188d9b18986aa9198dc52b98cbba0b4b4bb5b9dd527759abb7f1db4290c923"
    )
      continue;
    if (prior[file] === current[file]) continue;
    const pair = prefixReviewedPairs[file];
    if (!pair || pair[0] !== prior[file] || pair[1] !== current[file])
      return null;
  }
  // The probe ran before live type generation; every migration/runner/dependency
  // input must also match its own manifest under the same reviewed exceptions.
  for (const [file, expected] of Object.entries(atomicity.value.sourceHashes)) {
    if (current[file] === expected) continue;
    if (
      file === "scripts/booking-evidence.mjs" &&
      expected ===
        "2d188d9b18986aa9198dc52b98cbba0b4b4bb5b9dd527759abb7f1db4290c923"
    )
      continue;
    const pair = prefixReviewedPairs[file];
    if (!pair || pair[0] !== expected || pair[1] !== current[file]) return null;
  }
  const currentPlatform = JSON.parse(
    await fs.readFile(
      path.join(h.directory(state.project), "booking-platform.json"),
    ),
  );
  if (JSON.stringify(currentPlatform) !== JSON.stringify(platform.value))
    return null;
  const provenance = {
    project,
    artifacts: {
      "booking-migration-atomicity.json": atomicity.sha256,
      "booking-catalog-database-results.json": catalog.sha256,
      "comparison.json": comparison.sha256,
      "booking-platform.json": platform.sha256,
      "booking-db-first-failure.json": failure.sha256,
      "booking-reconstruction.json": reconstruction.sha256,
      "booking-load-timings.json": load.sha256,
      "state.json": priorState.sha256,
    },
    originalSourceHashes: prior,
    currentSourceHashes: current,
    changedInputs: all.filter((file) => prior[file] !== current[file]),
    coverage:
      "Reused Integrated05 four rollback probes, ten catalog SQL groups and the exact ordered32 completed booking prefix groups only. Original failure, reconstructed source map, retained state bytes, load results, platform and zero-difference cleanup are separately pinned. No credentials from retained state are projected. All implementation/migration/dependency inputs match; exact reviewed test changes preserve the old prefix and fresh fixture setup, add bounded diagnostics and select the uncompleted race/lifecycle/authority tail. Fresh reset/tracking/advisors/types remain required. Every runRaces case reruns because that group never completed; no partial race success is reused. A real ordinary primary booking makes final atomicity counts nonempty. No application acceptance is reused. Integrated05 remains failed overall and its entitlement cause unproved.",
  };
  await h.json(
    path.join(h.directory(state.project), "booking-evidence-reuse.json"),
    provenance,
  );
  console.log(
    "Booking: reusing Integrated05 four rollback probes, ten catalog groups and32 completed prefix groups under exact reviewed input hashes; fresh reset, all incomplete races and application acceptance remain required.",
  );
  return {
    probes: atomicity.value.probes,
    catalogChecks: catalog.value.checks,
    completedPrefix: failure.value.checks,
    provenance,
  };
}

// This independently completed build is reusable only with identical source
// inputs and output bytes. The runner/reuse-helper edits are the sole reviewed
// exceptions, plus the exact new prerequisite API test and SQL-only correction;
// none is compiled into
// the product. This does not reuse an
// application result or bypass reconstruction, live types, or preview guards.
export async function bookingBuildEvidenceReuse(state, h) {
  assert(
    state.booking && !state.bookingDatabaseOnly && !state.bookingCompileOnly,
  );
  const evidence = path.join(h.root, ".supabase/booking-resume-20261105");
  let manifestBytes, logBytes;
  try {
    [manifestBytes, logBytes] = await Promise.all([
      fs.readFile(path.join(evidence, "build-independent01.json")),
      fs.readFile(path.join(evidence, "build-independent01.log")),
    ]);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  assert.equal(
    digest(manifestBytes),
    "52b234701e332835562c8ba64b144ec08fd0500fda4e3000246ccbb961b4695c",
  );
  assert.equal(
    digest(logBytes),
    "4686e31716b160eada5971f0ae372c194df7be0fb76413c887a2b8f9016ed55b",
  );
  const manifest = JSON.parse(manifestBytes);
  assert.equal(manifest.exit_code, 0);
  assert.equal(
    digest(JSON.stringify(manifest.build_files)),
    manifest.build_hash,
  );
  const current = await h.sourceHashes(true);
  assert.deepEqual(current, state.sourceHashes);
  if (
    current["scripts/booking-readiness.mjs"] !==
    prefixReviewedPairs["scripts/booking-readiness.mjs"][1]
  )
    return false;
  assert.equal(
    current["scripts/booking-evidence.mjs"],
    digest(await fs.readFile(fileURLToPath(import.meta.url))),
    "Build evidence must bind the executing reuse helper",
  );
  const prior = manifest.source_hashes;
  const all = [...new Set([...Object.keys(prior), ...Object.keys(current)])];
  for (const file of all) {
    if (prior[file] === current[file]) continue;
    if (
      file === "scripts/test-identity-db.mjs" &&
      prior[file] ===
        "395ed550a891f8d5938d6d60f3878f7371848f4d62ee6cb571a709c693594990" &&
      current[file] === reviewedPairs[file][1]
    )
      continue;
    if (
      file === "scripts/booking-evidence.mjs" &&
      prior[file] ===
        "100f3694a514f1ef9dac17fcf9509c3ba1c76c961446812c235b3876a968699e" &&
      /^[a-f0-9]{64}$/.test(current[file] ?? "")
    )
      continue;
    if (
      file === "tests/booking/prerequisite-regressions.mjs" &&
      prior[file] === undefined &&
      current[file] === reviewedPairs[file][1]
    )
      continue;
    const buildPair = buildOnlyReviewedPairs[file];
    if (buildPair?.[0] === prior[file] && buildPair?.[1] === current[file])
      continue;
    return false;
  }
  if (process.version !== "v20.20.2") return false;
  assert(
    !(await fs.readdir(h.root)).some(
      (name) => /^\.env(?:\.|$)/i.test(name) && name !== ".env.example",
    ),
    "Booking build reuse refuses repository dotenv input",
  );
  try {
    if (
      digest(await fs.readFile(path.join(h.root, "next-env.d.ts"))) !==
      "85ae5aee75f011967cf2d25cbc342f62d69314e9d925f7f4aa3456fc2cffcca6"
    )
      return false;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  // The legacy source collector lists known folders. A new root hook, type
  // file, pages/src tree or alternate compiler config must not evade reuse
  // invalidation simply because it was absent from that list.
  async function sourceCensus(folder) {
    for (const entry of await fs.readdir(folder, { withFileTypes: true })) {
      const item = path.join(folder, entry.name);
      const relative = path.relative(h.root, item).replaceAll("\\", "/");
      if ([".git", ".next", ".supabase", "node_modules"].includes(relative))
        continue;
      assert(
        !entry.isSymbolicLink(),
        "Build sources must not contain symlinks",
      );
      if (relative === "public") return false;
      if (entry.isDirectory()) {
        if (!(await sourceCensus(item))) return false;
      } else if (relative === "next-env.d.ts") {
        continue;
      } else if (
        /\.(?:ts|tsx|css)$/.test(relative) ||
        (/^[^/]+\.(?:js|jsx|mjs|cjs)$/.test(relative) &&
          relative !== "prettier.config.mjs") ||
        /^(?:pages|src)\/.*\.(?:js|jsx|mjs|cjs)$/.test(relative) ||
        /(?:^|\/)(?:\.babelrc(?:\..+)?|babel\.config\..+|\.swcrc|\.postcssrc(?:\..+)?|postcss\.config\.json|\.browserslistrc|browserslist)$/.test(
          relative,
        )
      ) {
        if (current[relative] !== digest(await fs.readFile(item))) return false;
      }
    }
    return true;
  }
  if (!(await sourceCensus(h.root))) return false;
  const build = path.join(h.root, ".next");
  const files = [];
  async function walk(folder) {
    for (const entry of (
      await fs.readdir(folder, { withFileTypes: true })
    ).sort((a, b) => a.name.localeCompare(b.name))) {
      assert(!entry.isSymbolicLink(), "Build must not contain symlinks");
      const item = path.join(folder, entry.name);
      const relative = path.relative(build, item).replaceAll("\\", "/");
      if (/^(cache|diagnostics)(\/|$)/.test(relative) || relative === "trace")
        continue;
      if (entry.isDirectory()) await walk(item);
      else files.push([relative, digest(await fs.readFile(item))]);
    }
  }
  try {
    await walk(build);
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
  if (digest(JSON.stringify(files)) !== manifest.build_hash) return false;
  await h.json(
    path.join(h.directory(state.project), "booking-build-reuse.json"),
    {
      artifact: ".supabase/booking-resume-20261105/build-independent01.json",
      artifactSha256: digest(manifestBytes),
      logSha256: digest(logBytes),
      buildHash: manifest.build_hash,
      buildFiles: files.length,
      originalSourceHashes: prior,
      currentSourceHashes: current,
      changedInputs: all.filter((file) => prior[file] !== current[file]),
      buildOnlyReviewedPairs,
      qualification:
        "Reused successful independent production build only. Full source map and actual build bytes match except exact reviewed runner/harness/test changes, this executing evidence helper, the prerequisite API test and pinned SQL-only correction; none is compiled product. The separate database component gate binds fresh Integrated05 evidence of the changed migration; this build gate supplies no database evidence. A compilation-input census rejects unrecorded types/hooks/configuration/public assets, with only the exact canonical generated next-env declaration allowed. No API/browser/Storage/scheduler or regression result is reused. Fresh live generated types, existing preview source-age/build-copy checks, runtime environment and owned cleanup remain required.",
    },
  );
  console.log(
    "Booking: reusing the source-bound successful production build; all live application acceptance remains required.",
  );
  return true;
}
