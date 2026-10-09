# REMAINING.md — Prioritized Work

This file lists unfinished work in dependency order. Remove or move items only when `IMPLEMENTED.md` and `DONE.md` have been updated with evidence.

## P0 — Repository and local foundation

The scoped Sprint 0.2 local foundation is verified; the wider Sprint 0 gate
remains incomplete. `ISS-018` requires separately authorized operator maintenance
of the shared Docker installation. Do not upgrade/restart it or modify unrelated
workloads in this sprint. Persistent-project database resets remain prohibited;
the separately authorized disposable identity reconstruction is verified.

`ISS-017` remains open after compatible repairs:
the production audit has zero findings, but the full audit has 7 high and
2 moderate entries from braces and postcss-selector-parser. Decide on upstream
fixes or a separately scoped Tailwind/tooling major migration; do not apply npm's
ESLint-config downgrade or override incompatible parser majors. Reevaluate the
Next `15.5.27`-scoped PostCSS override when upstream patches its dependency.
`ISS-016` also remains open: six top-level / seven total optional entries are
flagged extraneous after the Sharp update. Classification is not a safety claim.

1. Add startup environment validation when the first runtime configuration is
   consumed.
2. Configure shadcn/ui and add accessible base components only when the first
   product UI needs them.
3. Address the remaining dependency findings and shared-host maintenance through
   their separately scoped decisions (`ISS-016`, `ISS-017`, `ISS-018`).
4. Configure the installed Testing Library, MSW, and Playwright packages; add
   integration/E2E scripts and their first scoped tests when those boundaries
   are introduced. Dependency installation is already complete.
5. Add CI for clean install, formatting, lint, typecheck, tests, and build.
6. Add dependency and secret scanning suitable for GitHub.

## P0 — Database and authorization foundation

The documentation review and bounded identity/database slice are complete;
the broader implementation gates remain open.
See [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md)
and ISS-019. The separately authorized Sprint 0.2 local checkpoint is `342e3fb`;
its former pending-checkpoint item has been removed from unfinished work.

1. Separately scope browser session/cookie handling, token expiry/refresh/
   revocation/rotation, OAuth and genuine MFA acceptance. Local public signup,
   confirmation, password login and identity PostgREST permissions now pass;
   business verified-email and tenant authorization remain pending. See
   [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md).
   Address the observed pinned-image role-syntax crash through separately scoped
   platform maintenance (ISS-020); its verified migration workaround is not a
   platform fix.
2. Resolve review D1 before shop schema, and D2–D6 before their named feature
   gates. Proposals are not amendments to `DECISIONS.md`.
3. Implement ordered, applied-once migrations by slice with RLS and explicit
   privileges at table creation; hardened helper ownership/execution grants;
   tenant-consistent relationships and field-level mutation/read contracts.
4. Apply canonical `city_slug` / `(city_slug, slug)`, final auth scope, private
   schedules, verified email and admin MFA; do not copy superseded examples.
5. Add positive/negative actor, field and cross-shop tests, then actual independent-
   connection concurrency tests for booking. Resolve ISS-005/006/007 with evidence.
6. Extend generated types and isolated migration/permission acceptance for each
   later slice. Identity-only reconstruction/types are verified; do not reset or
   migrate the persistent project without new scope. Keep optional fixtures
   separate from production schema migrations.

## P0 — First vertical slice

1. Customer and shop-owner email/password signup and Google OAuth.
2. Verified-email enforcement.
3. Shop creation with owner membership and 30-day trial.
4. Shop onboarding submission.
5. TOTP-protected admin access.
6. Admin approval/rejection with audit logging.
7. Shop category, service, staff, and hours setup.
8. Public active-shop profile at `/[citySlug]/[shopSlug]`.
9. Private availability endpoint using timezone-aware overlap logic.
10. Transactional booking RPC/action with concurrency protection.
11. Customer booking confirmation.
12. Shop appointment dashboard with tenant isolation.
13. Critical vertical-slice E2E test.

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
