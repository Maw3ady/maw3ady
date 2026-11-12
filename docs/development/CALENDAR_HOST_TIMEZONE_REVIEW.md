# Shared concrete-calendar host-timezone review

Review date: 2026-11-02. The demonstrated shared-helper behavior is verified and
that portion of ISS-006 is closed. **The overall task checkpoint remains blocked
by an unresolved preservation discrepancy:** Runtime04 exited 1 after detecting
unexpected stops of unrelated ERP Redis/Postgres containers. All functional
checks and owned cleanup passed; this is not a clean overall runtime result.
Broader booking requirements remain open.

## Authorization and preserved baseline

This focused correction began on clean `main` at
`ac2959929538d5bc9b8c27abaf95136a6154aa6d`. There were no staged, unstaged or
untracked changes. The user authorized reproduction, corrections to approved
behavior, affected tests, one independent review, isolated fictional runtime
checks, cleanup and this report. Installation, shared-infrastructure changes,
staging, commits, pushes, deployment and another feature are excluded.

Read the repository operating contract, readiness addendum, current trackers,
DECISIONS and source map, then approved
[hours H5/H6](OWNER_HOURS_AND_CLOSURES_CONTRACT.md),
[staff schedules SS6](OWNER_STAFF_SCHEDULES_CONTRACT.md) and
[availability A3/A6](AVAILABILITY_CONTRACT.md). No new product-policy decision
is needed. Concrete input requires an explicit valid offset; recurrence includes
the inverse image of every included wall minute. Those semantics remain distinct.

Ignored evidence root: `.supabase/calendar-host-timezone-review-20261102/`.
`files-before.json` records all 296 tracked file hashes, the exact index and
26,331 existing evidence-file hashes. Original DONE, DECISIONS and the affected
calendar source were also copied into `inherited/`. Historical acceptance reports,
decisions and failed attempts are retained. This report supersedes only the
shared-helper qualification in [AVAILABILITY.md](AVAILABILITY.md) and ISS-006;
it does not rewrite their historical statements or upgrade unrelated evidence.

## Reproduction and actual impact

The original helper SHA-256 is
`411d17825555bfa19fbc248de51cffa3d24204a675c7a8261506b231153067fc`.
`reproduction-before.json` records separate processes under UTC, Asia/Beirut,
America/New_York and Europe/Paris, with Node 20.20.2 / ICU 78.2 / tzdb 2025c.
The new literal regression suite ran before the correction: two host cases failed
(Paris and New York); UTC, Beirut and strict-input/fallback checks passed.

| Host process      | Independent concrete expectation                              | Original behavior                                             |
| ----------------- | ------------------------------------------------------------- | ------------------------------------------------------------- |
| Europe/Paris      | `2026-03-28T23:00:00.000Z` = Beirut `2026-03-29T02:00 +03:00` | Label `03:00`; valid `02:00/+03:00` rejected; no time choice. |
| America/New_York  | `2026-03-08T00:30:00.000Z` = Beirut `2026-03-08T02:30 +02:00` | Label `03:30`; valid `02:30/+02:00` rejected; no time choice. |
| UTC / Asia/Beirut | Same literal instants and labels                              | Correct controls.                                             |

The pinned date-fns-tz 3.2.0 wall-format path constructs an intermediate Date
using host-local setters. When a valid Beirut wall time falls in the host's own
missing hour, that intermediate value normalizes forward. Its offset-only `xxx`
formatting uses the original instant and did not show this defect.

Affected callers are the shared closure/time-off form choices and retained
instant labels, server-rendered closure/time-off lists, and trial-expiry labels
in the hours/schedule shells. A host-sensitive form can falsely report that a
valid Beirut time does not exist. Server Actions perform structural normalization
and call the existing SQL commands; they do not use `resolveTimed` as database
authority. SQL `hours_timed` independently subtracts the supplied offset and
checks the Beirut wall-time/offset round trip. No evidence here demonstrates
corruption of a previously committed UTC value.

The sampled true Beirut gap, both fold choices, offset discovery, date-only
formatting, `validDate`, `calendarAdd`, `calendarDistance`, `dayBoundary`, and
23/25-hour days were unaffected. These helpers remain unchanged. The separate
availability calendar already uses original-instant explicit-zone Intl parts;
its recurrence expansion is unchanged. Weekly schedules remain wall-minute
inputs, not preconverted timestamps.

## Correction and executable expectations

