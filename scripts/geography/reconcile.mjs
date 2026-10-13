import assert from "node:assert/strict";
import { createHash } from "node:crypto";

export const regions = [
  "akkar",
  "baalbek_hermel",
  "beirut",
  "bekaa",
  "keserwen_jbeil",
  "mount_lebanon",
  "north",
  "south",
  "nabatieh",
];
export const reserved = [
  "api",
  "admin",
  "account",
  "dashboard",
  "onboarding",
  "search",
  "auth",
  "login",
  "signup",
  "verify",
  "forgot-password",
  "recover",
  "reset-password",
  "_next",
];
const columns =
  "candidate_id,source_name,source_ascii,feature_code,source_admin1_code,source_admin2_code,source_admin1_id,source_admin2_id,proposed_region,slug_candidate,locality_parent_id,source_modified,review_flags".split(
    ",",
  );
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sorted = (items) => [...items].sort(compare);
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
export const serialize = (value) => JSON.stringify(value, null, 2) + "\n";
const nonempty = (value) =>
  typeof value === "string" && value.trim().length > 0;
const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) {
    const k = key(item);
    groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
};

// Quoted commas/newlines and doubled quotes are legal; malformed CSV is not.
export function parseCsv(text) {
  const rows = [];
  let row = [],
    cell = "",
    quoted = false,
    closed = false;
  text = text.replace(/\r\n/g, "\n");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === "," || c === "\n") {
      row.push(cell);
      cell = "";
      closed = false;
      if (c === "\n") {
        rows.push(row);
        row = [];
      }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else {
      assert(!closed && c !== '"' && c !== "\r", "Malformed CSV quoting");
      cell += c;
    }
  }
  assert(!quoted, "Unclosed CSV quote");
  if (cell || row.length || closed) {
    row.push(cell);
    rows.push(row);
  }
  assert.deepEqual(rows.shift(), columns, "Candidate columns differ");
  return rows.map((r) => {
    assert.equal(r.length, columns.length, "CSV row width");
    return Object.fromEntries(columns.map((k, i) => [k, r[i]]));
  });
}

export function slug(value) {
  if (!/^[A-Za-z0-9 -]+$/.test(value)) return null;
  const result = value
    .toLowerCase()
    .replace(/[ -]+/g, "-")
    .replace(/^-|-$/g, "");
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(result) &&
    result.length >= 3 &&
    result.length <= 50
    ? result
    : null;
}
export const validUrl = (value) =>
  typeof value === "string" &&
  slug(value) === value &&
  !reserved.includes(value);

export function parseGeoNames(text) {
  const records = text
    .trimEnd()
    .split(/\r?\n/)
    .map((line) => {
      const f = line.split("\t");
      assert.equal(f.length, 19, "GeoNames field count");
      assert(/^\d+$/.test(f[0]) && f[8] === "LB", "GeoNames identity/country");
      return {
        id: `geonames:${f[0]}`,
        name: f[1],
        ascii: f[2],
        aliases: sorted(new Set(f[3].split(",").filter(Boolean))),
        latitude: f[4],
        longitude: f[5],
        featureClass: f[6],
        feature: f[7],
        admin1: f[10],
        admin2: f[11],
        modified: f[18],
      };
    });
  assert.equal(
    new Set(records.map((r) => r.id)).size,
    records.length,
    "Duplicate source identifier",
  );
  return records;
}

