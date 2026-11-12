# IMPLEMENTATION_CHECKLIST.md — Maw3ady Delivery Plan

**2026-11-12 hosted development:** The complete source checkpoint is on private
GitHub. All 20 original migrations are applied to the existing hosted Supabase
project; Auth configuration, private Storage and read-only application connections
are verified. The organization is Pro; code-email templates and leaked-password
protection are configured. Booking/actor/concurrency acceptance remains incomplete
and requires an isolated target. Shared clock maintenance is ended, independently
of hosted development. See [hosted results](docs/development/HOSTED_SUPABASE.md).

This checklist is ordered by dependency. Check an item only when implementation and required evidence exist. Documentation-only completion belongs in `DONE.md`, not as proof that a feature works.

## Hosted transition evidence

- [x] Full source checkpoint pushed to the verified private repository.
- [x] Entire outgoing history and staged files reviewed for credentials/artifacts.
- [x] Twenty original migrations applied with matching hosted version history.
- [x] Managed-data/settings baseline retained and scoped preservation verified.
- [x] Hosted Auth configuration, Pro code templates and password protection verified.
- [x] Private receipt Storage, capability grants and all application RLS checked.
- [x] Ignored server-only credentials configured; hosted URL/target guard checked.
- [x] Generated types, 298 unit tests, formatting, lint, typecheck and build passed.
- [x] Read-only hosted API and owned loopback browser/application checks passed.
- [ ] Custom SMTP and real delivery/Auth lifecycle verified on isolated target.
- [ ] Full isolated booking/security/concurrency acceptance completed.
- [x] ISS-026: legacy API keys disabled, exposed signing credential revoked, rejection and modern paths verified.
- [ ] Backup-restoration and remaining release prerequisites resolved.

## Global completion rule for every feature

- [ ] Scope and acceptance criteria are explicit.
- [ ] Source conflicts were checked against the readiness addendum.
- [ ] Server-side validation exists for untrusted input.
- [ ] Authentication and authorization are enforced at the server/database boundary.
- [ ] RLS positive and negative behavior is tested when data access changes.
- [ ] Tenant/cross-shop isolation is tested when shop data is involved.
- [ ] Timezone, overlap, and concurrency risks are tested when scheduling changes.
- [ ] Audit behavior exists for sensitive mutations.
- [ ] Secrets and personal data are not logged or committed.
- [ ] Applicable tests, typecheck, lint, build, and database reset pass.
- [ ] `IMPLEMENTED.md`, `DONE.md`, `REMAINING.md`, `ISSUES.md`, and `STRUCTURE.md` match reality.

## Phase A — Governance baseline

- [x] Create `AGENTS.md`.
- [x] Create `README.md`.
- [x] Create `DECISIONS.md`.
- [x] Create `SOURCE_MAP.md`.
- [x] Create `STRUCTURE.md`.
- [x] Create `DONE.md`.
- [x] Create `IMPLEMENTED.md`.
- [x] Create `REMAINING.md`.
- [x] Create `ISSUES.md`.
- [x] Create `TASK_TEMPLATE.md`.
- [x] Create `FIRST_CODEX_PROMPT.md`.
- [x] Preserve original source files and create a source manifest.

## Sprint 0 — Technical foundation

### Repository and tooling

- [x] Initialize Git and configure the `origin` GitHub remote.
- [x] Verify the worktree root, `main` branch, remote, status, and diff check.
- [x] Add a secure `.gitignore` for Next.js, Supabase, environment files, dumps, private uploads, and test artifacts.
- [x] Add Node 20 version declaration.
- [x] Scaffold Next.js 15 App Router with TypeScript strict mode and npm lockfile.
- [x] Configure ESLint and formatting.
- [x] Configure Tailwind with the canonical Maw3ady color tokens.
- [ ] Configure shadcn/ui.
- [ ] Add React Hook Form, Zod, date-fns, date-fns-tz, and other approved baseline dependencies.
- [x] Add `dev`, `format:check`, `lint`, `typecheck`, `test`, and `build` scripts.
- [ ] Add `test:integration` and `test:e2e` scripts when those suites exist.
- [x] Add Vitest configuration and a meaningful health contract test.
- [ ] Add Testing Library, MSW, and Playwright configuration when their first scoped tests are introduced.
- [ ] Add CI workflow for install, lint, typecheck, unit/integration tests, and build.
- [ ] Add dependency and secret scanning suitable for GitHub.

