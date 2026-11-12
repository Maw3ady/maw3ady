# DECISIONS.md — Canonical Implementation Decisions

**Baseline date:** 2026-07-28  
**Status:** Active  
**Primary source:** `docs/reference/00_Development_Readiness_And_Conflict_Resolution.md`

This file gives Codex a compact list of durable decisions. Add new decisions at the end. To change one, mark it superseded and add a replacement; do not erase decision history.

| ID      | Decision                                                                                                                                  | Status | Source/rationale                                     |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------ | ---------------------------------------------------- |
| DEC-001 | The canonical product name is **Maw3ady**. Legacy `Mawaedi` text is not used in new implementation.                                       | Locked | Readiness §§2–4                                      |
| DEC-002 | Production is `maw3ady.com`; staging is `staging.maw3ady.com`; local is `localhost:3000`.                                                 | Locked | Readiness §3                                         |
| DEC-003 | Use one Next.js 15 App Router application with strict TypeScript.                                                                         | Locked | Readiness §28; frontend architecture                 |
| DEC-004 | Use Supabase for PostgreSQL, Auth, RLS, Storage, Realtime, RPCs, Edge Functions, and scheduled database work.                             | Locked | Supabase setup and architecture sources              |
| DEC-005 | Use Vercel for the Next.js application and previews, with compute in Frankfurt where supported.                                           | Locked | Deployment source                                    |
| DEC-006 | Use GitHub for source control, pull requests, CI, migration history, and releases.                                                        | Locked | Deployment/testing sources                           |
| DEC-007 | Use Node.js 20.x and npm unless an explicit later decision changes package management before scaffolding.                                 | Active | Deployment examples consistently use npm and Node 20 |
| DEC-008 | Phase 1 auth is email/password and Google OAuth with secure Supabase sessions.                                                            | Locked | Readiness §5                                         |
| DEC-009 | Email verification is required before a customer's first booking and full shop-dashboard access.                                          | Locked | Readiness §6                                         |
| DEC-010 | Administrators require verified email and TOTP MFA.                                                                                       | Locked | Readiness §§5–6                                      |
| DEC-011 | User capabilities are derived from `customers`, `shop_members`, and `admin_users`; one auth user may have multiple contexts.              | Locked | Readiness §7                                         |
| DEC-012 | Phase 1 public shop routes use `/[citySlug]/[shopSlug]`; shop uniqueness is `(city_slug, slug)`.                                          | Locked | Readiness §§8–9                                      |
| DEC-013 | Store all timestamps in UTC and calculate business rules in the shop timezone; default `Asia/Beirut`.                                     | Locked | Readiness §14                                        |
| DEC-014 | Default availability slot interval is 15 minutes.                                                                                         | Locked | Readiness §15                                        |
| DEC-015 | Every time conflict uses `existing.start < requested.end AND existing.end > requested.start`.                                             | Locked | Readiness §§12–13, 17                                |
| DEC-016 | “Any available” is represented by a null requested staff ID; assign a real eligible staff member transactionally.                         | Locked | Readiness §16                                        |
| DEC-017 | Public availability never exposes raw appointments, staff hours, staff time off, resource unavailability, or appointment resources.       | Locked | Readiness §§18–19                                    |
| DEC-018 | Booking creation uses a transaction or transactional RPC and repeats every availability and authorization check.                          | Locked | Readiness §§22–23                                    |
| DEC-019 | Deposit-required appointments begin `pending_deposit` and hold the slot; other bookings begin `confirmed`.                                | Locked | Readiness §24                                        |
| DEC-020 | Customer service payments and deposits are offline in Phase 1.                                                                            | Locked | Readiness §25                                        |
| DEC-021 | Whish payment links are used for shop subscription invoices, with no automatic recurrence in Phase 1.                                     | Locked | Readiness §§25–26                                    |
| DEC-022 | Trial is 30 days; subscription pricing is $35 monthly or $357 annually.                                                                   | Locked | Vision/revenue model                                 |
| DEC-023 | Phase 1 UI is English-only, with externalized strings and logical CSS properties for future Arabic RTL and French.                        | Locked | Readiness §29                                        |
| DEC-024 | Brand palette is `#204a43`, `#76957e`, `#ba3531`, and `#e0ab93`; style is “modern editorial meets Levantine warmth.”                      | Locked | Readiness §30; design sources                        |
| DEC-025 | Public images are limited to JPEG/PNG/WebP; receipt and verification rules follow the readiness addendum.                                 | Locked | Readiness §31                                        |
| DEC-026 | Migrations are ordered, clean-reset safe, and applied once per tracked environment.                                                       | Locked | Readiness §§10–11                                    |
| DEC-027 | Every schema change must pass local `supabase db reset`; staging is verified before production.                                           | Locked | Readiness §10                                        |
| DEC-028 | Testing prioritizes availability, booking, timezone/DST, RLS, deposits, subscription lifecycle, file validation, and webhook idempotency. | Locked | Readiness §33; testing strategy                      |
| DEC-029 | Monitoring and backup are launch requirements, not post-launch enhancements.                                                              | Locked | Readiness §§34–35                                    |
| DEC-030 | The first implementation milestone is the shop-onboard → admin-approve → customer-book → shop-see loop.                                   | Locked | Readiness §39                                        |

