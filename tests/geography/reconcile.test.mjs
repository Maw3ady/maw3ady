import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs/promises";
import {
  hash,
  parseCsv,
  parseGeoNames,
  reconcile,
  serialize,
  slug,
  validateAdoption,
  validateRows,
  verifyInputs,
} from "../../scripts/geography/reconcile.mjs";

const metadataBytes = await fs.readFile(
  new URL(
    "../../docs/development/data/lebanon-geography-candidate.metadata.json",
    import.meta.url,
  ),
);
const metadata = JSON.parse(metadataBytes);
// All candidate records below are fictional unit fixtures. Real administrative
// codes exercise the preserved crosswalk; these rows never enter an application.
const row = (id, changes = {}) => ({
  candidate_id: `geonames:${id}`,
  source_name: "Fictional Cedar",
  source_ascii: "Fictional Cedar",
  feature_code: "PPL",
  source_admin1_code: "04",
  source_admin2_code: "",
  source_admin1_id: "geonames:276780",
  source_admin2_id: "",
  proposed_region: "beirut",
  slug_candidate: "fictional-cedar",
  locality_parent_id: "",
  source_modified: "2026-01-01",
  review_flags: "unapproved",
  ...changes,
});
const source = (r, changes = {}) => ({
  id: r.candidate_id,
  name: r.source_name,
  ascii: r.source_ascii,
  featureClass: "P",
  feature: r.feature_code,
  admin1: r.source_admin1_code,
  admin2: r.source_admin2_code,
  modified: r.source_modified,
  latitude: "0",
  longitude: "0",
  aliases: [],
  ...changes,
});
const fixture = () => {
  const rows = [
    row(90000001),
    row(90000002, {
      source_name: "Fictional Pine",
      source_ascii: "Fictional Pine",
      slug_candidate: "fictional-pine",
      source_admin1_code: "05",
      source_admin1_id: "geonames:273607",
      proposed_region: "",
    }),
    row(90000003, {
      source_name: "Fictional Quarter",
      source_ascii: "Fictional Quarter",
      slug_candidate: "fictional-quarter",
      feature_code: "PPLX",
    }),
  ];
  return { rows, raw: rows.map((r) => source(r)) };
};
const research = () => {
  const f = fixture();
  return reconcile(f.rows, metadata, f.raw);
};
const catalog = () => ({
  schema_version: 1,
  version: "fictional-unit-fixture",
  approval: { reviewer: "FICTIONAL_TEST_ONLY", reference: "fixture-only" },
  maintenance_owner: "FICTIONAL_TEST_ONLY",
  coverage: { status: "unverified", claim_nationwide: false },
  source_dispositions: [
    {
      source_id: "geonames:90000001",
      decision: "included",
      reason: "Fictional unit fixture only",
      approval: { reviewer: "FICTIONAL_TEST_ONLY", reference: "fixture-only" },
    },
    {
      source_id: "geonames:90000002",
      decision: "excluded",
      reason: "Fictional exclusion fixture; no real approval",
      approval: { reviewer: "FICTIONAL_TEST_ONLY", reference: "fixture-only" },
    },
    {
      source_id: "geonames:90000003",
      decision: "excluded",
      reason: "Fictional exclusion fixture; no real approval",
      approval: { reviewer: "FICTIONAL_TEST_ONLY", reference: "fixture-only" },
    },
  ],
  records: [
    {
      id: "11111111-1111-4111-8111-111111111111",
      kind: "locality",
      label: "Fictional Cedar",
      region: "beirut",
      url_key: "fictional-cedar",
      source_ids: ["geonames:90000001"],
      parent_id: null,
      neighborhood_coverage: "unknown",
      approval: { reviewer: "FICTIONAL_TEST_ONLY", reference: "fixture-only" },
    },
  ],
});
const hasError = (result, code) =>
  assert(
    result.errors.some((e) => e.code === code),
    `Expected ${code}`,
  );

