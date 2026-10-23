# Private owner staff schedules acceptance

**2026-10-23: verified for the approved isolated private configuration slice.**
SS1–SS7 and all detailed rules in [the contract](OWNER_STAFF_SCHEDULES_CONTRACT.md)
are recorded as DEC-067–073 in [DECISIONS.md](../../DECISIONS.md). This is not
availability, booking, public or production acceptance.

Baseline and final branch: `main`, full HEAD
`574d4b50ae3bb8efdf216736b2d160fd10022ed8`, empty index. The seven inherited
modified documents and untracked contract matched their proposal hashes. Original
bytes, tracked hashes and history were preserved in
`.supabase/staff-schedules-start-20261023T190843Z/files-before.json` and
`inherited/`. No dependency was changed or installed; nothing staged, committed,
pushed or deployed.

## Implementation and boundaries

Two forward migrations add five tables: `public.staff_weekly_hours`,
`public.staff_time_off`, and private weekly history, time-off history and
mutation receipts. Two restricted roles own three read RPCs and one strict
four-operation mutation RPC. The mapping follows the approved separate resource
versions and retained histories; no object count was preapproved by the proposal.
All thirteen earlier migrations remain unchanged. Public types were generated
from reconstructed disposable PostgreSQL 17.6, adding 127 lines.

Protected staff weekly/time-off routes and Server Actions require current verified
live password-backed accepted-owner authority. Independent whole weeks preserve
unconfigured/non-working/working states, three pre-merge intervals per day, minute
precision and explicit overnight splitting. Outside-shop intervals stay intact.
Inactive staff can be configured; terminal archive retains reads and exact replay
while denying every new schedule write. Catalog, week and each period have
separate versions; no account access, service eligibility or shop hours are changed
implicitly.

Time off is future-only, with the approved 31-calendar-day / 168-hour / 366-day
bounds, optional private reason, allowed overlap, exact-bound duplicate rejection
and terminal cancellation. Beirut gaps reject; timed folds require explicit valid
offsets; all-day ends use calendar boundaries. State, complete immutable history,
receipts and redacted audit commit atomically.

Current authority and target ownership precede exact replay. Replay precedes
new-write conversion, entitlement, lifecycle, version and cutoff checks. All new
writes, including correction/cancellation, require the intact original trial.
Fresh post-lock authorization has the explicit later-Auth/JWT/session/trial/start
limitation: this is not a commit-time cancellation guarantee. No cancellation is
allowed after expiry or once the period starts at that point. Frozen retries live
only in page memory; losing the page can lose the request key.

## Commands and accepted results

Node commands used the already installed Node `20.20.2` at
`C:/Users/USER/AppData/Local/npm-cache/_npx/fcbd4c4b8f6a5cd3/node_modules/node/bin/node.exe`.
Supabase CLI remained `2.110.0`. No install, upgrade, audit fix or remote command ran.

| Command/check                                                                                                                                                   | Accepted result                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Installed CLI `migration new owner_staff_schedules_storage` / `owner_staff_schedules_commands`                                                                  | Only two forward files created.                                                                                                          |
| `node node_modules/vitest/vitest.mjs run tests/owner-staff-schedules tests/owner-staff tests/owner-hours`                                                       | 9 files / 43 focused tests pass, including actual page rerender and frozen retry retention.                                              |
| `node node_modules/eslint/bin/eslint.js . --max-warnings=0`, then changed-harness/capture scopes                                                                | Pass. Two initial unused fixture variables were corrected before acceptance.                                                             |
| Configured application/library/root Prettier gate and changed-file scopes                                                                                       | Pass. New documents formatted; historical DONE content kept as an exact byte prefix.                                                     |
| `node node_modules/typescript/bin/tsc --noEmit`                                                                                                                 | Pass after genuine type generation. The earlier four unknown-RPC errors against old types remain recorded as the pre-generation failure. |
| `node scripts/test-identity-db.mjs staff-schedules-all`                                                                                                         | Three isolated attempts; Run03 exits 0. Successful component reuse is qualified below.                                                   |
| Seed-free `supabase db reset --local --no-seed --yes`, migration reapplication/rollback probes, advisors, `gen types --local --lang typescript --schema public` | Run02 SQL/types pass; Run03 freshly installs all fifteen migrations and verifies provider/runtime/history parity.                        |
| Production `next build`                                                                                                                                         | Run02 passes including typechecking. Run03 reuses identical production inputs and exact build bytes.                                     |
| `node tests/owner-staff-schedules/diagnostics-check.mjs .supabase/staff-schedules-start-20261023T190843Z/diagnostics-final`                                     | Two focused capture-helper/synthetic catch-path checks pass; eight hashed artifacts; browser closed before result recorded.              |
| Documentation parse/links/anchors, scoped credential/artifact scan, `git diff --check`                                                                          | Final results and all proposed file hashes retained in `final-checks.json` and `final-scan.json` in the preservation directory.          |

