# Private owner staff catalog and service assignments — acceptance

## Current state

**2026-10-23: implemented and verified as isolated private staff mechanics.**
The user approved ST1–ST7 and all detailed rules in
[OWNER_STAFF_CONTRACT.md](OWNER_STAFF_CONTRACT.md), recorded as DEC-060–066.
No dependency was added or installed. No staging, commit, push or deployment is
authorized. Staff hours/time off, invitations, account access/delegation, photos,
public profiles, availability/booking, billing, real geography, production and
provisioning/recovery remain excluded. Catalog eligibility does not establish slots.

Starting state was reconfirmed as `main`,
`4d307b486ca91b82ab74618fe388b9791dd314b9`, empty index, seven modified documents
and the untracked staff contract. All eight inherited document hashes matched
the completed proposal snapshot. Their original bytes, plus DECISIONS.md and
hashes of 208 tracked files, are preserved in ignored
`.supabase/staff-start-20261023T131155Z`.

## Implementation and boundaries

- Two forward migrations preserve the eleven prior migrations. Five forced-RLS
  tables store independent staff identities, current same-shop associations,
  complete immutable version heads/memberships, and actor/request receipts with
  an internal UUID. Five restricted RPCs expose exact projections and commands.
- New profiles are inactive. Staff/service state determines catalog eligibility;
  disabled and archived service links remain. Archive is terminal. There is no
  account or membership relationship, photo, schedule, booking or public endpoint.
- One aggregate version and one change stamp bind current state, full relational
  history, immutable receipt and audit. Same-shop FKs remain effective under
  elevated fixture access. Ordinary roles have no direct table access.
- Current verified live password-backed owner authority gates all operations.
  Exact replay precedes new-write entitlement/lifecycle/version/assignment checks.
  New changes require the intact original trial. Reads/exact replay remain after
  expiry. Fresh post-lock authorization retains the documented later Auth/time
  change limitation; business-row revocations serialize through held locks.
- Protected private routes/actions use strict Zod and SQL validation, CSRF/Origin,
  the accepted identical-bearer read helper, complete paged selection, memory-only
  drafts/frozen retries, read-only expiry/archive views and navigation warnings.

## Commands and results

Use the installed Node 20.20.2 binary at
`C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe`.
Commands below used installed tools, never `npx` downloads or package installation.

