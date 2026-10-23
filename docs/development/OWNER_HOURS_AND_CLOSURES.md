# Private owner opening hours and closures — implementation and acceptance

## Scope and current verification state

H1–H7 and their detailed rules were explicitly approved on **2026-10-22**, recorded as DEC-053–059. Current status: **verified isolated private-hours mechanics with fictional fixtures**. The [bounded ISS-023 review](OWNER_HOURS_ISS023_REVIEW.md) supports closing the local acceptance blocker while retaining Run18/19 as failures with unknown causes. The current source-bound matrix passes: four SQL groups, 16 API groups/16 barriers, four additional Auth timing cases, genuine read-refresh reproduction/correction and nine browser groups. No later pass is treated as historical diagnosis, and no assertion or excluded capability is waived.

The user authorized narrow privileged fixtures around genuine disposable sessions; the initial blanket H6 prohibition was too broad. Application Auth writes and provider triggers remain prohibited. Scope is private owner setup on newly owned disposable local targets with fictional geography. Publication, slots, booking, billing, delegation, provisioning/recovery, legal retention, geography adoption, production and existing wider issues remain outside this task.

Starting Git: `main`, HEAD `0b80ef8fff7242356c431b7ea108f1a4a7ad987e`, empty
index. Eight modified documents plus the untracked contract were inherited and
preserved before edits under ignored `.supabase/hours-start-20261022T155051`.
Its `manifest.json` records hashes and copies of the inherited documents,
historical reports, package files, generated types and all nine existing
migrations. At the user's later request, `DONE.md` received formatting-only
corrections; its parsed historical content and structure remain unchanged.

## Implementation

- Forward storage migration `20261022135405_owner_hours_storage.sql`: five
  private current/history/receipt tables, forced RLS, immutable history/receipts,
  constraints and four narrowly added audit actions.
- Forward commands migration `20261022135407_owner_hours_commands.sql`: six
  restricted owner RPCs, separate read/command roles, reused narrow caller-only
  identity and trial predicates, strict shapes and calendar conversion, versions,
  exact replay and fresh post-lock authorization.
- `lib/owner-hours`, `components/owner-hours`, `app/dashboard/hours` and
  `lib/i18n/owner-hours.ts`: explicit shop selection, protected full-week and
  closure editors, reason privacy, explicit fold selection, terminal cancellation,
  read-only states and memory-only retry. Dashboard navigation checks the new
  capability independently of services.
- `scripts/hours-harness.mjs`, the extended guarded identity runner and
  `tests/owner-hours`: reconstructed database/type generation and focused
  SQL/API/browser/operation/helper tests.

The five tables are `public.shop_weekly_hours`, `public.shop_closures`,
`maw3ady_private.shop_hours_history`, `maw3ady_private.shop_closure_history` and
`maw3ady_private.hours_mutations`. The six RPCs are `owner_shop_hours`,
`replace_owner_shop_hours`, `owner_shop_closures`, `owner_shop_closure_detail`,
`create_owner_shop_closure` and `change_owner_shop_closure`.

The authorization point follows every required lock wait. A later Auth
revocation, expiry or closure start may coexist with an already-authorized
commit. Business rows remain locked through commit. Exact replay still requires
current owner authority, precedes new-write checks/conversion, and returns the
original receipt without duplicating state/history/audit writes.

## Dependencies and toolchain

Pinned Node 20.20.2 / npm 10.9.2, ICU 78.2, tzdb 2025c; Supabase CLI 2.110.0.
The host date at initial verification was 2026-10-22. Genuine mutation fixtures
derive the current Beirut date and future transitions from the actual runtimes;
March 2026 examples are helper tests only.