The initial parameterized interval test fixture was corrected to prevent argument
unpacking; affected tests were rerun. No assertion was removed or weakened.
Unchanged broad legacy suites were not rerun to inflate totals or called fresh
schedule passes. This repository has no generic integration/e2e npm script;
the guarded explicit mode above runs the required SQL/API/browser matrix.

## Run ledger, failures and corrections

| Run                                             | Retained result and disposition                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run01, `maw3ady-identity-20261023194443-f81dad` | Failed before API/browser at commands migration probe: SQLSTATE `42601`, position `15323`. The unparenthesized CASE inside PL/pgSQL IF ended the expression at its inner THEN. Parentheses preserve weekly minimum 0 / period minimum 1. Reviewer reproduced the original migration hash by removing exactly those parentheses. Full reconstruction was required after this migration change.                                            |
| Run02, `maw3ady-identity-20261023195035-c9ca61` | Both intentional rollback faults, fifteen-migration reset/reapplication, SQL/security/advisors/types and build pass. API passed the week group, then failed a test searching the entire response for “reason”, including required `context.access.reason`. The preceding strict projection passed. Corrected to inspect item reason keys; the whole-response private-value denial remains. No incomplete API or later group is credited. |
| Run03, `maw3ady-identity-20261023200206-319748` | Pass: fresh installation/provider parity, ten API groups, eight boundary groups / 50 completed barriers and six functional browser groups. Nine responsive images and eighteen settled normal/hover/focus contrast observations (minimum 5.76699:1). Owned cleanup passes. Its unmasked fictional-reason images retain the capture limitation described below.                                                                           |
| Post-Run03 capture correction                   | Review found screenshot masking absent. Current reason DOM was already cleared because the field is an input. A shared helper now masks reason/credential/private controls and clears cloned textarea values. Two fresh installed-Edge helper/catch-path checks prove private-value-independent DOM/PNG bytes and unchanged live controls. This is not a rerun of the full application failure handler.                                  |

Console logs `run01-console.log` through `run03-console.log` remain in the
preservation directory; original per-phase reports/failures remain under
`.supabase/identity-tests/<project>/`. Later passes do not relabel earlier
failed runs. All three owned targets were removed, and both previews stopped.

## Accepted coverage