### Application skeleton

- [x] Create the root layout and minimal marketing home route.
- [ ] Create the remaining canonical route groups with their first scoped features.
- [x] Add error, loading, and not-found boundaries.
- [x] Add `/api/health` with no secret/config leakage.
- [x] Add English strings module and logical-direction styling baseline.
- [x] Add design tokens using the canonical palette.
- [ ] Add accessible base UI components.
- [ ] Add security headers baseline.

### Environment and Supabase local

Sprint 0.2's scoped local foundation is verified on 2026-10-09: engine access,
ownership/inventory, SQL-free configuration, actual loopback bindings,
PostgreSQL/API/Studio probes, and a volume-preserving stop/start all pass.
ISS-015 is resolved. That sprint excluded database reset/generated types; the
later authorized identity slice verifies them only on a separate disposable
target. Broader Sprint 0 and full security gates remain incomplete.

Unchanged package/application inputs reuse the dependency-remediation evidence:
clean install, format, lint, typecheck, health test, build, and loopback app
smoke checks under Node `20.20.2` / npm `10.9.2`. The production audit has zero
findings; the full audit retains 7 high and 2 moderate entries from 2 advisories.
ISS-016 and ISS-017 remain open. ISS-018 separately tracks Docker maintenance.

- [x] Create `.env.example` with public/server separation and placeholders only.
- [x] Add validated server-only local account runtime configuration; broader deployment settings remain pending.
- [x] Initialize Supabase CLI configuration.
- [x] Start local Supabase successfully.
- [x] Document local URLs and development credentials without committing secrets.
- [x] Verify actual loopback bindings and PostgreSQL/API/Studio reachability.
- [x] Verify scoped stop/start preserves the database volume and cluster identity.
- [x] Compare unrelated Docker resources against the new timestamped baseline.
- [x] Confirm `supabase db reset` works for the identity baseline on the authorized disposable target only.
- [x] Generate initial identity database types from the verified disposable target.

### Sprint 0 gate

- [x] Clean install succeeds under Node 20 and npm 10.
- [x] Sprint 0.1 Git validation commands succeed.
- [x] Local Supabase starts.
- [x] Database reset succeeds on the isolated identity target; persistent project untouched.
- [x] Formatting, lint, typecheck, unit tests, and build pass.
- [ ] CI passes on GitHub.
- [x] Sprint 0.1 baseline commit exists locally and on remote `main` (`65db96c`).
- [x] Separately authorized Sprint 0.2 checkpoint `342e3fb` exists locally;
      clean tree/empty index verified at the start of the 2026-10-09 design review.

## Sprint 1 — Shop signup and admin approval

### Core schema

Design review: [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md).
Its original completion is documentation evidence only. The later identity
subset below is verified; broader business gates remain open.

- [ ] Resolve each applicable review finding/decision before its implementation gate (ISS-019).
- [x] Implement the first bounded identity/permission slice and isolated migration acceptance harness.
- [x] Verify two canonical identity enums, own-profile column grants/RLS, closed admin table and restricted initializer.
- [x] Verify genuine platform reconstruction, no pending migrations, catalog/permission/rollback tests and generated types.
- [x] Verify local public Auth signup, Mailpit confirmation and independent password sessions on a new disposable target.
- [x] Verify existing identity permissions through PostgREST with genuine tokens, exact denials and persisted-state checks.
- [x] Preserve the committed migration/types and all original resources; record isolated cleanup and failed attempts.
- [x] Verify local email/password signup, code confirmation/resend, login, recovery/reset and own-profile account UI through real Edge/Auth/mail.
- [x] Verify HttpOnly sessions, genuine refresh, current-session logout, same-user session isolation, CSRF, strict redirects/fields and recovery POST replay denial.
- [x] Independently review the session implementation; correct findings and rerun affected real-browser/application checks.
- [ ] Complete broader lifecycle/race/reuse, distributed rate/recovery state, OAuth, sensitive MFA recovery and business/production acceptance.
- [ ] Enforce denied access from creation, tenant-consistent relationships and actor-specific field contracts.
- [ ] Add extensions and application schemas.
- [ ] Add remaining canonical enums (`user_language` / `admin_role` complete).
- [x] Add `user_profiles` with the limited self-profile contract.
- [x] Add closed `admin_users` table, constraints and database-controlled creation timestamp.
- [ ] Implement remaining admin role/delegation/provisioning decisions; local verified-email/TOTP access boundaries are complete.
- [x] Add bounded pending `shops` with canonical city fields and unique `(city_slug, slug)`; fictional-catalog acceptance only.
- [x] Add accepted owner membership and multi-shop ownership for the bounded pending slice; delegation remains pending.
- [x] Add shop categories and pending onboarding/status fields.
- [x] Add subscriptions and atomic 30-day trial state needed for onboarding.
- [x] Add append-only onboarding audit log foundation with denied direct client writes.
- [x] Add bounded onboarding indexes, tenant/geography constraints, timestamps and initial history.
- [x] Add restricted profile initialization and transactional owner/trial/slug/audit commands for this slice.

