# STRUCTURE.md — Current Repository Structure

**Current state:** Sprint 0.1 provides one minimal Next.js 15 application and
local tooling foundation. Supabase, authentication, product route groups,
component-library primitives, CI, and deployment configuration do not exist
yet.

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
│   │   └── CODEX_WORKFLOW.md
│   └── reference/                    # Preserved implementation sources
├── lib/
│   └── i18n/
│       └── en.ts                     # Externalized Phase 1 English copy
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