Only `lib/owner-hours/calendar.ts` changes product behavior. A private formatter
reads Gregorian, Latin-digit, h23 Beirut parts directly from the original
instant. It combines them with the pinned library's original-instant offset,
checks a UTC round trip, and is used by `displayInstant` and `resolveTimed`.
Labels retain the same format, including `Sep`; unavailable formatting retains
the original UTC string. Invalid-input and invalid-local-time contracts remain
intact. `timeChoices` still discovers offsets and sorts actual UTC candidates;
neither fold occurrence is selected automatically.

`tests/calendar-host-timezone/vectors.json` specifies expected UTC values and
labels literally rather than deriving expectations through the tested helper.
Twelve timed vectors cover the two host-gap cases, real Beirut gaps, the first
real spring minute, both 2026/2027 fold occurrences, September formatting and
2000/2099 bounds. Seven day vectors specify exact first/next instants and elapsed
23/24/25-hour durations. Historical dates are pure process/SQL mathematics only.

Live commands use genuine verified-owner sessions and fresh fictional shops.
The 2027 March 14/28 and October 30 inputs are checked against database today
and its inclusive 366-day horizon before mutation. Both domains exercise valid
host-gap inputs, explicit folds, invalid gaps/offsets, both all-day durations,
exact retries, stored UTC facts and unchanged history/receipts/audit. Browser
contexts use UTC, Beirut, New York and Paris without changing the machine zone.

The added `staff-schedules-preview-calendar-review` harness mode reuses the
existing ownership gates, full sixteen-migration reconstruction, SQL/type/build
checks and cleanup, then runs the focused calendar checks plus existing hours
and staff-schedules API/browser suites. It does not change runtime authority or
relax a guard, timeout, assertion, future date or authorization requirement.

## Commands and results

`NODE` below is the existing Node 20.20.2 executable. Commands use installed
dependencies. `run.cjs` records exact arguments, exit status, time and output in
the evidence root without overwriting earlier attempts.

| Command / evidence                                                                                         | Result                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Four-host original probe; `reproduction-before.json`                                                       | Paris/New York deviations reproduced; unaffected behavior recorded separately.                                                                                                                                                                                                                                                                                              |
| `vitest run tests/calendar-host-timezone`; `unit-before-02.log`                                            | Expected red baseline: 2 failed / 3 passed.                                                                                                                                                                                                                                                                                                                                 |
| Focused calendar/hours/staff-schedules/availability units; `unit-focused.log`                              | 21 files / 87 tests passed.                                                                                                                                                                                                                                                                                                                                                 |
| `vitest run`; `unit-all-01.log`                                                                            | 31 files / 129 tests passed.                                                                                                                                                                                                                                                                                                                                                |
| `eslint . --max-warnings=0`; `lint-01.log`                                                                 | Passed.                                                                                                                                                                                                                                                                                                                                                                     |
| `tsc --noEmit`; `typecheck-01.log`                                                                         | Passed.                                                                                                                                                                                                                                                                                                                                                                     |
| Configured Prettier check plus changed runner/new test files                                               | Passed.                                                                                                                                                                                                                                                                                                                                                                     |
| `node scripts/test-identity-db.mjs staff-schedules-preview-calendar-review`; `runtime-01.log`              | On `maw3ady-identity-20261102145447-d9fcf0`, reconstruction, 20 SQL/calendar groups, types and build passed. The new direct-SQL probe stopped on a reserved, unquoted `offset` alias before API commands. Corrected to `AS "offset"`; this attempt is partial. Owned cleanup passed with zero baseline differences.                                                         |
| `node tests/calendar-host-timezone/diagnostics-selftest.mjs <new ignored directory>`; `diagnostics-01.log` | Passed on Edge 156.0.4314.58: live redacted DOM/image captured before actual context closure; both synthetic context and outer cleanup failures reached the same thrown error. Screenshot inspected. No application/database command.                                                                                                                                       |
| Focused lint after driver/diagnostic corrections; `lint-driver-02.log`                                     | Passed. Unit inputs are unchanged by these MJS-only driver corrections.                                                                                                                                                                                                                                                                                                     |
| Same focused runtime command; `runtime-02.log`                                                             | On `maw3ady-identity-20261102150545-a1948f`, reconstruction/types/build passed. The new comparison expected `.000Z` but the unchanged hours RPC correctly returns `.000000Z`. Stopped before API writes; cleanup passed with zero baseline differences.                                                                                                                     |
| Exact timestamp comparison correction; `lint-driver-03.log`                                                | Fixture whole-minute `.000Z` values are asserted and expanded to `.000000Z` for SQL/RPC comparisons, without rounding. Existing public serialization stays unchanged. Focused lint passed.                                                                                                                                                                                  |
| Same focused runtime command; `runtime-03.log`                                                             | On `maw3ady-identity-20261102151331-54cf89`, the four-host/four-SQL-zone mathematics and genuine future API groups passed. Browser checks stopped on an ambiguous generic main locator during streamed loading. Scoped the locator to visible main.account-main; cleanup passed with zero differences.                                                                      |
| Same focused runtime command; `runtime-04.log`                                                             | On `maw3ady-identity-20261102152132-aa1535`, all 44 application groups passed (3 focused, 16 hours API, 10 staff-schedules API, 9 hours browser, 6 staff-schedules browser), plus reconstruction/types/build. All owned resources/previews were removed. Overall exit 1: final baseline comparison detected the two unexpected ERP stops; qualification remains unresolved. |

