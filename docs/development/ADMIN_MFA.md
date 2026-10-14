# Local admin TOTP foundation — 2026-10-13

**Current status: disposable local runtime acceptance passed; ISS-021 resolved.** The original offline checkpoint
below is retained as historical evidence; its blocked/unapplied/unverified statements
describe that checkpoint, not the later runs. See [Runtime resume](#runtime-resume)
for fresh engine access, isolated attempts, corrections and results.

## Original offline checkpoint — retained history

**Code and offline checks complete; genuine runtime acceptance blocked.**
This is not production acceptance or verified admin runtime capability.

## Baseline and scope

Started from clean `main`, empty index, HEAD
`69ad83ebbb3698472aadbc9afd65e21cdc5816d0`, subject
`feat(geography): add reproducible reconciliation and adoption checks`.
Verified root `C:/Users/USER/Desktop/Maw3ady` and origin
`https://github.com/Maw3ady/maw3ady.git`. No inherited uncommitted work existed.
No staging, commit, push or deployment. DEC-039 records the bounded authorization.
Read the readiness addendum, decisions, identity/account/onboarding evidence and
schema security requirements. D2 delegated authority, sensitive recovery and real
provisioning stay open. No review queue, shop approval or business powers.

## Code behavior and authorization boundary

- Existing password login accepts only the bounded `/admin` return path. Own
  account shows an admin entry after a live self-state check. Ordinary account/shop
  flows have no MFA requirement added.
- `/admin` routes eligible AAL1 administrators to setup/challenge. Protected landing
  and `/admin/access` independently require provider-validated identity, live
  confirmed email, active admin membership and current TOTP-backed AAL2.
  Enrollment alone never grants access.
- Zero-argument `admin_access_state` returns only denied/setup/challenge/ready;
  `admin_landing` returns an authorized boolean or PT403. Neither accepts a target
  user. `admin_users` stays closed to ordinary direct reads/writes.
- The new non-login/non-inheriting/non-BYPASSRLS function owner has necessary
  SELECT columns only on admin_users and Auth users/sessions/factors, caller RLS
  and empty search paths. It cannot read factor secrets or write Auth. No directory,
  seed administrator, promotion endpoint or business grant exists.
- Claims alone are insufficient: the helper checks the live same-user session and
  its exact verified TOTP factor, plus JWT aal2/totp AMR. Recovery AMR is denied.
  Removed sessions/factors or revoked membership/confirmation deny subsequent
  protected requests even while a token still says aal2. Requests already
  authorized before revocation are not retrospectively cancelled.
- Setup/challenge/verify use the provider SDK through the existing request-scoped
  server-only HttpOnly session. Exact Zod fields, own live factors, POST and
  CSRF/Origin checks apply. Browser-supplied challenge IDs are rejected. Provider
  diagnostics become fixed messages; no browser client or service-role app access.
- QR/manual keys appear only in the successful caller's transient action response
  and component memory. Dynamic pages use private/no-store/CSP headers. GET never
  enrolls or returns keys. No application tables, URLs, Web Storage, logs,
  screenshots, traces, videos or HAR store secrets. Reload/navigation loses the
  display; pagehide clears it and BFCache restoration reloads.
- No application factor removal exists. Explicit additional setup retains pending
  provider factors, uses unique friendly names and rejects at three live factors.
  This preflight is not a transactional concurrency quota; provider limits remain
  authoritative (five in the owned disposable configuration). Verified-factor
  presence blocks enrollment; a post-enrollment state recheck suppresses material
  if access changes. At capacity fail closed. Automatic cleanup, verified-factor
  replacement/removal and lost-device recovery are not implemented.
- The process-local limiter permits ten admin attempts per ten minutes.
  Distributed production rate limiting remains a later gate. Dependency pins and
  persistent Supabase configuration are unchanged.

The single forward migration is `20261013164639_admin_totp_access.sql`. It is
**unapplied**. Prior migrations and generated database types remain unchanged.
`lib/admin/server.ts` explicitly declares forward RPC signatures; this is not
fabricated live generation evidence. Guarded reconstruction must generate/review
the live public types before runtime acceptance.

## Official sources and installed versions

Pins preserved: Node 20.20.2, npm 10.9.2, Supabase CLI 2.110.0, Next 15.5.27,
supabase-js/auth-js 2.109.0. Installed SDK source was inspected alongside:

- [Supabase TOTP guide](https://supabase.com/docs/guides/auth/auth-mfa/totp)
- [Enrollment API](https://supabase.com/docs/reference/javascript/auth-mfa-enroll)
- [Verification API](https://supabase.com/docs/reference/javascript/auth-mfa-verify)
- [Unenroll API](https://supabase.com/docs/reference/javascript/auth-mfa-unenroll)
- [Assurance API](https://supabase.com/docs/reference/javascript/auth-mfa-getauthenticatorassurancelevel)
- [Pinned Auth MFA implementation](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/api/mfa.go)
- [Pinned Auth session model](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/models/sessions.go)
- [Provider changelog](https://supabase.com/changelog)

Auth v2.193.0 is the previously recorded image, not a newly observed running
server. Its source evaluates live session assurance in unenroll and downgrades
sessions on removal; runtime effects still require acceptance. No provider
wrong/reused/expired-code HTTP outcome is claimed from source inspection.

CLI discovery used local `--version`, `migration new --help` and
`db advisors --help`. Local file creation used
`node_modules/.bin/supabase.cmd migration new admin_totp_access`.
No advisors, reset or other database command ran.

## Fresh offline verification

Commands used the pinned executable, represented here by `$node20`:

```powershell
$node20 = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe'
& $node20 node_modules/vitest/vitest.mjs run
& $node20 node_modules/typescript/bin/tsc --noEmit
& $node20 node_modules/eslint/bin/eslint.js . --max-warnings=0
& $node20 scripts/test-identity-db.mjs selftest
& $node20 tests/admin/selftest.mjs
& $node20 node_modules/next/dist/bin/next build
git diff --check
```

| Check                     | Actual result                                                                      |
| ------------------------- | ---------------------------------------------------------------------------------- |
| Vitest                    | 23 passed, five files; ten admin policy/action tests use offline provider doubles  |
| Strict TypeScript         | Exit 0                                                                             |
| Repository ESLint         | Exit 0                                                                             |
| Existing harness selftest | Exit 0; environment/target/binding/path/credential-safe guards                     |
| Admin selftest            | Exit 0; six RFC 6238 SHA-1 vectors and unsafe endpoint rejection before connection |
| Production build          | Exit 0; Next 15.5.27; admin routes dynamic; no preview started                     |
| Formatting / whitespace   | Final commands and results below                                                   |
| SQL/Auth/API/browser      | **Not run — blocked**                                                              |
| Live generated types      | **Not run — blocked**                                                              |

Initial unit run failed one existing redirect assertion because `/admin` became
an authorized return path (22 passed, one failed). Corrected its forbidden example
to `/admin/team`; final 23 passed. Early build evidence was superseded by the
successful post-review rebuild. No failed runtime attempt is called a pass.

## Guarded acceptance prepared, not executed

After the operator independently restores Docker, first perform read-only engine
and inventory/ownership checks. Do not repair/restart Docker or WSL here.
The existing guarded harness must generate a new owned target:

```powershell
& $node20 scripts/test-identity-db.mjs admin-all
# Optional database-only reconstruction/privileges/types checkpoint:
& $node20 scripts/test-identity-db.mjs admin-db
```

`admin-all` runs the existing identity reconstruction/tests, seed-free onboarding
reconstruction, then admin migration rollback and fresh five-migration reset,
tracking, privileges and type generation. Onboarding API/browser regression installs
fictional fixtures only after reconstruction; admin API/browser and account browser
regression follow. Engine/project/port ownership, source-integrity and scoped
cleanup guards stay in force. Identity-only historical catalog tests remain at
their original one-migration stage; final-schema acceptance adds actual profile
and membership isolation. These steps are prepared, not successful runtime results.

Prepared checks cover genuine signup/local confirmation/password login, enrollment
alone denied, provider-issued AAL2, ordinary MFA and genuine pending-shop owner
denial, metadata spoofing, wrong/expired/cross-user factors/challenges, privileged
aging of a genuine challenge, recorded provider reuse outcomes, genuine-claim SQL
and direct DML denials with persisted comparisons, own safe profile positive and
mixed-field/cross-user negatives, membership/confirmation revocation, independent
sessions, refresh/logout and test-only provider removal with old-AAL2 denial.

Browser checks cover keyboard setup/challenge, QR/manual accessibility, 390px/1440px
sensitive-screen/landing layouts, reload loss, retained abandonment, no Web Storage,
no-store/HttpOnly output, revocation/logout, ordinary denial, foreign Origin and
genuine same-origin action CSRF tampering with persisted factor-count checks.
No admin screenshots are taken. Existing forgot/recover/reset UI is exercised for
an enrolled administrator: success must still lead to a new login challenge;
provider refusal is explicitly reported as an open recovery gate with the factor
preserved. That conditional outcome must not be called successful password recovery.

Privileged fixture setup is injected only through the guarded owned connection for
disposable memberships, time and revocation fixtures. Accounts, sessions, factors
and challenges use ordinary provider operations. No provider admin SDK or fabricated
MFA token is used. Provider behavior and browser accessibility remain unverified.

## Focused independent review and corrections

One read-only independent review was completed; it did not establish runtime results.

| Finding                                                                                       | Correction                                                                                                                                                          |
| --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High: pending-factor discard could race confirmation; provider uses live session AAL          | Removed every application discard/unenroll path; retain factors, explicit bounded extra setup, cap failure and post-enroll live setup recheck; tests reject removal |
| Medium: sensitive-screen layouts and genuine same-origin action CSRF were missing             | Added setup/QR/challenge widths/keyboard checks and actual action interception changing only CSRF; compare persisted factors                                        |
| Medium: provider recovery alone did not exercise the existing app reset flow for an MFA admin | Added forgot/recover/reset journey, subsequent challenge and factor persistence; provider refusal remains an explicit open gate                                     |

Browser login/logout labels were also aligned with existing copy. Corrected runtime
checks are written but remain unexecuted.

## Runtime blocker and resource preservation

Read-only `docker context show` returned `desktop-linux`. The command
`docker info --format '{{json .ServerVersion}}'` failed because
`//./pipe/dockerDesktopLinuxEngine` was absent. PowerShell's wrapper returned zero
despite the native error; no server version or inventory was obtained (ISS-021).

No disposable target, membership, preview or runtime was created in this task.
No cleanup mutation was necessary; no owned preview was left running. No Docker/WSL
restart, maintenance, pruning, remote Supabase or deployment. Persistent
`maw3ady-local-65db96c`, ERP/MSP, image-delivery and unrelated resources were not
touched. **Current Docker inventory is unverified.** Earlier onboarding resource
comparisons are historical observations, not fresh evidence.

Unchanged earlier components retain historical evidence only. New middleware,
account-entry and migration changes require affected runtime regressions; old
acceptance cannot prove the new MFA behavior.

## Open boundaries

ISS-016–020 remain open, with ISS-021 added. D2 delegated authority, sensitive
recovery, provisioning, break-glass, recovery codes and verified-factor replacement
remain separate. No production or nationwide acceptance. All 3,722 geography source
identities/inputs remain preserved; 2,030 supported mapping proposals and 623 URL
alternatives remain unapproved. Unresolved mappings/parents, maintenance ownership
and nationwide completeness stay explicit. No geography work or adoption occurred.
The existing label remains **onboarding mechanics verified with fictional locations**.

## Source hashes and exact changed paths

Hashes below identify raw on-disk bytes, not new runtime evidence. Line-ending
changes require rehashing before reuse. Coverage includes changed implementation,
tests, harness/migration and relevant unchanged configuration/types. Documentation
is excluded from its own hash table to avoid self-reference.

Final formatting command (exit 0) extends the package's normal format scope to
the added components, harness and acceptance code plus this report:

```powershell
& $node20 node_modules/prettier/bin/prettier.cjs --check 'app/**/*.{css,ts,tsx}' 'lib/**/*.ts' '*.{json,mjs,ts}' components/admin scripts/admin-harness.mjs scripts/onboarding-harness.mjs scripts/test-identity-db.mjs tests/admin docs/development/ADMIN_MFA.md
```

Inherited tracker formatting/history was preserved; full Markdown reformatting
was excluded from the final change. The new report and new tracker sections were
formatted. `git diff --check` passes. Scoped changed-file scanning found no private
key blocks, secret API keys, bearer JWTs, GitHub tokens or credential-bearing
PostgreSQL URLs. This is a scoped check, not a production secret audit. No runtime
artifacts, captured mail, credentials or temporary evidence are in the change list.
The package/lock/version files, persistent Supabase config, generated types and
geography inputs/tooling have no Git diff. Final main/HEAD remain at the baseline;
the index is empty. Nothing was staged, committed or pushed.

| Path                                                             | SHA-256                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| .node-version                                                    | 5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3 |
| .nvmrc                                                           | 5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3 |
| app/account/page.tsx                                             | 8b95c041151f37245e7c99cc0ea22739834cea1973c772fd80a20fa98ee2d732 |
| app/admin/access/route.ts                                        | c6fa553d700fa373eee7058fd7b4588dbe68ee3b40d62d415280205572abedeb |
| app/admin/mfa/page.tsx                                           | 09eb02ff46dd8753f5a174b3a24a12abb81af390e7b172416a2be8bbc1094d3e |
| app/admin/page.tsx                                               | 6bd1963a7837ae233db3c2a7c9cbee5c557aa170a1174963fbe97181c3d0bfad |
| components/admin/mfa-form.tsx                                    | c2a672d26bfbb90e261122e1ff6c0c079ea333c214abbef0d85f671d4ae13a1f |
| lib/admin/actions.test.ts                                        | 094811024067a12724a63c2075857ea8ff28b6e6fc0a202f7f92a099817059bd |
| lib/admin/actions.ts                                             | a8816756a45bbefa8890637467ef2b9d232004348a999838e44e5d56e2df6986 |
| lib/admin/policy.test.ts                                         | a083e78b2bd32481cbf2a3256ce23c3a0c9a00578a9f5e4dc47b802a8f292891 |
| lib/admin/policy.ts                                              | aaff794e0a565f5feb568470ab82be20536b4494b4745a4c9c46dc2009baa615 |
| lib/admin/server.ts                                              | 1ba8ba1bc4ebf94149ada2b27be8c6c7907bad2ddd5358ab6e8dc711ae29ef0d |
| lib/auth/actions.ts                                              | ad15347b751c275ef98f5c85b6174b5dc3474fdaefaaff806daf58fbeffcceb8 |
| lib/auth/client.ts                                               | c15d806e57b45fd68ee08248be4ae455b57ff14d01ee80159fa36f30e06c4e8e |
| lib/auth/config.ts                                               | cf53b7b4269a26f351c2e043cc5901556b09349bfc5b4fae7d885a103d52d559 |
| lib/auth/policy.test.ts                                          | e907746a242afe1b33237b545f5ea572ed84ab58147033704509e74ea3892927 |
| lib/auth/policy.ts                                               | 03d6912d54cf295c97bdcaeea6cc36c96e5bb05889a5c170a6b112091d86ad0e |
| lib/auth/runtime.ts                                              | b1746f44618c48ef8bf41ef31f48064abc45d2825d129ec9d223e6bf4da82839 |
| lib/auth/server.ts                                               | 2919dbaf4bb2ce9cb1759cfe80285cc1477b9cf83e4f7aa0b12be94cdc877976 |
| lib/i18n/admin.ts                                                | d096ac98b35f12ae71b426a13f8ed5763596540bb07686823dc106a190b7ddf3 |
| middleware.ts                                                    | 5aff775adafd7220dadffb03710da26e95def0f7017d0ec147b8b47bd97154d9 |
| package-lock.json                                                | 6d14da363ac22e88f8232d0d006438f9a2afb289b25aad3b83abae0e4e2fdeef |
| package.json                                                     | b28be87a7527c63748aefd50fbbfcb76937b8a8d152d45cc7aa55c80cbd9daae |
| scripts/admin-harness.mjs                                        | ae6c52fc52ca5d8744100be152109d97a03775a7f38c55981822a360015a17d9 |
| scripts/onboarding-harness.mjs                                   | 51c33df91cc9b304e1f6424c0e9bf1ede5aaa1f7a001276a6e934c25031280b0 |
| scripts/test-identity-db.mjs                                     | 9dabbe401dca604f790f2683432252e882e3bc1192ce302cce3405e85c0e9e87 |
| supabase/config.toml                                             | 81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003 |
| supabase/migrations/20261009000001_identity_foundation.sql       | 1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120 |
| supabase/migrations/20261010000001_onboarding_reference_data.sql | 2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace |
| supabase/migrations/20261010000002_pending_shop_aggregate.sql    | 1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52 |
| supabase/migrations/20261010000003_onboarding_commands.sql       | 2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036 |
| supabase/migrations/20261013164639_admin_totp_access.sql         | b186180d9ca13c294b97bd5d2f8887abec334516bea3615b98d5fa1bf8294091 |
| tests/admin/acceptance.mjs                                       | c667e2eba97d1b717c5b456744d3a25486e70394faf191ac2439c3ae3f07038b |
| tests/admin/browser.mjs                                          | f8fbe36c130970719486c661a39e08ca57fb2f0a6e8b5e6567bd0cb3f6497af0 |
| tests/admin/selftest.mjs                                         | 3adc7b77264abf6cd6a0a7e9979020b4cce812d2027325115b02c60635ab19fc |
| tests/admin/totp.mjs                                             | fa085e95e72451bf15820fa4472dcc1778b4cb19e2bc0b2ab54e889d357df872 |
| types/database.types.ts                                          | 877329092976347d3310949d3b3c1fda5d298486e95515afe435314ac0732969 |
| vitest.config.ts                                                 | 695e978f57134bac5f66b6dac91d99b5eb0d4f9465a6c8a89da86e13ee2ac872 |

### Exact task inventory

14 modified tracked files; 17 new untracked files. All are this task's edits; no inherited uncommitted changes.

Modified:

- DECISIONS.md
- DONE.md
- IMPLEMENTATION_CHECKLIST.md
- IMPLEMENTED.md
- ISSUES.md
- REMAINING.md
- STRUCTURE.md
- app/account/page.tsx
- lib/auth/policy.test.ts
- lib/auth/policy.ts
- middleware.ts
- scripts/onboarding-harness.mjs
- scripts/test-identity-db.mjs
- vitest.config.ts

New:

- app/admin/access/route.ts
- app/admin/mfa/page.tsx
- app/admin/page.tsx
- components/admin/mfa-form.tsx
- docs/development/ADMIN_MFA.md
- lib/admin/actions.test.ts
- lib/admin/actions.ts
- lib/admin/policy.test.ts
- lib/admin/policy.ts
- lib/admin/server.ts
- lib/i18n/admin.ts
- scripts/admin-harness.mjs
- supabase/migrations/20261013164639_admin_totp_access.sql
- tests/admin/acceptance.mjs
- tests/admin/browser.mjs
- tests/admin/selftest.mjs
- tests/admin/totp.mjs

<a id="runtime-resume"></a>

## Runtime resume — 2026-10-13 (completed)

The original checkpoint above is retained. Resume verified expected main/HEAD,
empty index, exactly 14 modified tracked plus 17 untracked files, and all 38
recorded hashes before changing any input.

Execution diagnosis distinguished two boundaries. The default executor failed
before process creation (`helper_unknown_error: setup refresh had errors`). The
Node REPL runs as `MAHMOUDSLAPTOP\CodexSandboxOffline`; Docker failed with **access
denied** opening the USER Docker config/context metadata, not a missing daemon.
Approved native Windows PowerShell runs as `MAHMOUDSLAPTOP\USER`, Desktop edition
5.1.26100.9444 on Windows 10.0.26200, x64. Explicit
`docker --context desktop-linux info --format '{{json .ServerVersion}}'` succeeds
with 28.0.4, native exit 0. The endpoint is
`npipe:////./pipe/dockerDesktopLinuxEngine`. DOCKER_HOST, DOCKER_CONTEXT,
DOCKER_TLS_VERIFY, DOCKER_CERT_PATH, DOCKER_API_VERSION, DOCKER_CONFIG and WSL
overrides are unset. No ACL, engine setting, context, Docker/WSL lifecycle or
remote endpoint was changed.

Fresh inventory at 2026-10-13T18:08:31.2900648Z contains **34 containers, 60 volumes,
10 networks**: seven running, 25 exited and two created containers. This includes
the five persistent Maw3ady services, both running ERP stores, all stopped ERP/MSP
and image-delivery containers, and the stopped yes4041 PostgreSQL container.
Historical 33/59/9 counts are not the baseline. All current resources are preserved.
The first PowerShell JSON projection accidentally grouped array members into one
object; that rejected capture was retained separately, then corrected and checked
against the CLI ID/name counts before target creation.

| Owned attempt                          | Actual disposition                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| maw3ady-identity-20261013180839-5385a1 | 14 identity SQL groups and four-migration onboarding reconstruction/types passed. Admin CLI reset failed 42601: statement splitting truncated BEGIN ATOMIC at the nested CASE END, despite the whole-query PostgreSQL rollback probe accepting it. Scoped cleanup passed; zero differences/autonomous changes against fresh 34/60/10 baseline.                                                                                                                                                                                         |
| maw3ady-identity-20261013181541-444ee1 | Source-integrity guard rejected changed browser test input after a targeted-review correction. No admin acceptance claimed. Scoped cleanup passed with zero differences/autonomous changes.                                                                                                                                                                                                                                                                                                                                            |
| maw3ady-identity-20261013181807-b2ccd6 | Five-migration seed-free reconstruction, rollback/permissions, no-pending apply, live types and security advisors (zero issues) passed. Nine onboarding API/SQL and nine browser groups passed. Admin API stopped at a generic direct-denial assertion. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                                 |
| maw3ady-identity-20261013182612-982660 | Repeated reconstruction/advisors/onboarding checks passed. Credential-free request diagnostics located the admin API failure: unfiltered PATCH returned HTTP 400 / 21000 before the intended permission check. Genuine TOTP verification and protected RPC had returned 200. This partial result is not full admin acceptance. Cleanup again preserved all baseline resources.                                                                                                                                                         |
| maw3ady-identity-20261013183417-f3e29f | Reconstruction/advisors, nine onboarding API/SQL groups, nine onboarding browser groups and all nine admin API/SQL groups passed. Browser acceptance stopped at login/setup: the existing login form hardcoded /account and ignored the bounded /admin return parameter. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                |
| maw3ady-identity-20261013184447-768409 | Reconstruction, advisors and onboarding regressions passed. The added precise recovery probe rejected an incorrect expected status: Auth returned 401, not 403, for the AAL1 password update. No browser result claimed for this attempt. Scoped cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                                        |
| maw3ady-identity-20261013185405-f6899d | Reconstruction, advisors, onboarding regressions and all nine admin API/SQL groups passed, including exact 401/insufficient_aal recovery and crossed challenge-ID rejection. Browser confirmation reached the protected landing, then the overlapping forged-removal response assertion failed. Scoped cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                  |
| maw3ady-identity-20261013190206-14579f | Reconstruction, advisors, onboarding and admin API/SQL passed. Safe race diagnostics showed HTTP 200 with the CSRF error, not the expected invalid-operation result. This did not prove the intended operation denial. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                                                                  |
| maw3ady-identity-20261013191002-0a5e61 | Reconstruction/advisors/onboarding/admin API passed. The ordered multipart fix passed both forbidden-removal checks and persisted verified-factor protection. Browser independent-session challenge, revocation/logout and Origin/CSRF checks proceeded; the strict recovery-result assertion stopped the run. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                          |
| maw3ady-identity-20261013191853-64bc30 | Reconstruction/advisors/onboarding/admin API and browser race passed. The browser issued its protected GET immediately after clicking logout, before awaiting the logout action's completion; that race returned authorized access and correctly failed. The test now waits for the exact signed-out destination before checking denial. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                |
| maw3ady-identity-20261013192824-8520fa | Reconstruction/advisors/onboarding/admin API, browser race and synchronized logout passed. The recovery probe matched an unknown global alert before the form result. The installed Next route announcer also uses role=alert; the assertion is now scoped to the reset form, like the existing account harness. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                        |
| maw3ady-identity-20261013193606-c4cd01 | Reconstruction/advisors/onboarding/admin API and preceding admin browser checks passed. The form-scoped recovery result wait timed out. The existing action clears recovery authority after refusal, so the protected reset page can redirect before a notice remains visible. The revised test requires the genuine action response's exact fixed password-update failure, a safe destination/form notice, and cleared recovery session/grant cookies. Cleanup preserved the fresh baseline with zero differences/autonomous changes. |
| maw3ady-identity-20261013194601-e27c80 | Reconstruction/advisors/onboarding/admin API passed. All behavioral admin browser checks, including exact reset-action refusal, cleared recovery cookies and subsequent MFA requirement, passed before the final no-diagnostics assertion failed. Safe diagnostic classification was added without raw text/URLs; monitoring now covers every browser context. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                          |
| maw3ady-identity-20261013195449-c4d722 | All behavioral checks again passed; the only browser diagnostic was HTTP 404 for /favicon.ico, with no sensitive output. A static app/icon.svg using existing Maw3ady colors was added under the Next 15 icon convention. The zero-diagnostics assertion was retained. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                  |
| maw3ady-identity-20261013200302-a186b0 | Reconstruction/advisors/types passed. The production-build freshness guard rejected the icon because the existing build predated it. No application acceptance claimed; the build must be refreshed before retrying. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                                                                                                                                                                                    |
| maw3ady-identity-20261013200837-0ad8cc | Fresh production build, reconstruction/advisors/onboarding/admin API passed. A browser recovery transition wait stopped the run without an authorization assertion failure. The transition assertion was narrowed to completed HTTP action, exact safe routes/form notice, cleared recovery session/grant, real post-attempt password login and retained verified factor. Cleanup preserved the fresh baseline with zero differences/autonomous changes.                                                                               |
| maw3ady-identity-20261013202203-a71798 | Reconstruction/advisors, nine onboarding API groups, nine onboarding browser groups and nine admin API groups passed. Browser reset-action capture/body handling failed before recording status (transition null; no diagnostics). No full browser pass claimed. Cleanup preserved all 34/60/10 baseline resources with zero differences/autonomous changes.                                                                                                                                                                           |
| maw3ady-identity-20261013203043-b5df13 | Full admin-all exit 0. All reconstruction, SQL/API/browser and affected account/onboarding groups passed. Completed at 2026-10-13T20:40:36.978Z with all 77 runtime hashes matching, app exit 0 and owned cleanup passed; zero differences/autonomous changes.                                                                                                                                                                                                                                                                         |

The uncommitted, never-production-applied admin migration now uses SQL-standard
`RETURN (CASE ... END)` for the same scalar expression, retaining parsed dependencies,
ownership, privileges and predicates. A targeted follow-up of that correction
confirmed the security boundary was unchanged. It found an unhandled-rejection
risk in the new concurrent browser assertion; its promise now immediately settles
to a boolean so failures reach guarded cleanup. This was a narrow follow-up, not
a repeated broad review. Added genuine overlapping verification/forged-discard
and post-AAL2 discard attempts must preserve the verified factor in persisted
state. Local security advisors are now included in the guarded reconstruction.
Targeted formatting/lint checks passed. Further runtime results follow below.

The direct-DML test now targets the actual fixture administrator for PATCH/DELETE,
so PostgREST's safe-update filter requirement cannot hide the permission check.
The assertion still requires HTTP 401/403 and compares persisted memberships;
HTTP 400 is not accepted as proof of authorization denial. Failure diagnostics
record only method, normalized fixed path, HTTP status and bounded error code,
never bodies, credentials, mail or factor/challenge identifiers. Failed attempts
and cleanup comparisons remain in their ignored owned evidence directories.

The concrete login correction passes the existing allowlisted destination from
the server page to the form. Invalid/duplicate query values fall back to /account;
the action still independently rejects unsafe submitted destinations. No new
destination or authorization capability was introduced. Runtime tests now assert
the actual hidden destination and external/duplicate fallback. Recovery refusal
must use the explicit password-update error, rather than accepting any alert;
an ordinary provider request separately records whether the password update
requires AAL2. A cross-user challenge ID with an otherwise own factor/code is
also rejected. These corrections extend the inherited inventory by the login page
and existing account-form component, in addition to live-generated types.

The targeted follow-up found no authorization regression in that login fix. Two
test findings were corrected before the next run: assert successful issuance of
both genuine challenge controls before the crossed-ID negative, and use a fresh
password login after recovery instead of a possibly revoked pre-recovery session.
That fresh login must be AAL1 and denied admin access before a genuine challenge.
The browser's fixed refusal message is not treated as the provider's precise
error; the separate ordinary API observation supplies that evidence. The resumed
23-unit suite, strict typecheck, repository lint and production build all passed
after the login correction. No second broad review was performed.

The pinned [Auth v2.193.0 password-update implementation](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/api/user.go)
confirms HTTP 401 for insufficient AAL. The corrected probe requires 401 together
with the exact `insufficient_aal` code, or a successful update followed by a genuine
new login. Generic 4xx failures are not accepted. Credential-free diagnostics now
recognize Auth's `error_code` field as well as PostgREST's `code` field.

The overlapping action probe now disables automatic HTTP redirect following and
retains only status plus fixed result/redirect booleans. It never records action
bodies, cookies, keys or codes. The denial assertion is unchanged while diagnosing
the failure. Pending-factor retention is checked against two persisted rows before
confirmation; the initial browser confirmation code is included in the in-memory
sensitive-output scan, as are later codes and enrollment material.

The race probe had converted React's ordered multipart fields to an object,
moving numeric root field `0` ahead of the referenced FormData fields in streamed
decoding. The installed Playwright serializer supports ordered native FormData;
the probe now forwards that directly and independently asserts that the genuine
CSRF field still equals the caller's cookie. Application CSRF and authorization
checks are unchanged. The intended runtime proof still requires the precise
invalid-operation result and a persisted verified factor after both attempts.

The small static icon corrects the observed missing-resource error. It uses no
scripts, external requests or private data. The [official Next.js 15 icon convention](https://nextjs.org/docs/15/app/api-reference/file-conventions/metadata/app-icons)
adds the icon link from `app/icon.svg`; no dependency or application authorization
change is involved. This adds one new asset beyond the inherited inventory.

The final targeted recovery review required response waiting and button submission
to enter Promise.all together, attaching rejection handlers immediately so a
click/response timeout cannot escape guarded cleanup. It also clarified evidence:
when no fixed refusal text is delivered, the browser reports only “reset not
completed; recovery authority cleared.” Exact 401/insufficient_aal remains the
separate provider API observation. The browser still requires cleared recovery
cookies, real password login at AAL1, protected denial and a retained verified
factor. Only an exact success redirect followed by new-password login may be
reported as a completed password reset. No recovery bypass was added.

### Fresh provider observations

The ordinary-session API run on maw3ady-identity-20261013203043-b5df13
passed all nine admin groups. Auth v2.193.0 issued the genuine AAL2 sessions; no
JWTs, factors or verification successes were fabricated. Privileged membership
setup and aging one genuine challenge were explicitly separate fixture operations.

| Attempt                                        | Observed provider response    | Meaning                                                           |
| ---------------------------------------------- | ----------------------------- | ----------------------------------------------------------------- |
| Wrong code                                     | 422 / mfa_verification_failed | Denied                                                            |
| Five-minute-old code                           | 422 / mfa_verification_failed | Denied; same generic code as wrong input                          |
| Genuine challenge aged ten minutes             | 422 / mfa_challenge_expired   | Expiry denied                                                     |
| Other user's factor challenge/verification     | 404 / mfa_factor_not_found    | Denied                                                            |
| Own factor with other user's genuine challenge | 422 / mfa_factor_not_found    | Denied after successful challenge controls                        |
| Reused completed challenge                     | 422 / mfa_ip_address_mismatch | Provider's exact error label; no claim that the caller IP changed |
| Same current code, newly issued challenge      | 200                           | No global single-use TOTP-code guarantee                          |
| Recovery-session password update               | 401 / insufficient_aal        | Sensitive MFA-account recovery remains open                       |
| Ordinary provider factor deletion from AAL2    | 200                           | Existing JWT still claims AAL2; live protected RPC denied         |
| Logout after factor removal                    | 204                           | Subsequent protected access denied                                |

The application creates its own challenge on verification and accepts no browser
challenge ID. Provider code-window behavior does not weaken the live membership,
verification, session and exact verified-factor checks. No factor-removal or
password-recovery bypass was introduced.

A narrow response-capture follow-up found no false-pass risk in recording status
before reading the body, verifying next-action with allHeaders, and treating an
unavailable redirect/revalidation body as optional diagnostic evidence. Exact
destination, cleared authority, real password login, MFA denial and retained-factor
checks remain mandatory; an incomplete reset keeps the recovery gate open. No
application or authorization code changed for this correction.

### Completed acceptance and exact commands

Successful owned target: **maw3ady-identity-20261013203043-b5df13**.
The foreground command exited 0 after cleanup at 2026-10-13T20:40:36.978Z.
All 77 runtime input hashes in completed.json were recomputed and match current
source. Original offline evidence above remains historical. New MFA runtime
claims below are fresh; no earlier account result is substituted for them.

The pinned Node path is the one shown in the original command block. Runtime:

```powershell
$env:PATH = (Split-Path $node20) + ';' + $env:PATH
& $node20 scripts/test-identity-db.mjs admin-all
```

The existing harness supplies owned workdir/target/engine guards around actual CLI
operations: db reset --local --no-seed --yes; migration up --local; db advisors
--local --type security --fail-on error; gen types --local --lang typescript
--schema public. These commands were never pointed at the persistent project.
Local --help/version discovery and official sources are recorded above.

| Fresh check                          | Actual result                                                                                                                                                                                          |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Platform and identity reconstruction | 77 provider Auth migrations observed; 14 identity SQL groups passed                                                                                                                                    |
| Admin migration                      | Seed-free five-migration reset, forced atomic rollback, exact tracking and subsequent no-pending apply passed                                                                                          |
| Effective admin permissions          | Three catalog groups passed: closed table, no client inheritance, no-argument restricted functions, non-login/non-bypass owner, no secret-column access                                                |
| Live generated types                 | Passed; only admin_access_state and admin_landing public RPC signatures added; identity shapes preserved                                                                                               |
| Local security advisors              | No issues found; exit 0                                                                                                                                                                                |
| Onboarding API/SQL and browser       | Nine plus nine groups passed, including limits, replay/revocation, rollback, isolation, unavailable catalog and fictional fixtures                                                                     |
| Admin API/SQL                        | Nine groups passed; genuine signup/confirmation/login/TOTP AAL2, direct denials, persisted-state checks, live revocations and provider observations above                                              |
| Admin browser                        | Seven groups passed; genuine setup/challenge, keyboard, 390/1440 layouts, reload, private output, independent sessions, revocation, logout, Origin/CSRF, recovery/no-bypass and forbidden removal race |
| Account browser regression           | All 12 groups passed, including signup/confirmation, profile isolation, protected/mixed fields, malformed sessions, real refresh rotation, independent logout and ordinary recovery                    |
| Browser and application output       | Edge 155.0.4283.45 through installed Playwright; no admin browser diagnostics; zero MFA screenshots; application requestErrors 0, sensitiveValuesFound false, rawOutputPersisted false                 |
| Final resource cleanup               | Passed; 34 containers / 60 volumes / 10 networks preserved; zero differences and zero autonomous changes                                                                                               |

Both overlapping and subsequent AAL2 forbidden-removal action responses were
HTTP 200 with the exact invalid-operation result, not a CSRF failure or redirect.
The verified factor persisted. This proves the corrected application boundary
using genuine action/CSRF material, not merely an inaccessible or malformed call.
The recovery action returned HTTP 200 with the fixed password-update failure.
The browser returned to /forgot-password, cleared recovery authority, retained
the verified factor and required MFA after real password login. The reset did
**not** complete. The separate provider API recorded 401/insufficient_aal.
The final response body was available; earlier capture failures are preserved
without claiming a conclusively established browser-internal root cause.

Final offline checks bind the corrected test/harness sources: 23 Vitest tests in
five files, strict TypeScript, repository ESLint, guarded harness selftest and six
RFC 6238 vectors/unsafe endpoint rejection all pass (exit 0). The production
Next 15.5.27 build was refreshed after adding the icon and accepted by the runtime
build-freshness guard; that unchanged application build is reused. No runtime
suite was repeated after the successful cleanup.

Final commands (the Node/npm paths retain pins 20.20.2/10.9.2):

```powershell
& $node20 node_modules/vitest/vitest.mjs run
& $node20 node_modules/typescript/bin/tsc --noEmit
& $node20 node_modules/eslint/bin/eslint.js . --max-warnings=0
& $node20 scripts/test-identity-db.mjs selftest
& $node20 tests/admin/selftest.mjs
$npm10 = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\npm\bin\npm-cli.js'
& $node20 $npm10 run format:check
& $node20 node_modules/prettier/bin/prettier.cjs --check components/admin/mfa-form.tsx components/auth/account-forms.tsx scripts/admin-harness.mjs scripts/onboarding-harness.mjs scripts/test-identity-db.mjs 'tests/admin/*.mjs' types/database.types.ts docs/development/ADMIN_MFA.md
& $node20 node_modules/prettier/bin/prettier.cjs --check --parser html app/icon.svg
git diff --check
git status --short --untracked-files=all
git diff --cached --name-only
```

Formatting and whitespace pass. The scoped 35-file pattern scan found no private
keys, JWTs, provider/GitHub/AWS tokens or actual credential URLs. Its one URL match
is the unchanged synthetic local-URL rejection fixture in the offline harness,
reviewed against the initial checkpoint hash. No excluded runtime/credential/log
path is in the inventory. Runtime and checkpoint paths remain ignored. Dependencies,
persistent Supabase configuration and geography inputs have no Git diff. Final
Git inventory exactly matches the table below; nothing is staged.

### Fresh cleanup and preserved boundaries

Each of the 17 failed owned attempts retained its evidence and passed scoped
cleanup. The successful target also passed. Final native read-only inventory at
2026-10-13T20:40:59.9366442Z still matches all original container/volume/network
identities. The first fresh canonical baseline and final metadata are equivalent
after sorting Docker's unordered mount arrays by destination (Grafana and the
persistent Maw3ady Kong returned their same mounts in a different array order).
All volume and network metadata match directly. No resource change is inferred
from that ordering difference. The application PID 12780 is absent and port 55425
is not listening; its owned process record has stopped/exit 0. No preview remains.

Persistent maw3ady-local-65db96c, ERP/MSP, image-delivery, yes4041 and all unrelated
running, stopped and created resources are preserved. No engine/WSL maintenance,
pruning, remote Supabase, deployment, seed administrator or persistent membership
was performed. Ignored runtime directories and failed-attempt logs are retained
locally; no credentials, captured email, QR/manual secret or runtime artifact is
added to the source inventory. Historical comparisons remain historical.

D2 delegated/sensitive authority, real provisioning, factor replacement/removal,
lost-device recovery, recovery codes, break-glass, distributed production rate
limiting and production acceptance remain open. Admin membership adds no business
capability. ISS-016–020 stay open. Real geography candidate/adoption, product URL
choices, maintenance ownership and nationwide completeness remain unapproved or
unverified. Acceptance is **onboarding mechanics verified with fictional locations**.

### Current source hashes

Raw SHA-256: 77 completed runtime inputs, plus unchanged .node-version, .nvmrc and
supabase/config.toml. This current table supersedes the original table for resume
evidence; the original values are retained as history. Docs changed after runtime
only to record results and do not alter runtime inputs.

| File                                                             | SHA-256                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| .node-version                                                    | 5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3 |
| .nvmrc                                                           | 5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3 |
| app/(auth)/forgot-password/page.tsx                              | 85642cc0cd5166090eebc0c05083197dd0aa8ab491bc1bf5e3caa45ca2dce740 |
| app/(auth)/layout.tsx                                            | 01f8b6e24e88f41e9fab8d9c320a4ed7f61bf7986f54ee992b3c89337dabcee4 |
| app/(auth)/login/page.tsx                                        | 4b17534c732071e9d403134a93fbfc1c600cd4d0623656862e18e654ab347505 |
| app/(auth)/recover/page.tsx                                      | 7e856b9b7c62de551fe560289ff99047c1b87f31620a0135c8d84ee3c0d1fb21 |
| app/(auth)/reset-password/page.tsx                               | 8301d13f4a8905a582d77b0dc722c660116e7ab57616f408d1bf1f8514732c01 |
| app/(auth)/signup/page.tsx                                       | 2ad0e363544c3a9701485bbcbfc8140f0cdef7b98721793c1e4bf9b55bb11245 |
| app/(auth)/verify/page.tsx                                       | a0b13e7116940f4ee5ee8e89926aac64fd44624b0a6ed31e6c029277f5567595 |
| app/(marketing)/page.tsx                                         | ef17f8577df5d712b21b05d4727f4690bab40f1a57b39439d7343c7627807da7 |
| app/account/page.tsx                                             | 8b95c041151f37245e7c99cc0ea22739834cea1973c772fd80a20fa98ee2d732 |
| app/admin/access/route.ts                                        | c6fa553d700fa373eee7058fd7b4588dbe68ee3b40d62d415280205572abedeb |
| app/admin/mfa/page.tsx                                           | 09eb02ff46dd8753f5a174b3a24a12abb81af390e7b172416a2be8bbc1094d3e |
| app/admin/page.tsx                                               | 6bd1963a7837ae233db3c2a7c9cbee5c557aa170a1174963fbe97181c3d0bfad |
| app/api/health/route.test.ts                                     | 686554a02939cc00f4abdcd83f84952a529bb47d22f4909ec0a74170ed4715b6 |
| app/api/health/route.ts                                          | 78c5d5a249646e4cce1b68f5d31ba104e01f6e64862bd90d173488d98418e5da |
| app/dashboard/page.tsx                                           | 24367fea78c075949cc19cdeb4946ed0cd8576b2587acc333bcf79816d7dd29f |
| app/error.tsx                                                    | bff349498f85f8f57b700c6459ef110b1095d5e0b534fd2850808368a62e5d89 |
| app/globals.css                                                  | e40b5fd58affaf8ed46f8c7b7b47502400cb58c4dbaddd5a38722e02ad5d4165 |
| app/icon.svg                                                     | ce7b47014c2c6e98404f6051450adc48669fdd4c2605047a1f09d3dd4341df42 |
| app/layout.tsx                                                   | a4c41b15a6dc38e944082474fb111cfd94e19067a57399dd00175660f8c9460f |
| app/loading.tsx                                                  | 0511ac36849d7e7df9b6b0d8daba7a3f1e4c88347000040db3c237d07d06df36 |
| app/not-found.tsx                                                | 83a1d8f8d144bb872c542fef4f561417c0426ca6fef95c337aa49795913dbaca |
| app/onboarding/page.tsx                                          | f38b6cc0741389a769eccdbd04c02de8097f3145983a3685fa03eb4f1d371574 |
| components/admin/mfa-form.tsx                                    | c2a672d26bfbb90e261122e1ff6c0c079ea333c214abbef0d85f671d4ae13a1f |
| components/auth/account-forms.tsx                                | 5d5ac826822536c2ec2c2a62b0ae04e179285b73d1b2154800a3e07018dbe959 |
| components/auth/auth-shell.tsx                                   | 1b4e8d1b08bbbb62ff156467bdb6986dd122bbf63dec752767124999ab717551 |
| components/shops/onboarding-wizard.tsx                           | e0710686376c2fc8a3f5302d2f2b0740077a972e06cf10cc83d11033612cd2bc |
| eslint.config.mjs                                                | 7eb265179520174caf6bb04ae68f48c3251ef3b2c7fc18197fef9cbea9af960c |
| lib/admin/actions.test.ts                                        | 094811024067a12724a63c2075857ea8ff28b6e6fc0a202f7f92a099817059bd |
| lib/admin/actions.ts                                             | a8816756a45bbefa8890637467ef2b9d232004348a999838e44e5d56e2df6986 |
| lib/admin/policy.test.ts                                         | a083e78b2bd32481cbf2a3256ce23c3a0c9a00578a9f5e4dc47b802a8f292891 |
| lib/admin/policy.ts                                              | aaff794e0a565f5feb568470ab82be20536b4494b4745a4c9c46dc2009baa615 |
| lib/admin/server.ts                                              | 1ba8ba1bc4ebf94149ada2b27be8c6c7907bad2ddd5358ab6e8dc711ae29ef0d |
| lib/auth/actions.ts                                              | ad15347b751c275ef98f5c85b6174b5dc3474fdaefaaff806daf58fbeffcceb8 |
| lib/auth/client.ts                                               | c15d806e57b45fd68ee08248be4ae455b57ff14d01ee80159fa36f30e06c4e8e |
| lib/auth/config.ts                                               | cf53b7b4269a26f351c2e043cc5901556b09349bfc5b4fae7d885a103d52d559 |
| lib/auth/contracts.ts                                            | df6e384d65db4312ee27cb8c3fb05e47eeffbb35266d1d6a3c27854c2051aba1 |
| lib/auth/policy.test.ts                                          | 0378567d5fa1ff0706dbb47bc586bf836b1091f659097db6228265a1da86165d |
| lib/auth/policy.ts                                               | 03d6912d54cf295c97bdcaeea6cc36c96e5bb05889a5c170a6b112091d86ad0e |
| lib/auth/runtime.ts                                              | b1746f44618c48ef8bf41ef31f48064abc45d2825d129ec9d223e6bf4da82839 |
| lib/auth/server.ts                                               | 2919dbaf4bb2ce9cb1759cfe80285cc1477b9cf83e4f7aa0b12be94cdc877976 |
| lib/i18n/admin.ts                                                | d096ac98b35f12ae71b426a13f8ed5763596540bb07686823dc106a190b7ddf3 |
| lib/i18n/auth-server.ts                                          | 29d7e0721f83d15c600143952f46b6afe73d09a8692835a4c13c4071a72b4538 |
| lib/i18n/auth.ts                                                 | 14a1b553dc740bf58fdc51d945abdf845827b0e157728a7e03869e96465a964a |
| lib/i18n/en.ts                                                   | 93f653e3b231ff6812db51989102839056a7c8848f8ce95292ad15e3b5c5bf30 |
| lib/i18n/shops.ts                                                | 6e37c8dde0de77670bd4efa623d747b7904eb51494be520cc81392579abc18f6 |
| lib/shops/actions.ts                                             | cf84bb9cad171a9ea829a913ea44bd01fed947a2bff4ee1c98a24d5e0eaa0268 |
| lib/shops/policy.test.ts                                         | f848383b64f0af68821070017b2d752b19498126e3e5ca2424f4747de7bbc653 |
| lib/shops/policy.ts                                              | b7410f3fdfa59ebea01d056dbcad64ecb0b9366964c83df4f341c5e769827a5e |
| lib/shops/server.ts                                              | e3cae62a95bc47357829df6eebf5f5741d67fec4a6725318ae03f361bfd8632a |
| middleware.ts                                                    | 5aff775adafd7220dadffb03710da26e95def0f7017d0ec147b8b47bd97154d9 |
| next.config.ts                                                   | f7e859e07bb4bf7b90b14213a8148ac4ffb3c7bd36354517c1f5cd3bde3719b0 |
| package-lock.json                                                | 6d14da363ac22e88f8232d0d006438f9a2afb289b25aad3b83abae0e4e2fdeef |
| package.json                                                     | b28be87a7527c63748aefd50fbbfcb76937b8a8d152d45cc7aa55c80cbd9daae |
| postcss.config.mjs                                               | 8c4071497479b4bb346d0ebb53b1bdeb555beb659512aaa0d6988d0d83ddeed5 |
| scripts/account-runtime-server.mjs                               | c91c45583908d9ef2d0839e753eade0c12795608104ad592469a69c9c2e0539c |
| scripts/account-runtime.mjs                                      | 1469f8a9899fa154e08761430930e2dd1e316a67815ad8a5f23db3cd2815281e |
| scripts/admin-harness.mjs                                        | 68a002b075188e9fb8041a849afe18ff328da725d253c4fedd81d28e77f2f741 |
| scripts/onboarding-harness.mjs                                   | 51c33df91cc9b304e1f6424c0e9bf1ede5aaa1f7a001276a6e934c25031280b0 |
| scripts/test-identity-db.mjs                                     | 9dabbe401dca604f790f2683432252e882e3bc1192ce302cce3405e85c0e9e87 |
| supabase/config.toml                                             | 81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003 |
| supabase/migrations/20261009000001_identity_foundation.sql       | 1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120 |
| supabase/migrations/20261010000001_onboarding_reference_data.sql | 2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace |
| supabase/migrations/20261010000002_pending_shop_aggregate.sql    | 1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52 |
| supabase/migrations/20261010000003_onboarding_commands.sql       | 2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036 |
| supabase/migrations/20261013164639_admin_totp_access.sql         | 7192d68b50584c0f2f46fe03be20b86336447dc7f7280211fe28937bbd113ab7 |
| tailwind.config.ts                                               | ead951b8ca0f9bd5b151fbb0b229250c65cc900e442c8ff2b112a941d4341016 |
| tests/admin/acceptance.mjs                                       | 4f1c7c5e622b8dbc1286112729cb528e54bec88add1ddce264e12d2ca8632728 |
| tests/admin/browser.mjs                                          | 1ca619c120f9ee84187b3d3c5c88ceee71ba486fbe66bf69cac909a9543bd04d |
| tests/admin/selftest.mjs                                         | 3adc7b77264abf6cd6a0a7e9979020b4cce812d2027325115b02c60635ab19fc |
| tests/admin/totp.mjs                                             | fa085e95e72451bf15820fa4472dcc1778b4cb19e2bc0b2ab54e889d357df872 |
| tests/api/identity-auth.mjs                                      | 1d2e3afea0f895150c36ff3a5bf1006f675860741818ce5ed30b31cdd04e8c0b |
| tests/database/identity-permissions.mjs                          | 7e9e668a2d2b5b192f83d9a066ad3592c18d49600bc06e5e2bc30613a42ed4d1 |
| tests/e2e/account.mjs                                            | 2cf2cd41b0e68195c42921f0f5a9b89cc1ca91faf9b9bfbbcf953e7650c6330d |
| tests/e2e/onboarding.mjs                                         | 4d045586a9f45fb84d3d3de0ff0519ab82312bccf396cd383c0e0d50cff8d72c |
| tests/onboarding/acceptance.mjs                                  | 188bfb7d7567df114426b373515a20c5dd395a3dc90748edc1fd8a3177948917 |
| tsconfig.json                                                    | a1a022c12c205ade4c5dd9969feffcaf5d05e07417755632ab2f7eef3eb9ce44 |
| types/database.types.ts                                          | 470c32a504618adef54b4cb048c0d5d7dcf5ed3084b962c5a3c2c754c21210b3 |
| vitest.config.ts                                                 | 695e978f57134bac5f66b6dac91d99b5eb0d4f9465a6c8a89da86e13ee2ac872 |

### Local evidence artifact hashes

These files remain under the ignored successful run directory, not in the changed
source inventory. Only their checksums are recorded here.

| Artifact                   | SHA-256                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| completed.json             | 7acb466235bdc428e1f9a53a31eaee9c01c4304b9384be93b94fc5624627e9d2 |
| admin-reconstruction.json  | 1ab17d97771b33106024059fb06a8437fc82411e629341cd1a6f11dc42f8f9eb |
| admin-api-results.json     | 04339cd8ac2203ecf219f1b3d65cfebf64b081d5e0ed8150f66dbdd5f42e9a66 |
| admin-browser-results.json | 813045ed8f773f11478fe799ece60362124ab9583ce200a01366af9f60f037ac |
| application-results.json   | 4d1bc2aca961892f5293c2fe3bb11e05c0c08b0bc9e9562ab829c6d1f63b15dd |
| comparison.json            | bfd9c5522a895c0e19418e74f6e33978631c22c04f51a027e65618d78094ec13 |
| after.json                 | 99d498d8de3e4dbb39e80c3692aae0d938a25a5b2cb5e483b127c8a94a062679 |

### Exact current inventory

**35 files: 17 modified tracked and 18 untracked; empty index.** The original
31-file inventory was verified before work and preserved. Four additional files
are identified explicitly; no implementation was reset or duplicated.

| File                                                     | Git state        | Relationship to resume baseline    |
| -------------------------------------------------------- | ---------------- | ---------------------------------- |
| DECISIONS.md                                             | Modified tracked | Inherited; updated during resume   |
| DONE.md                                                  | Modified tracked | Inherited; updated during resume   |
| IMPLEMENTATION_CHECKLIST.md                              | Modified tracked | Inherited; updated during resume   |
| IMPLEMENTED.md                                           | Modified tracked | Inherited; updated during resume   |
| ISSUES.md                                                | Modified tracked | Inherited; updated during resume   |
| REMAINING.md                                             | Modified tracked | Inherited; updated during resume   |
| STRUCTURE.md                                             | Modified tracked | Inherited; updated during resume   |
| app/(auth)/login/page.tsx                                | Modified tracked | Added to resume scope              |
| app/account/page.tsx                                     | Modified tracked | Inherited; unchanged during resume |
| app/admin/access/route.ts                                | Untracked        | Inherited; unchanged during resume |
| app/admin/mfa/page.tsx                                   | Untracked        | Inherited; unchanged during resume |
| app/admin/page.tsx                                       | Untracked        | Inherited; unchanged during resume |
| app/icon.svg                                             | Untracked        | Added to resume scope              |
| components/admin/mfa-form.tsx                            | Untracked        | Inherited; unchanged during resume |
| components/auth/account-forms.tsx                        | Modified tracked | Added to resume scope              |
| docs/development/ADMIN_MFA.md                            | Untracked        | Inherited; updated during resume   |
| lib/admin/actions.test.ts                                | Untracked        | Inherited; unchanged during resume |
| lib/admin/actions.ts                                     | Untracked        | Inherited; unchanged during resume |
| lib/admin/policy.test.ts                                 | Untracked        | Inherited; unchanged during resume |
| lib/admin/policy.ts                                      | Untracked        | Inherited; unchanged during resume |
| lib/admin/server.ts                                      | Untracked        | Inherited; unchanged during resume |
| lib/auth/policy.test.ts                                  | Modified tracked | Inherited; updated during resume   |
| lib/auth/policy.ts                                       | Modified tracked | Inherited; unchanged during resume |
| lib/i18n/admin.ts                                        | Untracked        | Inherited; unchanged during resume |
| middleware.ts                                            | Modified tracked | Inherited; unchanged during resume |
| scripts/admin-harness.mjs                                | Untracked        | Inherited; updated during resume   |
| scripts/onboarding-harness.mjs                           | Modified tracked | Inherited; unchanged during resume |
| scripts/test-identity-db.mjs                             | Modified tracked | Inherited; unchanged during resume |
| supabase/migrations/20261013164639_admin_totp_access.sql | Untracked        | Inherited; updated during resume   |
| tests/admin/acceptance.mjs                               | Untracked        | Inherited; updated during resume   |
| tests/admin/browser.mjs                                  | Untracked        | Inherited; updated during resume   |
| tests/admin/selftest.mjs                                 | Untracked        | Inherited; unchanged during resume |
| tests/admin/totp.mjs                                     | Untracked        | Inherited; unchanged during resume |
| types/database.types.ts                                  | Modified tracked | Added to resume scope              |
| vitest.config.ts                                         | Modified tracked | Inherited; unchanged during resume |

Final branch main; HEAD 69ad83ebbb3698472aadbc9afd65e21cdc5816d0. Origin remains
https://github.com/Maw3ady/maw3ady.git. No staging, commit, push or deployment.
