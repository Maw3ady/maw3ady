# Maw3ady

**Maw3ady** is Lebanon's booking marketplace and shop-management SaaS for personal-care services. Customers discover shops and book appointments; shops manage services, staff, schedules, deposits, customers, and appointments; Maw3ady administrators approve shops, oversee subscriptions, handle fraud and disputes, and audit sensitive operations.

> Canonical implementation name: **Maw3ady**. `Mawaedi` appears only in historical source documents.

## Current status

**Sprint 0.1 is implemented and committed** as `65db96c`: a minimal Next.js 15
application, health route, and development tooling. Sprint 0.2 dependency
recovery and verified local Supabase runtime are recorded in
[the recovery report](docs/development/SPRINT_0_2_RECOVERY.md). The local foundation
passes startup, loopback, endpoint, and volume-preserving stop/start checks;
`ISS-015` is resolved. This does not complete the broader Sprint 0 release gate.
Targeted dependency remediation patches Next.js to `15.5.27`. Fresh application
checks and the production dependency audit pass; the full audit still reports
7 high and 2 moderate entries from 2 advisories (`ISS-017` remains open).
Successful application checks do not establish dependency safety.

The identity foundation and local Auth/API checkpoint are committed. The local
email/password account milestone now adds genuine browser signup/confirmation,
login/logout, password recovery/reset and permitted profile editing. See
[account evidence and preview commands](docs/development/ACCOUNT_AUTH.md).
This creates no business membership and is not production authorization.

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
10. `docs/development/SPRINT_0_2_RECOVERY.md` — recovery and runtime verification evidence
11. `docs/development/LOCAL_SUPABASE.md` — isolated local start/status/stop runbook

## Planned environments

| Environment | Application | Supabase | Purpose |
|---|---|---|---|
| Local | `http://localhost:3000` | Local Supabase CLI stack | Development and integration tests |
| Preview | Vercel preview URL | Staging project with isolated test data where safe | Pull-request review |
| Staging | `https://staging.maw3ady.com` | `maw3ady-staging` | Release validation |
| Production | `https://maw3ady.com` | `maw3ady-production` | Live service |

Preview environments must never use production secrets or production data.

## Verified application workflow

Prerequisites:

- Git
- Node.js 20.x
- npm 10 (the recorded toolchain uses Node `20.20.2` and npm `10.9.2`)

Run in Windows PowerShell from the repository root with that toolchain:

```powershell
npm.cmd ci --no-audit --no-fund
npm.cmd run dev
```

Existing validation scripts:

```powershell
npm.cmd run format:check
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
```

The public home/health routes and production build need no credentials or running
database. Account routes require validated server-only runtime configuration;
the isolated preview supplies it without dotenv files. Preserve existing local
environment files. `.env.example` contains placeholders only.

For signup, email confirmation, login, password recovery and account editing,
follow [the account runbook](docs/development/ACCOUNT_AUTH.md). After building:

```powershell
node scripts/test-identity-db.mjs app-preview
```

Use the printed application and local mailbox URLs. After readiness, Ctrl+C
cleans up this owned preview. `app-stop <printed-project-id>` is the guarded
second-terminal alternative. Automated browser and SQL/API checks use `app-all`
and `all` respectively; both create separate disposable targets and clean up.
Do not point these flows at the persistent SQL-free Supabase project.

The narrower shop-onboarding mechanics use a separate disposable target and
clearly fictional geography. See [SHOP_ONBOARDING.md](docs/development/SHOP_ONBOARDING.md)
for reconstruction, generated types and Auth/browser acceptance commands. Normal
onboarding fails closed without reviewed catalog data; the unapproved geography
candidate is never imported. A pending application grants no operational dashboard
or admin approval capability.

## Local Supabase status

The project-local Supabase CLI is pinned to `2.110.0`. Use
`.\node_modules\.bin\supabase.cmd --version` to check it. The older reference
guide's global npm installation example is superseded by the current official
project-local installation guidance linked in the recovery report.

Project `maw3ady-local-65db96c` is verified on the dedicated loopback network:
API `http://127.0.0.1:55321`, PostgreSQL `127.0.0.1:55322`, and Studio
`http://127.0.0.1:55323`. Use the exact scoped commands and ownership checks in
[the local runbook](docs/development/LOCAL_SUPABASE.md), including `--network-id`
on every start. Normal scoped stop preserves the named database volume.

Application migrations/seeds and optional services are disabled. Unrelated
ERP/MSP and image-delivery resources remain untouched. `ISS-016` and `ISS-017`
remain open; `ISS-018` separately records shared Docker Desktop maintenance.
Persistent-project reset, remote Supabase operations, and deployment remain out
of scope; the documented disposable acceptance modes have separate reset authority.

## Contribution workflow

- Work from a narrow issue or checklist item.
- Protect data access before adding UI convenience.
- Add tests with behavior.
- Run the relevant gates.
- Update trackers to match reality.
- Use pull requests and staging before production.
- Do not commit or push secrets or real personal data.

See `AGENTS.md` for the full Codex contract.