// These are the study's documented code crosswalks, not current legal-boundary
// certification or approval of individual product localities. No name matching.
export function crosswalks(metadata) {
  const direct = {
    "04": ["beirut", "LB1"],
    "06": ["south", "LB6"],
    "07": ["nabatieh", "LB4"],
    "08": ["bekaa", "LB2"],
    "09": ["north", "LB5"],
    10: ["akkar", "LB7"],
    11: ["baalbek_hermel", "LB8"],
  };
  const split = {
    272300: ["keserwen_jbeil", "LB35"],
    10119971: ["keserwen_jbeil", "LB35"],
    273201: ["keserwen_jbeil", "LB34"],
    277225: ["mount_lebanon", "LB32"],
    278156: ["mount_lebanon", "LB33"],
    279440: ["mount_lebanon", "LB36"],
    7838967: ["mount_lebanon", "LB36"],
    280424: ["mount_lebanon", "LB31"],
  };
  return [
    ...Object.entries(direct).map(([code, [region, ocha]]) => ({
      level: "ADM1",
      admin1: code,
      admin2: null,
      region,
      ocha,
    })),
    ...Object.entries(split).map(([code, [region, ocha]]) => ({
      level: "ADM2",
      admin1: "05",
      admin2: code,
      region,
      ocha,
    })),
  ]
    .map((rule) => {
      const source = metadata.source_administrative_records.filter(
        (r) =>
          r.level === rule.level &&
          r.admin1_code === rule.admin1 &&
          (rule.level === "ADM1" || r.admin2_code === rule.admin2),
      );
      assert.equal(source.length, 1, "Missing/ambiguous crosswalk source code");
      const peer =
        rule.level === "ADM1"
          ? metadata.ocha_comparison.admin1.find((r) => r.code === rule.ocha)
          : metadata.ocha_comparison.admin2.find(
              (r) => r.code === rule.ocha && r.parent === "LB3",
            );
      assert(
        peer && regions.includes(rule.region),
        "Invalid crosswalk target/parent",
      );
      return {
        id: `gn-${rule.admin1}-${rule.admin2 ?? "all"}`,
        ...rule,
        source_id: source[0].source_id,
        source_name: source[0].name,
        ocha_label: peer.label,
        ocha_parent: peer.parent ?? null,
        basis:
          "GEOGRAPHY_DATA_DECISION.md#canonical-governorate-crosswalk--proposed-not-approved-records",
        reasoning:
          rule.level === "ADM1"
            ? "Exact source ADM1 code and documented canonical crosswalk; no locality-name inference."
            : "Exact ADM1 05 plus explicit ADM2 code; documented split of old Mount Lebanon. Duplicate district source IDs remain distinct.",
        approval: "awaiting_review",
      };
    })
    .sort((a, b) => compare(a.id, b.id));
}

export function verifyInputs(candidateBytes, metadataBytes, lock, sources) {
  assert.equal(
    hash(candidateBytes),
    lock.candidate_sha256,
    "Candidate hash mismatch",
  );
  assert.equal(
    hash(metadataBytes),
    lock.metadata_sha256,
    "Metadata hash mismatch",
  );
  const metadata = JSON.parse(metadataBytes.toString());
  assert.equal(metadata.schema_version, 1);
  assert.equal(metadata.status, "UNAPPROVED_REVIEW_CANDIDATE_NOT_FOR_IMPORT");
  assert.equal(metadata.approval, null);
  assert.equal(metadata.candidate_sha256, lock.candidate_sha256);
  assert.equal(metadata.source.license, "CC-BY-4.0");
  assert.equal(metadata.ocha_comparison.license, "CC-BY-3.0-IGO");
  assert(
    nonempty(metadata.source.attribution) &&
      nonempty(metadata.ocha_comparison.attribution),
    "Missing attribution",
  );
  const expected = {
    "geonames-LB.zip": metadata.source.archive_sha256,
    "geonames/LB.txt": metadata.source.member_sha256,
    "geonames-readme.txt": metadata.source.readme_sha256,
    "ocha-geojson.zip": metadata.ocha_comparison.archive_sha256,
    ...Object.fromEntries(
      metadata.ocha_comparison.member_hashes.map((r) => [
        `ocha/${r.name}`,
        r.sha256,
      ]),
    ),
  };
  for (const [path, digest] of Object.entries(expected))
    assert.equal(
      lock.sources[path],
      digest,
      `Source metadata mismatch: ${path}`,
    );
  const missing = [];
  for (const [path, digest] of Object.entries(lock.sources)) {
    assert(/^[a-f0-9]{64}$/.test(digest), "Invalid source digest");
    if (!sources[path]) missing.push(path);
    else
      assert.equal(
        hash(sources[path]),
        digest,
        `Source hash mismatch: ${path}`,
      );
  }
  if (sources["geonames-readme.txt"])
    assert(
      sources["geonames-readme.txt"]
        .toString()
        .includes("Creative Commons Attribution 4.0"),
      "Reuse terms mismatch",
    );
  if (sources["ocha-metadata.json"])
    assert.equal(
      JSON.parse(sources["ocha-metadata.json"].toString()).result.license_id,
      "cc-by-igo",
      "OCHA reuse terms mismatch",
    );
  return { metadata, missing: sorted(missing) };
}

