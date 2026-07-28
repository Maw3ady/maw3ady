# AGENTS.md — Maw3ady Codex Operating Contract

This file is the primary instruction set for Codex and any other coding agent working in this repository.

## 1. Mission

Build **Maw3ady**, Lebanon's booking platform and shop-management SaaS for personal-care services, as a secure production system using:

- Next.js 15 App Router and strict TypeScript
- Supabase PostgreSQL, Auth, Row Level Security, Storage, Realtime, RPCs, Edge Functions, and scheduled jobs
- Vercel for application hosting and previews
- GitHub for source control, review, CI, releases, and migration history

The first product milestone is complete only when:

> A shop can onboard, an administrator can approve it, a customer can book an appointment, and the shop can see that appointment.

Do not optimize for the number of pages, tables, or commits. Optimize for a secure, tested vertical slice.

## 2. Mandatory Read Order

Before changing code, read these files in order:

1. `AGENTS.md`
2. `docs/reference/00_Development_Readiness_And_Conflict_Resolution.md`
3. `DECISIONS.md`
4. `IMPLEMENTED.md`
5. `REMAINING.md`
6. `ISSUES.md`
7. `IMPLEMENTATION_CHECKLIST.md`
8. `STRUCTURE.md`
9. The source document or documents relevant to the task, listed in `SOURCE_MAP.md`

For every task, inspect `git status --short`, the existing implementation, nearby tests, and related migrations before editing.

## 3. Source-of-Truth Hierarchy

When documents disagree, use this precedence:

1. `docs/reference/00_Development_Readiness_And_Conflict_Resolution.md`
2. Explicit decisions in `DECISIONS.md`
3. Current, tested implementation and migrations
4. Domain source documents in `docs/reference/`
5. Examples and snippets inside older source documents

The readiness addendum is a correction layer over the older documents. Never copy an older example without checking it against the addendum.

### Canonical naming

Use **Maw3ady** everywhere in new implementation. The historical name `Mawaedi` may appear only when referring to legacy source filenames or quotations.

Use:

- Product: `Maw3ady`
- Production: `https://maw3ady.com`
- Staging: `https://staging.maw3ady.com`
- Supabase: `maw3ady-production`, `maw3ady-staging`
- Vercel project: `maw3ady`

## 4. Non-Negotiable Engineering Rules

### 4.1 Security and authorization

- Enable RLS on every exposed application table before the table is considered complete.
- Default to deny. Add the smallest policy required for the intended actor and operation.
- Treat RLS as the final authorization boundary; UI hiding and route middleware are not authorization.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, database passwords, webhook secrets, or admin credentials to browser code.
- Never prefix a secret with `NEXT_PUBLIC_`.
- Use the service-role client only in trusted server code and only when ordinary user-scoped access cannot perform the operation safely.
- Validate all untrusted input on the server with Zod, even when the client already validates it.
- Verify webhook signatures before reading or applying webhook payloads.
- Make webhook processing idempotent.
- Record sensitive shop and admin mutations in an append-only audit trail.
- Require verified email for the first customer booking and full shop-dashboard access.
- Require verified email and TOTP MFA for administrators.

### 4.2 Scheduling privacy

Raw scheduling data is private. Public users must not directly read:

- `appointments`
- `staff_hours`
- `staff_time_off`
- `resource_unavailability`
- `appointment_resources`

Public availability endpoints may return only computed slots and intentionally public staff/service/shop data.

### 4.3 Time and overlap correctness

- Store timestamps in UTC.
- Perform business-hour calculations in the shop timezone.
- Default timezone: `Asia/Beirut`.
- Use `date-fns` and `date-fns-tz`; do not base business rules on the server's local timezone.
- Generate slots in shop-local time, convert final slot boundaries to UTC, and display them in shop-local time.
- Use the true interval-overlap rule everywhere:

```text
existing.starts_at < requested.ends_at
AND existing.ends_at > requested.starts_at
```

This rule applies to appointments, closures, staff time off, resource unavailability, and resource bookings.

### 4.4 Booking integrity

- Availability displayed earlier is advisory, not a reservation.
- Booking creation must execute as a transaction or transactional RPC.
- Recheck shop, service, customer, staff, resource, schedule, closure, block, and overlap conditions inside the transaction.
- Assign an actual staff member inside the transaction when the customer selected “Any available.”
- Insert the appointment only after all checks pass.
- Deposit-required appointments begin as `pending_deposit` and hold the slot immediately.
- Non-deposit appointments begin as `confirmed`.
- Expired deposit deadlines cancel the appointment and release the slot idempotently.

### 4.5 Data and migration discipline

- Database changes are made through committed Supabase migration files. Do not make undocumented dashboard-only schema changes.
- Migrations must be ordered and clean-reset safe; they do not need to be endlessly rerunnable against an already migrated database.
- One migration should have one coherent purpose.
- Every schema change must pass `supabase db reset` locally.
- Generate and commit updated Supabase TypeScript types after schema changes.
- Apply migrations to staging and verify them before production.
- Never rewrite an already-applied production migration. Add a new corrective migration.
- Seed data must be deterministic and must not contain production secrets or personal data.