## Deferred decisions/features

These are not Phase 1 implementation work:

- Phone OTP: Phase 1.5
- Magic links: Phase 2
- Apple Sign-In: Phase 2 or 3
- Arabic and French UI: Phase 2
- SMS and WhatsApp: later phases
- Native apps: Phase 3
- Loyalty, gift cards, packages, predictive analytics, marketing automation, and multi-branch chains: later phases
- Online customer deposit processing, product e-commerce, and tattoo shops: out of scope under current product rules

## Decision-change procedure

A proposed change must state:

1. The decision ID being changed.
2. The business or technical reason.
3. Security, data, migration, cost, and schedule effects.
4. Required source-document and tracker updates.
5. Whether existing implementation or production data needs migration.

## Local account milestone — 2026-10-09

DEC-031 (Active): The authorized email/password application uses request-scoped
server Supabase clients and HttpOnly cookies, with provider-validated identity
at protected reads/actions. No browser client or readable refresh-token storage
is introduced. Confirmation/recovery codes are submitted by POST; confirmation
returns to password login, and reset requires a separate one-use recovery grant.
This follows the current task's explicit session boundary and supersedes older
browser-client examples for this milestone. It does not change DEC-008's later
Google scope, DEC-009/010's business/MFA gates, or the database permission contract.
The disposable preview uses verified free loopback ports instead of DEC-002's
ordinary development port. Distributed rate/recovery state and deployment remain
later gates; see [ACCOUNT_AUTH.md](docs/development/ACCOUNT_AUTH.md).

## Scoped onboarding design approvals — 2026-10-10

**Historical scope notice:** the design-only authorization and open-neighborhood/
quota wording in this section describe that checkpoint. DEC-036–038 below later
approve those mechanics and local fictional implementation; DEC-044 later extends
owner outcomes. Real geography adoption remains unapproved. Preserve the original
decision text and read these later decisions for current scope.

These decisions record the user's explicit design approval, not authorization to
implement SQL/application/runtime work. See
[SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md).

- **DEC-032 (Active):** Use a repository-owned, versioned geography catalog with
  stable identifiers and separate display labels and canonical URL keys. This
  approves P1's structure only. No dataset, catalog release, individual locality,
  governorate crosswalk or neighborhood mapping is approved.
- **DEC-033 (Active):** P2's stated ASCII normalization and database-enforced
  city-scoped `(city_slug, slug)` uniqueness are approved, including reserved
  city paths and retained reservations for non-active/soft-deleted shops. Submitted
  shop slugs accept ASCII letters/digits/spaces/hyphens only: trim outer ASCII
  spaces, lowercase, collapse space/hyphen runs, trim edge hyphens, require
  3–50 characters matching `[a-z0-9]+(-[a-z0-9]+)*`; never silently truncate.
  City URL keys come from the catalog, not display labels. No URL-changing
  operation, move, rename/edit, deletion or reuse command in this slice. Future
  redirect/rename semantics remain proposals requiring separate scope.
- **DEC-034 (Active):** Incomplete onboarding stays in component memory. Warn
  explicitly that reload/navigation loses unsent progress. Persist only a complete
  successful submission; no database/browser-storage draft persistence.
- **DEC-035 (Partially superseded by DEC-044):** The initial owner dashboard is pending-only and read-only,
  limited to the verified user's active accepted ownership of non-deleted pending
  applications. Approve the contract's application field subset except neighborhood
  requirements, which await the data decision. It grants no operational access,
  approval, delegation, customer membership, billing or upload capability.

Geographic dataset/records and neighborhood requirements, numeric submission-limit
policy, and implementation/runtime authorization remain pending. The contract's
remaining approval table is authoritative for those open choices. DEC-009/011/012
and the canonical 30-day trial starting at shop creation remain unchanged.

## Fictional-catalog onboarding implementation authorization — 2026-10-10

- **DEC-036 (Active):** Neighborhood ID and derived display may be null when no
  reviewed subdivision applies. Do not manufacture subdivisions. Any supplied
  neighborhood must be active and belong to the selected active locality. This
  supersedes the legacy schema's mandatory neighborhood example for this slice;
  no real locality or subdivision mapping is approved.