export function validateRows(rows, metadata, raw) {
  const errors = [];
  const ids = new Set();
  const admins = metadata.source_administrative_records;
  const rawById = new Map(raw.map((r) => [r.id, r]));
  for (const row of rows) {
    const fail = (code) => errors.push({ id: row.candidate_id, code });
    if (
      !/^geonames:[1-9][0-9]*$/.test(row.candidate_id) ||
      ids.has(row.candidate_id)
    )
      fail("invalid_or_duplicate_identifier");
    ids.add(row.candidate_id);
    if (
      !nonempty(row.source_name) ||
      !/^PPL(?:A[2345]?|C|CH|F|G|H|L|Q|R|S|W|X)?$/.test(row.feature_code) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.source_modified)
    )
      fail("invalid_structure");
    for (const level of [1, 2]) {
      const code = row[`source_admin${level}_code`],
        id = row[`source_admin${level}_id`];
      const matches = admins.filter(
        (a) =>
          a.level === `ADM${level}` &&
          a.admin1_code === row.source_admin1_code &&
          (level === 1 || a.admin2_code === code),
      );
      const expected = matches.length === 1 ? matches[0].source_id : "";
      if (id !== expected || (code && !["00"].includes(code) && !expected))
        fail(`invalid_admin${level}_relationship`);
    }
    if (row.proposed_region && !regions.includes(row.proposed_region))
      fail("invalid_region");
    if ((slug(row.source_ascii) ?? "") !== row.slug_candidate)
      fail("candidate_slug_mismatch");
    if (row.slug_candidate && !validUrl(row.slug_candidate))
      fail("reserved_or_invalid_url");
    if (row.locality_parent_id) fail("unsupported_candidate_locality_parent");
    if (raw.length) {
      const r = rawById.get(row.candidate_id);
      if (
        !r ||
        r.featureClass !== "P" ||
        r.name !== row.source_name ||
        r.ascii !== row.source_ascii ||
        r.feature !== row.feature_code ||
        r.admin1 !== row.source_admin1_code ||
        r.admin2 !== row.source_admin2_code ||
        r.modified !== row.source_modified
      )
        fail("source_record_mismatch");
    }
  }
  if (
    raw.length &&
    raw.filter((r) => r.featureClass === "P").length !== rows.length
  )
    errors.push({ id: null, code: "incomplete_source_extraction" });
  return errors.sort((a, b) => compare(serialize(a), serialize(b)));
}

function duplicateReview(records, rawById) {
  return [
    ...groupBy(
      records.filter((r) => r.slug_proposal),
      (r) => r.slug_proposal,
    ),
  ]
    .filter(([, rs]) => rs.length > 1)
    .sort(([a], [b]) => compare(a, b))
    .map(([key, members]) => {
      const pairs = [];
      for (let i = 0; i < members.length; i++)
        for (let j = i + 1; j < members.length; j++) {
          const a = members[i],
            b = members[j],
            ra = rawById.get(a.source_id),
            rb = rawById.get(b.source_id);
          let classification = "unresolved",
            reason = "A shared URL suggestion is not identity evidence.";
          if (ra && rb) {
            if (
              a.region_proposal &&
              b.region_proposal &&
              a.region_proposal !== b.region_proposal
            ) {
              classification = "distinct_administrative_assignments";
              reason =
                "Exact source codes map to different governorates; preserve distinct identities. Source errors remain possible.";
            } else if (
              ra.admin1 &&
              ra.admin1 === rb.admin1 &&
              ra.admin2 === rb.admin2 &&
              ra.name !== rb.name &&
              (ra.aliases.includes(rb.name) || rb.aliases.includes(ra.name))
            ) {
              classification = "possible_alias";
              reason =
                "One source alternate-name list explicitly contains the other primary name, within the same recorded administrative context; not a merge decision.";
            } else if (
              ra.admin1 &&
              ra.admin1 === rb.admin1 &&
              ra.name === rb.name &&
              ra.feature === rb.feature
            ) {
              classification = "possible_duplicate";
              reason =
                "Exact primary name, feature type and source ADM1 agree; insufficient identity evidence to consolidate.";
            }
          }
          pairs.push({
            ids: [a.source_id, b.source_id],
            classification,
            reason,
          });
        }
      return {
        slug: key,
        ids: members.map((r) => r.source_id),
        pairs,
        decision: "preserve_all_identities_pending_review",
      };
    });
}