### RLS and auth

- [x] Enable RLS on all current identity/onboarding tables; future tables require their own creation-time checks.
- [ ] Add anonymous, customer, shop-member, owner/manager, and admin policies as required.
- [x] Add pending-owner cross-shop, role/acceptance/activity and protected-field denial tests.
- [x] Configure email/password auth on the disposable account target; production delivery is pending.
- [ ] Configure Google OAuth and callback handling.
- [ ] Enforce verified email for full shop dashboard.
- [x] Implement the authorized server-only clients and middleware refresh boundary with HttpOnly cookies; no browser token client is needed for this milestone.
- [x] Add locally verified administrator TOTP MFA enforcement; hosted/provisioning gates remain.
- [x] Add bounded local Auth/application rates and sanitized eligibility messages; distributed production abuse controls remain pending.

### Shop onboarding and approval

Approved bounded mechanics:
[SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md).
Its approved pending dashboard is read-only and grants no operational access.
DEC-032–038 record the scoped approvals; the draft item below means
component-memory drafts, not persistent partial shops. Local owner-admin application review is authorized in DEC-040–046. Real dataset/records, reviewed subdivision parents, publication
design and nationwide coverage are still pending. Nullable neighborhoods and
the numerical quota are approved; implementation acceptance uses fictional data.

- [x] Record approved catalog structure, ASCII/URL policy, memory-only drafts and pending-only field/access subset except neighborhoods (DEC-032–035; design only).
- [x] Add deterministic source/hash reconciliation, traceable mapping proposals, duplicate review and separate fail-closed adoption validation with targeted tests.
- [ ] Review proposed crosswalks, all source dispositions, duplicate identities/URL choices and unsupported parent relationships; research success is not catalog approval.
- [ ] Approve D1 dataset, reviewed national locality/parent/URL catalog and maintenance owner; reconcile the unapproved candidate's documented gaps. Nullable-neighborhood semantics are approved by DEC-036.
- [x] Approve numeric submission policy and fictional-only implementation/runtime scope (DEC-037?038).
- [x] Prove database enforcement under concurrent distinct-key requests and quota-exempt authorized replay.
- [x] Prove atomic pending-shop/accepted-owner/trial/default/history creation, idempotent retries and failure rollback.
- [x] Prove replay denies lifecycle/ownership/verification revocation; authorized replay preserves its original result across catalog/config changes.
- [x] Prove two-owner pending-dashboard isolation, real authenticated field denials and concurrent slug collisions.
- [x] Local verified-account entry into the shop application flow; real-catalog rollout remains gated.
- [x] Component-memory drafts with loss warning and reload-loss acceptance; no persisted partial shops.
- [x] Atomic accepted owner membership creation.
- [x] Atomic 30-day trial creation at shop submission.
- [x] Onboarding submission and pending status with fictional fixture acceptance.
- [x] Read-only pending dashboard with explicit owned-application selection and invalid/foreign selection denials.
- [x] Document the [shop review/decision contract](docs/development/SHOP_APPROVAL_CONTRACT.md), including separate action authority, projections, transitions and acceptance.
- [x] Explicitly approve contract P1–P7 and authorize implementation (DEC-040–046); D2's broader gates remain open.
- [x] Admin approval queue/detail with approved role and self-review exclusions.
- [x] Atomic approve/reject command with validation, live authorization, owner-visible reason, exact retries, concurrency and append-only audit rollback.
- [x] Approved narrow owner-result extension beyond DEC-035, with isolation and unchanged trial/URL/creation-limit behavior; no operational access.
- [ ] Notification/email event for approval outcome.

