# STRUCTURE.md — Current Repository Structure

**2026-11-12 hosted development:** The complete source checkpoint is on private
GitHub. All 20 original migrations are applied to the existing hosted Supabase
project; Auth configuration, private Storage and read-only application connections
are verified. The organization is Pro; code-email templates and leaked-password
protection are configured. Booking/actor/concurrency acceptance remains incomplete
and requires an isolated target. Shared clock maintenance is ended, independently
of hosted development. See [hosted results](docs/development/HOSTED_SUPABASE.md).

**Current state:** One Next.js 15 application now includes the approved integrated
booking implementation in the working tree, with live acceptance still open
under ISS-024 after the narrowly approved guest-tick correction failed bounded
verification. The booking paths at the end of this document extend the verified
foundations below; presence of source does not imply completed acceptance.

Sprint 0.1 provides the application and
local tooling foundation. Sprint 0.2 adds verified local Supabase configuration
and a scoped lifecycle runbook. A later bounded identity migration and isolated
permission harness are verified. The isolated harness also contains local
Auth/PostgREST acceptance tests. Local email/password account routes and an
isolated application/browser harness now extend that boundary; verification is
recorded in `docs/development/ACCOUNT_AUTH.md`. The bounded onboarding schema,
wizard and pending-only selection/dashboard are verified locally with fictional
fixtures in `docs/development/SHOP_ONBOARDING.md`.
Geography reconciliation tooling produces separate unapproved review artifacts.
Minimal admin TOTP routes/tooling now pass genuine disposable local acceptance.
Bounded application-review routes are now implemented; acceptance is recorded in
SHOP_APPROVAL.md. Private owner-service routes and their isolated acceptance are
implemented under DEC-047–052; hours/closures is locally verified under DEC-053–059 with a bounded ISS-023 disposition.
Real catalog adoption, other operational routes, CI and deployment remain pending.

Sprint 0.2 recovery retains the unfinished dependency additions, including the
project-local Supabase CLI. `supabase/config.toml` enables only the local database,
API, and Studio foundation; its migrations/seeds remain disabled. The identity
migration is tested only through a separate disposable configuration. Verified
runtime and dependency limitations are documented under `docs/development/`.

Generated or ignored directories such as `node_modules/`, `.next/`, coverage,
test output, local Supabase state, and private uploads are intentionally omitted.