Official manifests were checked before installation:
[date-fns 4.1.0](https://raw.githubusercontent.com/date-fns/date-fns/v4.1.0/package.json)
and [date-fns-tz 3.2.0](https://raw.githubusercontent.com/marnusw/date-fns-tz/v3.2.0/package.json).
The latter declares peer support for date-fns `^3.0.0 || ^4.0.0`; neither adds
transitive dependencies. The registry's bulk advisory response for those two
exact versions was empty. This is a dated advisory check, not a future guarantee.

Authorized install:
`node npm-cli.js install --save-exact --ignore-scripts --no-audit --no-fund date-fns@4.1.0 date-fns-tz@3.2.0`.
Native JSON comparison verified all **639 pre-existing lock entries unchanged**,
apart from the two root dependency declarations. Only the two required package
records were added (21 lockfile lines; no removed entries).

Fresh audit on 2026-10-22: production **0 findings**; full inventory **12 affected
development entries (8 high, 4 moderate, 0 critical)**. The full audit is not
clean. Findings remain in the pre-existing tooling graph, including braces,
postcss-selector-parser and Vitest mocker advisories. No audit fix, substitution,
bulk upgrade or shared platform maintenance was performed. ISS-017 stays open.
Machine evidence: `dependency-prerequisites.json` and `dependency-results.json`
under the ignored starting-evidence directory.

## Commands, attempts and corrections

Commands use the pinned Node executable with its directory prepended to the
child process PATH; `npm-cli.js` is invoked explicitly. Sandbox execution denied
native Node/Docker access, so approved native execution was used without changing
ACLs, Docker configuration or the selected engine. No automatic approval rejection
occurred.

The native executable is
`C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe`.
The affected commands are `scripts/test-identity-db.mjs selftest`, `hours-db`,
`hours-all`, `hours-browser`, `hours-completion` and the final focused
`hours-read-completion`; each runtime mode owns its
disposable project and performs guarded cleanup. Offline gates invoke
`node_modules/vitest/vitest.mjs run`, `node_modules/eslint/bin/eslint.js . --max-warnings=0`,
`node_modules/typescript/bin/tsc --noEmit` and Prettier over the repository's
`format:check` patterns plus new components/tests/harnesses. The production build,
`supabase db reset`, no-pending-migration check, advisors and live type generation
are invoked inside the guarded runner against its recorded target. There are no
`test:integration` or `test:e2e` npm aliases; SQL/API/browser evidence comes from
these real guarded modes, not nonexistent scripts. `git diff --check`, current
status/index inspection and local document-link checks complete the static review.

| Attempt/check                                                | Result and correction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Focused initial hours unit tests                             | 7/7 passed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| All current unit tests after action/format-failure additions | 48/48 passed across 11 files.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| First lint                                                   | Four unused test imports/variables; corrected. Rerun passed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `hours-db`, `maw3ady-identity-20261022141611-394b71`         | Storage rollback probe passed; commands probe failed `42501 permission denied for function service_uid`. Added migration-only ownership authority for the three narrow helper grants and revoked it before commit. No acceptance claimed.                                                                                                                                                                                                                                                                                                                                              |
| `hours-db`, `maw3ady-identity-20261022142642-636d1b`         | Both rollback probes and clean eleven-migration reset passed. SQL rejection assertions then left their containing transaction aborted. Added per-assertion savepoints. No full acceptance claimed.                                                                                                                                                                                                                                                                                                                                                                                     |
| `hours-all`, `maw3ady-identity-20261022143702-2044d1`        | Intentionally invalidated at the source-hash guard after the initial overly broad Auth-fixture interpretation (later clarified by the user); cleaned up. No hours API/browser success claimed.                                                                                                                                                                                                                                                                                                                                                                                         |
| Corrected offline checks                                     | 48/48 unit tests across 11 files and ESLint passed; the seven calendar/policy tests also passed in separate UTC, Asia/Beirut and America/New_York processes.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Current implementation gates, 2026-10-22T15:58Z              | 48/48 unit tests across 11 files, full ESLint with zero warnings and baseline plus scoped Prettier checks passed. The later queued corrections affect acceptance assertions only and require their focused checks/reruns.                                                                                                                                                                                                                                                                                                                                                              |
| `hours-all`, `maw3ady-identity-20261022150003-cfe69f`        | Both hours rollback probes and eleven-migration reset passed. SQL permissions rejected the automatic PostgreSQL creator membership; corrected the assertion to distinguish bootstrap ADMIN-only grants. No API/browser acceptance. Cleanup preserved the original inventory, zero autonomous changes.                                                                                                                                                                                                                                                                                  |
| `hours-all`, `maw3ady-identity-20261022151105-2a5600`        | Source-invalidated after read-only owned catalog inspection confirmed the bootstrap ADMIN-only grant; cleanup preserved the baseline, zero autonomous changes.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `hours-all`, `maw3ady-identity-20261022151651-87a8d7`        | Source-invalidated to add the required production build after live type generation and the post-point genuine JWT-expiry case; cleanup preserved the baseline, zero autonomous changes.                                                                                                                                                                                                                                                                                                                                                                                                |
| `hours-all`, `maw3ady-identity-20261022152250-f64d2a`        | Both migration rollback probes, eleven-migration reset/no-pending check, four SQL groups, security advisors (no findings), live public type generation and production build passed. The API weekly group passed; full closure correction returned HTTP 503/PT503. Independent review confirmed an invalid local-variable qualification in the correction UPDATE. Renamed that local to `normalized_fields`. Cleanup preserved the baseline with zero autonomous changes. No full API/browser acceptance claimed.                                                                       |
| `hours-all`, `maw3ady-identity-20261022153904-1033c4`        | Reconstruction, SQL, advisors, generated types and build passed again. Closure correction, cancellation and original-receipt replay passed. A list privacy assertion incorrectly rejected the documented `context.access.reason` capability field. Corrected the test to validate strict list projections and absence of private closure reason keys/values in current and cancelled items. Cleanup preserved the baseline with zero autonomous changes. No complete API/browser acceptance claimed.                                                                                   |
| `hours-all`, `maw3ady-identity-20261022155159-1235ac`        | Reconstruction/build and all 16 API groups passed, including genuine JWT/closure boundaries, full histories and affected regressions. Review identified a narrower trial-timing evidence gap (R12), so that proof requires a corrected rerun. Browser shop selection, weekly save, responsive labels/overflow and dirty navigation reached validation, where a broad focus locator also matched Next.js's route announcer. Scoped it to the actual validation text. R10/R11/R12 acceptance corrections were then applied. Cleanup preserved the baseline with zero autonomous changes. |

The tenth `hours-all` attempt, `maw3ady-identity-20261022161028-32952e`, passed
reconstruction, both rollback probes, all four SQL groups, advisors, generated
types, production build and **16 API groups / 16 observed barriers**. R12 now
records SQL timestamps on both sides of the trial boundary and checks the
post-point receipt stamp. Its browser run exposed R13, an intermittent loss of
newly edited draft values during the successful-save refresh. No complete browser
acceptance is claimed for that attempt. Cleanup preserved the original inventory
with zero autonomous changes. The subsequent focused browser run uses the same
database/API implementation and includes the R13 correction and held-navigation
regression. The eleventh attempt, focused `hours-browser` on
`maw3ady-identity-20261022163759-17f4b7`, passed reconstruction, SQL and build but
the new held-navigation locator assertion waited for the very navigation it held.
It did not observe an enabled form. Corrected the test to inspect the retained
document and `:disabled` semantics directly while held, including the submit
button whose label changes during saving. No production change was needed.
Its cleanup again preserved the original inventory with zero autonomous changes.
The twelfth attempt, `maw3ady-identity-20261022164912-023329`, was deliberately
source-invalidated when independent review identified three further browser
synchronization gaps: the stale-version test must await the saved document before
the concurrent API edit; list privacy must await the actual list route/content;
and marker waits must tolerate navigation context replacement. These test-only
corrections were applied, with no weakened assertion or additional production
change. Cleanup preserved the baseline, zero autonomous changes.
The thirteenth attempt, `maw3ady-identity-20261022165243-83d8fc`, passed reset,
SQL and build but demonstrated that Playwright also suspends direct frame
evaluation during the held destination request. It timed out without observing
an enabled form. The corrected test installs a MutationObserver and `beforeunload`
binding before saving, records actual lock transitions and departure facts, then
inspects only delivered host-side evidence while holding the real document
request. It requires a positively observed lock, locked departure, no observed
unlock and no save-induced dialog. No page evaluation is attempted while held.
Cleanup again preserved the baseline, zero autonomous changes. The next focused
result is recorded below when complete.

The fourteenth attempt, `maw3ady-identity-20261022170736-66bfc4`, reached the
admin reconstruction reset before the CLI timed out with SIGTERM while restarting
its owned containers. The reset began at `17:12:35.383Z`; uncertain completion was
recorded at `17:44:08.600Z`. Automatic cleanup correctly refused to assume that
the reset had finished. Fresh read-only inspection at `17:47:14.727Z` found the
same selected engine responding, 41 containers / 63 volumes / 13 networks (the
original baseline plus this target's five containers, one volume and one network),
and no remaining CLI/acceptance/target process. No shared engine restart or repair
was attempted. The reviewed explicit `abort-timed-out <project>` path preserves
the original timeout state, requires repeated quiescent-process and stable owned
resource probes, checks the journaled database replacement and unchanged service
IDs/images/labels/bindings/mounts, and abandons the target before scoped cleanup.
It never resumes the target or treats the reset as successful acceptance.
`abort-timed-out maw3ady-identity-20261022170736-66bfc4` passed: the reset was
abandoned, its original state archived, all owned resources removed and original
36/62/12 resources preserved with zero autonomous changes. No acceptance is
claimed for that attempt. `interrupted-abort.json`, the two resource probes and
the cleanup comparison retain the exact process/identity proof.

The fifteenth attempt, `maw3ady-identity-20261022175700-c116d7`, passed
reconstruction, SQL, generated types and build. Its first eight browser groups
passed, including the held-navigation save regression, responsive controls,
stale-version handling and dropped-response recovery. The final legacy-navigation
group expected a native unload dialog but observed no new dialog (counter remained
10). After a full document load, that fixture had edited a select programmatically,
which does not establish the sticky user activation required for native unload
prompts. This is a plausible explanation, not a proven diagnosis. R16 changes the
fixture to trusted keyboard input and explicitly checks activation before native
history traversal; all dialog and draft-retention assertions remain. Its nine
screenshots at 320/390/1440 widths were inspected: controls, focus indicators and
calendar/fold prompts were readable without viewport overflow or lost controls.
These are partial browser results, not full-suite acceptance. Cleanup preserved
the original 36/62/12 inventory with zero autonomous changes.

The sixteenth focused `hours-browser` attempt,
`maw3ady-identity-20261022181718-e83889`, passed reconstruction/SQL/build and the
first eight browser groups, then reproduced the first legacy Back failure despite
verified trusted activation. Cleanup preserved 36/62/12, zero autonomous changes.
This ruled out activation as the explanation. An intercepted actual-guard probe
then proved a product defect: same-URL document replacement retained the prior
SPA history group, so Back was still a same-document traversal with no unload
event. R18 corrects the document boundary; no complete browser acceptance is
claimed for this attempt.

The seventeenth focused run, `maw3ady-identity-20261022184354-f12f30`, passed
reconstruction/SQL/build, the first eight browser groups and the R18 distinct-document
assertion, actual legacy Back and multi-entry dismissal with retained draft. After
explicit reload, the fixture sent its next key when the new server-rendered select
was still disabled pending readiness. Its value remained unconfigured. R19 adds an
enabled-state wait before keyboard input; the production correction is unchanged.
All nine current screenshots were visually inspected and cleanup preserved
36/62/12 with zero autonomous changes. No complete browser acceptance is claimed.

The eighteenth focused run, `maw3ady-identity-20261022190145-3a1d22`, passed
reconstruction/SQL/build and the first eight browser groups, then found no weekly
control after navigating to the second shop. Its error record lacks the final
route/status and cannot establish the cause. This is not attributed to a lost
refresh cookie: Playwright route.fetch shares the browser cookie jar. R20 fixes a
separate later cookie-decoder argument defect that had not been reached; R21 adds
safe timing/status diagnostics without changing authentication or business rules.
All nine screenshots were inspected and cleanup preserved 36/62/12, zero
autonomous changes. No complete browser acceptance is claimed for this attempt.

The nineteenth focused run, `maw3ady-identity-20261022191816-cc56c3`, passed
reconstruction, types, build and browser stages through future gap/fold selection.
It failed at `19:29:42.774Z` waiting for Add closure after clicking Closures,
before any dropped-response interception. Cleanup again preserved 36/62/12 with
zero differences/autonomous changes. This excludes the aborted response as a
common explanation for Run18 and Run19; neither failure is diagnosed yet.

The twentieth run, `maw3ady-identity-20261022194039-fd3ce9`, used
`hours-completion`: the new focused Auth boundaries plus instrumented browser
acceptance, without rerunning the unchanged 16-group API suite. Protected
navigation diagnostics record response status/path/query-key names, phase timing,
cookie presence/remaining seconds/equality, and read-only unchanged-token
Auth/RPC/schema outcomes. No credentials, raw bodies or private reasons enter
evidence. A later pass alone will not resolve the earlier unexplained failures.

Run20 completed all four Auth cases and all nine browser groups, with no page diagnostics. Cleanup removed its owned target/preview and preserved 36/62/12 with zero differences or autonomous changes. This pass alone did not resolve Run18/19.

The twenty-first run, `maw3ady-identity-20261022200826-bea96f`, used `hours-read-completion`. It reconstructed all eleven migrations, generated live types, passed SQL/advisors/build, reproduced the old read-refresh defect with a genuine password session, verified the correction using that identical still-valid token, and passed all nine browser groups. The existing 16-group API function and four Auth boundary cases were not rerun; their exact input comparison and affected-rerun mapping appear below. Cleanup passed and stopped the preview.

Final offline gates after R13/R14 at 2026-10-22T16:52Z: **48/48 unit tests in
11 files**, full ESLint with zero warnings, and baseline plus scoped Prettier
checks passed. Strict TypeScript passed after the R13 production correction;
R14 changes only browser assertions. The focused run will build again after live
eleven-migration type generation.

After R18 and strict editor-query validation at 2026-10-22T18:42Z, **49/49 unit
tests in 11 files**, focused ESLint, scoped Prettier and strict TypeScript passed.
The new test rejects invalid/duplicate/missing/extra marker-query shapes. The final
actual-source browser-control probe passed Back, multi-entry and reload dismissal;
the subsequent Run20 and Run21 app/browser runs passed these cases.

An additional whole-file Prettier check initially warned on inherited `DONE.md`.
The user then explicitly requested necessary formatting corrections. At
`19:36:34.451Z`, Prettier formatting was applied only after comparing parsed
Markdown trees: content and structure matched, ignoring source positions/list
spacing and normalizing text whitespace. The original bytes remain preserved;
`done-formatting-evidence.json` records both hashes and that comparison. The
formatted historical prefix is separately preserved for append-only final-entry
checks. No historical wording or result was rewritten.

After R19 at 2026-10-22T19:03Z, full repository ESLint with zero warnings and the
baseline plus all affected Prettier patterns passed again. R19 changes only the
browser readiness assertion; the 49-test unit result and strict TypeScript result
remain applicable to unchanged production inputs.

All twenty-one attempts performed ownership-verified cleanup. Original containers, volumes, networks and stopped resources were preserved, with zero differences/autonomous changes in every target comparison. Failure logs remain under their original ignored run journals. The final whole-engine comparison is recorded below.

## Focused independent review

One independent reviewer is following this milestone through corrections; no
implementation was delegated. Findings and final dispositions:

- R1: weekly version zero was still constrained by a minimum-one schema.
  Corrected with a separate weekly version schema and first-save tests.
- R2: an unqualified closure `fields` reference conflicted with a PL/pgSQL
  variable. Qualified the locked-row projection.
- R3: Back/Forward could discard a draft or unknown retry key without warning.
  Added traversal protection and shop-identity component keys. Review rejected
  a sentinel fallback because it changed history and assumed one-step traversal;
  it was replaced with document navigation for legacy browsers. Run20/21 provide fresh browser proof.
- R4: application timezone formatting could throw despite valid stored database
  facts. Retained displays now fall back to stored UTC; calendar-list defaults
  fail closed. The independent formatter-failure unit test passes.
- R5: the first interpretation treated H6 as prohibiting all Auth fixture writes.
  The first three disposable attempts invoked legacy Auth-write fixtures and were
  excluded from accepted hours evidence; they remain excluded because they did
  not complete hours acceptance. The user later clarified that this blanket
  interpretation was too broad: isolated privileged setup is authorized, while
  application Auth writes/provider triggers remain prohibited. Hours runs
  skip unchanged broad legacy fixtures and use genuine signup,
  confirmation, password, MFA, refresh, local logout and supported provider admin
  ban/unban/soft-delete operations confined to fictional users on the owned target.
  Privileged provider credentials stay in the harness, never app/browser/evidence.
- R6: added full history chains and current-state comparison, explicit reason/
  resolution/cancellation facts, one-to-one receipt/audit/history cardinality and
  exact database microsecond stamp comparisons.
- R7: rollback snapshots now include function owners and role memberships with
  admin/inherit/set options; SQL checks reject effective migration-role INHERIT/SET grants
  and exercise tenant/value constraints and version exhaustion.
- R8: list privacy now checks the current saved reason after concurrent correction,
  and browser diagnostics include all private fixture reasons.
- R9: fresh API acceptance reached an incorrectly qualified DECLARE-local in the
  closure correction UPDATE. The independent reviewer confirmed that function-name
  qualification covers parameters, not this local. Renamed the local consistently
  to `normalized_fields`, preserving column and JSON names. Fresh correction,
  replay, cancellation and history acceptance passed in the tenth API run.
- R10: the browser open-to-unconfigured warning assertion reused a
  dialog counter captured before earlier navigation confirmations. Capture it
  immediately before that selection and require one new dialog plus the intended
  selected state. Corrected; Run20/21 browser assertions passed.
- R11: the dropped-response assertion waited for retry visibility,
  which can occur while the request is still running. Wait for enabled retry and
  the unknown-outcome alert before checking the committed count and frozen state.
  Corrected; Run20/21 browser assertions passed.
- R12: trial-expiry wait cases need an explicit database observation
  before expiry after the block is observed, and another at/after expiry while
  the gate remains held. For the post-point case also compare the persisted
  receipt stamp against the same trial end in SQL. A short fixture interval alone
  does not prove that the boundary crossed during the observed wait. Added the
  SQL comparisons and text timestamps to the recorded barrier evidence; the tenth
  run passed both sides and the receipt-stamp comparison.
- R13: a successful save re-enabled the old version before asynchronous refresh
  installed new facts. A keyed remount could then erase a newly entered draft.
  Success now clears dirty/frozen state but retains busy/submitting until full
  document replacement. The regression records lock transitions and departure
  facts from the outgoing document, observes and holds the actual destination
  request, then proves fresh-document arrival before editing again. The independent reviewer confirmed the correction
  and test statically; Run20/21 observed the required lock/departure facts.
- R14: the new held-navigation assertion used locators that wait for navigation,
  and the busy submit label changes; direct frame evaluation also waits. It now
  installs an observer/binding before saving, records native `:disabled` transitions
  and the departure snapshot, and requires delivered host-side facts while held.
  The observer stays active until document teardown; binding rejections at teardown
  are caught without weakening the required positive observations. The host keeps
  monotonic lock/unlock flags and rechecks them after the fresh document becomes
  editable, before capturing final evidence. Marker arrival
  checks use navigation-resilient `waitForFunction`. The correction/stale-write
  test waits for fresh enabled version-two controls before creating version three,
  and the privacy assertion waits for list URL/content before reading the page.
  These synchronize meaningful assertions rather than relax them.
  A fully intercepted synthetic-page probe then verified binding delivery during
  a held real document navigation and fresh-document arrival. It made no app/Auth
  calls, started no server, and closed its browser. This is browser-control
  diagnostic evidence only; Run20/21 subsequently passed the actual hours assertions.
- R15: an infrastructure timeout required a separate, explicit abandonment path.
  Review confirmed process investigation precedes any in-memory uncertainty
  removal and all existing ownership/stability checks remain. Corrections restrict
  the prior-runner hash exception for timed-out recovery, preserve/reuse only an
  identical original-state archive, and allow abandoned targets only cleanup or
  comparison. Positive/negative eligibility and abandoned-mode tests, existing
  process safety tests, focused lint and formatting pass. The reviewer found no
  remaining static blocker; the actual fourteenth-target abandonment and cleanup
  passed with preserved original resources.
- R16: the legacy-navigation fixture must establish trusted user activation in
  each newly loaded document before expecting a native unload prompt. It now uses
  keyboard selection, asserts the resulting value and
  `navigator.userActivation.hasBeenActive`, and names each legacy traversal/reload
  step precisely. The reviewer confirmed the fixture correction; focused lint and
  formatting passed. Run20/21 subsequently proved the full legacy behavior. This follows
  the [native beforeunload activation requirement](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeunload_event)
  and the [HTML activation-triggering input definition](https://html.spec.whatwg.org/multipage/interaction.html#activation-triggering-input-event).
- R17: the final report helper originally trusted the browser-result file alone,
  which is written before final diagnostics and cleanup. It now also requires the
  matching project's completed marker with verification/cleanup passed, identical
  browser/completion source hashes, an empty cleanup difference/autonomous list
  and a stopped preview before publishing success wording or final hashes.
- R18: same-URL replacement can preserve a browser document-history group and
  bypass native unload on Back. The legacy conversion now crosses a distinct URL
  with a non-sensitive random UUID query marker and enables editing only after
  that document commits. The marker remains for the document's lifetime, avoiding
  Next router/browser URL desynchronization. It adds no history entry and does
  not guess traversal distances. Document comparison ignores the marker and
  fragment; existing legacy editor exits remain document navigations. The unload
  listener is installed once and reads current dirty/frozen state, removing a
  separate passive-effect registration gap. The fully intercepted actual-source
  probe observed prior entries become different-document entries; Back, multi-entry
  traversal and reload each prompted, and dismissal retained the same draft/document
  and history length. This is diagnostic evidence, not app/Auth acceptance. The
  browser suite retains actual SPA ingress and all real Back/multi-entry/reload
  assertions. Review caught the editor routes' strict one-key rejection before
  another run: all three now allow only the shop UUID plus optional UUID marker,
  with unit and browser cases for invalid/duplicate/extra inputs and no-write reads.
  The denial locator is scoped to its message to exclude Next's route announcer.
  The behavior is consistent with
  [Chromium's document-history commit rules](https://raw.githubusercontent.com/chromium/chromium/main/third_party/blink/renderer/core/loader/document_loader.cc).
- R19: after the legacy explicit reload, observing the new unconfigured value
  does not prove the select is ready for keyboard input. The test now waits for
  that control to be enabled before focusing and editing it. Native Back and
  multi-entry assertions already passed in attempt seventeen; no application
  change or relaxed assertion is introduced by this synchronization correction.
- R20: the final logout fixture passed a BrowserContext to the cookie decoder,
  which requires an array. It now passes `await context.cookies()`, matching the
  existing account/service fixture contract. This definite test defect was found
  before execution reached it; it does not explain attempt eighteen's earlier failure.
- R21: the second-shop failure now records only response status, final pathname,
  query-key names/shop-match boolean, unavailable flag, remaining token seconds
  and unchanged-token provider/read-RPC status. Drop/fetch/abort/retry phase
  timestamps and token-equality booleans distinguish cookie rotation without
  recording credentials. The fixture does not refresh or replace authority to
  make a test pass. Attempt eighteen remains unexplained unless new evidence
  establishes its cause.
- R22: a read can cross the SDK's proactive refresh margin after successful
  identity verification. The read-only cookie adapter then throws and the RPC
  returns status 0 without reaching PostgREST. The hours read client now verifies
  and reuses one bearer without SDK refresh. Targeted source and genuine-session
  artifact review found no blocker; the real-clock reproduction and corrected
  read passed, followed by all nine browser groups. This mechanism remains
  distinct from unproven historical Run18/19 attribution.

The reviewer confirmed the R5–R8 source corrections. R3's further correction now
ignores same-document/skip links and expires departure suppression; dirty/frozen
skip-link-to-reload regressions were added. The reviewer confirmed the static fix;
Run20/21 provide the fresh browser proof.

The permission fixture initially required no creator membership row at all.
[PostgreSQL 17's documented creator grant](https://www.postgresql.org/docs/17/role-attributes.html)
and read-only catalog inspection showed the bootstrap grantor retains ADMIN-only
membership for the non-superuser migration actor, with INHERIT/SET both false.
The assertion now requires that exact grant and rejects any effective migration
inheritance/SET grant; ordinary clients and hours roles must have no memberships.
Existing service memberships and all old migrations are preserved. No extra engine
authority was requested. An initial read-only diagnostic encountered stale IDs
during reset; the corrected diagnostic projects only safe fields, verifies the
current recorded database identity and suppresses raw Docker error output.

### Focused Auth-boundary fixtures and corrected H6 interpretation

The owned image is `public.ecr.aws/supabase/gotrue:v2.193.0`. Its pinned official
[admin API](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/api/admin.go),
[session model](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/models/sessions.go)
and [token API](https://raw.githubusercontent.com/supabase/auth/v2.193.0/internal/api/token.go)
were inspected. Normal password sessions have `not_after = null`; provider timebox
checks at refresh do not populate that field. No supported provider API was found
to create a password session with a non-null `not_after`, or to unconfirm an
already-confirmed account. That absence does not block the authorized narrowly
scoped disposable fixtures. The user's clarification preserves genuine
provider-created sessions and prohibits application Auth writes/provider triggers.
Signup/password denial before confirmation and real provider
logout/ban/deletion/JWT expiry are separate checks, not substitutes for a fresh
`not_after` boundary. Historical unchanged `service_actor()` predicate evidence
can support that shared helper only. The new `auth-boundaries.mjs` adds four
observed waits: `not_after` and unconfirmation before/after authorization. Each
uses an unchanged still-live genuine JWT, full five-table/audit comparisons,
all-six-RPC and current-receipt denials, exact timestamp restoration and receipt
recovery. The targeted follow-up review corrected independent function/trigger
cleanup tracking, guaranteed restoration attempts despite cleanup failures, and
exact recovery of the boundary-crossing receipt. All four cases passed at
`2026-10-22T19:50:25.405Z` in Run20; its browser and cleanup also passed.

The same independent reviewer checked the focused Auth fixture cleanup/restoration corrections, the read-client correction and its genuine-session test. No static security blocker remained. This was targeted follow-up, not a repeated whole review. ISS-022 is closed by the four fresh boundary cases; ISS-023 retains the historical attribution limitation in its subsequent reviewed disposition.

## Fresh database and API evidence

The completed API evidence is
`.supabase/identity-tests/maw3ady-identity-20261022161028-32952e/owner-hours-api-results.json`.
Its reconstructed PostgreSQL 17.6 database applied all eleven migrations with
seeds disabled, then reported no pending migrations. Both new migration fault
probes returned SQLSTATE `22012` and restored the complete pre-migration catalog,
including function owners and role membership options. Four SQL groups checked
effective privileges, six RPCs, all five forced-RLS tables, strict shapes,
historical calendar vectors and recurrence specification fixtures. Security
advisors reported no findings. Public TypeScript types came from that live schema,
not handwritten declarations; the production build ran after generation.

The 16 API groups cover the following contract outcomes:

- Explicit seven-day version-zero reads without writes, whole-week replacement,
  normalization, closed/unconfigured distinction, split overnight/week seam,
  three-interval and minute boundaries, no-op and invalid nested inputs.
- Future timed/all-day bounds, UTC round trips, explicit folds and gap rejection,
  half-open list windows, keyset paging, private list/detail projections, separate
  overlapping closures, correction, terminal cancellation and exact receipts.
- All six RPCs deny cross-shop, admin/delegated/unaccepted/inactive identities,
  inconsistent approvals and direct table/helper access. Public scheduling and
  booking remain closed.
- Same/distinct request-key races, first-week and stale-version races, duplicate
  closure and correction/cancellation races; independent receipt/audit/each-history
  insertion faults roll back the entire operation. History/receipt UPDATE,
  DELETE and TRUNCATE fail.
- Original-trial-only writes, every entitlement flag, missing/inconsistent/expired
  subscription states, retained reads/replay, version exhaustion, tenant/value
  constraints, unsupported isolation and timezone-unavailable behavior.
- Genuine provider confirmation/password/MFA/refresh/logout/ban/deletion flows,
  denial of confirmation/recovery-only sessions, independent sessions, and exact
  full before/after history chains with one-to-one receipt/audit/history facts and
  database microsecond timestamps.
- Fresh targeted service mutation/replay/activation and onboarding quota/trial/
  replay, TOTP reviewer approval/rejection, owner outcome and audit regressions.
  Late approval never restarts the original trial.

Sixteen independently observed barriers cover pre-point ban, logout, membership,
shop, subscription, trial and timeout; post-point Auth and business-row changes;
and both sides of genuine unchanged JWT expiry and actual future closure start.
They prove the documented authorization-point limit: later Auth revocation,
expiry or cutoff does not retroactively invalidate an authorized transaction.
Those sixteen barriers do not cover `not_after` or unconfirmation; the four
additional fresh cases below provide that separate evidence.

For R12, the pre-point wait was observed at `16:21:40.797925+00`, before trial
end `16:21:43.746748+00`, and again at `16:21:43.75126+00` after expiry; no write
committed. The post-point receipt stamp was `16:22:56.052719+00`, before trial
end `16:22:58.989158+00`; the observed wait crossed that end and the authorized
operation committed. All timestamps are on 2026-10-22 and comparisons occurred
in PostgreSQL without millisecond truncation.

Actual Beirut date was 2026-10-22. Future mutation vectors discovered and agreed
by Node ICU/tzdb and PostgreSQL were **2026-10-24 (25 hours)** and
**2027-03-28 (23 hours)**. Historical March 2026 vectors stay in helpers/fixtures;
no future-only production rule was relaxed to accept them.

## Fresh focused Auth-boundary evidence

Run20's `owner-hours-auth-boundary-results.json` records four passed cases,
each using a genuine provider password session and an unchanged still-live JWT.
The SQL observations retain microseconds; no fixed sleep substitutes for a wait
graph or database clock comparison. Temporary setup changes only the exact owned
user's confirmation timestamp or session's deadline and restores its original
value exactly. No application Auth write or provider trigger was added.

| Case                                 | Observed boundary proof (UTC, 2026-10-22)                                                                              | Result                                                 |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `not_after`, before authorization    | Wait observed at `19:49:55.96894`, deadline `19:49:58.932029`, still blocked at `19:49:58.938959`                      | 403; all five hours tables and audit unchanged         |
| `not_after`, after authorization     | Receipt `19:50:05.146881`; wait observed `19:50:05.217634`; deadline `19:50:08.117102`; still blocked `19:50:08.13468` | Exactly one version/state/receipt/history/audit commit |
| Unconfirmation, before authorization | Confirmed while blocked at `19:50:16.533223`; committed unconfirmation observed at `19:50:16.588209`                   | 403; complete no-write snapshot equality               |
| Unconfirmation, after authorization  | Receipt `19:50:24.778639`; confirmed while blocked at `19:50:24.945299`; unconfirmed at `19:50:24.959036`              | Exactly one authorized commit despite later revocation |

All four then denied all six RPCs and existing-receipt replay under revoked
authority, with complete persisted-state equality. Exact fixture restoration
recovered the initial receipt and, for post-point cases, the actual
boundary-crossing receipt without duplicate writes. The focused reviewer checked this artifact and its exact timing/receipt comparisons. Accepted source hashes and cleanup are recorded below.

## Read-refresh diagnosis and its limits

The installed SDK can refresh inside `getSession()` while constructing an RPC request, even with automatic refresh disabled. A genuine token can be verified above the SDK's 90-second margin, then cross that margin before the read. The Server Component's read-only cookie adapter throws `Session refresh requires a writable request`; PostgREST reports status 0 with null data, and the hours page renders unavailable. This is a reproduced **application defect**, not an inferred environment failure.

An offline installed-SDK probe first reproduced this mechanism at `19:56:03.401Z` (synthetic responses only; no runtime acceptance claimed). Run21 then used actual provider-created password credentials and the real clock: successful identity verification at **91.906 seconds** remaining, old-reader failure at `2026-10-22T20:19:11.024Z`, then corrected read at `2026-10-22T20:19:11.292Z` with **88.708 seconds** remaining. The old reader attempted cookie persistence after a real successful provider refresh and sent no REST RPC. The corrected reader sent exactly provider GET plus RPC, both HTTP 200 with the identical original bearer, no refresh/cookie mutation, and complete equality of all five hours tables plus audit. No runtime clock was mocked.

The correction is confined to hours reads: bounded canonical session-cookie decoding supplies only a candidate bearer, direct no-store provider verification establishes the current identity, and the RPC client uses that same token through `accessToken`. Cookie user/expiry/AMR metadata never grants authority. Middleware retains refresh ownership; database live password/session/owner/shop/expiry checks remain unchanged. Writable actions and shared Auth modules are unchanged. Three focused unit tests cover cookie ambiguity/malformed input, the margin, provider denial/unconfirmation/failure and ignored forged metadata. They passed with scoped lint, formatting and strict TypeScript; the prior unchanged 49-test result is retained, giving 52 individually passing tests, not a claimed new 52-test full-suite run.

Run18 lacks the final route/status/provider observations; Run19 lacks the new timing diagnostics and failed before dropped-response interception. Therefore the refresh defect is a concrete matching mechanism, **not proof that either historical run took that path**. Run18 cannot honestly be classified exclusively as an application, synchronization or environment failure. The ISS-023 reviewed disposition retains this limit. Separate confirmed synchronization defects R14/R19 and the cookie-decoder defect R20 have their own corrections/evidence and are not substituted as Run18's cause.

## Legacy fixture reuse and fresh coverage

H6 prohibits application Auth writes and provider triggers; it does **not** prohibit authorized isolated privileged setup. The skipped broad legacy suites are unchanged scope/evidence reuse, not checks counted as freshly passed:

| Legacy fixture source                     | Auth writes not repeated in hours mode                                           | Fresh hours coverage or reuse limit                                                                                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/database/identity-permissions.mjs` | Synthetic Auth-user insert/delete and trigger-failure setup                      | Immutable identity migration/type guards; fresh hours role/RLS/provider tests. The broader identity fixture suite records zero fresh groups.                              |
| `tests/onboarding/acceptance.mjs`         | Confirmation timestamp changes around onboarding barriers                        | Fresh hours pre/post unconfirmation, genuine onboarding quota/trial/replay regressions; unchanged broader onboarding evidence remains historical.                         |
| `tests/admin/acceptance.mjs`              | Expired MFA-challenge timestamp and confirmation toggles                         | Genuine TOTP reviewer flows exercised; unchanged wider administrator/MFA evidence reused only within matching scope.                                                      |
| `tests/shop-review/acceptance.mjs`        | Confirmation toggles, session deadline and direct session deletion               | Genuine reviewer approval/rejection and current owner outcomes; hours independently tests both sides of Auth deadlines/unconfirmation and real provider logout.           |
| `tests/services/api.mjs`                  | Confirmation/ban/deletion/anonymous flags, session deadline and session deletion | Fresh provider ban/soft-delete/logout and four timestamp barriers; targeted service write/replay/activation; unchanged service-specific rules retain historical evidence. |
| `tests/services/browser.mjs`              | Direct deletion of a genuine session                                             | Fresh provider local logout/independent-session browser assertions, plus affected service-route navigation.                                                               |

All required hours revocation/session/barrier assertions remain covered by the 16 API barriers plus four new Auth barriers. New privileged timestamp fixtures target exact owned user/session identifiers, preserve genuine tokens, observe both sides of the authorization point, restore original timestamps exactly, and prove no-write denial/current receipt recovery. They neither fabricate sessions nor install Auth/provider triggers.

## Fresh browser and visual evidence

Run21's nine groups passed: explicit selection/weekly replacement, responsive labels/focus/overflow, protected navigation and held-save departure, weekly warnings and no-op behavior, private closure creation/detail/correction/cancellation/list, stale-version retention, future gap/fold selection, committed dropped-response retry after expiry, and second-shop/legacy navigation/service/logout/independent-session regressions. Strict marker query denials and no-write reads passed. The held-save evidence observed a locked outgoing document and submit control, no intervening unlock, no save-induced dialog, and fresh-document arrival. No page errors or sensitive console diagnostics were recorded.

Runtime timezone failure also preserves stored weekly/detail facts while disabling conversion-dependent operations; started closures have no cancellation control. Final screenshots cover weekly, closure detail and fold selection at 320, 390 and 1440 CSS pixels. Visual inspection is recorded in the final reconciliation below; screenshots alone do not prove Auth or transaction behavior.

## Ownership baseline and final disposition

Fresh selected-engine baseline: `desktop-linux`,
`npipe:////./pipe/dockerDesktopLinuxEngine`, Linux Engine 28.0.4; **36 containers,
62 volumes, 12 networks, including 27 stopped containers**. The initial
PowerShell volume/network capture accidentally nested arrays; it is retained as
failed capture and superseded by `resources-before-native.json` at
2026-10-22T13:52:13.214Z. Historical 34/60/10 counts are not this baseline.

Persistent `maw3ady-local-65db96c`, ERP/MSP, image-delivery and all other existing
resources are protected. Each new run has its own verified project, ports,
resource journal and cleanup comparison. No owned preview may remain at finish.

The required current local SQL/API/Auth/read/browser matrix passes. ISS-022 is resolved by fresh evidence. The subsequent ISS-023 review resolves that local acceptance gate through its documented alternative criterion: supported disposition, with historical causation unknown. Run18/19 are not relabeled as passes. No additional runtime or infrastructure action was needed; no staging, commit, push or deployment was performed.

Hours application runs now build the production app after generating the live
eleven-migration types, before starting the owned preview. The build has a minimal
environment, refuses repository dotenv inputs, disables telemetry and is checked
for source changes. A pre-existing service build is not hours acceptance.

Historical service/onboarding/review acceptance remains intact. No prior service
acceptance is hours acceptance. Any unaffected reuse will identify matching
inputs explicitly; new hours behavior requires this milestone's fresh evidence.

## Historical evidence comparison

Final read-only SHA-256 comparison found **100 of 107**
final service input hashes matching. The seven expected mismatches are
`app/dashboard/page.tsx`, `app/globals.css`, `package.json`, `package-lock.json`,
`scripts/onboarding-harness.mjs`, `scripts/test-identity-db.mjs` and
`types/database.types.ts`. The two added dependencies, additive types, navigation,
styling and hours runner changes require fresh checks; the old service build and
browser result do not verify those changed inputs.

The earlier successful service API run has **99 of 107** matching inputs after
applying its two recorded exceptions: the runner was already a mismatch, and
`tests/services/browser.mjs` adds the eighth mismatch. That browser-test correction
predates this task and is unchanged here. `supabase/config.toml` matches its
recorded SHA-256 `81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003`.

All nine original migration files and all thirteen copied historical acceptance/
contract/workflow reports match their starting hashes. Service domain modules,
service RPC definitions and service acceptance sources remain byte-identical to
the recorded service baseline. Their historical evidence supports only those
unchanged rules; this milestone separately exercises genuine identity/trial
boundaries and targeted service mutation/replay/activation, onboarding and review
regressions. Full hours acceptance cannot be inferred from the 100 matches.

The machine comparison is retained as ignored
`.supabase/hours-start-20261022T155051/evidence-comparison.json`. Modified current
trackers and package/types files deliberately differ from their preserved starting
copies; those differences are not lost historical evidence.

## Changed-file inventory — implementation checkpoint

At the implementation checkpoint, the scoped worktree contained 16 modified tracked files and 29 untracked files
(including the inherited contract). Ignored disposable journals and starting
evidence are local acceptance artifacts, not proposed source-control additions.

```text
M  DECISIONS.md
M  DONE.md
M  IMPLEMENTATION_CHECKLIST.md
M  IMPLEMENTED.md
M  ISSUES.md
M  README.md
M  REMAINING.md
M  STRUCTURE.md
M  app/dashboard/page.tsx
M  app/globals.css
M  docs/development/SCHEMA_SECURITY_REVIEW.md
M  package-lock.json
M  package.json
M  scripts/onboarding-harness.mjs
M  scripts/test-identity-db.mjs
M  types/database.types.ts
?? app/dashboard/hours/closures/[id]/page.tsx
?? app/dashboard/hours/closures/new/page.tsx
?? app/dashboard/hours/closures/page.tsx
?? app/dashboard/hours/page.tsx
?? components/owner-hours/closure-form.tsx
?? components/owner-hours/hours-shell.tsx
?? components/owner-hours/use-hours-mutation.tsx
?? components/owner-hours/weekly-form.tsx
?? docs/development/OWNER_HOURS_AND_CLOSURES.md
?? docs/development/OWNER_HOURS_AND_CLOSURES_CONTRACT.md
?? lib/i18n/owner-hours.ts
?? lib/owner-hours/actions.ts
?? lib/owner-hours/calendar.ts
?? lib/owner-hours/navigation.ts
?? lib/owner-hours/policy.ts
?? lib/owner-hours/read-identity.ts
?? lib/owner-hours/server.ts
?? scripts/hours-harness.mjs
?? supabase/migrations/20261022135405_owner_hours_storage.sql
?? supabase/migrations/20261022135407_owner_hours_commands.sql
?? tests/owner-hours/acceptance.mjs
?? tests/owner-hours/actions.test.ts
?? tests/owner-hours/api.mjs
?? tests/owner-hours/auth-boundaries.mjs
?? tests/owner-hours/browser.mjs
?? tests/owner-hours/format-failure.test.ts
?? tests/owner-hours/policy.test.ts
?? tests/owner-hours/read-identity.test.ts
?? tests/owner-hours/read-refresh.mjs
```

## Final runtime source hashes

All **134 final inputs** match successful read-refresh/browser run `maw3ady-identity-20261022200826-bea96f` byte for byte. API run `maw3ady-identity-20261022161028-32952e` matches **120/130** inputs; its ten exceptions are listed below. Auth-boundary run `maw3ady-identity-20261022194039-fd3ce9` matches **129/131** inputs; its only differences are the hours server reader and runner. Three files were added after that Auth run: the read-identity module, its unit tests and the genuine read-refresh fixture.

The API exceptions map to affected checks as follows:

- Save hook and navigation helper: fresh browser held-save, dirty/frozen exit, legacy Back/multi-entry/reload checks.
- Three editor GET routes, policy module and policy unit test: fresh strict marker-query unit/browser denials and no-write reads. Removing only `editorQuery` in memory reproduces the API policy hash `a5b595959bb1cb92cee264cc2ba8e8c383cd3f81c2d4f4d1d697c073b893eacf` exactly; mutation schemas are unchanged.
- Hours server reader plus the new read-identity module: three focused unit tests, genuine real-clock refresh-boundary reproduction/correction, and all nine browser groups. Writable actions, RPCs and shared Auth code are unchanged.
- Browser harness: fresh execution of its synchronization corrections and safe phase/status diagnostics.
- Runner: reviewed guarded timeout-abandonment path was self-tested and exercised on Run14; new Auth dispatch was exercised in Run20, and read-refresh dispatch in Run21. The existing API function is unchanged.

The four newly added API-input files are the Auth-boundary fixture and the three read-correction files above. Run20 supplies the four missing Auth cases. Its two changed inputs do not affect that direct-RPC fixture: `auth-boundaries.mjs`, all Auth helpers, migrations, dependencies, fixture helpers and provider configuration match exactly. The new runner only adds an independent read-refresh dispatch. Thus the 16 API groups and four Auth barriers are reused only for unchanged behavior; changed application reads receive fresh evidence. Both new migrations, calendar/entitlement/transaction rules, actions, generated types, dependencies and API fixture remain identical to the successful API run.

| Input                                                              | Final SHA-256                                                      |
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
| `app/dashboard/hours/closures/[id]/page.tsx`                       | `86e016c6de3ddc24cad94087e132e315d09f21e2072a7877cbb2a6d37671b791` |
| `app/dashboard/hours/closures/new/page.tsx`                        | `4216c834687e1914ccce18ec1536cc460d819198eb240e87de0bacc2690b091c` |
| `app/dashboard/hours/closures/page.tsx`                            | `affafd5329253fdababd58033eda8224c39a988c2ac61f5f6a2cb91d7ada6567` |
| `app/dashboard/hours/page.tsx`                                     | `335364480f673d8286c93c6cee8cf21141bfa1fd7b12093ffa13ebce579749b9` |
| `app/dashboard/page.tsx`                                           | `b139506d8e3e007482b2309cc79bcc2949cb6a3eda84a8b8f2bf645146bd304d` |
| `app/dashboard/services/[id]/page.tsx`                             | `b56fcff0bfd7aba2601a271a562841b650e4eb7f90eddaac9b56508fe27191aa` |
| `app/dashboard/services/new/page.tsx`                              | `f645cdd3f7dedfa95e2bf5f5b9e4e41ca132dceeee7ec7669aef1b787f859682` |
| `app/dashboard/services/page.tsx`                                  | `9274e90f990f7091417a7d2e8c436765b33f1f866cbf86414831a2b1b330b5d0` |
| `app/error.tsx`                                                    | `bff349498f85f8f57b700c6459ef110b1095d5e0b534fd2850808368a62e5d89` |
| `app/globals.css`                                                  | `e06fd1e6dad6e22b5166c1d759f7e310fca47ef44e09428388f4473ffb8c3c40` |
| `app/icon.svg`                                                     | `ce7b47014c2c6e98404f6051450adc48669fdd4c2605047a1f09d3dd4341df42` |
| `app/layout.tsx`                                                   | `a4c41b15a6dc38e944082474fb111cfd94e19067a57399dd00175660f8c9460f` |
| `app/loading.tsx`                                                  | `0511ac36849d7e7df9b6b0d8daba7a3f1e4c88347000040db3c237d07d06df36` |
| `app/not-found.tsx`                                                | `83a1d8f8d144bb872c542fef4f561417c0426ca6fef95c337aa49795913dbaca` |
| `app/onboarding/page.tsx`                                          | `f38b6cc0741389a769eccdbd04c02de8097f3145983a3685fa03eb4f1d371574` |
| `components/admin/mfa-form.tsx`                                    | `c2a672d26bfbb90e261122e1ff6c0c079ea333c214abbef0d85f671d4ae13a1f` |
| `components/admin/shop-decision-form.tsx`                          | `e2f32b704e3f96371a0759d4af63dcac801fee0e573416f979dbc84496ace41c` |
| `components/auth/account-forms.tsx`                                | `5d5ac826822536c2ec2c2a62b0ae04e179285b73d1b2154800a3e07018dbe959` |
| `components/auth/auth-shell.tsx`                                   | `1b4e8d1b08bbbb62ff156467bdb6986dd122bbf63dec752767124999ab717551` |
| `components/owner-hours/closure-form.tsx`                          | `a35a127243829bab3171d6de8d883cd31136b7cbc1922edc7846ff287baf7bd7` |
| `components/owner-hours/hours-shell.tsx`                           | `d8f8372699af98b7f6166b10ea0a021e86ff1e74eb73fe68a4834af6b9e9611d` |
| `components/owner-hours/use-hours-mutation.tsx`                    | `3a1bce2ddfb519217d6fc4caece56af190edc28c8e46e4497cf7cdb82d7fc48a` |
| `components/owner-hours/weekly-form.tsx`                           | `adf028ed45378ad73005bfb0e0902cbf9281554e134259281fa00be71cebdbdb` |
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
| `lib/i18n/owner-hours.ts`                                          | `be743b4b0d32fdbb22df215c2cb36fb863d3d0a487b3c565b75f7687ad7ac57b` |
| `lib/i18n/services.ts`                                             | `72e1083c8764f7035516230e1fa7235ed0326e81d924dd991a96938f293097d5` |
| `lib/i18n/shop-review.ts`                                          | `c779042268950f1db2320b08bfe60a4bd86089bfbbe46154d6d7fdc7f128146b` |
| `lib/i18n/shops.ts`                                                | `8401892c57af8f40d4a3269b8a61c137cdfe511d9d5ad237ff881704aa4b364c` |
| `lib/owner-hours/actions.ts`                                       | `0760380098983969a07ba6f0566f4dc652554b4528a3ec6c74036ed6aa9012ce` |
| `lib/owner-hours/calendar.ts`                                      | `411d17825555bfa19fbc248de51cffa3d24204a675c7a8261506b231153067fc` |
| `lib/owner-hours/navigation.ts`                                    | `9e0d10ec53a1b89170a0729a335725ad8b80632ed0a98b5dcfcc0ad0115a9b01` |
| `lib/owner-hours/policy.ts`                                        | `ac51d617e3150868f26da5958433d681476e994140de783cbea67965fddb86ab` |
| `lib/owner-hours/read-identity.ts`                                 | `61e84e9712ed30bc5f9d4d4ad64e2662c949230f105b527d530040232c5d3c6f` |
| `lib/owner-hours/server.ts`                                        | `554fd73124662264cacee4b8987c39f3bf4950c8e10b552a59c3258b6215fd4e` |
| `lib/services/actions.ts`                                          | `4c6f4a542b566824b9dac6549fd3b3d5038b3098c7e967d35c362fc84adf1bb1` |
| `lib/services/policy.ts`                                           | `9695c35d0a54c88028a259b2b85c637b3c937908eab01cd6138624ae3b4c486d` |
| `lib/services/server.ts`                                           | `e50fd1892f974c1d0492015d6cfd33dd991d699e878a49a068930bc897ff9190` |
| `lib/shops/actions.ts`                                             | `cf84bb9cad171a9ea829a913ea44bd01fed947a2bff4ee1c98a24d5e0eaa0268` |
| `lib/shops/policy.test.ts`                                         | `f848383b64f0af68821070017b2d752b19498126e3e5ca2424f4747de7bbc653` |
| `lib/shops/policy.ts`                                              | `2b1953c5709439e24a819a4500ab1e8ac6dd3855157b61d4855d1dfa053a2a7a` |
| `lib/shops/server.ts`                                              | `e4f364b57aafea142e4c28814c09517de58983cca97edfd27384928de9779e9c` |
| `middleware.ts`                                                    | `5aff775adafd7220dadffb03710da26e95def0f7017d0ec147b8b47bd97154d9` |
| `next.config.ts`                                                   | `f7e859e07bb4bf7b90b14213a8148ac4ffb3c7bd36354517c1f5cd3bde3719b0` |
| `package-lock.json`                                                | `dd5106d00daded854519526f60b9d7b67465a370e8e2da8434b7d6b03db9f984` |
| `package.json`                                                     | `4eaf244fafa7eeaa86b8777857da6960b746f25375d2bb0ff4ce058a652266ee` |
| `postcss.config.mjs`                                               | `8c4071497479b4bb346d0ebb53b1bdeb555beb659512aaa0d6988d0d83ddeed5` |
| `scripts/account-runtime-server.mjs`                               | `c91c45583908d9ef2d0839e753eade0c12795608104ad592469a69c9c2e0539c` |
| `scripts/account-runtime.mjs`                                      | `1469f8a9899fa154e08761430930e2dd1e316a67815ad8a5f23db3cd2815281e` |
| `scripts/admin-harness.mjs`                                        | `68a002b075188e9fb8041a849afe18ff328da725d253c4fedd81d28e77f2f741` |
| `scripts/hours-harness.mjs`                                        | `f23954896a7062081a4bdfb297b98598c04f822ae2b09dfe62a29c5a1daf12f9` |
| `scripts/onboarding-harness.mjs`                                   | `403e42a777c5cd74ba7c47243016dc0cbfb2c8d03a7702566a861a7b89874036` |
| `scripts/service-harness.mjs`                                      | `85f32e7bf3d19f4324546c98666059e14a1b8522d043802e1912ebf49191dd4f` |
| `scripts/shop-review-harness.mjs`                                  | `b430164abd620756432de90eb68607581022e14612447917200ba0af9bebaa36` |
| `scripts/test-identity-db.mjs`                                     | `373ca70bed1c19eeb197636c9165ca77a3c99bb04d7f9974a88c7bdb668dbb50` |
| `supabase/migrations/20261009000001_identity_foundation.sql`       | `1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120` |
| `supabase/migrations/20261010000001_onboarding_reference_data.sql` | `2959cda870e77fe8a1ae1a670ac947e7754456d6626213a709dfa91c8f69eace` |
| `supabase/migrations/20261010000002_pending_shop_aggregate.sql`    | `1cefe26322699045a24cfe64ea3c9c84273645fcddd666f9ec29089cf8c59f52` |
| `supabase/migrations/20261010000003_onboarding_commands.sql`       | `2283cc9bf50fed638ccc96a92a787f49a5531fab85b868b2cc910f7da51fb036` |
| `supabase/migrations/20261013164639_admin_totp_access.sql`         | `7192d68b50584c0f2f46fe03be20b86336447dc7f7280211fe28937bbd113ab7` |
| `supabase/migrations/20261014104622_shop_review_storage.sql`       | `6457cdac9b74edfbaee9178ffd594918bedac3bc5a5cd0a0a029c0243858a565` |
| `supabase/migrations/20261014104624_shop_review_commands.sql`      | `9e2e365bb76a4cf30358cc75e881486409814663cd7726051e1c512af19e767c` |
| `supabase/migrations/20261014160502_owner_service_storage.sql`     | `e0d7bb07efbbfd95302bfacf3c221146e511d60dc6987518c73f5b4dfb55201a` |
| `supabase/migrations/20261014160503_owner_service_commands.sql`    | `6252b00cc3a25536f8bfa2e6a3f53a5512b9735fbc1f871e3d298eedea796c29` |
| `supabase/migrations/20261022135405_owner_hours_storage.sql`       | `13aa01b83469d5d1a3cad66c361e75c4be2bea0abf528a9017a7e237ee0ef81f` |
| `supabase/migrations/20261022135407_owner_hours_commands.sql`      | `7ed38b8723411d5b199e754df5a690e78ce68b9f5b772d7344e4a386522f7e5e` |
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
| `tests/owner-hours/acceptance.mjs`                                 | `10a25238f7344a115c143eb23c6d2fc8789d3a574c83522c387a6eb8bf7c8e48` |
| `tests/owner-hours/actions.test.ts`                                | `3244f4ce4e081caeefd5cdf58fe62ab579cac9657b8952506b1b58e579102505` |
| `tests/owner-hours/api.mjs`                                        | `360377c4fbde0d8bb0dbc365a115eca76042af590f14c9b09af260f16c414bac` |
| `tests/owner-hours/auth-boundaries.mjs`                            | `5aef10ebc4b050642f5c0f9f0d92a52f30dc8685d17b05cac9b6316ae60dd106` |
| `tests/owner-hours/browser.mjs`                                    | `7a067346b4879c0b96c4b2d01c7b29df2db915c100078ea97ca04d0b686e1d4d` |
| `tests/owner-hours/format-failure.test.ts`                         | `80ba0463b22911d239af7643ebad05e7caee2920f2d314f8afd2c5df91c4be06` |
| `tests/owner-hours/policy.test.ts`                                 | `44f52ffc79ea65b4b170b93b463adb2e65a06dec70e5fc220532905dae4bf73c` |
| `tests/owner-hours/read-identity.test.ts`                          | `0e3f249c50c13727849f1fb3d3ad33b1760b1d47ffad5ba633b3f4d6abfc314f` |
| `tests/owner-hours/read-refresh.mjs`                               | `1b7f2f1c55059ccb8027bdcaf50a0dd4769fe3e4b37b4675c8008db6659b09da` |
| `tests/services/acceptance.mjs`                                    | `78f0544a6d7e23140540218875c2938c1df8afda7d9bf5468213547b130955f0` |
| `tests/services/api.mjs`                                           | `dc475753970ee591c51115f0954ee1729e1602d38d28514405933973938e501c` |
| `tests/services/browser.mjs`                                       | `612ddc4e174ff7c6b562dce08a74737594b94b81356606d4e6c70f34b637f00c` |
| `tests/services/policy.test.ts`                                    | `eeb6ad697a618c521446d0cc6738f7745a6c3dc2fae90c3297904e29a0900741` |
| `tests/shop-review/acceptance.mjs`                                 | `c1321d9b5c80904d359d95be037b946a9ce3567679e67aa1ff90f56cf3b0c829` |
| `tests/shop-review/browser.mjs`                                    | `f9c4e2db29ff51901e6b9ea26ba38fbc64b29600acf034ecdf4f34ad22dc3227` |
| `tsconfig.json`                                                    | `a1a022c12c205ade4c5dd9969feffcaf5d05e07417755632ab2f7eef3eb9ce44` |
| `types/database.types.ts`                                          | `e052a1a4d0faf9bb8f93b6115b142f30d10c70f357caf61b6073aed62c38f708` |
| `vitest.config.ts`                                                 | `695e978f57134bac5f66b6dac91d99b5eb0d4f9465a6c8a89da86e13ee2ac872` |

### API-run exceptions

| Input                                           | API-run SHA-256                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------ |
| `app/dashboard/hours/closures/[id]/page.tsx`    | `04895716c2537ae731f5c4eb85121f3a976da3491bca3f8dfb63b3a2adea0dbd` |
| `app/dashboard/hours/closures/new/page.tsx`     | `d5f3ab7078b3c8f95009b6aeccec4a0fbb956de2c1934ab7f270429be5b62783` |
| `app/dashboard/hours/page.tsx`                  | `f462a3ff6495f43ee4993d29c6a89da22590edd3a039ddbd0e42082b49d53a55` |
| `components/owner-hours/use-hours-mutation.tsx` | `9f67f731687ee336c20fe441a75232a2ae0ff21d0ca606a2183c0a1353c65dd5` |
| `lib/owner-hours/navigation.ts`                 | `1c1ed8371201f47d1bef948327312c4ad207c0730d80d580960ac0a3e7f41635` |
| `lib/owner-hours/policy.ts`                     | `a5b595959bb1cb92cee264cc2ba8e8c383cd3f81c2d4f4d1d697c073b893eacf` |
| `lib/owner-hours/server.ts`                     | `92694fcdc25e9e1c25dedf78630e0d727d9875e27e30078eb563a5e556064240` |
| `scripts/test-identity-db.mjs`                  | `473a4bb5bf8c72e990dc17cbf88d86a3d252742da58cacc597d4caf74d2f67c0` |
| `tests/owner-hours/browser.mjs`                 | `c498ee1c472ed971513d5c3ff7edd1ee8c53cc76799aeebf065227292f9adbe7` |
| `tests/owner-hours/policy.test.ts`              | `a98af9f4e8c8b35d51256665b0a6e9f6072853889e9642515fd3f007a8252621` |

### Auth-boundary-run exceptions

| Input                          | Auth-run SHA-256                                                   |
| ------------------------------ | ------------------------------------------------------------------ |
| `lib/owner-hours/server.ts`    | `92694fcdc25e9e1c25dedf78630e0d727d9875e27e30078eb563a5e556064240` |
| `scripts/test-identity-db.mjs` | `22607f998c2f8f2d5bf3701606340708cadc4061995fd74a13ca2b9b1c69cbd8` |

## Final reconciliation — implementation checkpoint before ISS-023 review

Nine Run21 screenshots were visually inspected: weekly form, private closure detail and fold selection at 320/390/1440 widths. Labels, focus states, controls and fold guidance remain readable without viewport overflow or clipped actions. Automated keyboard/label/overflow checks also passed. This is local responsive accessibility evidence, not an external accessibility certification.

Final selected-engine capture at `2026-10-22T20:21:12.222Z` matches the original `2026-10-22T13:52:13.214Z` baseline: **36 containers, 62 volumes, 12 networks, 27 stopped containers**, zero changed/added/missing resource facts. Only rotating health-probe log entries are excluded; IDs, state, restart counts, health status, images, labels, mounts, ports and networks are compared. Every one of the 21 target comparisons has zero differences/autonomous changes, and every owned application journal is stopped. Port 55435 has no listener. No shared engine/WSL restart, pruning, unrelated resource lifecycle action or remote operation occurred.

The final source check confirms `main`, full HEAD `0b80ef8fff7242356c431b7ea108f1a4a7ad987e`, an empty index, 16 modified tracked files and 29 untracked files (45 total, listed above). Nothing was staged, committed or pushed. Original DEC history remains a byte-identical prefix. DONE history has identical parsed content/structure after requested formatting; the final entry is appended to its separately preserved formatted prefix.

At that checkpoint, current matrix checks passed while **ISS-023 remained unresolved**. The next action recorded then was targeted diagnosis/disposition of the retained intermittent failure evidence before claiming complete verification or preparing a checkpoint commit. No further identical runtime reconstruction is justified by a later pass alone. Wider ISS-004/005/006/007/016/017/018/019/020 and production/geography/provisioning/billing/booking gates remain outside this milestone.

Machine artifacts are retained locally under the ignored starting-evidence directory: `final-hours-evidence.json`, `evidence-comparison.json`, `final-resource-comparison.json`, `cleanup-evidence.json`, `visual-inspection.json`, `preview-listener-check.json`, `done-formatting-evidence.json`, `history-format-results.json`, `doc-link-results.json` and `final-source-checks.json`. The original per-run journals retain failures and accepted results; none was recreated as a historical pass.

## Subsequent bounded ISS-023 disposition — 2026-10-22

The [dedicated evidence review](OWNER_HOURS_ISS023_REVIEW.md) examined Run18/19 artifacts, Run20/21 coverage, exact input differences and the contract. Root and focused reviewer support outcome 1: this isolated milestone may proceed with historical causation explicitly unknown. ISS-023 is closed as a local acceptance blocker by that reviewed disposition. Neither failed run is relabeled, and the genuine read-refresh reproduction is kept separate from historical attribution. No concrete remaining contract violation was identified; no further runtime experiment was required for this disposition.

No suite, reconstruction, application or infrastructure operation ran for the disposition. All 134 accepted runtime inputs still match; all 312 inventoried Run18–21 artifacts remain byte-identical. The earlier cleanup comparisons remain historical evidence, not a new inventory. The new review document adds one untracked file to the inventory above: `docs/development/OWNER_HOURS_ISS023_REVIEW.md`. Current worktree totals are 16 modified tracked files and 30 untracked files, with an empty index and unchanged main/HEAD. DONE received only an appended disposition entry; its earlier checkpoint remains preserved.