| Check                                                               | Result and qualification                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installed Supabase CLI `migration new`                              | Created two forward files. Both first calls produced the same-second version; the empty new command file was removed and regenerated at a distinct later timestamp before execution. No prior migration changed.                                                                                                                                                                                                                                                                                |
| `node scripts/test-identity-db.mjs staff-db` Run01                  | Passed on `maw3ady-identity-20261023132124-1dafb3`: migration rollback probes, seed-free reconstruction, SQL role/grant/constraint checks, security advisors, generated public types and cleanup. This predates review corrections; it is not final schema acceptance.                                                                                                                                                                                                                          |
| `node node_modules/typescript/bin/tsc --noEmit`                     | Passed initially and after implementation/review changes.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Focused policy tests                                                | Five passed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Actual create-page shop-transition test                             | Initial `.test.tsx` name did not match the existing `.test.ts` filter. Corrected filename then exposed missing JSX transform. Enabled the already-installed React test plugin; no dependency changed.                                                                                                                                                                                                                                                                                           |
| `node node_modules/vitest/vitest.mjs run`                           | 14 files / 58 tests passed with the corrected configuration, including the shop-transition regression.                                                                                                                                                                                                                                                                                                                                                                                          |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0`         | Initial unused fixture import warning corrected; rerun passed.                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Repository `format:check` command, executed with installed Prettier | Passed for the configured app/lib/root globs.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `node scripts/test-identity-db.mjs staff-all` Run02                 | Corrected SQL, types and build passed on `maw3ady-identity-20261023133944-0d3bfc`. First API group failed at an unfiltered raw staff DELETE assertion; only the assertion label survived, so historical status/cause is unknown. No API group or browser pass is claimed. Cleanup passed.                                                                                                                                                                                                       |
| Run03, `maw3ady-identity-20261023135916-4e9c16`                     | Deliberately invalidated after targeted review found a duplicate lexical declaration in the expanded API test. The source-input guard stopped acceptance after initial platform reconstruction and cleanup passed. No API/browser execution or pass is claimed.                                                                                                                                                                                                                                 |
| Pre-Run04 corrections                                               | Renamed the duplicate variable; explicit native syntax checks passed for all eight new/affected harness modules. Subscription fixture timestamps now preserve PostgreSQL microseconds and restoration must re-establish the original trial. Filtered direct DML tests reach authorization; safe HTTP status/code events are retained on failure.                                                                                                                                                |
| Run04, `maw3ady-identity-20261023140355-d331cd`                     | Exact SQL/type/build reuse gates passed; fresh thirteen-migration installation passed. Four API groups passed, then the elevated history TRUNCATE fixture failed because a referencing FK guard ran before the expected immutable trigger. Safe failure events and the exact error were retained. No barrier/browser pass. Cleanup passed.                                                                                                                                                      |
| Run05, `maw3ady-identity-20261023141122-581c04`                     | Five API groups passed, including corrected immutable TRUNCATE and every aggregate rollback fault. The trial fixture then tried changing only the end, violating the existing exact-720-hour database constraint before staff authorization. This is a fixture defect, not an accepted application result. Safe diagnostics retained; cleanup passed.                                                                                                                                           |
| Pre-Run06 corrections                                               | Assert the malformed duration's `23514` rejection separately in rollback; shift both trial dates to test non-original entitlement and restore both exact values. Add missing-subscription read/replay/restoration, late approval, service field edit/replay without staff history changes, and an hours-form write/read regression. Native syntax and scoped lint passed; production inputs remain unchanged.                                                                                   |
| Run06, `maw3ady-identity-20261023142403-b89edd`                     | Eight API groups passed, including corrected trial fixtures, exact missing-subscription restoration, late approval and service edit/replay. Six observed pre/post session deadline, unconfirmation and logout cases passed; JWT-before failed to observe a wait and retained a `PT403` response. No browser run. Cleanup passed with zero differences.                                                                                                                                          |
| Pre-Run07 corrections                                               | Guarded connection ownership/CLI setup occurred after entering the 2.5-second JWT window: a concrete timing defect. Move all setup before the window and record database dispatch time, expiry, observed wait and response time. Run06 lacks the exact dispatch/expiry timing needed to prove its historical crossing moment; the later result cannot supply it. Apply the two targeted fixture-review corrections and explicit metadata-spoof/rejected-shop assertions; no production changes. |
| Run07, `maw3ady-identity-20261023143438-39d00f`                     | Eight API groups passed, including spoofed JWT metadata and rejected-shop denial. Six earlier Auth barriers passed. JWT-before recorded a live dispatch at `14:41:43.519704Z`, expiry `14:41:46Z` and immediate `200` at `14:41:43.593Z`, without a wait; gate rollback/unlock/close failed. No browser run. Whole-target cleanup passed with zero differences.                                                                                                                                 |
| Pre-Run08 correction                                                | The reordered fixture held an idle transaction during the two-minute wait. A lost gate is established by the immediate commit and failed connection cleanup; idle-transaction timeout is a concrete explanation, but Run07 did not retain the connection error code/settings. Open the guarded connection first, poll it outside a transaction, then acquire the gate near expiry; retain settings/error codes and keep live-token/observed-wait assertions. No application change.             |
| API component reuse gate                                            | Run07's eight successful groups remain source-bound. Exactly 153 inputs match; only runner/reuse-helper/boundary inputs differ. The runner exception pins old and reviewed current SHA256. Positive gate and negative runner/API/dependency mutations passed. No failed barrier or unexecuted browser result is reused.                                                                                                                                                                         |
| Run08, `maw3ady-identity-20261023144915-c7c57f`                     | All eight Auth timing cases passed, including both observed genuine JWT crossings and unchanged-token/restoration assertions. Current gate settings were `idle_in_transaction_session_timeout=1min`, `idle_session_timeout=0`; no gate errors. Trial-before then failed its initial-live assertion because connection setup followed the three-second deadline. No browser run. Cleanup passed.                                                                                                 |
| Pre-Run09 corrections                                               | Reviewer confirmed moving trial connection/snapshot/trigger setup before the deadline, using one materialized clock for observation, pre-opening the business revocation connection before the five-second wait, and starting session deadlines after trigger setup. Assertions and application rules are unchanged. Syntax/scoped lint passed.                                                                                                                                                 |
| Run09, `maw3ady-identity-20261023145949-67c509`                     | All six boundary groups / 27 completed observed barriers passed. First browser run failed on an ambiguous validation alert selector: both the correct form error and empty Next route announcer matched. Immediate DOM/screenshot, actual route, token timing and separately timestamped Auth/RPC probes were retained. No browser group pass claimed. Cleanup passed.                                                                                                                          |
| Pre-Run10 correction                                                | Scope validation text/focus to the form message, preserving the exact `2–100` assertion; correct the old literal `2?100` focus selector. Reviewer confirmed the correction and a separate boundary-component gate with exact runner pins. Two positive reuse gates and seven changed-input rejection checks passed. No application change.                                                                                                                                                      |
| Run10, `maw3ady-identity-20261023151518-b9fa23`                     | CLI start exited 1 before creating any target container or volume. Stdout was suppressed for credentials and stderr supplied no cause; no acceptance ran. Cleanup comparison was empty. The historical startup cause cannot be recovered.                                                                                                                                                                                                                                                       |
| Pre-Run11 diagnostic                                                | Read-only selected-engine Docker 28.0.4 and installed CLI 2.110.0 checks passed. Add only fixed startup-failure flags and byte count from suppressed stdout, never raw values; command arguments/options unchanged. Reviewer confirmed safety and current runner pin `dcaeecb6081a4e70eae262cc17b8ed1aa985b8b1c0a351c4f01e953b3982ba3c`. Syntax/scoped lint passed.                                                                                                                             |
| Run11, `maw3ady-identity-20261023152313-322570`                     | All four browser behavior groups passed and cleanup preserved all resources. Visual review then found the staff create-link contrast defect, so full accessibility acceptance remained incomplete. Run10 causation remains unknown.                                                                                                                                                                                                                                                             |
| Pre-Run12 correction                                                | Scoped staff-link CSS changes text from inherited green to white (calculated 1.167:1 before, 5.767:1 normal and 7.616:1 hover afterward). Fresh build/browser required. Reviewer confirmed scope and exact CSS old/new hash exception for unaffected backend evidence; arbitrary CSS changes reject reuse. Contrast tests isolate normal/hover/keyboard focus and await completed transitions at 320/390/1440. Syntax/lint and two positive/eight negative reuse checks passed.                 |
| Run12, `maw3ady-identity-20261023153739-da1a91`                     | Passed: fresh production build and all four browser groups, nine responsive screenshots and nine settled normal/hover/keyboard-focus contrast observations. Source-bound API and boundary reuse passed; all 156 final runtime inputs match. Owned preview and disposable target cleanup passed.                                                                                                                                                                                                 |

Initial sandbox module resolution and CLI telemetry reads failed before checks;
scoped authorized native execution resolved those environment access errors.
Logs and failure diagnostics are retained under the ignored preservation/run
directories. No failed or skipped check is counted as passing.

## Independent review

One focused independent reviewer found four concrete corrections: create-page
state must reset on shop changes; read grants/projections must name only necessary
columns; valid long names must wrap at 320px; receipts need the approved internal
UUID. All four were corrected. The actual page transition test passes; SQL grant
and receipt assertions and responsive browser cases are in the fresh matrix.
Targeted follow-up additionally required independent bounded fixture cleanup,
failure-time DOM/screenshots before optional probes, exact complete history/audit/
receipt chains, recovery of post-authorization committed receipts, catalog
readiness before screenshots, scoped alert selectors and missing observed race
orders. These were corrected. The reviewer found no additional implementation or
reuse-gate defect; a duplicate declaration found during follow-up was corrected
and native syntax checks now pass. This is static review, not runtime acceptance.
Targeted review of the added regression fixtures found two further test-only
corrections: restore a deleted subscription only after its deletion committed,
preserving the primary error; and wait for the hours destination document rather
than a transient outgoing success message. Both were corrected after Run06
finished. No application authority/transaction change is required by either finding.
The reviewer confirmed the JWT setup reorder statically and required separate
attempt/completion records plus a genuinely refreshed metadata-bearing token.
Both were applied before Run07; the spoof fixture asserts preserved session ID,
password AMR and the spoofed claims before testing all five capability denials.
Further targeted review confirmed the outside-transaction JWT wait and required
pinning both runner hashes for the API reuse exception. Those pins and negative
gate checks were added before Run08. Later passes do not establish missing
historical timing or connection-error facts from Run06/07.
The final ordering sweep found the trial and business-revocation setup hazards
described above and confirmed their corrections before Run09. The current
one-minute idle-transaction setting supports the Run07 timeout explanation but
does not reconstruct its missing connection error. Run08's successful JWT cases
prove the corrected behavior, not historical causation.
The first browser failure was directly diagnosed from its retained strict-mode
error and immediate screenshot/DOM: validation was present; the test selected an
extra framework announcer. The reviewer confirmed the scoped correction and
boundary gate; API/boundary runner exceptions now pin the reviewed
`027b65fd21173a475014703b91e4b37eca1725ec2f15fc1bb2b21b630dec6ef6` bytes.
The subsequent diagnostic-only startup change was separately reviewed and
repinned to `dcaeecb6081a4e70eae262cc17b8ed1aa985b8b1c0a351c4f01e953b3982ba3c`;
it changes failure observability, not runtime setup or acceptance assertions.

The final visual review found the staff create-link contrast defect. The reviewer
confirmed the scoped CSS correction and exact old/new hash exception, then
required independent normal/hover/keyboard-focus measurements after transitions
settle. Run12 verifies all nine measurements at 320/390/1440px: 5.767:1 for normal
and keyboard focus, 7.616:1 for hover. Final narrow/wide catalog screenshots were
visually inspected along with the form layout evidence; text wraps, focus remains
visible and the asserted overflow/label checks pass. Review findings are corrected
and affected runtime checks pass; no reviewed defect remains open for this slice.

## Final accepted coverage

| Area                             | Accepted evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL and generated types          | Corrected Run02: two SQL groups, migration rollback probes, thirteen-migration seed-free reset/tracking, forced RLS, exact roles/column grants, helper closure, same-shop/version FKs, security advisors and generated public type parity. Later targets freshly install all thirteen migrations and verify history and PostgreSQL 17.6; their reuse gates require the relevant Run02 hashes.                                                                                                                                                                                |
| API                              | Run07's eight complete groups: all five capability boundaries, exact projections and validation, inactive creation/lifecycle, retained links and automatic eligibility, account independence, complete history/receipt/audit equality, 100/101 assignments, stable pagination, exact concurrent replay/version races, rollback faults at every aggregate stage, original-trial entitlement and retained reads/replay. Source-bound reuse is mapped below.                                                                                                                    |
| Observed boundaries              | Run09's six groups / 27 completed barriers: genuine session `not_after`, email unconfirmation, provider logout and real JWT expiry before/after authorization; trial and membership/shop/subscription timing; profile/set/activity/archive races in both orders; shared service deactivation/archive order; five-second lock timeout. Exact fixture restoration, subsequent denials and recoverable committed receipts are asserted. Attempt records are not counted as completed barriers.                                                                                  |
| Browser and affected regressions | Run12's four groups: explicit shop/foreign boundaries; validation/keyboard/labels/errors; complete paged selection; aggregate stale draft retention and navigation warnings; activation/deactivation/terminal archive; committed dropped-response frozen retry after expiry; second-shop reset; genuine refresh-margin read, logout and independent session; service/hours/dashboard routes and a whole-week hours Server Action/read. No Web Storage is used. Nine screenshots cover create/detail/catalog at 320/390/1440px; nine settled link-contrast observations pass. |
| Offline quality                  | All 14 unit files / 58 tests, strict TypeScript, full ESLint and subsequent changed-harness scopes pass. Configured formatting and final documentation formatting/link/whitespace checks pass. The final production build includes the CSS correction and typechecking. No dependency change or install.                                                                                                                                                                                                                                                                     |

The final run exited successfully. Reports are retained under ignored
`.supabase/identity-tests/maw3ady-identity-20261023153739-da1a91/`.
The complete 156-file runtime manifest, current-byte comparison and component
mapping are in `.supabase/staff-start-20261023T131155Z/accepted-runtime.json`,
recorded at `2026-10-23T15:44:47.963Z`, with zero mismatches.

| Final artifact                                                  | SHA256                                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------ |
| Runtime input manifest                                          | `fec708f58fc80f0e935fe515a67155b429f15fe0e995c3b9f48c7dfd4fb79bc7` |
| `owner-staff-api-results.json` (explicit reused component)      | `27ee837ce5d51788ec8ba8a434b98326ef70b598596a341c803fb9b92dd20a47` |
| `owner-staff-boundary-results.json` (explicit reused component) | `9c705cdec276dd0b15f3444723a1bde14b3cbc756c421920e048f13e4cd190ae` |
| `owner-staff-browser-results.json` (fresh Run12)                | `b44e4c136541cf8deb09602bd3a10005a00d4c035a56a276489ad265ac0a2313` |
| Fresh production build                                          | `068c5156c2d1d1db77bcae8cbaa0abc38daa1c472b9e5e602d927c8209aa1389` |
| Staff storage migration                                         | `f2e917cf0bd2da6057fd948930ff62b0c775e280ae04d3236291e6a7a9565ad6` |
| Staff command migration                                         | `7acc69bfa874937610252b3ab14ab1abab7c98be7f9324ff8875963e4d69e86f` |
| Generated `types/database.types.ts`                             | `6ed577ba3459f1f77d918db683974b5140e3002f76c9923d978e277324577c1b` |

## Evidence reuse and historical limits

No prior hours/service pass is staff acceptance. Run01's changed migration inputs
require new SQL reconstruction, and the changed unit configuration justified the
full unit gate. The fresh staff runner reconstructs the accepted eleven-migration
baseline once and tests staff additions, without rerunning each legacy milestone's
broad reconstruction/suites. `scripts/staff-evidence.mjs` gates reuse of Run02's
successful SQL/type component on all thirteen migration bytes, assertion source,
generated types and dependency hashes; fresh installation/history and the exact
PostgreSQL version must match. Build reuse separately requires bidirectional
production-input equality and an identical build artifact. The final CSS change
correctly rejected the Run02 build: Run12 built production assets and ran the
browser checks afresh. No Run02 API/browser result is reused.

| Component        | Final input comparison and coverage decision                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run02 SQL/types  | All thirteen migrations, `tests/owner-staff/acceptance.mjs`, generated types and both dependency files match exactly. Acceptance-only API/boundary/browser/fixture changes require their own affected evidence. CSS does not participate in SQL/type checks. Current installation/history/runtime version is checked separately on each disposable target. Source report digest: `4167f9b9ea69683dacaaeea15afc22beff8fb79d27b0a066397380a64f6460f8`. |
| Run07 API        | 151/156 inputs match. Differences are `app/globals.css`, `scripts/staff-evidence.mjs`, `scripts/test-identity-db.mjs`, `tests/owner-staff/boundaries.mjs` and `tests/owner-staff/browser.mjs`. All API/shared fixture/backend/migration/type/dependency inputs are identical. Boundaries have separate evidence and browser checks run fresh. Source API digest: `2848755673573db2b3eecb37b73413511262fda40708e9d16c0ccb381eb2097e`.                 |
| Run09 boundaries | 152/156 inputs match. Differences are the same four presentation/reuse/runner/browser files, excluding `boundaries.mjs`, which matches exactly. Boundary/API/shared fixtures and backend/migration/dependency inputs are identical. Source boundary digest: `9fa99e73a376d29603f1ceea0e6f8acb9d90bb5a7c6a90fe12579673d64c6855`.                                                                                                                      |

Runner exceptions pin both the original and reviewed current hashes; current
`scripts/test-identity-db.mjs` is
`dcaeecb6081a4e70eae262cc17b8ed1aa985b8b1c0a351c4f01e953b3982ba3c`.
Its changes add component reuse wrappers and credential-free startup diagnostics;
runtime setup/options are unchanged. The CSS exception accepts only
`5900b0a0745e6c6c0670c5e3f793140a5c8eb342aa2957d6089c148415ec334b`
to `19fc72f1d6a549812be8bb84b23010acfd3414b00533aacb70715eb93f652460`:
the reviewed staff-link contrast fix, which backend tests do not consume.
Arbitrary CSS/backend/dependency/runner changes refuse reuse. Two positive and
eight negative gate checks pass (`reuse-gates12.json` in the preservation folder).
Original component manifests and report digests remain recorded; Run07 and Run09
remain failed whole runs. Their unaccepted components are never promoted to passes.

Interim preservation check at `2026-10-23T13:59:08.813Z`: all 312 retained Run18–21
artifacts and eleven old migrations match; dependency files match. Of 134 old
hours runtime inputs, 129 remain unchanged. The five differences are the guarded
runner, expanded generated types, React unit-test configuration, dashboard staff
link and scoped staff CSS. Their affected checks are new guarded staff acceptance,
schema/type checks, all 58 unit tests, dashboard selection and responsive browser
regressions respectively. The inherited DONE.md byte prefix is intact.

The hours ISS-023 disposition is preserved. Run18/19 remain failures with unknown
historical causes; the separately proven read-refresh defect is not their diagnosis.
No existing report, historical artifact or excluded capability is relabeled.

Broad unchanged identity/onboarding/admin/review/service/hours suites are not
claimed as fresh staff passes. The staff fixtures freshly exercise ordinary
signup/confirmation/password login, TOTP owner access, fictional onboarding and
review, service create/edit/activation/archive/replay, and shared service locks.
Fresh browser coverage covers dashboard selection, hours reads/actions,
refresh/logout and an independent session. The unchanged identical-bearer hours
read helper is reused directly. Legacy tests that write Auth as an application
or install provider triggers are not imported into this milestone. This does
not prohibit authorized disposable fixture setup: genuine-session `not_after`
and email-unconfirmation changes, exact restoration, unchanged-token checks,
provider logout, real JWT expiry and both authorization sides have fresh staff
evidence. Provider ban/delete and metadata fixtures use ordinary owned provider
operations; no application Auth write or provider trigger is added.

## Ownership and cleanup

Fresh selected-engine inventory at `2026-10-23T13:13:25.621Z` verified
`desktop-linux` / `npipe:////./pipe/dockerDesktopLinuxEngine`, Docker 28.0.4:
36 containers including 27 stopped, 62 volumes, 12 networks. This is a fresh
inventory, not reuse of old counts. The final capture at
`2026-10-23T15:44:51.922Z` has the same 36/27-stopped/62/12 inventory.
`resource-comparison.json` in the preservation folder reports zero differences
for all original resources and zero protected/autonomous differences for each of
the twelve attempts. Comparison excludes only rotating `containers.state.Health.Log`
records; remaining state/health, identity, restart, label, mount, port, network and
volume metadata are compared. Every owned target is removed; every preview is
stopped or was never started. `preview-listeners.json` at
`2026-10-23T15:45:33.791Z` records no listener on owned preview port 55435.