| Area                                         | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQL/security/types                           | Two migration fault/rollback probes including column ACLs; seed-free reset/tracking; five forced-RLS tables, four restricted RPC owners, closed direct tables/helpers, no application Auth authority, tenant/resource/version FKs, immutable events and current generated types. Existing staff and shop-hours effective-grant/calendar SQL regressions run fresh.                                                                                                                          |
| API: 10 groups                               | No-write virtual weeks; exact validation/normalization/no-op/conflict/replay; all-day/timed bounds, duplicate versus overlap and keyset privacy; tenant/account/role denials; inactive/archive/reactivation and independent versions; original-trial and unavailable-zone reads/recovery; fault rollback at every state/history/receipt/audit stage; AAL1/AAL2/metadata/recovery; genuine late approval; complete current/history/receipt/audit chains with exact PostgreSQL microseconds.  |
| Boundaries: 8 groups / 50 completed barriers | Genuine non-null session not_after, email unconfirmation, provider logout, real JWT/trial expiry on both authorization sides; membership/shop/trial serialization; lock timeout; same-key/version/duplicate races; archive/deactivate/reactivate, service and shop-hours writers in both orders for both aggregates; real minute starts crossing correction/cancellation authorization; stronger isolation rejection. Ten attempt records are distinct from completed barriers.             |
| Functional browser: 6 groups                 | Protected target/shop isolation and no-store/CSRF; whole-week edits/conflicts and memory-only navigation guards; time-off create/read/correct/cancel/fold controls; lost committed responses recovered after archive/expiry/start; conversion-failure stored facts; second-shop reset, genuine refresh-margin read, history/reload warnings, logout/independent session and affected catalog/hours/service routes. Labels/focus/keyboard/overflow/contrast at 320/390/1440. No Web Storage. |
| Capture-only correction                      | Both success and synthetic catch-path helpers tested with changed fictional reason/token/textarea sentinels. Safe labels remain, DOM/PNG bytes match across private values, live controls stay unchanged; masks visually inspected. Integration retains bounded first-failure probes and immediate capture before later provider/RPC probes.                                                                                                                                                |

Observed calendar provenance: Node 20.20.2, ICU 78.2, tzdata 2025c, PostgreSQL
17.6; actual Beirut date `2026-10-23`. Genuine future mutations use the 25-hour
day `2026-10-24` and 23-hour day `2027-03-28`. SQL/application agreement,
forged offsets, explicit folds, gaps, the 2100 derived boundary and child processes
in UTC/America/New_York/Asia/Tokyo are covered. Historical vectors remain helper
fixtures; no future-only condition was weakened.

Narrow privileged not_after and email-unconfirmation fixtures use genuine
provider-created users/sessions, captured originals, exact restoration and
unchanged-token assertions. Connections and fixture DDL are ready before narrow
windows; JWT waits hold no transaction. Application Auth writes/locks and provider
triggers stay prohibited. That restriction is not a blanket ban on the authorized
disposable fixtures. No required revoked-session assertion is skipped.

## Independent review and evidence reuse

One independent reviewer and targeted follow-ups corrected catalog-version editor
remounts, upper date-window clamping, long-name wrapping, exact timestamp/audit
assertions, conditional bounded fixture restoration, trusted history activation,
column-ACL rollback comparison and bounded first-failure capture. Missing late
approval, reason/kind correction, reverse races, start-time recovery and
conversion-failure views were added before acceptance. The parse correction and
privacy-test correction were separately confirmed. Reuse review additionally
required exact executor pins; final capture review confirmed the limited diff and
its coverage qualification. No reviewed defect remains open in this slice.

Run02's successful SQL/type component is pinned to its report digest below.
Reuse requires all fifteen migrations, three SQL assertion modules, generated
types and dependency bytes to match. Each target freshly installs the migrations
and matches PostgreSQL version, migration history, provider images and provider
catalog/roles/default privileges/Auth migration count. Build reuse additionally
requires bidirectional production-input equality and build digest
`35e89c79f4e837fecf9a8f20ab7db954f7a5f36a5116042ec410a4f1bc7d5450`.
Fresh owned preview startup remains mandatory. Positive SQL/build/platform checks
and 23 negative gate cases pass.

Run02-to-Run03 differences are only the corrected API test, new evidence module,
guarded harness reuse branch and runner source-list addition. Every captured
execution script must match, except these exact reviewed pairs:

- Runner: `76fbd41089bd18cc70d241c88afc3e7500332b855ced82b5537aea4c7089d703`
  to `7cd754158c7d7150441f1de64be6e89b40b224f3ba0384827e59735176cd59e8`.
- Harness: `21c0a8500202787961a95d4cd649e99aa601125e4752cc1401db004f6a8e64c8`
  to `be874a08c2b98758baca7f1cfc2fa114477638c8cc5086f8861544da35b7ef92`.

