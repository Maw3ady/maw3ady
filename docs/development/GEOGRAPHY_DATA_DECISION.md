# Geography data decision — unapproved candidate

**Reviewed:** 2026-10-10. **Status:** source research and candidate preparation only.
The user approved the versioned catalog structure, stable IDs, separate labels/URL
keys and first-slice URL rules. DEC-036 subsequently approves nullable
neighborhoods when no reviewed subdivision applies; supplied IDs must be active
and belong to the locality. No dataset or individual real mapping is approved.
DEC-038 authorizes fictional fixtures only on disposable test targets. The single
remaining data approval table is in
[SHOP_ONBOARDING_CONTRACT.md](SHOP_ONBOARDING_CONTRACT.md#remaining-approval-table).

## Recommendation

Use a **curated discovery catalog**, starting from the licensed GeoNames Lebanon
populated-place extract and checking administrative parents against CDR/OCHA
COD-AB. Do not import either raw dataset. Both downloaded sources retain eight
governorate groupings; Maw3ady's canonical enum has nine. A reviewed district
crosswalk is required, particularly for `keserwen_jbeil`. Preserve that enum
spelling; display labels can say “Keserwan–Jbeil”.

The candidate preserves every GeoNames populated-place record, including suspect
and noncurrent records, so that review does not silently exclude rural localities
or governorates. It is **not a complete, accurate or approved national catalog**.
Before implementation, assign a catalog maintainer and review locality identity,
English labels, administrative parents, discovery grouping and unique URL keys;
document omissions against an independently reviewed national locality inventory.
No such completeness inventory or completed reconciliation is currently available.

## Primary-source comparison

These are three dataset families, not three interchangeable definitions of “city”.
Version dates below are observed source dates, not an assertion that all records
were surveyed recently. All links were consulted on the review date.

| Dataset / publisher                                                                                                                            | Version and reuse terms                                                                                                                                                                                                                                                                                                              | Level, national scope and limits                                                                                                                                                                                                                                                                                      | Proposed role                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Lebanon COD-AB](https://data.humdata.org/dataset/cod-ab-lbn), source Council for Development and Reconstruction; published by OCHA FISS / HDX | Dataset v02; source boundaries/last edit 2014-05-02; valid-on 2024-11-13; reviewed 2025-10-30. GeoJSON resource metadata modified 2026-01-26. [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/): attribution, license link and adaptation notice; no implied endorsement.                                            | National administrative polygons: 8 governorates, 26 district-level units, 1,627 cadaster features. These are not a verified municipality or discovery-neighborhood list. Downloaded data include 17 repeated `0`/“Conflict” cadaster records with invalid parents; eight-governorate hierarchy needs reconciliation. | Administrative evidence and cross-checks; preserve exact P-codes/parents. Do not turn every cadaster into a selectable locality or infer parents from code prefixes. |
| [GeoNames Lebanon extract](https://download.geonames.org/export/dump/LB.zip), GeoNames                                                         | Daily extract, HTTP Last-Modified `2026-10-09T02:40:33Z`, no immutable release tag. [Publisher readme](https://download.geonames.org/export/dump/readme.txt) specifies [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Attribute GeoNames, link terms and disclose transformations. No warranty of completeness/accuracy. | Country-wide gazetteer, including geographic features that are not settlements. This snapshot has 24,740 features, 3,722 class-P records, 8 ADM1 and 30 ADM2 records. Class-P includes settlement sections and noncurrent places; district codes are mostly absent. Not a municipality register.                      | Licensed, auditable candidate names/IDs; manual/independently evidenced parent and URL review before any adoption.                                                   |
| [OpenStreetMap Lebanon extract](https://download.geofabrik.de/asia/lebanon.html), OSM contributors; distributed by Geofabrik                   | Observed page reports data through `2026-10-08T20:21:06Z`; daily changing extract, not downloaded in this task. [OSM license](https://www.openstreetmap.org/copyright): ODbL, attribution and applicable share-alike/database obligations. A future derived catalog needs an explicit licensing/distribution decision.               | Country extract of community-mapped features, administrative boundaries and place tags. Country coverage does not prove every settlement/neighborhood is mapped or consistently classified. No record counts or completeness verification claimed here.                                                               | Possible later independent gap research; do not merge into this candidate or assume compatible redistribution merely because it is downloadable.                     |

The HDX HTML page returned 403 in the web reader. Its public
[CKAN metadata endpoint](https://data.humdata.org/api/3/action/package_show?id=cod-ab-lbn)
and the resource it names were retrieved successfully by PowerShell (HTTP 200).
The 21,517,871-byte GeoJSON archive was inspected, not imported. Its metadata
revision (`2026-08-14T06:38:38.070028`) is not a new boundary survey. GeoNames and
its readme also returned HTTP 200. Raw downloads stay under ignored
`test-results/geography-review/`; no remote database, external email or runtime
environment was involved.

## Distinct concepts and mapping rules

- **Governorate:** Maw3ady's canonical `region` enum. Source codes are namespaced
  foreign identifiers, not enum values. Historical groupings cannot override it.
- **District / caza:** administrative parent below governorate, useful for
  disambiguation. A district name is not automatically a city URL locality.
  OCHA includes Beirut as an ADM2 reporting unit; this does not require inventing
  a separate Beirut district in the product.
- **Municipality:** a local-government entity. A municipality may cover multiple
  settlements; a settlement/cadaster name does not prove municipal status or a
  one-to-one relationship. Neither inspected file is an approved municipality
  roster. Administrative/cadastral boundaries are not neighborhood boundaries.
- **Discovery locality:** Maw3ady's reviewed unit for selecting a location and
  reserving `/[citySlug]/[shopSlug]`. It can be a city, town or suitable village;
  readiness §8 permits neighborhood-level discovery too. Product grouping must
  be explicit and stable, with source evidence and a unique canonical URL key.
- **Neighborhood:** a reviewed subdivision of a discovery locality. GeoNames
  [PPLX](https://www.geonames.org/export/codes.html) means a populated-place
  section, not a supplied parent-locality relationship. Do not create that parent
  by nearest point, a district label, substring matching or a duplicate name.

### Canonical governorate crosswalk — proposed, not approved records

These rules reconcile source administrative codes to the **existing** enum;
they do not certify individual locality assignments. The candidate applies only
the GeoNames rules where the required exact source codes exist, leaving other
assignments blank. No geographic parent is guessed from an absent code.

| Canonical enum   | OCHA v02 evidence                                                         | GeoNames evidence / candidate rule                                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `akkar`          | ADM1 `LB7`                                                                | ADM1 `10`                                                                                                                                                                           |
| `baalbek_hermel` | ADM1 `LB8`                                                                | ADM1 `11`                                                                                                                                                                           |
| `beirut`         | ADM1 `LB1`; ADM2 `LB11`                                                   | ADM1 `04`                                                                                                                                                                           |
| `bekaa`          | ADM1 `LB2`                                                                | ADM1 `08`                                                                                                                                                                           |
| `keserwen_jbeil` | Proposed split of `LB3`: ADM2 `LB34` Jbeil and `LB35` Kesrwane            | Under `05`, ADM2 `273201` Jbayl or `272300`/`10119971` Keserwan. Two Keserwan records are unresolved source duplication, not two approved districts.                                |
| `mount_lebanon`  | `LB3` with ADM2 `LB31` Aley, `LB32` Baabda, `LB33` Chouf, `LB36` El Meten | Under `05`, ADM2 `280424`, `277225`, `278156`, `279440`/`7838967` respectively. Two Metn records require reconciliation. Bare `05` cannot select between the two canonical regions. |
| `north`          | ADM1 `LB5`                                                                | ADM1 `09`                                                                                                                                                                           |
| `south`          | ADM1 `LB6`                                                                | ADM1 `06`                                                                                                                                                                           |
| `nabatieh`       | ADM1 `LB4`                                                                | ADM1 `07`                                                                                                                                                                           |

OCHA's Baalbek district `LB21` belongs to `LB8`, not `LB2`; Akkar district `LB51`
belongs to `LB7`, not `LB5`. **Use explicit parent fields, never a P-code prefix.**
The proposal does not rename the enum or certify current legal boundaries.
The official [DLRC office directory](https://www.lrc.gov.lb/en/node/39) itself
groups offices using older Mount Lebanon/North/Bekaa regions; it is useful
institutional context, not sufficient evidence to replace canonical regions or
resolve every modern locality. A current district/locality reconciliation and
named reviewer remain missing.

### Beirut, Achrafieh, Metn and Baabda

- GeoNames `276781` is Beirut (PPLC); `280446` is El Achrafiyé (PPLX) under
  Beirut ADM1 `04`. The latter has no explicit parent locality in the extract.
  Recommend **Beirut as URL locality, Achrafieh as a reviewed subdivision**;
  `/beirut/<shop>` is the sole address for that selection. This is still an
  unapproved product mapping. Readiness's `/achrafieh/<shop>` example is an
  allowed alternative, not a mandate to expose both URLs. Do not infer the parent
  solely from the source's shared governorate.
- Metn is a district in the source hierarchy; the legacy migration's Zalka,
  Dbayeh, Antelias, Jal el Dib, Sin el Fil and Bourj Hammoud rows grouped under
  “Metn” are **not** evidence that all are neighborhoods of one city. Recommend
  separately reviewing these settlement/locality identities and retaining Metn
  as an administrative parent/disambiguator. Do not approve a blanket `/metn/`
  discovery locality from that sample.
- GeoNames distinguishes Baabda town `277226` from district `277225`; OCHA names
  district `LB32`. “Hazmieh in Baabda district” does not imply “neighborhood of
  Baabda town”. Candidate Hazmiyé `280022` and Hazmiyeh `7838998` must be checked
  for duplicate identity, not activated twice. A similar source spelling in
  another region must not be merged by name alone.

The earlier 26-row development seed is historical design evidence only. It neither
establishes these mappings nor supplies national coverage. Source labels may be
French transliterations, accents or alternative spellings; `source_ascii` is not
an automatically approved English UI label or canonical transliteration.

## Neighborhood semantics — approved by DEC-036; records unapproved

Require a reviewed locality, but make `neighborhood_id` and its display snapshot
nullable. Offer only reviewed subdivisions, with an optional “Not specified” UI
choice represented by null, never a catalog record. If a locality has no meaningful
subdivisions, hide the irrelevant selector and allow submission without one.
Do not fabricate “Central”, “Other” or a duplicate of the locality itself.

Distinguish catalog coverage metadata `reviewed_none`, `reviewed_list` and
`unknown`. `unknown` means missing evidence, not “no neighborhoods exist”. Where
the locality itself is approved, lack of neighborhood coverage should not bar
that locality from onboarding. Any supplied neighborhood must be active and have
that locality as its verified parent. Retain optional street/building details.
Neighborhood uncertainty must not make an unreviewed locality eligible.

DEC-036 approves departure from the older schema's NOT NULL neighborhood
example. The implemented onboarding mechanics allow null and validate supplied
parents. This does not approve a single real subdivision or establish that any
locality has no neighborhoods. This research task makes no schema change.

## Candidate artifacts and measured validation

- [Locality candidates](data/lebanon-localities-candidate.csv): 3,722 records,
  every class-P row from the pinned Lebanon extract, sorted by numeric source ID.
  No population or pilot-region filter. IDs are `geonames:<source-id>` candidate
  identifiers, not approved Maw3ady IDs. No record is activated or approved.
- [Metadata and validation](data/lebanon-geography-candidate.metadata.json):
  source URLs/licenses/hashes, exact transformation rules, original ADM1/ADM2
  records, proposed enum rules, duplicate slug groups, OCHA parent observations
  and explicit approval/adoption status. Both sources are attributed there.

The CSV separates source name, ASCII spelling, source feature/admin codes and
resolved source administrative IDs from **proposed** enum and slug fields.
`locality_parent_id` remains blank for every row: administrative parent resolution
does not certify a discovery parent. Blank values are unresolved, not fabricated.
Future approved Maw3ady IDs must be stable independently of label/slug/source
replacement; retain a separate provenance crosswalk to these source IDs.

Slug collisions are measured across the entire candidate pool before deciding
which records are discovery localities versus subdivisions. They are review
findings, not a claim that every future neighborhood needs a globally unique URL.

| Check                   | Result and adoption implication                                                                                                                                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Structure/identifiers   | 24,740 source rows with 19 fields; 3,722 unique candidate IDs, each matches a source class-P record. 8 ADM1 and 30 ADM2 source records retained.                                                                                                                                                     |
| Source parents          | 36 candidates lack a resolvable ADM1; 3,714 lack ADM2 codes. The eight supplied ADM2 pairs resolve to their recorded ADM1. No source parent is silently reassigned.                                                                                                                                  |
| Canonical mapping       | 1,692 unresolved regions, including most old Mount Lebanon (`05`) rows. Proposed counts span nine enum values but prove neither complete locality coverage nor correct individual mappings.                                                                                                          |
| Subdivision/currentness | 402 PPLX records have no verified locality parent; 11 historical/abandoned/destroyed/historical-capital entries are flagged. These records are retained for review, not auto-excluded or made selectable.                                                                                            |
| Slugs                   | Approved P2 normalization applied strictly to source ASCII names as suggestions: 36 need character/length review; 224 duplicate groups involve 623 records. Duplicates are flagged, not suffixed or merged. Zero nonempty candidates collide with reserved city paths; zero dot-prefixed candidates. |
| OCHA hierarchy          | Download contains 8/26/1,627 ADM1/2/3 features. 17 ADM3 “Conflict” features repeat ID `0` and have invalid parent fields. They cannot become locality records. Other parent checks are mechanical, not a boundary accuracy review.                                                                   |
| Adoption                | **Blocked. Zero approved records.** Shape/provenance validation succeeds with explicitly recorded data defects; URL uniqueness and semantic completeness do not pass for a production catalog.                                                                                                       |

GeoNames archive SHA-256:
`2ede46e61a4461ba3d147cea78df187c14e89c5c4153640517794d5f6ac03c46`.
CSV SHA-256:
`fbb354d1530279607b58215c9cb1f0d791e635d073edef7d21795e3f068758dc`.
OCHA archive SHA-256:
`635d0c9ca51be5499e16f4873b99d2624da064a74dbd01f86032321ddaf049d3`.
The metadata also pins extracted-member hashes. Daily URLs can change; a later
download with a different hash is a new candidate revision, not reproduced evidence.

Validation is document/data inspection only: parse CSV/JSON; verify every candidate
against the retained source; check unique IDs, source parents, allowed proposed
enum values, all normalization/reserved-path outcomes and duplicate groups;
recompute hashes and counts. No executable importer, migration, seed or runtime
configuration was added. Source extraction/check scripts were transient shell
commands, not application code. The candidate licenses permit preparation with
attribution; dataset selection and individual adoption still require G1 approval.

## What still prevents an implementation-ready catalog

1. Review and approve source selection, a catalog maintenance owner, display
   labels, locality identities, source-to-canonical parent assignments and unique
   city slugs. Resolve homonyms without automatic suffixes or label-based merges.
2. Obtain/check missing district parents, reconcile old Mount Lebanon with the
   canonical split, and resolve duplicate districts and cadastral conflict areas.
   License evidence is available for the prepared candidate; parent/coverage
   evidence and product mapping decisions are the gaps.
3. Establish a documented national locality coverage inventory, including rural
   and smaller places; identify omissions and a correction process. Do not call
   all-governorate representation “nationwide-complete”, restrict to pilot cities,
   or add unsupported free-text fallbacks to conceal gaps.
4. Approve real subdivision mappings and the reviewed manifest version. G2's
   nullable semantics are now approved; that does not approve any records.

The smallest next data task is parent/identity/URL reconciliation of this candidate
with a named Lebanese geography reviewer and a coverage checklist. No approved
record set or complete neighborhood source is available yet. This does not alter
the 30-day trial rule, closed admin boundary or open ISS-016–020.


## Reproducible reconciliation checkpoint — 2026-10-13

Baseline: clean `main` at `bb1cda30a17cb874cc7fb966f34ca29a20713bcc`.
This task adds offline review tooling, tests and derived artifacts. It grants no
catalog adoption, import, URL activation or nationwide-readiness approval.
The original candidate CSV, metadata, archives and extracted source files remain
unchanged. All 3,722 identities survive; no merge or filtering is automatic.

### Inputs, provenance and reproducible commands

[Source lock](data/geography-review/sources.lock.json) pins the original candidate,
metadata and eight preserved files under ignored `test-results/geography-review/`:
GeoNames archive, extracted LB.txt and readme; OCHA archive, CKAN metadata and
ADM1/ADM2/ADM3 GeoJSON members. Every available file must match its exact SHA-256.
Hashes for the archives/members/readme are cross-checked against original metadata.
Candidate fields and administrative metadata are also checked against raw records,
not just aggregate counts. No fresh daily extract silently replaces this snapshot.
Preserve exact input bytes; line-ending edits are hash mismatches too.

The pinned readme records GeoNames CC BY 4.0; pinned CKAN metadata records OCHA
CC BY-IGO, with the original study's CC BY 3.0 IGO attribution. Attributions are
retained in the generated report. The publisher's [readme](https://download.geonames.org/export/dump/readme.txt)
and [feature definitions](https://www.geonames.org/export/codes.html) were checked
again: administrative codes identify parent records; PPLX is a populated-place
section, not an explicit locality parent. The HDX web reader remains unavailable;
this run uses hash-verified preserved CKAN/source evidence, not a fresh download.

Run from the repository with Node 20.20.2; dependencies and npm 10.9.2 pins remain
unchanged. No new dependency is required. On this host the existing cached Node is:

`C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe`

With that Node first on PATH, the exact portable commands are:

```powershell
node scripts/geography.mjs --help
node scripts/geography.mjs research
node scripts/geography.mjs research --check
node scripts/geography.mjs adoption
node --test tests/geography/reconcile.test.mjs
node node_modules/eslint/bin/eslint.js scripts/geography.mjs scripts/geography/reconcile.mjs tests/geography/reconcile.test.mjs --max-warnings=0
node node_modules/prettier/bin/prettier.cjs --check scripts/geography.mjs scripts/geography/reconcile.mjs tests/geography/reconcile.test.mjs docs/development/data/geography-review/sources.lock.json docs/development/data/geography-review/review.json
```

`research` writes only [review.json](data/geography-review/review.json) and
[records.jsonl](data/geography-review/records.jsonl), in ordinal source-ID order
with no timestamps or machine paths. `research --check` recomputes and compares
both files byte-for-byte without writing. JSONL keeps one review record per line;
its serialization is checked by that command rather than a spreadsheet formatter.
The original candidate is never an output. Generated files are replaceable;
manual decisions belong in a separate proposed catalog file.

`--source-dir DIR` selects an existing preserved source directory. Missing files
produce explicit source-evidence gaps and zero supported mapping claims; source
mismatches exit 1. Missing-source behavior is tested with clearly fictional unit
fixtures. No source file or reuse blocker exists for this actual local run.
On another checkout, restore the pinned archives and members first; ignored raw
sources are not shipped with Git and the changing daily download may no longer
match. The tooling never fetches, unpacks, imports or modifies sources.

### Results and interpretation

| Measure                                                        | Original research |                             Reconciliation result |
| -------------------------------------------------------------- | ----------------: | ------------------------------------------------: |
| Candidate identities retained / structurally valid             |             3,722 |                                             3,722 |
| Proposed governorate assignments                               |             2,030 | 2,030, with exact source and crosswalk references |
| Unresolved governorates                                        |             1,692 |                                             1,692 |
| Missing explicit district codes                                |             3,714 |                                             3,714 |
| Slug collision groups / records                                |         224 / 623 |                              224 / 623; no merges |
| Disambiguated URL alternatives                                 |                 0 |         623 unapproved source-ID suffix proposals |
| Missing ASCII slug proposals                                   |                36 |                                                36 |
| Subdivision candidates without locality parents                |               402 |                                               402 |
| Noncurrent features requiring review                           |                11 |                                                11 |
| Approved records / independently established national coverage |          0 / none |                                          0 / none |

There are 15 explicit code crosswalk proposals: seven unsplit ADM1 rules and eight
ADM2 rules for old Mount Lebanon. Each includes source administrative ID/name,
OCHA code/explicit parent, canonical region, reasoning and awaiting-review status.
The nine represented governorates do not prove complete localities. No additional
assignment is justified for missing district codes. Of 1,692 unresolved records,
1,656 have old Mount Lebanon code 05 without a district; 36 lack a resolvable ADM1.
OCHA's 17 conflict cadaster records remain flagged, including repeated code 0;
no cadaster or district becomes a municipality, city or neighborhood by inference.

The 974 within-group pairs are triaged as follows (pairs, not unique places):

| Classification                      | Pairs | Evidence and limit                                                                                                                    |
| ----------------------------------- | ----: | ------------------------------------------------------------------------------------------------------------------------------------- |
| Distinct administrative assignments |   119 | Exact source codes support different canonical governorates. Preserve distinct identities; this does not certify source accuracy.     |
| Possible alias                      |    56 | Different primary names, an explicit alternate-name reference, and the same recorded administrative context. No approved equivalence. |
| Possible duplicate                  |   242 | Exact primary name, feature type and ADM1 agree. Similarity alone cannot establish one place.                                         |
| Unresolved                          |   557 | Evidence does not support a stronger classification.                                                                                  |

For example, Aamra `geonames:280513` / `geonames:434624` have distinct
administrative assignments. Douane `geonames:6276947` / `geonames:6277965`
are possible duplicates. Every pair and its reasoning is in the report; aliases
remain attached to their source identity in JSONL. Cross-slug duplicates are not
exhaustively discovered: the study's Hazmiye/Hazmiyeh case still needs independent
identity evidence. Coordinates are not used to infer parents or equality.

A collision alternative such as `<original-slug>-gn-<source-id>` is a traceable
review choice, not an approved suffix policy. Proposals are checked against the
50-character grammar, reserved paths, other proposals and original keys. They
are never truncated or activated. Human-readable disambiguators need explicit
administrative evidence and a product decision. Beirut/Achrafieh, Metn's role and
Baabda town versus district remain the original unresolved product choices.

### Research validation versus adoption validation

Research success means source structure/provenance checks passed and gaps were
reported accurately. It never marks a record active, adopted or approved.
The four independent outcomes are structural validity, supported mapping
proposals, pending product decisions and **unverified** nationwide coverage.

`node scripts/geography.mjs adoption` validates an in-memory unapproved draft
against freshly checked research and exits **2**, as required. It does not write
a catalog. `adoption path/to/proposed-catalog.json` accepts a separate proposal:

- Root fields: `schema_version: 1`, nonempty `version`, `maintenance_owner`,
  `approval: { reviewer, reference }`, `coverage`, `source_dispositions`, `records`.
- Coverage must honestly say `{ status: "unverified", claim_nationwide: false }`.
  Establishing coverage needs a separately reviewed independent inventory model;
  nine governorates, a boolean or an evidence URL cannot satisfy that gate.
- Every source identity needs exactly one disposition containing `source_id`,
  `decision` (included/excluded), `reason` and `approval`. Missing/deferred
  dispositions fail. Included sources must have records, and excluded sources
  cannot appear as records. Thus dropping ambiguous rows cannot manufacture a pass.
- Record fields: stable UUID `id`, `kind` (locality/neighborhood), `label`,
  `source_ids`, `region`, `url_key`, `parent_id`, `neighborhood_coverage`,
  and `approval`. Duplicate canonical/source IDs, duplicate or reserved URL keys,
  unknown provenance and unsupported/mismatched regions fail.
- A locality has null `parent_id` and may retain `neighborhood_coverage: "unknown"`.
  It does not require a manufactured neighborhood. An actual neighborhood requires
  a valid parent of the same region and explicit relationship evidence. The pinned
  inputs supply none, so real neighborhood adoption fails until that evidence and
  its validation are separately added. Reviewed-none/list coverage claims, source
  consolidation and noncurrent/place-type conversions likewise remain fail-closed.

Approval references are required data, not authenticated sign-off. Even a technically
valid, explicitly scoped proposal returns `authorization: "not_granted_by_tool"`.
It grants no import/publication permission or national-readiness claim. No real
reviewer, maintenance owner, approval reference or canonical UUID is invented.
Fictional approval fields appear only in isolated unit fixtures proving validator
behavior; they are not real catalog evidence.

### Proposed next catalog step — approval still required

| Proposed decision                                                    | Evidence available                                                | Still needed                                                                              |
| -------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Accept/reject the 15 administrative crosswalk proposals              | Pinned code/parent records and per-record traces                  | Authorized geography review, especially the historical Mount Lebanon split                |
| Assign missing district/region relationships                         | Explicit unresolved-ID lists                                      | Additional authoritative, licensed relationship evidence; no name/coordinate guesses      |
| Set identity, inclusion/exclusion, English labels and discovery URLs | 224 collision groups, pair reasons, aliases, 623 URL alternatives | Explicit record dispositions and product URL decisions; no automatic merges               |
| Approve actual neighborhood relationships                            | 402 named subdivision candidates                                  | Explicit locality-parent evidence; nullable behavior stays approved                       |
| Establish national coverage and maintenance                          | All original records retained, gaps enumerated                    | Independent locality inventory, omission review and an authorized maintenance owner       |
| Design a publishable versioned catalog                               | Stable source identities/provenance remain traceable              | Reviewed immutable publication model, approval manifest and separate import authorization |

### Checkpoint evidence and limits

The targeted test suite covers deterministic output, source/hash tampering,
structural/parent failures, ambiguous records, duplicate/alias triage, URL rules,
nullable neighborhoods, omission-based false success and adoption rejection.
Actual results on 2026-10-13:

- `node --test tests/geography/reconcile.test.mjs`: **13 passed, 0 failed**.
- `research` and final `research --check`: exit **0**, structural errors **0**,
  all eight source hashes verified, both derived files reproduced byte-for-byte.
- `adoption`: exit **2**, `passed: false`, `authorization: not_granted_by_tool`.
  It reports all 1,692 mapping gaps and all 402 missing neighborhood parents,
  alongside required dispositions, identifiers and approvals.
- Scoped ESLint command above: exit **0**, zero warnings.
- Scoped Prettier command above: exit **0** after correcting generator formatting.
  The first check failed only for `review.json`; generation now uses the existing
  pinned Prettier and project configuration. Its hashes are included in the report.
- Repository `format:check` scope, invoked through the pinned Node executable as
  `node node_modules/prettier/bin/prettier.cjs --check "app/**/*.{css,ts,tsx}" "lib/**/*.ts" "*.{json,mjs,ts}"`:
  exit **0**. No application files were modified.
- `git diff --check`: exit **0**; Git's existing LF/CRLF conversion warnings are
  informational. Original candidate, metadata, migrations, application, onboarding
  harness/tests, generated types, configuration and dependency pins remain unchanged.

Final source/output SHA-256 values (raw file bytes):

| Path                                  | SHA-256                                                            |
| ------------------------------------- | ------------------------------------------------------------------ |
| `scripts/geography.mjs`               | `9cf4d95c9d73b2e629e2fe2d97e02dbdbffeb7c3a7d48aab46f2c274b1227ae9` |
| `scripts/geography/reconcile.mjs`     | `692b77068c81eb00c0ddc76f5186f8dfed08b53d6952617e4404c8ba08d726d9` |
| `tests/geography/reconcile.test.mjs`  | `6e153995b24fc52f69e552c67050b48be3cd135f685e09bd8a5b5b930e607512` |
| `data/geography-review/review.json`   | `69e71feeaccd4cc9be08f6f45be5a22e3102e0053ff855f029ec219b3758a173` |
| `data/geography-review/records.jsonl` | `6fd8341694f2019b4a34252788b3a6894c823f374a31e7a0180f4a0aa964c6f5` |

The initial combined PowerShell research/adoption invocation reported shell exit 1
because adoption intentionally failed; the separate native exit code is checked
as 2. The shell sandbox could not initialize, so the existing Node tool and approved
pinned-tool shell execution were used. No authentication, database or browser
acceptance is rerun. Their unchanged fictional-location onboarding evidence remains
historical. No Docker/WSL operation, import, migration edit, upgrade, deployment,
staging, commit or push belongs to this checkpoint. ISS-016–020 remain open.

Exact task inventory: seven modified tracked documents (`DONE.md`,
`IMPLEMENTATION_CHECKLIST.md`, `IMPLEMENTED.md`, `ISSUES.md`, `REMAINING.md`,
`STRUCTURE.md`, `docs/development/GEOGRAPHY_DATA_DECISION.md`) and six new files
(`scripts/geography.mjs`, `scripts/geography/reconcile.mjs`,
`tests/geography/reconcile.test.mjs`,
`docs/development/data/geography-review/sources.lock.json`,
`docs/development/data/geography-review/review.json`,
`docs/development/data/geography-review/records.jsonl`). There was no inherited
uncommitted work. `DONE.md` retains its historical contents as an unchanged prefix.
Branch/HEAD remain `main / bb1cda30a17cb874cc7fb966f34ca29a20713bcc`; index empty.
No owned runtime or preview was started. Resource cleanup comparisons in the
onboarding report remain historical; current Docker inventory is unverified and
was not queried in this task.