```text
Maw3ady/
├── .github/
│   └── workflows/                    # Empty; CI is not configured yet
├── app/
│   ├── (auth)/                       # Shared editorial account layout
│   │   ├── forgot-password/page.tsx
│   │   ├── login/page.tsx
│   │   ├── recover/page.tsx
│   │   ├── reset-password/page.tsx
│   │   ├── signup/page.tsx
│   │   ├── verify/page.tsx
│   │   └── layout.tsx
│   ├── (marketing)/
│   │   └── page.tsx                  # Minimal home page at /
│   ├── account/page.tsx              # Provider-validated own profile only
│   ├── dashboard/page.tsx            # Read-only owned application/outcome selection
│   ├── onboarding/page.tsx           # Verified memory wizard / unavailable catalog
│   ├── api/
│   │   └── health/
│   │       ├── route.test.ts         # Public health contract test
│   │       └── route.ts              # GET /api/health
│   ├── error.tsx                     # Root error boundary
│   ├── globals.css                   # Tailwind baseline and brand variables
│   ├── layout.tsx                    # Root HTML layout and metadata
│   └── not-found.tsx                 # Root not-found page
├── components/auth/
│   ├── account-forms.tsx             # Accessible action forms; no browser Auth SDK
│   └── auth-shell.tsx                # Shared responsive layout
├── components/shops/onboarding-wizard.tsx # Five steps, fixed-key outcome retries
├── docs/
│   ├── development/
│   │   ├── ACCOUNT_AUTH.md           # Account contract, preview and browser evidence
│   │   ├── AVAILABILITY_CONTRACT.md  # Approved private preview; original proposal retained
│   │   ├── CODEX_WORKFLOW.md
│   │   ├── GEOGRAPHY_DATA_DECISION.md # Source comparison, unapproved mapping/data gaps
│   │   ├── IDENTITY_DATABASE.md       # Identity contract, SQL/Auth/API acceptance evidence
│   │   ├── LOCAL_SUPABASE.md          # Project-scoped loopback lifecycle runbook
│   │   ├── SCHEMA_SECURITY_REVIEW.md  # Design findings, access matrix, future gates
│   │   ├── SHOP_ONBOARDING_CONTRACT.md # Approved mechanics; remaining data gate
│   │   ├── SHOP_ONBOARDING.md         # Fictional-catalog implementation and evidence
│   │   ├── SHOP_APPROVAL_CONTRACT.md  # Approved P1–P7 review/decision contract
│   │   ├── SPRINT_0_2_RECOVERY.md      # Historical recovery and current verification
│   │   └── data/                     # Review data only; no importer or runtime catalog
│   │       ├── lebanon-localities-candidate.csv # Unapproved GeoNames records, flags
│   │       ├── lebanon-geography-candidate.metadata.json # Provenance, hashes, validation
│   │       └── geography-review/        # Derived research; never a runtime catalog
│   │           ├── sources.lock.json   # Original input/evidence SHA-256 pins
│   │           ├── review.json         # Counts, crosswalks and duplicate proposals
│   │           └── records.jsonl       # Every preserved identity and unresolved case
│   └── reference/                    # Preserved implementation sources
├── lib/
│   ├── auth/
│   │   ├── actions.ts                # Validated CSRF-protected Auth/profile actions
│   │   ├── client.ts                 # Request-scoped server SDK adapter
│   │   ├── config.ts                 # Validated server-only runtime settings
│   │   ├── contracts.ts              # Form state and cookie-kind types
│   │   ├── policy.test.ts            # Validation/redirect/CSRF/rate/error unit tests
│   │   ├── policy.ts                 # Input rules and bounded local limiter
│   │   ├── runtime.ts                # Local hashed rate state / one-use grants
│   │   └── server.ts                 # Provider identity and signed recovery boundary
│   ├── shops/
│   │   ├── actions.ts                # Validated identity/CSRF and user RPC
│   │   ├── policy.ts                 # Input/catalog/projection and safe selection
│   │   ├── policy.test.ts            # Slugs, nullability, fields and selection
│   │   └── server.ts                 # Verified catalog and pending reads
│   └── i18n/
│       ├── auth-server.ts            # Sanitized server/form messages
│       ├── auth.ts                   # Centralized English account copy
│       ├── shops.ts                  # Centralized English onboarding/pending copy
│       └── en.ts                     # Externalized Phase 1 English copy
├── scripts/
│   ├── account-runtime-server.mjs    # IPC-configured owned loopback Next server
│   ├── account-runtime.mjs           # App process/build ownership and stop guards
│   ├── geography.mjs                 # Offline research/check/adoption validation CLI
│   ├── geography/reconcile.mjs       # Pure parsing, evidence and catalog validation
│   ├── onboarding-harness.mjs        # Scoped forward reconstruction/types
│   └── test-identity-db.mjs           # Owned disposable Supabase lifecycle/verification
├── supabase/
│   ├── config.toml                   # Persistent SQL-free config; CLI 2.110.0
│   └── migrations/
│       ├── 20261009000001_identity_foundation.sql # Immutable identity baseline
│       ├── 20261010000001_onboarding_reference_data.sql # Empty catalog/config
│       ├── 20261010000002_pending_shop_aggregate.sql # Closed aggregate
│       └── 20261010000003_onboarding_commands.sql # Restricted commands
├── tests/
│   ├── api/
│   │   └── identity-auth.mjs          # Public signup/local mail/login/PostgREST assertions
│   ├── database/
│   │   └── identity-permissions.mjs   # Privileged fixtures, ordinary-role assertions
│   ├── onboarding/acceptance.mjs     # Fictional SQL/Auth/API/concurrency checks
│   ├── geography/reconcile.test.mjs  # Determinism, gaps and false-adoption denials
│   ├── e2e/onboarding.mjs            # Real wizard/pending browser acceptance
│   └── e2e/account.mjs               # Real Edge/Auth/mail/account security acceptance
├── types/
│   └── database.types.ts             # Generated from verified disposable public schema
├── .env.example                      # Server-only account placeholders
├── .gitignore                        # Secrets, output, dumps, private files
├── .node-version                     # Node 20 declaration
├── .nvmrc                            # Node 20 declaration
├── .prettierignore
├── AGENTS.md
├── DECISIONS.md
├── DONE.md
├── IMPLEMENTATION_CHECKLIST.md
├── IMPLEMENTED.md
├── ISSUES.md
├── README.md
├── REMAINING.md
├── SOURCE_MAP.md
├── STRUCTURE.md
├── TASK_TEMPLATE.md
├── eslint.config.mjs
├── middleware.ts                     # Refresh propagation, Origin, CSP and private cache
├── next-env.d.ts
├── next.config.ts
├── package-lock.json
├── package.json
├── postcss.config.mjs
├── prettier.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.ts
```

The root also preserves historical source files whose legacy names are allowed
only as source references:

```text
Mawaedi_Design_Prompt.md
Mawaedi_Schema_Complete.md
Mawaedi_Vision.md
```

## Current structural rules

- The repository contains one Next.js application at its root.
- App Router pages and route handlers live under `app/`.
- Public health output contains status only and never reads environment values.
- Major UI copy is externalized under `lib/i18n/`.
- Tailwind tokens use the canonical Maw3ady palette.
- Runtime secrets belong only in ignored local environment files; browser-safe
  variables require the `NEXT_PUBLIC_` prefix.