- **DEC-037 (Active):** At most three committed shop creations per actor in a
  rolling 24-hour window, enforced transactionally at the database command
  boundary across distinct submission keys. Use authoritative database time and
  the strict cutoff `created_at > t - interval '24 hours'`. Failed transactions
  consume nothing. Authorized matching replays consume no additional allowance
  and remain recoverable at the limit; new over-limit creation returns
  `submission_limit_reached` / HTTP 429. Status or ownership changes do not refund
  creation allowance. This is not a complete production anti-abuse program.
- **DEC-038 (Active):** Implement and verify the bounded pending-shop slice on
  owned disposable local targets using clearly fictional geography fixtures
  installed by the harness after seed-free reconstruction. Production migrations
  contain no fictional or unapproved real locations. With no usable catalog,
  onboarding displays unavailable and submission fails closed. No test RPC or
  application authorization bypass is permitted. Local mechanics acceptance does
  not approve a geographic dataset, real mappings or nationwide completeness.

Implementation plan: ordered closed-by-default catalog/configuration and aggregate
migrations, restricted verified-owner submission/projections, then the existing
server-session wizard/pending dashboard; isolated SQL/API/browser acceptance,
generated types, affected regressions, independent review/corrections and evidence.
Earlier unapproved-decision entries remain historical; G2/L1 and narrower I1 are
now authorized, while G1 and broader production/business gates remain open.

## Local admin TOTP foundation authorization — 2026-10-13

- **DEC-039 (Active):** The explicitly authorized local admin access foundation
  requires provider-validated identity, live confirmed email, active membership
  in the closed admin table, and current TOTP-backed AAL2. A no-argument,
  caller-specific state helper may expose only denied/setup/challenge/ready;
  AAL1 grants no landing or business access. Current session and verified TOTP
  factor state must invalidate access after revocation/removal even while an old
  JWT still claims AAL2. Reuse DEC-031's server-only HttpOnly sessions and POST
  CSRF/Origin boundary. No metadata-based authority or application provisioning.
- Abandoned unverified factors remain at the provider. Explicit additional setup
  is bounded by a three-factor preflight cap and provider limits. This is not an
  atomic application quota. At capacity, fail closed; do not remove/reset factors.
  A snapshot-based pending-factor removal can race verification, so no application
  unenroll command is authorized by this implementation.
- QR/manual keys are private transient enrollment output only; no application
  persistence, URL, logging or screenshot evidence. Real membership provisioning,
  verified-factor replacement/removal, lost-device recovery, recovery codes,
  break-glass and D2 delegated/sensitive authority remain open decisions.
- This authorizes code and disposable local verification, not production or any
  business administration. Disposable local runtime acceptance now passes; see
  [ADMIN_MFA.md](docs/development/ADMIN_MFA.md) and ISS-021. DEC-032–038 and all
  geography/fictional-location boundaries remain unchanged.

## Shop application review proposal — 2026-10-14 (not approved)

**Superseded proposal status:** P1–P7 were subsequently approved by DEC-040–046
in the next section and implemented with [isolated evidence](docs/development/SHOP_APPROVAL.md).
The paragraph below is the original proposal record, not the current approval
status. Publication and unrelated operations stay closed; DEC-047–052 below
separately extend only private owner-service access.

[SHOP_APPROVAL_CONTRACT.md](docs/development/SHOP_APPROVAL_CONTRACT.md) proposes
separate list/detail/approve/reject capabilities for owner-role administrators,
recorded-affiliation self-review exclusion, exact private projections, atomic
decisions/audit/retries and a read-only owner outcome view. Its P1–P7 table needs
explicit approval before implementation; no new active decision is recorded.
DEC-035's pending-only dashboard and DEC-039's access-only admin authority remain
the current approved boundaries. The proposal would narrowly extend them without
granting operations, publication, billing or verification powers. D2's wider
delegation/recovery/provisioning, geography adoption and production gates stay open.

## Shop application review implementation authorization — 2026-10-14

The user approved P1–P7 in [SHOP_APPROVAL_CONTRACT.md](docs/development/SHOP_APPROVAL_CONTRACT.md)
and authorized complete implementation and owned disposable local acceptance.
The preceding proposal remains historical. These decisions do not grant real
provisioning, recovery, geography adoption, nationwide or production acceptance.

- **DEC-040 (Active, P1):** Only current active owner-role administrators with
  DEC-039's provider-validated identity, live verified email/session/exact TOTP
  factor and AAL2 may list, inspect, approve or reject applications. Each boundary
  checks independently. No partner/employee delegation, permissions-JSON grant or
  additional per-decision MFA prompt. This adds only these business capabilities
  to DEC-039's access foundation; its security/session contract is unchanged.