Local review evidence: [SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md).
The completed P1–P7 slice does not close G1/D2, real-catalog or production gates.
Its read-only outcome restriction is not a blanket denial of later private owner
services: DEC-047–052 authorize that separate capability below. DEC-053–059
authorize private hours/closures; fresh acceptance is tracked separately.

### Sprint 1 tests/gate

- [x] Local signup/auth redirect tests; hosted/OAuth/production MFA remain separate gates.
- [x] Verified-email enforcement at account/onboarding boundaries, including live revocation; future booking and business-admin gates remain.
- [x] Owner membership/trial transaction tests with quota, replay, concurrency and fault rollback.
- [x] Local admin MFA/access SQL/API/browser tests; production acceptance remains open.
- [x] Positive/negative identity and bounded onboarding RLS/privilege tests; broader roles remain pending.
- [x] Shop approval SQL/API/browser acceptance with genuine MFA, revocation ordering, role/self-review/field denials, rollback and owner outcomes in owned fictional fixtures.
- [x] Local identity/onboarding reset, generated types, lint, typecheck, tests and build pass with fictional fixtures; staging remains pending.

## Sprint 2 — Shop setup and public profile

### Schema and management

Private service preparation: [OWNER_SERVICE_MANAGEMENT_CONTRACT.md](docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md).
S1–S6 are approved in DEC-047–052. Current acceptance is tracked in
[OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md).

- [x] Approve owner-only access, exact trial/grace boundary, service fields/lifecycle, retry/history and authorization timing (S1–S6 / DEC-047–052).
- [x] Implement and verify S1–S6 private owner services, including one focused review, targeted corrections and isolated fictional acceptance.
- [x] Preserve public/booking closure and prove affected owner/session/onboarding/review regressions with explicit fresh/reused hash coverage.

- [ ] Shop profile/contact/location details.
- [ ] Shop categories.
- [x] Approve H1–H7 in [OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md), including the two exact dependency additions (DEC-053–059).
- [x] Add two forward migrations, five forced-RLS tables, six restricted RPCs, generated types and atomic hours history/receipts/audit; fresh reconstruction, rollback, SQL and API checks pass.
- [x] Execute the current private weekly-hours/closure SQL/API/Auth/browser matrix, including scoped `not_after`/unconfirmation fixtures and the genuine read-refresh correction; ISS-022 closed. See [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md).
- [x] Private shop weekly hours and closures verified on isolated fictional fixtures; ISS-023 closed by reviewed disposition, with Run18/19 causes unknown. See [OWNER_HOURS_ISS023_REVIEW.md](docs/development/OWNER_HOURS_ISS023_REVIEW.md).
- [x] Private owner services, exact durations/prices/buffers/order, activation/archive, immutable receipts/audit/history and original-trial write boundary.
- [ ] Public service visibility and online-bookable state.
- [x] Approve ST1–ST7 and detailed rules in [OWNER_STAFF_CONTRACT.md](docs/development/OWNER_STAFF_CONTRACT.md); DEC-060–066, 2026-10-23. Approval alone is not acceptance.
- [x] Verify isolated private staff identities, name/order/lifecycle, same-shop assignments and aggregate versions/receipts/audit/history; [source-bound acceptance](docs/development/OWNER_STAFF.md), with fictional fixtures and ownership cleanup.
- [x] Approve SS1-SS7 and detailed rules in [OWNER_STAFF_SCHEDULES_CONTRACT.md](docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md): DEC-067–073, 2026-10-23. Approval is separate from runtime acceptance.
- [x] Implement and verify approved private staff weekly hours/time off/history with focused isolated acceptance, one review/corrections and ownership cleanup; [evidence](docs/development/OWNER_STAFF_SCHEDULES.md) distinguishes fresh schedule checks, exact component reuse and corrected capture-helper verification from historical images.
- [x] Reproduce and correct the demonstrated shared concrete-calendar host-zone defect; verify literal UTC/SQL/four-browser-zone expectations and affected regressions. [Focused evidence](docs/development/CALENDAR_HOST_TIMEZONE_REVIEW.md) closes only the shared-helper part of ISS-006; Runtime04's unrelated ERP-stop preservation qualification remains unresolved, and broader booking/D4 gates stay open.
- [ ] Public/booking staff eligibility and schedule intersection; private catalog assignments alone establish no available slots.
- [ ] Add-ons and add-on history.
- [ ] Resources, requirements, and unavailability.
- [ ] Public and private Storage buckets with path conventions.
- [ ] Image/document type and size validation.