- Product route groups, reusable components, Supabase code, database
  migrations, generated database types, integration tests, and E2E tests must
  be added only with their first bounded use case.
- Original source documents remain under `docs/reference/` and are not
  implementation evidence.

## Admin access additions (disposable local acceptance verified)

- app/admin/page.tsx — live authorization and minimal landing.
- app/admin/mfa/page.tsx — own setup/challenge page, no GET enrollment secrets.
- app/admin/access/route.ts — independently checked private GET access probe.
- components/admin/mfa-form.tsx — memory-only enrollment and labeled code form.
- lib/admin/policy.ts, server.ts, actions.ts — strict input, live self state and
  provider actions through the existing session; policy.test.ts/actions.test.ts.
- lib/i18n/admin.ts — externalized admin strings.
- supabase/migrations/20261013164639_admin_totp_access.sql — forward
  access helper/role/policies, reconstructed locally; no provisioning/business powers.
- scripts/admin-harness.mjs — guarded reconstruction and live type generation.
- tests/admin/acceptance.mjs, browser.mjs — genuine SQL/API/browser acceptance,
  including live revocation, factor-removal race and sensitive-output exclusions.
- tests/admin/totp.mjs, selftest.mjs — test-only TOTP generator and RFC vectors.
- docs/development/ADMIN_MFA.md — scope, fresh/historical evidence, hashes, review and exact inventory.

The existing identity harness dispatches admin-all/admin-db; its ownership,
engine and source guards remain in force. No new production seed/config switch.

- app/(auth)/login/page.tsx and components/auth/account-forms.tsx — pass the
  existing bounded return destination through the login form.
- app/icon.svg — static Maw3ady icon; resolves the observed browser favicon 404.
- types/database.types.ts — regenerated from the five-migration disposable
  catalog, adding only the two public admin RPC signatures.

The successful run and ownership-verified cleanup are recorded in ADMIN_MFA.md.
Runtime evidence stays under ignored .supabase/identity-tests directories. No MFA
screenshots or secret-bearing evidence are committed. No application preview remains.

## Shop application review and decisions — 2026-10-14

- `app/admin/shops/page.tsx`, `[id]/page.tsx`: private queue and detail.
- `components/admin/shop-decision-form.tsx`: explicit confirmation and owner-visible reason; frozen component-memory retries.
- `lib/admin/shop-review/{policy,server,actions}.ts` and focused policy/action tests: exact projections, live capability checks and protected command.
- `lib/i18n/shop-review.ts`: review copy; existing owner copy/dashboard now expose read-only outcomes.
- `supabase/migrations/20261014104622_shop_review_storage.sql`: immutable private receipts and compatible audit attribution.
- `supabase/migrations/20261014104624_shop_review_commands.sql`: restricted roles, grants/RLS, four RPCs and forward timed-session helper correction.
- `scripts/shop-review-harness.mjs`: guarded seven-migration reconstruction, rollback, grants and live types.
- `tests/shop-review/acceptance.mjs`, `browser.mjs`: ordinary Auth/TOTP assertions, concurrency/revocation barriers and browser journeys.
- `docs/development/SHOP_APPROVAL.md`: review, commands/results, hashes and cleanup evidence.

The existing guarded runner dispatches `shop-review-db` and `shop-review-all`.
Runtime evidence remains ignored under the owned project's `.supabase` directory.
The existing pending-only RPC and onboarding policies are preserved; no real catalog,
dependency, persistent configuration or previous migration is changed.

The seven-migration generated public types add nullable audit admin attribution
and the four review/result RPCs. `tests/e2e/account.mjs` exports its existing
cookie decoder for transient browser-session assertions; its account flow is unchanged.
The full guarded review run and scoped cleanup pass; exact inventory and evidence
are recorded in `docs/development/SHOP_APPROVAL.md`.

## Owner service contract — approved scope, 2026-10-14

- `docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md`: approved S1–S6
  capabilities, exact subscription/field/projection rules, command/transaction
  design, approval table and bounded future implementation/acceptance task.
- README and current trackers distinguish verified local review/outcomes from
  approved private service access; historical proposal pointers identify later
  approved scope without replacing original evidence.

The preceding documentation task added no executable changes. The separately
authorized implementation below extends that work; existing acceptance reports
and reference/source inputs remain preserved.

## Private owner service implementation

