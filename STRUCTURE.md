# STRUCTURE.md — Current Repository Structure

**Current state:** Sprint 0.1 provides one minimal Next.js 15 application and
local tooling foundation. Sprint 0.2 adds verified local Supabase configuration
and a scoped lifecycle runbook. A later bounded identity migration and isolated
permission harness are verified. The isolated harness also contains local
Auth/PostgREST acceptance tests. Application authentication, remaining business
schema, product route groups, component primitives, CI and deployment remain absent.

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
│   ├── (marketing)/
│   │   └── page.tsx                  # Minimal home page at /
│   ├── api/
│   │   └── health/
│   │       ├── route.test.ts         # Public health contract test
│   │       └── route.ts              # GET /api/health
│   ├── error.tsx                     # Root error boundary
│   ├── globals.css                   # Tailwind baseline and brand variables
│   ├── layout.tsx                    # Root HTML layout and metadata
│   ├── loading.tsx                   # Root loading state
│   └── not-found.tsx                 # Root not-found page
├── docs/
│   ├── development/
│   │   ├── CODEX_WORKFLOW.md
│   │   ├── IDENTITY_DATABASE.md       # Identity contract, SQL/Auth/API acceptance evidence
│   │   ├── LOCAL_SUPABASE.md          # Project-scoped loopback lifecycle runbook
│   │   ├── SCHEMA_SECURITY_REVIEW.md  # Design findings, access matrix, future gates
│   │   └── SPRINT_0_2_RECOVERY.md      # Historical recovery and current verification
│   └── reference/                    # Preserved implementation sources
├── lib/
│   └── i18n/
│       └── en.ts                     # Externalized Phase 1 English copy
├── scripts/
│   └── test-identity-db.mjs           # Owned disposable Supabase lifecycle/verification
├── supabase/
│   ├── config.toml                   # Persistent SQL-free config; CLI 2.110.0
│   └── migrations/
│       └── 20261009000001_identity_foundation.sql
├── tests/
│   ├── api/
│   │   └── identity-auth.mjs          # Public signup/local mail/login/PostgREST assertions
│   └── database/
│       └── identity-permissions.mjs   # Privileged fixtures, ordinary-role assertions
├── types/
│   └── database.types.ts             # Generated from verified disposable public schema
├── .env.example                      # Public/server placeholders only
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