- **DEC-041 (Active, P2):** Exclude the original submitter and every recorded
  target-shop member, regardless of role/activity/acceptance, from all four
  operations and retries. No override or claim to detect purged affiliations.
- **DEC-042 (Active, P3):** Use only the contract's exact queue/detail/owner-result
  projections. Submitted business contacts are not private account identity.
  Rejection requires a plain-text owner-visible reason of 10–500 Unicode code
  points; no internal notes, account/admin directory or unrelated data disclosure.
- **DEC-043 (Active, P4):** Eligible pending applications may become active or
  rejected with database-derived attribution. Preserve original trial dates,
  verification, URL and unrelated records. Approval is neither publication nor
  operational/paid entitlement; an expired trial stays expired. Preserve closed
  active-shop access or report the concrete conflict before changing policy.
  **Narrow extension:** DEC-047–052 separately authorize private owner catalogs;
  publication, booking and other operational/paid capabilities remain closed.
- **DEC-044 (Active, P5):** Narrowly extend DEC-035 to read-only owner outcomes for
  pending/active/rejected non-deleted applications through a separate projection,
  requiring current verified identity and active accepted ownership. Decided
  outcomes require their matching immutable receipt. Suspended/deleted applications
  stay unavailable. Keep the old pending RPC and submission replay policies intact.
- **DEC-045 (Active, P6):** No editing, reopening, appeals, resubmission workflow
  or URL release. New independent applications retain existing quota/idempotency/
  reservation rules; decisions refund no creation allowance and restart no trial.
- **DEC-046 (Active, P7):** One transaction commits status, immutable receipt and
  append-only audit. Exact same-actor/key/payload retries require current authority.
  Use the specified lock order and a genuinely fresh statement after lock waits.
  Revocation committed before that authorization snapshot denies; revocation after
  it may coexist with an already-authorized decision, while subsequent requests
  deny. No commit-time cancellation claim, Auth writes, provider triggers or
  production test hook.

Two necessary forward migrations, generated types, existing server-session UI,
focused independent review/corrections and fresh guarded SQL/API/browser evidence
are authorized. G1 and ISS-016–020 remain open; fictional geography and privileged
administrator fixtures belong only in newly owned disposable targets after
seed-free reconstruction. No persistent provisioning, stage, commit or push.

## Owner service-management proposal — 2026-10-14 (historical; superseded by DEC-047–052)

[OWNER_SERVICE_MANAGEMENT_CONTRACT.md](docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md)
contains S1–S6 recommendations and the bounded implementation task to use after
explicit approval. It proposes only private catalog access for current verified,
accepted active owners of approved shops, with an exact trial-write boundary,
read-only retention, constrained fields and atomic retry/audit/history behavior.
This is not an active decision or implementation authorization. DEC-043/044
continue to grant no service-management authority. The canonical seven-day billing
grace rule remains unchanged; S2 asks whether it extends this free-trial slice.
All provisioning/recovery, geography, publication/booking/billing and production
gates remain separate. No DEC identifier is reserved before approval.

## Private owner service-management authorization — 2026-10-14

The user approved S1–S6, including detailed limitations, and authorized local
implementation plus isolated fictional acceptance. The preceding proposal is
historical. DEC-043's operational closure is narrowly extended by DEC-047;
DEC-044's application-result projection remains read-only and unchanged.

- **DEC-047 (Active, S1):** Current verified normal live sessions and active accepted
  owner membership authorize only private catalogs of approved undeleted shops
  with consistent immutable approval attribution. No manager/staff delegation,
  admin override or new owner MFA requirement. Separate service identity checks
  do not broaden onboarding or admin helpers.
- **DEC-048 (Active, S2):** New writes require the original consistent trial and
  database time strictly before expiry. Authorized reads survive expired or
  unavailable entitlement. No inferred paid/grace entitlement, trial repair/reset
  or renewal workflow; late-approved shops may be unable to create services.
  Canonical seven-day billing grace remains a separate billing rule.
- **DEC-049 (Active, S3):** Adopt the contract's exact fields, normalization,
  projections and shared server/database constraints: USD 0–10000 inclusive,
  duration 5–720, trailing buffer 0–60, order 0–9999; exact decimals, Unicode
  code points and current shop-category membership. No excluded controls.
- **DEC-050 (Active, S4):** Create inactive; explicit activation remains private.
  Confirmed archive is terminal, retaining records/history with no restore,
  hard delete, publication or booking capability.
- **DEC-051 (Active, S5):** Versioned mutations, immutable receipts and atomic
  audit/price-duration-buffer history. Exact same-actor/key/payload replay requires
  current DEC-047 authority but not renewed write entitlement, returns only its
  original receipt and writes nothing. Memory-only drafts/retry keys may be lost
  on reload; a new key cannot promise deduplication.