- `supabase/migrations/20261014160502_owner_service_storage.sql`: private service aggregate, immutable receipts/history and exact audit extension.
- `supabase/migrations/20261014160503_owner_service_commands.sql`: restricted identity/read/command roles, RLS, exact four RPCs and fresh post-lock authorization.
- `lib/services/{policy,server,actions}.ts`, `lib/i18n/services.ts`: strict schemas, protected provider-validated reads/actions and English copy.
- `components/services/{catalog-shell,service-form}.tsx`, `app/dashboard/services/{page,new/page,[id]/page}.tsx`: explicit-shop private catalog, versioned forms and memory-only exact retry.
- `scripts/service-harness.mjs`, `tests/services/{acceptance,api,browser}.mjs`, `tests/services/policy.test.ts`: guarded reconstruction, permission/boundary/rollback/barrier/API/browser acceptance and field-policy tests.
- `docs/development/OWNER_SERVICES.md`: actual checks, failures/corrections, review, source hashes, inherited inventory and resource preservation.

## Private owner hours and closures — approved implementation

- `docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md`: approved H1–H7 / DEC-053–059; original proposal provenance retained.
- `docs/development/OWNER_HOURS_AND_CLOSURES.md`: current acceptance, dependency checks, review findings and resource evidence.
- `docs/development/OWNER_HOURS_ISS023_REVIEW.md`: read-only historical failure review, current coverage and explicit bounded disposition with causation unknown.
- `supabase/migrations/20261022135405_owner_hours_storage.sql` and `20261022135407_owner_hours_commands.sql`: five tables, two restricted roles, six RPCs and atomic history/receipts/audit.
- `lib/owner-hours/{calendar,policy,server,read-identity,actions,navigation}.ts`, `lib/i18n/owner-hours.ts`: strict time/input/projection rules, protected reads/actions and navigation guards.
- `components/owner-hours/{hours-shell,weekly-form,closure-form,use-hours-mutation}.tsx`: explicit shop context, whole-week and closure forms, memory-only frozen retry.
- `app/dashboard/hours/{page,closures/page,closures/new/page,closures/[id]/page}.tsx`: protected weekly/list/create/detail routes.
- `scripts/hours-harness.mjs`, hours dispatch in `scripts/test-identity-db.mjs`, and `tests/owner-hours/{acceptance,api,auth-boundaries,read-refresh,browser}.mjs`: guarded eleven-migration reconstruction, SQL/API/browser matrix and focused genuine-session boundary fixtures.
- `tests/owner-hours/{policy,actions,format-failure,read-identity}.test.ts`: calendar, action and retained-format failure checks.

## Private owner staff catalog — historical proposal checkpoint, 2026-10-23

- `docs/development/OWNER_STAFF_CONTRACT.md`: unapproved ST1–ST7, independent
  private staff identity, same-shop service-assignment semantics, exact logical
  read/command boundaries, history/retries/authorization timing, source-conflict
  reconciliation and the bounded implementation task to use after approval.
- Current trackers distinguish this documentation from implemented service/hours
  behavior. No staff route, module, table, RPC, dependency or runtime evidence was
  added. Physical migration/table/RPC counts are not fixed by the proposal.
- Staff working hours/time off remain a separate subsequent milestone; catalog
  eligibility does not produce slots, public access or account/delegated powers.

## Private owner staff catalog — verified isolated implementation, 2026-10-23

The user subsequently approved ST1–ST7 as DEC-060–066. The proposal checkpoint
above is historical; current acceptance is tracked in `docs/development/OWNER_STAFF.md`.

- `supabase/migrations/20261023131304_owner_staff_storage.sql` and
  `20261023131321_owner_staff_commands.sql`: five private/forced-RLS data tables,
  two restricted roles and five RPCs; all eleven earlier migrations are preserved.
- `lib/owner-staff/{policy,server,actions,navigation}.ts`: strict projections and
  requests, protected reads/actions and editor guard; no new Auth/provider powers.
- `components/owner-staff/{catalog-shell,staff-form,use-staff-mutation}.tsx`:
  scoped private catalog, complete paged assignments and memory-only retry/drafts.
- `app/dashboard/staff/{page.tsx,new/page.tsx,[id]/page.tsx}`: owner catalog,
  create and detail; dashboard capability link and scoped long-name CSS.
- `lib/i18n/owner-staff.ts`: English copy and capability/eligibility limitations.
- `scripts/staff-harness.mjs` and staff modes in `scripts/test-identity-db.mjs`:
  guarded reconstruction, generated types, acceptance and ownership cleanup.
- `scripts/staff-evidence.mjs`: component-specific SQL/type/build/API/boundary
  reuse with matching inputs, exact reviewed runner pins and retained provenance.
- `tests/owner-staff/`: policy and actual page-transition tests plus SQL, API,
  observed-boundary and browser acceptance with first-failure diagnostics.
- `types/database.types.ts`: generated from the reconstructed disposable database.
  `vitest.config.ts` enables the already-installed React transform for page tests;
  no dependency or package-lock change.

## Private owner staff schedules - historical proposal, 2026-10-23

- `docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md`: unapproved SS1-SS7,
  source reconciliation, independent week/time-off semantics, lifecycle/entitlement,
  strict projections/commands, calendar/replay/history/locking rules, focused
  acceptance, approval alternatives and a complete task for after approval.
