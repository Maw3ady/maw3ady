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
