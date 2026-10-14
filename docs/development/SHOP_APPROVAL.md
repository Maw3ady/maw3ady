# Local shop application review and decisions

**Bounded P1–P7 implementation and disposable local runtime acceptance verified, 2026-10-14.**

The successful final run and hash manifest below supersede intermediate attempts
for completion status. Failed attempts remain historical evidence, not passes.
Acceptance is **onboarding mechanics verified with fictional locations**.

## Authorization and starting state

The user approved P1–P7 in [SHOP_APPROVAL_CONTRACT.md](SHOP_APPROVAL_CONTRACT.md)
and authorized application/database implementation and isolated local acceptance.
DEC-040–046 record that approval; G1 remains separate. This milestone enables only
owner-role admin review/decisions and read-only owner outcomes. It does not enable
publication, operations, subscription entitlement, real provisioning or recovery.

Verified starting repository: `C:/Users/USER/Desktop/Maw3ady`, `main`, HEAD
`71cf6830c3b8226cb6a085b6f430eb6c923ad2b2`, origin
`https://github.com/Maw3ady/maw3ady.git`, empty index. Inherited exactly six modified
tracked documents (DECISIONS, DONE, IMPLEMENTATION_CHECKLIST, ISSUES, REMAINING,
STRUCTURE) plus the untracked approval contract. Their initial raw-byte hashes
are retained locally in `.supabase/shop-review-inherited-20261014.json`.
No earlier migration, dependency pin or research geography input is replaced.

## Current execution and isolation evidence

Native PowerShell runs as `mahmoudslaptop\user`. The selected context is
`desktop-linux`, with no Docker endpoint override present. Its explicit endpoint
is `npipe:////./pipe/dockerDesktopLinuxEngine`; the read-only engine probe returned
Linux Engine 28.0.4, ID `78d80ba3-82e9-41b8-9913-094005837a9c`.

Fresh initial inventory on 2026-10-14: **34 containers, 60 volumes, 10 networks**,
including **27 non-running containers**. The sanitized listing is retained in
`.supabase/shop-review-start-20261014.json`. Each guarded run additionally captures
full selected ownership/state metadata in its own `before.json` before creation.
Historical ADMIN_MFA comparisons are reference evidence only, not this inventory.

No shared-engine restart, maintenance, upgrade, pruning, WSL operation, remote
Supabase or deployment is authorized. Persistent `maw3ady-local-65db96c`, ERP/MSP,
image-delivery and every unrelated running/stopped resource must be preserved.

## References and pinned tooling

Node 20.20.2, npm 10.9.2, Supabase CLI 2.110.0 and existing dependencies are retained.
CLI version and local `migration new`, `db reset`, `migration up`, `gen types` and
`db advisors` help were inspected before use. The CLI created the two forward
files `20261014104622_shop_review_storage.sql` and
`20261014104624_shop_review_commands.sql`.

Official sources checked 2026-10-14:

- [Supabase changelog](https://supabase.com/changelog): the Markdown endpoint was
  rejected by the web reader's content-type handling; the HTML index was read.
  The announced hosted TLS cipher change does not change this pinned loopback task.
- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security):
  grants and policies are separate; no broad client table access is introduced.