- Only status-document pointers and an append-only DONE entry accompany it.
  No runtime modules, routes, migrations, grants, dependencies or acceptance
  artifacts for new staff-schedule behavior are added by this proposal.

### Approved private implementation and isolated acceptance

- `docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md`: SS1–SS7 approved as
  DEC-067–073; `OWNER_STAFF_SCHEDULES.md` records current acceptance and limits.
- `supabase/migrations/20261023191308_owner_staff_schedules_storage.sql` and
  `20261023191316_owner_staff_schedules_commands.sql`: independent state,
  immutable histories/receipts, restricted owner reads/commands and audit.
- `lib/owner-staff-schedules/`, `components/owner-staff-schedules/` and
  `lib/i18n/owner-staff-schedules.ts`: strict policies, protected reads/actions,
  weekly/time-off forms, exact retries and English copy.
- `app/dashboard/staff/[id]/hours/` and `time-off/` (list/new/detail): explicit
  shop/staff routes; existing catalog detail links and archive warning updated.
- `scripts/staff-schedules-harness.mjs`, `scripts/staff-schedules-evidence.mjs`, explicit staff-schedules runner modes
  and `tests/owner-staff-schedules/`: guarded SQL/API/browser/barrier acceptance,
  first-failure capture, pure tests and ownership cleanup. Capture helpers and a
  bounded installed-browser redaction check are under the same test directory.
  Accepted component hashes, historical failures and reuse/capture qualifications
  are recorded in `OWNER_STAFF_SCHEDULES.md`.

## Private schedule-fit preview - approved A1-A6 implementation

- `docs/development/AVAILABILITY_CONTRACT.md`: original proposal retained with
  approval update; DEC-074–079 record the actual approved restricted scope.
- `docs/development/AVAILABILITY.md`: current commands/results, failures,
  source/evidence mapping, review, limitations and ownership cleanup status.
- `supabase/migrations/20261024000442_owner_schedule_fit_preview.sql`: forward
  read-only computation boundary, narrow role/RLS grants, private calendar/fit
  helpers and overlap indexes; no new application tables.
- `lib/availability/{calendar,policy,transport,identity,options}.ts` and
  `lib/i18n/availability.ts`: strict requests/projections, verified identical
  bearer, bounded transport, Beirut conversion proof, private selectors and copy.
- `app/api/owner/schedule-fit/route.ts`, `app/dashboard/schedule-fit/page.tsx`
  and `components/availability/preview.tsx`: protected read-only POST and owner UI,
  memory-only results, context invalidation, explicit limitations and refresh.
- `scripts/availability-harness.mjs`, availability modes in
  `scripts/test-identity-db.mjs`, and `tests/availability/`: isolated reconstruction,
  SQL/API/calendar/boundary/browser/regression acceptance and safe diagnostics.
  Generated public types include only the new computed entrypoint signature.
- `tests/availability/live-calendar.mjs`, its focused unit test and the two
  `.d.mts` declarations: independent future ordinary-week fixture translation;
  literal historical DST vectors remain unchanged in `vectors.mjs`.
- `tests/services/api.mjs`: genuine renewed-session positive control before
  unrelated-command probes and sanitized failure diagnostics after long timing
  cases. No application authorization or expiry rule changes.
- `tests/owner-hours/api.mjs`: narrowly corrected the future DST test window and
  recorded separately reachable all-day/timed coverage. Application policy and
  historical reports remain unchanged; the preserved raw test and exact reuse
  mapping are recorded in `AVAILABILITY.md`. Guarded provider preparation in the
  disposable runner now precedes timing barriers; safe phase/status/timing
  diagnostics preserve the unchanged application lock deadline and assertions.

## Shared concrete-calendar host-timezone review (2026-11-02)

- `lib/owner-hours/calendar.ts`: original-instant Beirut wall parts and UTC
  round-trip verification for concrete input resolution and retained labels;
  date-only helpers and the separate availability recurrence implementation stay
  distinct.
- `tests/calendar-host-timezone/{vectors.json,probe.mjs,calendar.test.ts}`:
  literal UTC/label/day expectations and separate UTC/Beirut/New York/Paris
  processes for the shared helper.
- `tests/calendar-host-timezone/acceptance.mjs`: independent SQL comparisons,
  genuine future closure/time-off commands and four-zone form acceptance.
- `tests/calendar-host-timezone/{diagnostics.mjs,diagnostics-selftest.mjs}`:
  redacted capture before context closure and same-error cleanup propagation.
- `scripts/test-identity-db.mjs` mode
  `staff-schedules-preview-calendar-review`: existing isolated ownership,
  reconstruction, types, build and cleanup with the focused acceptance plus
  affected hours/staff-schedules API/browser suites.
