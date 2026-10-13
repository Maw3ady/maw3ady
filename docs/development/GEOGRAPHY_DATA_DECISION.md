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

## Neighborhood recommendation — G2 awaiting approval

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

This requires explicit approval to depart from the older schema's NOT NULL
neighborhood example; readiness §9 names the field without defining its required
nullability. Alternatives are requiring a neighborhood only for `reviewed_list`
(blocks users who cannot identify one), or requiring one everywhere (fabricates
precision and excludes valid localities). Prefer nullable everywhere, with genuine
parent validation when supplied. No schema change is made here.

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