### UI and public data

- [ ] Shop profile editor.
- [x] Bounded private owner service management; publication/booking and wider operations remain excluded.
- [x] Protected private owner staff catalog/assignment forms: browser, responsive/keyboard/contrast, exact retry and affected route/action checks pass; no invitations, delegation, photos or public profiles.
- [x] Private owner hours/closures management locally verified; historical failures retained under the bounded ISS-023 disposition. No public availability or booking capability is implied.
- [ ] Photo upload and cleanup.
- [ ] Active-shop public profile at `/[citySlug]/[shopSlug]`.
- [ ] Public data projection exposes only intended fields.
- [ ] Inactive/pending/suspended shops are not publicly discoverable.

### Sprint 2 tests/gate

- [ ] Shop management authorization tests by membership role.
- [ ] Cross-shop RLS denial tests.
- [ ] Public/private Storage policy tests.
- [ ] File validation tests.
- [ ] Public profile component/E2E tests.
- [ ] Accessibility and responsive review.
- [ ] Database reset, lint, typecheck, tests, and build pass.

## Sprint 3 — Availability and transactional booking

Approved A1–A6 / DEC-074–079 in
[AVAILABILITY_CONTRACT.md](docs/development/AVAILABILITY_CONTRACT.md) restrict
the implementation to a private one-date schedule-fit preview. Its actual
[acceptance status](docs/development/AVAILABILITY.md) is separate from approval.
Resources, add-ons and occupancy remain dependencies of full availability.
All wider customer/booking gates below stay unchecked.

- [x] Approve A1–A6 and detailed private-preview rules before implementation; DEC-074–079.
- [x] Implement and verify the approved private preview with independent UTC/DST,
      tenant/privacy, bounded-work, snapshot-race and browser evidence; no reservation.
      [Isolated acceptance](docs/development/AVAILABILITY.md) includes exact historical
      fold UI mapping, current-browser corroboration, review corrections, all eight
      affected regression suites and owned cleanup. Wider customer gates remain open.

### Executable scheduling specification

- [ ] Define slot request/response contracts.
- [ ] Define blocking appointment statuses.
- [ ] Define total duration from service, add-ons, and buffers.
- [ ] Define shop-local date/time conversion and UTC output.
- [ ] Define spring-forward invalid-time behavior.
- [ ] Define fall-back duplicated-time disambiguation.
- [ ] Define “Any available” deterministic assignment.
- [ ] Define resource quantity allocation.

### Availability implementation

- [ ] Load only active/bookable shop/service/staff records.
- [ ] Intersect shop and staff hours.
- [ ] Exclude closures with true overlap logic.
- [ ] Exclude staff time off with true overlap logic.
- [ ] Exclude blocking appointments with true overlap logic.
- [ ] Enforce required resource capacity for the full interval.
- [ ] Generate 15-minute slots in shop-local time.
- [ ] Return UTC slot boundaries and minimal public data.
- [ ] Keep raw schedules inaccessible to anonymous users.
- [ ] Add safe caching rules that do not imply reservation.

### Transactional booking

- [ ] Add customers, shop customers, appointments, appointment add-ons, and appointment resources.
- [ ] Add server-side booking validation.
- [ ] Require authenticated, verified customer.
- [ ] Check customer/shop/platform blocks.
- [ ] Recheck all availability inside a database transaction/RPC.
- [ ] Lock or otherwise serialize relevant staff/resource allocation.
- [ ] Assign actual staff/resource records transactionally.
- [ ] Insert only after all checks pass.
- [ ] Return stable conflict/error codes without leaking private schedules.
- [ ] Queue booking confirmation notification idempotently.
- [ ] Show the appointment in customer and authorized shop views.
- [ ] Add cancellation rules and audit behavior required for the vertical slice.

