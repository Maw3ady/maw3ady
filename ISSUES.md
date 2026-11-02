# ISSUES.md — Active Risks, Blockers, and Technical Debt

Use stable IDs. Close an issue only when its resolution criteria are met and evidence is added.

## Open issues

### ISS-001 — Whish merchant access and API maturity

- **Type:** External blocker/risk
- **Priority:** P0 for billing; does not block Sprint 0–3
- **Source:** Vision open risks; integrations and billing documents
- **Problem:** Merchant onboarding timeline, sandbox access, final webhook contract, and production capabilities are not yet proven.
- **Required action:** Submit merchant application early; obtain sandbox documentation/credentials; record exact signature and idempotency contract.
- **Resolution criteria:** Sandbox payment-link creation and signed webhook simulation pass; production onboarding path is documented.

### ISS-002 — Remote Supabase provisioning and database baseline remain pending

- **Type:** Environment blocker
- **Priority:** P0
- **Problem:** Staging/production provisioning and the application database baseline
  remain unverified. The local infrastructure foundation is verified separately.
- **2026-10-09 correction:** Local project `maw3ady-local-65db96c` passed startup,
  loopback, PostgreSQL/API/Studio, and volume-preserving stop/start checks in
  Sprint 0.2. Earlier wording that local configuration was unverified is superseded.
- **Later identity evidence:** Fresh reset/reconstruction passes on the separately
  authorized disposable target for the two identity tables only. The persistent
  project remains unchanged; remaining schema and all remote gates stay open.
- **Required action:** In separately authorized work, validate the application
  database baseline and provision `maw3ady-staging` / `maw3ady-production` in
  Frankfurt when appropriate; keep credentials outside Git. Neither resets nor
  remote provisioning are part of Sprint 0.2 or this checkpoint review.
- **Resolution criteria:** Local reset passes; staging is linked and deployable; production setup is documented without exposing secrets.

### ISS-003 — Vercel/GitHub delivery controls are not configured

- **Type:** Environment/governance blocker
- **Priority:** P0
- **Problem:** The GitHub remote is configured, but preview deployment, branch
  controls, CI, and release promotion are not yet evidenced.
- **Required action:** Configure GitHub repository and Vercel project; add CI; protect production promotion.
- **Resolution criteria:** Pull request checks pass, preview deployment works, staging deploy is reproducible, and production requires explicit approval.

### ISS-004 — Legacy source documents contain conflicting implementation examples

- **Type:** Documentation hazard
- **Priority:** P0 ongoing
- **Examples:** `Mawaedi` naming; phone/Apple auth in Phase 1; `[region]` routes; public schedule reads; migration idempotency wording; server-local date examples.
- **Required action:** Always apply readiness addendum and `DECISIONS.md`; update implementation-facing docs as code lands.
- **Resolution criteria:** No active code/config uses superseded behavior; all relevant tests enforce the canonical decisions.

### ISS-005 — Booking concurrency protection needs a finalized SQL design

