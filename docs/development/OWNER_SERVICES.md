# Private owner service management — local acceptance

Status: implemented and verified in owned disposable local targets, 2026-10-14.
No runtime acceptance blocker remains. Successful API and browser evidence comes
from the explicitly scoped runs below; failed attempts remain recorded. The approved contract is
[OWNER_SERVICE_MANAGEMENT_CONTRACT.md](OWNER_SERVICE_MANAGEMENT_CONTRACT.md),
recorded as DEC-047–052. All original acceptance reports remain preserved.

## Starting state and inherited work

Verified repository `C:\Users\USER\Desktop\Maw3ady`, branch `main`, HEAD
`27aa5ab15ae5e9a61f555c12371cac5f8bc62d30`, origin
`https://github.com/Maw3ady/maw3ady.git`, empty index. Nine modified tracked
documents and one untracked contract matched the authorized starting inventory:
README.md, DECISIONS.md, DONE.md, IMPLEMENTED.md, REMAINING.md, ISSUES.md,
IMPLEMENTATION_CHECKLIST.md, STRUCTURE.md,
docs/development/SCHEMA_SECURITY_REVIEW.md and
docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md. Their inherited bytes were
hashed before implementation in ignored local evidence. No reset, overwrite of
historical evidence, stage, commit or push was performed.

## Delivered boundary

Only verified, live normal-session owners with active accepted membership in an
approved, undeleted shop with matching approval attribution can read its private
catalog. AAL1 and AAL2 are accepted; there is no platform-admin override or
manager/staff delegation. New writes require the original consistent unexpired
trial. Authorized reads and exact committed receipt recovery survive unavailable
write entitlement. Late approval can leave no write window; no renewal, repair,
paid or grace entitlement is invented.

Creation is inactive. Activation remains private. Archive is terminal and retains
records. Version checks, actor/request idempotency, receipt, audit and required
price/duration/buffer snapshots form one transaction. Receipts return original
facts; clients refetch current detail. Drafts and exact retry context stay only in
component memory, so a lost key cannot promise deduplication across reloads.

The lock order is request advisory lock → shop → membership → subscription →
service. A separate SQL statement after all waits checks live identity and
current database time under READ COMMITTED. Changes committed before that point
must deny; Auth revocation or expiry afterward can coexist with the authorized
commit. Held business-row locks serialize their later changes. No commit-time
cancellation guarantee or production test hook is claimed.

Publication, booking, availability, staff, billing workflows, deposits, uploads,
delegation and admin business powers are excluded. Real geography adoption,
nationwide coverage, D2 recovery/provisioning, legal retention, production and
ISS-016–020 remain open. Acceptance is **isolated service mechanics with fictional
locations**. Existing **onboarding mechanics verified with fictional locations**
remain a separate preserved boundary.

## Fresh environment and commands

Pinned Node 20.20.2, npm 10.9.2 and Supabase CLI 2.110.0 are retained. On this
machine the Node/npm cache installation requires the explicit npm CLI script;
putting its `bin` directory first and invoking `npm.cmd` incorrectly resolved a
nested `node_modules/npm/bin` path. Those failed invocations ran no checks.

```powershell
$node = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe'
$npm = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\npm\bin\npm-cli.js'
$env:PATH = (Split-Path $node) + ';' + $env:PATH
& $node $npm run lint
& $node $npm test
& $node $npm run typecheck
& $node $npm run format:check
& $node $npm run build
& $node scripts/test-identity-db.mjs selftest
& $node scripts/test-identity-db.mjs service-db
& $node scripts/test-identity-db.mjs service-all
& $node scripts/test-identity-db.mjs service-focused
& $node scripts/test-identity-db.mjs service-browser
# Each creates/reconstructs/cleans a new owned target.
# service-focused runs service API/browser; service-browser runs browser only.
```