### Sprint 3 tests/gate

- [ ] Unit tests for hours, duration, buffers, overlap, closures, time off, staff, and resources.
- [ ] Asia/Beirut timezone round-trip tests.
- [ ] DST spring-forward and fall-back tests.
- [ ] Integration tests for public slot output and private raw tables.
- [ ] Concurrent booking conflict test.
- [ ] Cross-shop appointment isolation tests.
- [ ] Critical E2E: customer books and shop sees appointment.
- [ ] First vertical-slice milestone is demonstrated in staging.

## Sprint 4 — Deposits, subscriptions, and notifications

### Deposits

- [ ] Add shop/service deposit configuration.
- [ ] Add deposit, receipt, and deposit-audit tables/policies.
- [ ] Calculate amount and deadline server-side.
- [ ] Start deposit bookings as `pending_deposit` while holding the slot.
- [ ] Upload one allowed private receipt with validated content/size.
- [ ] Allow customer replacement before confirmation only.
- [ ] Generate short-lived signed URLs for authorized actors.
- [ ] Shop owner/manager confirms or rejects with audit event.
- [ ] Idempotent deadline job cancels expired pending bookings and releases slots.

### Subscription billing

- [ ] Finalize Whish contract and credentials.
- [ ] Add invoices, payment attempts, notifications, history, and fraud signals.
- [ ] Generate monthly/annual invoice and payment link.
- [ ] Verify webhook signature before processing.
- [ ] Enforce webhook idempotency.
- [ ] Update paid period and history transactionally.
- [ ] Implement trial reminders, grace period, past-due, and suspension behavior.
- [ ] Preserve $35 monthly / $357 annual pricing through configurable platform settings.

### Notifications

- [ ] Select email provider and record decision.
- [ ] Verify sending domain.
- [ ] Implement email templates and queue.
- [ ] Implement idempotent dispatcher with retry/error state.
- [ ] Implement booking, reminder, cancellation, deposit, approval, and billing emails.
- [ ] Monitor queue lag and failure rate.

### Sprint 4 tests/gate

- [ ] Receipt bucket access tests.
- [ ] Deposit deadline idempotency tests.
- [ ] Billing lifecycle tests.
- [ ] Whish signature, duplicate, replay, and malformed-payload tests.
- [ ] Notification retry/idempotency tests.
- [ ] Deposit and billing critical E2E flows.

## Sprint 5 — Marketplace completeness and hardening

### Customer/shop/admin capabilities

- [ ] Search and filters.
- [ ] Customer favorites and booking history.
- [ ] Manual/walk-in appointments.
- [ ] Shop customer notes, VIP, blocks, and guarded merges.
- [ ] Reviews, responses, reports, and moderation.
- [ ] Basic shop/admin analytics from trustworthy operational data.
- [ ] Subscription and fraud administration.
- [ ] Searchable audit interface with strict access.

### Security and reliability

- [ ] CSRF protection.
- [ ] CSP and final security headers.
- [ ] Rate limits by risk surface.
- [ ] Turnstile on high-risk forms.
- [ ] Secret rotation and access-review procedure.
- [ ] Sentry with source maps and PII scrubbing.
- [ ] PostHog consent and privacy controls.
- [ ] External uptime monitoring.
- [ ] Job/database/storage capacity alerts.
- [ ] Performance and load tests.
- [ ] Accessibility automated and manual review.
- [ ] Dependency/license/security scan review.

### Backup, legal, deployment

- [ ] Supabase Pro backup configuration reviewed.
- [ ] Encrypted off-site database backup.
- [ ] Private Storage backup.
- [ ] Restore runbook.
- [ ] Successful isolated restore drill.
- [ ] Legal documents approved by qualified counsel.
- [ ] Cookie/data-rights implementation completed.
- [ ] Staging migration and release rehearsal.
- [ ] Production environment and DNS review.
- [ ] Rollback and incident-response rehearsal.
- [ ] Production launch approval.

## Production release gate

