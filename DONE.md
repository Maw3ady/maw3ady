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

## 2026-10-09 — Sprint 0.2 recovery checks; local runtime blocked

- [x] Verified `main`, HEAD `65db96c783b041f263eb93fc18aae372bbe95151`, the
  expected origin URL, and the same remote `main` SHA using read-only Git.
- [x] Confirmed the starting changes were only the two unstaged package files.
- [x] Preserved their original diff and exact contents outside the repository,
  before editing, with SHA-256 evidence in the recovery report.
- [x] Reviewed both package diffs, retained all original exact pins, and reused
  project-local Supabase CLI `2.110.0` under Node `20.20.2` / npm `10.9.2`.
- [x] Ran `npm ci --no-audit --no-fund`: 546 packages installed; both package
  hashes remain unchanged. No lockfile regeneration or package upgrade.
- [x] Fresh formatting, lint, strict typecheck, health contract test (1/1), and
  production build pass without database configuration or privileged credentials.
- [x] Confirmed local secret paths remain ignored and `.env.example` unchanged.
- [x] Corrected current trackers and README to acknowledge the committed baseline;
  earlier entries describing an untracked scaffold remain historical evidence.
- [x] Recorded unavailable Docker engine evidence in `ISS-015` and inherited
  optional WASM dependency inventory debt in `ISS-016`.
- [ ] Supabase initialization, Docker isolation, service startup, host bindings,
  database/API/Studio probes, and project-scoped stop/start remain blocked.

### Evidence

- Report: `docs/development/SPRINT_0_2_RECOVERY.md`.
- Recovery directory:
  `C:\Users\USER\AppData\Local\Temp\maw3ady-sprint-0.2-recovery-20261009-140751`.
- Docker client `28.0.4` cannot reach either configured local engine pipe.
  Container/volume/network inventories and an ERP/MSP before/after comparison
  are unavailable. No Docker or WSL mutation was issued.
- No application code, SQL, Supabase configuration, seed, or business fixture
  was introduced. Database reset and remote/deployment operations were not run.
- Sprint 0.2 is not complete; no following sprint was begun.
- Nothing staged, committed, or pushed by this recovery task.

## 2026-10-09 — Sprint 0.2 resume diagnostics and dependency evidence

- [x] Preserved all inherited unstaged work: two package files, seven modified
  documentation files, and the untracked recovery report; `main` / `65db96c`
  are unchanged. Saved a new temporary starting diff and report copy.
- [x] Rechecked context, endpoint overrides, explicit local Docker pipes,
  process/service state, and named-pipe enumeration using read-only commands.
- [x] Distinguished the unavailable engine from the command sandbox's separate
  process-launch failure. Explicit probes outside that sandbox still return
  missing pipes; there is no observed endpoint override or access-denied result.
- [x] Recorded exact names, versions, dependency origins, and npm output for
  all five `ISS-016` packages; optional status is not treated as proof of safety.
- [x] Ran the first recorded separate read-only dependency audit with Node
  `20.20.2` / npm `10.9.2`. The audit completed with exit 1 and 19 affected
  entries (1 critical, 14 high, 4 moderate); recorded `ISS-017` without fixes.
- [x] Reused prior application checks for unchanged inputs, explicitly without
  claiming a fresh rerun or security clearance.
- [ ] Docker baseline, Supabase configuration/startup, bindings, probes, and
  data-preserving stop/start remain blocked. Sprint 0.2 remains incomplete.

### Evidence

- Report: `docs/development/SPRINT_0_2_RECOVERY.md`, resumed checkpoint section.
- Raw audit, npm output, origin metadata, and recovery copies:
  `C:\Users\USER\AppData\Local\Temp\maw3ady-sprint-0.2-resume-20261009-143042`.
- Package hashes still match the original recovery copies. No code, dependency
  pin, lockfile, environment file, Docker resource, or WSL configuration changed.
- Nothing staged, committed, or pushed. No next-sprint implementation begun.

## 2026-10-09 — ISS-017 compatible dependency repairs verified

- [x] Preserved all inherited changes and this task's starting files/diff in
  `C:\Users\USER\AppData\Local\Temp\maw3ady-iss017-20261009-150119`.
- [x] Captured fresh full and production audit views and mapped 19 initial
  affected entries to 33 unique advisories with publisher references.
- [x] Updated Next.js / eslint-config-next `15.5.22 → 15.5.27`, Vitest
  `4.1.10 → 4.1.11`, and compatible transitive security fixes; retained other
  direct pins, including Supabase CLI `2.110.0` and React `19.1.9`.