Local `migration new --help`, `db reset --help`, `migration up --help` and
`gen types --help` were consulted. The CLI created exactly two forward migration
files. All seven earlier migrations are unchanged. Official references consulted:
[Supabase sessions](https://supabase.com/docs/guides/auth/sessions),
[database functions](https://supabase.com/docs/guides/database/functions),
[provider-validated identity](https://supabase.com/docs/reference/javascript/auth-getuser),
[Next.js 15 action security](https://nextjs.org/docs/15/app/guides/data-security),
[PostgreSQL 17 READ COMMITTED](https://www.postgresql.org/docs/17/transaction-iso.html),
[function snapshots](https://www.postgresql.org/docs/17/xfunc-volatility.html).
The changelog Markdown endpoint required native HTTP retrieval after the web
reader rejected its content type. Its hosted TLS change and newer database
release announcements do not authorize local dependency/image upgrades.

Fresh read-only checks reached explicit `desktop-linux` at
`npipe:////./pipe/dockerDesktopLinuxEngine`, Linux Engine 28.0.4, ID
`78d80ba3-82e9-41b8-9913-094005837a9c`, without endpoint overrides. The corrected
pre-creation baseline contains **34 containers, 60 volumes, 10 networks**, with
**27 non-running containers**. An initial PowerShell capture nested JSON arrays
and incorrectly counted one array per resource type; it was retained as a failed
capture, then corrected before creating any runtime resources. The valid baseline
is `.supabase/service-start-20261014-verified.json`. These are fresh observations;
older reports' coincidentally equal counts remain historical.

## Actual failures and corrections

| Attempt / check                                            | Result and correction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `maw3ady-identity-20261014161722-cd27b5` / service-db      | Existing top-level seven-migration inventory guard rejected the two authorized files. Expanded only to the explicit nine-file inventory. Scoped cleanup preserved baseline, zero differences.                                                                                                                                                                                                                                                                                                                                                                                      |
| `maw3ady-identity-20261014162242-7b8cbc` / service-db      | Identity reconstruction and 14 database groups passed; the onboarding stage had a second explicit seven-file guard. Updated that exact list. Scoped cleanup preserved baseline, zero differences.                                                                                                                                                                                                                                                                                                                                                                                  |
| `maw3ady-identity-20261014162753-5893d1` / service-db      | New migrations passed deliberate rollback probes and seed-free reconstruction/tracking. Trial predicate test was denied because the restricted helper is not executable by the ordinary fixture connection. Corrected the test to temporarily grant/set its restricted role inside a rolled-back fixture transaction; production grants stay closed. Cleanup preserved baseline, zero differences.                                                                                                                                                                                 |
| `maw3ady-identity-20261014163639-04087a` / service-db      | Passed reconstruction, migration rollback/tracking/no-pending apply, new grants/RLS/predicate tests and live nine-migration generated types. Cleanup preserved all 34/60/10 resources with zero differences. New application behavior still requires service-all.                                                                                                                                                                                                                                                                                                                  |
| `maw3ady-identity-20261014164532-e66ca2` / service-all     | Reconstruction, 9 onboarding API groups, 15 review API groups, 5 review browser groups and 9 onboarding browser groups passed. The first new service create returned sanitized PT503. Inspection found a PL/pgSQL iterator named `k` conflicting with a SQL alias; renamed it. Added a transaction-only fixture diagnostic for any remaining creation failure, exposing only SQLSTATE/identifier metadata. Cleanup preserved 34/60/10, zero differences.                                                                                                                           |
| `maw3ady-identity-20261014170638-e5f1a0` / service-focused | Dispatch inspection found the new focused mode accidentally excluded from application acceptance. Reconstruction, rollback/grants/RLS/trial checks and live types passed; cleanup preserved 34/60/10 with zero differences. This is reconstruction-only evidence. Removed the exclusion before the next run.                                                                                                                                                                                                                                                                       |
| `maw3ady-identity-20261014171345-b06282` / service-all     | All reconstruction plus 9 onboarding API, 15 review API, 5 review browser and 9 onboarding browser groups passed. First eight service API groups passed. Session/recovery denial unexpectedly returned HTTP 200; pinned provider source showed recovery verification uses OTP AMR, not a recovery claim. Added positive password AMR to the service-only helper, preserving all live checks; OTP-only confirmation/recovery sessions require normal password login. Targeted independent review accepted the fail-closed correction. Cleanup preserved 34/60/10, zero differences. |
| `maw3ady-identity-20261014172701-ed3aed` / service-focused | Fresh reconstruction and 13 service API groups passed, including original/refreshed recovery denial and all pre/post-point revocation barriers. The final JWT-expiry barrier failed to observe a database wait: guarded connection setup occurred inside the final two-second token window. Moved connection ownership/status checks before that window and added a database-time assertion proving the wait begins before expiry. No application assertion was weakened. Cleanup preserved 34/60/10, zero differences.                                                            |
| `maw3ady-identity-20261014173643-e8fb31` / service-focused | All reconstruction and all 14 service API groups / 12 observed barriers passed, including the corrected genuine token expiry test. Browser flows reached the final session/logout stage and failed there. The new test navigated immediately after logout click, unlike established tests that await the signed-out redirect; added that wait and a persisted session-removal assertion, with finer sanitized stage labels. Cleanup preserved 34/60/10, zero differences.                                                                                                          |
| Typecheck                                                  | Initially rejected BigInt literals under the existing ES target; changed to exact BigInt constructors without changing toolchain/configuration. Typecheck then passed.                                                                                                                                                                                                                                                                                                                                                                                                             |
| Focused service policy tests                               | Six tests passed. Subsequent complete unit run passed 36 tests in eight files.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Explicit pinned npm lint                                   | Passed with zero warnings.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

## Focused independent review

One independent review covered authorization/entitlement, transaction/retry/history
and disclosure. It did not repeat the completed broad authentication review.
Corrections:

1. Filter no-shop selector choices through current service RPC authorization;
   legacy owner-outcome access alone is insufficient. Validate protected page
   entry before malformed-query branches. Added revoked/recovery selector tests.
2. Confirm draft loss before activation/deactivation/archive when fields are
   dirty; focus error messages. Added browser confirmation coverage.
3. Add a genuine unchanged JWT expiry barrier after database admission, alongside
   session/trial expiry and pre/post-authorization revocation barriers.
4. Extend tests for banned/deleted/anonymous identities, cross-operation and
   hidden-target request-key conflict, and exact history/attribution timestamps.
5. Targeted correction review identified multipart-boundary instability in the
   browser retry assertion: compare the exact serialized payload field, not the
   transport envelope. This correction is tracked with the final browser run.

Pinned [GoTrue 2.193.0 verification source](https://github.com/supabase/auth/blob/v2.193.0/internal/api/verify.go)
issues OTP AMR for confirmation and recovery. The service-only identity helper
therefore requires positive password AMR; OTP-only sessions are insufficient,
without classifying every OTP session as recovery. A separate password login
restores normal access. No existing account/admin/onboarding helper changed.
Targeted review accepted this correction and required genuine provider and
persisted-state denial evidence, including refreshed recovery tokens. The focused
run now passes these cases alongside password AAL1/AAL2 and normal refresh.

The dashboard catalog link also uses the current service RPC check. INSERT grants
exclude unused protected columns; SQL assertions verify those exclusions.

Static review is not runtime evidence. The successful runtime chain, current
source hashes, exact inventory and cleanup comparisons are recorded below.

## Reused evidence and preserved inputs

The eight original account/identity/onboarding/admin/review/geography reports and
onboarding/review contracts match their pre-task byte hashes. DONE.md remains
append-only; its inherited prefix is preserved. Compared with the preceding
shop-review run’s 91 source hashes, 85 remain unchanged. The six intentionally
changed old inputs are dashboard/page.tsx, globals.css, onboarding-harness.mjs,
test-identity-db.mjs, shop-review/browser.mjs and database.types.ts (all with
their normal repository directories). The new run covers those affected paths
and the new service sources. Matching account/MFA source and test inputs justify
reusing only their unaffected broad historical behaviors; the new identity and
service boundary has fresh tests and cannot inherit historical acceptance.

The successful onboarding/review groups in `maw3ady-identity-20261014171345-b06282`
retain 101 of 107 matching final inputs. Four service-only recovery correction
inputs are `tests/services/api.mjs`,
`supabase/migrations/20261014160503_owner_service_commands.sql`,
`app/dashboard/services/page.tsx` and `lib/i18n/services.ts`. They belong solely
to the new service identity/tests/empty-selector notice. Existing account,
onboarding and review implementation/test inputs match; their affected successful
regression groups are reused explicitly, while the corrected service behavior and
full nine-migration reconstruction require the subsequent focused run. The other
two changed inputs are `scripts/test-identity-db.mjs` and
`tests/services/browser.mjs`: browser-only dispatch and logout sequencing.
The older review API result label mentioning closed service access refers to its
public/ordinary-table closure assertions; it does not deny the separately
authorized private RPC capability. The updated browser regression and new service
acceptance distinguish these boundaries.

## Verification coverage

The service API checks include genuine confirmed password AAL1/AAL2 owners and
TOTP reviewer approval; exact projections and direct-access denials; protected
field validation; concurrent creation/edit/lifecycle conflicts and authorized
original-receipt recovery; independent receipt/audit/history fault rollback;
missing/stale/expired entitlement; and unchanged shop/subscription aggregates.
Observed PostgreSQL wait graphs distinguish pre-authorization revocation from
post-authorization Auth revocation and business-row serialization. A real provider
token is admitted before expiry, held on a known row lock, then released only
after database time crosses its unchanged expiry. No production test hook or
fixed sleep establishes those claims.

## Exact changed-file inventory

33 files: 15 modified tracked files and 18 new files. The ten inherited
documentation paths are explicitly identified below; all other changes were made
for this implementation. This inventory excludes ignored runtime evidence,
credentials, logs, captured mail, session material and temporary files.

| Path                                                            | Git state        | Origin                                            |
| --------------------------------------------------------------- | ---------------- | ------------------------------------------------- |
| `DECISIONS.md`                                                  | Modified tracked | Inherited documentation, preserved and reconciled |
| `DONE.md`                                                       | Modified tracked | Inherited documentation, preserved and reconciled |
| `IMPLEMENTATION_CHECKLIST.md`                                   | Modified tracked | Inherited documentation, preserved and reconciled |
| `IMPLEMENTED.md`                                                | Modified tracked | Inherited documentation, preserved and reconciled |
| `ISSUES.md`                                                     | Modified tracked | Inherited documentation, preserved and reconciled |
| `README.md`                                                     | Modified tracked | Inherited documentation, preserved and reconciled |
| `REMAINING.md`                                                  | Modified tracked | Inherited documentation, preserved and reconciled |
| `STRUCTURE.md`                                                  | Modified tracked | Inherited documentation, preserved and reconciled |
| `app/dashboard/page.tsx`                                        | Modified tracked | This implementation                               |
| `app/dashboard/services/[id]/page.tsx`                          | New              | This implementation                               |
| `app/dashboard/services/new/page.tsx`                           | New              | This implementation                               |
| `app/dashboard/services/page.tsx`                               | New              | This implementation                               |
| `app/globals.css`                                               | Modified tracked | This implementation                               |
| `components/services/catalog-shell.tsx`                         | New              | This implementation                               |
| `components/services/service-form.tsx`                          | New              | This implementation                               |
| `docs/development/OWNER_SERVICES.md`                            | New              | This implementation                               |
| `docs/development/OWNER_SERVICE_MANAGEMENT_CONTRACT.md`         | New              | Inherited documentation, preserved and reconciled |
| `docs/development/SCHEMA_SECURITY_REVIEW.md`                    | Modified tracked | Inherited documentation, preserved and reconciled |
| `lib/i18n/services.ts`                                          | New              | This implementation                               |
| `lib/services/actions.ts`                                       | New              | This implementation                               |
| `lib/services/policy.ts`                                        | New              | This implementation                               |
| `lib/services/server.ts`                                        | New              | This implementation                               |
| `scripts/onboarding-harness.mjs`                                | Modified tracked | This implementation                               |
| `scripts/service-harness.mjs`                                   | New              | This implementation                               |
| `scripts/test-identity-db.mjs`                                  | Modified tracked | This implementation                               |
| `supabase/migrations/20261014160502_owner_service_storage.sql`  | New              | This implementation                               |
| `supabase/migrations/20261014160503_owner_service_commands.sql` | New              | This implementation                               |
| `tests/services/acceptance.mjs`                                 | New              | This implementation                               |
| `tests/services/api.mjs`                                        | New              | This implementation                               |
| `tests/services/browser.mjs`                                    | New              | This implementation                               |
| `tests/services/policy.test.ts`                                 | New              | This implementation                               |
| `tests/shop-review/browser.mjs`                                 | Modified tracked | This implementation                               |
| `types/database.types.ts`                                       | Modified tracked | This implementation                               |

The complete 14-group service API success and 12 observed barriers from
`maw3ady-identity-20261014173643-e8fb31` match 105 of 107 final inputs. Only
`tests/services/browser.mjs` and `scripts/test-identity-db.mjs` changed afterward
for logout sequencing and guarded browser-only dispatch. Every application,
migration, generated type and service API-test hash matches that success.
The final `service-browser` run supplies fresh reconstruction/browser evidence;
it does not claim to rerun the API matrix.

## Recorded authorization timing evidence

Successful API run `maw3ady-identity-20261014173643-e8fb31` observed all 12
barriers through PostgreSQL wait graphs and database time.

| Change               | Authorization timing | Persisted outcome                                  |
| -------------------- | -------------------- | -------------------------------------------------- |
| email                | before_authorization | not_authorized                                     |
| session              | before_authorization | not_authorized                                     |
| session_expiry       | before_authorization | not_authorized                                     |
| trial_expiry         | before_authorization | trial_expired                                      |
| membership           | before_authorization | service_unavailable                                |
| shop_status          | before_authorization | service_unavailable                                |
| subscription         | before_authorization | entitlement_unavailable                            |
| auth_revocation      | after_authorization  | revocation_committed_then_original_write_committed |
| locked_membership    | after_authorization  | revocation_blocked_until_original_commit           |
| locked_shop          | after_authorization  | revocation_blocked_until_original_commit           |
| locked_subscription  | after_authorization  | revocation_blocked_until_original_commit           |
| genuine_token_expiry | before_authorization | not_authorized                                     |

The provider issued `otp` AMR both before and after recovery refresh; both
sessions were denied all service projections/mutations and receipt recovery.
Confirmation-only OTP was also denied; separate password login succeeded. No
JWT, session ID, secret, mail or QR content is included in this report.

## Final successful checks and cleanup

| Check                                                                                          | Actual result                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/test-identity-db.mjs service-browser` — `maw3ady-identity-20261014174840-ef6bfc` | Exit 0. Nine ordered seed-free migrations; deliberate migration rollback, tracking and no-pending apply; effective ownership/grants/RLS/default EXECUTE; exact trial boundaries; live generated types; no advisor issues; all nine service browser groups. |
| Service API in `maw3ady-identity-20261014173643-e8fb31`                                        | All 14 API groups and 12 observed barriers passed. This run subsequently failed the browser logout sequencing test; its API success is reused with the exact 105/107 input comparison above.                                                               |
| Affected regressions in `maw3ady-identity-20261014171345-b06282`                               | 9 onboarding API, 15 review API, 5 review browser and 9 onboarding browser groups passed. Exact 101/107 final input comparison above explains scoped reuse.                                                                                                |
| Pinned npm `test`                                                                              | 36 tests / 8 files passed, including six service-policy tests.                                                                                                                                                                                             |
| Pinned npm `lint`, `typecheck`, `format:check`, `build`                                        | Passed; build includes all three dynamic service routes. Build repeats lint/type validation. Last implementation build fingerprint: `6c11a1fb111478709c47840db44583426adce4976d8229b0389e8f40a331aff9`.                                                    |
| Additional Prettier and harness `selftest`                                                     | New components, harnesses, tests and generated types passed; offline ownership/credential-safe target guards passed after browser-only dispatch.                                                                                                           |

Browser acceptance covers keyboard interaction and 320/390/1440 layouts, explicit
shop selection, private/no-store responses, CSRF/Origin/GET denial, stale drafts,
committed dropped-response retry with a frozen payload after trial expiry,
terminal archive, unavailable-entitlement reads, revoked/recovery selector denial,
logout with persisted session removal, independent sessions and public closure.
No screenshots were taken. Sensitive diagnostics, Web Storage and request-error
checks passed. The owned preview exited with code 0 and has no remaining listener.

All listed runtime attempts performed ownership-verified cleanup. Final harness
comparison: **zero differences and zero autonomous changes**, preserving all
34 containers, 60 volumes and 10 networks. A separate fresh full selected-engine
capture also matches the original pre-task baseline: all identities, lifecycle
state, restart counts, labels, mounts, ports and network attachments; volumes and
networks are unchanged. Its 27 non-running containers remain non-running.
PowerShell serialized volume/network arrays inside `value`/`Count` wrappers; the
raw capture is retained and the corrected representation is compared. Mount
arrays are sorted by destination; naturally changing health-probe logs/counters
are excluded, while health status is retained. Comparing the harness’s reduced
metadata schema directly to the full initial capture was rejected as non-equivalent.

Ignored evidence: `.supabase/service-start-20261014-verified.json`,
`.supabase/service-final-20261014-verified.json`,
`.supabase/service-final-comparison-20261014.json` and each named project directory.
Persistent `maw3ady-local-65db96c`, ERP/MSP, image-delivery and every other original
resource, including stopped resources, were preserved. Only the owned temporary
browser source draft was removed; acceptance/failure evidence was retained. No
shared-engine/WSL maintenance, pruning, remote database, provisioning or deployment
was performed. No owned preview remains.

## Final runtime source hashes

SHA-256 of raw file bytes. All **107** match the final successful reconstruction
and browser evidence. The two API-run exceptions below are test orchestration
changes only; every application/migration/API-test/type input matches its success.

| Path                                                               | SHA-256                                                            |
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
| `app/dashboard/page.tsx`                                           | `f9a8bdd67b6edc354f7d7def5c6a8a861a748f55a9f5cbd3fb25f92d76c69283` |
| `app/dashboard/services/[id]/page.tsx`                             | `b56fcff0bfd7aba2601a271a562841b650e4eb7f90eddaac9b56508fe27191aa` |
| `app/dashboard/services/new/page.tsx`                              | `f645cdd3f7dedfa95e2bf5f5b9e4e41ca132dceeee7ec7669aef1b787f859682` |
| `app/dashboard/services/page.tsx`                                  | `9274e90f990f7091417a7d2e8c436765b33f1f866cbf86414831a2b1b330b5d0` |
| `app/error.tsx`                                                    | `bff349498f85f8f57b700c6459ef110b1095d5e0b534fd2850808368a62e5d89` |
| `app/globals.css`                                                  | `3d195ca0fd0cda7f0e35f6ac36f646353443fce378dda45fd1ed841ef1b5c1a4` |
| `app/icon.svg`                                                     | `ce7b47014c2c6e98404f6051450adc48669fdd4c2605047a1f09d3dd4341df42` |
| `app/layout.tsx`                                                   | `a4c41b15a6dc38e944082474fb111cfd94e19067a57399dd00175660f8c9460f` |
| `app/loading.tsx`                                                  | `0511ac36849d7e7df9b6b0d8daba7a3f1e4c88347000040db3c237d07d06df36` |
| `app/not-found.tsx`                                                | `83a1d8f8d144bb872c542fef4f561417c0426ca6fef95c337aa49795913dbaca` |
| `app/onboarding/page.tsx`                                          | `f38b6cc0741389a769eccdbd04c02de8097f3145983a3685fa03eb4f1d371574` |
| `components/admin/mfa-form.tsx`                                    | `c2a672d26bfbb90e261122e1ff6c0c079ea333c214abbef0d85f671d4ae13a1f` |
| `components/admin/shop-decision-form.tsx`                          | `e2f32b704e3f96371a0759d4af63dcac801fee0e573416f979dbc84496ace41c` |
| `components/auth/account-forms.tsx`                                | `5d5ac826822536c2ec2c2a62b0ae04e179285b73d1b2154800a3e07018dbe959` |
| `components/auth/auth-shell.tsx`                                   | `1b4e8d1b08bbbb62ff156467bdb6986dd122bbf63dec752767124999ab717551` |
| `components/services/catalog-shell.tsx`                            | `3011cd2fb6dbb6745f0f801f8f0eb3b915bc8e41817ac853798e8446692f4cd4` |
| `components/services/service-form.tsx`                             | `9779c57c2a08af2ed8178872586ce6077b11b2217b0f0d9454c5bd1c6908c144` |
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
| `lib/i18n/services.ts`                                             | `72e1083c8764f7035516230e1fa7235ed0326e81d924dd991a96938f293097d5` |
| `lib/i18n/shop-review.ts`                                          | `c779042268950f1db2320b08bfe60a4bd86089bfbbe46154d6d7fdc7f128146b` |
| `lib/i18n/shops.ts`                                                | `8401892c57af8f40d4a3269b8a61c137cdfe511d9d5ad237ff881704aa4b364c` |
| `lib/services/actions.ts`                                          | `4c6f4a542b566824b9dac6549fd3b3d5038b3098c7e967d35c362fc84adf1bb1` |
| `lib/services/policy.ts`                                           | `9695c35d0a54c88028a259b2b85c637b3c937908eab01cd6138624ae3b4c486d` |
| `lib/services/server.ts`                                           | `e50fd1892f974c1d0492015d6cfd33dd991d699e878a49a068930bc897ff9190` |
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
| `scripts/onboarding-harness.mjs`                                   | `8ad7cf60952ac265086054b60b6f1cf79dafaa8e516c6991e9c97c61c650e2eb` |
| `scripts/service-harness.mjs`                                      | `85f32e7bf3d19f4324546c98666059e14a1b8522d043802e1912ebf49191dd4f` |
| `scripts/shop-review-harness.mjs`                                  | `b430164abd620756432de90eb68607581022e14612447917200ba0af9bebaa36` |
| `scripts/test-identity-db.mjs`                                     | `6fda120f62af3b0b77b3a3ed1d28b3603a80668c19dd70f065a849b2384f6229` |
| `supabase/migrations/20261009000001_identity_foundation.sql`       | `1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120` |
| `supabase/migrations/20261010000001_onboarding_reference_data.sql` | `2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace` |
| `supabase/migrations/20261010000002_pending_shop_aggregate.sql`    | `1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52` |
| `supabase/migrations/20261010000003_onboarding_commands.sql`       | `2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036` |
| `supabase/migrations/20261013164639_admin_totp_access.sql`         | `7192d68b50584c0f2f46fe03be20b86336447dc7f7280211fe28937bbd113ab7` |
| `supabase/migrations/20261014104622_shop_review_storage.sql`       | `6457cdac9b74edfbaee9178ffd594918bedac3bc5a5cd0a0a029c0243858a565` |
| `supabase/migrations/20261014104624_shop_review_commands.sql`      | `9e2e365bb76a4cf30358cc75e881486409814663cd7726051e1c512af19e767c` |
| `supabase/migrations/20261014160502_owner_service_storage.sql`     | `e0d7bb07efbbfd95302bfacf3c221146e511d60dc6987518c73f5b4dfb55201a` |
| `supabase/migrations/20261014160503_owner_service_commands.sql`    | `6252b00cc3a25536f8bfa2e6a3f53a5512b9735fbc1f871e3d298eedea796c29` |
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
| `tests/services/acceptance.mjs`                                    | `78f0544a6d7e23140540218875c2938c1df8afda7d9bf5468213547b130955f0` |
| `tests/services/api.mjs`                                           | `dc475753970ee591c51115f0954ee1729e1602d38d28514405933973938e501c` |
| `tests/services/browser.mjs`                                       | `612ddc4e174ff7c6b562dce08a74737594b94b81356606d4e6c70f34b637f00c` |
| `tests/services/policy.test.ts`                                    | `eeb6ad697a618c521446d0cc6738f7745a6c3dc2fae90c3297904e29a0900741` |
| `tests/shop-review/acceptance.mjs`                                 | `c1321d9b5c80904d359d95be037b946a9ce3567679e67aa1ff90f56cf3b0c829` |
| `tests/shop-review/browser.mjs`                                    | `f9c4e2db29ff51901e6b9ea26ba38fbc64b29600acf034ecdf4f34ad22dc3227` |
| `tsconfig.json`                                                    | `a1a022c12c205ade4c5dd9969feffcaf5d05e07417755632ab2f7eef3eb9ce44` |
| `types/database.types.ts`                                          | `b3c29fc0e3f328350e7c79d90239a2534abbabcfada0d201bfc4ac6ca0cc8a21` |
| `vitest.config.ts`                                                 | `695e978f57134bac5f66b6dac91d99b5eb0d4f9465a6c8a89da86e13ee2ac872` |

### Successful API evidence exceptions

| Path                           | Successful API run hash                                            | Final hash                                                         | Reason                                                                    |
| ------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| `scripts/test-identity-db.mjs` | `616baf6c573b1bae82baa8723f28f0518dda32ef37971ff5e4ae289be3b42fe9` | `6fda120f62af3b0b77b3a3ed1d28b3603a80668c19dd70f065a849b2384f6229` | Guarded browser-only dispatch; API logic unchanged                        |
| `tests/services/browser.mjs`   | `568b2007bee306c3723afdf8109478ce7bd44012a9be67f798ff42f605a0faf2` | `612ddc4e174ff7c6b562dce08a74737594b94b81356606d4e6c70f34b637f00c` | Await logout completion and assert persisted removal; API logic unchanged |

### Preserved configuration hashes

| Path                   | SHA-256                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `package.json`         | `b28be87a7527c63748aefd50fbbfcb76937b8a8d152d45cc7aa55c80cbd9daae` |
| `package-lock.json`    | `6d14da363ac22e88f8232d0d006438f9a2afb289b25aad3b83abae0e4e2fdeef` |
| `supabase/config.toml` | `81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003` |

All seven pre-existing migrations and these configuration files have no Git diff.
Final branch is `main`, HEAD `27aa5ab15ae5e9a61f555c12371cac5f8bc62d30`,
with the 33-file inventory above and an empty index. Nothing was staged, committed
or pushed. Production and the explicitly excluded capabilities remain unaccepted.

Final documentation checks: Prettier passed for changed current documents; the
new DONE entry was checked separately to preserve its inherited bytes. All 136
local links/anchors across 11 changed documents resolve. `git diff --check`
passed; untracked-source whitespace checks passed, retaining only the existing
Markdown hard breaks in DECISIONS.md. Scoped private-key/JWT/provider-secret/
credential-URL scans found no matches. The explicit inventory contains no runtime
artifact, mail, secret, screenshot or temporary path. All eight original
acceptance reports/contracts retain their pre-task byte hashes, and DONE.md
retains its exact inherited byte prefix.