- `docs/development/CALENDAR_HOST_TIMEZONE_REVIEW.md`: reproduction, bounded
  impact, corrections, commands/results, independent review, evidence mapping,
  hashes, inventory and cleanup. Older acceptance reports remain historical.


## Integrated booking implementation and continuing report — 2026-11-05

- `docs/development/BOOKING_SYSTEM_CONTRACT.md`: concrete integrated resources,
  add-ons, publication/customer eligibility, computed slots, transactional
  booking/lifecycle/deposits, files/outbox, shared locks and C01–C22 acceptance.
  B1–B10 are explicitly approved as DEC-080–089; the contract is distinct from
  executable acceptance.
- `docs/development/BOOKING_SYSTEM.md`: continuing package execution/acceptance
  record, with retained failures, qualified clock observations, independent reviews,
  exact component reuse, source inventories and owned cleanup evidence.

- `lib/booking-catalog/`, `components/booking-catalog/` and owner resources,
  add-ons and booking-settings routes: private catalogs and explicit offering/
  publication configuration.
- `lib/booking/`, `components/booking/`, public city/shop booking routes,
  `/account/bookings`, `/dashboard/appointments`, `/admin/customer-blocks` and
  `/api/booking`: customer prerequisites, computed slots, transactional actions,
  retained appointment/revision views and scoped blocks.
- `lib/booking-receipts/` and the receipt routes: bounded private asset handling;
  `lib/i18n/booking*.ts`: externalized English copy.
- Four `20261102172639`–`20261102172647` booking migrations: identity/blocks,
  catalog/publication, transactions/availability and receipts/notifications.
  `types/database.types.ts` is generated from the reconstructed database.
- `tests/booking-catalog/`, `tests/booking/`: SQL, genuine-session API/browser,
  concurrency/lifecycle/files/jobs, unit and bounded diagnostic lanes.
  `race-observations.mjs` preserves original SQL errors and separately labelled
  raw trial/clock observations around fictional ordinary-command races.
- `scripts/booking-readiness.mjs`: same-target 90?180-second read-only clock
  prerequisite before booking fixtures, with separately labelled database,
  host/guest clock and synchronization evidence; offline checks do not establish
  live readiness or booking acceptance.
- `scripts/booking-harness.mjs`, `booking-evidence.mjs` and
  `booking-storage-cleanup.mjs`: owned reconstruction, explicitly qualified
  component reuse and scoped cleanup. `scripts/test-identity-db.mjs` exposes
  separate compile/database/integrated/diagnostic modes; diagnostic completion
  never means booking acceptance.

Inherited calendar files and dependency pins are preserved. Ignored
`.supabase/booking-*` and `.supabase/identity-tests/` artifacts are retained local
evidence, not application source or published customer data.

The ignored `.supabase/booking-maintenance-plan-20261110-01/PLAN.md` retains the
approved service-specific procedure. `.supabase/booking-maintenance-20261110-01/`
records its one execution: halted at pg-meta's internal close timeout, four
stopped services restored, PostgreSQL untouched. Clock readiness and booking
acceptance remain incomplete; the older failed window remains preserved.

`.supabase/pg-meta-shutdown-review-20261110-01/` retains the exact installed
shutdown sources, minimal proposed patch, three isolated diagnostic receipts and
verified owned cleanup. The diagnostic checkpoint left the persistent service unchanged.

`.supabase/pg-meta-activation-20261111-01/` records the separately approved local
activation, immutable command receipts, original/candidate archives, backup
references, pre-mutation qualifications, final restoration and documentation checks.
`LOCAL_PATCH_MANIFEST.json` pins the base image, original/candidate hashes and file
metadata, and records loss of the writable-layer patch on container recreation.
`FINAL_REPORT.md` is the current completed outcome; `RESULT.md` is a retained
earlier pre-mutation checkpoint. No runner or stop allowance may be replayed.

`.supabase/booking-maintenance-20261111-01/` retains the subsequent controlled
window, completed native PostgreSQL/host shutdown receipts, alias-only comparison
exception, one-shot Windows time/normal Desktop launch owners, and additive
recovery observations. `CONTINUATION_RESULT_20261112.md` records the earlier halt
before container starts on the unused default bridge ID difference, with Apache
active, all five Docker services stopped and strict Windows time inconclusive.
These ignored local evidence/adapters are not application runtime or published data.

The same directory's `RESTORATION_AND_READINESS_RESULT_20261112.md` supersedes that
halt for current status. `restoration-after-bridge-review01/` retains the approved
exact network exception and completed five-service restoration; Apache was not
restarted. `RESTORATION_COMPLETION_20261112.json` and
`CALLER_HOLD_RELEASED_20261112.json` record service availability and hold release.
`clock-readiness-entry01/` records the separate fresh Windows State Machine1/Hold
failure under the unchanged readiness parser, before the database clock window.

