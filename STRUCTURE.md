# STRUCTURE.md — Current Repository Structure

**Current state:** Sprint 0.1 provides one minimal Next.js 15 application and
local tooling foundation. Sprint 0.2 adds verified local Supabase configuration
and a scoped lifecycle runbook. A later bounded identity migration and isolated
permission harness are verified. The isolated harness also contains local
Auth/PostgREST acceptance tests. Local email/password account routes and an
isolated application/browser harness now extend that boundary; verification is
recorded in `docs/development/ACCOUNT_AUTH.md`. Remaining business schema,
shop/admin routes, CI and deployment remain absent.

Sprint 0.2 recovery retains the unfinished dependency additions, including the
project-local Supabase CLI. `supabase/config.toml` enables only the local database,
API, and Studio foundation; its migrations/seeds remain disabled. The identity
migration is tested only through a separate disposable configuration. Verified
runtime and dependency limitations are documented under `docs/development/`.

Generated or ignored directories such as `node_modules/`, `.next/`, coverage,
test output, local Supabase state, and private uploads are intentionally omitted.

```text
Maw3ady/
├── .github/
│   └── workflows/                    # Empty; CI is not configured yet
├── app/
│   ├── (auth)/                       # Shared editorial account layout
│   │   ├── forgot-password/page.tsx
│   │   ├── login/page.tsx
│   │   ├── recover/page.tsx
│   │   ├── reset-password/page.tsx
│   │   ├── signup/page.tsx
│   │   ├── verify/page.tsx
│   │   └── layout.tsx
│   ├── (marketing)/
│   │   └── page.tsx                  # Minimal home page at /
│   ├── account/page.tsx              # Provider-validated own profile only
│   ├── api/
│   │   └── health/
│   │       ├── route.test.ts         # Public health contract test
│   │       └── route.ts              # GET /api/health
│   ├── error.tsx                     # Root error boundary
│   ├── globals.css                   # Tailwind baseline and brand variables
│   ├── layout.tsx                    # Root HTML layout and metadata
│   ├── loading.tsx                   # Root loading state
│   └── not-found.tsx                 # Root not-found page
├── components/auth/
│   ├── account-forms.tsx             # Accessible action forms; no browser Auth SDK
│   └── auth-shell.tsx                # Shared responsive layout
├── docs/
│   ├── development/
│   │   ├── ACCOUNT_AUTH.md           # Account contract, preview and browser evidence
│   │   ├── CODEX_WORKFLOW.md
│   │   ├── IDENTITY_DATABASE.md       # Identity contract, SQL/Auth/API acceptance evidence
│   │   ├── LOCAL_SUPABASE.md          # Project-scoped loopback lifecycle runbook
│   │   ├── SCHEMA_SECURITY_REVIEW.md  # Design findings, access matrix, future gates
│   │   └── SPRINT_0_2_RECOVERY.md      # Historical recovery and current verification
│   └── reference/                    # Preserved implementation sources
├── lib/
│   ├── auth/
│   │   ├── actions.ts                # Validated CSRF-protected Auth/profile actions
│   │   ├── client.ts                 # Request-scoped server SDK adapter
│   │   ├── config.ts                 # Validated server-only runtime settings
│   │   ├── contracts.ts              # Form state and cookie-kind types
│   │   ├── policy.test.ts            # Validation/redirect/CSRF/rate/error unit tests
│   │   ├── policy.ts                 # Input rules and bounded local limiter
│   │   ├── runtime.ts                # Local hashed rate state / one-use grants
│   │   └── server.ts                 # Provider identity and signed recovery boundary
│   └── i18n/
│       ├── auth-server.ts            # Sanitized server/form messages
│       ├── auth.ts                   # Centralized English account copy
│       └── en.ts                     # Externalized Phase 1 English copy
├── scripts/
│   ├── account-runtime-server.mjs    # IPC-configured owned loopback Next server
│   ├── account-runtime.mjs           # App process/build ownership and stop guards
│   └── test-identity-db.mjs           # Owned disposable Supabase lifecycle/verification
├── supabase/
│   ├── config.toml                   # Persistent SQL-free config; CLI 2.110.0
│   └── migrations/
│       └── 20261009000001_identity_foundation.sql
├── tests/
│   ├── api/
│   │   └── identity-auth.mjs          # Public signup/local mail/login/PostgREST assertions
│   ├── database/
│   │   └── identity-permissions.mjs   # Privileged fixtures, ordinary-role assertions
│   └── e2e/account.mjs               # Real Edge/Auth/mail/account security acceptance
├── types/
│   └── database.types.ts             # Generated from verified disposable public schema
├── .env.example                      # Server-only account placeholders
├── .gitignore                        # Secrets, output, dumps, private files
├── .node-version                     # Node 20 declaration
├── .nvmrc                            # Node 20 declaration
├── .prettierignore
├── AGENTS.md
├── DECISIONS.md
├── DONE.md
├── IMPLEMENTATION_CHECKLIST.md
├── IMPLEMENTED.md
├── ISSUES.md
├── README.md
├── REMAINING.md
├── SOURCE_MAP.md
├── STRUCTURE.md
├── TASK_TEMPLATE.md
├── eslint.config.mjs
├── middleware.ts                     # Refresh propagation, Origin, CSP and private cache
├── next-env.d.ts
├── next.config.ts
├── package-lock.json
├── package.json
├── postcss.config.mjs
├── prettier.config.mjs
├── tailwind.config.ts
├── tsconfig.json
└── vitest.config.ts
```

The root also preserves historical source files whose legacy names are allowed
only as source references:

```text
Mawaedi_Design_Prompt.md
Mawaedi_Schema_Complete.md
Mawaedi_Vision.md
```

## Current structural rules

- The repository contains one Next.js application at its root.
- App Router pages and route handlers live under `app/`.
- Public health output contains status only and never reads environment values.
- Major UI copy is externalized under `lib/i18n/`.
- Tailwind tokens use the canonical Maw3ady palette.
- Runtime secrets belong only in ignored local environment files; browser-safe
  variables require the `NEXT_PUBLIC_` prefix.
- Product route groups, reusable components, Supabase code, database
  migrations, generated database types, integration tests, and E2E tests must
  be added only with their first bounded use case.
- Original source documents remain under `docs/reference/` and are not
  implementation evidence.