- **DEC-052 (Active, S6):** Actor/request advisory lock then shop, membership,
  subscription, service locks; five-second waits and READ COMMITTED only. A fresh
  post-lock statement checks live authority and clock. Earlier committed
  revocation denies; later Auth revocation/expiry may coexist with an authorized
  commit. Locked business-row changes serialize; no commit-time cancellation
  promise, Auth writes, provider triggers or production test hooks.

The two forward migrations, four scoped RPCs, private UI, generated types,
focused independent review/corrections and fresh guarded acceptance are authorized.
Geography/publication/booking/billing/delegation, D2 recovery/provisioning, legal
retention, production and ISS-016–020 remain separate open gates. No stage, commit
or push is authorized.

## Private owner hours and closures authorization — 2026-10-22

The user explicitly approved H1–H7 and every detailed rule in
[OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md).
This supersedes its earlier proposal-only status and narrowly extends DEC-043
alongside the separate DEC-047–052 service capability. It authorizes local
implementation and fresh owned disposable acceptance, not staging, committing,
pushing, deployment, or any excluded capability.

- **DEC-053 (Active, H1):** Every private hours read, mutation and receipt replay
  requires current verified live password-backed identity, accepted active owner
  membership and a non-deleted active shop with consistent immutable approval.
  No OTP-only/recovery session, delegated role or administrator override.
- **DEC-054 (Active, H2):** Original consistent trial only for new writes,
  including correction/cancellation; retained authorized reads and exact receipt
  recovery survive expiry/unavailable entitlement. No grace, paid inference,
  repair or emergency override. Late approval may leave no write window.
- **DEC-055 (Active, H3):** Whole-week optimistic versions; explicit unknown,
  closed and open days; Sunday=0; up to three minute-precision intervals per day;
  adjacent intervals normalize together and overnight periods must be split
  explicitly across their calendar days. No defaults or future recurring versions.
- **DEC-056 (Active, H4):** Future-only subtractive all-day/timed closures with
  the exact domain, horizon and duration limits in H4; private optional reason,
  versioned correction and terminal cancellation only before the existing start.
  Overlap is allowed, exact active UTC duplicates denied; no historical editing.
- **DEC-057 (Active, H5):** Preserve Asia/Beirut wall intent and database-resolved
  UTC facts. Timed offsets must round-trip; gaps reject and folds require explicit
  occurrence choice. All-day bounds use the earliest real instant of each local
  calendar day. Stored facts and exact receipts survive conversion unavailability.
  Full recurring availability/booking DST acceptance and ISS-006/D4 stay open.
- **DEC-058 (Active, H6):** Exact normalized replay under current authority precedes
  new-write conversion, entitlement, version and lifecycle checks. Changed state,
  immutable receipt, audit and full history commit atomically with one stamp.
  READ COMMITTED, five-second lock limit and prescribed shop-first locking use a
  fresh post-wait authorization statement. Later Auth/time changes may coexist
  with an already-authorized commit; no commit-time cancellation claim. Retries
  and drafts remain in component memory only.
- **DEC-059 (Active, H7):** Add only exact date-fns 4.1.0 and date-fns-tz 3.2.0
  after official compatibility/security checks, with necessary lock entries.
  Preserve all unrelated pins and existing unresolved dependency issues.

Exactly two forward migrations, five tables, six restricted RPCs, generated types,
protected forms/actions, the full contract acceptance matrix and one focused
independent review with corrections are authorized. Use only new owned disposable
targets and fictional geography; capture a fresh selected-engine resource baseline
and preserve all unrelated and persistent resources. Publication, booking,
availability, billing, delegation, geography adoption, provisioning/recovery,
retention/legal and production remain outside scope. No stage, commit or push.

Execution clarification for DEC-058, 2026-10-22: application Auth writes and
provider triggers remain prohibited. The user explicitly authorizes narrowly
scoped privileged `not_after` and email-unconfirmation fixtures around genuine
sessions on newly owned disposable targets, with exact restoration and ordinary
unchanged-token assertions. This clarifies acceptance setup, not production power.

## 2026-10-23 — private owner staff approval

The user explicitly approved ST1–ST7 and the detailed rules in
[OWNER_STAFF_CONTRACT.md](docs/development/OWNER_STAFF_CONTRACT.md).

- **DEC-060 (Active, ST1):** Staff catalog authority requires a verified live
  password-backed accepted owner of an actively approved shop. No delegated or
  administrator override; current authority also gates reads and exact recovery.
- **DEC-061 (Active, ST2):** New writes require the intact original 720-hour
  trial. Authorized private reads and exact receipt replay survive expiry or
  unavailable entitlement. No paid/grace inference or safety-write exception.