export function reconcile(rows, metadata, raw, missingSources = []) {
  const errors = validateRows(rows, metadata, raw);
  const rules = crosswalks(metadata);
  const rawById = new Map(raw.map((r) => [r.id, r]));
  const sourceVerified = missingSources.length === 0 && raw.length > 0;
  const records = [...rows]
    .sort((a, b) => compare(a.candidate_id, b.candidate_id))
    .map((r) => {
      const rule = rules.find(
        (x) =>
          x.admin1 === r.source_admin1_code &&
          (x.admin2 === null || x.admin2 === r.source_admin2_code),
      );
      const adminValid = !errors.some((e) => e.id === r.candidate_id);
      const supported = Boolean(rule && sourceVerified && adminValid);
      const region = supported ? rule.region : null;
      if (
        sourceVerified &&
        adminValid &&
        (rule?.region ?? "") !== r.proposed_region
      )
        errors.push({
          id: r.candidate_id,
          code: "candidate_mapping_disagrees_with_crosswalk",
        });
      return {
        source_id: r.candidate_id,
        source_name: r.source_name,
        source_feature: r.feature_code,
        administrative_parent: {
          governorate_id: r.source_admin1_id || null,
          district_id: r.source_admin2_id || null,
        },
        municipality_id: null,
        kind_proposal:
          r.feature_code === "PPLX"
            ? "subdivision_candidate"
            : "settlement_candidate",
        currentness: ["PPLCH", "PPLH", "PPLQ", "PPLW"].includes(r.feature_code)
          ? "requires_review"
          : "not_independently_verified",
        region_proposal: region,
        mapping_evidence: supported
          ? {
              crosswalk: rule.id,
              source_record: r.candidate_id,
              admin_record: rule.source_id,
            }
          : null,
        mapping_status: supported ? "source_supported_proposal" : "unresolved",
        unresolved_reason: supported
          ? null
          : !sourceVerified
            ? "source_evidence_unavailable"
            : r.source_admin1_code === "05" && !r.source_admin2_code
              ? "old_mount_lebanon_requires_explicit_district"
              : "missing_or_invalid_administrative_evidence",
        slug_proposal: r.slug_candidate || null,
        disambiguated_url_proposal: null,
        url_reason:
          "Original ASCII suggestion only; product locality and URL approval required.",
        locality_parent_proposal: null,
        neighborhood_coverage: "unknown",
        aliases: rawById.get(r.candidate_id)?.aliases ?? [],
        product_decision: "awaiting_approval",
      };
    });
  const duplicateGroups = duplicateReview(records, rawById);
  const duplicates = new Set(duplicateGroups.flatMap((g) => g.ids));
  for (const r of records.filter((r) => duplicates.has(r.source_id))) {
    // Source-ID suffixes are review proposals, never automatic canonical keys.
    const proposal = `${r.slug_proposal}-gn-${r.source_id.split(":")[1]}`;
    r.disambiguated_url_proposal = validUrl(proposal) ? proposal : null;
    r.url_reason = r.disambiguated_url_proposal
      ? "Collision: source-ID suffix preserves traceability without asserting a district or merge. Review this URL or supply an evidenced human-readable alternative."
      : "Collision: source-ID suffix exceeds URL rules; human URL choice required, no truncation.";
  }
  const proposals = groupBy(
    records.filter((r) => r.disambiguated_url_proposal),
    (r) => r.disambiguated_url_proposal,
  );
  for (const r of records)
    if (
      r.disambiguated_url_proposal &&
      (proposals.get(r.disambiguated_url_proposal).length > 1 ||
        records.some(
          (other) =>
            other.source_id !== r.source_id &&
            other.slug_proposal === r.disambiguated_url_proposal,
        ))
    ) {
      r.disambiguated_url_proposal = null;
      r.url_reason =
        "Proposed URL collides with another record; manual review required.";
    }
  return {
    schema_version: 1,
    status: "RESEARCH_ONLY_NOT_AN_ADOPTABLE_CATALOG",
    structural_validation: { passed: errors.length === 0, errors },
    source_evidence: {
      verified: sourceVerified,
      missing: sorted(missingSources),
    },
    summary: {
      records: records.length,
      supported_mapping_proposals: records.filter((r) => r.mapping_evidence)
        .length,
      unresolved_mappings: records.filter((r) => !r.mapping_evidence).length,
      represented_governorates: sorted(
        new Set(records.map((r) => r.region_proposal).filter(Boolean)),
      ),
      missing_districts: records.filter(
        (r) => !r.administrative_parent.district_id,
      ).length,
      subdivisions_without_locality_parent: records.filter(
        (r) => r.kind_proposal === "subdivision_candidate",
      ).length,
      noncurrent_records: records.filter(
        (r) => r.currentness === "requires_review",
      ).length,
      duplicate_slug_groups: duplicateGroups.length,
      duplicate_slug_records: duplicates.size,
      disambiguated_url_proposals: records.filter(
        (r) => r.disambiguated_url_proposal,
      ).length,
      missing_slug_proposals: records.filter((r) => !r.slug_proposal).length,
      duplicate_pair_classes: Object.fromEntries(
        [
          ...groupBy(
            duplicateGroups.flatMap((g) => g.pairs),
            (p) => p.classification,
          ),
        ]
          .sort(([a], [b]) => compare(a, b))
          .map(([k, v]) => [k, v.length]),
      ),
      product_choices_awaiting_approval: records.length,
      approved_records: 0,
      neighborhood_parents_supported: 0,
      nationwide_coverage: "unverified",
    },
    crosswalks: rules,
    records,
    duplicate_groups: duplicateGroups,
    coverage: {
      status: "unverified",
      claim_nationwide: false,
      reason:
        "All-governorate representation is not an independent locality completeness inventory. Municipality and discovery-locality identity remain unapproved.",
    },
  };
}