- [ ] Every Phase 1 P0/P1 blocker is closed or formally accepted with owner and expiry.
- [ ] All migrations pass clean reset and staging application.
- [ ] Critical RLS, booking, deposit, billing, and auth tests pass.
- [ ] Critical Playwright flows pass against staging.
- [ ] Monitoring, alerting, backup, and restore evidence exists.
- [ ] Secrets are correctly scoped and rotated where required.
- [ ] Legal pages and consent behavior are live.
- [ ] Performance and accessibility targets are acceptable.
- [ ] Rollback procedure is documented and executable.
- [ ] `IMPLEMENTED.md`, `DONE.md`, `REMAINING.md`, and `ISSUES.md` are current.

## Local admin TOTP foundation — 2026-10-13

- [x] Code for existing-login admin entry, provider TOTP setup/challenge and
      minimal access-only landing/API; POST Origin/CSRF and transient private keys.
- [x] Forward migration for no-argument caller state and live TOTP session/factor
      checks; closed admin table; no business/provisioning privileges.
- [x] Offline policy/action tests and guarded acceptance tooling.
- [x] One focused independent review and corrections documented in ADMIN_MFA.md.
- [x] Apply/reset forward migration, catalog privilege tests and live generated types.
- [x] Genuine signup/confirmation/password/TOTP AAL2 and independent sessions.
- [x] Ordinary/shop-owner/metadata denial, revocation and old-token factor removal.
- [x] Provider wrong/expired/reused/cross-user behavior and persisted-state checks.
- [x] Actual browser setup/challenge accessibility, narrow/wide layouts, reload,
      refresh, logout, same-origin CSRF, private output and admin recovery outcome.
- [x] Affected identity/account/onboarding runtime regressions and scoped cleanup.

These bounded local checks passed on fresh owned resources; ISS-021 is resolved.
All 77 runtime hashes match; 34/60/10 baseline resources are preserved and no preview
remains. Admin business powers, D2 recovery/delegation/provisioning, factor
replacement/removal and production remain out of scope. Ordinary recovery still
passes; MFA-account password update is refused with 401/insufficient_aal.


## Integrated booking package — 2026-11-02

