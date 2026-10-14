# DECISIONS.md — Canonical Implementation Decisions

**Baseline date:** 2026-07-28  
**Status:** Active  
**Primary source:** `docs/reference/00_Development_Readiness_And_Conflict_Resolution.md`

This file gives Codex a compact list of durable decisions. Add new decisions at the end. To change one, mark it superseded and add a replacement; do not erase decision history.

| ID | Decision | Status | Source/rationale |
|---|---|---|---|
| DEC-001 | The canonical product name is **Maw3ady**. Legacy `Mawaedi` text is not used in new implementation. | Locked | Readiness §§2–4 |
| DEC-002 | Production is `maw3ady.com`; staging is `staging.maw3ady.com`; local is `localhost:3000`. | Locked | Readiness §3 |
| DEC-003 | Use one Next.js 15 App Router application with strict TypeScript. | Locked | Readiness §28; frontend architecture |
| DEC-004 | Use Supabase for PostgreSQL, Auth, RLS, Storage, Realtime, RPCs, Edge Functions, and scheduled database work. | Locked | Supabase setup and architecture sources |
| DEC-005 | Use Vercel for the Next.js application and previews, with compute in Frankfurt where supported. | Locked | Deployment source |
| DEC-006 | Use GitHub for source control, pull requests, CI, migration history, and releases. | Locked | Deployment/testing sources |
| DEC-007 | Use Node.js 20.x and npm unless an explicit later decision changes package management before scaffolding. | Active | Deployment examples consistently use npm and Node 20 |
| DEC-008 | Phase 1 auth is email/password and Google OAuth with secure Supabase sessions. | Locked | Readiness §5 |
| DEC-009 | Email verification is required before a customer's first booking and full shop-dashboard access. | Locked | Readiness §6 |
| DEC-010 | Administrators require verified email and TOTP MFA. | Locked | Readiness §§5–6 |
| DEC-011 | User capabilities are derived from `customers`, `shop_members`, and `admin_users`; one auth user may have multiple contexts. | Locked | Readiness §7 |
| DEC-012 | Phase 1 public shop routes use `/[citySlug]/[shopSlug]`; shop uniqueness is `(city_slug, slug)`. | Locked | Readiness §§8–9 |
| DEC-013 | Store all timestamps in UTC and calculate business rules in the shop timezone; default `Asia/Beirut`. | Locked | Readiness §14 |
| DEC-014 | Default availability slot interval is 15 minutes. | Locked | Readiness §15 |
| DEC-015 | Every time conflict uses `existing.start < requested.end AND existing.end > requested.start`. | Locked | Readiness §§12–13, 17 |
| DEC-016 | “Any available” is represented by a null requested staff ID; assign a real eligible staff member transactionally. | Locked | Readiness §16 |
| DEC-017 | Public availability never exposes raw appointments, staff hours, staff time off, resource unavailability, or appointment resources. | Locked | Readiness §§18–19 |
| DEC-018 | Booking creation uses a transaction or transactional RPC and repeats every availability and authorization check. | Locked | Readiness §§22–23 |
| DEC-019 | Deposit-required appointments begin `pending_deposit` and hold the slot; other bookings begin `confirmed`. | Locked | Readiness §24 |
| DEC-020 | Customer service payments and deposits are offline in Phase 1. | Locked | Readiness §25 |
| DEC-021 | Whish payment links are used for shop subscription invoices, with no automatic recurrence in Phase 1. | Locked | Readiness §§25–26 |
| DEC-022 | Trial is 30 days; subscription pricing is $35 monthly or $357 annually. | Locked | Vision/revenue model |
| DEC-023 | Phase 1 UI is English-only, with externalized strings and logical CSS properties for future Arabic RTL and French. | Locked | Readiness §29 |
| DEC-024 | Brand palette is `#204a43`, `#76957e`, `#ba3531`, and `#e0ab93`; style is “modern editorial meets Levantine warmth.” | Locked | Readiness §30; design sources |
| DEC-025 | Public images are limited to JPEG/PNG/WebP; receipt and verification rules follow the readiness addendum. | Locked | Readiness §31 |
| DEC-026 | Migrations are ordered, clean-reset safe, and applied once per tracked environment. | Locked | Readiness §§10–11 |
| DEC-027 | Every schema change must pass local `supabase db reset`; staging is verified before production. | Locked | Readiness §10 |
| DEC-028 | Testing prioritizes availability, booking, timezone/DST, RLS, deposits, subscription lifecycle, file validation, and webhook idempotency. | Locked | Readiness §33; testing strategy |
| DEC-029 | Monitoring and backup are launch requirements, not post-launch enhancements. | Locked | Readiness §§34–35 |
| DEC-030 | The first implementation milestone is the shop-onboard → admin-approve → customer-book → shop-see loop. | Locked | Readiness §39 |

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
- **DEC-035 (Active):** The initial owner dashboard is pending-only and read-only,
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