`CLOCK_DIAGNOSTIC_RESULT_20261112.md` in that directory records the later authorized
read-only diagnostic with services left running. `clock-diagnostic01/` retains a
completed source-query access denial before measurement began;
`clock-diagnostic-continuation01/` contains the sole 150.56-second window, 151 raw
guest/DB pairs, status/configuration and preservation checks, plus offline analysis.
`clock-diagnostic-review01/` retains bounded existing Windows events and offline
unchanged-parser assessment. Windows now reports 2/Sync; guest-clock failures keep
formal disposable-target readiness and booking acceptance incomplete. The earlier
Hold failure is retained. These ignored scripts and receipts are diagnostic only.

`CLOCK_COMPONENT_FINDINGS_20261112.md` and `CLOCK_COMPONENT_CHECKPOINT_20261112.json`
record the follow-up existing-log/component diagnosis. `clock-components-*` holds
the bounded journal/configuration queries and offline correlation of the same
151 samples. `clock-root-namespace01/` preserves the non-elevated access failure;
`clock-root-elevated01/` holds partial root-process evidence and an unresolved
debug-shell command with its native owner retained. The observed output snapshot
is explicitly not a completion receipt. No repair or new trace framework exists.

## Hosted development additions (2026-11-12)

- `docs/development/HOSTED_SUPABASE.md`: live transition evidence, boundaries,
  recovery notes, development workflow and remaining acceptance.
- `supabase/hosted-config.toml`: separate migration-enabled CLI template; seeds off.
- `supabase/hosted-auth.json`: non-secret applied Auth settings/security requirements.
- `lib/auth/config.test.ts`: hosted/local/production configuration rejection tests.
- `scripts/verify-hosted.mjs`: target-pinned, read-only API/Storage checks.
- `vercel.json`: Git-triggered deployments disabled until separately authorized.
- `.env.local` and `.supabase/hosted-transition-20261112-01/`: ignored secrets and
  private recovery/evidence; intentionally absent from GitHub.
- `.supabase/legacy-retirement-20261112-01/`: ignored command receipts, sanitized
  comparisons/probes and DPAPI-protected legacy test credentials for ISS-026.
  The maintained incident outcome is in `docs/development/HOSTED_SUPABASE.md`.

## Isolated hosted booking acceptance additions (2026-11-13)

- `supabase/migrations/20261113014500_booking_receipt_constraint_permission.sql`:
  additive private-validator execute grant for the receipt role's appointment
  constraint; `tests/booking/receipt-privileges.mjs` checks role and API boundaries.

- `docs/development/HOSTED_BOOKING_ACCEPTANCE.md`: approved temporary-target
  boundary, retained failures, corrections, requirement map and qualified results.
- `scripts/test-hosted-booking.mjs`: explicit migrate/SQL/application entry point,
  source/runtime evidence, owned loopback lifecycle and pending-email reporting.
- `scripts/hosted-booking-target.mjs` and declarations: exact target, deadline,
  credential fingerprints, verified TLS, connector and HTTP destination guards.
- `scripts/hosted-booking-migrations.mjs`: committed forward reconstruction and
  rollback probes without seed/reset or Docker operations.
- `scripts/hosted-booking-fixtures.mjs`: isolated preconfirmed fixture setup and
  owned actor operations; genuine password/TOTP requests remain in test suites.
- `scripts/hosted-booking-readiness.mjs` and declarations: bounded hosted database,
  host-monotonic, HTTP Date and genuine issuer/lifetime observations.
- `scripts/hosted-booking-types.mjs` and declarations: exact SQL type comparison
  with the separately recorded managed PostgREST metadata difference.
- `scripts/hosted-booking-source.mjs` and declarations: executable input hashes,
  explicit tracked deletions and detection of additions during acceptance.
- `tests/services/editor.test.ts`: save/refresh editing lock, dismissed draft
  preservation and unchanged uncertain-outcome retry payload.
- `scripts/acceptance-deadline.mjs` and declarations: bounded observation of
  deadlines measured by the database that owns them.
- `tests/hosted-booking/`: offline target, type, timing, issuer and recovery
  regressions, including Windows namespaced copy paths and publication denial.
- `tests/booking/fixture-reuse.mjs`: successive fictional SQL locality setup with
  exact preservation of earlier rows; `public-page.test.ts` covers both hidden
  public URL variants before identity/form loading.
- `tests/shop-review/public-boundary.mjs`: exact anonymous RPC denial and
  rendered not-found/noindex/private-field/form checks for integrated booking.
- `.supabase/hosted-booking-20261112-01/`: ignored temporary credentials, original
  attempt evidence, additive recovery/probe records and cleanup/publication
  receipts. Private files and runtime copies are intentionally excluded from Git.
