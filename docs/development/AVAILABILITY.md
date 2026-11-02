# Private schedule-fit preview — implementation and acceptance

Status: approved private preview implemented and isolated local acceptance
verified, with the explicit component/reuse qualifications below. The November 2
continuation is current. Earlier pending-state statements and date-window limits
describe the historical October checkpoint and are retained for audit.

## Authorization and preserved starting state

The user approved A1–A6 and the complete task in
[AVAILABILITY_CONTRACT.md](AVAILABILITY_CONTRACT.md), recorded as DEC-074–079.
Actual starting branch: `main`; HEAD:
`367e23b554e04efc2c6f16f07634758b82f71f99`. The index was empty. Five inherited
tracker edits (DONE, IMPLEMENTATION_CHECKLIST, ISSUES, REMAINING, STRUCTURE) and
the untracked contract were preserved in the ignored
`.supabase/availability-start-20261024/` baseline before implementation.
No dependency installation, shared infrastructure change, staging, commit, push
or deployment is authorized.

## Minimal physical design

The approved snapshot and privacy requirements lead to one new forward migration
with a read-only computation entrypoint, `public.owner_schedule_fit(json)` (one
unnamed argument). It creates no application tables. The four-key JSON body
is exactly A4's request; `json` preserves raw whitespace for independent byte
checking before conversion to `jsonb`. `X-Maw3ady-Calendar` is a transport digest of the
server's timezone mapping for the two working dates, not a user policy setting,
clock override or extra logical input. PostgreSQL reads it from request headers,
independently derives and
compares it before computing. No raw snapshot leaves the database.

The entrypoint and all nested data-reading functions are STABLE and use the
calling SELECT's committed snapshot. A single `statement_timestamp()` supplies
identity expiry, horizon and strict lead comparisons at full precision. The
new narrowly granted NOLOGIN/NOBYPASSRLS read role has no write/history/receipt or
subscription privileges. An internal identity helper uses the existing narrow
identity role and the same established predicate with that single sampled clock.
Existing writer functions and lock ordering remain unchanged.

Private pure helpers expand both dates' actual UTC minute inverse images, build
canonical multiranges, subtract retained UTC exceptions and require containment
of the whole elapsed interval by one staff member. They are not callable by
ordinary clients. Database input sentinels run before hydration and calculation.
The RPC declares a five-second statement timeout, hoisted by PostgREST before
its main query; acceptance must prove cancellation on the pinned runtime.

The resulting catalog has one public entrypoint and six new private helpers:

| Signature | Purpose |
| --- | --- |
| `public.owner_schedule_fit(json) → jsonb` | Authorized bounded snapshot and exact projection. |
| `maw3ady_private.preview_actor(timestamptz) → uuid` | Existing caller identity checks at the sampled snapshot time. |
| `maw3ady_private.preview_iso(timestamptz) → text` | Canonical millisecond UTC output. |
| `maw3ady_private.preview_calendar(date) → table` | Real UTC minutes mapped to the selected and following Beirut dates. |
| `maw3ady_private.preview_week(jsonb,timestamptz[],integer[],integer[]) → tstzmultirange` | Exact recurring-week inverse image. |
| `maw3ady_private.preview_exceptions(jsonb) → tstzmultirange` | Retained UTC exception union. |
| `maw3ady_private.preview_fit(date,timestamptz,integer,integer,jsonb,jsonb,jsonb,text) → jsonb` | Private interval fitting and calendar-proof verification. |

These counts follow the implemented invariants; they were not a preselected
migration/RPC quota. Existing forced RLS stays enabled. New role-specific SELECT
policies and column grants reach only current owner/shop/service/staff/schedule
facts, and two partial GiST overlap indexes support uncancelled exception reads.
No ordinary actor gains raw-table or private-helper access. No cache, settings,
reservation, history or receipt table is created.

The first-party `/api/owner/schedule-fit` POST Route Handler uses the existing
identical-bearer read pattern, strict Zod, streaming byte limits, same-origin and
CSRF checks, private no-store responses and a total 30-second deadline. The owner
page `/dashboard/schedule-fit` uses existing private catalog selectors. Selector
reads are separate from, and never inputs to, the authoritative preview snapshot.
Client memory holds selections/results only. A response calendar digest lets the
browser verify its timezone presentation against the server before showing labels.

