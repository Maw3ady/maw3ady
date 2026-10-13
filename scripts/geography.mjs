import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { format } from "prettier";
import prettierConfig from "../prettier.config.mjs";
import {
  crosswalks,
  hash,
  parseCsv,
  parseGeoNames,
  reconcile,
  serialize,
  validateAdoption,
  verifyInputs,
} from "./geography/reconcile.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = path.join(root, "docs/development/data");
const output = path.join(data, "geography-review");
const [mode, ...args] = process.argv.slice(2);
const help = `Geography review only. No import, network, database or approval operation.
Usage (Node 20.20.2):
  node scripts/geography.mjs research [--check] [--source-dir DIR]
  node scripts/geography.mjs adoption [catalog.json] [--source-dir DIR]
  node --test tests/geography/reconcile.test.mjs
research: writes separate deterministic review.json / records.jsonl; gaps are findings.
--check: compare derived files without writing; differences fail.
adoption: technical validation only, never permission to import. Default is the
unapproved proposal. Exit 2 means rejected; exit 1 means invalid inputs/tool failure.
Missing preserved source files are reported explicitly; never downloaded/replaced.
Source default: test-results/geography-review (archives AND extracted members).
`;

async function main() {
  if (!mode || ["--help", "help"].includes(mode)) {
    console.log(help);
    return;
  }
  assert(["research", "adoption"].includes(mode), "Unknown mode; use --help");
  let check = false,
    catalogPath = null,
    sourceDir = path.join(root, "test-results/geography-review");
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--check" && mode === "research") check = true;
    else if (args[i] === "--source-dir" && args[i + 1])
      sourceDir = path.resolve(args[++i]);
    else if (mode === "adoption" && !args[i].startsWith("-") && !catalogPath)
      catalogPath = path.resolve(args[i]);
    else throw Error("Invalid arguments; use --help");
  }
  const candidate = await fs.readFile(
    path.join(data, "lebanon-localities-candidate.csv"),
  );
  const metadataBytes = await fs.readFile(
    path.join(data, "lebanon-geography-candidate.metadata.json"),
  );
  const lock = JSON.parse(
    await fs.readFile(path.join(output, "sources.lock.json"), "utf8"),
  );
  const sources = {};
  for (const file of Object.keys(lock.sources)) {
    assert(
      !path.isAbsolute(file) && !file.split(/[\\/]/).includes(".."),
      "Unsafe source path",
    );
    try {
      sources[file] = await fs.readFile(path.join(sourceDir, file));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  const { metadata, missing } = verifyInputs(
    candidate,
    metadataBytes,
    lock,
    sources,
  );
  const raw = sources["geonames/LB.txt"]
    ? parseGeoNames(sources["geonames/LB.txt"].toString())
    : [];
  const rows = parseCsv(candidate.toString());
  if (raw.length) {
    assert.equal(
      raw.length,
      metadata.validation.source_rows,
      "Source count mismatch",
    );
    const byId = (a, b) =>
      a.source_id < b.source_id ? -1 : a.source_id > b.source_id ? 1 : 0;
    const actualAdmins = raw
      .filter((r) => ["ADM1", "ADM2"].includes(r.feature))
      .map((r) => ({
        source_id: r.id,
        name: r.name,
        level: r.feature,
        admin1_code: r.admin1,
        admin2_code: r.admin2 || null,
        source_modified: r.modified,
      }))
      .sort(byId);
    assert.deepEqual(
      actualAdmins,
      [...metadata.source_administrative_records].sort(byId),
      "Administrative metadata differs from source",
    );
  }
  const ocha = {};
  for (const level of [1, 2, 3]) {
    const file = `ocha/lbn_admin${level}.geojson`;
    if (!sources[file]) continue;
    ocha[level] = JSON.parse(sources[file].toString()).features.map(
      (f) => f.properties,
    );
    assert.equal(
      ocha[level].length,
      metadata.ocha_comparison.layer_counts[level - 1],
      "OCHA layer count mismatch",
    );
    if (level < 3) {
      const projection = ocha[level].map((p) => ({
        code: p[`adm${level}_pcode`],
        label: p[`adm${level}_name`],
        ...(level === 2 ? { parent: p.adm1_pcode } : {}),
      }));
      const sort = (xs) =>
        [...xs].sort((a, b) =>
          a.code < b.code ? -1 : a.code > b.code ? 1 : 0,
        );
      assert.deepEqual(
        sort(projection),
        sort(metadata.ocha_comparison[`admin${level}`]),
        "OCHA metadata differs from explicit source fields",
      );
    }
  }
  const research = reconcile(rows, metadata, raw, missing);
  assert.equal(
    rows.length,
    metadata.validation.candidate_rows,
    "Candidate count mismatch",
  );
  assert.equal(
    research.summary.duplicate_slug_groups,
    metadata.validation.duplicate_slug_groups,
    "Duplicate count mismatch",
  );
  assert.equal(
    research.summary.missing_slug_proposals,
    metadata.validation.flag_counts.ascii_slug_review,
    "Slug count mismatch",
  );
  const sort = (xs) => [...xs].sort();
  const computedGroups = research.duplicate_groups
    .map((g) => `${g.slug}:${sort(g.ids).join(",")}`)
    .sort();
  assert.deepEqual(
    computedGroups,
    metadata.duplicate_slug_groups
      .map((g) => `${g.slug}:${sort(g.ids).join(",")}`)
      .sort(),
    "Duplicate metadata differs",
  );
  const ochaIssues = [];
  if (ocha[1] && ocha[2] && ocha[3]) {
    const a1 = new Set(ocha[1].map((r) => r.adm1_pcode));
    const a2 = new Map(ocha[2].map((r) => [r.adm2_pcode, r.adm1_pcode]));
    const seen = new Set();
    for (const p of ocha[3]) {
      const codes = [];
      if (seen.has(p.adm3_pcode)) codes.push("duplicate_cadaster_code");
      seen.add(p.adm3_pcode);
      if (!a1.has(p.adm1_pcode) || a2.get(p.adm2_pcode) !== p.adm1_pcode)
        codes.push("invalid_explicit_parent");
      if (codes.length)
        ochaIssues.push({
          source_code: p.adm3_pcode,
          name: p.adm3_name,
          parent1: p.adm1_pcode,
          parent2: p.adm2_pcode,
          codes,
        });
    }
  }
  research.source_manifest = lock;
  research.attribution = [
    metadata.source.attribution,
    metadata.ocha_comparison.attribution,
  ];
  research.administrative_inventory = {
    governorates: metadata.source_administrative_records.filter(
      (r) => r.level === "ADM1",
    ),
    districts: metadata.source_administrative_records.filter(
      (r) => r.level === "ADM2",
    ),
    ocha_cadaster_findings: ochaIssues,
    municipalities:
      "No municipality registry supplied; cadasters are not converted into localities.",
    neighborhood_parents:
      "No explicit discovery-locality parent source supplied.",
  };
  research.tool_hashes = Object.fromEntries(
    await Promise.all(
      [
        "scripts/geography.mjs",
        "scripts/geography/reconcile.mjs",
        "prettier.config.mjs",
        "package-lock.json",
      ].map(async (p) => [p, hash(await fs.readFile(path.join(root, p)))]),
    ),
  );
  assert.equal(crosswalks(metadata).length, 15);
  if (mode === "research") {
    const { records, ...summary } = research;
    const files = {
      "review.json": await format(serialize(summary), {
        ...prettierConfig,
        parser: "json",
      }),
      "records.jsonl": records.map((r) => JSON.stringify(r)).join("\n") + "\n",
    };
    // Never write inputs or silently replace a manually edited research decision.
    // Only these explicitly generated, separate files are writable by this CLI.
    for (const [file, text] of Object.entries(files)) {
      if (check)
        assert(
          (await fs.readFile(path.join(output, file), "utf8")) === text,
          `Derived output stale: ${file}`,
        );
      else await fs.writeFile(path.join(output, file), text);
    }
    console.log(
      serialize({
        mode,
        check,
        structural_validation: research.structural_validation,
        source_evidence: research.source_evidence,
        summary: research.summary,
      }),
    );
    if (!research.structural_validation.passed) process.exitCode = 1;
  } else {
    const draft = {
      schema_version: 1,
      version: null,
      approval: null,
      maintenance_owner: null,
      coverage: research.coverage,
      source_dispositions: research.records.map((r) => ({
        source_id: r.source_id,
        decision: "pending",
        reason: "Awaiting explicit product and identity review",
        approval: null,
      })),
      records: research.records.map((r) => ({
        id: null,
        kind:
          r.kind_proposal === "subdivision_candidate"
            ? "neighborhood"
            : "locality",
        label: r.source_name,
        source_ids: [r.source_id],
        region: r.region_proposal,
        url_key:
          r.kind_proposal === "subdivision_candidate"
            ? null
            : (r.disambiguated_url_proposal ?? r.slug_proposal),
        parent_id: null,
        neighborhood_coverage: "unknown",
        approval: null,
      })),
    };
    const catalog = catalogPath
      ? JSON.parse(await fs.readFile(catalogPath, "utf8"))
      : draft;
    const result = validateAdoption(catalog, research);
    const counts = {};
    for (const e of result.errors) counts[e.code] = (counts[e.code] ?? 0) + 1;
    console.log(
      serialize({
        mode,
        passed: result.passed,
        authorization: result.authorization,
        nationwide_coverage: result.nationwide_coverage,
        error_counts: counts,
        examples: result.errors.slice(0, 8),
      }),
    );
    if (!result.passed) process.exitCode = 2;
  }
}
main().catch((error) => {
  console.error(`Geography validation failed: ${error.message}`);
  process.exitCode = 1;
});