- [x] Scoped Next's PostCSS override to the existing `8.5.24` pin; investigated
  stale npm resolution, corrected it through explicit parent reconciliation,
  and verified actual resolution and unchanged final clean-install hashes.
- [x] Fresh Node `20.20.2` / npm `10.9.2` verification: `npm ci` (547 packages),
  format, lint, typecheck, one health test, build, native Sharp probe, and
  loopback home/health/CSS smoke checks all passed. The owned listener was
  verified at `127.0.0.1:3037`, then stopped and confirmed closed.
- [x] Production audit reduced from 5 affected entries to zero (exit 0).
  Full audit reduced from 19 to 9 (0 critical, 7 high, 2 moderate; 2 unique
  advisories), still exit 1. Partial remediation is not full security clearance.
- [x] Rechecked ISS-016: five original extraneous WASM entries remain; new
  Sharp WASM descendants bring the full-tree total to seven (six top-level).
- [ ] ISS-017 remains open for unpatched braces and selector-parser's required
  major/tooling decision. No automatic fix or incompatible major was applied.
- [ ] ISS-015 remains open; Sprint 0.2 is blocked on Docker/runtime acceptance.
  No Docker, WSL, ERP/MSP, Supabase, or remote operation was performed.

Evidence and remaining decisions: `docs/development/SPRINT_0_2_RECOVERY.md`,
ISS-017 remediation section. `main` / `65db96c` unchanged; nothing staged,
committed, or pushed. No next-sprint work started.


## 2026-10-09 — Sprint 0.2 local Supabase runtime verified

- [x] Preserved the inherited nine modified tracked files and untracked recovery
  report; package and lockfile hashes remain unchanged.
- [x] Verified the expected local Linux engine from this execution environment;
  closed ISS-015 and captured a new timestamped 28-container/58-volume/8-network
  baseline before Maw3ady runtime mutations.
- [x] Added SQL-free config for maw3ady-local-65db96c and a PowerShell runbook.
  Dedicated loopback network publishes only 127.0.0.1:55321/55322/55323.
- [x] Started five services with CLI 2.110.0; read-only PostgreSQL, empty public
  schema, API/Studio HTTP 200, Docker health, and actual host bindings verified.
- [x] Completed one scoped stop/start; named volume metadata and PostgreSQL
  cluster identity preserved; all probes pass again. Stack remains running.
- [x] Compared all unrelated resources: ERP IDs/start times/restart counts and
  all original volumes/networks unchanged. Only the image worker's previously
  observed autonomous restart count/times changed (148 to 177).
- [x] Reused unchanged dependency/application evidence. No package, source,
  environment, or build-configuration changes in this runtime resume.
- [x] Recorded ISS-018 for separate Docker Desktop security maintenance.
  ISS-016/017 remain open. No full security or broader Sprint 0 gate completed.

Evidence: docs/development/SPRINT_0_2_RECOVERY.md, runtime-resume checkpoint;
commands: docs/development/LOCAL_SUPABASE.md. No business SQL, reset, remote
operation, unrelated resource mutation, commit, push, or next-sprint work.


## 2026-10-09 — Final Sprint 0.2 checkpoint review

- [x] Reviewed all nine modified tracked files and three untracked deliverables;
  preserved starting copies/diff outside the worktree.
- [x] Confirmed package/config hashes, all 638 lock entries, 547 installed
  versions, and Next's actual PostCSS 8.5.24 resolution against prior evidence.
- [x] Reused and corroborated the recorded application/runtime acceptance;
  no Docker or database operation was repeated.
- [x] Corrected ISS-002's stale local status and REMAINING's installed-tooling
  wording. Documented the fixed project ID and verified Node/npm/CLI preflight.
- [x] Runbook formatting, seven PowerShell syntax checks, local links/anchors,
  whitespace, and scoped secret/exclusion checks pass.
- [x] Prepared the complete 12-file proposal and commit message in the existing
  recovery report. Narrow local foundation is ready for checkpoint review.
- [ ] ISS-016, ISS-017 and ISS-018 remain open; no security risk waiver or
  broader Sprint 0/production clearance was introduced.

Evidence: docs/development/SPRINT_0_2_RECOVERY.md, final checkpoint review.
main / 65db96c and empty index preserved. Nothing staged, committed, pushed,
reset, or moved to another branch; no next-sprint work started.
