# Local onboarding mechanics — fictional geography

**Status: onboarding mechanics verified with fictional locations on 2026-10-11.** This milestone
does not approve a geography dataset or certify nationwide coverage. The
3,722-record candidate is preserved and is never an initialization input.

## Implemented boundary

- A verified account enters `/onboarding`, completes five component-memory steps,
  and submits one complete application. Leaving/reloading loses an unsent draft.
  There is no draft database/browser storage. Empty usable geography displays an
  unavailable state, and a direct submission fails closed.
- One restricted command derives the owner from live `auth.users` confirmation.
  It creates a pending shop, exactly one active accepted owner, categories,
  30-day trial starting at creation, inert deposit defaults, initial history,
  audit event and private submission ledger in one transaction.
- `/dashboard` projects only current active accepted ownership of pending,
  non-deleted shops. It is read-only, private and not an operational dashboard.
  Multiple shops remain supported, with an explicit selector when more than one
  application is available. A validated `shop` query selects only an already
  authorized projection; invalid, duplicate or foreign hints show unavailable
  without falling back to another application's details. Reserved URLs are text,
  not published links.
- Three committed creations per actor per rolling 24 hours use an actor-row lock
  before sampling database time. The strict cutoff is `created_at > t - 24h`.
  Matching replay rechecks verification, ownership and lifecycle, returns its
  original snapshot and consumes no allowance. Configuration/catalog changes do
  not rewrite that snapshot. New creation requires canonical configuration.
- No client can directly read/write new aggregate/configuration/history tables.
  Authenticated actors execute only the catalog, pending-list and submission
  functions. RLS remains enabled/forced under a restricted, non-login,
  non-owner/non-BYPASSRLS function owner. Private helpers are not client RPCs.
- Existing HttpOnly server sessions, Origin/CSRF checks, provider identity
  validation, private caching and sanitized errors are reused. Unknown outcomes
  retain the original key and immutable payload for retry.

## Design and review corrections

DEC-036–038 record the latest explicit approvals. The original identity migration,
dependency pins and persistent Supabase configuration are unchanged. Three
forward migrations contain schema/default configuration, **zero locations** and
no production test bypass. Fictional catalog fixtures are installed by the owned
harness after seed-free reconstruction and empty-catalog assertions.

The independent reviewer did not author this implementation. Initial findings:
correct quota error headers, reject changed canonical pricing for new creations,
apply reserved first-path words only to city keys, preserve confirmation followed
by password login, and strengthen exact-denial/rollback/lifecycle acceptance.
The quota uses PostgREST's supported [custom error headers](https://docs.postgrest.org/en/v14/references/errors.html#add-http-headers-with-raise):
HTTP 429, payload code `PT429`, message `submission_limit_reached`, bounded
`Retry-After`. The underlying SQLSTATE for that header-bearing exception is
`PGRST`. Other domain errors use their explicit `PT400`/`PT403`/`PT409`/`PT503` codes.

## Reproducible isolated checks

Use the validated Node 20.20.2 / npm 10.9.2 toolchain and installed Supabase CLI
2.110.0. Commands are run from the repository in Windows PowerShell:

```powershell
node scripts/test-identity-db.mjs selftest
node scripts/test-identity-db.mjs onboarding-db
npm run build
node scripts/test-identity-db.mjs onboarding-all
node scripts/test-identity-db.mjs all
```

`onboarding-db` performs identity regression, new migration rollback probes,
seed-free full reconstruction, normal no-pending apply, catalog/privilege checks
and type generation, then removes only its recorded disposable resources.
Build after generated types. `onboarding-all` adds genuine Auth/PostgREST,
onboarding browser and existing account-browser acceptance. `all` preserves the
identity-only SQL/API mode and never applies shop migrations. Every target gets
a new generated project ID and free loopback ports; none selects the persistent
`maw3ady-local-65db96c` project.

## Catalog publication boundary

Locality IDs are stable and each row records a source catalog version. This
slice does not implement immutable revisions of the same locality across
multiple catalog publications. Before adopting or revising real data, add a
separately reviewed publication model separating stable locality identity from
versioned records. Do not overwrite historical mappings or infer nationwide
coverage from the fictional fixtures. The candidate files remain review inputs
only and are not imported by any harness or migration.

## Historical attempts

- `maw3ady-identity-20261010100022-fd84f1`: `onboarding-db` passed identity SQL,
  migration atomicity/reconstruction/tracking, empty catalog/ACL checks and type
  generation. It predates later migration/test corrections and is not final API
  evidence. Cleanup compared 33 containers / 59 volumes / nine networks with
  zero differences or autonomous changes.