- PostgreSQL 17 [isolation](https://www.postgresql.org/docs/17/transaction-iso.html),
  [volatility](https://www.postgresql.org/docs/17/xfunc-volatility.html) and
  [SELECT/locking](https://www.postgresql.org/docs/17/sql-select.html): fresh
  statements after lock waits must be proven through independent connections.
- [PostgREST 14 RPCs](https://docs.postgrest.org/en/v14/references/api/functions.html):
  narrow callable signatures and database validation remain the direct API boundary.

The existing identity/account/onboarding/MFA reports are retained. Unchanged
historical results are not acceptance for the new review behavior. Final commands,
failures/corrections, focused review, hashes and cleanup are recorded below
from actual execution. D2, geography adoption/nationwide coverage, production and
ISS-016–020 remain open. Onboarding mechanics remain limited to fictional locations.

## Focused review and current evidence

One independent review covers authorization, transaction/retry behavior and data exposure, including application and acceptance coverage. It does not repeat the completed MFA review.

Corrections implemented in the new forward migration: own-key conflict detection after requested-target authorization even when the previous target is invisible; clock_timestamp for session expiry after lock waits without new Auth grants; nullable owner trial projection so rejection does not disappear with a missing subscription; sanitized PT503 execution failures with atomic rollback.

Application review identified stale soft-reload recovery and missing explicit rejected-lifecycle copy. Both were corrected, with replay-contention, Unicode/input-output and long-reason layout coverage added. Runtime evidence below determines which final inputs were exercised.

Initial offline checks: TypeScript passed, Vitest 30/30 passed, ESLint passed, application/new-source Prettier check passed, guarded harness self-tests passed. Initial formatting exposed an embedded newline in a test literal; explicit character codes corrected it. Initial typecheck exposed generated RPC argument nullability; a narrow documented input override preserves generated output.

The first reconstruction run, maw3ady-identity-20261014105157-900c23, passed and cleaned up, preserving the fresh baseline of 34 containers, 60 volumes and 10 networks. It predates the review corrections/application work and is not final-source runtime acceptance. Subsequent failed full attempts are retained below; none is treated as a successful runtime pass.

### Failed full attempt: 20261014110932-136c5b

The second new migration rollback probe stopped with SQLSTATE 42501: the connection must be the restricted owner to replace admin_access_state. No review runtime acceptance occurred. Cleanup correctly refused an unjournaled sixth migration input: the harness copied the storage migration but recorded the final migration list only after both probes. The exact six-file prefix was compared byte-for-byte and against its captured SHA-256 hashes. The original state was preserved, and a local migration-journal-repair.json records the narrowly scoped reconciliation for guarded cleanup; no resource ownership guard was relaxed. The harness was corrected to journal each copied migration immediately. The function replacement then used an explicit temporary owner-role transfer, retaining existing privileges.

The failed attempt's guarded cleanup completed successfully: 34 original containers and original volumes/networks preserved, zero autonomous-worker changes. The next attempted correction temporarily granted SET access and switched to the existing helper owner; its failure and replacement are recorded below. The harness journals the copied migration prefix immediately.

The same focused review additionally corrected full document reload after a stale fingerprint, explicit rejected-lifecycle text, and wrapping for a valid unbroken 500-code-point reason. Acceptance now includes the stale/reload/success journey, direct Unicode reason boundaries, concurrent submission replay versus decision, genuine-claim SQL mutation and credential/contact/reason diagnostic exclusion. These are source corrections pending the fresh full runtime result.

Focused review continued through the concrete runtime corrections below. The same reviewer checked the incremental migration journal, parsed caller helper, UTC fingerprints and final effective-grant checks. The final targeted grant-order and creator-edge corrections had no remaining review findings. This is source-review evidence; it does not substitute for runtime acceptance.

### Failed probe: 20261014111837-8d5820

The explicit SET ROLE variant failed with SQLSTATE 42501, permission denied for schema auth. The newly incremental migration journal allowed ordinary guarded cleanup to complete, preserving 34 containers, 60 volumes and 10 networks. The next correction retains the migration identity's schema privileges and temporarily inherits only the existing helper owner for the ownership check, then revokes that membership in the transaction. The focused reviewer confirmed that CREATE OR REPLACE preserves owner/ACL and no final client privilege is widened. The next probe records current/session identity and effective schema permissions. This failure is not a runtime acceptance pass.

The existing onboarding report already documents ineffective USAGE delegation on the platform-owned Auth schema and the SQL-standard parsed-dependency workaround. That evidence is relevant to diagnosing the new helper replacement; no Auth schema ownership or provider grants will be changed.

### Reconstructed catalog: 20261014112452-2126b2

Both review migrations reached the intentional 22012 rollback probe, the seed-free seven-migration rebuild and no-pending apply passed, and live types were generated. The preflight established current_user/session_user postgres, helper owner maw3ady_admin_access, private-schema USAGE true, Auth-schema USAGE false, and the original helper-only EXECUTE ACL. Runtime did not start: the build-freshness guard rejected the older production build. Scoped cleanup preserved the full fresh baseline. This is reconstruction evidence, not API/browser acceptance.

The new caller helper now follows the established SQL-standard parsed-reference pattern: a private invoker RETURN auth.uid(), EXECUTE-only access, no new Auth table/schema privileges. Projection functions pin UTC so a caller's SQL timezone cannot change review fingerprints. Effective-column, final owner/ACL/membership and timezone-independent fingerprint checks were added. A new pinned production build subsequently passed; the build-freshness guard remains intact.

### Catalog assertion failure: 20261014113311-4aa72e

A fresh production build passed before this run. The seven migrations reconstructed, but the new SQL check incorrectly rejected the platform-created admin-only creator membership. Existing identity acceptance documents that postgres retains an edge granted by supabase_admin with ADMIN only, INHERIT false and SET false. The corrected check requires that exact edge and separately denies effective inherited/SET access; it does not relax client-role isolation. The reset log also confirmed the reviewer's outstanding issue: EXECUTE on the existing readiness RPC was granted after owner membership was revoked and was ineffective. The grant now occurs inside the temporary owner-membership window, followed immediately by revocation, and an effective EXECUTE assertion covers it. Guarded cleanup preserved all 34 baseline containers, 60 volumes and 10 networks, with zero autonomous-worker changes. No API/browser acceptance is claimed for this attempt.

## Application and catalog boundary inspection

Current application/SQL consumer inspection (`rg` for active status, shops queries and shop-status references) found active status used only by the new review/result projections and display. The old onboarding policies still require pending, and no public shop, service, booking or financial route is introduced. Runtime assertions separately probe anonymous active-shop access and absent public/operational routes. The original five migrations, dependency manifests/pins, Supabase configuration and geography research inputs remain unchanged against HEAD. Live public types add only nullable audit actor attribution and the four restricted RPC signatures.

Final-source offline checks at 11:45 UTC: seven Vitest files / 30 tests passed; ESLint with zero-warning threshold passed; strict TypeScript passed; repository application formatting plus the new component, harness/tests and generated types passed. The production build passed before the current run; subsequent changes affect only SQL and acceptance assertions, not application build inputs. The guarded runtime independently checked build freshness.

### Targeted DML fixture correction: 20261014114024-f9110c

Reconstruction, new effective grants, rollback/no-pending/types, all nine onboarding API groups and the first three review API groups passed. The unfiltered direct PATCH fixture received HTTP 400 / SQLSTATE 21000 from the provider safety rule before exercising table authorization. The test now filters each target by its known application ID and still requires permission denial plus unchanged persisted state; no application permission or assertion was weakened. This attempt is partial evidence only. Cleanup preserved 34 containers, 60 volumes and 10 networks with zero autonomous-worker changes.

### Browser checkpoint failure: 20261014114704-24d256

All 15 review API groups passed, including seven observed pre-authorization revocation/expiry barriers and the distinct post-authorization audit barrier. The initial browser login/MFA stage timed out; the original coarse stage did not identify which wait failed. No browser pass is claimed. Narrow sanitized checkpoints now distinguish password login, AAL1 denial, enrollment display, confirmation and capability navigation, with only a whitelisted route, alert-presence flag and error class retained on failure. No page text, credentials, secret or QR capture is added. Final coverage also explicitly rechecks an exact receipt retry after a new inactive/unaccepted reviewer affiliation and compares unrelated shop/account state under injected receipt/audit faults. Cleanup preserved the full 34/60/10 baseline with zero autonomous-worker changes.

### Capability-navigation timeout: 20261014115744-03be75

The strengthened 15-group API suite passed, including post-decision affiliation retry denial and unrelated aggregate/profile preservation under faults. Browser checkpoints prove password login, AAL1 denial, enrollment and genuine TOTP confirmation reached the ready landing; the review link was then unavailable. The next test reads the existing browser session only in transient harness memory, validates it with the provider, and checks its queue response against the actual pure TypeScript projection schema. The established account-test cookie decoder is exported for reuse without changing its behavior. No second application session system or browser Supabase client is introduced. The pure-schema loader uses the pinned TypeScript dependency and an explicit three-module allowlist, retaining only schema issue paths/codes on failure. Cleanup preserved all 34/60/10 baseline resources.

### Browser-session diagnostic: 20261014121047-f8e60c

Reconstruction and all 15 review API groups passed. The browser reached genuine AAL2; its own ordinary-session provider identity, queue RPC and actual application projection schema passed, but capability navigation still timed out on /admin. This excludes a projection-shape failure in that probe; it does not establish the server lookup result or a timing cause. Temporary fixed-code/elapsed-time server diagnostics were added for the next owned run, with no identifiers or response content. They must be removed before final acceptance. Cleanup preserved the fresh 34/60/10 baseline with zero autonomous-worker changes.

## Delivered implementation boundary

Two forward migrations add private immutable decision receipts, nullable audit admin attribution, narrowly owned RPCs and separate review/owner-result RLS. The original five migrations remain byte-for-byte unchanged. Four callable projections/commands implement queue, detail, decision and owner outcomes; no ordinary-client table grant, directory, generic admin mutation or business capability is added.

Only active owner-role administrators meeting the existing live identity/email/session/exact-factor TOTP AAL2 checks may review. Submitters and anyone with any recorded target membership are excluded, even when inactive or unaccepted. This cannot detect purged or undisclosed affiliations. Partner/employee access to the existing MFA landing grants no review power.

The decision transaction locks actor/key, submission actor, shop and ordered membership rows, then executes a separate fresh authorization/snapshot statement. Exact retries require current authorization and the original normalized payload. A revocation committed before that statement denies the decision; a later revocation can coexist with an already-authorized commit and denies the next request. Receipt or audit failure rolls back every decision change.

The admin queue/detail and protected POST action use the established server-only HttpOnly session, Origin/CSRF checks, strict projections, component-memory retry payload and private/no-store output. Owner results narrowly add approved/rejected outcomes to the read-only dashboard; the old pending-only policies and submission replay stay unchanged. Trial dates, quota accounting and reserved URLs do not change. Approval does not publish, enable operations, create entitlement or restart an expired trial. Rejected editing, reopening, appeals, resubmission workflows and URL release remain excluded.

## Remaining gates

G1 and D2 real provisioning, delegated authority, sensitive MFA recovery and production acceptance remain open. The provider recovery 401/insufficient_aal observation is retained; no bypass is introduced. Geography inputs, supported-but-unapproved mappings, URL alternatives, unknown parents, maintenance ownership and nationwide completeness are unchanged. ISS-016–020 remain open. No services, bookings, notifications, billing overrides, verification documents/badges or admin team management are included. Local acceptance must be described as **onboarding mechanics verified with fictional locations**.

### Navigation correction: 20261014122228-80a328

Reconstruction, onboarding API 9 and review API 15 passed. Temporary sanitized server diagnostics proved the AAL2 capability lookup valid in 235 ms and the queue lookup valid in 167 ms; the independent ordinary RPC took 60 ms. The review link count was one and its click completed, but waiting for the queue heading timed out with the browser still on /admin. Thus the earlier coarse reports did not establish a missing link or server capability failure; the observed failure is the client navigation. No RPC timeout or authorization relaxation was made. Review entry, queue/pagination/detail navigation now use document links, providing fresh protected requests and discarding page-local state on departure. Temporary server and runtime forwarding diagnostics were removed. Cleanup again preserved 34 containers / 60 volumes / 10 networks, zero autonomous-worker changes. A new build and full run must verify the correction.

The same focused reviewer checked the document-navigation correction: no new finding, unchanged authorization/RPC/timeouts and no remaining runtime-helper diff. Vitest 30/30 passed. The first rebuild/lint caught two no-html-link-for-pages rules on the deliberate full navigations; narrow inline explanations now cover those two links only. No global lint rule was disabled.

## Reproducible commands and final-source offline checks

Run from the repository in PowerShell, using the pinned cached Node/npm instead of host defaults:

```powershell
$node20 = "C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe"
$env:PATH = (Split-Path $node20) + ";" + $env:PATH
& $node20 node_modules/next/dist/bin/next build
& $node20 node_modules/vitest/vitest.mjs run
& $node20 node_modules/eslint/bin/eslint.js . --max-warnings=0
& $node20 node_modules/typescript/bin/tsc --noEmit
& $node20 scripts/test-identity-db.mjs selftest
& $node20 scripts/test-identity-db.mjs shop-review-all
```

The 12:33 UTC production build passed after the documented navigation lint corrections. Vitest seven files/30 tests passed at 12:32 UTC; only explanatory JSX comments changed afterward. ESLint and strict TypeScript passed at 12:34 UTC. Harness self-tests and the repository formatting glob plus the new component, harness, acceptance files, generated types and two review documents passed at 12:34 UTC. The active shop-review-all result is recorded separately below when complete. No install, dependency audit/upgrade, remote access or unrelated runtime suite was performed.

### Browser locator correction: 20261014123412-d2cd5d

All reconstruction, onboarding API 9 and review API 15 passed. Document navigation reached the queue and detail, resolving the previously observed navigation failure. The browser then stopped during keyboard validation with an assertion-class error. Inspection found the focus check used an unscoped role=alert selector, which also matches Next route announcement output; it now targets the exact validation message and waits for focus using Playwright's assertion. The focus requirement is unchanged. More precise static checkpoints and a sanitized strict-locator error class distinguish later fixture failures. Cleanup preserved 34/60/10 with zero autonomous-worker changes. This partial run is not full browser acceptance.

### Stale/reload checkpoint: 20261014124355-607d3c

Reconstruction, onboarding API 9 and review API 15 passed. Browser navigation, scoped keyboard-focus validation and CSRF/Origin checks passed. The stale-review/reload/approval block timed out, but its coarse checkpoint cannot identify which wait failed or whether a decision committed. The next assertion records finer static checkpoints, known UI error codes and pending/active/rejected plus receipt counts only, without IDs, contacts or reason text. No application or database behavior changed for this diagnostic. Cleanup preserved the complete 34/60/10 baseline with zero autonomous-worker changes.

### Keyboard confirmation diagnostic: 20261014125504-33fbb1

Reconstruction, onboarding API 9 and review API 15 passed. Fine checkpoints prove stale-token error display and full reload passed; keyboard approval then showed the known invalid-request message. Persisted state remained pending for both browser targets, with zero receipts. There was no partial or unknown committed decision. The SSR-enabled controlled form allowed the immediate post-reload keyboard sequence before an explicit hydration boundary; hydration is a source-informed explanation, not directly measured in the failed run. The form now disables controls and shows preparation text until handlers are ready. The browser requires the checkbox enabled and checked after Space before submitting. Validation and authorization remain unchanged. Cleanup preserved all 34/60/10 baseline resources with zero autonomous-worker changes. A rebuilt final-source run must verify this correction.

The same focused reviewer confirmed the readiness correction preserves validation, authorization and retry semantics, with the cause qualified as an inference. The rebuilt production application passed, followed by seven Vitest files/30 tests and full zero-warning ESLint at 13:05 UTC. These supersede the earlier application-build evidence for the changed form and copy.

The guarded wrapper invokes CLI 2.110.0 with the owned `--workdir` and `--network-id` on every lifecycle command. The review reconstruction uses `db reset --local --no-seed --yes`, `migration up --local`, `db advisors --local --type security --fail-on error`, and `gen types --local --lang typescript --schema public`. These are not instructions to reset the persistent repository project directly. Both new migration rollback probes deliberately raise SQLSTATE 22012 and compare catalog/grant snapshots before the actual seven-migration reconstruction.

### Denied HTML transport assertion: 20261014130524-1c3de5

Reconstruction, onboarding API 9 and review API 15 passed. Browser keyboard approval/reload, rejection with committed-but-lost response and exact retry, owner outcome isolation, escaped 500-character reason and narrow/wide layouts passed. After reviewer role revocation the queue denied access, but the test assumed every notFound detail response must have HTTP 404. The failure retained active/rejected states with exactly one receipt each; no extra decision was created. Next 15.5.27 documents HTTP 200 for streamed not-found HTML and 404 for non-streamed responses. The contract already requires direct RPC HTTP/error mappings; its transport clarification preserves those strict codes and the no-disclosure requirement. The next test requires RPC403, a generic Page not found view, absence of target fields/reason/action, and the same HTML transport/view for a nonexistent target, recording the actual statuses. No application authorization or rendering code changed. Cleanup preserved 34/60/10, zero autonomous-worker changes.

The same focused reviewer confirmed the transport clarification matches the contract's direct-RPC status requirement and indistinguishable unavailable-target rule. Acceptance now checks both complete HTML/RSC and rendered DOM against actual fixture contact/name/reason values; only documented HTML 200/404 transports are permitted. No new authorization exception was introduced.

### Logout destination assertion: 20261014131655-63d18d

Reconstruction, onboarding API 9 and review API 15 passed again. The corrected denied-detail RPC/HTML/DOM assertions completed; the next browser wait timed out at the login page during logout. Source inspection found the new test required an exact `/login` glob, while the established logout action and MFA regression use `/login?notice=signed-out`. The test now requires that exact existing destination, checks `/admin/access` remains denied after logout, and labels logout, password challenge and decided-detail stages separately. No application or authorization code changed. Both browser decisions retained exactly one receipt; cleanup preserved the fresh 34/60/10 baseline with zero autonomous-worker changes. This failed attempt is not complete browser acceptance.

## Successful final acceptance — 20261014132544-ba470c

`shop-review-all` exited 0; `completed.json` records verification and cleanup passed
at **2026-10-14 13:36:18 UTC**. The final run reconstructed only the newly owned
`maw3ady-identity-20261014132544-ba470c` target. All **91 runtime source hashes**
match current raw file bytes, including both forward migrations, final generated
types, application changes and every harness/browser correction.

| Fresh check                  | Result                                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Platform and identity        | 77 provider Auth migrations observed; 14 identity SQL groups passed                                                                    |
| Forward migration atomicity  | Both new migrations reached deliberate SQLSTATE 22012; catalog/grants rolled back exactly                                              |
| Reconstruction and tracking  | Seven ordered migrations, seed-free reset, exact tracking, subsequent no-pending apply, security advisors and live public types passed |
| Effective review permissions | Three SQL catalog groups passed: restricted owners/grants, four RPCs, forced RLS and zero seed administrators/locations                |
| Review SQL/API               | 15 groups passed with genuine Auth/TOTP sessions and separate privileged fixture setup                                                 |
| Review browser               | Five groups passed in Edge 155.0.4283.45; no screenshots/traces/auth capture and no page/sensitive-console errors                      |
| Onboarding regression        | Nine API and nine browser groups passed using fictional locations                                                                      |
| MFA regression               | Nine API and seven browser groups passed; recovery limitation remains explicit                                                         |
| Account regression           | All 12 browser groups passed; output diagnostics report no sensitive values or request errors                                          |

The review API groups cover exact projections and deterministic pagination; input
boundaries including Unicode reasons; anonymous/AAL1/wrong-role/ordinary-MFA and
metadata-forged denials; direct table/DML and protected-field denials with persisted
state comparison; submitter and every recorded membership exclusion; approval,
rejection, exact/changed retries, competing decisions, stale child fingerprints,
missing parents/trial/eligibility and expired trials; isolated owner outcomes and
revocation; receipt/audit fault rollback without changing unrelated accounts/shops;
submission replay contention; immutable receipts; and continued public/operational
denial after active status.

**Fresh authorization evidence:** seven independently observed lock waits applied
inactive/deleted admin membership, role, email, session, provider factor and timed
expiry changes before the fresh post-lock statement. Each decision was denied
without a receipt. A separate observed audit-write barrier revoked membership
after the authorization point: that already-authorized decision committed, then
the exact retry was denied. These tests establish the approved ordering and its
limitation; the VOLATILE declaration alone is not the evidence. No provider trigger,
Auth write from application code or production test switch is installed.

**Browser evidence:** real password login/enrollment/challenge, keyboard confirmation
and focused errors, stale-token reload/success, CSRF/Origin/GET denials, approval
reload, rejected reason validation/escaping, response loss after a committed
rejection with frozen exact retry and one receipt, two-owner selection isolation,
390/1440 layouts, role revocation and logout/re-login challenge passed. Forbidden
and unknown details both returned streamed HTML 200 with the generic unavailable
view; the direct forbidden RPC returned 403. Complete HTML/RSC and DOM excluded
actual target fields, owner-visible reason and decision controls.

Fresh MFA provider observations: wrong/expired code and aged/reused challenge 422;
cross-user factor 404 and cross-user challenge 422; the same code with a new
challenge 200. Removed-factor old AAL2 access was denied. Recovery password update
remains 401/insufficient_aal: the browser did not reset the MFA account password,
cleared recovery authority and still required a genuine challenge on existing
password login. No provider guarantee or recovery completion is overstated.

The one focused independent reviewer confirmed the final exact logout assertion
against the existing action and prior MFA test; no concrete source findings remain.
This follows the same focused review and its targeted corrections above, not a
second broad review.

### Final commands and evidence reuse

The commands in the earlier PowerShell block were actually executed. Final-source
ESLint (`. --max-warnings=0`), strict TypeScript (`--noEmit`) and guarded `selftest`
passed again after the final browser correction. The following formatting command
also passed after the source freeze:

```powershell
& $node20 node_modules/prettier/bin/prettier.cjs --check "app/**/*.{css,ts,tsx}" "lib/**/*.ts" "*.{json,mjs,ts}" components/admin/shop-decision-form.tsx scripts/shop-review-harness.mjs scripts/test-identity-db.mjs scripts/onboarding-harness.mjs tests/shop-review tests/e2e/account.mjs tests/e2e/onboarding.mjs types/database.types.ts
& $node20 scripts/test-identity-db.mjs compare maw3ady-identity-20261014132544-ba470c
```

The 13:05 UTC production build and seven-file/30-test Vitest pass are reused within
this task: application, unit-test, dependency and build-configuration inputs are
unchanged since that pass. The guarded final run independently enforced build
freshness, using build hash `af227750bf0c1e2988ed9c14fd5fee6f3eca4ccaeee434c79ccaf21ba37171e7`.
Only browser assertions and documentation changed afterward. The legacy standalone
identity Auth/PostgREST suite and geography research suites were not repeated; their
unchanged historical evidence remains historical. Identity SQL, final-catalog
profile denials, genuine Auth/MFA and account/onboarding browser regressions above
are fresh. No successful partial attempt is substituted for the complete final run.

### Fresh cleanup and preservation

Final-run baseline: **2026-10-14 13:25:47 UTC**, 34 containers (27 non-running),
60 volumes and 10 networks. Ownership-verified cleanup captured the after inventory
at **13:36:17 UTC**: the same counts and identities with **zero differences and zero
autonomous-worker changes**. The compare command above rechecks those saved fresh
before/after inventories; it is not a second live inventory. The owned application
process records stopped, exit 0. A subsequent read-only listener check found no
listeners on 55421–55425. No owned preview remains.

Persistent `maw3ady-local-65db96c`, ERP/MSP, image-delivery and all unrelated running
and stopped resources are preserved. Every completed failed attempt above was also
cleaned through the guarded ownership checks. Historical ADMIN_MFA/onboarding
comparisons are preserved as history and are not substituted for this baseline.
No shared-engine/WSL maintenance, pruning, remote Supabase, deployment or dependency
change occurred. Runtime directories, raw logs, captured mail, credentials, session
material and TOTP/QR captures are excluded from the milestone file inventory.

## Final runtime source SHA-256 manifest

Raw-byte hashes below match the successful final `completed.json` and current files.
Documentation is outside the runtime input manifest and is validated separately.

| File                                                               | SHA-256                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------ |
| `app/(auth)/forgot-password/page.tsx`                              | `85642cc0cd5166090eebc0c05083197dd0aa8ab491bc1bf5e3caa45ca2dce740` |
| `app/(auth)/layout.tsx`                                            | `01f8b6e24e88f41e9fab8d9c320a4ed7f61bf7986f54ee992b3c89337dabcee4` |
| `app/(auth)/login/page.tsx`                                        | `4b17534c732071e9d403134a93fbfc1c600cd4d0623656862e18e654ab347505` |
| `app/(auth)/recover/page.tsx`                                      | `7e856b9b7c62de551fe560289ff99047c1b87f31620a0135c8d84ee3c0d1fb21` |
| `app/(auth)/reset-password/page.tsx`                               | `8301d13f4a8905a582d77b0dc722c660116e7ab57616f408d1bf1f8514732c01` |
| `app/(auth)/signup/page.tsx`                                       | `2ad0e363544c3a9701485bbcbfc8140f0cdef7b98721793c1e4bf9b55bb11245` |
| `app/(auth)/verify/page.tsx`                                       | `a0b13e7116940f4ee5ee8e89926aac64fd44624b0a6ed31e6c029277f5567595` |
| `app/(marketing)/page.tsx`                                         | `ef17f8577df5d712b21b05d4727f4690bab40f1a57b39439d7343c7627807da7` |
| `app/account/page.tsx`                                             | `8b95c041151f37245e7c99cc0ea22739834cea1973c772fd80a20fa98ee2d732` |
| `app/admin/access/route.ts`                                        | `c6fa553d700fa373eee7058fd7b4588dbe68ee3b40d62d415280205572abedeb` |
| `app/admin/mfa/page.tsx`                                           | `09eb02ff46dd8753f5a174b3a24a12abb81af390e7b172416a2be8bbc1094d3e` |
| `app/admin/page.tsx`                                               | `09009d436061e3b00a5651875461f55dc3cbe37b937d53d370eed108473b0a20` |
| `app/admin/shops/[id]/page.tsx`                                    | `a00bdd30ec31174562aca311bcedaf6628b6bf139e2ea5772a51d2064811df11` |
| `app/admin/shops/page.tsx`                                         | `ac1900f417a55509e7292aa6743bf0f3b0c8b3e6e8bad18d30477f7663b90b2b` |
| `app/api/health/route.test.ts`                                     | `686554a02939cc00f4abdcd83f84952a529bb47d22f4909ec0a74170ed4715b6` |
| `app/api/health/route.ts`                                          | `78c5d5a249646e4cce1b68f5d31ba104e01f6e64862bd90d173488d98418e5da` |
| `app/dashboard/page.tsx`                                           | `8ae821a9639a39cf4c4144e58be30c7ae68b359aa4d1c105d8dfc01e2058711f` |
| `app/error.tsx`                                                    | `bff349498f85f8f57b700c6459ef110b1095d5e0b534fd2850808368a62e5d89` |
| `app/globals.css`                                                  | `7f9796b6567acf88d9e4b08cee8faeb1fc4cdd818317a651ef3f98c017f9c284` |
| `app/icon.svg`                                                     | `ce7b47014c2c6e98404f6051450adc48669fdd4c2605047a1f09d3dd4341df42` |
| `app/layout.tsx`                                                   | `a4c41b15a6dc38e944082474fb111cfd94e19067a57399dd00175660f8c9460f` |
| `app/loading.tsx`                                                  | `0511ac36849d7e7df9b6b0d8daba7a3f1e4c88347000040db3c237d07d06df36` |
| `app/not-found.tsx`                                                | `83a1d8f8d144bb872c542fef4f561417c0426ca6fef95c337aa49795913dbaca` |
| `app/onboarding/page.tsx`                                          | `f38b6cc0741389a769eccdbd04c02de8097f3145983a3685fa03eb4f1d371574` |
| `components/admin/mfa-form.tsx`                                    | `c2a672d26bfbb90e261122e1ff6c0c079ea333c214abbef0d85f671d4ae13a1f` |
| `components/admin/shop-decision-form.tsx`                          | `e2f32b704e3f96371a0759d4af63dcac801fee0e573416f979dbc84496ace41c` |
| `components/auth/account-forms.tsx`                                | `5d5ac826822536c2ec2c2a62b0ae04e179285b73d1b2154800a3e07018dbe959` |
| `components/auth/auth-shell.tsx`                                   | `1b4e8d1b08bbbb62ff156467bdb6986dd122bbf63dec752767124999ab717551` |
| `components/shops/onboarding-wizard.tsx`                           | `e0710686376c2fc8a3f5302d2f2b0740077a972e06cf10cc83d11033612cd2bc` |
| `eslint.config.mjs`                                                | `7eb265179520174caf6bb04ae68f48c3251ef3b2c7fc18197fef9cbea9af960c` |
| `lib/admin/actions.test.ts`                                        | `094811024067a12724a63c2075857ea8ff28b6e6fc0a202f7f92a099817059bd` |
| `lib/admin/actions.ts`                                             | `a8816756a45bbefa8890637467ef2b9d232004348a999838e44e5d56e2df6986` |
| `lib/admin/policy.test.ts`                                         | `a083e78b2bd32481cbf2a3256ce23c3a0c9a00578a9f5e4dc47b802a8f292891` |
| `lib/admin/policy.ts`                                              | `aaff794e0a565f5feb568470ab82be20536b4494b4745a4c9c46dc2009baa615` |
| `lib/admin/server.ts`                                              | `1ba8ba1bc4ebf94149ada2b27be8c6c7907bad2ddd5358ab6e8dc711ae29ef0d` |
| `lib/admin/shop-review/actions.test.ts`                            | `91cddf9c7a91f03b12298f4a304f7a43efcfc85f163747d8f3848e90701b5a3a` |
| `lib/admin/shop-review/actions.ts`                                 | `367d54b7810c1909d18a8d67ee4b5f285c6ea0a039cc75c347025a6485f7e5ea` |
| `lib/admin/shop-review/policy.test.ts`                             | `890bf0da7df9820f7b5e1eeb68ac3b6c569075cc4d0843d3ed523bbdeb06dd54` |
| `lib/admin/shop-review/policy.ts`                                  | `34e10ba3cbba1799f41b3227dfd36b9f7de42160eb97121f89de18c111e439ca` |
| `lib/admin/shop-review/server.ts`                                  | `af641f8ffdafabb8477127222d56302e4473b669338b4c0b3bca1bd9eb509c34` |
| `lib/auth/actions.ts`                                              | `ad15347b751c275ef98f5c85b6174b5dc3474fdaefaaff806daf58fbeffcceb8` |
| `lib/auth/client.ts`                                               | `c15d806e57b45fd68ee08248be4ae455b57ff14d01ee80159fa36f30e06c4e8e` |
| `lib/auth/config.ts`                                               | `cf53b7b4269a26f351c2e043cc5901556b09349bfc5b4fae7d885a103d52d559` |
| `lib/auth/contracts.ts`                                            | `df6e384d65db4312ee27cb8c3fb05e47eeffbb35266d1d6a3c27854c2051aba1` |
| `lib/auth/policy.test.ts`                                          | `0378567d5fa1ff0706dbb47bc586bf836b1091f659097db6228265a1da86165d` |
| `lib/auth/policy.ts`                                               | `03d6912d54cf295c97bdcaeea6cc36c96e5bb05889a5c170a6b112091d86ad0e` |
| `lib/auth/runtime.ts`                                              | `b1746f44618c48ef8bf41ef31f48064abc45d2825d129ec9d223e6bf4da82839` |
| `lib/auth/server.ts`                                               | `2919dbaf4bb2ce9cb1759cfe80285cc1477b9cf83e4f7aa0b12be94cdc877976` |
| `lib/i18n/admin.ts`                                                | `03d5f10f2a80216fc1d9cb9da1a085fe6e74ee4f4675c73ccdedb1dccd9c3768` |
| `lib/i18n/auth-server.ts`                                          | `29d7e0721f83d15c600143952f46b6afe73d09a8692835a4c13c4071a72b4538` |
| `lib/i18n/auth.ts`                                                 | `14a1b553dc740bf58fdc51d945abdf845827b0e157728a7e03869e96465a964a` |
| `lib/i18n/en.ts`                                                   | `93f653e3b231ff6812db51989102839056a7c8848f8ce95292ad15e3b5c5bf30` |
| `lib/i18n/shop-review.ts`                                          | `c779042268950f1db2320b08bfe60a4bd86089bfbbe46154d6d7fdc7f128146b` |
| `lib/i18n/shops.ts`                                                | `8401892c57af8f40d4a3269b8a61c137cdfe511d9d5ad237ff881704aa4b364c` |
| `lib/shops/actions.ts`                                             | `cf84bb9cad171a9ea829a913ea44bd01fed947a2bff4ee1c98a24d5e0eaa0268` |
| `lib/shops/policy.test.ts`                                         | `f848383b64f0af68821070017b2d752b19498126e3e5ca2424f4747de7bbc653` |
| `lib/shops/policy.ts`                                              | `2b1953c5709439e24a819a4500ab1e8ac6dd3855157b61d4855d1dfa053a2a7a` |
| `lib/shops/server.ts`                                              | `e4f364b57aafea142e4c28814c09517de58983cca97edfd27384928de9779e9c` |
| `middleware.ts`                                                    | `5aff775adafd7220dadffb03710da26e95def0f7017d0ec147b8b47bd97154d9` |
| `next.config.ts`                                                   | `f7e859e07bb4bf7b90b14213a8148ac4ffb3c7bd36354517c1f5cd3bde3719b0` |
| `package-lock.json`                                                | `6d14da363ac22e88f8232d0d006438f9a2afb289b25aad3b83abae0e4e2fdeef` |
| `package.json`                                                     | `b28be87a7527c63748aefd50fbbfcb76937b8a8d152d45cc7aa55c80cbd9daae` |
| `postcss.config.mjs`                                               | `8c4071497479b4bb346d0ebb53b1bdeb555beb659512aaa0d6988d0d83ddeed5` |
| `scripts/account-runtime-server.mjs`                               | `c91c45583908d9ef2d0839e753eade0c12795608104ad592469a69c9c2e0539c` |
| `scripts/account-runtime.mjs`                                      | `1469f8a9899fa154e08761430930e2dd1e316a67815ad8a5f23db3cd2815281e` |
| `scripts/admin-harness.mjs`                                        | `68a002b075188e9fb8041a849afe18ff328da725d253c4fedd81d28e77f2f741` |
| `scripts/onboarding-harness.mjs`                                   | `d3c02c927465796b4a2ab2fe03a5d12bea55840a0fe9544a0e80e52ca73c8079` |
| `scripts/shop-review-harness.mjs`                                  | `b430164abd620756432de90eb68607581022e14612447917200ba0af9bebaa36` |
| `scripts/test-identity-db.mjs`                                     | `9bca75879d3381b0aba85cf120b1ca48f68e4281d1d4b2830d466bebe2ac934a` |
| `supabase/migrations/20261009000001_identity_foundation.sql`       | `1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120` |
| `supabase/migrations/20261010000001_onboarding_reference_data.sql` | `2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace` |
| `supabase/migrations/20261010000002_pending_shop_aggregate.sql`    | `1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52` |
| `supabase/migrations/20261010000003_onboarding_commands.sql`       | `2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036` |
| `supabase/migrations/20261013164639_admin_totp_access.sql`         | `7192d68b50584c0f2f46fe03be20b86336447dc7f7280211fe28937bbd113ab7` |
| `supabase/migrations/20261014104622_shop_review_storage.sql`       | `6457cdac9b74edfbaee9178ffd594918bedac3bc5a5cd0a0a029c0243858a565` |
| `supabase/migrations/20261014104624_shop_review_commands.sql`      | `9e2e365bb76a4cf30358cc75e881486409814663cd7726051e1c512af19e767c` |
| `tailwind.config.ts`                                               | `ead951b8ca0f9bd5b151fbb0b229250c65cc900e442c8ff2b112a941d4341016` |
| `tests/admin/acceptance.mjs`                                       | `4f1c7c5e622b8dbc1286112729cb528e54bec88add1ddce264e12d2ca8632728` |
| `tests/admin/browser.mjs`                                          | `1ca619c120f9ee84187b3d3c5c88ceee71ba486fbe66bf69cac909a9543bd04d` |
| `tests/admin/selftest.mjs`                                         | `3adc7b77264abf6cd6a0a7e9979020b4cce812d2027325115b02c60635ab19fc` |
| `tests/admin/totp.mjs`                                             | `fa085e95e72451bf15820fa4472dcc1778b4cb19e2bc0b2ab54e889d357df872` |
| `tests/api/identity-auth.mjs`                                      | `1d2e3afea0f895150c36ff3a5bf1006f675860741818ce5ed30b31cdd04e8c0b` |
| `tests/database/identity-permissions.mjs`                          | `7e9e668a2d2b5b192f83d9a066ad3592c18d49600bc06e5e2bc30613a42ed4d1` |
| `tests/e2e/account.mjs`                                            | `cb49405ac9b689d0578f4f6d648858e582eddcbdaf4e6f6886b92091563f1203` |
| `tests/e2e/onboarding.mjs`                                         | `75c3f475c6afdeb9afdce6ef77844bc536763f4f2c09a20eff58f876e6402978` |
| `tests/onboarding/acceptance.mjs`                                  | `188bfb7d7567df114426b373515a20c5dd395a3dc90748edc1fd8a3177948917` |
| `tests/shop-review/acceptance.mjs`                                 | `c1321d9b5c80904d359d95be037b946a9ce3567679e67aa1ff90f56cf3b0c829` |
| `tests/shop-review/browser.mjs`                                    | `f5532f9114099638281d6c8c6a8377bb1d2385fd75d7bbbe1f3dcd94c0f11f55` |
| `tsconfig.json`                                                    | `a1a022c12c205ade4c5dd9969feffcaf5d05e07417755632ab2f7eef3eb9ce44` |
| `types/database.types.ts`                                          | `4989b3ec106d6fbdf4c2302868a8704ec81ac3c6bcf010e4bdb417ffd4c0f6b6` |
| `vitest.config.ts`                                                 | `695e978f57134bac5f66b6dac91d99b5eb0d4f9465a6c8a89da86e13ee2ac872` |

### Unchanged configuration SHA-256

These three files are unchanged against HEAD; no persistent local configuration
was rewritten. The runtime used its guarded owned configuration.

| File                   | SHA-256                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `.node-version`        | `5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3` |
| `.nvmrc`               | `5378796307535df3ec8d8b15a2e2dc5641419c3d3060cfe32238c0fa973f7aa3` |
| `supabase/config.toml` | `81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003` |

### Local evidence artifact hashes

These artifacts remain ignored under `.supabase/identity-tests/maw3ady-identity-20261014132544-ba470c/`.
Only their hashes and sanitized conclusions are documented here; they are not
additional milestone files.

| Artifact                           | SHA-256                                                            |
| ---------------------------------- | ------------------------------------------------------------------ |
| `completed.json`                   | `94278c02e42359756d408eedb17c50e1d639e97e0a906da85d0440ed647a85b1` |
| `shop-review-reconstruction.json`  | `432d3c35ef7ee477548bca51a8b5364e5313bb746c1a3b3b18cb297e28d841a6` |
| `shop-review-api-results.json`     | `06e1ee779ca5028d1bbe8776adfc13c76e0a1f3946e44d0a1ea700bd3f4cb68e` |
| `shop-review-browser-results.json` | `84e07888e6974bd36d4d9b3947928d8298513ae428822543bea007da607c04f3` |
| `onboarding-api-results.json`      | `906636d55277b5759e8397bed71bcb85e9846a754b523346af1ae6c945508c3c` |
| `onboarding-browser-results.json`  | `c2c8c2eab1dc18f104b3d99053dc512b1901014442ac56abe00330eac036fb6d` |
| `admin-api-results.json`           | `a1d20ccecce7ff5049fb1a8cf23967d97bfe7a51518e6beb3b8eeeb2a18cc7ad` |
| `admin-browser-results.json`       | `6456f9b946f5a2728d8a11f21e373016df8fa1c881ea891c6b78c9788309acb1` |
| `application-results.json`         | `f7ca49f131c2ededcd9ffa75157c026d1a9e21f42a4593acc76771a4865c26f5` |
| `application-process.json`         | `50bfd43987b52717aad02ed94d09d1fddc3868bb570d3d83b3546661469922d5` |
| `before.json`                      | `c223cf706824165c59999af8555b628a977d76708c301f7158e7fe79c90a7641` |
| `after.json`                       | `dba998f6e5a0f371b4a09c03a89f19d57a866136daf5593e134a3d3e8d915db8` |
| `comparison.json`                  | `bfd9c5522a895c0e19418e74f6e33978631c22c04f51a027e65618d78094ec13` |

## Exact milestone file inventory

**35 files: 19 modified tracked files and 16 untracked files.** The inherited
six modified documents and untracked contract are explicitly distinguished below.
Their original work is retained, with approval/implementation evidence appended
or current status updated. This is an inventory, not authorization to stage.

| File                                                          | Change and origin                                    |
| ------------------------------------------------------------- | ---------------------------------------------------- |
| `DECISIONS.md`                                                | Inherited modified tracker; preserved and updated    |
| `DONE.md`                                                     | Inherited modified tracker; preserved and updated    |
| `IMPLEMENTATION_CHECKLIST.md`                                 | Inherited modified tracker; preserved and updated    |
| `IMPLEMENTED.md`                                              | Modified in this implementation                      |
| `ISSUES.md`                                                   | Inherited modified tracker; preserved and updated    |
| `REMAINING.md`                                                | Inherited modified tracker; preserved and updated    |
| `STRUCTURE.md`                                                | Inherited modified tracker; preserved and updated    |
| `app/admin/page.tsx`                                          | Modified in this implementation                      |
| `app/admin/shops/[id]/page.tsx`                               | New in this implementation                           |
| `app/admin/shops/page.tsx`                                    | New in this implementation                           |
| `app/dashboard/page.tsx`                                      | Modified in this implementation                      |
| `app/globals.css`                                             | Modified in this implementation                      |
| `components/admin/shop-decision-form.tsx`                     | New in this implementation                           |
| `docs/development/SHOP_APPROVAL.md`                           | New in this implementation                           |
| `docs/development/SHOP_APPROVAL_CONTRACT.md`                  | Inherited untracked contract; approved and clarified |
| `lib/admin/shop-review/actions.test.ts`                       | New in this implementation                           |
| `lib/admin/shop-review/actions.ts`                            | New in this implementation                           |
| `lib/admin/shop-review/policy.test.ts`                        | New in this implementation                           |
| `lib/admin/shop-review/policy.ts`                             | New in this implementation                           |
| `lib/admin/shop-review/server.ts`                             | New in this implementation                           |
| `lib/i18n/admin.ts`                                           | Modified in this implementation                      |
| `lib/i18n/shop-review.ts`                                     | New in this implementation                           |
| `lib/i18n/shops.ts`                                           | Modified in this implementation                      |
| `lib/shops/policy.ts`                                         | Modified in this implementation                      |
| `lib/shops/server.ts`                                         | Modified in this implementation                      |
| `scripts/onboarding-harness.mjs`                              | Modified in this implementation                      |
| `scripts/shop-review-harness.mjs`                             | New in this implementation                           |
| `scripts/test-identity-db.mjs`                                | Modified in this implementation                      |
| `supabase/migrations/20261014104622_shop_review_storage.sql`  | New in this implementation                           |
| `supabase/migrations/20261014104624_shop_review_commands.sql` | New in this implementation                           |
| `tests/e2e/account.mjs`                                       | Modified in this implementation                      |
| `tests/e2e/onboarding.mjs`                                    | Modified in this implementation                      |
| `tests/shop-review/acceptance.mjs`                            | New in this implementation                           |
| `tests/shop-review/browser.mjs`                               | New in this implementation                           |
| `types/database.types.ts`                                     | Modified in this implementation                      |

Final branch `main`, HEAD `71cf6830c3b8226cb6a085b6f430eb6c923ad2b2`,
origin `https://github.com/Maw3ady/maw3ady.git`; index empty. All 35 milestone files
remain unstaged. No staging, commit, amend, push or deployment was performed.

## Final documentation and scope checks

Pinned Prettier write/check on the two review documents passed. The local Markdown
link/anchor validator checked nine changed documentation files and 72 local links
with zero errors. `git diff --check` passed. A separate 35-file whitespace scan
found only the two existing Markdown hard breaks at DECISIONS.md lines 3–4,
unchanged in HEAD; no new whitespace defect was found. DONE.md remains append-only
(56 added lines and zero deletions against HEAD, including the inherited proposal).

The explicit 35-file inventory exactly matches Git, including inherited work. A
scoped scan found no private keys, JWT literals, provider secret keys, credentialed
PostgreSQL URLs or literal TOTP keys. This is a scoped source check, not a claim of
a repository-wide secret audit. No runtime/log/mail/session/QR artifact appears
in the inventory. All 91 runtime hashes and 13 local artifact hashes match; the
three configuration hashes and all prior migrations/dependency pins/geography
inputs are unchanged.

```powershell
& $node20 node_modules/prettier/bin/prettier.cjs --check docs/development/SHOP_APPROVAL.md docs/development/SHOP_APPROVAL_CONTRACT.md
git diff --check
git status --short --untracked-files=all
git diff --cached --name-only
```