The final manifest binds **184 runtime inputs**. Of Run03's 182 inputs, 181 are
identical. The only changed file is `tests/owner-staff-schedules/browser.mjs`:
`4d016e3733bbea49c29668d6b91cfc877ce0d631f107045c15964db0278e52a3`
to `722b071d3f99ea7706f89eaf8fbc97a08006ba4332f2be689769955eac519a21`.
Its reviewed diff contains only the helper import and three capture substitutions;
functional setup/actions/assertions stay identical. Added files are
`capture-diagnostics.mjs` and `diagnostics-check.mjs` in the same test directory.
API/boundary modules do not import them, so their complete Run03 evidence is
retained. Functional browser evidence is retained for unchanged behavior, while
Run03's unmasked fictional-reason images are historical and **not privacy-compliant
capture evidence**. The fresh helper/synthetic catch-path result verifies redaction;
it is not claimed as a fresh full application failure-handler or functional run.

The old accepted staff manifest has 152/156 unchanged inputs. Differences are the
staff detail links, archive-disclosure strings, expanded guarded runner and
generated type additions. Their affected coverage is current browser navigation,
archive views, isolated acceptance/cleanup and SQL/type checks respectively.
Shared identity/onboarding/review/service/hours/staff backend modules, thirteen
prior migrations and dependencies remain unchanged; their unaffected broad
evidence stays historical. Fresh fixtures cover ordinary onboarding/review,
original trials, service/catalog/hours mutations and shared locks. No old report
is counted as new schedule acceptance.

All 312 older hours artifacts and three accepted staff reports remain unchanged.
The ISS-023 disposition remains: Run18/19 failed with unknown historical causes;
the separately proven read-refresh defect is not their diagnosis. Earlier staff
failed-run and component-reuse qualifications remain intact.

## Source hashes and cleanup

`.supabase/staff-schedules-start-20261023T190843Z/accepted-runtime.json` records
all input rows, source report hashes and the explicit component map, with zero
unexpected mismatches. Runtime row-manifest digest:
`900f7ffd24490f6281df9598d4ec9c01fab98281a15e0fa873740d734d0c0090`.

| Artifact/component            | SHA256                                                             |
| ----------------------------- | ------------------------------------------------------------------ |
| SQL/types                     | `67f744313de9c477be47b9d8f7682feb4404ddd85e94f170944d28691007179a` |
| Fresh install/provider parity | `4836dd83fea89d955cea6ea2b37f716406f0c9584872684c9a2ba6153ee8736c` |
| API                           | `554129b1164c7243caf8120ba9efacc5bdd0a6606a16655a326e3587b9b3a39c` |
| Boundaries                    | `3a7074dd940c4e537fd5b5f3e3f00744fa0873cfb79c7e2ca21c7c82a7d79fba` |
| Functional browser            | `ac6ae72f51a13174f6d4031382d5fec9e035c2ac3b1c3c0237b6f07ad0ba7264` |
| Capture helper/catch path     | `e544eb417b05750ff025d8c3857bdb5f69c962c9a36803b9612361d5577dfd67` |
| Ownership cleanup             | `d1f050b730c67a2fb3eb43436250f3c855f8fadb452d3343f5fa0f4c3b53ace8` |
| New storage migration         | `f27d828fc65edc626d98757b8330a4db2676f88030db4bb961f3adac2f1e2ca9` |
| New command migration         | `11390c7022880e8b7804c7a701fab6488d9b5a0a2f514471abe81b1295eb8e25` |
| Generated public types        | `f2be6ac5c0715758f3a787d48f22383e4de82301cfd472d333cdb85c3d66ff30` |

Fresh selected-engine baseline: `2026-10-23T19:44:26.032Z`, `desktop-linux`,
`npipe:////./pipe/dockerDesktopLinuxEngine`, Docker 28.0.4. Final capture:
`2026-10-23T20:25:43.103Z`. Both contain **36 containers (27 stopped), 62
volumes and 12 networks**. These are fresh observations, not inherited counts.
All three per-run cleanup comparisons report zero protected/autonomous differences.
Preview port 55435 has no listener; the isolated capture-check browser closed at
`2026-10-23T20:25:01.432Z` and started no server/database.