### 4.6 Application architecture

- Use one Next.js 15 App Router application, not a microservice or monorepo architecture unless a later approved decision changes this.
- Prefer Server Components for read-heavy pages.
- Use Client Components only where browser interactivity is required.
- Use direct Supabase queries only for straightforward operations that are fully protected by RLS.
- Use Server Actions for validated first-party form mutations.
- Use Route Handlers for webhooks, cron endpoints, integrations, availability, and other complex/public server boundaries.
- Keep reusable business rules in testable modules rather than embedding them inside page components or route handlers.
- Use strict TypeScript. Do not add `any` to bypass design work.
- Keep major UI strings externalized and use logical layout properties so Arabic RTL can be added later.

### 4.7 Scope control

Phase 1 excludes:

- Phone OTP, except planned Phase 1.5 work
- Magic-link and Apple authentication
- Arabic and French UI
- SMS and WhatsApp notifications
- Native mobile apps
- Loyalty, gift cards, packages, and marketing automation
- Predictive analytics
- Multi-branch chain management
- Online customer deposit processing
- Product e-commerce
- Tattoo shops

Do not implement deferred features while a Phase 1 critical-path item remains incomplete unless the user explicitly changes priority.

## 5. Task Execution Protocol

For each Codex task:

1. Read the mandatory tracker files and relevant source documents.
2. Inspect the current code and tests. Do not assume a file or feature is absent.
3. Select or confirm one bounded task with explicit acceptance criteria.
4. State assumptions in the task response; do not silently invent product behavior.
5. Implement the smallest coherent change that satisfies the task.
6. Add or update tests for the changed behavior.
7. Run the applicable quality gates.
8. Review the diff for tenant/data isolation, secret exposure, timezone mistakes, and unintended scope.
9. Update `IMPLEMENTED.md`, `DONE.md`, `REMAINING.md`, `ISSUES.md`, `STRUCTURE.md`, and `IMPLEMENTATION_CHECKLIST.md` when their facts changed.
10. Report exactly what changed, what passed, and what remains blocked.

Do not perform drive-by refactors unrelated to the active task.

## 6. Quality Gates

Use the scripts defined by the repository. The intended baseline after Sprint 0 is:

```bash
npm run format:check
npm run lint
npm run typecheck
npm run test
npm run test:integration
npm run build
supabase db reset
```

Run Playwright for affected end-to-end flows:

```bash
npm run test:e2e
```

Also run:

```bash
git diff --check
git status --short
```

A task is not complete when required checks fail. Record an external or environmental blocker in `ISSUES.md`; do not mark the feature complete.

## 7. Testing Expectations by Change Type

| Change | Minimum evidence |
|---|---|
| Pure documentation | Link and terminology review; `git diff --check` |
| UI component | Component test when behavior exists; accessibility review; build/typecheck |
| Validation/business helper | Focused unit tests including failure and boundary cases |
| Server Action/Route Handler | Unit or integration tests for auth, validation, success, and failure |
| Database migration | `supabase db reset`, generated type diff, relevant integration/RLS tests |
| RLS policy | Positive and negative tests for every affected actor and operation |
| Booking/availability | Timezone, DST, overlap, concurrency, staff, resource, and blocked-customer tests |
| Webhook/job | Signature/auth, idempotency, retry-safe failure, and audit/observability tests |
| Production configuration | Staging evidence, rollback plan, and secrets review |

## 8. Documentation Rules

- `DONE.md` is an append-only summary of completed tasks and evidence.
- `IMPLEMENTED.md` is the current truthful capability snapshot.
- `REMAINING.md` contains only unfinished work, ordered by priority and dependency.
- `ISSUES.md` contains active risks, blockers, conflicts, and technical debt with resolution criteria.
- `IMPLEMENTATION_CHECKLIST.md` is the granular release checklist.
- `STRUCTURE.md` must match the actual repository after structural changes.
- `DECISIONS.md` records durable architectural/product decisions. Do not rewrite history; mark superseded decisions and add a replacement.

Never claim a feature is implemented merely because its schema, design, or documentation exists.

## 9. Git Rules

- Keep the working tree understandable and changes scoped.
- Do not commit generated secrets, local environment files, database dumps, private receipts, verification documents, or real customer data.
- Never commit or push unless the user explicitly asks.
- Before a requested commit, ensure required checks pass and the trackers reflect the change.
- Use conventional, specific commit messages such as:

```text
feat(auth): add verified shop-owner onboarding
fix(booking): prevent overlapping resource allocation
test(rls): cover cross-shop appointment access
docs(governance): update Sprint 0 completion evidence
```

## 10. Stop Conditions

Stop and report instead of improvising when:

- A requested change conflicts with the readiness addendum or a locked decision.
- A database change cannot be protected by an understood RLS policy.
- A public endpoint would require exposing raw private scheduling data.
- A booking mutation cannot be made transactional.
- A production secret or external credential is required but unavailable.
- The task requires legal, billing-provider, or production approval not present in the repository.

Provide the smallest safe next step and record the blocker in `ISSUES.md`.