- `maw3ady-identity-20261010101145-8ef6db`: `onboarding-all` passed the database
  phase but failed its first catalog API expectation before any API group passed.
  The preserved reset log reports that the migration role could not delegate
  `USAGE` on platform-owned `auth`. The correction removes that ineffective grant
  and binds Auth objects in a SQL-standard `BEGIN ATOMIC` **invoker** helper;
  runtime column privileges and RLS still apply. It adds explicit effective Auth
  privilege and helper-execution assertions. See PostgreSQL's
  [bound SQL function bodies](https://www.postgresql.org/docs/17/ddl-depend.html).
  The restricted role receives no schema-wide Auth grant, password access,
  BYPASSRLS or elevated platform membership. The owned application stopped and
  all 33/59/9 original resources compared unchanged after cleanup.
- `maw3ady-identity-20261010102212-336f06`: the new effective privilege
  assertions passed, but a probe incorrectly attempted `SET ROLE` after the
  migration deliberately revoked that membership. It failed with permission
  denied and cleaned up all owned resources (33/59/9 unchanged). The corrected
  probe uses `authenticated` and requires the public RPC's exact `PT403` /
  `not_authorized` result; the restricted role's membership was not broadened.
- Review additionally required a fresh verification check after replay's shop
  and membership locks, plus coordinated membership/email revocation tests while
  a genuine replay is blocked. Sequential lifecycle checks alone were insufficient.
- The initial unit run could not resolve the new policy module's alias under
  Vitest. A relative import corrected that test/runtime resolution boundary;
  the following unit run passed all ten tests. No assertion was removed.
- `maw3ady-identity-20261010102610-138c4c`: all 14 identity SQL groups,
  four onboarding catalog groups and nine genuine onboarding Auth/API groups
  passed. Browser acceptance failed in the validation/focus/reload group.
  The owned app stopped and cleanup preserved the original 33 containers,
  59 volumes and nine networks with zero differences or autonomous changes.
  This partial run is not final browser acceptance.
- Recovery on 2026-10-11 reproduced the browser selector defect in headless Edge:
  Next.js's open-shadow-root route announcer and the wizard both have `role=alert`.
  The page-wide locator is ambiguous. Scoping it to `.shop-wizard` preserves the
  visible, focused validation assertion. The isolated DOM reproduction passed;
  it does not replace real Auth/application acceptance.
- The recovery review found a missing explicit multi-application selector. The
  server page now validates selection against owned pending projections, with
  focused unit tests and browser cases for explicit switching and malformed,
  duplicate and foreign hints. The independent read-only follow-up accepted
  that correction, conditional on fresh runtime results.
- At recovery start the Docker Linux pipe was absent. The user started Docker
  Desktop; the existing engine subsequently responded as `28.0.4`. The agent did
  not restart or maintain the engine. Fresh runs use a new current inventory,
  rather than assuming the previous day's workload states.
- `maw3ady-identity-20261011201556-16057b`: fresh reconstruction, catalog,
  types, all 14 identity SQL groups, nine onboarding API groups and the first
  five browser groups passed, including validation focus and unknown-outcome
  retry. The CSRF test's serialized-body matcher failed before its intended
  token alteration. Its route callback escaped the runner, so this run failed.
  The owned app exited on IPC disconnect; two independent process/listener
  probes and matching source hashes were recorded in
  `interrupted-application-abort.json` before reconciling its stopped journal.
  Existing guarded `cleanup` then preserved all original 33 containers,
  59 volumes and nine networks with zero differences or autonomous changes.
  No failed browser group is counted as acceptance.
- The corrected CSRF test retains the genuine form token and sets a different,
  well-formed cookie token. It requires the original Origin, the exact action
  denial and unchanged persisted data, then restores the cookie. Guarded route
  callbacks now report failure into the awaited suite and abort the request,
  allowing normal cleanup. Focused self-tests cover callback failure, secondary
  abort failure and success; the independent follow-up accepted the correction.
- `maw3ady-identity-20261011202358-9b3f4f`: database/catalog/types and all nine
  API groups passed; browser groups 1–7 passed, including the corrected CSRF
  denial, creation-limit feedback and expired trial. Accumulated one-shot
  navigation-dialog callbacks then tried to accept the same dialog twice and
  terminated the runner. The app again stopped on IPC disconnect. Source-bound
  absence probes and guarded cleanup preserved all 33/59/9 original resources
  with zero differences or autonomous changes. The initial recovery probe
  counted its own Node process; excluding only its exact current PID allowed
  the required two absence checks, without weakening target-process guards.
- All five one-shot dialog registrations were replaced by one guarded handler
  per page. Only expected `beforeunload` dialogs are accepted; unexpected dialogs
  or handler rejections fail the group and remain inside normal cleanup. Added
  repeated-navigation/rejection self-tests pass, and independent read-only review
  confirmed no remaining one-shot handlers or lost failure semantics.
- The separate identity-only follow-up
  `maw3ady-identity-20261011204059-f0ecb8` timed out in initial platform startup
  across the overnight interruption, before migration or API acceptance. No pass
  is claimed. The timeout guard initially blocked cleanup as designed. Recovery
  on 2026-10-12 reused the unchanged harness guard implementations: three process
  quiescence probes, two stable ownership-checked inventories, exact source
  hashes, original engine/network identity, bindings, mounts and baseline
  exclusion. Only after these passed was the journal reconciled as aborted and
  existing scoped cleanup invoked; all 33/59/9 original resources were preserved
  with zero differences or autonomous changes. A transient exiting Docker client
  briefly blocked a probe; the unchanged guard passed after its exit. The local
  recovery wrapper's initial module-resolution error preceded any operation and
  was corrected without changing the shipped harness. A fresh identity target
  is required for acceptance.

## Evidence and limitations

The task started at `main / f57d75b90e05055322ca456f2729fb6337aa6119`, empty
index, eight modified tracked documents and four untracked documentation/data
deliverables. An ignored recovery copy preserves those inputs. The first current
Docker baseline has 33 containers; ERP PostgreSQL/Redis and image-delivery worker
are stopped, unlike historical runs. Current stopped/running states must be
preserved. Fresh recovery acceptance, source hashes and resource comparisons are recorded
below. Earlier partial and failed runs are not counted as final acceptance.

ISS-016–020 remain open. Real catalog approval, nationwide acceptance, broader
tenant/business authorization, admin approval/MFA, delegation, services, booking,
payments, uploads, production delivery and shared-host maintenance remain outside
this milestone. Fictional fixtures prove mechanics only.

## Verified recovery - 2026-10-12

Final onboarding target: `maw3ady-identity-20261011203132-cd45fb`.
`completed.json` records successful verification and cleanup, with source hashes.

| Check | Result |
| --- | --- |
| `node scripts/test-identity-db.mjs selftest` | Pass, including route/dialog failure containment |
| `npm run format:check`, `npm run lint`, `npm run typecheck` | Pass; scoped checks also cover new components, harness files and types |
| `npm run test` | 13 tests in three files pass |
| `npm run build` | Pass; reused after harness-only changes; application and generated-type inputs unchanged |
| `node scripts/test-identity-db.mjs onboarding-all` | Pass: 14 identity SQL groups, four onboarding catalog groups, nine Auth/API groups, nine onboarding browser groups and 12 account-browser groups |
| Migration lifecycle | Three injected-failure rollback probes, seed-free `supabase db reset`, ordered history and no-pending apply pass |
| Generated types | Generated from reconstructed live schema; original identity shapes and build input unchanged |
| Visual review | Edge 155.0.4283.45, 390px and 1440px wizard screenshots inspected; layout/labels/focus and dashboard overflow assertions pass |
| Identity-only follow-up | Pass on 2026-10-12: 14 SQL groups and 10 Auth/PostgREST groups, covering 74 HTTP requests |

Real browser checks prove memory-only draft loss, focused validation, exact trial
display, response-loss retry without duplication, CSRF/protected-field denials,
three-creation feedback, expired pending trials, owned multi-shop selection and
foreign/malformed/duplicate selection denials. Account regressions include
confirmation/recovery replay, refresh rotation, session isolation and logout.
Runtime diagnostics contain zero request errors and zero sensitive-value findings.

The final identity-only target `maw3ady-identity-20261012084218-1b549e`
records verification and cleanup as passed in `completed.json`. Its manifest
matches the final normalized sources. Cleanup again preserved all 33 original
containers, 59 volumes and nine networks, with zero unexplained differences or
autonomous changes. No owned preview remains running.

After successful cleanup, Prettier identified Windows line endings introduced by
the test-edit script. Only `tests/e2e/onboarding.mjs` was normalized from CRLF to LF.
The accepted and final sources are byte-identical after that normalization,
verified before writing; executable content did not change. Browser results are
reused for this formatting-only correction; final guard/lint/format checks and
the separate identity regression use the normalized file. The exact mapping is
recorded in ignored `onboarding-recovery-20261011/line-ending-only.json`.

### Source and preservation evidence

The full manifest, results, screenshots and before/after inventories are retained
under ignored `.supabase/identity-tests/maw3ady-identity-20261011203132-cd45fb/`.
The successful run preserved all 33 original containers, 59 volumes and
9 networks, with zero unexplained differences and zero autonomous changes.
The owned application stopped and all disposable resources were removed.
Dependency pins, persistent `supabase/config.toml`, original identity migration
and both unapproved geography candidate files remain byte-identical to recovery
start. Branch/HEAD remain `main / f57d75b90e05055322ca456f2729fb6337aa6119`;
the index is empty. Nothing was staged, committed, pushed or deployed.

| Source | SHA-256 |
| --- | --- |
| `supabase/migrations/20261010000001_onboarding_reference_data.sql` | `2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace` |
| `supabase/migrations/20261010000002_pending_shop_aggregate.sql` | `1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52` |
| `supabase/migrations/20261010000003_onboarding_commands.sql` | `2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036` |
| `types/database.types.ts` | `877329092976347d3310949d3b3c1fda5d298486e95515afe435314ac0732969` |
| `app/dashboard/page.tsx` | `24367fea78c075949cc19cdeb4946ed0cd8576b2587acc333bcf79816d7dd29f` |
| `scripts/test-identity-db.mjs` | `b11f1e76594248ca8de6e576c91031808827f224ea13215a6b8fc86cca4cd48e` |
| `tests/onboarding/acceptance.mjs` | `188bfb7d7567df114426b373515a20c5dd395a3dc90748edc1fd8a3177948917` |
| `tests/e2e/onboarding.mjs` (accepted CRLF) | `85748b334d4fef6a8eafa825bdbf37d27a4ca67dc2d981a1e8e5a716a4866782` |
| `tests/e2e/onboarding.mjs` (final LF) | `4d045586a9f45fb84d3d3de0ff0519ab82312bccf396cd383c0e0d50cff8d72c` |

## Changed-file inventory

This is the complete uncommitted task diff against `main / f57d75b`; it includes
the preserved earlier design/data work. Recovery began with these same 35 paths
(16 modified tracked files and 19 untracked files). The unapproved candidate and
its metadata are preserved byte-for-byte; neither is a runtime input.

| Git status | Path |
| --- | --- |
| Modified | `DECISIONS.md` |
| Modified | `DONE.md` |
| Modified | `IMPLEMENTATION_CHECKLIST.md` |
| Modified | `IMPLEMENTED.md` |
| Modified | `ISSUES.md` |
| Modified | `README.md` |
| Modified | `REMAINING.md` |
| Modified | `STRUCTURE.md` |
| Modified | `app/account/page.tsx` |
| Modified | `app/globals.css` |
| Modified | `docs/development/LOCAL_SUPABASE.md` |
| Modified | `docs/development/SCHEMA_SECURITY_REVIEW.md` |
| Modified | `lib/auth/policy.ts` |
| Modified | `middleware.ts` |
| Modified | `scripts/test-identity-db.mjs` |
| Modified | `types/database.types.ts` |
| Untracked | `app/dashboard/page.tsx` |
| Untracked | `app/onboarding/page.tsx` |
| Untracked | `components/shops/onboarding-wizard.tsx` |
| Untracked | `docs/development/GEOGRAPHY_DATA_DECISION.md` |
| Untracked | `docs/development/SHOP_ONBOARDING.md` |
| Untracked | `docs/development/SHOP_ONBOARDING_CONTRACT.md` |
| Untracked | `docs/development/data/lebanon-geography-candidate.metadata.json` |
| Untracked | `docs/development/data/lebanon-localities-candidate.csv` |
| Untracked | `lib/i18n/shops.ts` |
| Untracked | `lib/shops/actions.ts` |
| Untracked | `lib/shops/policy.test.ts` |
| Untracked | `lib/shops/policy.ts` |
| Untracked | `lib/shops/server.ts` |
| Untracked | `scripts/onboarding-harness.mjs` |
| Untracked | `supabase/migrations/20261010000001_onboarding_reference_data.sql` |
| Untracked | `supabase/migrations/20261010000002_pending_shop_aggregate.sql` |
| Untracked | `supabase/migrations/20261010000003_onboarding_commands.sql` |
| Untracked | `tests/e2e/onboarding.mjs` |
| Untracked | `tests/onboarding/acceptance.mjs` |