The design follows PostgreSQL's documented
[STABLE snapshot semantics](https://www.postgresql.org/docs/17/xfunc-volatility.html)
and PostgREST's [hoisted function settings and read-only STABLE POSTs](https://docs.postgrest.org/en/v14/references/transactions.html).
The current [Supabase changelog](https://supabase.com/changelog) was reviewed;
no platform update is included. Runtime proofs, not these references, establish
acceptance on the pinned local images.

## Limitations retained

Appointments, resources and booking eligibility are unevaluated; add-ons are
unsupported. Nothing is reserved. Owner preview reads after trial expiry do not
restore configuration-write rights. Booking, public/customer availability,
resource/add-on decisions, real geography and production remain separate work.
ISS-005/006/007, ISS-019 and broader D4 gates remain open.

## Evidence and results

Pending implementation and isolated acceptance. The initial read-only Docker
baseline records engine `78d80ba3-82e9-41b8-9913-094005837a9c`, 36 containers
(25 stopped), 62 volumes and 12 networks. Historical counts are not substituted
for this baseline. The first sandbox Docker probe could not read context files;
the authorized read-only probe outside the sandbox succeeded. No resource was
changed by either probe.

The accepted migration's sole trailing blank line remains intentionally intact:
`20261023191316_owner_staff_schedules_commands.sql:295`, SHA-256
`11390c7022880e8b7804c7a701fab6488d9b5a0a2f514471abe81b1295eb8e25`.
This is the previously authorized narrow whitespace exception, not a claim that
all historical migration whitespace is clean.

### Attempts and corrections retained

All paths below are beneath ignored `.supabase/identity-tests/`; historical files
are retained, including failed attempts. These are fresh local fictional runs,
not staging or production acceptance.

| Attempt | Disposable project suffix | Observed result and correction |
| --- | --- | --- |
| 01 | `20261024001347-a544a1` | Platform bootstrap passed; exact migration inventory guard rejected the new file. Updated the harness allowlist to the approved forward migration. |
| 02 | `20261024001645-72145b` | Migration rollback probe failed with 42501 when granting EXECUTE after transferring function ownership. Grant now precedes owner transfer; first-probe diagnostics retained. |
| 03 | `20261024001957-b19f6b` | Rollback/reset/ordered application passed. Catalog assertion incorrectly used DELETE with `has_any_column_privilege`; corrected to the table privilege check. |
| 04 | `20261024002640-d4028b` | Migration reconstruction passed. Calendar helper failed before vector acceptance because a misplaced import identifier was passed as a formatting argument. Corrected the import and verified the helper independently. |
| 05 | `20261024004814-02acac` | Rollback/reset/catalog and E1-E4 passed. Spring proof disagreed; failed closed with `timezone_unavailable`. Added per-minute comparison diagnostics. |
| 06 | `20261024005709-b7543e` | Per-minute diagnostics identified index 60: Node in the Paris host zone rendered UTC 23:00 as Beirut 03:00, PostgreSQL as 02:00. Both had 2,820 minutes, so cardinality alone could not detect it. Preserved the failure and corrected the preview-specific wall projection. |
| 07 | `20261024010504-a015d1` | A cross-process probe rejected the internal 2100 lookahead outside the selected-date domain. Extended only internal envelope validation to 1999/2100, retaining the exact public date limits and UTC round-trip checks. |
| 08 | `20261024010846-c16340` | All 18 SQL/catalog/calendar groups, clean migration reconstruction/advisors, type generation, production build and 17 live API groups passed. Entitlement fixture restoration failed with subscription-history FK 23503; corrected restoration to update intact rows and atomically restore the narrowly owned missing-subscription/history fixture. This run is partial, not complete acceptance. |
| 09 | `20261024011835-c1a70b` | Reconstruction/build and all 20 API groups passed. Three boundary groups passed, including 50/51 staff and the 5,000-witness pure case. A direct fixture cancellation update failed 42501 on `hours_fields`; moved those fixture updates inside the existing temporary-grant transaction. No application privilege was widened. |
| 10 | `20261024012739-6b93c6` | Reconstruction/build, all 11 boundary groups and 21 observed synchronization barriers passed. The first browser attempt passed protected entry/results and responsive/keyboard/contrast checks, then a broad alert locator matched Next.js's route announcer as well as the correct preview error. Scoped the locator; first-failure DOM/screenshots for all three contexts are retained. |
| 11 | `20261024014318-eebd46` | Reconstruction/build and six browser groups passed, including actual fold occurrences, expired-trial reads and stale-response/context handling. The selector fault test expected an inline error but observed none. Review identified a likely race with initial selector actions; this run did not record the intercepted request, so that cause remains an inference. The test now waits for initial choices and proves the explicit action's request failed. The empty date in captured DOM is intentional input-value redaction, not evidence of a date-state reset. |
| 12 | `20261024142104-8e8a0e` | Reconstruction/build and seven browser groups passed; the explicitly intercepted selector request now fails and retry recovers. The logout assertion failed after the test immediately navigated away from the action. Added an observed login redirect and exact session-removal check before navigating; cancellation of the earlier action is plausible, not proven by that capture. Review also added browser response/snapshot/end-label assertions, failure-path navigation metadata and separate auth/virtual-week/view/transport cases. |
| 13 | `20261024143840-505d06` | Reconstruction/build and the no-view exposure assertion passed. The genuine confirmation-only OTP case correctly returned `401 authentication_required`; the new test incorrectly expected `403 preview_denied`. Corrected only that expectation, added explicit live/unexpired-session proof and refreshed the ordinary AAL1 fixture before later missing-week cases. Review also hardened response-stream errors and the transport test's absolute watchdog. No product authority or deadline changed. |
| 14 | `20261024145647-d66710` | All 18 SQL groups, four supplemental groups, eight browser groups and the real 30-second request deadline pass. Existing SQL (three groups), services (14 groups / 12 barriers) and staff (eight groups) regressions pass. The hours regression then fails its old assumption that tomorrow through +365 always contains both DST day lengths. On Oct 24, today's all-day fold already started and the next fold lies beyond the unchanged +366 write horizon. The reviewed test-only correction scans +1 through +366, retains each exact assertion, records missing types and separately tests a still-future current-day timed fold. No clock override or production-policy change. |

Each of attempts 01-04 completed guarded cleanup with zero original-resource
differences and zero autonomous worker changes. Early failures have tool output
and migration/cleanup artifacts; they do **not** have comprehensive first-failure
SQL context capture. A dedicated SQL diagnostic callback was added before attempt
05. Browser DOM/redacted screenshot and fixture API metadata capture preceded
the first browser attempt. Application response events were collected but not
persisted on its failure path; that gap was corrected before attempt 13 with
sanitized response/failed-request/context/interception metadata. No headers,
credential bodies or private exclusion reasons are captured. Later success must
not be described as diagnosis of any unobserved historical cause.

The first broad unit run passed 87 tests but had two worker-start timeouts. The
bounded `vitest run --maxWorkers=2` rerun passed 20 files / 92 tests; repository
lint with zero allowed warnings and TypeScript checking also passed at that
point. Initial sandbox-only module-resolution failures are environment failures,
not test passes. Installed Node/tool versions were reused without installation.
The later two-worker full run passed 93 tests, had one five-second calendar-test
timeout and two worker-start errors. Its original `final-unit.log` is retained;
the subsequent `--pool=threads --maxWorkers=1 --testTimeout=30000` run passed
all 23 files / 99 tests. Application/database deadlines are not relaxed.

### Commands and runtime provenance

Commands run from the repository used the already installed Node
`C:/Users/USER/AppData/Local/npm-cache/_npx/fcbd4c4b8f6a5cd3/node_modules/node/bin/node.exe`.
No `npm install`, dependency update or shared project reset was run.

```powershell
# NODE denotes the exact installed executable above.
& $NODE scripts/test-identity-db.mjs staff-schedules-preview-db
& $NODE scripts/test-identity-db.mjs staff-schedules-preview-all
& $NODE scripts/test-identity-db.mjs staff-schedules-preview-completion
& $NODE scripts/test-identity-db.mjs staff-schedules-preview-browser-completion
& $NODE scripts/test-identity-db.mjs staff-schedules-preview-regressions-completion
& $NODE node_modules/vitest/vitest.mjs run --maxWorkers=2
& $NODE node_modules/vitest/vitest.mjs run tests/availability --maxWorkers=2
& $NODE node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --testTimeout=30000
& $NODE node_modules/eslint/bin/eslint.js . --max-warnings=0
& $NODE --preserve-symlinks --preserve-symlinks-main node_modules/typescript/bin/tsc --noEmit
```

The guarded harness invokes installed Supabase CLI 2.110.0 against only its
recorded fresh workdir: `migration up --local --yes`, transactional rollback
probe, `db reset --local --no-seed --yes`, `migration up --local`,
`db advisors --local --type security --fail-on error`, and
`gen types --local --lang typescript --schema public`. It builds with the installed
`next build`, starts an owned loopback production preview, and closes that process
before project cleanup. Local API/DB/mail/app ports are 55431/55432/55434/55435;
ownership checks precede use and cleanup. These commands are never directed at
the retained `maw3ady-local-65db96c` project or a remote project.

Run08 recorded Node 20.20.2, ICU 78.2, tzdb 2025c and PostgreSQL 17.6. Its
`availability-reconstruction.json` contains the actual host timezone and full
calendar proof/grid for UTC, Asia/Beirut, America/New_York and Europe/Paris
subprocesses, plus database version and function settings. The selected/next-day
UTC minutes are independently compared against PostgreSQL before fitting.
Expected candidate starts/witnesses are literal specifications; expected end
instants use elapsed UTC arithmetic, not the implementation resolver. Future
dates are used for genuine commands; historical transition dates use private
mathematical fixtures, never a production clock override.

### Focused independent review

One independent reviewer inspected authority, snapshot semantics, calendar
calculation, projection and acceptance coverage. Corrected findings include
upstream error mapping, zero-assignee/dense-exception behavior, retained page
context and rejected selector promises, older repeatable-read snapshot denial,
Unicode code-point name limits, conversion-specific UI errors and successful
live-region announcements. Review also strengthened exact expired-trial and
missing-subscription restoration, real React subtree rerender coverage, combined
exception limits, 50-by-100 witness evidence, RLS-role query plans and diagnostic
capture for every browser context. Static review is not runtime acceptance.

The host-DST correction uses lazy explicit Beirut/Gregorian/Latin/h23 Intl parts,
the pinned library's original-instant offset formatting, and wall-plus-offset
round trips. It does not upgrade libraries or rewrite the accepted shared hours
helpers. ISS-006 retains the newly demonstrated qualification for those older
helpers and all broader scheduling/booking work.

### Boundary qualifications

The first-party route bounds raw streamed UTF-8 before parsing and maps every
handled failure to the exact A4 error envelope. The raw Data API independently
checks the unnamed JSON argument's original byte length and returns exact
handled errors via transaction-local response status/headers. PostgREST/provider
failures before function entry (invalid JSON syntax, JWT validation or function
permission) remain platform errors; they expose no computed result or private
scheduling facts. This distinction must not be reported as uniform platform
error formatting or pre-parse bounding inside PostgreSQL.

The pure worst-case fixture observes all 5,000 staff/start witness pairs in a
50-person, 100-start fold-day result. SQL source bounds the actual loop and
sentinel retrieval; evidence must distinguish those inspected bounds from
measured output cardinalities. A selected staff member escapes the all-staff
limit, but does not bypass exception limits. Guard failures never become partial
or empty success.

### Acceptance coverage and input mapping

The component evidence below is deliberately separate: no single all-green
end-to-end invocation is claimed. Each result JSON records its own source hashes.
The final external manifest must bind those inputs to the delivered files.

| Requirement | Evidence and exact coverage |
| --- | --- |
| Independent arithmetic/calendar | `availability-reconstruction.json`: 18 SQL/catalog/calendar groups; literal E1-E4 and DST candidate/witness arrays, per-minute PostgreSQL/Node agreement, 92/96/100 starts, actual UTC/Beirut/New York/Paris subprocesses and year boundaries. Historical examples stay private mathematical fixtures. |
| Request/projection/authority | Run09 `availability-api-results.json`: 20 groups at genuine Data API and first-party HTTP boundaries. Exact nested projection, body sizes, CSRF, cross-tenant/dual-shop IDs, lifecycle, account/session restrictions and no-write/non-reservation assertions. Run14 adds four supplemental groups: live unexpired confirmation-only OTP denial, ordinary genuine AAL2 owner success, each missing-week fallback and no public view/materialized-view exposure path. |
| Entitlement | Run09: genuinely expired consistent original trial, missing subscription and malformed interval; preview succeeds while existing write failures remain exact. Narrow fixture restoration checks full saved subscription and history, not only status. |
| Bounds and plans | Run10 `availability-boundaries-results.json`: 50/51 staff; 1,000/1,001 combined closure/time-off records; zero-assignee handling and selected-person escape; 80,000 unrelated/out-of-range fixture rows; two query plans executed under the actual read role. The closure plan uses the existing tenant index then filters 20,000 rows; it does not prove range pruning by the new GiST index. The measured runtime and actual five-second cancellation establish the tested execution bound. The pure worst-case result has 5,000 observed witnesses. |
| Cancellation and snapshot races | Run10: 11 groups, 21 observed synchronization barriers and 24 observations. An actual blocked PostgREST query is cancelled by the five-second database deadline. Service/week/assignment/lifecycle and exception create/correct/cancel changes, paired atomic changes, authority revocation and real JWT/session expiry never produce a hybrid result. Older repeatable-read entry is rejected. |
| Stored facts and privacy | Run09 preserves nonempty command-created closure/time-off UTC/history/receipt/audit facts across mismatched conversion; unsupported stored zone is rejected by the existing constraint. Direct raw tables/columns/joins/private helpers deny. Catalog checks verify no scheduling Realtime publication. This supplies no positive public-slot or appointment/resource test. |
| Browser | Run14 `availability-browser-results.json`: eight groups, four images, nine measured contrast observations and no unexpected page errors. Exact labelled ends, response-bound UTC snapshot and later refresh, real fold/offset labels including a surviving second occurrence, expired-trial reads, limits, failures, stale/context navigation, keyboard, 320/390/1440 widths, genuine refresh-margin and completed current-session logout all pass. Narrow/wide/fold images were visually inspected. |
| Total request deadline | Run14 `availability-transport-live-results.json`: a genuine incomplete chunked HTTP body receives the exact private no-store `503 preview_unavailable` response after 30,026 ms, with no application audit mutation. The application deadline stays 30 seconds; the acceptance watchdog is separate. |
| Affected regressions | Run14 completes existing SQL (three groups), service API (14 groups / 12 barriers) and staff API (eight groups). Run15 continues hours/staff-schedules API and account/onboarding/shop-review browsers on a fresh target; completion remains pending. |

Run09's 209 recorded inputs currently have 202 exact matches. The seven changed
files are the harness dispatcher and availability boundary/browser/regression/
route-unit/transport-unit tests, plus the legacy hours API test's date-window
correction. Runtime, migration, fixture, API-vector and API-test inputs are
unchanged. Run10 has 203/209 exact matches; its boundary
test is also unchanged. Three additional inputs are the identity unit test,
supplemental API acceptance and live transport test. They do not retroactively
count as Run09 or Run10 coverage.
`.supabase/availability-start-20261024/final-reuse-mapping.json`
records old/current SHA-256 values and added inputs. Dispatcher changes select
later independent suites; they do not alter the preserved API or boundary calls.

Run14's supplemental/browser/transport and first three regression components
have 209/212 matching inputs. Only the dispatcher, regression adapter and hours
API test changed afterward. The adapter selects the five remaining suites; the
first three calls are unchanged in full mode. The hours test's exported helper
prefix is byte-identical, as is its original per-date all-day mutation/assertion
block. Those helpers therefore do not invalidate the earlier component proofs.

The **25-hour all-day configuration command** cannot be freshly repeated on the
current date within the existing future-only policy. Its narrowly reused evidence
is `.supabase/identity-tests/maw3ady-identity-20261022161028-32952e/owner-hours-api-results.json`:
at `2026-10-22T16:20:35.894Z`, genuine writes covered Oct 24 (25 hours) and
Mar 28, 2027 (23 hours). Node 20.20.2 / ICU 78.2 / tzdb 2025c, both hours
migrations, calendar, package and lock hashes still match. Its 115/130 full input
matches are not represented as an identical modern suite: the remaining inputs
are dispatcher/types/test configuration and UI/navigation/read-boundary changes,
the previously reconciled `editorQuery`-only policy addition, and this temporal
test correction. The original all-day write/assertion block is unchanged;
[the accepted hours mapping](OWNER_HOURS_AND_CLOSURES.md#api-run-exceptions)
preserves the earlier qualifications. Current independent pure/SQL literal
25-hour vectors remain fresh preview evidence, not a replacement genuine write.
The raw inherited hours test is retained in the starting baseline before editing.
This new date-window failure does not diagnose historical hours Run18/19;
ISS-023's unknown causes and disposition remain intact.

## Continuation — 2026-11-02

This section supersedes pending-state statements above only where fresh evidence
or an explicit input mapping below establishes the result. The earlier attempts,
qualifications and unknown causes remain historical evidence.

The live starting state was `main` at
`367e23b554e04efc2c6f16f07634758b82f71f99`, with an empty index, ten modified
tracked files and thirty untracked files. The originally requested five-tracker
plus contract baseline is the preserved October 24 checkpoint; it is not the
November 2 worktree. The partial implementation and DEC-074–079 already existed.
The user's renewed A1–A6 approval confirms those same decisions without inventing
new choices or allocating duplicate DEC identifiers. The fresh preservation
manifest and inherited copies are under ignored
`.supabase/availability-resume-20261102/`: 292 source files and 24,987 historical
files were hashed before continuation changes. Existing historical artifacts,
including interrupted Run15 and all earlier failures, remain intact.

### Fresh environment and interrupted-run disposition

The first sandbox Node invocation failed with `EPERM` resolving the user directory.
The installed Node executable works under the authorized normal user execution
context. The first selected-engine probe then found the
`dockerDesktopLinuxEngine` named pipe absent, including outside the sandbox.
The operator made the existing engine available; the agent did not start, reset,
upgrade or reconfigure shared infrastructure. A subsequent read-only baseline
verified the same engine UUID `78d80ba3-82e9-41b8-9913-094005837a9c`, Linux,
Engine 28.0.4, **41 containers (27 stopped), 63 volumes and 13 networks**.

Five baseline containers, one volume and one network belonged to interrupted
Run15 (`maw3ady-identity-20261024153401-861ed3`). Its journal retained uncertain
application PID 37824. Fresh process inspection proved that PID and that target's
preview absent, and its preview port had no listener. Cleanup verified each
container ID against its original journal and the fresh baseline, exact project
labels, images, mounts, network membership, volume identity and engine identity.
The first cleanup attempt stopped before mutation: the process query counted its
own diagnostic PowerShell command. Excluding only that query process corrected
the guard; the next attempt removed exactly those **5 / 1 / 1** owned resources.
Original Run15 state and evidence files were not rewritten. The safe plan,
failure log and completion record are in the continuation evidence directory.
Run15 remains interrupted, not a completed regression result.

### Independent review and corrections

One focused independent review of the inherited implementation and correction
follow-up found no P0/P1 authority, snapshot or interval-calculation defect. It
identified two acceptance blockers, now corrected in source:

- The page departure handler cleared results but retained selections and pending
  catalog authority. New tests first reproduced both failures. `pagehide` now
  invalidates both request epochs, aborts the preview and clears selected IDs,
  date, options, error/loading and results. A persisted `pageshow` repeats the
  clearing. The focused correction tests pass; fresh browser history-return
  acceptance is required below. This grants no new server authority.
- Live API/boundary/supplemental/browser fixtures depended on October/November
  dates that had elapsed. Ordinary fixtures now choose a future Monday within
  the database-clock horizon, avoiding transition weeks. A separate fixture
  oracle applies explicit tzdb 2025c Lebanon +02/+03 rules and UTC arithmetic to
  the independently specified winter examples. It never calls the application
  resolver to generate expected results, changes the clock or weakens commands.
  Historical literal DST vectors remain unchanged. Unreachable live fold UI
  coverage is recorded as a qualification requiring exact historical mapping.

The same review added literal two-person UUID tie-break checks and separate
malformed shop/staff-week calculation failures. The reviewer also requested
guarded supplemental-fixture cleanup and a persisted-pageshow test; both were
added. Static review is separate from the runtime checks below.

The initial inherited full unit suite passed **29 files / 119 tests**. The two
new navigation reproductions failed as expected before correction, then the
focused run passed **2 files / 6 tests**. The later focused preview run passed
**13 files / 45 tests**. Lint passed. The first strict TypeScript check found
missing declarations for the new JavaScript test helper; its failure is retained.
Two test-only `.d.mts` declarations corrected TS7016 and the inferred callback
type without adding executable behavior or suppressions. The corrected strict
check passes. Final full unit verification passes **30 files / 124 tests**;
configured formatting plus the affected component/test/harness paths also pass.

Run16 (`maw3ady-identity-20261102082416-8ebf45`) reconstructed the database and
passed all 20 SQL/calendar groups, 15 API groups, 11 boundary groups, four
supplemental groups, eight browser groups and the genuine transport deadline.
It then passed the existing schedule SQL regressions and stopped late in the
services API regression at `unrelated command absent`. The original assertion
did not include HTTP status or persist its request events. Token expiry after
the timing checks is plausible, not proven; this failure remains undiagnosed.
All Run16 disposable resources and its preview were cleaned up.

The services test now obtains a genuine fresh password session and proves a
permitted catalog read with the identical bearer before checking raw-table denial
and the three exact 404 unrelated-command responses. It retains those expected
statuses and adds sanitized request/status diagnostics on failure. The same
independent reviewer accepted this correction and both declaration files, with
no new finding. A successful rerun cannot retrospectively diagnose Run16.

Run17 (`maw3ady-identity-20261102085306-ca5e3a`) repeats and passes the complete
preview matrix, then completes the existing SQL (three groups), service API
(14 groups / 12 barriers) and staff API (eight groups) regressions. The hours
suite passes its first nine groups, including genuine future-only **23-hour and
25-hour all-day writes**, gap rejection and one explicit timed-fold case. It then
fails in the first authorization-timing loop: expected `not_authorized`, actual
`503 PT503`. Its original capture lacks the precise iteration kind and elapsed
wait, so the historical cause remains unproven. Cleanup again passes with no
unrelated-resource changes.

Inspection found that the provider-ban fixture opened a guarded database
connection after observing the blocked application request. That setup performs
Docker ownership inventory and CLI status, consuming part of the unchanged
five-second writer lock limit. The corrected harness can prepare that exact
owned connection before the barrier. The prepared operation captures immutable
fictional actor ID/email and allowed operation, rechecks the account immediately
before the same fixed provider request, applies once and closes idempotently in
`finally`, even if unused. Normal provider fixtures immediately prepare/apply/close.
No Auth database write, shared infrastructure change, timeout increase or weaker
expected response is introduced. The same reviewer accepted the actual correction.
New sanitized hours diagnostics retain iteration/phase, setup/wait/mutation/
response timings and request statuses. This fixes a timing-design weakness;
a later pass does not prove Run17's missing observation.

Run18 uses the existing `staff-schedules-preview-regressions-completion` mode
to freshly execute hours API, staff-schedules API, account, onboarding and
shop-review browsers. Its separate reconstruction and production build still run.
Already completed Run17 components require the exact mapping below; neither
failed full invocation is represented as an all-green invocation.

### Fresh acceptance and final reconciliation

Final-source commands, component mappings, cleanup comparison, inventory and
hashes are reconciled below. Run18 completed at `2026-11-02T09:45:18.818Z` with
both verification and cleanup marked passed.

Current-browser calendar corroboration already passes independently of live
commands. The installed Edge `156.0.4314.58` executes the unchanged application
calendar module in real UTC, Beirut, New York and Paris contexts. Six dates per
context agree exactly with the fresh PostgreSQL/Node per-minute digest and grid,
including both transitions and year/domain boundaries. Literal assertions verify
both fold offsets, first/second occurrence labels, surviving second occurrences,
elapsed service across the fold and the Paris-host spring case. This uses the
existing Vite installation to produce an in-memory bundle, creates no server and
closes every browser context. No historical date is sent to a live command.
The script, bundle, hashes and results are in
`.supabase/availability-resume-20261102/browser-calendar*`; this corroborates,
but does not relabel, the historical genuine fold UI evidence.

### Continuation commands

`$NODE` below is the installed Node executable named earlier; working directory
is `C:/Users/USER/Desktop/Maw3ady`. Full stdout/stderr are retained in the named
continuation logs. Normal-user execution was required because sandbox Node path
resolution failed; no dependency was installed and no environment secret was
printed. The repository has no `test:integration` or `test:e2e` npm aliases.
The guarded harness supplies their affected SQL/API/Playwright coverage.

| Actual command | Result / artifact in `.supabase/availability-resume-20261102/` |
| --- | --- |
| `& $NODE node_modules/vitest/vitest.mjs run --pool=threads --maxWorkers=1 --testTimeout=30000` | Final 30 files / 124 tests pass, `unit-final.log`; inherited 29 / 119 pass remains `unit.log`. |
| `& $NODE node_modules/typescript/bin/tsc --noEmit` | First check fails on test-helper declarations, `typecheck.log`; corrected check exits 0, `typecheck-02.log`. |
| `& $NODE node_modules/eslint/bin/eslint.js . --max-warnings=0` | Exit 0, `lint-final.log`; the later two driver changes pass `eslint scripts/test-identity-db.mjs tests/owner-hours/api.mjs --max-warnings=0`, `timing-lint-02.log`. |
| `& $NODE node_modules/prettier/bin/prettier.cjs --check 'app/**/*.{css,ts,tsx}' 'lib/**/*.ts' '*.{json,mjs,ts}' components/availability/preview.tsx 'tests/availability/*.{mjs,mts,ts}' tests/services/api.mjs tests/owner-hours/api.mjs scripts/availability-harness.mjs scripts/test-identity-db.mjs types/database.types.ts` | Configured formatting plus all affected executable/declaration paths pass; latest final-source result is `format-completion.log`, with earlier `format-final.log` retained. |
| `& $NODE scripts/test-identity-db.mjs staff-schedules-preview-all` | Run16 fails in services regression after preview acceptance; Run17 completes preview/service/staff and fails in hours timing. Both original logs are retained as `acceptance-run16.log` / `acceptance-run17.log`. |
| `& $NODE scripts/test-identity-db.mjs staff-schedules-preview-regressions-completion` | Run18 repeats the five remaining suites with corrected timing setup; `acceptance-run18.log`; final result below. |
| `& $NODE .supabase/availability-resume-20261102/browser-calendar.mjs maw3ady-identity-20261102085306-ca5e3a` | Four real browser contexts × six dates; literal labels and cross-runtime digests/grids pass, `browser-calendar.log` and `browser-calendar-results.json`. |

Run17 again executes migration rollback, `supabase db reset --local --no-seed
--yes`, ordered apply/no pending migration, security advisors, generated public
types and `next build` on its owned disposable project. Production build output
is `owner-hours-build.log` under that run's evidence directory. The name is an
existing harness convention; the build includes the new route and UI. The active
ports for this continuation are API **55421**, DB **55422**, mail **55424**, app
**55425**, unlike the historical October port group above. No remote or retained
project is used.

### Final acceptance matrix and source mapping

Run17 is `maw3ady-identity-20261102085306-ca5e3a`; Run18 is
`maw3ady-identity-20261102092514-f9a7b3`. Result files below are beneath each run's
ignored `.supabase/identity-tests/<project>/` directory. Final mapping is
`.supabase/availability-resume-20261102/final-evidence-mapping.json`.

| Requirement | Accepted evidence and practical limit |
| --- | --- |
| Migration/security/types | Run18 rollback probe, seed-free reset, ordered apply/no pending migrations, security advisors and generated public types pass. All fifteen accepted migration bytes remain intact; one new migration creates no application tables. |
| Independent intervals/calendar | Run18 `availability-reconstruction.json`: 20 SQL/catalog/calendar groups; literal E1–E4, half-open overlap, one-person containment, trailing buffer, midnight/week/year seams, separated folds and gaps, 92/96/100 starts, UUID tie ordering and independent malformed-week errors. Actual UTC/Beirut/New York/Paris Node processes agree with PostgreSQL. |
| API/authority/entitlement/privacy | Run17 `availability-api-results.json`: 15 groups at genuine Data API and first-party HTTP boundaries. Six ordinary vectors use November 9/14 start dates; related saved-exception fixtures use November 17. Translation uses database today November 2 and independent +02:00 arithmetic. Exact projection, strict/byte limits, CSRF, all actor/tenant/lifecycle denials, retained post-trial reads with unchanged write denials, non-reservation and committed UTC/history preservation pass. Historical DST mathematics remains in the SQL suite. |
| Bounds/execution/plans | Run17 `availability-boundaries-results.json`: 11 groups, 21 observed barriers, 24 observations, two plans under the actual read role, 50/51 staff, combined 1,000/1,001 exceptions, selected-person escape, 80,000 unrelated/out-of-range rows, full 5,000-witness pure result and actual five-second database cancellation. The closure plan's tenant-index/filter qualification above remains; no universal GiST range-pruning claim. |
| Snapshot/authority timing | The same Run17 result proves service/buffer/lifecycle/assignment/both-week and exception commit races, paired atomic changes, current authority and genuine JWT/session expiry around one read snapshot. Subsequent requests deny after revocation; an already-authorized coherent stale response remains permitted. Older repeatable-read entry denies. Narrow Auth fixtures restore exact facts and retain genuine unchanged tokens. |
| Supplemental boundaries | Run17 `availability-supplemental-results.json`: four groups; live unexpired confirmation-only OTP denial, ordinary AAL2 owner success, independent missing-week fallbacks and absence of public view/materialized-view exposure paths. |
| Browser/accessibility | Run17 `availability-browser-results.json`: eight groups, three screenshots (320/390/1440), nine contrast observations, no unexpected page errors. Explicit limitations, correct service/buffer ends and snapshot, empty/error/limit states, post-trial disclosure, selector retry, stale responses/context switches, history return, genuine refresh and logout pass. Fresh 390/wide images were visually inspected; Run16's unchanged 320/wide rendering was also inspected. |
| Browser qualifications | Run17 used a fresh document on history return (`actualBfcacheRestore: false`); deterministic component tests separately cover `pagehide`, persisted `pageshow`, abort and late preview/catalog responses. Genuine fold UI is narrowly reused from Run14, not claimed as a current-horizon live invocation. The fresh current-browser corroboration above covers literal fold labels and all six calendar grids in four real timezone contexts. |
| Total HTTP deadline | Run17 `availability-transport-live-results.json`: an actual incomplete body receives the exact private no-store failure after **30,011 ms**, with no application audit mutation. The configured deadline is unchanged at 30 seconds. |
| Service/staff/configuration regressions | Run17 progress artifact contains completed existing SQL **3**, service API **14 / 12 barriers**, and staff API **8** groups. Run18 completes hours API **16 / 16 barriers** and staff-schedules API **10** groups. Writers, exact replay/history/audit, strict fields and raw-table denials remain intact. |
| Account/onboarding/approval regressions | Run18 completes account browser **12**, onboarding browser **9**, and shop-review browser **5** groups. These are fresh affected flows, not a claim that every unrelated historical identity suite ran again. |
| Final offline/build gates | Full unit suite **30 files / 124 tests**, strict TypeScript, zero-warning lint and configured/scoped formatting pass. Run18's production build passes after fresh type generation. Unit/TypeScript inputs are unchanged by the final two MJS driver corrections; neither changed driver is imported by the unit suites. Those drivers have fresh focused lint/format and Run18 execution. |

Run18 has **216/216 exact final input hashes**. Run17's five preview result
components and completed regression prefix have **214/216 exact matches**.
The only changed inputs are `scripts/test-identity-db.mjs` and
`tests/owner-hours/api.mjs`. The mapping asserts the complete runner outside its
provider-fixture block is identical after line-ending normalization. The exported
hours helper prefix is identical after removing the new `node:path` import and
normalizing line endings. Only guarded provider preparation/lifetime and hours
timing diagnostics/setup changed. Application code, migration, calendar vectors,
preview calls and completed service/staff implementations did not change.
Services does not call the provider fixture. The normal staff/preview wrapper
still performs the same exact fictional-actor verification and allowed operation
against the recorded provider endpoint; fresh hours cases cover this wrapper.

Run18 measured the prepared ban's ownership/connection setup at **8,206 ms**
before the barrier; the blocked request was observed after **38 ms**, the
provider mutation finished after **99 ms**, and the expected `403 PT403` response
arrived after **168 ms**. The writer's five-second limit is unchanged. This
demonstrates the corrected timing arrangement, not Run17's unrecorded cause.
Fresh hours and staff-schedule writes cover `2027-03-28` (23 hours) and
`2027-10-30` (25 hours); hours also covers an explicit timed fold on October 30.
The older October inability to repeat both all-day durations remains historical.

Run14 genuine-fold reuse has **201/212 full input matches**, so the entire old
browser suite is not called current. The external mapping lists all eleven
changed files and proves 25 relevant runtime/fixture/dependency files identical,
the complete rendering suffix byte-identical, the fold assertion block unchanged
apart from indentation, and exported service fixture helpers unchanged apart from
line endings/the new `node:path` import. Only both genuine occurrence labels and
the surviving second occurrence are reused. Four added test/helper/declaration
files do not become retroactive Run14 coverage. Current browser engine/version
and pure calendar evidence are recorded separately.

### Final cleanup, preservation and Git state

Fresh selected-engine comparison at `2026-11-02T09:47:04.013Z`:

| Resource | Fresh baseline | Final | Authorized difference |
| --- | ---: | ---: | --- |
| Containers | 41 | 36 | Five interrupted owned Run15 containers removed. |
| Previously stopped containers | 27 | 27 | All remain stopped. |
| Volumes | 63 | 62 | One owned Run15 volume removed. |
| Networks | 13 | 12 | One owned Run15 network removed. |

Run16, Run17 and Run18 each cleaned their newly owned resources and preview.
Final comparison shows zero unrelated container metadata/state/restart changes,
zero unrelated volume/network changes and zero autonomous differences. Exact
engine identity remains `78d80ba3-82e9-41b8-9913-094005837a9c`.
The final process check finds zero owned target processes and no listeners on
preview ports 55425 or 55435. Ignored journals and diagnostic artifacts remain
as evidence. No persistent Maw3ady, ERP/MSP, stopped or unrelated workload was
started, stopped, removed, reset or reconfigured by this task.
An incidental sandbox-only CIM progress probe was denied after the historical
audit had finished; the normal-user final preview-absence check had already
passed. This was not a failed cleanup or an outstanding verification gate.

The preservation audit verifies **24,987 historical files**, all **15 accepted
migrations plus the inherited new migration**, four dependency/runtime-pin files,
the original proposal body and exact DONE/DECISIONS byte prefixes. The accepted
EOF whitespace exception and its hash above remain unchanged. Scope review is
limited to changed/untracked source; it does not claim a whole-history secret
scan or remediate existing dependency findings.

Final documentation validation passes for nine Markdown documents and 139 local
links/anchors, with no unexpected whitespace. The two inherited Markdown hard
breaks at DECISIONS lines 3–4 remain intentional. The 46-path scope/artifact scan
finds no unexpected file, staged path or high-confidence secret pattern.
`git diff --check` passes; Git's LF-to-CRLF notices are configuration notices,
not whitespace failures. The separate accepted migration EOF exception is intact.

Final audit commands (same installed `$NODE`):

```powershell
& $NODE .supabase/availability-resume-20261102/completion-audit.cjs evidence maw3ady-identity-20261102092514-f9a7b3
& $NODE .supabase/availability-resume-20261102/baseline.cjs after
& $NODE .supabase/availability-resume-20261102/completion-audit.cjs resources
& $NODE .supabase/availability-resume-20261102/final-audit.cjs preserve
& $NODE .supabase/availability-resume-20261102/check-docs.cjs
& $NODE .supabase/availability-resume-20261102/check-scope.cjs
& $NODE .supabase/availability-resume-20261102/final-audit.cjs inventory
git diff --check
git status --short --untracked-files=all
git diff --cached --name-only
git rev-parse HEAD
```

Final branch is **main**, HEAD **367e23b554e04efc2c6f16f07634758b82f71f99**,
with **zero staged paths**, **12 modified tracked files** and **34 untracked
files**. No installation, shared infrastructure modification, staging, commit,
push or deployment occurred. The complete application remains unfinished;
the delivered capability is the approved private, read-only schedule-fit preview.
Appointments/resources/booking eligibility stay unevaluated, add-ons unsupported
and nothing reserved. ISS-005/006/007, ISS-019, broader D4 and production/customer
release criteria remain open.

### Final hashes and exact changed-file inventory

All hashes below are SHA-256 of actual working-file bytes, before any future
Git line-ending normalization. The sorted 216-input runtime manifest digest is
`3766244869e53c4ba9cbc52530a9ef594cb72f887988cfaf500b568a7ee2b9f7`.
The evidence-map digest is
`e409d4cfad16fa41c8c2258f13d5e3b75a6bdc91324c2bdaba2caec1d238a681`;
resource-comparison digest is
`983e8c3574ffdcfb443a9b97ccf0add5ab33ef40a59bb376867651da1c54fa16`.
The external `.supabase/availability-resume-20261102/final-file-manifest.json`
records every final file hash, including this report's self-hash, final status and
inventory digest. The report's own hash is external to avoid a recursive digest.

<!-- final inventory -->

| Git state | Exact path | SHA-256 |
| --- | --- | --- |
| ?? | `app/api/owner/schedule-fit/route.ts` | `253c1efec49a7ef6bc3973057cdbdccdab5ee94374517f06059c6a49b4fe8226` |
| M | `app/dashboard/page.tsx` | `c03064fd9c8680b21fc16777d2dde5e38fdf561c296b37ffc40e3541f4f90b19` |
| ?? | `app/dashboard/schedule-fit/page.tsx` | `2a2b0f4186395049a846ffab83f3f50fed7337844150e140d97612336692014d` |
| ?? | `components/availability/preview.tsx` | `26354830c2b7af8022bfe93a8486b25b09860cd0621e62a7fa5dbaef543092c5` |
| M | `DECISIONS.md` | `511a122064d9e398179d699b521a4c4dd6d18a76a7aadd22153220db169ef79a` |
| ?? | `docs/development/AVAILABILITY_CONTRACT.md` | `81c82afaf7d95eeeed43db4130df1eaec6aebdd91aebc40e447dee2e6b8ea057` |
| ?? | `docs/development/AVAILABILITY.md` | Recorded in external final manifest |
| M | `DONE.md` | `1e429cfbba432893caddbd69ea995dc04f7f870df1e429dfef82b6ca3d791da9` |
| M | `IMPLEMENTATION_CHECKLIST.md` | `9c8bf66078c9756151d236e12557542d6c80c73437804c1b7864f66cf4f8ec1e` |
| M | `IMPLEMENTED.md` | `3fa3131fedcd332c90c7bcb849a6ab1848065cbd909c2e249f0879ec133d7ccc` |
| M | `ISSUES.md` | `28f530e984df10e270ef4560847fbe82a44d0385d97b55b6a713e1f5dcda384f` |
| ?? | `lib/availability/calendar.ts` | `16b6abc4fd3b0813f609c8d43e11022856e686177e86317d70a9bf44c73efd28` |
| ?? | `lib/availability/identity.ts` | `e42184fde198eeda82ff9db4036a0cde167319a259e9903834b97c40855b074b` |
| ?? | `lib/availability/options.ts` | `9c2b1f1010dd203fe0a3f43670ba5666eba19a5419929b60c12e2ec50233f50c` |
| ?? | `lib/availability/policy.ts` | `079ab92285e33c17b3b479389cde2a3dac3d5694a453d46f98ae6cf449480927` |
| ?? | `lib/availability/transport.ts` | `894562490b739633409d7f22d9ca352d2a8452564f583589975bda4a7cbaf3d2` |
| ?? | `lib/i18n/availability.ts` | `5251cd3f25435f13f010d2841f4bcb4bcd06ab5fb6564e82a2b3a8e6cca8ec79` |
| M | `REMAINING.md` | `6f4c23a120c068e4bf91ce1ec65003e81c52f07a2e278ab1af59b3581e59450d` |
| ?? | `scripts/availability-harness.mjs` | `af2d6c432aa461bf3600dcf0e1007fe0dd4168c9b20b4e0e1d5b3bf9b620ad0d` |
| M | `scripts/test-identity-db.mjs` | `2d137d983602217a9b508eab4092a5abbc218cae1ccf124c5b33f469e82223cc` |
| M | `STRUCTURE.md` | `bbedf41fb5cea4e7d3dd3a0dcc9e9ef0f6c61aa348fefc2771c1a697a9343c28` |
| ?? | `supabase/migrations/20261024000442_owner_schedule_fit_preview.sql` | `2c4158dcc45a14a449857b81894407f84af0cca0be08a10657111b2bf34f6246` |
| ?? | `tests/availability/acceptance.mjs` | `f0a8685eae2f77134f2527c8e6a421eea393cd2dc9e10fa0d7bf9527814463cd` |
| ?? | `tests/availability/api.mjs` | `c9cdd9bb3c88c0645b32712bfacb69de17af83bbc41faa6453956dce71f66fb1` |
| ?? | `tests/availability/boundaries.mjs` | `1a595f4ca010c9e3b9ba7c3a1059957a2b2e438dc0e0515afd45dd55df9c5f0b` |
| ?? | `tests/availability/browser.mjs` | `e8818a69c536dfe35ebd6baa51cb93d93e44529c026e3c2f1b3944a55b664046` |
| ?? | `tests/availability/calendar-probe.mjs` | `da09b23e2ce307893f7e6a2cf3ff17e550f34787ca3f20460db5bedb4b1fd3eb` |
| ?? | `tests/availability/calendar.test.ts` | `426a603b2e9976a6f5200767abb208f6c11e5e3f06946fdab572eed07046e4d0` |
| ?? | `tests/availability/fixtures.mjs` | `e79772e9a9a6ca8a4936db10cbe5522479fd32d1aa2eaa25af903ee8021be36e` |
| ?? | `tests/availability/identity.test.ts` | `87accb8db9ca52cfa9c573586ccc57b5e8aa40971f4be1f597eada984968fc62` |
| ?? | `tests/availability/live-calendar.d.mts` | `98c8888cfe958cfc4e10735732ef5e6d932d4e2cf917359b710db933cc90610e` |
| ?? | `tests/availability/live-calendar.mjs` | `a39ee47254bfec40eb9622f34d79643cd81aa48fa90a22b19e2d924e3c29ca27` |
| ?? | `tests/availability/live-calendar.test.ts` | `e244ee2022da29bcd547c352f31acaec9a61718198d3933383993dbfdf2d142b` |
| ?? | `tests/availability/modules.mjs` | `e631f2bf359e43aa904b59f3b3229eeff74ccd60103f476db5d8c554b2b24150` |
| ?? | `tests/availability/navigation.test.ts` | `1025dc86e009b250583f3c1c8492d62b88623aa1fb1aced274b0aafed67b5394` |
| ?? | `tests/availability/projection.test.ts` | `05796bb9b7c7506eb52d3768a11e24e1e646e9594de143dfead289d2c91b63c1` |
| ?? | `tests/availability/regressions.mjs` | `fa55e63aaf13961ee8eb86698931b7f61f3ea8ed9928ea1f2afe03cb467b9d83` |
| ?? | `tests/availability/route.test.ts` | `7a1443dca80918d2cceba1c474efb4e2be49d6be711c85b7507406ec2c1ff997` |
| ?? | `tests/availability/supplemental.mjs` | `ce59e00ceb864e59d8021fb6559827958bec13594cd8071ad3d69e1068f9e047` |
| ?? | `tests/availability/transport-live.mjs` | `4345bf8f37ffe8a716a15a99f3a98c7f0f80b002b72bfb0b8d643cb845d258fd` |
| ?? | `tests/availability/transport.test.ts` | `5fc99ae1d85cdee7ce8b608ce8720cc3883de8c81acd94a6f281f5b8d40afbe5` |
| ?? | `tests/availability/vectors.d.mts` | `a56900d6fb46b72f0c446d3411693c45f9853a27df60d40fce70967c4cacb7d0` |
| ?? | `tests/availability/vectors.mjs` | `c9ee6d916c2898c71f1e8d8a0ed9bc40713fc58a060f65bb890f1a8535ac5e4b` |
| M | `tests/owner-hours/api.mjs` | `4cd82520b9a8174e50086e52d29da28fec93b7d377bccb3c06cc91bce0398d5f` |
| M | `tests/services/api.mjs` | `dd5b9604c1882211cdc829409121b86217b598e2e27f4728634a3d8d116a1d3d` |
| M | `types/database.types.ts` | `841a543d8d3c43815732b977ca8b019d60202ed5f1a6b5834f53b90a11ed1529` |