- [x] Reconfirm main/HEAD/index/worktree; preserve inherited calendar work, sixteen migrations and dependency pins.
- [x] Independently reproduce the named shared-calendar defect and verify the retained correction: 87 fresh affected units and exact six-artifact/222-input runtime mappings; preserve the historical resource-comparison failure.
- [x] Produce one concrete [BOOKING_SYSTEM_CONTRACT.md](docs/development/BOOKING_SYSTEM_CONTRACT.md), with product alternatives, complete interface/lifecycle/concurrency/privacy design and C01–C22 acceptance; focused independent design review corrections complete.
- [x] Obtain the single B1–B10 product decision bundle; explicit approval is recorded as DEC-080–089.
- [x] Capture fresh reachable-engine ownership baselines and preserve all original resources on completed disposable attempts.
- [x] Recheck the actual engine and bounded database clock sequence after the user's follow-up: same engine reachable, 24 same-connection clock samples increasing; host/container offset separately qualified. Retain the original failure without claiming historical causation or future stability (ISS-024).
- [x] Verify the current 26-table scope correction, maximum-load calculation, all four overflow bounds and historical-load ordinary writer check under unchanged deadlines. Integrated05's later race failure remains incomplete acceptance.
- [x] Preserve original race SQL errors and exact fixture/clock observations; verify unchanged prefix/assertions and qualified component reuse. Integrated06 records eleven fresh race cases and a current same-backend backward clock observation; operator stabilization and remaining live acceptance are required.
- [x] Verify exact reviewed bytes and preconditions, apply the single explicitly approved runtime tick correction, and complete bounded post-checks. Immediate 10000 reverted to 10833; four backward intervals mean readiness failed. All existing workload states remain unchanged; no acceptance rerun or further repair occurred.
- [x] Record the later single approved private-perf attribution attempt and independently verify guarded cleanup/preservation. Strict event-field metadata validation failed before perf collection; no samples, counters, history addition or attribution. The approval is consumed and original failure/package bytes remain retained.
- [x] Prepare and independently review the strict collector correction and focused checks; execute only the separately approved single corrected capture. Preserve its two tick10055 requests, inconclusive tick10833 attribution and cleanup failure.
- [x] Independently review and execute the separately approved cleanup-only command once; verify owned registration absence, full configuration baseline, callbacks/history, retained journal and workloads. Close tracing cleanup without new captures or tools.
- [x] Assess current worktree, contract, available independent environments and all 17 application gates. No usable alternate target was found; existing Docker contexts share the affected engine and the connected cloud project is inactive.
- [x] Prepare and independently review the same-target 90?180-second read-only readiness gate and exact orchestration-only reuse pins; 39 offline readiness cases and 10 affected reuse checks pass. No live readiness result follows.
- [x] Halt the later approved one-PC Maintenance02 window at Studio container exit143 under the exit0 guard; retain all 37 completed command receipts and verify one-shot restoration of Studio/Kong/Apache with recorded workload/configuration preservation. No WSL shutdown, resync or acceptance occurred.
- [x] Verify the installed Studio/REST/pg-meta shutdown paths and service-specific exit criteria; preserve the original failed Studio exit0 check. In the separately approved 2026-11-10 window, accept Kong0/Studio143/REST255 only with their full guards; halt on pg-meta1 and its internal10000ms timeout before stopping PostgreSQL. Verify one-shot restoration and original workload/configuration/persistence preservation.
- [x] Trace the exact installed pg-meta close chain, reproduce the reciprocal-hook wait in an owned network-none container, and verify the minimal hook-removal candidate with pending fictional HTTP work and without instrumentation. Preserve the historical failure and clean up all three owned containers; persistent service unchanged.
- [x] Execute the separately approved one-use local pg-meta activation: retain old timeout/exit1 as failed shutdown under its explicit retirement exception; verify stopped-container candidate hash/ownership/mode, candidate client0/container0, restored health/DB access, original unless-stopped policy and untouched PostgreSQL/workloads. Track patch loss on recreation; no pending command or further stop allowance.
- [x] Execute the separately authorized controlled continuation without replaying completed stops/quit/WSL shutdown: verify the exact alias-only exception, one conditional existing-source resync, one normal Desktop launch and original engine/store/new boot. Preserve failed immediate time and launch-readiness checks. Recheck all stopped workloads, volumes, target configuration and pg-meta patch; Apache is active and preserved.
- [x] Apply the separately approved exact unused-default-bridge ID comparison exception, preserving the original baseline/failure and alias exception. Verify no attached/configured container and unchanged reviewed bridge settings/application networks. Restore PostgreSQL -> same patched pg-meta -> REST -> Studio -> Kong once each; complete startup/identity/health/connectivity/preservation checks, retain Apache without restart and release maintenance caller hold.
- [x] Complete one bounded read-only clock diagnostic while preserving restored services: 150.56 s / 151 pairs, Windows status/configuration/existing-event evidence and primary-documentation review of State Machine 2. Preserve access denials, prior Hold failure and all raw observations; no repair or booking assertions.
- [x] Read the authorized exact timesyncd journal slice, retain boot/monotonic identity and correlate existing component evidence with the original window. Zero slice records; WSL chronyd's actual PHC configuration identified; no writer attribution or justified repair. Preserve the partial root inspection and unresolved debug-shell client separately from completed receipts.
- [ ] Reconcile the owned debug-shell PID13516/owner8904 actual completion before dependent runtime work, without a duplicate command, forced termination or service restart. A proposed bounded realtime-step writer capture requires separate tracing review/approval; no capture package was built or executed.
- [ ] Pass all unchanged 90-180-second same-target disposable-database clock criteria before booking acceptance (ISS-024). Windows now reports 2/Sync and its unchanged parser passes, but the diagnostic finds tick 10126-10128, excessive adjusted-clock rate, five inferred backward wall corrections and two DB elapsed-envelope violations. Persistent-target diagnostic evidence is not formal readiness. No further resync, reset, maintenance cycle, recreation or patch reapplication.
- [ ] Finish acceptance of the implemented resource/add-on catalogs and operational/customer/publication prerequisites.
- [ ] Finish acceptance of implemented truthful bookable availability, transactional booking, appointment/deposit/asset/notification lifecycles and all relevant writer protocols.
- [ ] Complete independent implementation review, all C01–C22 checks, real customer-books/owner-sees browser acceptance, affected regressions and owned-resource cleanup.
- [ ] Finalize the single [BOOKING_SYSTEM.md](docs/development/BOOKING_SYSTEM.md) acceptance report with final source hashes, inventory, limitations and Git state; current report records implementation and incomplete runtime acceptance.
