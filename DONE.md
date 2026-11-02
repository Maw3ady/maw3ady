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

## 2026-10-09 — Pre-implementation schema and security review

- [x] Verified the separately authorized local checkpoint
      `342e3fbf8c69d093bfc806b3279269027a53eb23` on `main`, with clean starting tree
      and empty index. The preceding pre-commit entries remain historical.
- [x] Consolidated three independent read-only streams covering schema/migrations,
      authorization/auth/privacy, and transaction invariants/future tests.
- [x] Recorded source-specific conflicts, actor/action/field matrix, proposals,
      decisions D1–D6, migration dependency order and the smallest proposed identity
      implementation slice in
      [SCHEMA_SECURITY_REVIEW.md](docs/development/SCHEMA_SECURITY_REVIEW.md).
- [x] Opened ISS-019 for implementation acceptance; retained ISS-004/005/006/007
      and ISS-016/017/018. No reference weakness is claimed as a demonstrated
      vulnerability in the committed application.
- [x] New report formatting, seven-file whitespace/secret checks, 27 local
      links, two anchors, 130 source ranges and ten secret-exclusion probes pass.
      Package/lock/config hashes and all non-documentation inputs remain unchanged.
- [ ] Business schema, policies, authentication, storage, booking and their
      acceptance tests remain unimplemented. No canonical decision was changed.

Only review documentation and current trackers changed. Application/runtime
evidence is reused for unchanged inputs. No SQL, migration, seed, reset,
Docker/WSL operation, remote work, staging, commit or push was performed.
Documentation validation results are recorded in the review report.

## 2026-10-09 — First identity database slice and isolated acceptance

- [x] Preserved the six inherited tracker modifications and untracked schema
      review, with ignored recovery copies/diff. Starting/ending `main / 342e3fb`
      and empty index retained; dependency pins and persistent config unchanged.
- [x] Added one atomic applied-once migration for two canonical enums, profiles,
      closed admin table, RLS/column grants and restricted initialization/timestamps.
- [x] Used genuine Supabase Auth/platform schemas on a new owned disposable
      target. Verified failure rollback, fresh seed-free reconstruction, one tracked
      migration, normal apply with nothing pending and 14 grouped permission checks.
- [x] Generated initial database types; fresh format/lint/typecheck, one existing
      health test and credential-free build pass. No real JWT/signup/MFA/API claim.
- [x] Removed only recorded disposable resources; before/after inventory preserves
      33 original containers, 59 volumes and 9 networks, including persistent Maw3ady
      and ERP/MSP. Only the already-restarting image worker changes autonomously.
- [x] Documented failed attempts, scoped PostgreSQL role-syntax workaround and
      remaining ISS-020 platform risk. ISS-016/017/018 and broader ISS-019 stay open.

Evidence and reproducible commands:
[IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md). No application
auth/UI, shops, booking, billing, Storage, remote operations or deployment added.
Nothing staged, committed or pushed; persistent Supabase was not migrated/reset.

## 2026-10-09 — Bounded identity pre-commit review

- [x] Reviewed all 12 pending files, including inherited documentation, through
      independent SQL/evidence, test-reliability and harness-isolation streams.
- [x] Corrected inherited environment overrides, local target/input guards,
      bounded error handling, source-bound evidence and completed-failure cleanup.
- [x] Strengthened unchanged-state/claim-reset checks, mixed-write denial and
      effective column REFERENCES coverage without broadening SQL permissions.
- [x] Recovered exact ISS-020 diagnostics; qualified batch versus substatement
      uncertainty. No deliberate crash reproduction or platform upgrade.
- [x] Preserved the failed review rerun; corrected disposable reset ownership
      recording and transient-running worker comparison. Both targets cleaned up.
- [x] Final source-bound disposable run exits 0: rollback, reconstruction,
      no-pending apply, 14 groups, unchanged generated types and cleanup pass.
      All 33 original containers, 59 volumes and nine networks preserved except
      recorded autonomous image-worker restart activity.
- [x] Affected formatting/lint and final documentation checks pass; unaffected
      typecheck, health test and build evidence reused. No real Auth/API acceptance.
- [x] Prepared the exact 12-file checkpoint proposal in
      [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md).
      ISS-016/017/018/020 and broader ISS-019 remain open.

Ready for an explicitly authorized local checkpoint commit. `main / 342e3fb`
and empty index retained. Nothing staged, committed, pushed or deployed.

## 2026-10-09 — Local Auth/PostgREST identity acceptance

- [x] Verified clean `main / e5f539a19b2ea62c4748275dba4a745b54944eb0` and empty
      index after the separately authorized identity checkpoint commit.
- [x] Extended only the isolated harness and API tests; preserved immutable SQL,
      types, dependency pins and persistent `maw3ady-local-65db96c` configuration/data.
- [x] Proved public signup for three fictional accounts, safe profile metadata,
      no admin creation, local confirmation/password login for two accounts and
      exact unconfirmed-login rejection for the third.
- [x] Verified own-profile permissions, cross-user filtering, field/operation/
      admin denials and malformed/tampered tokens with genuine sessions, exact
      HTTP/error results, positive controls and read-only persisted-state inspection.
- [x] Final source-bound run passes 14 SQL and 10 API groups (74 HTTP requests),
      reconstruction, rollback, migration tracking and unchanged type applicability.
      The runner no longer invokes the out-of-scope pg-meta type-generation helper.
- [x] Preserved both failed API expectation attempts; corrected only the pinned
      Auth redirect marker and local gateway denial expectation. All three targets
      cleaned up. No SQL/configuration permission was relaxed.
- [x] Preserved all 33 original containers, 59 volumes and nine networks;
      only the pre-existing image worker's autonomous restart activity changed.
- [x] Fresh format/lint/typecheck/health test/build pass; affected lint/format
      repeated after corrections. Final documentation, whitespace and scoped secret
      checks are recorded with the evidence in
      [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md).