The first full snapshot comparison flagged four container differences. Exact
field diagnosis established mount-array ordering only: every complete mount record
matches after sorting. The original failed comparison and field diff remain
retained; `resource-comparison-normalized.json` reports zero differences. No
mount field is removed or ignored. Only rotating container Health.Log records are
excluded. Other captured identity/state/health/restart/labels/mounts/ports/networks/
volume metadata match. Persistent maw3ady-local-65db96c, ERP/MSP, image-delivery
and all unrelated resources, including stopped resources, are preserved. No shared
restart, maintenance, pruning, remote operation or persistent provisioning occurred.

## Remaining boundaries and exact working inventory

No required acceptance gate for this isolated slice remains open. Original-trial
write restrictions, late approval, no post-start/expiry cancellation, terminal
archive, the later-authorization limitation and loss of in-memory retry context
remain intentional. No fixed total-record quota or production anti-abuse guarantee
is established. Fictional geography is mechanics-only. Availability/slot generation,
booking, resources, add-ons, delegation/invitations/account access, uploads/public
profiles, billing, real geography, provisioning/recovery, retention, recurring
leave, payroll, attendance and production remain excluded. ISS-006/D4,
ISS-016–020 and wider unresolved product/security gates retain their criteria.

Final inventory: **42 files: 12 modified tracked and 30 untracked**, including the
eight inherited documentation changes. All unrelated tracked inputs, thirteen
older migrations, both dependency files, inherited DONE/DECISIONS prefixes and
historical artifacts are preserved. Exact file hashes and final Git/link/whitespace
checks are in `final-checks.json`; scoped scan results are in `final-scan.json`.
Ignored evidence, runtime artifacts and credentials are outside this inventory.
Branch/HEAD remain the baseline above; index empty. No stage, commit or push.

```text
DECISIONS.md
DONE.md
IMPLEMENTATION_CHECKLIST.md
IMPLEMENTED.md
ISSUES.md
REMAINING.md
STRUCTURE.md
app/dashboard/staff/[id]/hours/page.tsx
app/dashboard/staff/[id]/page.tsx
app/dashboard/staff/[id]/time-off/[timeOffId]/page.tsx
app/dashboard/staff/[id]/time-off/new/page.tsx
app/dashboard/staff/[id]/time-off/page.tsx
components/owner-staff-schedules/schedule-shell.tsx
components/owner-staff-schedules/time-off-form.tsx
components/owner-staff-schedules/use-schedule-mutation.tsx
components/owner-staff-schedules/weekly-form.tsx
docs/development/OWNER_STAFF_SCHEDULES.md
docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md
docs/development/SCHEMA_SECURITY_REVIEW.md
lib/i18n/owner-staff-schedules.ts
lib/i18n/owner-staff.ts
lib/owner-staff-schedules/actions.ts
lib/owner-staff-schedules/policy.ts
lib/owner-staff-schedules/server.ts
scripts/staff-schedules-evidence.mjs
scripts/staff-schedules-harness.mjs
scripts/test-identity-db.mjs
supabase/migrations/20261023191308_owner_staff_schedules_storage.sql
supabase/migrations/20261023191316_owner_staff_schedules_commands.sql
tests/owner-staff-schedules/acceptance.mjs
tests/owner-staff-schedules/actions.test.ts
tests/owner-staff-schedules/api.mjs
tests/owner-staff-schedules/boundaries.mjs
tests/owner-staff-schedules/browser.mjs
tests/owner-staff-schedules/calendar-probe.mjs
tests/owner-staff-schedules/capture-diagnostics.mjs
tests/owner-staff-schedules/diagnostics-check.mjs
tests/owner-staff-schedules/editor.test.ts
tests/owner-staff-schedules/fixtures.mjs
tests/owner-staff-schedules/policy.test.ts
tests/owner-staff-schedules/races.mjs
types/database.types.ts
```