- `tests/http/observed-json.mjs` and declarations: one-dispatch acceptance-only
  phase/timing/status/cause diagnostics with unchanged caller signals and no
  payload/message logging; shared by admin and genuine booking fixtures.
- `tests/http/managed-deadlines.test.ts`: offline loopback response/abort and
  installed PostgREST POST behavior; not provider or PostgreSQL rollback proof.
- `docs/development/MANAGED_HTTP_DEADLINES.md` and `MANAGED_HTTP_CANDIDATE.json`:
  separate failure analysis, provider-support review package, exact candidate
  inputs, evidence applicability and one approval-only hosted verification plan.
- `.supabase/managed-http-deadlines-20261113-01/`: ignored checkpoint-source
  diagnostic reproduction, read-only persistent verification, local quality and
  review/publication receipts; prior closeout evidence remains immutable.
- `scripts/test-hosted-diagnostic.mjs` and `hosted-diagnostic-control.mjs`: separate
  independent-first/one-terminal-mutation entry point, durable target/child-command
  receipts, quarantine, sanitized retention and exact-project disposal/reconciliation.
- `tests/booking/managed-diagnostic.mjs` and `deadline-assertions.mjs`: actual
  read/booking diagnostic lane and original shared response/timing predicates;
  no fault removal, exact-key recovery or terminal no-write claim on this path.
- `tests/hosted-booking/diagnostic.test.ts` and `diagnostic.selftest.mjs`: offline
  actual-lane, uncertain-outcome, ownership, interruption and disposal regressions.
- `.supabase/managed-http-diagnostic-20261113-01/`: ignored local checks,
  independent review, exact candidate and source-publication receipts for this
  diagnostic-only continuation; no paid target was provisioned.
- `.supabase/managed-http-live-20261113-01/`: ignored approved-attempt creation,
  sanitized normalization/authorization failures, exact target reconciliation,
  offline cleanup checks, pre-DELETE retention and verified deletion/protected
  preservation receipts. No database diagnostic ran; private credentials and
  operational receipts are excluded from Git.
- `scripts/hosted-project-creation.mjs` and declarations: endpoint-specific
  Management response normalization, bounded typed diagnostics, exclusive v2
  creation receipts and same-process elapsed leases; no default transport/CLI.
- `scripts/hosted-creation-disposal.mjs` and declarations: failed-enrichment
  direct-receipt cleanup without DB credentials; shared target latch, retention,
  one DELETE and read-only uncertain-outcome reconciliation.
- `tests/hosted-booking/creation.test.ts` and `creation.selftest.mjs`: focused
  offline schema, ownership, timestamp, containment and partial-cleanup coverage.
- `docs/development/HOSTED_PROJECT_SETUP.md`: supported corrections, unresolved
  historical facts, local review access and future authorization boundaries.
- `.supabase/setup-review-20261113-01/`: ignored frontend ownership, sanitized
  setup reproductions, regression/review and checkpoint evidence. The requested
  frontend stays running; its mutable logs are excluded from sanitized retention.

- `scripts/run-hosted-diagnostic.mjs`: executable v2 same-process creation/setup/
  diagnostic/disposal coordinator and credential-free disposal reconciliation.
- `tests/hosted-booking/coordinator.selftest.mjs` and `coordinator.test.ts`:
  inert integrated lifecycle, failure, elapsed-budget, retention and real child-
  process reconciliation tests; no provider requests.
- `docs/development/HOSTED_DIAGNOSTIC_COORDINATOR.md`: exact invocation, input
  contract, bounded scope, cost/deadline proposal and verification qualifications.
- `.supabase/coordinator-review-20261113-01/`: ignored local check, review, source
  manifest, preservation and publication receipts for this offline continuation.

- `.supabase/managed-http-next-20261113-01/`: ignored approved 1a21647 execution,
  explicit approval/pricing, direct creation, fresh reconstruction, sanitized
  fixture PT503, owner/child receipts, retained cleanup and closeout evidence.
  The exact target is deleted and its private Management input removed; creation
  and target latches remain to prevent replay. The user preview is preserved.

- `tests/hosted-booking/fixture-backend.mjs`: stateful inert SQL/HTTP boundaries
  used by the real coordinator/fixture regression, checking committed catalog
  dependencies and setup through read/final mutation preparation.
- `docs/development/HOSTED_FIXTURE_SETUP.md`: prerequisite order, offline correction,
  regression sensitivity and explicit historical evidence applicability.
- `.supabase/fixture-bootstrap-review-20261113-01/`: ignored offline checks, baseline
  and ordering failures, historical retention verification, review and publication evidence.

- `.supabase/managed-http-fixture-20261113-01/`: ignored approved 369d7a3 execution,
  successful corrected fixtures, two failed HTTP diagnostics, bounded observer
  evidence, retained protection, verified exact disposal and sanitized closeout.
  Private Management input is removed after absence; latches/evidence remain.
