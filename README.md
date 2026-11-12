# Maw3ady

**Maw3ady** is being built as Lebanon's booking marketplace and shop-management SaaS for personal-care services. The intended product supports customer booking, shop operations and restricted platform administration. The implemented local subset is listed below; this description is not a claim that the full marketplace works.

> Canonical implementation name: **Maw3ady**. `Mawaedi` appears only in historical source documents.

## Current status

**2026-11-12 hosted development:** The complete source checkpoint is on private
GitHub. All 20 original migrations are applied to the existing hosted Supabase
project; Auth configuration, private Storage and read-only application connections
are verified. The organization is Pro; code-email templates and leaked-password
protection are configured. Booking/actor/concurrency acceptance remains incomplete
and requires an isolated target. Shared clock maintenance is ended, independently
of hosted development. See [hosted results](docs/development/HOSTED_SUPABASE.md).


Earlier verified foundations build on checkpoint `0b80ef8fff7242356c431b7ea108f1a4a7ad987e`:

- Identity permissions and server-only HttpOnly email/password account flows have
  isolated SQL/Auth/API/browser evidence: signup, confirmation, login/logout,
  ordinary account recovery/reset and permitted own-profile editing. See
  [account acceptance](docs/development/ACCOUNT_AUTH.md).
- [Shop onboarding](docs/development/SHOP_ONBOARDING.md) creates a pending shop,
  accepted owner, original 30-day trial and audit atomically, with creation limits
  and authorized idempotent retries. **Onboarding mechanics verified with
  fictional locations**; no real catalog is adopted and normal onboarding fails
  closed without usable approved geography.
- [Geography tooling](docs/development/GEOGRAPHY_DATA_DECISION.md) reproduces
  evidence-backed proposals and rejects the current candidate for adoption.
  Real mappings, URL choices, maintenance ownership and nationwide completeness
  remain unapproved/unresolved.
- [Admin TOTP](docs/development/ADMIN_MFA.md) and
  [shop application review](docs/development/SHOP_APPROVAL.md) have isolated local
  acceptance: live owner-role admin authorization, conflict exclusions, atomic
  approval/rejection and read-only owner outcomes. Approval preserves trial dates
  and does not itself enable publication, booking or paid entitlement. DEC-047–052
  separately authorize only the private owner-service capability below.

[Owner service management](docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md)
S1–S6 is implemented under DEC-047–052 with
[isolated service mechanics verified with fictional locations](docs/development/OWNER_SERVICES.md):
verified accepted owners can read approved shops’ private catalogs, make
versioned changes during the original trial, activate privately and archive
terminally. Receipts, audit and required history are atomic. Authorized reads and
exact receipt recovery survive lost write entitlement; trials never restart.
OTP-only confirmation/recovery sessions require a separate password login.
[Private owner hours/closures](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md)
are implemented under H1–H7 / DEC-053–059 with private forms, migrations and strict
calendar/history/retry rules. The isolated private milestone is locally verified.
The [ISS-023 review](docs/development/OWNER_HOURS_ISS023_REVIEW.md) permits this bounded
disposition while retaining Run18/19 as failed runs with unknown causes. See the
[hours implementation report](docs/development/OWNER_HOURS_AND_CLOSURES.md).
Staff and private schedule-fit preview have isolated local acceptance. Integrated
public catalog, booking, resources, add-ons and deposit-receipt source now exists;
its full live acceptance remains incomplete. The billing lifecycle remains
unimplemented. D2 provisioning/recovery/delegation and production gates
stay open; MFA-account password recovery remains blocked by the recorded provider
`401 / insufficient_aal` behavior, with no bypass.

The [Sprint 0.2 recovery report](docs/development/SPRINT_0_2_RECOVERY.md) and later
acceptance reports preserve their dated checks. Dependency audit figures there
are historical, not a fresh audit or safety claim. ISS-016–020 and the broader
release gates remain open. The earlier documentation-only task made no runtime
claims. Fresh service checks and ownership baselines are recorded separately in
[OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md).

No application feature, database migration, authentication flow, Supabase environment, or Vercel deployment should be considered implemented until it appears in `IMPLEMENTED.md` with test evidence.

## Phase 1 goal

The first release focuses on the complete marketplace loop:

> A shop can onboard, an administrator can approve it, a customer can book an appointment, and the shop can see that appointment.

Remaining Phase 1 work includes full integrated booking/deposit/receipt acceptance, approved geography, Whish subscription billing, transactional email, operational dashboards, wider audit coverage, monitoring, backup restoration and production hardening.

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

| Environment | Application                   | Supabase                                           | Purpose                           |
| ----------- | ----------------------------- | -------------------------------------------------- | --------------------------------- |
| Development | `http://127.0.0.1:3000`       | Existing hosted project `jaqeqcybxbknzmnlvfhu` | Normal development; persistent data |
| Isolated acceptance | Owned loopback application | Explicitly disposable Supabase target | Guarded fixtures and destructive checks only |
| Preview     | Vercel preview URL            | Staging project with isolated test data where safe | Pull-request review               |
| Staging     | `https://staging.maw3ady.com` | `maw3ady-staging`                                  | Release validation                |
| Production  | `https://maw3ady.com`         | `maw3ady-production`                               | Live service                      |

Preview environments must never use production secrets or production data.

## Verified application workflow

Prerequisites:

- Git
- Node.js 20.x
- npm 10 (the recorded toolchain uses Node `20.20.2` and npm `10.9.2`)

Run in Windows PowerShell from the repository root with that toolchain:

```powershell
# Use the existing pinned installation; on a fresh checkout use npm ci.
# Configure ignored .env.local from .env.example through secure local access.
npm.cmd run dev
npm.cmd run verify:hosted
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
the intended development configuration is in ignored `.env.local`, using hosted
Supabase and the exact loopback origin. `.env.example` contains placeholders only.
See [hosted development](docs/development/HOSTED_SUPABASE.md).

The local commands below are **isolated acceptance only**, with historical
prerequisites and failures retained. They are not normal hosted development steps
and must not be repointed at the persistent hosted project. Follow the
[account runbook](docs/development/ACCOUNT_AUTH.md) only within those boundaries.
After building an explicitly authorized disposable preview:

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

DEC-044's later [owner-result extension](docs/development/SHOP_APPROVAL_CONTRACT.md#owner-result-and-rejected-applications)
supersedes the onboarding milestone's pending-only **dashboard** scope: the
current read-only dashboard also shows approved/rejected outcomes. The original
pending RPC and submission replay restrictions remain unchanged. Admin review
commands and their separate authorization are documented in
[SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md).

## Local Supabase status

The project-local Supabase CLI is pinned to `2.110.0`. Use
`.\node_modules\.bin\supabase.cmd --version` to check it. The older reference
guide's global npm installation example is superseded by the current official
project-local installation guidance linked in the recovery report.

Project `maw3ady-local-65db96c` has recorded verification on the dedicated loopback network:
API `http://127.0.0.1:55321`, PostgreSQL `127.0.0.1:55322`, and Studio
`http://127.0.0.1:55323`. Use the exact scoped commands and ownership checks in
[the local runbook](docs/development/LOCAL_SUPABASE.md), including `--network-id`
on every start. Normal scoped stop preserves the named database volume.

In that persistent configuration, application migrations/seeds and optional
services are disabled; the later application migrations were accepted only on
owned disposable targets. Resource-preservation comparisons in those reports are
historical. `ISS-016` and `ISS-017` remain open; `ISS-018` separately records shared Docker Desktop maintenance.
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