- **DEC-062 (Active, ST3):** Staff profiles are independent private identities,
  with only validated name and display order. No Auth user, membership, account
  access or invitation is created. Assignment sets contain at most 100 services.
- **DEC-063 (Active, ST4):** Assignments are same-shop and retain inactive or
  archived service links. New archived links are forbidden. Catalog eligibility
  follows both current active states and returns automatically on reactivation;
  it does not establish available booking slots.
- **DEC-064 (Active, ST5):** Creation is inactive; activation/deactivation is
  reversible, archive terminal. Preserve UUID identity, full version history and
  assignments; no profile deletion or restoration.
- **DEC-065 (Active, ST6):** Use one aggregate version, exact scoped projections,
  strict mutations, immutable actor/request receipts, atomic audit and complete
  relational association history. Current authority precedes replay, and exact
  replay precedes new-write entitlement, lifecycle, version and assignment checks.
- **DEC-066 (Active, ST7):** Use READ COMMITTED, bounded waits, the documented
  shop-first lock order and fresh post-lock authorization. Later Auth/time changes
  can coexist with an already-authorized commit; no commit-time cancellation
  guarantee. Reuse the established identical-bearer read boundary and keep drafts
  and exact retry payloads in component memory.

Implementation, focused isolated acceptance, one independent review with
corrections, documentation and ownership-verified cleanup are authorized. Narrow
privileged fixtures around genuine disposable sessions may set and restore
`not_after` and email confirmation for timing assertions. Application Auth writes
and provider triggers remain prohibited. Preserve fictional geography, historical
evidence and all contract exclusions. No dependency installation, shared
infrastructure modification, staging, commit, push or deployment is authorized.

## 2026-10-23 — Approved private owner staff schedules (SS1–SS7)

The user explicitly approved SS1–SS7 and every detailed rule in
[OWNER_STAFF_SCHEDULES_CONTRACT.md](docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md).

- **DEC-067 (Active, SS1):** Current verified live password-backed accepted owners
  only. Original-trial new writes; retained authorized reads and exact replay.
  No cancellation exception after expiry and no staff account access.
- **DEC-068 (Active, SS2):** Independent whole weeks, initially unconfigured,
  with explicit non-working/working days, at most three intervals per day,
  minute precision and explicitly split overnight periods. No copying/inheritance.
- **DEC-069 (Active, SS3):** Retain intervals outside shop hours without clipping
  or automatic rewrites. Future availability must intersect shop and staff hours
  and subtract closures/time off; this milestone produces no slots.
- **DEC-070 (Active, SS4):** Future-only all-day/timed time off with the documented
  31-day/168-hour/366-day bounds. Allow overlaps; deny exact uncancelled duplicate
  bounds per staff. Private optional reasons; terminal cancellation. No correction
  or cancellation once the stored period starts at the authorization point.
- **DEC-071 (Active, SS5):** Inactive staff may be configured. Deactivation and
  reactivation preserve configuration. Terminal archive allows retained reads and
  exact replay only; no schedule deletion, cancellation or rewriting on archive.
- **DEC-072 (Active, SS6):** Asia/Beirut wall weeks, validated timed offsets,
  explicit fold selection, gap rejection and calendar-day all-day boundaries.
  Preserve committed UTC/resolution facts across timezone-data changes.
- **DEC-073 (Active, SS7):** Separate catalog/week/period versions; atomic state,
  complete immutable history, audit and receipts. Current authority precedes exact
  replay; replay precedes new-write checks. Compatible shop-first locks, READ
  COMMITTED, bounded waits and fresh post-lock authorization retain the documented
  later-revocation, expiry and start-cutoff limitations. Retry payloads stay in memory.

Implementation, focused isolated acceptance, one independent review with necessary
corrections, affected regressions, documentation and ownership-verified cleanup are
authorized. Narrow privileged fixtures around genuine disposable sessions may set
and restore `not_after` and email confirmation exactly as specified. Application
Auth writes/locks and provider triggers remain prohibited. Preserve all historical
evidence, fictional geography and exclusions. No dependency installation, shared
infrastructure modification, staging, commit, push or deployment is authorized.

## 2026-10-24 - Approved private schedule-fit preview (A1-A6)

The user explicitly approved A1-A6 and every detailed rule and implementation
task in [AVAILABILITY_CONTRACT.md](docs/development/AVAILABILITY_CONTRACT.md).

- **DEC-074 (Active, A1):** Private owner, base-service, one-date schedule-fit
  preview only. Appointments/resources remain unevaluated; add-ons unsupported.
  No reservation, customer availability, resource-free certification or booking.