Browser sessions, token lifecycle, OAuth, real MFA, business verification, tenant
authorization and production readiness remain pending. ISS-016–020 stay open.
No staging, commit, push, persistent-project mutation or shared-host maintenance.

## 2026-10-09 — Local Auth/PostgREST pre-commit review

- [x] Independently reviewed API assertions, isolation and all three saved runtime
      comparisons; genuine signup/login and exact permission evidence remain valid.
- [x] Fixed inherited partial-inspection diagnostic exposure and tested the actual
      subprocess failure path offline; clarified the no-key/no-Bearer evidence limit.
- [x] Preserved historical runtime hashes and recorded the diagnostic-only runner
      correction separately in [IDENTITY_DATABASE.md](docs/development/IDENTITY_DATABASE.md#authpostgrest-pre-commit-review--2026-10-09).
- [x] Reused unaffected runtime/application evidence; targeted offline guards,
      lint, formatting, whitespace, links and scoped secret-exclusion checks pass.

Ready for an explicitly authorized local checkpoint. ISS-016–020 remain open.
No staging, commit, push, Docker/database operation or next-feature work.

## 2026-10-09 — Local email/password accounts and independent review

- [x] Began clean on `main / 8e0ee12cb302335876304a84bd87e70079ddc449`, empty index.
- [x] Implemented signup, pending confirmation/resend, login/current-session logout,
      forgotten-password/recovery/reset, protected account and the two permitted
      profile fields using genuine server-side Supabase and HttpOnly cookies.
- [x] Enforced provider-validated confirmed identity, CSRF/Origin, field/return
      allowlists, private cache, bounded local rates and one-use recovery authority.
- [x] Independently reviewed session/security changes; corrected transport-error
      classification, recovery logout authority, sensitive input reflection and
      early subprocess failure handling. Strict browser assertions exposed and
      verified the native profile-select reset correction.
- [x] Final `ed78b5` target passes 14 SQL / 12 real Edge browser groups; `4c73ef`
      independently passes 14 SQL / 10 genuine API groups (74 requests). Tests cover
      refresh, same-user session isolation, reset POST replay and persisted state.
- [x] Fresh formatting/lint/typecheck, seven unit tests and credential-free build
      pass. Migration/types/dependency pins/persistent configuration remain unchanged.
- [x] Preserved failed attempts and the externally interrupted run as historical
      evidence. Guarded abort cleanup records no retrospective acceptance. Automated
      apps/targets clean up with all original 33 containers, 59 volumes and nine
      networks preserved except the documented autonomous worker activity.

[ACCOUNT_AUTH.md](docs/development/ACCOUNT_AUTH.md) records exact targets,
versions, source hashes, preview/test commands, review findings and limitations.
ISS-016–020 remain open. No business membership/schema, OAuth/MFA, deployment,
shared-engine maintenance, staging, commit or push.

## 2026-10-10 — Proposed shop onboarding implementation contract

- [x] Verified clean `main / f57d75b90e05055322ca456f2729fb6337aa6119`, empty index.
- [x] Reconciled governing decisions, schema/security D1 and older onboarding
      references in [SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md).
- [x] Documented unapproved geography/catalog, URL and in-memory draft
      recommendations, a complete pending-application field contract, and atomic
      owner/trial/default/history creation with idempotency and rollback requirements.
- [x] Preserved the 30-day trial starting at shop creation; separated the limited
      pending page from operational, approval, delegation, billing and upload gates.
- [x] Mapped migration, real-owner/API/browser, denial, collision and rollback
      acceptance for a later separately authorized implementation; no business
      implementation or acceptance is claimed by this documentation.
- [x] Documentation validation passes: new-contract formatting, whitespace,
      64 local links/five anchors, 26 source ranges and six secret/runtime exclusions.
      Eight Markdown deliverables only; the index remains empty.

D1 approval and the reviewed national catalog remain pending. ISS-016–020 stay
open. Existing application/runtime evidence is reused as baseline only. No code,
dependencies, SQL, configuration, historical reference or runtime resources changed;
no staging, commit or push.

## 2026-10-10 — Scoped onboarding decisions and geography candidate review

- [x] Preserved the inherited seven modified documents and untracked onboarding
      contract at `main / f57d75b90e05055322ca456f2729fb6337aa6119`, empty index.
- [x] Recorded only the user's approved P1 structure, P2 ASCII/URL rules, P3
      memory drafts and pending-only field/access subset (except neighborhoods) as
      DEC-032–035. Historical proposal evidence above remains historical.
- [x] Tightened replay to current verified identity, active accepted ownership
      and a pending non-deleted shop; documented lifecycle/race tests and immutable
      original results across catalog/configuration changes.
- [x] Specified a proposed three-committed-creations/rolling-24-hours database
      limit, distinct-key concurrency, rollback, exact rejection and quota-exempt
      authorized replay. The numeric policy remains unapproved.
- [x] Compared three primary geography sources in
      [GEOGRAPHY_DATA_DECISION.md](docs/development/GEOGRAPHY_DATA_DECISION.md).
      Prepared a licensed, attributed **unapproved** 3,722-record GeoNames candidate,
      hashes and validation; recorded missing parents, 1,692 unresolved canonical
      regions, 224 duplicate slug groups and OCHA's 17 conflict polygons. Neither
      national completeness nor individual mappings are certified.
- [x] Consolidated remaining data/neighborhood/limit/implementation approvals in
      [SHOP_ONBOARDING_CONTRACT.md](docs/development/SHOP_ONBOARDING_CONTRACT.md).
      Recommended nullable neighborhoods without fabricated subdivisions.
- [x] Fresh documentation/data checks passed: scoped Prettier, local links/anchors,
      Git/new-file whitespace, candidate structure/source hashes/IDs/parent references,
      slug/reserved-path checks and scoped secret/runtime exclusions. Dataset defects
      are adoption blockers, not a clean catalog result.

This records documentation/data work only. No business implementation, schema or
runtime criterion is completed. ISS-016–020 stay open. No authentication/runtime
suite, database import, Docker/WSL operation, dependency/configuration/reference
change, staging, commit or push. Persistent and unrelated workloads were untouched.

## 2026-10-12 - Verified local onboarding with fictional geography

- [x] Implemented the approved bounded onboarding foundation: verified-user
      memory-only wizard, atomic pending-shop/owner/trial/default/history/audit
      creation, authorized idempotent replay, nullable validated neighborhoods and
      three committed creations per actor per rolling 24 hours.
- [x] Added explicit owned pending-shop selection and denial of foreign,
      malformed or duplicate dashboard selection hints. Independent review findings
      were corrected and rechecked.
- [x] Fixed browser alert selection, CSRF tampering setup, and asynchronous
      route/dialog failure containment. Added meaningful policy and harness checks.
- [x] Passed format, lint, typecheck, 13 unit tests and production build; scoped
      checks cover added harness/component files. Build evidence is reused only
      after harness-only edits with unchanged application inputs.
- [x] Passed isolated onboarding acceptance: 14 identity SQL, four catalog,
      nine onboarding Auth/API, nine onboarding browser and 12 account-browser
      groups; migration rollback probes, seed-free reset and live generated types.
      Inspected rendered wizard screenshots at 390px and 1440px.
- [x] Passed a separate final-source identity regression on 2026-10-12:
      14 SQL and 10 Auth/PostgREST groups, covering 74 HTTP requests.
- [x] Cleaned all owned disposable targets and stopped the owned preview,
      preserving 33 original containers, 59 volumes and nine networks with zero
      unexplained differences. Interrupted attempts and guarded recovery remain
      documented; no failed attempt is claimed as acceptance.
- [x] Recorded exact changed paths, hashes, results and the verified CRLF-to-LF
      browser-evidence mapping in
      [SHOP_ONBOARDING.md](docs/development/SHOP_ONBOARDING.md).

This completes fictional-catalog local mechanics only. Approved real geography,
publication rules, nationwide acceptance, admin approval/MFA, operational
dashboards, booking and production remain outside this milestone; ISS-016–020
stay open. Dependency pins, persistent project configuration, the original
identity migration and unapproved geography candidates are unchanged. The
35-path working tree remains local on `main / f57d75b`; the index is empty.
Nothing was staged, committed, pushed or deployed.

## 2026-10-13 — Geography reconciliation and validation tooling

- [x] Verified clean `main / bb1cda30a17cb874cc7fb966f34ca29a20713bcc` before
      work. Preserved original candidate/metadata and all eight pinned source files.
- [x] Added offline deterministic research and separate adoption validation,
      with no import operation or dependency changes. Derived data preserves all
      3,722 source identities and records each proposal's evidence and unresolved status.
- [x] Reproduced 2,030 supported governorate proposals through 15 explicit code
      rules; retained 1,692 unresolved mappings and 402 unknown subdivision parents.
      Triaged 224 slug groups without merges and proposed 623 unapproved URL alternatives.
- [x] Passed 13 targeted Node tests, byte-for-byte research reproduction and
      expected adoption rejection (exit 2). The [geography study](docs/development/GEOGRAPHY_DATA_DECISION.md#reproducible-reconciliation-checkpoint--2026-10-13)
      records exact commands, formatting/lint results, source hashes and approval gaps.

No catalog, reviewer sign-off, maintenance owner or nationwide coverage is approved.
Existing application/runtime results are reused historical evidence: **onboarding
mechanics verified with fictional locations**. No runtime suites, Docker/WSL,
database mutation, deployment, staging, commit or push were performed for this task.
Historical resource-preservation comparisons are not fresh inventory observations;
current Docker inventory remains unverified. ISS-016–020 remain open.

## 2026-10-13 — Admin TOTP code and offline checkpoint; runtime blocked

- [x] Captured clean main at 69ad83ebbb3698472aadbc9afd65e21cdc5816d0 before edits.
- [x] Added protected admin entry, transient provider enrollment/confirmation,
      subsequent challenge, minimal landing/API and one unapplied forward migration.
- [x] Extended the owned disposable harness with SQL/Auth/PostgREST/browser
      acceptance and live type-generation steps. No target was created or started.
- [x] Passed 23 unit tests, typecheck, lint, offline harness guards, six RFC TOTP
      vectors and local-endpoint rejection checks. Final commands/hashes are in
      [ADMIN_MFA.md](docs/development/ADMIN_MFA.md).
- [x] Completed one independent focused review. Removed the pending-factor
      unenroll race; added sensitive-screen layout, genuine action CSRF and admin
      password-recovery acceptance coverage. These runtime tests are unexecuted.
- [ ] Apply/reset/test migration, regenerate types and pass genuine admin
      SQL/API/browser plus affected identity/account/onboarding regressions.

Read-only Docker discovery returned the missing dockerDesktopLinuxEngine pipe.
No Docker/WSL maintenance, database changes, provisioning, preview or cleanup
mutation occurred. Historical resource comparisons remain historical; current
inventory is unverified. D2 and ISS-016–020 stay open; ISS-021 records the new
runtime blocker. No real geography is approved. Prior acceptance remains
**onboarding mechanics verified with fictional locations**.
Nothing was staged, committed, pushed or deployed.

## 2026-10-13 — Admin TOTP runtime acceptance and scoped cleanup

- [x] Resumed main/69ad83ebbb3698472aadbc9afd65e21cdc5816d0, empty index; verified
      the inherited 31-file inventory and all 38 recorded hashes before edits.
- [x] Diagnosed execution identity/access separately from daemon availability;
      reached explicit local desktop-linux with native PowerShell, without repair
      or shared-engine changes. Captured a fresh 34/60/10 resource baseline.
- [x] Completed guarded admin-all on maw3ady-identity-20261013203043-b5df13:
      14 identity SQL groups, three admin catalog groups, nine onboarding API and
      nine browser groups, nine admin API and seven browser groups, and 12 account
      browser groups. Genuine provider AAL2, revocation, old-token factor removal,
      forbidden-removal race, recovery/no-bypass and sensitive-output checks pass.
- [x] Seed-free five-migration reset, atomic rollback, no-pending apply, security
      advisors (zero issues) and live generated types pass. All 77 runtime source
      hashes match the successful run. Login return and CLI parsing corrected;
      precise failures and targeted review corrections retained in ADMIN_MFA.md.
- [x] Owned cleanup and fresh final inventory preserve all 34 containers, 60
      volumes and 10 networks, including stopped resources. No owned app process
      or listener remains. Historical evidence is labeled separately.

ISS-021 is resolved locally. D2, sensitive MFA recovery (provider 401/insufficient_aal),
real provisioning, factor replacement/removal, production and ISS-016–020 remain
open. No real catalog was adopted: **onboarding mechanics verified with fictional
locations**. The report contains exact commands, current hashes, all failed
attempts and the final 35-file inventory (31 inherited plus four added to scope).
Nothing was staged, committed, pushed or deployed.

## 2026-10-14 — Shop application review implementation contract (proposal only)

- [x] Verified clean main at 71cf6830c3b8226cb6a085b6f430eb6c923ad2b2, empty index,
      repository identity and expected GitHub origin before documentation edits.
- [x] Added [SHOP_APPROVAL_CONTRACT.md](docs/development/SHOP_APPROVAL_CONTRACT.md):
      separate role/action permissions, self-review exclusion, exact projections,
      lifecycle/owner outcomes, immutable trial/URL rules, atomic decision/audit,
      retry/concurrency/revocation contract and later isolated acceptance plan.
- [x] Surfaced the unapproved owner-only role policy, narrow DEC-035 extension,
      owner-visible reason, deferred rejected edits and authorization-point timing
      in one P1–P7 approval table. No new business authority is approved.
- [x] Reviewed source references and local links/anchors; pinned Prettier check
      for the new contract and Git whitespace checks pass. Historical evidence
      and completed MFA review were preserved; no runtime suite was repeated.

Validation commands: pinned Node 20.20.2 with
`node_modules/prettier/bin/prettier.cjs --check docs/development/SHOP_APPROVAL_CONTRACT.md`;
`git -c core.safecrlf=false diff --check`; local Node filesystem/heading validation
of Markdown links in all seven changed documents; final Git inventory/index checks.
Only documentation changed: DECISIONS.md, DONE.md, IMPLEMENTATION_CHECKLIST.md,
ISSUES.md, REMAINING.md, STRUCTURE.md and the new contract. Existing trackers retain
historical entries and unchecked implementation/acceptance gates.

No application, migration, dependency, geography input or runtime evidence change.
No database/Docker/WSL operation, preview, staging, commit, push or deployment.
The 34-container/60-volume/10-network cleanup comparison is historical evidence,
not a fresh inventory. D2 recovery/provisioning/delegation, real catalog and
production gates and ISS-016–020 remain open. Acceptance remains **onboarding
mechanics verified with fictional locations**; shop decisions are proposed only.

## 2026-10-14 — Bounded shop application review and decisions

- [x] Recorded the user-approved P1–P7 rules in DEC-040–046; inherited proposal
      documentation and all real-data/recovery/provisioning gates remain preserved.
- [x] Added two forward migrations, four restricted RPCs, exact projections, review
      fingerprints, immutable decision receipts and atomic status/audit attribution.
- [x] Implemented owner-admin queue/detail/decision UI and narrow read-only owner
      outcomes with unchanged trials, URLs, submission quotas and pending replay rules.
- [x] Corrected one focused independent review and concrete runtime findings;
      failures and qualified diagnostic inferences remain in the acceptance report.
- [x] Completed guarded `shop-review-all` on `maw3ady-identity-20261014132544-ba470c`:
      14 identity SQL, 15 review API/five browser, nine onboarding API/nine browser,
      nine MFA API/seven browser and 12 account browser groups. Seven-migration
      seed-free reset, rollback probes, tracking/no-pending apply, grants/RLS/advisors
      and live generated types passed. All 91 final runtime hashes match.
- [x] Production build and 30 unit tests pass on unchanged final application
      inputs; final lint, strict TypeScript, formatting and harness guards pass.
- [x] Ownership-verified cleanup preserved the fresh 34-container/60-volume/10-network
      baseline, including stopped resources; zero differences and no preview remain.

[SHOP_APPROVAL.md](docs/development/SHOP_APPROVAL.md) records exact commands,
results, source/configuration hashes, focused review corrections, cleanup and the
35-file inventory. Acceptance is **onboarding mechanics verified with fictional
locations**. No publication, operations, paid entitlement or sensitive MFA recovery
is enabled; G1, D2 and ISS-016–020 remain open. Nothing staged, committed or pushed.

## 2026-10-14 — Owner service-management contract and documentation reconciliation

- [x] Verified clean `main`, empty index, expected origin and HEAD
      `27aa5ab15ae5e9a61f555c12371cac5f8bc62d30` before editing. Read mandatory
      governance sources in order and inspected actual migrations, subscriptions,
      authorization helpers, owner projections/routes and nearby tests.
- [x] Added [OWNER_SERVICE_MANAGEMENT_CONTRACT.md](docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md):
      exact owner/capability and trial matrices, field/projection constraints, private
      activation/archive, versioned retries, atomic audit/history, fresh authorization
      timing and one bounded future implementation/acceptance/review task. S1–S6 are
      unapproved; no capability or new product decision is marked implemented.
- [x] Reconciled README with the current local identity/onboarding/MFA/review
      checkpoint. Added supersession pointers beside historical proposal status in
      DECISIONS, ISSUES and the schema/security review. Original decisions, historical
      evidence and this log's earlier entries are preserved.
- [x] Explicitly surfaced the seven-day billing grace versus free-trial access
      choice, late-approval/no-renewal consequence, legacy broad role/public grants,
      online-bookable defaults, form/SQL limit differences and mutable/cascading
      history examples. Recommended resolutions remain proposals.

Validation performed with pinned Node 20.20.2 and repository Prettier 3.9.6:
`node_modules/prettier/bin/prettier.cjs --check README.md docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md`
passes. Existing tracker formatting is retained to avoid unrelated reflow. Local
Node filesystem/Markdown-heading checks cover links/anchors in all ten changed
documents; whitespace checks cover tracked diffs and the new contract.
`git -c core.safecrlf=false diff --check` passes (exit 0). The explicit new-file
`git diff --no-index --check -- NUL docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md`
returns the expected diff exit 1 with no whitespace diagnostics; the local
new-content whitespace/fence check also has zero findings. Final inventory/index
checks confirm documentation-only scope. No application/runtime suite was repeated.

Read-only SHA-256 comparison: all 91 runtime inputs in SHOP_APPROVAL.md still
match its successful historical evidence; no mismatch. Eight original acceptance/
study reports and approved contracts checked before/after remain byte-identical.
This is fresh source-preservation evidence, not fresh runtime acceptance. Docker
34/60/10 cleanup comparisons remain historical; no engine inventory was queried.

Exact task inventory (nine modified tracked files and one new contract):
`README.md`, `DECISIONS.md`, `DONE.md`, `IMPLEMENTED.md`, `REMAINING.md`,
`ISSUES.md`, `IMPLEMENTATION_CHECKLIST.md`, `STRUCTURE.md`,
`docs/development/SCHEMA_SECURITY_REVIEW.md`,
`docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md` (new). No application,
migration, type, dependency, geography input or runtime-artifact change. No
database/Docker/WSL/remote/deployment operation, preview, stage, commit or push.

DEC-001–046 remain unchanged. Geography adoption/maintenance/nationwide coverage,
publication/booking/billing, delegation, D2 provisioning/recovery, production and
ISS-016–020 remain open. Existing acceptance remains **onboarding mechanics
verified with fictional locations**; owner service management is proposed only.

## 2026-10-14 — Private owner service management, isolated acceptance

- Completed approved S1–S6 / DEC-047–052 with two forward migrations, four
  restricted RPCs, exact private projections and owner list/detail/create/edit/
  activation/archive UI. Existing seven migrations and dependency pins are unchanged.
- Original consistent trial controls new writes; authorized reads and exact
  immutable receipt recovery survive expiry/unavailable entitlement. Receipt,
  audit and required price/duration/buffer history commit atomically.
- Fresh evidence: 14 service API groups, 12 observed authorization/expiry barriers,
  nine browser groups at 320/390/1440 widths, reconstruction/rollback/grants/RLS/
  generated types and no advisor issues. Affected onboarding/review evidence is
  reused only with the exact input comparisons in the report.
- One focused independent review and targeted corrections completed, including
  positive password AMR for provider OTP recovery/confirmation separation.
  Normal AAL1/AAL2 sessions work; OTP-only sessions require separate password login.
- Unit tests: 36/36; lint, typecheck, formatting and production build passed.
  Failed attempts and harness corrections are preserved, not relabeled as passes.
- Fresh cleanup preserved all 34 containers, 60 volumes and 10 networks, including
  27 non-running containers. Stable metadata matches the original fresh baseline;
  no owned preview remains. No staging, commit, push, deployment or shared maintenance.
- Acceptance: **isolated service mechanics with fictional locations**. Onboarding
  remains **onboarding mechanics verified with fictional locations**. Geography,
  billing, publication/booking, delegation, D2 provisioning/recovery, legal retention,
  production and ISS-016–020 stay open. Exact files, commands, failures, source
  hashes and cleanup: [OWNER_SERVICES.md](docs/development/OWNER_SERVICES.md).

## 2026-10-14 — Private owner hours and closures contract (unapproved)

- Inspected clean main at 0b80ef8fff7242356c431b7ea108f1a4a7ad987e, origin
  https://github.com/Maw3ady/maw3ady.git, empty index; read mandatory sources,
  actual migrations/types, service identity/trial helpers, routes/tests and
  scheduling/privacy/history references.
- Created [OWNER_HOURS_AND_CLOSURES_CONTRACT.md](docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md):
  H1–H7 propose owner-only private weekly hours and one-off closures, exact
  calendar/DST inputs, original-trial writes, retained reads/receipts, versions,
  immutable history and fresh post-lock authorization. Two forward migrations,
  five tables, six RPCs and one bounded later implementation/acceptance task.
  No new active DEC identifier or approved hours capability.
- Required date-fns/date-fns-tz packages are absent from manifest, lock and install.
  H7 proposes explicit 4.1.0/3.2.0 additions for later approval; no dependency changed.
  Verified named 2026 Beirut examples against Node 20.20.2 / ICU 78.2 / tzdb 2025c
  and the corresponding upstream rules. This was documentation example inspection,
  not application/database or booking-time DST acceptance. ISS-006/D4 stay open.
- Reconciled current-status wording to retain the DEC-047–052 private-service
  exception while keeping hours, public/booking and wider operations unimplemented.
  All 107 service runtime input hashes still match; the
  [service report](docs/development/OWNER_SERVICES.md) and its precise API/browser
  evidence reuse remain unchanged. No service review or runtime suite repeated.
- Documentation validation: initial Prettier check identified two changed files;
  formatting corrected and checks passed. Local file links/anchors and whitespace
  passed. This new DONE entry was formatted separately; its entire inherited
  prefix is preserved. No source/reference or original acceptance report rewritten.
- Exact task inventory: README.md, IMPLEMENTED.md, REMAINING.md, ISSUES.md,
  IMPLEMENTATION_CHECKLIST.md, STRUCTURE.md, DONE.md,
  docs/development/SCHEMA_SECURITY_REVIEW.md (eight modified tracked documents),
  docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md (one new contract).
- No application, migration, generated-type, dependency, Docker/WSL/database,
  remote environment or deployment changes; no preview started, stage, commit
  or push. Historical 34/60/10 cleanup comparisons are reused reference evidence,
  not a new inventory. Geography/nationwide, billing, publication/booking,
  delegation, admin provisioning/recovery, legal retention, production and
  ISS-016–020 remain open. Service acceptance remains isolated service mechanics
  with fictional locations; onboarding's fictional-location boundary is preserved.

## 2026-10-22 — Private owner hours implementation and isolated acceptance

- Approved H1–H7 as DEC-053–059 and implemented two forward migrations, five forced-RLS tables, six restricted RPCs, generated database types and protected owner weekly/closure forms. Whole-week versions, explicit Beirut calendar/DST input, immutable receipts/history/audit and exact retry use fresh post-lock authorization. All nine older migrations and historical reports remain unchanged.
- Added exact date-fns 4.1.0/date-fns-tz 3.2.0 after official compatibility/advisory checks; 639 unrelated lock records unchanged. Production audit had zero findings; 12 pre-existing development entries remain under ISS-017.
- Fresh current evidence: four SQL groups, 16 API groups/16 observed barriers, four genuine-session not_after/unconfirmation barriers, a genuine real-clock read-refresh failure/correction, and nine browser groups. Affected service/onboarding/review regressions passed. Final runtime inputs match 134/134; reused API/Auth inputs are mapped explicitly. Prior 49 unit tests and three new read tests passed; no new combined full-suite run is claimed. Strict TypeScript, production build, lint and applicable formatting checks passed.
- One focused independent review plus targeted follow-ups corrected transaction, browser-navigation and read-refresh findings. ISS-022 is closed. **Milestone remains implemented but not fully verified:** historical Run18/19 read failures remain unattributed under ISS-023; later passes do not resolve causation. No identical rerun was performed without a new diagnostic reason.
- All 21 disposable targets received ownership-verified cleanup. Final selected-engine comparison at 2026-10-22T20:21:12.222Z preserved 36 containers (27 stopped), 62 volumes and 12 networks with zero differences; no owned preview/listener remains. Persistent Maw3ady, ERP/MSP, image-delivery and unrelated resources were preserved.
- DONE history received only requested formatting corrections after Markdown-tree equivalence; original bytes and the formatted historical prefix are preserved. This entry is appended to that prefix. No staging, commit, push, deployment or remote operation occurred; main/0b80ef8fff7242356c431b7ea108f1a4a7ad987e and empty index remain.

See [OWNER_HOURS_AND_CLOSURES.md](docs/development/OWNER_HOURS_AND_CLOSURES.md) for commands, failed attempts/corrections, exact files/hashes, reuse limits, review, screenshots and cleanup evidence.

## 2026-10-22 — Bounded ISS-023 evidence disposition

- Completed the user-requested read-only analysis of Run18/19 failures, Run20/21 evidence, source changes and acceptance requirements. The focused reviewer supports outcome 1: verified isolated private owner hours/closures may proceed with historical causation unknown. ISS-023 is closed as that local acceptance blocker through its existing reviewed-disposition criterion.
- Run18 and Run19 remain failed. The separate genuine read-refresh defect and verified correction are not asserted as their historical cause. Both failed transitions remain required and pass in the final source-bound browser evidence; diagnostics improve future discrimination but cannot reconstruct missing original observations. No assertion, entitlement, tenant boundary or excluded capability was waived.
- All 134 accepted runtime inputs still match, and 312 retained Run18–21 artifacts are unchanged. No suite, reconstruction, browser/application process, package or infrastructure operation ran. Existing cleanup evidence remains historical; no new inventory is claimed. Fictional geography, production and all excluded-capability boundaries remain intact.
- Reconciled current trackers and added [OWNER_HOURS_ISS023_REVIEW.md](docs/development/OWNER_HOURS_ISS023_REVIEW.md). This supersedes the preceding current-status blocker without rewriting that checkpoint. Git remains main at 0b80ef8fff7242356c431b7ea108f1a4a7ad987e with an empty index; nothing staged, committed or pushed.

## 2026-10-23 ? Private owner staff catalog proposal

- Began on clean main at 4d307b486ca91b82ab74618fe388b9791dd314b9 with an empty index. Inspected mandatory decisions/trackers, schema/security findings, accepted service/hours contracts, eleven migrations, current owner modules and nearby tests; no staff catalog/assignment implementation exists at that checkpoint.
- Added [OWNER_STAFF_CONTRACT.md](docs/development/OWNER_STAFF_CONTRACT.md), an unapproved ST1?ST7 proposal covering owner/trial authority, retained reads and exact replay, independent staff identity, minimal fields, same-shop assignments, private eligibility, terminal archive, exact projections/commands/errors, full aggregate history and fresh post-lock authorization with its later-revocation limitation.
- Reconciled legacy Auth/profile links, public/delegated policies, active/bookable defaults, overrides, schedule-bundled creation and cascading history loss. Staff working hours/time off remain a separate subsequent milestone; catalog eligibility creates no available booking slots. No new DEC identifier or fixed migration/table/RPC count is approved.
- Included alternatives/consequences, a focused conditional acceptance plan and a ready-to-use task for after explicit approval. Existing owner/service foundations are sufficient for the smaller private slice; no new dependency or wider account, schedule, billing, geography or production capability is required or authorized.
- Updated only the necessary capability/remaining/issue/checklist/structure/schema-review pointers and this append-only entry. Documentation formatting, local links/new anchors and whitespace are checked separately; no runtime suite, application, package installation or infrastructure operation runs for this proposal. Historical acceptance reports, the ISS-023 disposition with unknown Run18/19 causes, fictional-location limits and all excluded capabilities are preserved. No stage, commit or push.

## 2026-10-23 - Isolated private owner staff catalog and service assignments

- Implemented approved ST1-ST7 as DEC-060-066 from main at `4d307b486ca91b82ab74618fe388b9791dd314b9`, preserving all eight inherited documentation changes and eleven older migrations. Two forward migrations provide five forced-RLS tables, five restricted RPCs, independent staff identities, same-shop assignments, one aggregate version and atomic immutable receipts/audit/full history. Generated public types come from the reconstructed disposable database. No dependency changed or was installed.
- Protected private forms retain original-trial-only new writes, authorized reads/exact replay after expiry, current verified password-backed owner authority and the documented post-authorization revocation/expiry limitation. Inactive creation, terminal archive, the 100-assignment cap and retained inactive/archived service links have isolated evidence. Staff profiles grant no account access or booking availability.
- Evidence: two SQL groups with migration rollback/reset/type checks; eight API groups; six boundary groups / 27 observed barriers; four final browser groups, nine responsive screenshots and nine settled contrast observations. All 58 unit tests, typecheck, lint, configured formatting and the final production build pass. One independent review and focused follow-ups corrected implementation, fixture timing, diagnostics and accessibility findings. Unchanged components are reused only with the explicit input/hash map in [OWNER_STAFF.md](docs/development/OWNER_STAFF.md); no failed or skipped check is called passed.
- Run12 final browser/build acceptance matches all 156 runtime inputs; manifest digest `fec708f58fc80f0e935fe515a67155b429f15fe0e995c3b9f48c7dfd4fb79bc7`. Historical failures and their recorded uncertainty remain intact, including the earlier hours ISS-023 disposition. All 312 retained hours artifacts remain preserved.
- Fresh selected-engine before/after comparison preserves 36 containers (27 stopped), 62 volumes and 12 networks with zero differences except ignored rotating health-log records. All 12 owned attempts were cleaned up; previews stopped and port 55435 has no listener. Persistent Maw3ady, ERP/MSP, image-delivery and unrelated resources were not altered.
- Updated current trackers and the dedicated acceptance report. Staff schedules/time off, delegation/invitations, uploads/public profiles, availability/bookings, billing, real geography, provisioning/recovery and production remain separate. Work is unstaged and uncommitted; no push or deployment.

## 2026-10-23 - Private owner staff schedules proposal

- Began on clean main at `574d4b50ae3bb8efdf216736b2d160fd10022ed8` with an empty index. Read current decisions/trackers, schema/security review, accepted staff/service/shop-hours contracts, relevant legacy sources and existing migrations/helpers/tests. Captured source and retained-evidence hashes read-only; no unexpected changes were present.
- Added [OWNER_STAFF_SCHEDULES_CONTRACT.md](docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md), an unapproved SS1-SS7 proposal: owner/trial-only writes and retained reads/replay, independent whole-week states and split intervals, retained outside-shop intent, future-only all-day/timed time off, inactive configuration and terminal archive, Beirut conversion and separate catalog/week/period versions with immutable history/audit/receipts and fresh post-lock authority.
- Made no new approvals or fixed migration/table/RPC counts. Reconciled legacy public/delegated access, paid-leave fields and destructive per-weekday history; documented alternatives, consequences, exact interfaces/errors/privacy, focused acceptance and a complete implementation task for later explicit approval. Current foundations suffice; no new dependency is required. No slots, account access, payroll or attendance capability is implied.
- Updated only necessary proposal/status pointers. DONE history is preserved as an exact byte prefix; decisions, runtime source, all thirteen migrations, dependency files, accepted reports and historical failure/evidence qualifications remain unchanged. Documentation formatting, local links/anchors and whitespace are checked separately. No runtime suite, infrastructure operation, installation, staging, commit or push is part of this proposal task.

## 2026-10-23 - Isolated private owner staff working hours and time off

- Implemented approved SS1-SS7 as DEC-067-073 from main at `574d4b50ae3bb8efdf216736b2d160fd10022ed8`, preserving all eight inherited documentation changes and thirteen older migrations. Two forward migrations add five forced-RLS tables, four restricted RPCs, separate weekly/period versions and atomic immutable receipts/audit/full history. Public types were generated from the reconstructed disposable database; no dependency changed or was installed.
- Protected forms preserve current password-backed accepted-owner authority, original-trial-only new writes, retained authorized reads/exact replay, independent whole weeks, outside-shop intervals, inactive configuration and archived read/replay-only access. Future time off uses Beirut calendar/DST rules and the approved start/expiry limits. The later-authorization limitation remains explicit; no account access or available slots are created.
- Evidence: 43 focused unit tests; SQL rollback/reset/grant/type/security checks; ten API groups; eight boundary groups with 50 completed observed barriers; six functional browser groups, nine responsive images and eighteen contrast observations. One independent review and targeted corrections cover implementation, test fixtures, reuse gates and capture privacy. The two failed earlier attempts remain recorded. Run03 functional evidence is retained with exact input mapping; its unmasked fictional-reason images are historical, while two fresh capture-helper/synthetic catch-path checks verify corrected redaction without claiming a full failure-handler rerun.
- Final manifest binds 184 runtime inputs, digest `900f7ffd24490f6281df9598d4ec9c01fab98281a15e0fa873740d734d0c0090`. All 312 historical hours artifacts plus three accepted staff reports remain unchanged. ISS-023's unknown Run18/19 causes and all earlier evidence qualifications are preserved. [OWNER_STAFF_SCHEDULES.md](docs/development/OWNER_STAFF_SCHEDULES.md) records exact commands, failures/corrections, hashes, reuse and the 42-file inventory.
- All three owned targets and previews were cleaned up; port 55435 is free and the focused browser closed. Fresh before/after inventory preserves 36 containers (27 stopped), 62 volumes and 12 networks. Four raw comparison differences were proven to be mount-array ordering only; complete mount records match after sorting, with no field removed. Original mismatch evidence is retained; only rotating health-log records are excluded. Persistent Maw3ady, ERP/MSP, image-delivery and unrelated resources remain preserved.
- Fictional geography remains mechanics-only. Availability/booking, resources/add-ons, delegation/invitations, uploads/public profiles, billing, real geography, provisioning/recovery, retention, recurring leave, payroll, attendance and production remain separate. Historical DONE content is an exact byte prefix. Work remains unstaged/uncommitted; no push or deployment.

## 2026-10-24 - Private owner availability proposal

- Inspected actual `main` HEAD `574d4b50ae3bb8efdf216736b2d160fd10022ed8`, latest subject `feat(staff): add private owner staff catalog and assignments`, commit time `2026-10-23T18:09:19+02:00`. Initial state was 42 staged staff-schedules paths, zero unstaged changes and zero untracked files: not a clean repository. The completed isolated staff-schedules checkpoint is present in the index/working files, not HEAD. Its historical empty-index evidence remains historical.
- Added [AVAILABILITY_CONTRACT.md](docs/development/AVAILABILITY_CONTRACT.md) as unapproved A1–A6 proposal only. Recommend a private one-date base-service schedule-fit preview, selected/Any qualifying staff, exact whole-interval service/buffer coverage, Beirut gaps/folds/week seams, bounded inputs/results, owner authority/read entitlement, one coherent snapshot and explicit non-reservation. Resources/add-ons/appointment occupancy are missing, explicitly unevaluated dependencies; no resource-free, bookable or public capability is inferred.
- Defined independent ordinary/DST expected results, tenant/privacy denials, work bounds, observed snapshot races, browser coverage, affected regressions and later transactional booking rechecks. ISS-005/006/007 and D4 remain open. Included staged implementation recommendations, a concise approval table and a complete implementation task to invoke only after approval. No fixed table/RPC counts or speculative infrastructure were selected.
- Updated only REMAINING, ISSUES, IMPLEMENTATION_CHECKLIST, STRUCTURE and this append-only DONE entry. DECISIONS, IMPLEMENTED, accepted contracts/reports, schema-security review, runtime source/tests, all fifteen migrations, generated types and dependency files retain their starting bytes. Original DONE bytes remain an exact prefix; all staged index entries are preserved.
- Documentation validation: installed Prettier with `--preserve-symlinks --preserve-symlinks-main`, Markdown parsing, new local links/anchors, terminology/diff review and unstaged whitespace checks. The first formatter invocation hit Windows `EPERM` resolving the Node path; the symlink flags resolved it without installation or permission escalation. Documentation-only UTC/calendar probes under Node 20.20.2, ICU 78.2, tzdb 2025c confirmed five literal labels plus weekday/horizon arithmetic; no application/database acceptance is implied.
- Inherited staged `git diff --cached --check` finding: `supabase/migrations/20261023191316_owner_staff_schedules_commands.sql:295`, new blank line at EOF. Preserved unchanged because runtime edits are excluded; no clean overall whitespace claim. Proposal changes stay unstaged, with the new contract untracked. No application/runtime suite, infrastructure operation, dependencies, staging, commit, push or deployment.


## 2026-11-02 — Approved private schedule-fit preview completed locally

- Completed A1–A6 / DEC-074–079 from `main` at `367e23b554e04efc2c6f16f07634758b82f71f99`, preserving the inherited partial implementation, original five-tracker/contract checkpoint and all historical evidence. Reconfirmed existing approvals without duplicate DEC identifiers. One forward migration, one protected computation entrypoint and an owner page implement exact private schedule fitting; no new application tables or dependency changes.
- Current accepted owners retain preview reads after expired/unavailable trial entitlement without restored writes. Full elapsed service/buffer containment, Beirut inverse intervals and fold occurrences, strict future/grid/horizon rules, bounded work, coherent snapshots, privacy and non-reservation are implemented. Appointments/resources/booking eligibility remain unevaluated and add-ons unsupported.
- Evidence: 20 SQL/calendar groups, 15 API groups, 11 boundary groups / 21 barriers / 24 observations, four supplemental groups, eight browser groups, actual five-second database cancellation and 30-second HTTP deadline. All eight affected regression suites pass through explicitly mapped components. Genuine fold UI evidence is reused only with unchanged relevant render/calendar/assertion mapping and fresh current-browser corroboration in four zones; actual history navigation and deterministic persisted-page event tests remain distinguished.
- All 124 unit tests, strict TypeScript, lint, configured/scoped formatting, migration rollback/reset/advisors, generated types and production build pass. One focused independent reviewer and follow-ups corrected private page context retention, elapsed-date fixtures, missing test declarations, genuine-session regression setup and guarded provider-fixture timing. Run16/17 failures and missing observations remain qualified; successful reruns do not diagnose them retrospectively. Run18's five remaining suites completed successfully.
- Fresh resource comparison: initial 41 containers / 63 volumes / 13 networks included interrupted owned Run15. Verified removal of its exact 5 / 1 / 1 resources and cleanup of all three new attempts leaves 36 containers / 62 volumes / 12 networks; all 27 previously stopped containers remain stopped, with zero unrelated metadata/state differences. All owned previews are stopped. Fifteen accepted migrations, the new migration, dependency files, historical artifacts and the accepted EOF whitespace exception remain preserved.
- [AVAILABILITY.md](docs/development/AVAILABILITY.md) records actual commands/results, failures/corrections, exact evidence mappings, working-file hashes/inventory, limitations, cleanup and final Git state. The complete application, public/customer availability, transactional booking, resources/add-ons, billing/publication, real geography and production retain their separate unfinished scope. Work remains unstaged and uncommitted; no installation, shared infrastructure modification, push or deployment.
