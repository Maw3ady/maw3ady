# DONE.md — Completed Work Log

This file records completed work with evidence. It is not a feature wishlist and it does not imply the product is operational. New entries should be added under the current date.

## 2026-07-28 — Development governance baseline

- [x] Reviewed the product vision, complete schema, Supabase setup, migrations, RLS, functions, Storage, Auth, API, business logic, background jobs, integrations, frontend, component, form, i18n, security, deployment, monitoring, backup, legal, testing, design, and brand sources.
- [x] Adopted `00_Development_Readiness_And_Conflict_Resolution.md` as the highest-priority implementation source.
- [x] Locked the canonical product name as **Maw3ady**.
- [x] Locked the primary stack: Next.js 15, TypeScript, Supabase, Vercel, and GitHub.
- [x] Locked the first vertical-slice milestone: shop onboarding → admin approval → customer booking → shop appointment visibility.
- [x] Documented Codex operating rules in `AGENTS.md`.
- [x] Documented canonical decisions in `DECISIONS.md`.
- [x] Created truthful current-state tracking in `IMPLEMENTED.md`.
- [x] Created the prioritized backlog in `REMAINING.md`.
- [x] Created risk and blocker tracking in `ISSUES.md`.
- [x] Created a phased implementation checklist in `IMPLEMENTATION_CHECKLIST.md`.
- [x] Defined the intended repository layout in `STRUCTURE.md`.
- [x] Created `SOURCE_MAP.md` to prevent legacy examples from overriding canonical rules.
- [x] Created `TASK_TEMPLATE.md` for bounded Codex tasks.
- [x] Created `FIRST_CODEX_PROMPT.md` for the bounded Sprint 0.1 scaffold.
- [x] Preserved the source documentation under `docs/reference/`.

### Evidence

- Governance files are present in the repository root.
- Source manifest is present at `docs/reference/SOURCE_MANIFEST.md`.
- No application/database feature is marked implemented without code and test evidence.

## 2026-07-28 — Sprint 0.1 safe local application scaffold

- [x] Declared Node.js 20 and npm 10 and generated an npm lockfile.
- [x] Added a strict Next.js 15 App Router application with the canonical
  Maw3ady name and a minimal externalized English-copy baseline.
- [x] Added canonical Tailwind brand tokens, a root layout, home page, error
  boundary, loading state, not-found page, and a non-cacheable health route.
- [x] Added ESLint, Prettier, PostCSS, Tailwind, strict TypeScript, and Vitest
  configuration.
- [x] Added `.env.example` with public/server separation and `.gitignore`
  coverage for secrets, local environments, build/test artifacts, Supabase
  local state, dumps, receipts, and verification documents.
- [x] Verified a clean install and all application gates under Node `v20.20.2`
  and npm `10.9.2`.
- [x] Verified the built `/api/health` route over HTTP: status 200,
  `application/json`, `Cache-Control: no-store`, body `{"status":"ok"}`.
- [ ] Git working-tree checks remain blocked because this workspace has no
  `.git` metadata; tracked as `ISS-014`.

### Evidence

- Files: `.nvmrc`, `.node-version`, `package.json`, `package-lock.json`,
  `app/`, `lib/i18n/en.ts`, and the root tooling configuration files.
- Clean install:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm ci --no-audit --no-fund`
  — 398 packages installed successfully.
- Formatting:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm run format:check`
  — passed.
- Lint:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm run lint` —
  passed with zero warnings.
- Typecheck:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm run typecheck` —
  passed.
- Tests:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm run test` — one
  test file and one test passed.
- Build:
  `npx.cmd --yes --package=node@20 --package=npm@10.9.2 npm run build` —
  production build passed with `/`, `/_not-found`, and `/api/health`.
- Git: `git status --short` and `git diff --check` both failed before
  inspecting a working tree because the directory is not a Git repository.
- Commit: not created, as required.

## 2026-07-28 — Sprint 0.1 Git validation closure

- [x] Verified that the workspace is a Git worktree rooted at
  `C:/Users/USER/Desktop/Maw3ady`.
- [x] Verified the current branch is `main`.
- [x] Verified `origin` is configured as
  `https://github.com/Maw3ady/maw3ady.git` for fetch and push without changing
  it.
- [x] Ran `git status --short` successfully; it reports the scaffold as
  untracked and no staged or tracked modifications.
- [x] Ran `git diff --check` successfully with no output.
- [x] Confirmed the recorded Sprint 0.1 application versions, scripts, health
  test, and prior application-gate evidence still match the repository.
- [x] Closed `ISS-014`; no application code was changed.

### Evidence

- `git rev-parse --is-inside-work-tree` — `true`.
- `git rev-parse --show-toplevel` —
  `C:/Users/USER/Desktop/Maw3ady`.
- `git branch --show-current` — `main`.
- `git remote -v` — `origin` points to
  `https://github.com/Maw3ady/maw3ady.git` for fetch and push.
- `git status --short` — succeeded and listed only untracked (`??`) project
  files.
- `git diff --check` — passed with no output. Because the project files are
  untracked, the initial baseline review and commit remain pending.
- Commit: not created, as required.

## Completion-entry template

```markdown
## YYYY-MM-DD — Task title

- [x] Concrete completed behavior
- [x] Security/authorization behavior
- [x] Tests or validation completed

### Evidence

- Files: `path/to/file`
- Commands: `npm run ...`
- Result: N tests passed / build passed / db reset passed
- Commit: `<hash>` when committed
```