Initial sandbox Node/Vitest execution failed on Windows path access before any
test ran; the existing toolchain succeeded outside the sandbox. The first Docker
probe could not read the context; normal-user inspection then proved the Linux
engine pipe absent. The user started their existing engine. No engine start,
reset, upgrade or reconfiguration was performed by this task. CLI help similarly
required normal-user access to its existing telemetry file; no dependency was
installed. Failed attempts are not counted as passing acceptance.

## Independent review

One focused reviewer confirmed the narrow impact, literal UTC expectations,
unchanged SQL authority and concrete/recurrence distinction. Review caught a
new acceptance-driver error: detail results require `.closure` or `.time_off`.
Both reads were corrected before runtime. The reviewer also found browser
failure capture occurred after context closure, and cleanup diagnostics mutated
an error different from the one thrown. The focused `diagnostics.mjs` wrapper now
captures while the page is live and passes the same sanitized error through
context and outer cleanup. The actual-browser synthetic failure test above
verifies both paths. The reviewer inspected its result, DOM and screenshot and
verified the SQL-alias correction before Runtime02. No remaining product or
driver blocker was found. The reviewer then compared Runtime04
`calendar-host-calendar-results.json` with the literal vectors and current
source: 222 exact hashes, four process/SQL zones, 48 browser cases, eight exact
timed replays and six PT400 denials agree. Paris closure/time-off screenshots
were inspected. Focused artifact SHA-256:
`0cb816b59de00152c415c21264429b55fe8ed1f9fcf4f7ed7f781299de750679`.
The final review also verified all 44 application groups and their 222 matching
input hashes, retained exit 1/comparison evidence and absence of a fabricated
`completed.json`. It confirmed bounded owned cleanup, while requiring the
unexplained ERP stops and the limits of metadata-only resource comparison to
remain explicit. No functional blocker remains; overall checkpoint disposition
is still blocked by that preservation discrepancy.

## Evidence mapping and limits

`final-evidence-mapping-02.json` records exact current and reused artifact/input
hashes. Runtime04 has **222/222 exact current inputs**, source-manifest SHA-256
`0fd2e5482e6d1c343ed2d8dcaac30f4f353c6fe373a3552444d6f39cdb12c007`
(sorted path/hash pairs). Its `application-results.json` SHA-256 is
`3c48b51b8bb797a943c874257b289696eb4fe9fd45df296c4b23ac78e574a8c2`.
No late source correction is hidden behind those runtime results.

