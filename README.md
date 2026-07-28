# Maw3ady

**Maw3ady** is Lebanon's booking marketplace and shop-management SaaS for personal-care services. Customers discover shops and book appointments; shops manage services, staff, schedules, deposits, customers, and appointments; Maw3ady administrators approve shops, oversee subscriptions, handle fraud and disputes, and audit sensitive operations.

> Canonical implementation name: **Maw3ady**. `Mawaedi` appears only in historical source documents.

## Current status

This repository is at the **development-governance baseline**. The product and technical source documents have been consolidated into Codex operating instructions, decisions, structure, issue, and implementation trackers.

No application feature, database migration, authentication flow, Supabase environment, or Vercel deployment should be considered implemented until it appears in `IMPLEMENTED.md` with test evidence.

## Phase 1 goal

The first release focuses on the complete marketplace loop:

> A shop can onboard, an administrator can approve it, a customer can book an appointment, and the shop can see that appointment.

Phase 1 then adds service/staff management, deposits and receipt review, Whish subscription billing, transactional email, dashboards, audit logging, monitoring, backup, and production hardening.

## Canonical stack

- Next.js 15 App Router
- TypeScript in strict mode
- Tailwind CSS and shadcn/ui
- React Hook Form and Zod
- TanStack Query; Zustand only when local client state justifies it
- date-fns and date-fns-tz
- Supabase PostgreSQL, Auth, RLS, Storage, Realtime, RPCs, Edge Functions, and pg_cron
- Vercel hosting and preview deployments
- GitHub source control, pull requests, CI, and release history
- Vitest, Testing Library, local Supabase integration tests, MSW, and Playwright
- Resend or Postmark for transactional email
- Whish Money payment links for shop subscription billing
- Google Maps Platform
- Sentry, PostHog, Vercel Analytics, and external uptime monitoring

## Core product rules

- One authenticated person may be a customer, a member of several shops, and an administrator through separate records.
- Every exposed table uses Row Level Security.
- Raw staff schedules and appointments are not public availability data.
- Timestamps are stored in UTC; scheduling logic runs in the shop timezone, defaulting to `Asia/Beirut`.
- Booking creation is transactional and repeats all availability checks.
- Customer service payments and deposits remain offline in Phase 1.
- Whish is used for shop subscription invoices, not customer deposit processing.
- Phase 1 UI is English-only but prepared for Arabic RTL and French later.

## Documentation map

Start with:

1. `AGENTS.md` — agent operating rules
2. `docs/reference/00_Development_Readiness_And_Conflict_Resolution.md` — canonical conflict resolution
3. `DECISIONS.md` — locked implementation decisions
4. `IMPLEMENTED.md` — current product capabilities
5. `REMAINING.md` — prioritized work
6. `ISSUES.md` — active blockers and risks
7. `IMPLEMENTATION_CHECKLIST.md` — granular delivery checklist
8. `STRUCTURE.md` — intended and current repository structure
9. `SOURCE_MAP.md` — guide to the original source documents
10. `FIRST_CODEX_PROMPT.md` — bounded first terminal task for Codex

## Planned environments

| Environment | Application | Supabase | Purpose |
|---|---|---|---|
| Local | `http://localhost:3000` | Local Supabase CLI stack | Development and integration tests |
| Preview | Vercel preview URL | Staging project with isolated test data where safe | Pull-request review |
| Staging | `https://staging.maw3ady.com` | `maw3ady-staging` | Release validation |
| Production | `https://maw3ady.com` | `maw3ady-production` | Live service |

Preview environments must never use production secrets or production data.

## Expected local workflow after Sprint 0

Prerequisites:

- Git
- Node.js 20.x
- npm
- Docker Desktop or another Docker-compatible runtime
- Supabase CLI

Expected commands after the application is scaffolded:

```bash
npm install
supabase start
cp .env.example .env.local
supabase db reset
npm run dev
```

Expected validation:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run build
npm run test:e2e
```

The exact scripts must be created and verified during Sprint 0. Until then, this section documents the intended interface rather than claiming the commands already exist.

## Contribution workflow

- Work from a narrow issue or checklist item.
- Protect data access before adding UI convenience.
- Add tests with behavior.
- Run the relevant gates.
- Update trackers to match reality.
- Use pull requests and staging before production.
- Do not commit or push secrets or real personal data.

See `AGENTS.md` for the full Codex contract.
