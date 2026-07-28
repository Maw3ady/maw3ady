# REMAINING.md — Prioritized Work

This file lists unfinished work in dependency order. Remove or move items only when `IMPLEMENTED.md` and `DONE.md` have been updated with evidence.

## P0 — Repository and local foundation

1. Add startup environment validation when the first runtime configuration is
   consumed.
2. Configure shadcn/ui and add accessible base components only when the first
   product UI needs them.
3. Initialize local Supabase and commit `supabase/config.toml`.
4. Add Testing Library, MSW, Playwright, integration/E2E scripts, and their
   first scoped tests as the related application boundaries are introduced.
5. Add CI for clean install, formatting, lint, typecheck, tests, and build.
6. Add dependency and secret scanning suitable for GitHub.
7. Review and stage the untracked baseline, then make the first clean commit
   only after the user explicitly requests it and all required checks pass.

## P0 — Database and authorization foundation

1. Convert the complete schema design into ordered Supabase migrations.
2. Apply canonical corrections: Maw3ady naming, `city_slug`, `(city_slug, slug)`, final auth scope, and scheduling privacy.
3. Add extensions, schemas, enums, core tables, indexes, constraints, functions, triggers, and deterministic seed data.
4. Add RLS to every exposed table before application access.
5. Build positive and negative RLS integration tests for customer, shop member, owner/manager, admin, anonymous, and cross-shop actors.
6. Generate database TypeScript types.
7. Prove a complete `supabase db reset` from zero.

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