test("reconciliation is byte deterministic across shuffled rows and source order", () => {
  const f = fixture();
  assert.equal(
    serialize(reconcile(f.rows, metadata, f.raw)),
    serialize(reconcile([...f.rows].reverse(), metadata, [...f.raw].reverse())),
  );
});
test("ambiguous old Mount Lebanon and missing locality parents stay unresolved", () => {
  const r = research();
  assert.equal(r.summary.supported_mapping_proposals, 2);
  assert.equal(r.summary.unresolved_mappings, 1);
  assert.equal(r.records[1].region_proposal, null);
  assert.equal(
    r.records[1].unresolved_reason,
    "old_mount_lebanon_requires_explicit_district",
  );
  assert.equal(r.records[2].locality_parent_proposal, null);
  assert.equal(r.records[2].kind_proposal, "subdivision_candidate");
  assert.equal(r.summary.approved_records, 0);
  assert.equal(r.summary.nationwide_coverage, "unverified");
});
test("explicit district code resolves the split; a district ID under the wrong governorate fails", () => {
  const r = row(90000004, {
    source_admin1_code: "05",
    source_admin1_id: "geonames:273607",
    source_admin2_code: "273201",
    source_admin2_id: "geonames:273201",
    proposed_region: "keserwen_jbeil",
  });
  assert.equal(
    reconcile([r], metadata, [source(r)]).records[0].region_proposal,
    "keserwen_jbeil",
  );
  const invalid = {
    ...r,
    source_admin1_code: "04",
    source_admin1_id: "geonames:276780",
  };
  assert(
    validateRows([invalid], metadata, [source(invalid)]).some(
      (e) => e.code === "invalid_admin2_relationship",
    ),
  );
  assert.equal(
    reconcile([invalid], metadata, [source(invalid)]).records[0]
      .mapping_evidence,
    null,
  );
});
test("CSV round trips quoted commas, quotes and newlines; malformed quotes fail", () => {
  const r = row(90000001, { source_name: 'Fictional, "Cedar"\nQuarter' });
  const csv =
    Object.keys(r).join(",") +
    "\n" +
    Object.values(r)
      .map((v) => '"' + v.replaceAll('"', '""') + '"')
      .join(",") +
    "\n";
  assert.deepEqual(parseCsv(csv), [r]);
  assert.throws(() => parseCsv(csv.slice(0, -2)), /Unclosed/);
  assert.throws(
    () => parseCsv(csv.replace('"geonames:90000001"', '"geonames:90000001"x')),
    /Malformed/,
  );
});
test("source, metadata and candidate tampering fail; missing evidence is explicit", async () => {
  const candidate = await fs.readFile(
    new URL(
      "../../docs/development/data/lebanon-localities-candidate.csv",
      import.meta.url,
    ),
  );
  const lock = JSON.parse(
    await fs.readFile(
      new URL(
        "../../docs/development/data/geography-review/sources.lock.json",
        import.meta.url,
      ),
    ),
  );
  assert.throws(
    () =>
      verifyInputs(
        Buffer.from(candidate.toString() + "x"),
        metadataBytes,
        lock,
        {},
      ),
    /Candidate hash mismatch/,
  );
  assert.throws(
    () =>
      verifyInputs(
        candidate,
        Buffer.from(metadataBytes.toString() + " "),
        lock,
        {},
      ),
    /Metadata hash mismatch/,
  );
  assert.throws(
    () =>
      verifyInputs(candidate, metadataBytes, lock, {
        "geonames/LB.txt": Buffer.from("tampered"),
      }),
    /Source hash mismatch/,
  );
  assert.equal(
    verifyInputs(candidate, metadataBytes, lock, {}).missing.length,
    8,
  );
  const f = fixture();
  const r = reconcile(f.rows, metadata, f.raw, ["geonames-LB.zip"]);
  assert.equal(r.source_evidence.verified, false);
  assert.equal(r.summary.supported_mapping_proposals, 0);
  hasError(validateAdoption(catalog(), r), "research_evidence_incomplete");
  assert.equal(hash(candidate), metadata.candidate_sha256);
});
test("duplicate source IDs, source disagreement and invalid regions fail structurally", () => {
  const f = fixture();
  assert(
    validateRows([f.rows[0], f.rows[0]], metadata, f.raw).some(
      (e) => e.code === "invalid_or_duplicate_identifier",
    ),
  );
  assert(
    validateRows(
      [{ ...f.rows[0], proposed_region: "invented" }],
      metadata,
      f.raw,
    ).some((e) => e.code === "invalid_region"),
  );
  assert(
    validateRows(
      [{ ...f.rows[0], source_name: "Changed" }],
      metadata,
      f.raw,
    ).some((e) => e.code === "source_record_mismatch"),
  );
  const fields = [
    "1",
    "Fictional",
    "Fictional",
    "",
    "0",
    "0",
    "P",
    "PPL",
    "LB",
    "",
    "04",
    "",
    "",
    "",
    "0",
    "",
    "0",
    "Asia/Beirut",
    "2026-01-01",
  ].join("\t");
  assert.throws(
    () => parseGeoNames(fields + "\n" + fields),
    /Duplicate source identifier/,
  );
  assert.throws(() => parseGeoNames("1\tshort"), /field count/);
});
test("collision pairs distinguish source assignments, alias evidence and possible duplicates without merges", () => {
  const a = row(90000001),
    b = row(90000002),
    c = row(90000003, {
      source_admin1_code: "10",
      source_admin1_id: "geonames:6201370",
      proposed_region: "akkar",
    });
  let r = reconcile([a, b, c], metadata, [source(a), source(b), source(c)]);
  assert.equal(r.records.length, 3);
  assert.equal(
    r.duplicate_groups[0].pairs[0].classification,
    "possible_duplicate",
  );
  assert.equal(
    r.duplicate_groups[0].pairs[1].classification,
    "distinct_administrative_assignments",
  );
  assert.equal(
    r.records[0].disambiguated_url_proposal,
    "fictional-cedar-gn-90000001",
  );
  assert(r.records.every((x) => x.product_decision === "awaiting_approval"));
  const alias = { ...b, source_name: "Fictional Cédar" };
  r = reconcile([a, alias], metadata, [
    source(a, { aliases: [alias.source_name] }),
    source(alias),
  ]);
  assert.equal(r.duplicate_groups[0].pairs[0].classification, "possible_alias");
  r = reconcile([a, b], metadata, [], ["geonames/LB.txt"]);
  assert.equal(r.duplicate_groups[0].pairs[0].classification, "unresolved");
});
test("URL proposals never truncate or override reserved paths", () => {
  for (const s of ["a", "école", "a/b", "a".repeat(51), ".well-known", "_next"])
    assert.equal(slug(s), null);
  assert.equal(slug("  CEDAR -- PLACE "), "cedar-place");
  const a = row(90000001, {
    source_ascii: "a".repeat(49),
    slug_candidate: "a".repeat(49),
  });
  const b = { ...a, candidate_id: "geonames:90000002" };
  assert(
    reconcile([a, b], metadata, [source(a), source(b)]).records.every(
      (r) => r.disambiguated_url_proposal === null,
    ),
  );
  const c = catalog();
  c.records[0].url_key = "admin";
  hasError(
    validateAdoption(c, research()),
    "invalid_reserved_or_duplicate_url",
  );
});
test("adoption cannot succeed on research proposals or a self-asserted national coverage claim", () => {
  const r = research();
  assert.equal(validateAdoption(r, r).passed, false);
  const c = catalog();
  c.coverage = {
    status: "established",
    claim_nationwide: true,
    governorates: 9,
    evidence: "https://example.invalid/claimed-inventory",
  };
  hasError(validateAdoption(c, r), "unsupported_coverage_claim");
  c.approval = null;
  hasError(validateAdoption(c, r), "catalog_approval_and_owner_required");
});
test("adoption rejects duplicate canonical IDs/URLs, missing provenance and invalid mappings", () => {
  let c = catalog();
  c.records.push({ ...c.records[0] });
  let result = validateAdoption(c, research());
  for (const code of [
    "invalid_or_duplicate_canonical_id",
    "invalid_reserved_or_duplicate_url",
    "invalid_or_duplicate_source_id",
  ])
    hasError(result, code);
  c = catalog();
  c.records[0].source_ids = [];
  hasError(validateAdoption(c, research()), "missing_provenance");
  c = catalog();
  c.records[0].region = "south";
  hasError(validateAdoption(c, research()), "unresolved_or_invalid_mapping");
  c = catalog();
  c.records[0].source_ids = ["geonames:90000002"];
  hasError(validateAdoption(c, research()), "unresolved_or_invalid_mapping");
});
test("omitting unresolved candidates cannot manufacture adoption success", () => {
  const c = catalog();
  c.source_dispositions = c.source_dispositions.slice(0, 1);
  hasError(validateAdoption(c, research()), "missing_source_disposition");
  const d = catalog();
  d.source_dispositions[1].decision = "deferred";
  hasError(validateAdoption(d, research()), "unresolved_source_disposition");
  d.source_dispositions[1].decision = "included";
  hasError(validateAdoption(d, research()), "included_source_missing_record");
});
test("nullable neighborhood selection is preserved; an actual neighborhood needs evidenced locality parent", () => {
  const c = catalog();
  const result = validateAdoption(c, research());
  assert.equal(result.passed, true); // Narrow technical fixture, no required neighborhood.
  assert.equal(result.authorization, "not_granted_by_tool");
  c.records.push({
    ...c.records[0],
    id: "22222222-2222-4222-8222-222222222222",
    kind: "neighborhood",
    source_ids: ["geonames:90000003"],
    url_key: null,
    parent_id: null,
  });
  hasError(
    validateAdoption(c, research()),
    "missing_or_invalid_neighborhood_parent",
  );
  c.records[1].parent_id = c.records[0].id;
  hasError(
    validateAdoption(c, research()),
    "neighborhood_parent_evidence_unavailable",
  );
});
test("unapproved actual candidate retains the documented unresolved counts", async () => {
  const rows = parseCsv(
    await fs.readFile(
      new URL(
        "../../docs/development/data/lebanon-localities-candidate.csv",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  // This test needs no ignored downloads: absence must downgrade evidence.
  const r = reconcile(rows, metadata, [], ["unit-test-source-unavailable"]);
  assert.equal(r.structural_validation.passed, true);
  assert.equal(r.summary.records, 3722);
  assert.equal(r.summary.duplicate_slug_groups, 224);
  assert.equal(r.summary.supported_mapping_proposals, 0);
  assert.equal(r.summary.subdivisions_without_locality_parent, 402);
  assert.equal(r.summary.missing_slug_proposals, 36);
  assert.equal(rows.filter((x) => !x.proposed_region).length, 1692);
  assert.equal(r.summary.nationwide_coverage, "unverified");
});