| Requirement                                               | Evidence and qualification                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concrete helper behavior                                  | Fresh four-process literal assertions; 48 positive SQL UTC/offset/label comparisons, 96 invalid-offset/gap rejections and 28 exact day-boundary pairs across four SQL session zones. The shop zone remains Beirut; the four zones are host/session contexts, not new configurable shop zones.                                                                                                                                                                                                                                 |
| Genuine command behavior                                  | Fresh 12 future API creations, eight exact timed retries and six no-write PT400 denials across closures/time off. Whole current/history/receipt/audit snapshots are compared for retries and denials.                                                                                                                                                                                                                                                                                                                         |
| Browser behavior                                          | Fresh 48 submissions = four zones × two domains × (two host-gap times + two fold occurrences + two all-day dates); 32 retained-detail reads, true-gap feedback, explicit unselected fold choices and database UTC assertions. Edge 156.0.4314.58; UTC/Paris closure and New York/Paris time-off images inspected.                                                                                                                                                                                                             |
| Existing affected paths                                   | Fresh unchanged hours API 16 groups, staff-schedules API 10, hours browser 9 and staff-schedules browser 6. Covers authorization, trial, future-only boundaries, versions, exact recovery, immutable facts, lifecycle, navigation and genuine session refresh/expiry. Existing narrowly scoped fault/lifecycle fixtures remain separate from genuine clock-crossing proofs.                                                                                                                                                   |
| Database/build                                            | Fresh full sixteen-migration reconstruction, rollback proof, 20 SQL/calendar groups, advisors, unchanged generated types and production build. PostgreSQL 17.6; current calendar provenance and literal recurrence cases remain distinct from concrete resolution.                                                                                                                                                                                                                                                            |
| Offline inputs                                            | All 129 unit tests passed. Later corrections changed only the MJS acceptance driver/diagnostics, not unit or TypeScript inputs; their focused lint, actual diagnostic self-test and Runtime04 execution pass. Final scoped formatting and whitespace checks are recorded separately.                                                                                                                                                                                                                                          |
| Unaffected private-preview acceptance                     | Five Run17 components (API, boundaries, supplemental, browser, transport-live) each match 213/216 current inputs. Differences are the shared calendar, runner and the already-mapped hours API driver. The availability implementation/fixtures/migration are unchanged; AST comparisons prove its imported CalendarDate/validDate/calendarAdd behavior and SHOP_ZONE unchanged. Its other earlier component qualifications remain in AVAILABILITY.md. Fresh reconstruction independently corroborates recurrence arithmetic. |
| Unaffected account/onboarding/review and catalog evidence | Run18 regression artifact matches 214/216 current inputs; only calendar/runner differ. Reuse only the unchanged named coverage under the prior AVAILABILITY mapping. Hours/staff-schedule paths use fresh results here; no claim that every unrelated suite was rerun.                                                                                                                                                                                                                                                        |
| Runner scope                                              | Removing only the new mode, dispatch block and source-folder entry reconstructs the prior runner exactly after line-ending normalization. Ownership, cleanup and other dispatch behavior are unchanged.                                                                                                                                                                                                                                                                                                                       |

Run17 is `maw3ady-identity-20261102085306-ca5e3a`; Run18 is
`maw3ady-identity-20261102092514-f9a7b3`. The existing availability mapping and all
historical reports are retained. Their fold/bfcache/source qualifications and
the unknown earlier hours failure causes are not replaced by this later pass.

Authorization, trial rules, future-only restrictions, public input/error shapes,
versions, exact retries and immutable receipts/history/audit have no product-source
changes. All sixteen migrations, generated type contracts, dependency files,
repository configuration and approved decisions are preserved. Committed UTC
facts are read as retained facts and never reinterpreted or rewritten.
The accepted trailing-blank-line exception in
`20261023191316_owner_staff_schedules_commands.sql:295` remains intact, SHA-256
`11390c7022880e8b7804c7a701fab6488d9b5a0a2f514471abe81b1295eb8e25`.
Current diff whitespace checks do not certify all historical migration whitespace.

## Ownership and cleanup

Fresh `resources-before.json` records Linux engine
`78d80ba3-82e9-41b8-9913-094005837a9c`, version 28.0.4, 36 containers
(27 stopped), 62 volumes and 12 networks. Each runtime captured its own baseline.
Runtime01/02/03 removed their owned resources with zero comparison differences.

Runtime04 completed every functional group, stopped its recorded application
process with exit 0 and removed its owned Docker resources. Its final comparison
correctly failed on three entries: ERP Redis changed, ERP Postgres changed, and
network inventory differed. The original comparison and command exit 1 remain;
no completed marker is manufactured and no comparison guard is relaxed.

The user confirmed these stops were **unexpected**. Redis finished at
`2026-11-02T15:28:42.169713718Z`; Postgres at
`2026-11-02T15:28:42.199271516Z` (16:28:42 Paris). Both show exit 0,
`OOMKilled=false`, the same container identities and unchanged recorded stable
metadata. Bounded log inspection records Redis SIGTERM and PostgreSQL fast
shutdown requests. These facts do not identify the initiating actor. Exact-time
Docker events returned no retained entries; existing daemon/backend logs supplied
no identifying caller. Raw application logs were not persisted. No ERP lifecycle
action was issued by this task, and the stopped workloads were left untouched.

`resource-disposition.json` and fresh `resources-after.json` prove:

- All four owned targets have zero remaining containers, volumes or networks;
  all four preview process records are stopped with exit 0.
- All 27 originally stopped container records are unchanged. The other 34
  container records match the initial baseline exactly.
- All 62 volume records match. All 12 network identities/settings and other
  endpoint records match; only the two stopped ERP attachments disappeared.
- Final inventory is 36 containers, 29 stopped, 62 volumes and 12 networks.