// Technical validator only: it cannot create or authenticate human approval.
// A positive result never authorizes import/publication; those require a later task.
export function validateAdoption(catalog, research) {
  const errors = [];
  const fail = (code, id = null) => errors.push({ id, code });
  const approval = (a) => a && nonempty(a.reviewer) && nonempty(a.reference);
  if (
    !research.structural_validation.passed ||
    !research.source_evidence.verified
  )
    fail("research_evidence_incomplete");
  if (
    !catalog ||
    catalog.schema_version !== 1 ||
    !Array.isArray(catalog.records)
  )
    return {
      passed: false,
      authorization: "not_granted_by_tool",
      errors: [{ id: null, code: "invalid_catalog_schema" }],
    };
  if (
    !nonempty(catalog.version) ||
    !approval(catalog.approval) ||
    !nonempty(catalog.maintenance_owner)
  )
    fail("catalog_approval_and_owner_required");
  // Independent nationwide evidence has no approved schema yet. Do not accept a
  // boolean, URL or nine governorates as a substitute for that future review.
  if (
    catalog.coverage?.status !== "unverified" ||
    catalog.coverage?.claim_nationwide !== false
  )
    fail("unsupported_coverage_claim");
  if (!catalog.records.length) fail("empty_catalog");
  const bySource = new Map(research.records.map((r) => [r.source_id, r]));
  // Dropping the unresolved rows must not turn a research extract into a pass.
  // Every source identity needs an explicit disposition, including exclusions.
  const dispositions = new Map();
  if (!Array.isArray(catalog.source_dispositions))
    fail("source_dispositions_required");
  else
    for (const d of catalog.source_dispositions) {
      if (!d || !bySource.has(d.source_id) || dispositions.has(d.source_id)) {
        fail("invalid_or_duplicate_disposition", d?.source_id);
        continue;
      }
      dispositions.set(d.source_id, d);
      if (
        !["included", "excluded"].includes(d.decision) ||
        !nonempty(d.reason) ||
        !approval(d.approval)
      )
        fail("unresolved_source_disposition", d.source_id);
    }
  for (const source of bySource.keys())
    if (!dispositions.has(source)) fail("missing_source_disposition", source);
  const ids = new Map(),
    slugs = new Set(),
    usedSources = new Set();
  for (const r of catalog.records) {
    if (!r || typeof r !== "object") {
      fail("invalid_record");
      continue;
    }
    const id = r.id;
    if (
      typeof id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        id,
      ) ||
      ids.has(id.toLowerCase())
    )
      fail("invalid_or_duplicate_canonical_id", id);
    else ids.set(id.toLowerCase(), r);
    if (!["locality", "neighborhood"].includes(r.kind))
      fail("invalid_product_kind", id);
    if (
      !nonempty(r.label) ||
      r.label.length > 150 ||
      /[\x00-\x1f\x7f]/.test(r.label)
    )
      fail("invalid_label", id);
    if (!approval(r.approval)) fail("record_product_approval_required", id);
    if (!Array.isArray(r.source_ids) || !r.source_ids.length) {
      fail("missing_provenance", id);
      continue;
    }
    if (r.source_ids.length > 1)
      fail("consolidation_requires_separate_evidenced_design", id);
    for (const source of r.source_ids) {
      const evidence = bySource.get(source);
      if (!evidence || usedSources.has(source))
        fail("invalid_or_duplicate_source_id", id);
      usedSources.add(source);
      if (dispositions.get(source)?.decision !== "included")
        fail("selected_source_not_included", id);
      if (
        !evidence?.mapping_evidence ||
        !regions.includes(r.region) ||
        evidence.region_proposal !== r.region
      )
        fail("unresolved_or_invalid_mapping", id);
      if (evidence?.currentness === "requires_review")
        fail("noncurrent_record_requires_independent_evidence", id);
      if (
        r.kind === "locality" &&
        evidence?.kind_proposal === "subdivision_candidate"
      )
        fail("subdivision_url_locality_choice_requires_separate_evidence", id);
    }
    if (r.kind === "locality") {
      if (!validUrl(r.url_key) || slugs.has(r.url_key))
        fail("invalid_reserved_or_duplicate_url", id);
      slugs.add(r.url_key);
      if (r.parent_id !== null) fail("locality_parent_must_be_null", id);
      if (
        !["unknown", "reviewed_none", "reviewed_list"].includes(
          r.neighborhood_coverage,
        )
      )
        fail("invalid_neighborhood_coverage", id);
      if (r.neighborhood_coverage !== "unknown")
        fail("subdivision_coverage_evidence_not_yet_supported", id);
    } else if (r.url_key !== null)
      fail("neighborhood_must_not_claim_locality_url", id);
  }
  for (const r of catalog.records.filter((r) => r?.kind === "neighborhood")) {
    const parent =
      typeof r.parent_id === "string"
        ? ids.get(r.parent_id.toLowerCase())
        : null;
    if (!parent || parent.kind !== "locality" || parent.region !== r.region)
      fail("missing_or_invalid_neighborhood_parent", r.id);
    // None of the pinned sources supplies explicit discovery-locality parents.
    // Keep null/unknown in research; reject an invented adoption relationship.
    fail("neighborhood_parent_evidence_unavailable", r.id);
  }
  for (const [source, disposition] of dispositions)
    if (disposition.decision === "included" && !usedSources.has(source))
      fail("included_source_missing_record", source);
  return {
    passed: errors.length === 0,
    authorization: "not_granted_by_tool",
    nationwide_coverage: "unverified",
    errors,
  };
}
