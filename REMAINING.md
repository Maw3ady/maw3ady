# REMAINING.md — Prioritized Work

**2026-11-13 hosted booking:** The authorized isolated run is closed and its
temporary project was deleted after sanitized evidence retention. The persistent
project is protected. The [hosted booking report](docs/development/HOSTED_BOOKING_ACCEPTANCE.md)
records 15 passed, 10 partial, two failed and one unrun email lane. Actual email
delivery, managed HTTP deadline failures and staging remain open. Fresh 21-file
reconstruction/types/privileges and corrected genuine fixtures subsequently passed
on the approved 369d7a3 target; both scoped HTTP diagnostics failed and its exact
project was deleted within deadline. The integrated milestone is incomplete. Historical Docker/WSL
maintenance and clock findings remain separate and were not resumed.

This file lists unfinished work in dependency order. Remove or move items only when `IMPLEMENTED.md` and `DONE.md` have been updated with evidence.

## P0 — Repository and local foundation

The scoped Sprint 0.2 local foundation is verified; the wider Sprint 0 gate
remains incomplete. `ISS-018` requires separately authorized operator maintenance
of the shared Docker installation. Do not upgrade/restart it or modify unrelated
workloads in this sprint. Persistent-project database resets remain prohibited;
the separately authorized disposable identity reconstruction is verified.

Resolve the [calendar-review preservation discrepancy](docs/development/CALENDAR_HOST_TIMEZONE_REVIEW.md):
ERP Redis/Postgres stopped unexpectedly during Runtime04, as confirmed by the
user; attribution remains unestablished.
The calendar behavior and all 44 application groups pass and owned cleanup is
verified, but the overall command's failed resource comparison must retain its
qualification until disposition. Leave the unrelated workloads untouched.

`ISS-017` remains open after compatible repairs:
the 2026-10-22 production audit has zero findings, but the full audit has 8 high
and 4 moderate development entries, including braces, postcss-selector-parser
and Vitest mocker. The two approved hours dependencies introduce no affected
entries or unrelated lock changes. Decide on upstream
fixes or a separately scoped Tailwind/tooling major migration; do not apply npm's
ESLint-config downgrade or override incompatible parser majors. Reevaluate the
Next `15.5.27`-scoped PostCSS override when upstream patches its dependency.
`ISS-016` also remains open: six top-level / seven total optional entries are
flagged extraneous after the Sharp update. Classification is not a safety claim.

1. Validate release-specific HTTPS origins and secrets in isolated staging;
   explicit loopback development against hosted Supabase is implemented and checked.
2. Configure shadcn/ui and extend shared components when later product screens
   need them; the current accessible account forms/shell are verified.
3. Address the remaining dependency findings and shared-host maintenance through
   their separately scoped decisions (`ISS-016`, `ISS-017`, `ISS-018`).
4. Configure Testing Library/MSW where later boundaries need them and consider
   npm aliases for the existing standalone SQL/API/browser harness commands.
   The first genuine local Playwright account suite is implemented and verified.
5. Add CI for clean install, formatting, lint, typecheck, tests, and build.
6. Add dependency and secret scanning suitable for GitHub.

## P0 — Database and authorization foundation

The documentation review and bounded identity/database slice are complete;
the broader implementation gates remain open.
See [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md)
and ISS-019. The separately authorized Sprint 0.2 local checkpoint is `342e3fb`;
its former pending-checkpoint item has been removed from unfinished work.

1. Scope the remaining token lifecycle/race/reuse cases, distributed session/rate/
   recovery state, Google OAuth and production MFA acceptance. Local browser signup,
   confirmation, password login/reset, profile editing, refresh and current-session
   logout now pass. Verified pending-shop ownership is also proven locally;
   broader business verification and tenant roles remain pending.
   See [ACCOUNT_AUTH.md](docs/development/ACCOUNT_AUTH.md).
   Address the observed pinned-image role-syntax crash through separately scoped
   platform maintenance (ISS-020); its verified migration workaround is not a
   platform fix.
2. Complete D1's real-data gates: approve the dataset and reviewed nationwide
   locality/parent/URL manifest and maintenance owner. Nullable neighborhoods,
   three committed creations per rolling 24 hours and fictional-only isolated
   implementation are approved in DEC-036 through DEC-038. Review the reproducible
   [unapproved geography candidate](docs/development/GEOGRAPHY_DATA_DECISION.md),
   reconciliation: 2,030 evidence-supported mapping proposals, 1,692 unresolved
   regions, 224 duplicate slug groups and 402 unknown subdivision parents.
   Approve or reject explicit source dispositions, URL choices and crosswalks;
   tooling has approved no records. Obtain independent locality coverage evidence,
   documented parent relationships and authorized maintenance ownership. Separate
   stable locality identity from immutable versioned publications before adopting
   or revising real catalogs; no complete locality inventory is certified.
   See [onboarding acceptance status](docs/development/SHOP_ONBOARDING.md).
   D2 through D6 remain gates for their later features.
