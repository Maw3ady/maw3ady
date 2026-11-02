# REMAINING.md — Prioritized Work

This file lists unfinished work in dependency order. Remove or move items only when `IMPLEMENTED.md` and `DONE.md` have been updated with evidence.

## P0 — Repository and local foundation

The scoped Sprint 0.2 local foundation is verified; the wider Sprint 0 gate
remains incomplete. `ISS-018` requires separately authorized operator maintenance
of the shared Docker installation. Do not upgrade/restart it or modify unrelated
workloads in this sprint. Persistent-project database resets remain prohibited;
the separately authorized disposable identity reconstruction is verified.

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

1. Extend validated server-only account configuration for explicitly authorized
   staging/production use; local account configuration is implemented.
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
5. Add positive/negative actor, field and cross-shop tests, then actual independent-
   connection concurrency tests for booking. Resolve ISS-005/006/007 with evidence.
6. Extend generated types and isolated migration/permission acceptance for each
   later slice. Identity and bounded onboarding reconstruction/types are verified; do not reset or
   migrate the persistent project without new scope. Keep optional fixtures
   separate from production schema migrations.

## P0 — First vertical slice

1. Google OAuth and customer/shop-owner context creation; generic email/password
   accounts are complete locally and create no business membership.
2. Verified-email enforcement at booking and future operational shop boundaries;
   account and bounded onboarding reads/actions already verify current identity.
3. Complete real-catalog acceptance for shop creation, owner membership and the
   30-day trial; fictional mechanics evidence does not approve real locations.
4. Establish reviewed immutable geography publications and production controls;
   local fictional-catalog mechanics are verified in SHOP_ONBOARDING.md.
5. D2 real administrator provisioning, sensitive MFA recovery and production access acceptance (local TOTP access is verified).
6. Private shop profile/contact/category editing with explicit entitlement and
   lifecycle contracts. Private staff schedules/time off now have
   [isolated acceptance](docs/development/OWNER_STAFF_SCHEDULES.md), separate from
   catalog eligibility and future availability. Billing/renewal, public profiles,
   real geography and production still require their own bounded work and approvals.
7. Public active-shop profile at `/[citySlug]/[shopSlug]`.
8. Complete full customer availability after its missing prerequisites and policy
   approvals. The [private preview](docs/development/AVAILABILITY.md) is now locally
   verified under A1–A6 / DEC-074–079; resources/add-ons/appointment occupancy remain
   explicitly unevaluated in that restricted slice. Full availability still needs
   those prerequisites or a separately approved and enforceable restricted booking
   domain, operational/customer eligibility, occupancy statuses and notice/horizon
   decisions. A preview cannot certify a resource-free or bookable service.
9. Transactional booking RPC/action with concurrency protection, current
   operational/customer eligibility and all supported occupancy/resource/add-on
   rechecks. A schedule-fit preview reserves nothing and cannot satisfy this gate.
10. Customer booking confirmation.
11. Shop appointment dashboard with tenant isolation.
12. Critical vertical-slice E2E test.

## P1 — Phase 1 marketplace completeness

- Search by category, region, city, neighborhood, text, verified status, and distance where configured.
- Public shop photos, service menus, staff profiles, hours, and published reviews.
- Customer account, upcoming/past bookings, favorites, cancellation/rebooking.
- Manual/walk-in appointment creation.
- Shop customers, notes, VIP flags, blocking, and guarded merge flow.
- Add-ons and resource requirements/allocation.
- Reviews, responses, moderation, and reporting.
- Basic dashboard and admin analytics.

## P1 — Deposits and billing

- Per-shop/per-service deposit settings.
- Deposit reference and deadline calculation.
- Private receipt upload with client and server validation.
- Signed receipt access for authorized customer/shop/admin actors.
- Shop deposit confirmation/rejection and immutable audit history.
- Idempotent deadline cancellation job.
- Whish merchant onboarding and sandbox credentials.
- Monthly/annual invoice creation and payment links.
- Verified, idempotent Whish webhook.
- Trial, grace period, past-due, suspension, and renewal lifecycle.

## P1 — Notifications and integrations

- Transactional email provider and verified sending domain.
- Email templates for verification, booking, reminder, cancellation, deposit, and billing events.
- Notification queue and idempotent dispatcher.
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