Persistent `maw3ady-local-65db96c`, ERP/MSP, image-delivery and every unrelated
resource, including stopped resources, are preserved. Fictional geography was
used only on newly owned disposable targets. No shared maintenance/restart,
pruning, remote operation, persistent provisioning or deployment occurred.

Final preservation checks retain all 312 historical hours artifacts, all eleven
prior migrations, both dependency files and the inherited DONE/DECISIONS byte
prefixes. The five expected differences among 134 historical runtime inputs are
mapped above; they are not described as unchanged hours acceptance inputs.
The source-bound final checks and all 37 changed-file hashes are retained in
`.supabase/staff-start-20261023T131155Z/final-checks.json`.

## Working inventory

Final scoped inventory: 13 modified tracked files and 24 untracked files,
including the eight inherited documentation changes. Branch remains `main`, full
HEAD `4d307b486ca91b82ab74618fe388b9791dd314b9`; the index is empty.
Ignored runtime/evidence files are excluded. No staging, commit or push occurred.
Local links, terminology, scoped credential/artifact checks and whitespace pass.

```text
DECISIONS.md
DONE.md
IMPLEMENTATION_CHECKLIST.md
IMPLEMENTED.md
ISSUES.md
REMAINING.md
STRUCTURE.md
app/dashboard/page.tsx
app/dashboard/staff/[id]/page.tsx
app/dashboard/staff/new/page.tsx
app/dashboard/staff/page.tsx
app/globals.css
components/owner-staff/catalog-shell.tsx
components/owner-staff/staff-form.tsx
components/owner-staff/use-staff-mutation.tsx
docs/development/OWNER_STAFF.md
docs/development/OWNER_STAFF_CONTRACT.md
docs/development/SCHEMA_SECURITY_REVIEW.md
lib/i18n/owner-staff.ts
lib/owner-staff/actions.ts
lib/owner-staff/navigation.ts
lib/owner-staff/policy.ts
lib/owner-staff/server.ts
scripts/staff-evidence.mjs
scripts/staff-harness.mjs
scripts/test-identity-db.mjs
supabase/migrations/20261023131304_owner_staff_storage.sql
supabase/migrations/20261023131321_owner_staff_commands.sql
tests/owner-staff/acceptance.mjs
tests/owner-staff/api.mjs
tests/owner-staff/boundaries.mjs
tests/owner-staff/browser.mjs
tests/owner-staff/fixture-cleanup.mjs
tests/owner-staff/policy.test.ts
tests/owner-staff/shop-transition.test.ts
types/database.types.ts
vitest.config.ts
```