- **DEC-075 (Active, A2):** Current verified live password-backed accepted-owner
  authority and consistent active shop approval. Computed reads survive original
  trial expiry or unavailable entitlement; configuration-write rules are unchanged.
- **DEC-076 (Active, A3):** Whole-interval shop/staff intersection minus retained
  UTC exceptions, one person throughout elapsed duration plus trailing buffer.
  Midnight 15-minute grid, strictly future starts, zero added lead and 30-calendar-
  day inclusive horizon. Preserve Beirut gaps, both folds and real interval gaps.
- **DEC-077 (Active, A4):** Exact private projection and errors; 1,024-byte body,
  50 staff, 1,000 overlapping exceptions, 100 starts/5,000 person checks, 1 MiB
  output. Complete result or error; no pagination. Five-second database execution
  and 30-second request deadlines, including provider work, are adopted.
- **DEC-078 (Active, A5):** One coherent read-only statement snapshot with one
  database clock. Refresh rechecks all authority and inputs. Later changes can
  stale an already-authorized response; nothing is reserved or freshness-leased.
- **DEC-079 (Active, A6):** Complete independent expected-result, DST, privacy,
  bounded-work, snapshot/authority timing, genuine-session browser acceptance and
  affected regressions on newly owned disposable fictional targets. One focused
  independent review, corrections, evidence reconciliation and verified cleanup.

Narrow privileged timing fixtures may set and exactly restore session not_after
and email confirmation around genuine disposable sessions. No production clock
override, application Auth writes/locks, provider triggers or shared infrastructure
changes. Preserve all fifteen accepted migrations, including the authorized sole
EOF blank line in 20261023191316_owner_staff_schedules_commands.sql, dependency
files and historical evidence. No install, staging, commit, push or deployment.

## 2026-11-02 — Availability approval reconfirmed for completion