- **Type:** High-risk technical design
- **Priority:** P0 before booking implementation
- **Problem:** The sources require transactional rechecks but do not provide a complete production-ready RPC with concurrency proof.
- **Required action:** Design a transactional booking function, locking strategy, staff/resource allocation, retry/error contract, and concurrency tests. Evaluate `tstzrange` exclusion constraints.
- **Resolution criteria:** Concurrent integration test demonstrates that overlapping requests cannot both succeed.
- **2026-10-24 proposal:** [AVAILABILITY_CONTRACT.md](docs/development/AVAILABILITY_CONTRACT.md#a5-snapshot-consistency-and-the-booking-boundary)
  separates a private schedule-fit read snapshot from future transactional
  occupancy, staff/resource allocation and empty-slot protection. No concurrency
  implementation or resolution evidence is added; ISS-005 remains open.
- **2026-10-24 approved preview evidence:** DEC-074–079 and
  [AVAILABILITY.md](docs/development/AVAILABILITY.md) add observed read-snapshot
  races and non-reservation checks only. They do not serialize competing bookings,
  allocate resources or protect empty slots. ISS-005 remains open.
- **2026-11-02 completion:** The approved preview's read-snapshot/non-reservation
  acceptance and affected regressions are complete with explicit input mappings.
  No booking concurrency criterion is closed by this evidence.

### ISS-006 — DST edge-case behavior requires executable specifications

- **Type:** Correctness risk
- **Priority:** P0 before availability completion
- **Problem:** Lebanon DST creates missing and duplicated local times. Private configuration and preview have bounded evidence; complete bookable availability remains unverified.
- **Required action:** Define and test spring-forward rejection and fall-back disambiguation using `Asia/Beirut`.
- **Resolution criteria:** Unit and integration tests cover both transitions and UTC round trips.
- **2026-10-14 proposal:** [OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md)
  specifies unapproved gap/fold offsets, all-day midnight boundaries and recurring
  wall-time interpretation, with examples checked against Node tzdb 2025c. This is
  documentation inspection, not executable application/database acceptance.
  date-fns/date-fns-tz are absent; H7 proposes their explicit pinned addition.
  Future closure-conversion acceptance narrows only that subcriterion; availability,
  booking and D4 staff/add-on/resource decisions remain open.
- **2026-10-24 proposal:** The accepted hours/staff-schedules contracts now supply
  concrete exception conversion and the installed calendar libraries. The new
  [availability proposal](docs/development/AVAILABILITY_CONTRACT.md#a6-acceptance-and-evidence-after-approval)
  specifies recurring gap/fold sets, full-interval containment, independent UTC
  examples and future cross-runtime acceptance. This does not replace historical
  evidence or close ISS-006/D4; no availability runtime tests were run.

- **2026-10-24 implementation finding:** Availability attempts 05/06 exposed a
  host-zone normalization defect in the installed `date-fns-tz` wall-Date path:
  UTC `2026-03-28T23:00Z` became Beirut `03:00 +03:00` in a Europe/Paris process,
  whereas the correct value is `02:00 +03:00`. The private preview now uses
  explicit Beirut Intl wall parts, original-instant offset formatting and UTC
  round-trip verification. See [AVAILABILITY.md](docs/development/AVAILABILITY.md)
  for diagnostics and acceptance status. Existing accepted calendar helpers and
  historical evidence were preserved; their broader host-zone presentation and
  concrete-selection coverage is not repaired or newly certified by this change.
  Extend those specifications before full availability/booking acceptance.
- **Preview subcriterion:** Independent literal UTC examples, recurring split
  intervals, separate fold occurrences/excluded gaps, full-interval containment
  and actual PostgreSQL/Node comparisons now pass for the approved private preview.
  This narrows that calculation subcriterion; the preceding shared-helper
  qualification, booking-time selection/rechecks and broader D4 work remain open.
- **2026-11-02 completion:** Private recurrence/fit acceptance passes with fresh
  PostgreSQL/Node comparisons and four current-browser timezone contexts. Genuine
  fold UI evidence is narrowly mapped from October; fresh hours/staff-schedules
  commands cover both 2027 23-hour and 25-hour dates. Historical failures and the
  shared-helper qualification above remain intact; broader ISS-006 stays open.

### ISS-007 — RLS policy design must be reconciled with scheduling privacy

- **Type:** Security risk
- **Priority:** P0 before public availability
- **Problem:** Older RLS examples may expose raw schedules needed by a client-side algorithm.
- **Required action:** Keep raw schedule/appointment/resource tables private; expose a minimal computed availability boundary.
- **Resolution criteria:** Anonymous positive tests receive slots only; negative tests cannot read raw scheduling rows.
- **2026-10-24 proposal:** [AVAILABILITY_CONTRACT.md](docs/development/AVAILABILITY_CONTRACT.md#a4-exact-private-boundary-limits-and-errors)
  recommends an owner-only exact computed projection with preserved direct raw
  scheduling denials. Its anonymous preview denial is not the later positive
  public-slot test. Appointment/resource exposure and ISS-007 remain open.
- **Approved private boundary evidence:** Exact owner-only computed projections,
  direct raw table/column/join/helper denials and absence of scheduling Realtime
  publication pass on disposable fictional targets. No public endpoint or customer
  slot promise exists. Positive public-slot and future appointment/resource
  privacy tests remain required; ISS-007 remains open.
- **2026-11-02 completion:** Private projection/denial, bounded-work, navigation
  and regression acceptance is complete. Authorized post-trial preview reads
  restore no write rights. This supplies no positive public/customer slot test.

### ISS-008 — Brand assets contain historical naming

- **Type:** Product/design debt
- **Priority:** P1 before public UI
- **Problem:** Some source assets and prompts use `Mawaedi` while implementation must use `Maw3ady`.
- **Required action:** Produce approved Maw3ady wordmark/export set without altering the canonical palette and positioning.
- **Resolution criteria:** Public assets, metadata, email, and UI contain only Maw3ady naming.

### ISS-009 — Legal documents require qualified review

- **Type:** Launch blocker
- **Priority:** P1 before production
- **Problem:** The legal source is a planning framework, not final legal advice.
- **Required action:** Engage counsel familiar with Lebanese law and relevant GDPR/data-transfer considerations.
- **Resolution criteria:** Approved Privacy Policy, customer Terms, Shop Owner Agreement, Acceptable Use Policy, Cookie Policy, refund rules, and DPA are versioned and published.

### ISS-010 — Independent backup destination and restore process are undecided

- **Type:** Operational risk
- **Priority:** P1 before production
- **Problem:** The sources allow S3, Backblaze B2, or similar; no provider or proven restore exists.
- **Required action:** Select provider, encrypt backups, set retention, alert on failures, and test restore to an isolated environment.
- **Resolution criteria:** Database and private Storage backup plus restore drill succeed and are documented.

### ISS-011 — Google Maps cost and key restrictions need confirmation

- **Type:** External cost/security risk
- **Priority:** P1 before map launch
- **Required action:** Create separate browser/server keys, restrict referrers/APIs, set quotas/budgets, and define fallback behavior.
- **Resolution criteria:** Staging maps/geocoding work with restricted keys and cost alerts.

### ISS-012 — Email provider is not finally selected

- **Type:** Integration decision
- **Priority:** P1
- **Problem:** Sources allow Resend or Postmark; deployment examples use Resend.
- **Required action:** Select provider based on Lebanon deliverability, cost, webhook support, and operations.
- **Resolution criteria:** Decision is added to `DECISIONS.md`; domain authentication and staging delivery tests pass.

### ISS-013 — Analytics scope may be too broad for the first vertical slice

- **Type:** Scope risk
- **Priority:** P1
- **Problem:** The vision lists advanced Phase 1 analytics, while the readiness addendum prioritizes the marketplace loop and basic analytics.
- **Required action:** Implement only metrics supported by reliable operational data after the core loop; avoid delaying launch-critical work.
- **Resolution criteria:** A bounded Phase 1 analytics list is approved and scheduled after core booking/deposit/billing work.

### ISS-016 — Optional WASM dependency inventory reports extraneous entries

- **Type:** Dependency inventory debt
- **Priority:** P2
- **Status:** Open; not a failed application gate.
- **Observed:** After a successful Node `20.20.2` / npm `10.9.2` clean install,
  `npm ls --depth=0` exits zero but labels five locked packages extraneous:
  `@emnapi/core@2.0.0-alpha.3`, `@emnapi/runtime@2.0.0-alpha.3`,
  `@emnapi/wasi-threads@2.0.1`, `@napi-rs/wasm-runtime@1.2.0`, and
  `@tybys/wasm-util@0.10.3`.
- **Investigation:** Installed versions match the lockfile; `npm explain` and
  lockfile parent inspection identify the optional WASM runtime dependency
  family. All five entries already exist at baseline `65db96c` with the same
  versions. No missing/invalid direct dependency or engine error was reported.
  All existing application checks pass. No pruning, package upgrades, forced
  resolution, or audit fixes were applied.
- **Resolution criteria:** Explain or correct npm's optional-package inventory
  classification during a scoped dependency task while preserving cross-platform
  lockfile completeness and passing the existing gates.
- **Resume investigation:** `npm explain` and `npm ls --depth=0` both exit zero
  and reproduce all five `extraneous` labels. Lockfile origins are
  `vite@8.1.5 -> rolldown@1.1.5 -> @rolldown/binding-wasm32-wasi@1.1.5` and
  `eslint-config-next@15.5.22 -> eslint-import-resolver-typescript@3.10.1 ->
unrs-resolver@1.12.2 -> @unrs/resolver-binding-wasm32-wasi@1.12.2`.
  Those bindings require `@napi-rs/wasm-runtime` with ranges `^1.1.6` and
  `^1.1.4`, respectively; the lock resolves `1.2.0`. Its peers require
  `@emnapi/core` and `@emnapi/runtime` at `^2.0.0-alpha.3`; core depends on
  `@emnapi/wasi-threads@2.0.1`; the WASM runtime depends on
  `@tybys/wasm-util@^0.10.3` (locked `0.10.3`). The binding packages declare
  CPU `wasm32` and are absent on this Windows x64 install; the five descendants
  remain installed. Their separate older 1.x nested dependencies must not be
  confused with the root 2.x packages.
- **Risk boundary:** Optional/extraneous labels do not establish harmlessness.
  No runtime-reachability or package-code security review was performed. None
  of the five is directly listed in the current audit, which is not a safety
  guarantee. The audit reports other vulnerabilities tracked in `ISS-017`.
- **After ISS-017 remediation (2026-10-09):** Fresh `npm ci` and `npm ls`
  retain all five original names/versions above. `npm ls --depth=0` now flags
  six entries; `npm ls --all --json` flags seven, both exiting zero with no
  missing/invalid dependencies. The added entries are
  `@img/sharp-wasm32@0.35.5` and its nested `@emnapi/runtime@1.11.3`.
  Their locked origin is `next@15.5.27 -> sharp@0.35.5 ->` optional
  `@img/sharp-freebsd-wasm32@0.35.5` / `@img/sharp-webcontainers-wasm32@0.35.5`
  `-> @img/sharp-wasm32@0.35.5 -> @emnapi/runtime@^1.11.3`.
  The platform wrappers are excluded on Windows x64, but descendants remain
  installed. The earlier resolver path now uses `eslint-config-next@15.5.27`;
  its other versions are unchanged. No prune was performed. Classification
  debt remains open; passing audits or native Sharp checks do not prove these
  optional entries harmless.

### ISS-017 — Dependency security remediation remains incomplete

- **Type:** Security risk
- **Priority:** P0 before application exposure or release
- **Status:** Open; compatible targeted repairs verified, development findings remain.
- **Historical evidence:** At `2026-10-09T14:32:01+02:00`, Node `20.20.2` / npm `10.9.2`
  ran `npm audit --json --fetch-retries=0 --fetch-timeout=30000`. The registry
  returned a complete result with exit code 1, no audit error, and empty stderr:
  19 affected package entries (1 critical, 14 high, 4 moderate). This is an
  audit failure, not an unavailable audit and not a failed application test.
- **Original material findings:** `next@15.5.22` was critical; the publisher confirms
  [Windows-hosted RCE](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36)
  and [AVIF image-optimization RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4)
  advisories. Other affected entries include runtime dependencies as well as
  development tooling; see the complete package/version table in the report.
- **Authorized repair, 2026-10-09:** Next.js and its ESLint config are now
  `15.5.27`; Vitest is `4.1.11`. Targeted lock updates patch brace-expansion,
  js-yaml, nanoid, source-map-js, undici, and sharp. A scoped
  `next@15.5.27 -> postcss: $postcss` override replaces Next's exact `8.4.31`
  dependency with the existing `8.5.24` pin for four PostCSS advisories. It is
  limited to that parent/version, supported by the inspected PostCSS 8 API,
  fresh build and served CSS evidence; reevaluate/remove it when upstream
  ships a patched dependency. No framework major or unrelated direct pin changed.
- **Fresh evidence:** Node `20.20.2` / npm `10.9.2`; clean install reproduced
  the lock without rewriting it; format, lint, typecheck, health test, build,
  native Sharp probe, and loopback home/health/CSS smoke checks passed.
  Full audit: exit 1, **9 affected entries (0 critical, 7 high, 2 moderate),
  2 unique advisories**. Production audit (`--omit=dev`): exit 0, zero findings.
  Both were complete results with empty stderr. This is partial remediation,
  not a clean full audit or production-readiness claim.
- **Hours dependency check, 2026-10-22:** the two approved exact additions
  (`date-fns@4.1.0`, `date-fns-tz@3.2.0`) have compatible official manifests,
  no added transitive dependencies and no scoped advisory findings. All 639
  pre-existing lock entries are unchanged. Production audit remains zero;
  the complete current audit reports **12 development entries: 8 high,
  4 moderate, 0 critical**, including the existing tooling graph and Vitest
  mocker advisory. No bulk repair was attempted. Details and dated machine
  evidence are in [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md).
- **Remaining findings and decision:**
  [braces GHSA-vfj7-8cjw-p6xm](https://github.com/micromatch/braces/issues/70)
  has no published fix (`3.0.3` remains latest), affecting the Tailwind 3 and
  matching Next ESLint config's chokidar/micromatch/fast-glob paths.
  [selector-parser GHSA-rj75-hqrm-r3gf](https://github.com/postcss/postcss-selector-parser/security/advisories/GHSA-rj75-hqrm-r3gf)
  needs `7.1.6`, outside Tailwind `3.4.19` and postcss-nested `6.2.0`'s 6.x
  ranges. Decide on a separately scoped Tailwind/tooling major migration or
  upstream patched releases. npm's Tailwind `4.3.3` suggestion and ESLint-config
  downgrade to `14.2.35` are not applied; neither is an approved drop-in repair.
  Development classification alone does not establish harmlessness.
- **Resolution criteria:** A reviewed remediation or explicit risk disposition
  addresses the advisories with fresh audit and applicable test evidence.
  Passing build/tests alone does not satisfy this criterion.

### ISS-018 — Shared Docker Desktop requires security maintenance

- **Type:** Host security maintenance
- **Priority:** P1
- **Observed:** Docker Desktop `4.40.0 (187762)` / Engine `28.0.4`, confirmed
  through the intended local Linux engine on 2026-10-09.
- **Finding:** The installed Desktop predates the `4.44.3` fix for
  CVE-2025-9074 (container access to the Docker Engine API) and the `4.43.0`
  fix for CVE-2025-6587 (sensitive environment values in diagnostic logs).
  See [Docker security announcements](https://docs.docker.com/security/security-announcements/).
  Loopback publishing does not resolve these host-level issues. This is not a
  comprehensive audit of all later Desktop advisories or individual service images.
- **Required action:** The operator should plan a separately authorized shared-host
  maintenance window, evaluate current supported releases and workload compatibility,
  preserve all project data, and reverify unrelated services afterward.
- **Scope boundary:** No upgrade, restart, backend/configuration change, diagnostic
  bundle collection, or unrelated workload repair was performed in Sprint 0.2.
- **Resolution criteria:** Record the maintained Desktop/Engine versions, relevant
  advisory coverage, and post-maintenance workload verification.

### ISS-019 — Pre-implementation schema and authorization gates remain unresolved

**Current-status reading guide:** the chronological proposal entries below are
historical. DEC-036–038 supersede the early neighborhood/quota/implementation
gaps; DEC-039 and DEC-040–046 plus their acceptance reports supersede the local
MFA/review gaps. Broader business/production gates remain open. DEC-047–052 approve only the private owner-service extension; fresh acceptance
is tracked in [OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md).

- **Type:** Design/security gate; reference findings, not demonstrated application vulnerabilities
- **Priority:** P0 before the affected business implementation; P1/P2 sub-gates are identified in the review
- **Status:** Open; documentation review complete, identity-only database subset
  implemented/tested on an isolated target. Broader implementation/tests pending.
- **Evidence:** [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md)
  consolidates three independent read-only streams with exact source locations,
  classifications, actor/action/field matrix, decisions D1–D6 and future tests.
- **Required action:** Resolve field-level writes/reads, cross-shop constraints,
  privileged function contracts, verified-email/MFA enforcement, and transaction
  invariants before exposing the corresponding data or commands. Settle each
  product decision before its named gate; do not silently change canonical decisions.
  The bounded identity/permission slice now passes; see
  [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md). F01/F03/F09/F16
  have identity-only evidence; remaining actor/tenant/business and real Auth/API
  gates are not closed.
- **Later local Auth/API subcriteria:** Public signup, captured local confirmation,
  independent password sessions and existing identity PostgREST permissions pass
  on `maw3ady-identity-20261009191956-bbe25d`: 14 SQL groups plus 10 API groups,
  74 HTTP requests, source-bound evidence and scoped cleanup. This supersedes
  only the local identity API evidence gap above. Browser sessions, token
  lifecycle, OAuth, real MFA, business verification, tenant authorization and
  hosted/production enforcement remain open; see the identity report.
- **Later local application subcriteria:** Server-managed email/password account
  flows, real browser confirmation/recovery, profile-only actions, refresh,
  current-session logout and CSRF/redirect/replay checks pass on the final owned
  target `maw3ady-identity-20261009205421-ed78b5`. Independent review corrections
  and failed/interrupted attempts are recorded in
  [ACCOUNT_AUTH.md](docs/development/ACCOUNT_AUTH.md). This narrows only the local
  account gap. Distributed rate/recovery state, complete token lifecycle, OAuth,
  MFA, business verification, tenant authorization and production remain open.
- **Initial onboarding proposal, 2026-10-10 (historical):**
  [SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md)
  proposes D1 geography/catalog, normalization/URL lifecycle and memory-only
  drafts; it maps atomic owner/trial creation and pending-only access to future
  tests. No recommendation is approved. The initial national catalog/source
  remains unavailable for implementation; D1 approval and all tenant acceptance
  remain open. The 30-day trial still starts at shop creation, before approval.
- **Subsequent scoped approval/data review, 2026-10-10:** DEC-032–035 approve
  catalog structure, ASCII/URL rules, memory drafts and pending-only field/access
  scope except neighborhoods. The contract now requires current verified identity,
  active accepted ownership and a pending non-deleted shop for replay, with
  lifecycle/revocation and database quota concurrency acceptance. Three committed
  creations/rolling 24 hours is a recommendation, not approved policy.
  [GEOGRAPHY_DATA_DECISION.md](docs/development/GEOGRAPHY_DATA_DECISION.md)
  compares primary sources and records an unapproved 3,722-record candidate:
  1,692 region mappings unresolved, 224 duplicate slug groups, 402 subdivision
  parents absent; CDR/OCHA has an eight-governorate hierarchy and 17 conflict
  polygons. Source licenses support candidate preparation, not product adoption
  or completeness. Dataset/record/coverage approval, neighborhood requirements,
  numeric quota and implementation/runtime authorization remain open. No shop
  permission, migration or runtime subcriterion is completed.
- **Later fictional-catalog mechanics acceptance, 2026-10-11:** DEC-036?038
  approve nullable reviewed neighborhoods, three committed creations per rolling
  24 hours and disposable fictional-only runtime scope. Final target
  `maw3ady-identity-20261011203132-cd45fb` passes reconstruction/rollback/types,
  14 identity SQL, four catalog, nine onboarding API, nine onboarding-browser
  and 12 account-browser groups. [Onboarding evidence](docs/development/SHOP_ONBOARDING.md)
  records independent review, corrected test failures, source hashes and cleanup.
  This narrows only the verified-owner pending-shop subcriteria. Real catalog
  approval/publication, nationwide coverage, broader roles and production remain
  open; ISS-016?020 are not closed or waived. Earlier proposal entries are historical.
- **Geography tooling, 2026-10-13:** Hash-verified reconciliation now reproduces
  2,030 supported mapping proposals and 1,692 unresolved mappings from the
  unchanged candidate. All 224 duplicate slug groups and 402 unknown subdivision
  parents remain review gates. Adoption validation rejects missing source
  dispositions, invalid parents/identifiers/URLs and unsupported coverage claims;
  it grants no approval. The [geography study](docs/development/GEOGRAPHY_DATA_DECISION.md#reproducible-reconciliation-checkpoint--2026-10-13)
  records commands, evidence and the next approval table. No maintenance owner,
  real catalog or national completeness is approved; ISS-016–020 stay open.
- **Shop review proposal, 2026-10-14:** [SHOP_APPROVAL_CONTRACT.md](docs/development/SHOP_APPROVAL_CONTRACT.md)
  specifies unapproved action/role/self-review rules, owner outcome visibility,
  atomic decision/audit/retry behavior and an explicit revocation authorization
  point. P1–P7 must be approved before implementation. Active shop status must
  not enable the legacy public-read example or operational entitlement. This
  documentation resolves no implementation subcriterion; D2 and ISS-016–020 stay open.
- **Subsequent authorization, 2026-10-14:** The user approved P1–P7 in DEC-040–046
  and authorized the bounded implementation and disposable fictional acceptance.
  [SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md) records its progress and
  evidence; earlier proposal wording above is historical. G1, D2's wider gates,
  production and ISS-016–020 remain open.
- **Bounded review verified, 2026-10-14:** Final owned `maw3ady-identity-20261014132544-ba470c`
  passes seven-migration reconstruction/rollback/types, 15 review API/five browser
  groups, fresh identity/onboarding/MFA/account regressions and exact 91-source
  hash comparison. [SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md) preserves
  failures, one focused review and corrections, including live post-lock authorization
  barriers and their explicit post-authorization revocation limitation. Cleanup
  preserves the fresh 34/60/10 baseline. Only this local fictional review/result
  subcriterion is complete; no public/operational capability or wider gate is waived.
- **Owner service contract, 2026-10-14 (approved S1–S6 / DEC-047–052):**
  [OWNER_SERVICE_MANAGEMENT_CONTRACT.md](docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md)
  specifies verified owner-only private catalog capabilities, exact trial expiry/read-only
  behavior, source-derived field limits with explicit additions, immutable history/
  retries and a fresh post-lock authorization point. The seven-day billing rule
  is preserved and does not extend this private trial-only write entitlement.
  Late-approved shops may have no write window or renewal path. Local SQL/API/browser
  acceptance is complete in [OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md),
  including live session checks, genuine OTP recovery denial, observed revocation/
  expiry barriers and exact receipt/history behavior. OTP-only confirmation and
  recovery require a separate password login for services. Only this fictional
  private-service subcriterion is complete; billing, legal retention, delegation,
  publication/booking and the wider gates remain open.
- **Hours/closures proposal, 2026-10-14:**
  [OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md)
  records unapproved H1–H7, exact private schedule/closure projections and the
  later implementation/acceptance plan. DEC-047–052 do not grant hours authority.
  Original-trial expiry would prevent closure cancellation as well as creation;
  booking remains closed and future activation must revisit that consequence.
  No new implementation subcriterion or active decision is completed.
- **Hours/closures implementation, 2026-10-22:** H1–H7 approved as DEC-053–059.
  Two migrations, five tables, six RPCs and protected forms now exist; current
  local checks and focused review corrections pass. ISS-023 now has a reviewed
  bounded disposition with historical causes unknown; see
  [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md).
  Early disposable runs invoked legacy Auth-write fixtures but did not complete
  hours acceptance. The initial blanket fixture interpretation was too broad;
  the user clarified narrow disposable timestamp setup around genuine sessions
  is authorized. Unchanged broad suites remain historical, with focused current
  assertions and exact restoration. No persistent
  resources were changed. Wider gates and historical evidence remain intact.
- **Staff catalog proposal, 2026-10-23:**
  [OWNER_STAFF_CONTRACT.md](docs/development/OWNER_STAFF_CONTRACT.md) proposes
  ST1–ST7 for owner-only private profiles independent of Auth/memberships,
  tenant-constrained service assignments and atomic full staff history/retries.
  It reconciles broad legacy public/delegated access, active/bookable defaults,
  overrides and cascading identity deletion. Approval is still required; no DEC
  identifier, fixed table/RPC count or staff implementation is approved. D2 account
  delegation is excluded; staff hours/time off are a later milestone. The accepted
  service foundation is sufficient for this smaller catalog slice, but eligibility
  does not establish slots. No implementation finding or wider gate is closed.
- **Staff approval/execution, 2026-10-23:** The preceding proposal entry is
  historical. The user approved ST1–ST7 and detailed rules as DEC-060–066;
  implementation and focused isolated acceptance are now in progress in
  [OWNER_STAFF.md](docs/development/OWNER_STAFF.md). Independent review corrections
  are applied; final acceptance is pending. No broader D2/F12, scheduling,
  booking, geography or production gate is closed by approval or code alone.
- **Staff isolated acceptance, 2026-10-23:** The preceding execution checkpoint is
  historical. DEC-060–066's private catalog slice is now verified with two forward
  migrations, restricted RLS/RPCs, full aggregate history, eight API groups,
  27 observed barriers and final browser/contrast evidence. One independent review
  and targeted corrections are complete; all owned resources are cleaned up.
  [OWNER_STAFF.md](docs/development/OWNER_STAFF.md) preserves failures, unknown
  historical causes and exact evidence reuse. Original-trial-only writes and the
  later-authorization-change limitation remain; staff schedules, delegated access,
  public/booking, real geography and production gates are not closed.
- **Staff schedules proposal, 2026-10-23:**
  [OWNER_STAFF_SCHEDULES_CONTRACT.md](docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md)
  proposes SS1-SS7 for private owner weekly hours/time off. Independent whole-week
  snapshots are an explicit alternative to F17's per-shift identity proposal;
  retained outside-shop intervals, future-only exceptions, terminal archive,
  post-trial cancellation denial and fresh authorization require approval.
  Public/delegated legacy RLS and payroll fields are excluded. No DEC approval,
  fixed storage/RPC counts, implementation or acceptance is recorded; broader
  F05/F12/F15/F17, D4 and ISS-006/007 gates remain open.
- **Staff schedules execution, 2026-10-23:** The preceding proposal is historical.
  SS1–SS7 / DEC-067–073 now have [isolated private acceptance](docs/development/OWNER_STAFF_SCHEDULES.md):
  ten API groups, eight boundary groups / 50 observed barriers, six functional
  browser groups, focused review corrections and verified ownership cleanup.
  Migration/test/capture findings are corrected with explicit affected evidence;
  prior failures and Run03's historical image-redaction limitation are preserved.
  All thirteen prior migrations and inherited history remain. No availability,
  booking, real-geography, delegated-access or production gate closes here.
- **Availability approval, 2026-10-24:** A1–A6 / DEC-074–079 explicitly approve
  the restricted private base-service schedule-fit preview, including retained
  post-trial reads without editing rights. [AVAILABILITY.md](docs/development/AVAILABILITY.md)
  records its actual implementation/acceptance status. D4 is narrowed only for
  that restriction and recurring calculation. Add-on compatibility/duration,
  exclusive resource quantity/allocation, booking selection, wider F07/F12/F16,
  real geography and production retain their separate decisions and evidence.
- **Availability acceptance, 2026-11-02:** The approved bounded implementation,
  focused review corrections, mapped acceptance and ownership cleanup are complete.
  [AVAILABILITY.md](docs/development/AVAILABILITY.md) preserves all failures and
  qualifications. ISS-019 and the full customer-books/shop-sees milestone remain open.
- **Related open gates:** ISS-004 source conflicts, ISS-005 empty-slot concurrency,
  ISS-006 timezone specifications and ISS-007 scheduling privacy retain their
  own resolution criteria. ISS-016/017/018 are unaffected and remain open.
- **Resolution criteria:** Each applicable review finding has a verified
  implementation and test evidence, with required design decisions explicitly
  approved before its gate. Documentation proposals alone do not close this issue;
  require migration/catalog, actor/field/isolation and relevant concurrency evidence.

### ISS-020 — Pinned Supabase PostgreSQL role syntax can crash the backend

- **Type:** Platform reliability risk; observed only on the disposable test target
- **Priority:** P1 before broader platform/migration rollout
- **Status:** Open; this migration has a verified syntax workaround, not a platform fix.
- **Observed:** Supabase PostgreSQL image `17.6.1.143` (PostgreSQL 17.6) terminated
  backend PID 526 with signal 11 at 2026-10-09 17:07:28.028 UTC. The failed
  operation was the whole atomicity-probe migration batch, containing separate
  `CURRENT_USER` grants with INHERIT FALSE / SET TRUE and a later revoke.
  Logs do not isolate the crashing substatement. The client exited 1 with
  `Connection terminated unexpectedly`; that database automatically recovered
  at 17:07:29.055 UTC. The persistent project/shared engine were not restarted.
- **Evidence:** [Identity report](docs/development/IDENTITY_DATABASE.md).
  [Supabase issue 2348](https://github.com/supabase/postgres/issues/2348) describes
  matching `CURRENT_USER` role-specification symptoms on a different image.
  Root-cause attribution and advisory coverage are not established here.
- **Mitigation:** Final migration resolves the current role to a safely quoted
  explicit identifier. Fault rollback, fresh reconstruction and permission tests
  pass without image/CLI changes or widened privileges.
- **Checkpoint boundary:** This is a migration-path correction, not a platform
  fix. Clearance requires the supported final path and source-bound acceptance
  evidence to pass; unrelated syntax/image reliability remains unresolved. The
  original crash must not be deliberately reproduced for checkpoint review.
- **Final local checkpoint evidence:** The corrected supported path passes fresh
  source-bound rollback/reconstruction/tracking, 14 strengthened permission groups,
  generated types and scoped cleanup on `maw3ady-identity-20261009182406-cba523`.
  No remaining final-path failure blocks this narrow local checkpoint. The exact
  crashing substatement/root cause and platform remediation remain unproven;
  this issue remains open and is not waived for broader rollout.
- **Resolution criteria:** Separately authorize a supported platform/version
  review and isolated reproduction/regression evidence before closing. Do not
  upgrade the shared engine or persistent project as part of this identity task.

## Closed issues

### ISS-023 — Historical hours browser failures — bounded acceptance disposition

- **Type:** Resolved isolated acceptance blocker; historical causation unknown
- **Scope:** Isolated private owner hours/closures with fictional fixtures only
- **Status:** Closed by reviewed disposition, 2026-10-22; Run18/19 remain failed and unattributed
- **Observed:** Run18 lacked the second-shop weekly control; Run19 lacked Add closure before dropped-response interception. Their retained diagnostics do not establish final route/Auth/RPC state or exact cause. They cannot conclusively be assigned to application, test synchronization or environment failure.
- **Correction/evidence:** A genuine still-valid password session reproduced a separate matching application defect: crossing the SDK refresh margin after identity verification causes a read-only cookie write failure/status-0 RPC. Hours reads now use the identical provider-verified bearer without SDK refresh. Three focused unit tests, genuine real-clock before/after reproduction and all nine browser groups pass; focused independent review found no blocker. This does not prove the historical runs took that path.
- **Resolution criteria:** Obtain evidence isolating the historical mechanism or a reviewed disposition supported by the retained artifacts. If the symptom recurs, use the added safe route/status/session diagnostics. Do not infer causation from a later pass, weaken assertions, or repeat identical runs without a new diagnostic reason.
- **Evidence:** [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md), retained Run18/19 failure journals and Run21 genuine reproduction. No runtime or owned preview remains running.
- **Disposition:** Outcome 1 of the user-authorized bounded review. The root inspection and focused reviewer found current source-bound coverage of both failed behaviors, an independently reproduced/corrected read defect, unchanged relevant authorization/transaction evidence and no concrete residual contract violation. The existing alternative resolution criterion (reviewed disposition) is met; no assertion is waived and no failed run becomes a pass. All 134 final runtime inputs still match.
- **Limits and reopening:** Missing original request/session/DOM observations cannot be recovered from retained evidence. Post-failure diagnostics are useful but not original-request traces. A matching-input recurrence reopens targeted diagnosis. This disposition grants no production/publication/booking/geography/provisioning or infrastructure clearance. See [OWNER_HOURS_ISS023_REVIEW.md](docs/development/OWNER_HOURS_ISS023_REVIEW.md).

### ISS-022 — Focused hours Auth-boundary acceptance completed

- **Type:** Resolved acceptance gap
- **Priority:** P1 before claiming the complete hours acceptance matrix
- **Status:** Closed, 2026-10-22
- **Problem:** Pinned GoTrue v2.193.0 normal password sessions have null
  `auth.sessions.not_after`. Inspection of its official API/model source found no
  supported provider operation that creates a bounded password session with that
  field populated. Configured timebox enforcement at refresh is a different path.
  The earlier blanket interpretation prohibiting disposable Auth fixture writes
  was too broad. The user explicitly clarified that narrow privileged fixtures
  around genuine disposable sessions are authorized; application Auth writes and
  provider triggers remain prohibited. Focused `not_after` and unconfirmation
  tests passed with exact restoration and unchanged provider tokens.
- **Impact:** Real JWT expiry, logout, ban and trial/cutoff cases do not prove the
  fresh non-null `not_after` boundary. Matching historical service-helper evidence
  supports only the unchanged shared predicate, not fresh hours timing acceptance.
- **Resolution criteria:** Pass both sides of observed `not_after` and
  unconfirmation barriers, all-six-RPC/current-replay denials, full no-write
  snapshots and exact fixture/receipt recovery on an owned disposable target.
  Do not weaken production checks, invent evidence or alter shared infrastructure.
- **Evidence:** [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md).

- **Resolution evidence:** Run20 passed all four before/after authorization cases, all-six-RPC/current-replay denials, complete snapshots and exact timestamp/receipt recovery. The focused reviewer checked the artifact; its relevant inputs still match.

### ISS-015 — Docker engine availability restored

- **Status:** Resolved 2026-10-09; the observations below preserve the earlier blocker history.
- **Type:** Environment blocker
- **Priority:** P0 for local Supabase
- **Observed:** 2026-10-09. Both configured Docker endpoints are unavailable:
  `desktop-linux` reports a missing `dockerDesktopLinuxEngine` named pipe;
  the `default` context reports a missing `docker_engine` named pipe.
  No Docker Desktop/backend process was found, and `com.docker.service` was
  stopped. This differs from the task handoff stating Docker Desktop is running.
- **Impact:** Container, volume, and network inventories cannot be captured;
  existing Maw3ady ownership and ERP/MSP isolation cannot be established.
  Supabase startup, bindings, endpoint/database checks, and the data-preserving
  stop/start cycle are not verified. No Supabase configuration was initialized.
- **Required action:** The operator must make the existing Docker Linux engine
  available. Resume with read-only inventory and ownership/port checks before
  any project-scoped operation. Do not restart Docker/WSL, change global settings,
  prune, delete volumes, or modify ERP/MSP resources as part of this sprint.
- **Resolution criteria:** Read-only before/after inventories prove unrelated
  resources are unchanged; a uniquely configured Maw3ady project passes startup,
  loopback binding, PostgreSQL/API/Studio, and volume-preserving stop/start checks.
  Database reset remains excluded from this task.
- **Evidence:** See `docs/development/SPRINT_0_2_RECOVERY.md`.
- **Resume check, 2026-10-09 14:29–14:30 +02:00:** Still open. Active context
  remains `desktop-linux`; `DOCKER_HOST`, `DOCKER_CONTEXT`, `DOCKER_TLS_VERIFY`,
  `DOCKER_CERT_PATH`, and `DOCKER_API_VERSION` are unset. Explicit probes of
  both configured named pipes fail with file-not-found. Pipe enumeration works
  and finds no Docker pipe; process checks find no Docker Desktop/backend.
  This supports an unavailable engine in the current execution environment,
  rather than an endpoint override or an observed access-denied failure.
  Server version and OS remain unknown; no new Docker baseline was captured.

- **Resolved, 2026-10-09:** Explicit `desktop-linux` version/info/container checks
  now succeed from the agent execution environment. Docker Desktop `4.40.0`,
  Engine `28.0.4`, Linux/amd64, and ERP IDs `ab09daed09a5` / `3f50358252fa`
  match the operator evidence. No global context/backend change or engine restart
  was performed. The new baseline is timestamped `2026-10-09T14:59:36.700Z`.
  Per the current task, this issue closes for demonstrated engine access;
  Supabase runtime acceptance is recorded separately in the recovery report.
  The earlier failed checks remain historical and are not retrospectively verified.

### ISS-014 — Git repository metadata is unavailable

- **Status:** Resolved 2026-07-28
- **Resolution:** The workspace is now a Git worktree on `main`, rooted at
  `C:/Users/USER/Desktop/Maw3ady`, with `origin` configured as
  `https://github.com/Maw3ady/maw3ady.git`.
- **Evidence:** `git rev-parse --is-inside-work-tree`,
  `git rev-parse --show-toplevel`, `git branch --show-current`,
  `git remote -v`, `git status --short`, and `git diff --check` all execute
  successfully.
- **2026-10-09 correction:** The baseline is now committed as `65db96c` on
  `main`, and read-only remote verification confirms the same SHA on remote
  `main`. The earlier untracked-state observation is historical. Sprint 0.2
  package changes remain unstaged; this recovery does not commit or push.

### ISS-021 — Admin TOTP runtime acceptance blocked

- **Status:** Resolved locally, 2026-10-13; production and D2 recovery remain open.
- **Historical problem:** The original read-only Docker probe reported a missing
  dockerDesktopLinuxEngine pipe; no runtime acceptance existed at that checkpoint.
- **Fresh diagnosis:** Default executor setup failed before process creation; the
  sandbox identity was denied Docker config access. Native Windows PowerShell as
  USER reached the explicit local desktop-linux pipe and engine 28.0.4. No access
  controls, engine settings, Docker/WSL lifecycle or remote endpoint were changed.
- **Resolution evidence:** Final-source guarded admin-all passed fresh migration
  reset/rollback/ownership/permissions/tracking, live generated types, genuine
  TOTP SQL/API/browser acceptance and affected identity/account/onboarding tests.
  All 77 runtime input hashes match the completed run. Concrete migration, login
  and test-capture findings were corrected with targeted review followups.
- **Cleanup:** All owned targets removed; fresh baseline 34 containers / 60 volumes
  / 10 networks preserved, including stopped resources. Zero comparison
  differences/autonomous changes; app stopped, port free. Historical comparisons
  remain historical.
- **Remaining boundary:** Provider MFA-account password update returned
  401/insufficient_aal; no recovery/factor-removal bypass. D2 and ISS-016–020 remain
  open, with no persistent administrator provisioning or real geography adoption.
- **Evidence:** [ADMIN_MFA.md](docs/development/ADMIN_MFA.md).

## Issue template

```markdown
### ISS-XXX — Title

- **Type:** Blocker / risk / defect / debt
- **Priority:** P0 / P1 / P2
- **Problem:**
- **Impact:**
- **Required action:**
- **Resolution criteria:**
- **Evidence when closed:**
```