3. Implement ordered, applied-once migrations by slice with RLS and explicit
   privileges at table creation; hardened helper ownership/execution grants;
   tenant-consistent relationships and field-level mutation/read contracts.
4. Apply canonical `city_slug` / `(city_slug, slug)`, final auth scope and private
   schedules to later slices; preserve verified local email/TOTP boundaries and
   do not copy superseded examples.
5. Close the remaining managed HTTP deadline and email-dependent acceptance
   gaps under ISS-025. Isolated actor/field/cross-shop denials, literal DST cases
   and the 60-case observed booking concurrency matrix now have current evidence
   in the [hosted report](docs/development/HOSTED_BOOKING_ACCEPTANCE.md).
6. Extend generated types and isolated migration/permission acceptance for each
   later slice. Identity and bounded onboarding reconstruction/types are verified; do not reset or
   migrate the persistent project without new scope. Keep optional fixtures
   separate from production schema migrations.

## P0 — First vertical slice

1. Google OAuth and customer/shop-owner context creation; generic email/password
   accounts are complete locally and create no business membership.
2. Complete provider-dependent signup, confirmation and recovery acceptance for
   the implemented verified-email booking and operational boundaries. Genuine
   preconfirmed sessions do not prove email delivery.
3. Complete real-catalog acceptance for shop creation, owner membership and the
   30-day trial; fictional mechanics evidence does not approve real locations.
4. Establish reviewed immutable geography publications and production controls;
   local fictional-catalog mechanics are verified in SHOP_ONBOARDING.md.
5. D2 real administrator provisioning, sensitive MFA recovery and production access acceptance (local TOTP access is verified).
6. Private shop profile/contact/category editing with explicit entitlement and
   lifecycle contracts. Private staff schedules/time off now have
   [isolated acceptance](docs/development/OWNER_STAFF_SCHEDULES.md), separate from
   catalog eligibility and integrated booking acceptance. Billing/renewal,
   real geography and production still require their own bounded work and approvals.
7. Resolve the unchanged managed booking read/mutation and hours lock-timeout
   failures and provider-dependent email acceptance before claiming full
   integrated acceptance. Fresh 21-file reconstruction now passes on the frozen
   1a21647 inputs; the corrected fixture prerequisite subsequently passed on 369d7a3, while both
   scoped HTTP diagnostics failed. The [B1–B10/C01–C22 ledger](docs/development/HOSTED_BOOKING_ACCEPTANCE.md)
   records passed components, failed gates and pending checks.
   The older private schedule-fit preview remains a separate, narrower result.
8. Demonstrate the complete first vertical slice in separately authorized staging
   after its acceptance and delivery gaps are closed.

## P1 — Phase 1 marketplace completeness

- Search by category, region, city, neighborhood, text, verified status, and distance where configured.
- Public shop photos, service menus, staff profiles, hours, and published reviews.
- Favorites and any wider rebooking experience beyond the implemented appointment
  views, cancellation and rescheduling contract.
- Manual/walk-in appointment creation.
- Shop customers, notes, VIP flags, blocking, and guarded merge flow.
- Close the remaining integrated acceptance gaps for implemented add-ons and
  resource requirements/allocation before a release-readiness claim.
- Reviews, responses, moderation, and reporting.
- Basic dashboard and admin analytics.

## P1 — Deposits and billing

- Complete integrated acceptance and staging rollout for the implemented deposit
  configuration, private receipt lifecycle, current actor access, owner-only
  offline confirmation/refund recording and idempotent deadline cancellation.
  Fifteen dedicated hosted receipt groups pass; the complete milestone remains open.
- Whish merchant onboarding and sandbox credentials.
- Monthly/annual invoice creation and payment links.
- Verified, idempotent Whish webhook.
- Trial, grace period, past-due, suspension, and renewal lifecycle.

## P1 — Notifications and integrations

- Transactional email provider and verified sending domain.
- Email templates for verification, booking, reminder, cancellation, deposit, and billing events.
- Complete operational rollout and monitoring for the implemented in-app
  notification queue and idempotent dispatcher. Four unattended hosted scheduler
  groups pass; real email transport remains separate.
- Google Maps key restrictions, geocoding, and map display.
- Sentry, PostHog, and structured server logging without PII.
- Rate limiting and Turnstile for high-risk forms/endpoints.

## P1 — Release hardening

- Security headers and CSP.
- CSRF protection for mutations.
- File-type/content validation and malware-risk handling policy.
- Accessibility tests and keyboard/screen-reader review.
- Performance testing for search, shop profile, and availability.
- Backup jobs, encryption, retention, monitoring, and a successful restore drill.
- Staging deployment, migration rehearsal, smoke tests, and rollback rehearsal.
- Legal review and final publication of required policies/agreements.
- Production readiness review and launch checklist.

## P2 — Explicitly deferred