The user explicitly approved the same A1–A6 choices and complete implementation
task. DEC-074–079 were already present in the inherited uncommitted worktree;
this approval confirms those identifiers and their detailed contract without
duplicating or changing policy. Completion includes independent review corrections,
affected regressions, evidence reconciliation and ownership-verified cleanup.
The inspected worktree contains partial implementation beyond the historical
five-tracker/contract checkpoint; preserve it and the original evidence. Current
results and the precise starting state are recorded in
[AVAILABILITY.md](docs/development/AVAILABILITY.md#continuation--2026-11-02).

## 2026-11-02 — Approved integrated booking system (B1–B10)

After the concrete bundle and independent design review, the user explicitly said
“You have approval go ahead.” This approves all detailed rules in
[BOOKING_SYSTEM_CONTRACT.md](docs/development/BOOKING_SYSTEM_CONTRACT.md), reviewed
at SHA-256 `067085835e93a6c5ab921b3cf6f19750dca842abdf4143c9a6c3f507b053606b`.

- **DEC-080 (Active, B1):** Exclusive resource units, full quantities and complete
  service/add-on/buffer occupation; explicit configured absence, lifecycle and
  dated unavailability with the limits in contract §6.
- **DEC-081 (Active, B2):** Same-shop add-on compatibility, distinct once-only
  selections and aggregate duration/price limits; complete service resource set.
- **DEC-082 (Active, B3):** Explicit separate publication and online flags, exact
  public projections and consistent original-trial new-sale entitlement.
- **DEC-083 (Active, B4):** Explicit verified customer setup, contact phone without
  a verification claim, ten successful bookings per rolling hour, owner shop
  blocks and current owner-role TOTP admin platform blocks; private reasons.
- **DEC-084 (Active, B5):** Sixty-minute notice, 15-minute local grid, 30-day
  inclusive horizon, deterministic Any staff, and retained appointment management
  after entitlement expiry under the contract's rescheduling restrictions.
- **DEC-085 (Active, B6):** Retire/unpublish affects new sales; existing snapshots
  persist. Reject schedule/outage mutations that invalidate live commitments.
- **DEC-086 (Active, B7):** Transactional cancellation/rescheduling and terminal
  appointment transitions, current-value quotes, immutable revisions and the
  specified deposit-credit carry restrictions; failed moves preserve originals.
- **DEC-087 (Active, B8):** Offline deposits, full chosen payment windows, owner
  funds confirmation, idempotent expiry/release, explicit refund recording and
  superseded-attempt late-funds/refund paths. No online payment provider.
- **DEC-088 (Active, B9):** Current server commercial quote fingerprint and
  explicit acceptance after commercial changes; independently rechecked private
  eligibility, schedules and resource configuration.
- **DEC-089 (Active, B10):** Atomic notification intent, bounded local outbox and
  fictional sink, private validated receipt lifecycle and current download
  authority, with all limits, access and cleanup rules in contract §11.

Implement the integrated work package, parallel independent implementation after
interfaces are settled, focused independent review, corrections and all affected
acceptance without further feature-by-feature approval. Preserve all sixteen
committed migrations, dependency pins, calendar follow-up and historical evidence.
Only isolated fictional local targets and disposable acceptance accounts are
allowed. No dependency installation, shared infrastructure modification, staging,
commit, push, deployment or real customer communications is authorized.

### 2026-11-02 — Explicit disposable Storage runtime exception

The user separately approved downloading the exact CLI-bundled image
`public.ecr.aws/supabase/storage-api:v1.66.4` and using it only in the disposable
booking acceptance target. Its repository digest is
`sha256:ead6d49b9873d65a030c6c44b46676f4276b234becd6d7819c254351b5400d95`.
This is the sole dependency-installation exception for this work package; it
does not authorize package/pin changes, other downloads or shared-workload changes.

## 2026-11-11 — One-use local pg-meta activation exception consumed

The user separately approved the complete activation/validation/restoration
procedure and temporary pg-meta-only restart-policy change. The old process's
existing10000ms timeout/exit1 could be used once for retirement only after fresh
identity, backups, caller isolation and drain evidence; it remains failed shutdown.
Candidate validation still required client0/container0 without timeout/errors.
Every Docker invocation used desktop-linux. Pending starts, stops, copies and
configuration commands blocked dependent actions; confirmed stopped state was
required for replacement/startup. No forced termination or automatic retry.

The sequence completed with exactly two stops, verified candidate startup and
restoration, and the original unless-stopped policy restored. The approval is
consumed. This writable-layer patch is lost on container recreation; no automatic
reapplication, durable packaging or new maintenance window is authorized.
See the [execution and patch record](.supabase/pg-meta-activation-20261111-01/FINAL_REPORT.md).

## DEC-090 ? Existing hosted Supabase and private GitHub are the development targets

**Date:** 2026-11-12. **Status:** Approved by the user.

Use the existing private `Maw3ady/maw3ady` repository and Supabase project
`jaqeqcybxbknzmnlvfhu` (Maw3ady's Project, eu-west-1). Preserve all product scope,
security boundaries, migrations and pinned dependencies. The explicit transition
authorization supersedes earlier task-specific no-staging/commit/push/hosted-change
restrictions and the requirement that normal development depend on local Docker.
The original local reset and booking acceptance evidence remains incomplete where
recorded; a source checkpoint is authorized independently of those blocked gates.

Keep the persistent hosted project out of disposable fixture/reset/cleanup suites.
Deploy only inspected compatible migrations with accurate tracking and a recovery
baseline. Existing managed data and settings are preserved. No public deployment,
new paid resource, production-readiness claim or shared-runtime repair is approved.
See [hosted development](docs/development/HOSTED_SUPABASE.md).

## DEC-091 ? Hosted development runtime and Pro Auth configuration

**Date:** 2026-11-12. **Status:** Implemented within the authorized transition.

Use explicit loopback-only hosted development mode; retain separate disposable
local mode and HTTPS/Secure production behavior. Keep all dependency pins.
The pinned SDK's constructor requires WebSocket even for Auth/Storage on Node20;
launch scripts enable Node20's existing built-in WebSocket option. This changes
no shared runtime or Realtime subscription and does not certify Node20's lifecycle.

The user upgraded the existing organization to Pro. Apply the implemented
six-digit, ten-minute code-email flows, exact loopback callbacks, 12-character
mixed-case/digit passwords and Pro leaked-password protection. Keep confirmation,
TOTP and refresh-rotation requirements. Default SMTP is still for team-only
exploration; real customer delivery needs custom SMTP. Pro entitlements do not
authorize buying add-ons, extra compute or a new paid resource automatically.
All remaining isolated acceptance and release-security gates stay open.

## DEC-092 — Retire the exposed legacy signing credential without fallback

**Date:** 2026-11-12. **Status:** Explicitly authorized and verified.

Disable legacy `anon`/`service_role` API keys and revoke the exposed, previously
used HS256 signing credential in the existing hosted project. Preserve the active
ES256 signing key and unrelated modern API keys, data, schema, Auth and Storage
settings. The owner accepts reauthentication or configuration changes for any
unknown legacy consumers. Never reactivate the exposed credential or weaken JWT
verification/RLS to restore compatibility. Reconfigure an affected consumer to
the supported modern keys and Supabase verification path.

Credential retirement is separate from full Auth/booking acceptance. Preserve the
original incident and failed probes; publish only sanitized outcomes. See
[ISS-026](ISSUES.md) and the [retirement record](docs/development/HOSTED_SUPABASE.md#legacy-credential-retirement-iss-026).
