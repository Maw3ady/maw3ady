# IMPLEMENTED.md — Current Capability Snapshot

**2026-11-12 hosted development:** The complete source checkpoint is on private
GitHub. All 20 original migrations are applied to the existing hosted Supabase
project; Auth configuration, private Storage and read-only application connections
are verified. The organization is Pro; code-email templates and leaked-password
protection are configured. Booking/actor/concurrency acceptance remains incomplete
and requires an isolated target. Shared clock maintenance is ended, independently
of hosted development. See [hosted results](docs/development/HOSTED_SUPABASE.md).

**Snapshot date:** 2026-11-12
**Truth rule:** A capability is implemented only when working code/configuration exists and its required validation has passed.

**Credential incident resolved:** Both hosted legacy API keys are disabled and
the exposed HS256 signing credential is revoked (ISS-026). Existing ES256 signing
and modern publishable/server-only secret keys remain unchanged. Retired-credential
rejection, 15 hosted checks and 7 loopback app/browser checks passed after retirement.
Auth/Storage settings, database metadata and row counts were preserved. Real-session
and booking acceptance remain incomplete; see the
[retirement record](docs/development/HOSTED_SUPABASE.md#legacy-credential-retirement-iss-026).

**Current local availability:** PostgreSQL, the same patched pg-meta container,
REST, Studio and Kong are restored in order with verified startup, identity,
health/readiness, connectivity, policies and preservation. Apache remained active
and was not restarted. All 31 originally nonrunning containers, 62 volume records
and uncommitted product work are preserved under the exact approved default-bridge
ID and alias exceptions. The maintenance caller hold is released. A subsequent
single 150.56-second read-only diagnostic preserved this restored state. Windows
reported 2/Sync and passed the unchanged Windows parser, but guest tick was
10126-10128, adjusted-clock rate is excessive and five backward wall corrections
are inferred between reads. Two database intervals violate measured elapsed
bounds. This persistent-database diagnostic is not formal disposable-target
readiness; booking acceptance remains blocked. No repair or additional resync
occurred. See the [clock diagnostic](.supabase/booking-maintenance-20261111-01/CLOCK_DIAGNOSTIC_RESULT_20261112.md)
and the preserved [restoration report](.supabase/booking-maintenance-20261111-01/RESTORATION_AND_READINESS_RESULT_20261112.md).

The subsequent authorized journal slice returned no records. A root-namespace
inspection identified WSL chronyd PID213 using the Hyper-V PHC alongside Ubuntu
timesyncd; this does not identify the writers of the retained corrections. A later
query returned tick10082, still outside the unchanged gate. No repair is justified
yet. One read-only debug-shell client remains unresolved after logout, with its
owner retained; dependent runtime checks are blocked. See the
[component findings](.supabase/booking-maintenance-20261111-01/CLOCK_COMPONENT_FINDINGS_20261112.md).

## Implemented now

### Private schedule-fit preview — verified isolated local milestone

Approved A1–A6 / DEC-074–079 are implemented at the protected owner page and
read-only POST boundary. A current verified accepted owner of a consistently
approved shop can preview one base service/date for one or Any qualifying staff,
including after expired or unavailable trial entitlement. Configuration-write
rights remain unchanged. Whole elapsed service plus trailing buffer must fit
one person's shop/staff intersection after UTC exceptions; Beirut gaps, folds,
week seams, strict future starts, the inclusive 30-day horizon and work limits
are enforced against one coherent database snapshot.

One forward migration adds the narrow computation boundary without new application
tables. Exact private projections, safe errors, memory-only context clearing and
explicit limitations have 20 SQL/calendar groups, 15 API groups, 11 boundary
groups / 21 barriers / 24 observations, four supplemental groups, eight browser
groups and the actual 30-second transport deadline. All eight affected regression
suites pass through source-mapped components; 124 unit tests, strict TypeScript,
lint, formatting, clean reconstruction/types and production build pass. One focused
independent review and corrections are complete. The genuine fold UI uses explicit
historical input mapping, corroborated by current-browser calendar/label checks;
history navigation and deterministic persisted-page events have separate evidence.
See [AVAILABILITY.md](docs/development/AVAILABILITY.md) for exact scope, failures,
hashes and cleanup. All owned targets/previews are removed; unrelated resources
and all 27 previously stopped containers are preserved.

This private preview does not evaluate appointments/resources/customer booking
eligibility or add-ons, and reserves nothing. The separate integrated booking
implementation below remains under acceptance. Billing, real geography and
production remain unfinished; no full application or launch acceptance is claimed.

### Shared concrete calendar — verified behavior, qualified checkpoint

The Paris/New York host-DST normalization defect is reproduced and corrected in
shared concrete-time selection and retained labels. Date-only helpers, recurrence
expansion, authorization, trial/horizon rules, versions, retries and committed UTC
facts remain unchanged. Literal fixtures, four Node hosts/four SQL session zones,
48 real closure/time-off browser submissions and existing affected regressions
pass: 44 application groups, 129 unit tests, types, lint, formatting, reconstruction
and build. One independent review verified corrections and 222 exact runtime
input hashes. See [CALENDAR_HOST_TIMEZONE_REVIEW.md](docs/development/CALENDAR_HOST_TIMEZONE_REVIEW.md).

Only the demonstrated shared-helper portion of ISS-006 is closed. The task's
resource-preservation checkpoint remains qualified: Runtime04 exited 1 after
detecting unrelated ERP Redis/Postgres stops that the user confirmed were
unexpected, with cause unestablished. All four
owned targets/previews are removed; captured metadata for the other 34 containers,
all 27 originally stopped workloads and all volume records is unchanged. This is
not an unqualified end-to-end acceptance pass; broader booking/D4 work stays open.

### Repository governance and reference material

- Codex operating contract
- Canonical decision register
- Product/source map
- Planned repository structure
- Prioritized implementation checklist
- Done, remaining, issue, and capability trackers
- Preserved reference documentation and brand board
- Pre-implementation schema/security review with three independent read-only
  streams, a proposed actor/action/field matrix, source conflicts, decision gates,
  and future acceptance criteria:
  [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md).
  This is documentation only; no business schema, authorization or concurrency
  capability is implemented or verified by the review. ISS-019 remains open.
- Approved shop-onboarding mechanics contract:
  [SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md).
  DEC-032 through DEC-038 cover catalog structure, URL rules, memory-only drafts,
  nullable reviewed neighborhoods, the three-creation rolling allowance and
  isolated fictional-catalog implementation. Real data/mappings and nationwide
  acceptance remain unapproved. The
  [geography study](docs/development/GEOGRAPHY_DATA_DECISION.md) preserves an
  unapproved 3,722-record candidate and explicit adoption gaps; it is never imported.
- The bounded onboarding implementation and its current verification status are
  recorded in [SHOP_ONBOARDING.md](docs/development/SHOP_ONBOARDING.md).
  Complete isolated onboarding SQL/API/browser and account-browser acceptance
  now passes with fictional fixtures; real-catalog and production gates remain open.

### Private owner service management — isolated local acceptance verified

DEC-047–052 implement the approved S1–S6 contract. Verified active accepted
owners of consistently approved shops can list/read private catalogs, create
inactive services, edit with version checks, activate privately and archive
terminally. New writes require the original consistent unexpired trial; retained
reads and authorized exact receipt replay survive expired/unavailable entitlement.
No paid/grace entitlement, repair, publication, booking or admin override exists.

Two forward migrations, four restricted RPCs, caller-only live session checks,
exact projections and atomic audit/immutable receipts/price-duration-buffer history
have fresh isolated evidence: 14 service API groups, 12 observed timing barriers
and nine browser groups at 320/390/1440 widths. Recovery/confirmation OTP-only
sessions require separate password login; AAL1/AAL2 normal sessions work.
One focused independent review and targeted corrections are complete. See
[OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md) for commands, failures,
107 source hashes, precise reused regression coverage and fresh cleanup.
Acceptance is **isolated service mechanics with fictional locations**; all wider
gates remain open. Historical account/onboarding/admin/review evidence is intact.

### Hours and closures — verified isolated local milestone

[OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md) is approved as DEC-053–059. Two forward migrations, five tables, six restricted RPCs, protected forms and strict calendar/retry/history modules are implemented. Exact date-fns 4.1.0 and date-fns-tz 3.2.0 pins preserve unrelated lock entries. Fresh local reconstruction, four SQL groups, 16 API groups/16 barriers, four additional Auth timing cases, genuine read-refresh correction and nine browser groups pass. All 134 final inputs match the final browser/read run; API/Auth reuse is explicitly mapped. Owned resources and previews were cleaned up.

Status: **verified isolated private-hours mechanics with fictional fixtures**. The focused [ISS-023 evidence review](docs/development/OWNER_HOURS_ISS023_REVIEW.md) closes ISS-023 as a local acceptance blocker by supported disposition. Run18/19 remain failed and their causes unknown; no later pass is treated as their diagnosis. The demonstrated read-refresh defect has separate genuine-session correction evidence. ISS-022's session-boundary gap is closed. See [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md) for source-bound acceptance. Historical evidence and wider booking/availability/production gates remain intact.

### Staff catalog and service assignments — verified isolated mechanics

[OWNER_STAFF_CONTRACT.md](docs/development/OWNER_STAFF_CONTRACT.md) is approved
as DEC-060–066. Private owner staff code now includes independent profiles,
same-shop service assignments and atomic versions/receipts/audit/full history.
Protected routes/actions are verified on owned disposable targets with fictional
fixtures: two SQL groups, eight API groups, six boundary groups / 27 observed
barriers and four browser groups, with exact component reuse mapping. All 58 unit
tests, typecheck, lint, formatting and the final production build pass; the scoped
contrast correction has fresh browser evidence. All 156 final runtime inputs
match and ownership-verified cleanup is complete. See
[OWNER_STAFF.md](docs/development/OWNER_STAFF.md) for failures, corrections and limits.
Staff hours/time off remain separate; eligibility establishes no available slot.
Historical service/hours evidence, ISS-023 disposition, fictional geography and
wider capability gates are unchanged.

### Staff working hours and time off - verified isolated private slice

[OWNER_STAFF_SCHEDULES_CONTRACT.md](docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md)
records approved SS1-SS7 (DEC-067–073). Two forward migrations, five forced-RLS
tables, four restricted RPCs, generated types and protected forms implement
independent weeks and future time off with separate versions, retained reads/replay
and atomic immutable history/receipts/audit. [Acceptance](docs/development/OWNER_STAFF_SCHEDULES.md)
records 43 focused tests, ten API groups, eight boundary groups / 50 observed
barriers and six functional browser groups. One independent review and targeted
corrections are complete; capture-helper verification is separate from Run03's
functional browser evidence and historical unmasked images. All owned resources
were cleaned up. Original-trial writes, archive/start/expiry restrictions and the
later-authorization limitation remain; no slots, account powers or production
capability is implied.

### Safe local application foundation

- Node.js `20.x` and npm `10.x` are declared in `.nvmrc`, `.node-version`,
  `package.json`, and the npm lockfile.
- Next.js `15.5.27` App Router runs with React `19.1.9` and strict TypeScript.
- Tailwind CSS has the canonical Maw3ady primary, secondary, accent, and warm
  color tokens.
- The root layout, minimal home page, error boundary, loading state, not-found
  page, and `/api/health` route are implemented.
- Public copy is externalized in the English strings module and the layout uses
  logical-direction styling suitable for future RTL work.
- ESLint, Prettier, Vitest, PostCSS, and Tailwind configuration is present.
- `.env.example` separates public placeholders from server-only placeholders;
  `.gitignore` excludes local secrets, build/test output, Supabase local state,
  dumps, receipts, and verification documents.
- A clean install and every application gate pass under Node `v20.20.2` and npm
  `10.9.2`: formatting, lint, strict typecheck, one health contract test, and
  the production build.
- A live production-server probe returned only `{"status":"ok"}` with HTTP 200
  and `Cache-Control: no-store`.

### Git repository validation

- The workspace is a Git worktree rooted at
  `C:/Users/USER/Desktop/Maw3ady`.
- The current branch is `main`.
- `origin` is configured as `https://github.com/Maw3ady/maw3ady.git` for fetch
  and push.
- `git status --short` and `git diff --check` both execute successfully.
- The application-gate evidence above remains accurate; no application files
  were changed during Git validation.
- The Sprint 0.1 scaffold is committed as
  `65db96c783b041f263eb93fc18aae372bbe95151` on `main`.
- Read-only `git ls-remote origin refs/heads/main` on 2026-10-09 confirms the
  same remote baseline. The earlier untracked-state notes are historical.
- Sprint 0.2 recovery started with only `package.json` and `package-lock.json`
  modified, and nothing staged or untracked. No commit or push is performed
  by the recovery task.
- A separately authorized local Sprint 0.2 checkpoint now exists as
  `342e3fbf8c69d093bfc806b3279269027a53eb23`. The schema/security review began
  on that commit with a clean working tree and empty index. Earlier recovery
  pre-commit status entries remain historical; no remote verification was
  repeated for this review.

### Sprint 0.2 recovery status

- The original package diff and both package files are preserved outside the
  repository, with SHA-256 checksums recorded in
  `docs/development/SPRINT_0_2_RECOVERY.md`.
- The initial recovery retained existing pins; the later authorized ISS-017
  remediation updates three direct pins and targeted transitive dependencies.
  Supabase CLI `2.110.0` remains pinned and executes
  under cached Node `20.20.2` and npm `10.9.2`; host defaults are Node `24.7.0`
  and npm `11.17.0` and do not satisfy the repository's declared toolchain.
- Added UI, Supabase client, validation, and test dependencies are preparation
  only. They do not establish components, authentication, integration tests,
  E2E tests, or a database environment.
- Initial recovery verification on 2026-10-09: `npm ci --no-audit --no-fund` installs 546
  packages; formatting, lint, strict typecheck, one health test, and the Next.js
  production build pass under Node `20.20.2` / npm `10.9.2`. Package hashes are
  unchanged. No local environment file, privileged credential, or running
  database was required. The dependency inventory finding is recorded in the
  recovery report and `ISS-016`.
- **Historical initial runtime block:** Docker's Linux engine was unavailable (`ISS-015`). No
  Supabase configuration, project ID, ports, migrations, seeds, or services
  have been created or verified. ERP/MSP resources were not modified, but
  a before/after Docker comparison cannot be claimed without an inventory.
- **Earlier resume on 2026-10-09:** The nine modified tracked files and untracked
  recovery report were preserved. Package hashes and application inputs remain
  unchanged, so earlier application-check evidence is reused, not rerun.
  Explicit local Docker pipe checks still fail without endpoint overrides;
  `ISS-015` remains open and no new runtime baseline exists.
- **Historical dependency audit:** The requested read-only npm audit completed with exit
  code 1: 19 affected entries (1 critical, 14 high, 4 moderate), tracked in
  `ISS-017`. `ISS-016` now records exact optional WASM dependency origins.
  That result precedes the authorized remediation below.
- **ISS-017 remediation on 2026-10-09:** Next.js / eslint-config-next `15.5.27`,
  Vitest `4.1.11`, and targeted transitive fixes are installed. A Next-version-
  scoped override resolves PostCSS `8.5.24` instead of `8.4.31`. Fresh `npm ci`
  installs 547 packages with unchanged manifest/lock hashes; formatting, lint,
  typecheck, one health test, build, native Sharp, and loopback home/health/CSS
  probes pass. The owned server bound only `127.0.0.1:3037` and was stopped.
  No database credentials or local environment file was required.
- **Current audit:** Production view: exit 0, zero findings. Full view: exit 1,
  9 affected entries (0 critical, 7 high, 2 moderate), 2 unique advisories.
  ISS-017 remains open for braces/selector-parser tooling paths. ISS-016 now
  records six top-level / seven total extraneous optional entries. No full
  dependency security clearance is claimed. Docker was not probed or mutated
  during remediation; ISS-015 and the runtime block were unchanged at that checkpoint.

### Verified Sprint 0.2 local Supabase foundation

- The later 2026-10-09 runtime resume reaches the expected `desktop-linux`
  engine (Desktop `4.40.0`, Engine `28.0.4`, Linux/amd64); ISS-015 is resolved.
- `supabase/config.toml` uses project `maw3ady-local-65db96c`. The dedicated
  `maw3ady-local-65db96c-loopback` bridge publishes only `127.0.0.1`:
  API `55321`, database `55322`, Studio `55323`. Docker inspection and Windows
  listeners verify the addresses before and after a scoped stop/start cycle.
- Five services run: PostgreSQL `17.6`, Kong, PostgREST, pg_meta, and Studio.
  Four Docker health checks pass; PostgREST has no Docker health check and
  passes HTTP discovery. API and Studio return 200. The read-only SQL probe
  passes; public relations/functions/enums/policies and API definitions are zero.
- The named database volume and cluster identifier remain identical across
  stop/start. Application migrations/seeds are disabled and absent; Auth,
  Realtime, Storage, SMTP, Edge Runtime, Analytics, and the pooler are disabled.
- The new timestamped baseline comparison preserves all 28 original container
  IDs, 58 original volumes, and 8 original networks. ERP metadata is unchanged;
  only the pre-existing image worker's restart count/times change autonomously.
- The scoped local foundation is complete and verified. Package files and
  application inputs are unchanged from dependency remediation, so its fresh
  install/application checks are reused. No business or production gate is
  completed. ISS-016/017 stay open; ISS-018 tracks separate host maintenance.
- Commands, timestamps, comparison details, and limitations are in the recovery
  report and `docs/development/LOCAL_SUPABASE.md`. Nothing committed or pushed.

## Identity database foundation

The separately authorized identity slice below supersedes only the identity
portion of earlier SQL-free snapshots; the persistent Sprint 0.2 project remains
SQL-free with Auth/migrations/seeds disabled.

### Verified identity database slice (disposable target only)

- One atomic ordered migration adds canonical `user_language` / `admin_role`,
  `user_profiles` / `admin_users`, RLS, explicit grants and private triggers.
- Ordinary users can read their own profile and update only name/language;
  anonymous access, protected fields, direct INSERT/DELETE and all ordinary
  admin-table access are denied. Email verification is not required for this
  limited profile capability; no protected business access is granted.
- A restricted non-login initializer derives identity from Auth `NEW.id`, bounds
  untrusted display metadata, controls timestamps and propagates failures.
- Genuine disposable Supabase platform: fresh seed-free reconstruction, migration
  tracking/no-pending apply, 14 grouped catalog/permission/rollback checks and
  generated `types/database.types.ts` pass. Fresh format/lint/typecheck, the
  existing health unit test and credential-free build pass.
- Scoped cleanup preserves all 33 original containers, 59 volumes and 9 networks;
  only the pre-existing image worker's autonomous restart activity changes.
  Persistent `maw3ady-local-65db96c` configuration/data remain unchanged.
- [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md) records the
  contract, commands, failures, scoped workaround for a platform crash (ISS-020),
  isolation evidence and limitations. The original SQL-only results do not
  establish Auth/API acceptance; the subsequent evidence below has that scope.
  ISS-016/017/018/019/020 remain open.

### Verified local Auth/PostgREST identity acceptance (disposable target only)

- The identity checkpoint is committed locally as `e5f539a`; this follow-up
  began with a clean tree and empty index. Its migration and permission contract
  remain unchanged, with no new schema or generated-type changes.
- Public signup creates three fictional users and exactly one expected profile
  each, with no admin membership despite hostile/malformed metadata. Local
  Mailpit confirmation and separate password logins establish two genuine
  sessions; the third account stays unconfirmed and login returns
  `400/email_not_confirmed` under the disposable confirmation-required setting.
- Genuine user tokens pass own-profile reads/name-language updates. Exact
  anonymous, protected-column/mixed-write, INSERT/DELETE, admin and invalid-token
  denials pass; cross-user reads/updates return filtered empty results. Separate
  privileged read-only inspections verify persisted state.
- All 14 existing SQL groups and 10 API groups pass (74 HTTP requests), with
  source hashes, fresh reconstruction/tracking/rollback, unchanged type
  applicability, five loopback-scoped services and successful cleanup recorded.
  The original 33 containers, 59 volumes and nine networks are preserved;
  only the image worker's pre-existing restart activity changes.
- [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md#local-auth-and-postgrest-acceptance--2026-10-09)
  preserves two failed assertion-development attempts and their corrections.
  Fresh application checks pass; affected lint/format checks were repeated.
  At that checkpoint, app auth UI/cookies, token lifecycle, OAuth, MFA, business
  verification and tenant authorization were not implemented. No production or
  hosted-gateway claim was made. The later local application evidence follows.

## Verified local email/password account milestone

- Email/password signup, verification-pending/resend, local code confirmation,
  login/current-session logout, forgotten-password/recovery/reset, protected
  account and name/language editing work through genuine Auth and PostgREST.
- One server-managed boundary uses request-scoped clients, provider-validated
  confirmed identity, HttpOnly cookies, real refresh propagation, exact Origin /
  CSRF checks, strict fields/returns and private caching. Recovery requires a
  signed user/session-bound one-use grant. No browser token storage or service
  role is used; the identity migration/types/permissions remain unchanged.
- Final target `maw3ady-identity-20261009205421-ed78b5` passes 14 SQL groups and
  12 real Edge browser groups, including same-user independent-session survival,
  direct reset replay denials and visible/persisted language agreement. The
  separate final API target passes 14 SQL / 10 API groups (74 requests).
- Formatting, lint, typecheck, seven unit tests and credential-free build pass.
  Independent review findings were corrected and tested; failed/interrupted runs
  remain historical. Automated owned apps/targets are cleaned up, preserving all
  original 33 containers, 59 volumes and nine networks except the recorded
  autonomous image-worker activity.
- [ACCOUNT_AUTH.md](docs/development/ACCOUNT_AUTH.md) records commands, versions,
  hashes, assertions, security decisions and limitations. English-only responsive
  forms do not imply translated UI. No customer/shop/admin membership is created.
  Single-process rate/grant state, broader token lifecycle, OAuth/MFA, tenant /
  business authorization and production remain later gates; ISS-016–020 stay open.

## Verified local shop-onboarding mechanics - fictional geography

- A verified account completes five in-memory steps and atomically creates a
  private pending shop, accepted owner, categories, canonical 30-day trial,
  inert defaults, history, audit and idempotent submission ledger.
- The database enforces three committed creations per actor per rolling 24 hours,
  shared across concurrent keys. Matching authorized replay consumes no allowance
  and rechecks verification, ownership and lifecycle.
- The original read-only dashboard explicitly selected owned pending applications.
  DEC-044 now extends it to approved/rejected outcomes through a separate restricted
  projection; the pending-only RPC/RLS remain intact. Foreign, malformed or duplicate
  selection hints expose no details or fallback.
- Three forward migrations have closed privileges and RLS from creation; normal
  onboarding fails closed with no usable catalog. Production migrations contain
  zero locations; the unapproved real candidate is never imported.
- Final isolated target `maw3ady-identity-20261011203132-cd45fb` passes 14 identity
  SQL, four catalog, nine onboarding API, nine onboarding-browser and 12 existing
  account-browser groups. All application gates and 13 unit tests pass.
- The separate 2026-10-12 identity regression passes 14 SQL groups and 10
  Auth/PostgREST groups (74 HTTP requests) on final sources, with successful
  cleanup and all original resources preserved.
- [SHOP_ONBOARDING.md](docs/development/SHOP_ONBOARDING.md) records failures,
  corrected independent-review findings, source hashes, formatting-only evidence
  reuse, screenshot review and successful owned cleanup with 33/59/9 original
  resources preserved and zero differences. Real geography/publication approval,
  operational dashboards and production remain unverified. Local admin MFA and
  bounded application decisions are separately verified in the fresh sections below.

## Geography research tooling — no catalog adoption

- Deterministic, hash-verified reconciliation preserves the original 3,722-record
  candidate and writes separate review data. Fifteen source-code crosswalks
  support 2,030 proposed governorate mappings; 1,692 remain unresolved.
- All 224 duplicate URL groups retain their 623 identities. Pair classifications
  and source-ID URL alternatives are proposals, with no approved merges or keys.
  All 402 subdivision parents remain unknown.
- Separate adoption validation rejects unresolved required mappings, invalid
  identities/parents/URLs, missing provenance and unreviewed source dispositions.
  It cannot approve an import or establish nationwide coverage.
- Commands, targeted test evidence and outstanding decisions are in the
  [geography study](docs/development/GEOGRAPHY_DATA_DECISION.md#reproducible-reconciliation-checkpoint--2026-10-13).
  Real-data adoption, publication design and maintenance ownership remain open.
  Existing onboarding acceptance remains **onboarding mechanics verified with
  fictional locations**; its runtime evidence is reused, not rerun here.

## Remaining capability gates

| Area                           | Current state                                                                                                            | Evidence required before changing status                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| GitHub repository controls     | Local Git worktree, `main` branch, and `origin` remote are verified; delivery controls are not evidenced                 | Branch protection/PR workflow documented or enabled and remote CI passes                       |
| Design system                  | Canonical palette and accessible responsive account forms/shell are implemented                                          | Broader component library and product-screen acceptance                                        |
| Database schema                | Twenty migrations reconstruct cleanly; booking rollback/grant/type evidence is recorded                                  | Complete booking behavioral acceptance; real geography and production remain separate           |
| RLS and helper functions       | Identity, onboarding, owner-admin review and owner-result contracts verified locally                                     | Broader roles, business lifecycle and production enforcement remain unverified                 |
| Storage buckets/policies       | Private booking receipt bucket/policies reconstruct; genuine Storage acceptance incomplete                              | Complete upload/download/tenant/expiry tests on the approved isolated Storage service             |
| Customer authentication        | Local email/password application, recovery/account flows and scoped browser session acceptance pass                      | Google OAuth, broader token lifecycle, business verified-email rules and production acceptance |
| Shop authentication/onboarding | Local fictional mechanics, owner membership/trial and read-only pending/approved/rejected outcomes verified              | Approved real catalog, immutable publication model, nationwide and production acceptance       |
| Admin authentication/approval  | Local TOTP and bounded decisions verified; private owner services are separate; no publication/booking                   | D2 provisioning/recovery/delegation, real catalog and production acceptance                    |
| Shop setup | Private owner services, shop hours/closures, staff catalog/assignments and staff schedules/time off locally verified with fictional fixtures and bounded evidence | Photos, public profiles, availability/booking and production remain separate; historical hours causes unknown |
| Availability                   | Private owner preview locally verified; complete bookable implementation has partial SQL evidence                         | Finish integrated clock/DST/resource/genuine-session acceptance under ISS-024                   |
| Transactional booking          | Implemented in the working tree; integrated acceptance incomplete                                                         | Complete source-bound allocation/writer/authority races and genuine customer booking             |
| Appointment dashboard          | Customer/owner views and immutable revisions implemented; unit/build checks pass                                           | Finish real customer-books/owner-sees/manage browser and privacy acceptance                      |
| Deposits/receipts              | Offline lifecycle/private asset implementation exists; full acceptance pending                                           | Finish genuine private Storage, review, expiry, replacement/race and retained access checks       |
| Whish subscription billing     | Not implemented                                                                                                          | Sandbox payment link and verified idempotent webhook update billing state                      |
| Transactional email            | Not implemented                                                                                                          | Templates and queue/dispatch paths work in staging                                             |
| Background jobs                | Booking expiry/upload expiry/in-app jobs installed on disposable reconstructions; not accepted complete                  | Prove unattended execution, duplicate/retry safety and scoped cleanup                            |
| Monitoring/analytics           | Not implemented                                                                                                          | Sentry/PostHog/Vercel/uptime checks receive validated events without PII                       |
| Backup/recovery                | Not implemented                                                                                                          | Encrypted off-site backup and test restore succeed                                             |
| Legal launch pages             | Not implemented                                                                                                          | Reviewed final policies are published                                                          |
| Staging deployment             | Not implemented                                                                                                          | Vercel/Supabase staging deploy and smoke tests pass                                            |
| Production release             | Not implemented                                                                                                          | All launch gates pass and rollback/restore plans are verified                                  |

## Update rule

When a capability becomes implemented, record:

- User-visible or operational behavior
- Authorization/RLS boundary
- Database migrations or configuration involved
- Test counts and commands
- Environment where verified
- Commit hash or pull request, when available

Design documents, mocked screenshots, TODO comments, and unexecuted SQL are not implementation evidence.

## Admin TOTP foundation — disposable local acceptance verified (2026-10-13)

Existing-login admin setup/challenge and the minimal access-only landing/API pass
genuine Auth/PostgREST/browser acceptance. Every protected boundary checks live
verified identity, active membership and current TOTP-backed AAL2, including the
current session and exact verified factor. Removed factors deny old AAL2 tokens.
The closed admin table and narrowly owned caller-state functions grant no business
powers. QR/manual keys remain transient; no browser Supabase client, application
service role, second session system or ordinary-account MFA requirement was added.

Guarded admin-all completed 14 identity SQL groups, three admin catalog groups,
nine onboarding API and nine browser groups, nine admin API and seven browser
groups, and 12 account browser groups. Five-migration seed-free reconstruction,
atomic rollback, no-pending apply, security advisors and live public types passed.
The login return path and CLI migration parsing were corrected; targeted review
followups preserved the original focused review. All 77 runtime source hashes match.

Fresh cleanup preserved 34 containers, 60 volumes and 10 networks; the owned app
exited and its port is free. ISS-021 is resolved. The provider refuses an AAL1 MFA
account password update (401/insufficient_aal); sensitive recovery, factor
replacement/removal, real provisioning, D2 and production remain open. See
[ADMIN_MFA.md](docs/development/ADMIN_MFA.md) for failed attempts, precise provider
behavior, commands, hashes and the exact 35-file inventory. Earlier evidence stays
historical; affected identity/account/onboarding checks above are fresh.
Acceptance remains **onboarding mechanics verified with fictional locations**.

## Shop application review — disposable local acceptance verified (2026-10-14)

DEC-040–046 authorize owner-role administrators with live verified identity, session
and exact-factor TOTP AAL2 to list, inspect, approve or reject eligible applications.
Submitters and anyone with any recorded target membership are excluded. Four narrow
RPCs expose exact projections; two forward migrations provide restricted roles/RLS,
review fingerprints, immutable receipts and atomic status/receipt/audit attribution.
No original migration, dependency pin or geography input changed.

The owner dashboard now shows read-only pending, approved and rejected outcomes,
including the owner-visible rejection reason. Approval preserves the original trial,
URL and quota records and enables no publication or paid entitlement by itself.
DEC-047–052 separately add the private owner-service capability. DEC-053–059
authorize the private hours/closures capability locally verified above; wider
operational capabilities remain unimplemented.
Exact decision retries require current authorization. Observed lock barriers prove
revocation before the fresh post-lock authorization statement denies; revocation
after it may coexist with commit and denies the next request.

The final guarded run `maw3ady-identity-20261014132544-ba470c` passed seven-migration
seed-free reconstruction, rollback, migration tracking, effective grants/RLS, live
types, 14 identity SQL, 15 review API and five review browser groups. Fresh regressions
passed nine onboarding API/nine browser, nine MFA API/seven browser and 12 account
browser groups. The final 91 runtime source hashes match; production build, 30 unit
tests, lint, typecheck, formatting and harness guards pass.

One focused independent review and targeted corrections are recorded in
[SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md), with failures, exact commands,
source hashes, inventory and cleanup evidence. Fresh cleanup preserved 34 containers,
60 volumes and 10 networks, including stopped resources; no preview remains.
G1, D2 recovery/provisioning/delegation, real geography/nationwide/production and
ISS-016–020 remain open. Acceptance is **onboarding mechanics verified with fictional
locations**.

## Integrated booking package — implementation and acceptance checkpoint, 2026-11-05

B1–B10 are approved as DEC-080–089 under
[BOOKING_SYSTEM_CONTRACT.md](docs/development/BOOKING_SYSTEM_CONTRACT.md).
Resources, add-ons, publication, customer prerequisites/blocks, complete
availability, transactions, appointment/deposit management, private receipts and
local notification code now exist. They remain **under integrated acceptance**,
not a completed capability. Twenty-migration clean reconstructions have passed;
functional runs have exposed corrections that require fresh affected verification.
The final customer-books/owner-sees browser and complete C01–C22 gates remain open.

Current source also includes retained immutable revision reads and current
appointment-management isolation when optional history times out. Independent
review corrections and 51 files / 281 unit tests pass; full typecheck, lint,
formatting and production build pass. Four rollback probes, ten catalog SQL
groups, thirty-two booking groups, all load/overflow bounds and the historical-load
ordinary writer check have positive
source-bound evidence. These components do not complete the interrupted suites.
Diagnostic01 recorded a later database clock 1.498544 seconds earlier than a fresh
unchanged shop/trial timestamp. A subsequent user-requested recheck reached the
same engine and observed 24 increasing database clock samples on one connection;
the separate host/container offset is recorded with latency bounds. No backward
step reproduced in that window, so acceptance resumed under the user's
instruction. At that checkpoint no shared repair was authorized; trial rules
remain unchanged. The earlier
refusals, failed-request timing and historical clock mechanism remain qualified.
Integrated05 reached a separate waiting-customer entitlement refusal in the
staff time-off/create race without its original SQL context. New test-only
diagnostics and exact-prefix resume preserve all existing assertions and common
fixtures. Integrated06 completed eleven fresh race cases, then captured a
1.961280-second backward actual clock on the same database connection while host
monotonic time advanced. Trial rows remained unchanged, the observed trial-start
predicate became false, and the original booking trial-guard error was retained.
Its private timestamp and the infrastructure mechanism remain unknown. Further
clock-dependent acceptance remains blocked: the later exact user-approved tick
correction ran once and passed its immediate 10000 postcondition, then reverted
to 10833 during bounded verification with four backward intervals. All 36 container,
62 volume and 12 network projections, including workload states, are preserved.
The restoring actor remains unknown; no further correction or acceptance rerun
is authorized. All nine owned targets in this continuation are cleaned with zero differences.

The subsequently approved single private-perf attribution attempt was used once
and failed strict generated event-field validation before collection. Its owned
probe was removed, original tracing/callback state and workloads were preserved,
and no samples or attribution were obtained. The actual generated format was not
retained. The later strict collector correction was independently reviewed and
separately approved for one capture. Capture02 retained two requests by a task
named `chronyd` for tick 10055, with no tick10833 observation or confirmed clock
change; its cleanup rejected an inactive history-line suffix. A separately
approved cleanup-only command then removed the exact disabled registration once.
Both full tracing postchecks, active callbacks, permitted history, journal and
workload/Git preservation passed independent review. The journal and all failures
remain retained. Tracing cleanup is closed; no further capture or tracing tool is
planned. See the [cleanup result](.supabase/booking-resume-20261106/CLEANUP02_EXECUTION_RESULT.md).

The later user-approved one-PC Maintenance02 window halted at Studio container
exit143, which did not satisfy the reviewed exit0 guard; its Docker stop client
completed with exit0. All 37 command receipts are complete, with no pending stop.
Studio, Kong and Apache were each restored once. Verification preserved five
running and 31 nonrunning containers, recorded settings/mounts/ports, 62 volumes,
12 networks, WSL distribution states and Apache/Kong content-response baselines.
No WSL shutdown, Windows resync, live clock gate or booking acceptance ran. The
window ended with Studio's termination semantics still unresolved at that time.
See the [Maintenance02 report](.supabase/booking-maintenance-20261106-02/FINAL_REPORT.md).

The separately approved 2026-11-10 window used the installed-image preflight and
the user's explicit client-drain confirmation. Kong exit0, Studio exit143 and
REST exit255 passed their distinct criteria. pg-meta exited1 and logged
`killed by timeout (10000ms)`, failing its required exit0; all stop clients
completed and PostgreSQL was never stopped. The four stopped containers were
each restored once. All five original services are running, the other 31 remain
nonrunning, and recorded configuration, persistent attachments, snippets,
database identity/catalog, HTTP responses, Apache and WSL preservation passed.
No WSL shutdown, resync, live clock gate or booking acceptance followed. This
window is also ended; its failure does not reclassify Maintenance02's failed
Studio check. See the [current report](.supabase/booking-maintenance-20261110-01/FINAL_REPORT.md).

The focused pg-meta review subsequently reproduced a circular wait between its
two reciprocal onClose hooks on the exact installed image. Removing those hooks
keeps the sequential shutdown callback and unchanged10000ms deadline; two isolated
candidate cases exited0, including a completed fictional in-flight HTTP request.
All three owned containers were removed with original workloads preserved. At
that diagnostic checkpoint, the persistent module/PID1 remained unchanged and
activation was unresolved. See the preserved
[focused review](.supabase/pg-meta-shutdown-review-20261110-01/PG_META_SHUTDOWN_REVIEW.md).

The separately approved 2026-11-11 activation is complete. After fresh backups and
confirmed caller/request/database draining, the old process's10000ms timeout and
exit1 were retained as a failed shutdown under a one-time retirement exception.
Only the reviewed server.js candidate was installed while stopped, preserving
UID/GID0:0 and mode0644. Its validation stop produced client0/container0 without
timeout/errors; final startup, health and harmless DB read passed. The original
unless-stopped policy is restored, all commands completed, and PostgreSQL plus
35 untouched container records are unchanged. This local writable-layer patch is
lost on container recreation; no automatic reapplication is authorized. See the
[activation report](.supabase/pg-meta-activation-20261111-01/FINAL_REPORT.md) and local patch manifest. Clock readiness and booking acceptance remain open.

A same-target, single-session 90?180-second read-only clock gate is now prepared
before booking fixtures. Its 39 offline cases, 10 affected reuse checks and
independent review pass; exact orchestration-only source pins preserve qualified
completed evidence without changing application, trial, Auth or timestamp rules.
This is not live clock readiness. The complete unfinished database tail and all
17 application lanes remain required, and the original host clock issue stays open.

The inherited calendar correction and historical Runtime04 qualification remain
preserved. Initial evidence reuse matched the then-current inputs; changed
integration inputs require fresh evidence rather than relabelling that history.
Docker access is restored, the exact Storage image is explicitly approved, and
every new owned target so far has preserved all 36 original containers and
original volumes/networks. See [BOOKING_SYSTEM.md](docs/development/BOOKING_SYSTEM.md)
and ISS-024 for retained failures, corrections and current verification scope.
Nothing is staged, committed, pushed or deployed; no real customer messages.