- Phone OTP (Phase 1.5)
- Arabic RTL UI and French UI
- SMS and WhatsApp reminders
- Predictive/comparative analytics
- Native mobile apps
- Loyalty, gift cards, packages, and marketing automation
- Multi-branch chain management

## Permanently out of current scope

- Online customer deposit processing
- Product sales/e-commerce
- Tattoo shops

## Admin gates after local access acceptance

The bounded local admin access foundation and affected runtime regressions pass;
ISS-021 is resolved. See [ADMIN_MFA.md](docs/development/ADMIN_MFA.md). Remaining
work requires separate scope/decisions: D2 delegated authority, real provisioning,
sensitive MFA-account recovery, factor replacement/removal, recovery codes, lost
devices, break-glass access, distributed rate limiting and production acceptance.
The provider's 401/insufficient_aal password-update refusal is not bypassed.

Further business admin features, catalog adoption and nationwide completeness
remain unapproved. P1–P7 local review/approval and read-only owner outcomes are
verified in [SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md); that completed
bounded work is removed from unfinished implementation above. Approval grants no
publication or wider operational authority. DEC-047–052 separately permit the
verified private owner-service slice; DEC-053–059 authorize the hours/closures
implementation now awaiting complete fresh acceptance. G1 and ISS-016–020 stay open.

## Integrated booking work package — hosted acceptance, 2026-11-13

Complete the approved B1–B10 package under
[BOOKING_SYSTEM_CONTRACT.md](docs/development/BOOKING_SYSTEM_CONTRACT.md).
The [hosted acceptance report](docs/development/HOSTED_BOOKING_ACCEPTANCE.md)
distinguishes source-bound passed components, failed gates and pending delivery.

1. Resolve the demonstrated managed booking read/mutation and hours lock-timeout
   failures without changing response, deadline, atomicity or concurrency rules.
   Preserve API39's503/PGRST002 and TimeoutError23 under its configured30-second
   watchdog (elapsed unrecorded), plus hours65's generic transport/body failure
   under its15-second watchdog (cause discarded). Their passed components remain
   separate. Review the [provider package and bounded hosted proposal](docs/development/MANAGED_HTTP_DEADLINES.md)
   before authorizing any new target. Offline diagnostics do not resolve these
   managed failures or prove terminal no-write/backend drain.
   The reviewed diagnostic-only adapter permits independent reconstruction/types/
   privileges/read diagnostics first and one selected booking mutation last;
   its result always ends the attempt. Hours65 and full acceptance are outside
   that run. Its approved one-project attempt stopped before database work:
   provisioner `KeyError`, then reconciled provider creation metadata failed the
   frozen approval-time guard (`ERR_ASSERTION`). The exact project was deleted;
   the single approval is consumed. Offline [setup corrections](docs/development/HOSTED_PROJECT_SETUP.md)
   address the documented POST/GET mismatch and prepare direct-request ownership
   without inferring ordering from provider/workstation timestamps. Its subsequent
   approved 1a21647 execution passed reconstruction/types/privileges/readiness, then
   failed ordinary fixture shop creation with HTTP503/PT503. Both diagnostic gates
   were unrun and its exact target was deleted. The corrected fixture setup then
   passed in the separately approved 369d7a3 attempt, whose read and mutation
   diagnostics failed again; its exact target is also deleted. Review the updated
   provider-support package for correlated request/deadline/completion evidence;
   any further paid attempt requires a new concrete proposal and approval.
   See the [fixture review](docs/development/HOSTED_FIXTURE_SETUP.md).
   No replacement or automatic replay is authorized. Explaining the historical timestamp
   still needs provider evidence, but is not the ownership prerequisite. Provider
   drain must precede fault removal/recovery/terminal no-write claims, not the
   independent checks. The support package is ready but has not been sent.
2. Scope staging migration rehearsal separately. Fresh 21-file reconstruction,
   generated schema types and receipt privileges now pass for the unchanged
   1a21647 inputs; future reuse must state source/provider applicability. This is
   neither a local Docker reset nor persistent/staging deployment. No replacement
   project is authorized by the consumed execution approval.
3. Configure an authorized email provider and verify signup, confirmation,
   recovery and delivery in separately authorized work. Preconfirmed fixtures
   and genuine password/TOTP sessions do not satisfy email acceptance.
4. Separately authorize application of migration21 to the protected persistent
   project when appropriate. Read-only provider verification on2026-11-13 finds
   only20 migrations and no effective receipt-role validator grant. It was tested
   only on the deleted temporary target; this task does not apply it persistently.

Persistent project `jaqeqcybxbknzmnlvfhu` is protected. No replacement project,
approval extension or Docker/WSL maintenance is authorized. The temporary target
was deleted after retention; it cannot be reused for future work. Historical local
clock and maintenance findings remain in ISS-024 and
[BOOKING_SYSTEM.md](docs/development/BOOKING_SYSTEM.md); they do not authorize or
require reopening maintenance during hosted acceptance. Staging deployment, production,
real geography and the wider release gates remain separate unfinished work.