These are **captured metadata comparisons**, not verification of volume contents
or every Docker Config/HostConfig field. The recorded container fields cover
identity, image, creation/state/restart facts, labels, mounts, ports and networks.
The unresolved stops prevent a full resource-preservation pass.

Fresh `preview-final-02.json` separately confirms no owned Node preview process
and no listener on 55425. The first broad command-text probe matched its own
PowerShell inspector; its evidence is retained. Restricting to the actual runtime
Node executable resolved that observer false positive without stopping anything.

The next safe action is separate investigation/disposition of the unexpected
ERP shutdowns. Restarting, resetting, upgrading or reconfiguring those workloads
is outside this authorization. The calendar tests need no rerun merely to hide
the preserved resource-comparison failure.

## Final inventory and Git state

The final source audit binds **15 changed files: eight modified, seven new**.
`final-manifest.json` in the ignored evidence root records their raw SHA-256
hashes, including this report, sixteen migration hashes and preservation checks.
All 26,331 pre-existing evidence files retain their starting hashes, 288 other
tracked files are unchanged, original DONE bytes remain an exact prefix, and
DECISIONS plus historical acceptance reports remain byte-identical.

| Git state | Path                                                    | SHA-256                                                            |
| --------- | ------------------------------------------------------- | ------------------------------------------------------------------ |
| M         | `DONE.md`                                               | `e967f98571bf8c8a7603bf9275b28c7218c6461d795b71da60e9b98a8651e36e` |
| M         | `IMPLEMENTATION_CHECKLIST.md`                           | `cb6ce85d40b0a33d08fae9e2f8ef2e13d7241c1b1e0c7b128925ac1ef3c19692` |
| M         | `IMPLEMENTED.md`                                        | `eff594671223bb2e83713e828be16e433887c0dee82d5c3b4b653048ed299e29` |
| M         | `ISSUES.md`                                             | `69cdd217a9bcefb7c79c41d92bda5191b401b43bc645a0cc6082f0cb0c351f44` |
| M         | `REMAINING.md`                                          | `6cf3e0d493aae7ec650b5e6506776b61484c68632359879b3d9792f014215431` |
| M         | `STRUCTURE.md`                                          | `8346327bd94fa6a2e81de81bb2bd994e1265a75a5a4a3924c398b62510677228` |
| ??        | `docs/development/CALENDAR_HOST_TIMEZONE_REVIEW.md`     | External final manifest (avoids a self-hash cycle)                 |
| M         | `lib/owner-hours/calendar.ts`                           | `edb8a956fa0b6fcffd6b75d7d3679bf42bbc5b11df2f1583a9e5e64eda7bea62` |
| M         | `scripts/test-identity-db.mjs`                          | `77f056e5da88b05399759d96b1ae8706049f8e17082b00bcd6c75c83c15f5374` |
| ??        | `tests/calendar-host-timezone/acceptance.mjs`           | `bd5645a8f3cf86bf1d203b3f2c6a31769ff84d03057aedb648f588aed6cefc41` |
| ??        | `tests/calendar-host-timezone/calendar.test.ts`         | `fa02ed10471d58d3967ad3003e7e886f48b51bac7febd11a8c0dde44bb8ca54f` |
| ??        | `tests/calendar-host-timezone/diagnostics-selftest.mjs` | `6d535d138c3d12cb4443b9258a0a94c92c40e2ed6e34a96a6cbd8a1a0b84d6d6` |
| ??        | `tests/calendar-host-timezone/diagnostics.mjs`          | `5ba125109ca0bd081c9a2a7bd0595f5fc9f2b2c9195085d73627fd7c7d2ddb3c` |
| ??        | `tests/calendar-host-timezone/probe.mjs`                | `a23c2f6a1bd214cd1d017b064d5183444030b7b7f08264765d79eccdc28ff063` |
| ??        | `tests/calendar-host-timezone/vectors.json`             | `82ed9ad8b2b5043cc604a59249262814013df6c68863260a9e08e6ee76dfb006` |

Final branch/HEAD: `main` / `ac2959929538d5bc9b8c27abaf95136a6154aa6d`.
The original index entries are unchanged; zero staged files. All changes remain
unstaged/untracked. Current `git diff --check`, `git diff --cached --check`,
configured/scoped formatting and new-link checks pass. No installation, staging,
commit/amendment, push, deployment or shared-infrastructure repair was performed.
Only the demonstrated shared-helper subcriterion is closed; the unexpected ERP
shutdown disposition and broader ISS-006 booking/D4 requirements remain open.
