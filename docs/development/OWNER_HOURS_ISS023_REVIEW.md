# ISS-023 — Bounded review of historical hours browser failures

Reviewed **2026-10-22** against the existing artifacts, current source and approved
[H1–H7 contract](OWNER_HOURS_AND_CLOSURES_CONTRACT.md). No application, database,
reconstruction, browser suite, package operation or infrastructure action ran for
this review. The independent reviewer was the same focused milestone reviewer.

## Disposition

**Outcome 1: close ISS-023 as an acceptance blocker for the isolated private owner
hours/closures milestone, with historical causation explicitly unknown.** The
root inspection and focused reviewer reached the same conclusion: no concrete
remaining violation of the approved contract was identified in the final inputs.
This satisfies the issue's existing alternative resolution criterion, a reviewed
disposition supported by retained artifacts. It does not diagnose Run18/19.

The applicable final assertions pass on their recorded inputs, both failed user
transitions remain asserted, and the one independently demonstrated read defect
has a genuine-session before/after regression. No assertion, timeout, authority
rule, entitlement or isolation requirement is removed by this disposition. No
skipped legacy suite becomes a fresh pass. Run18 and Run19 remain **failed runs**;
their files are preserved. Later success establishes current tested behavior,
not past causation or a statistical reliability guarantee.

Acceptance means **verified isolated private-hours mechanics with fictional
geography and fixtures**. It does not authorize publication, availability/booking,
billing, delegation, real geography adoption, provisioning/recovery, retention,
production, shared infrastructure work, or staging/commit/push. The other open
issues retain their own gates. A recurrence of either symptom on matching final
inputs reopens this issue for a specific diagnosis.

## Evidence boundaries

Run directories are under ignored `.supabase/identity-tests/`:

| Name  | Project                                  | Recorded outcome                                                        |
| ----- | ---------------------------------------- | ----------------------------------------------------------------------- |
| Run18 | `maw3ady-identity-20261022190145-3a1d22` | Browser failed; target cleaned                                          |
| Run19 | `maw3ady-identity-20261022191816-cc56c3` | Browser failed; target cleaned                                          |
| Run20 | `maw3ady-identity-20261022194039-fd3ce9` | Four Auth cases and nine browser groups passed; cleaned                 |
| Run21 | `maw3ady-identity-20261022200826-bea96f` | Genuine read-refresh regression and nine browser groups passed; cleaned |

The failed runs contain `application-failure.json`, prior-stage screenshots,
build/reconstruction evidence, source hashes and cleanup journals. They contain
neither a completed browser-results artifact nor a Playwright trace/HAR/video or
failure-time DOM screenshot. Their retained `.next/trace` files each contain 327
**build** events, ending at `19:10:00.059Z` and `19:27:48.465Z`, respectively;
they are not browser/network traces of the later failure. Compiled build output
describes the program, not which runtime branch failed.

`scripts/account-runtime.mjs` deliberately holds bounded stdout/stderr and request
error counts only in memory. `scripts/test-identity-db.mjs` preserves the sanitized
failure message after stopping the preview; the failed browser path does not
produce the completed diagnostics/service-after record. Therefore absence of an
error in the saved build logs does **not** prove the failed request or environment
was healthy. Browser contexts and disposable databases have been removed; missing
request/session/DOM observations cannot now be recovered from these artifacts.
No historical state was recreated for this review.

## Run18 — second-shop weekly control missing

**Established.** At `2026-10-22T19:11:22.336Z`, the saved failure reports
`getByLabel('Saturday', { exact: true })`, expected `unconfigured`, no matching
element during the 5,000 ms assertion window. The stage was “shop isolation,
legacy document navigation and session lifecycle.” The recorded execution order
places this after the dropped-response/exact-retry flow and at the second-shop
GET, before the separate legacy-browser context is created. Earlier successful
progress and screenshots are partial evidence, not a complete browser pass.

**Excluded or not established.** This is not an observed wrong Saturday value or
observed cross-shop data disclosure: the control was absent. The subsequent legacy
Back/multi-entry/reload sequence and later logout-cookie-decoder defect had not
been reached, so they cannot be the cause of this failure. There is no basis to
classify it as a failed startup/reconstruction; those stages completed and the
browser had advanced. This does not exclude a later transient infrastructure fault.

**Still plausible.** A read returning unavailable/redirecting after an Auth or RPC
failure, including the separately proven refresh race; navigation/render timing
or a stalled loading state; a transient provider/network/resource failure. Cookie
or session state following the earlier response-loss scenario was not observed at
the failed GET. None is established as the cause, and the failure cannot honestly
be assigned exclusively to application, test synchronization or environment.

**Missing.** The final URL/selected shop, GET status/body, rendered page state,
read-only adapter error, original Auth/RPC result, token timing/cookie transition
and contemporaneous database authority were not captured. A later probe or rebuilt
fixture could not establish those historical values.

**Final coverage.** The current browser harness still performs the explicit
second-shop GET and requires the Saturday value to be `unconfigured` before
continuing. It does not accept an unavailable page or substitute an API-only
assertion. Run20/21 both passed this assertion and the subsequent independent
session/logout and legacy navigation checks. Their second-shop document responses
were HTTP 200 at `19:51:16.722Z` / `20:19:56.846Z`, with successful UI assertions;
status 200 alone would not suffice. Before that GET their cookie token had 111 /
115 seconds remaining and matched the token observed before response loss. The
same genuine owner context completes response-loss retry before shop switching;
the test does not log in again to make this assertion pass. Direct cross-shop,
unaccepted-shop and anonymous denials remain separate required checks.

## Run19 — Add closure missing after Closures navigation

**Established.** At `2026-10-22T19:29:42.774Z`, clicking
`getByRole('link', { name: 'Add closure', exact: true })` timed out after 30,000 ms.
The stage had entered the dropped-response group, but failure occurred after the
Closures click and **before** the response-loss route interceptor was installed.
The saved `hours-detail-320.png` from an earlier stage shows only “Loading...”.
Its 390/wide detail images and subsequent stages are distinct observations; the
320 image is not a snapshot of the final failure and cannot prove its duration.

**Excluded or not established.** The not-yet-installed dropped-response interceptor
cannot cause this failure; nor can the later retry-induced trial-expiry fixture.
This rules out this interceptor's response abortion as a common explanation for
Run18 and Run19.
The earlier loading screenshot proves a capture occurred during a transient
render, not that the later navigation was still loading or why. It cannot be
counted as a rendered 320px closure-form acceptance image.

**Still plausible.** Unavailable/redirected read after provider/RPC/session failure,
the separately demonstrated refresh race, navigation/loading timing, a schema or
capability fail-closed result, or transient infrastructure failure. Source shows
that Add closure requires successful week/list reads, supported timezone and
`can_write`; its absence alone cannot distinguish these branches. The fixture
intends a restored writable shop at this point, but the failed request's actual
projection was not retained.

**Missing.** Final route/DOM, navigation outcome, original week/list response and
schema/capability result, current session timing, server error and dependency
status at the failed navigation were not recorded. The loading image and build
trace cannot reconstruct them.

**Final coverage.** Both successful runs retain the same Closures → Add closure
clicks, then require working create fields, a committed mutation despite the
dropped response, and exact retry. Their recorded closures/new-route RSC responses are
HTTP 200 during this transition; subsequent field/mutation assertions establish
the actual form flow. Run21 entered the group with 89 seconds remaining, then
recorded a fresh token with 117 seconds remaining before response loss. This is
consistent with the normal refresh boundary, not proof of Run19's past state.
Final 320/390/1440 closure screenshots show real controls; the Run19 loading image
is excluded from visual acceptance. All nine Run21 images were previously viewed,
and its 320px detail was independently rechecked for this review.

## Separate proven defect and exact source scope

Run21's `owner-hours-read-refresh-results.json` supplies a separate controlled
genuine-session test using the real clock. Identity verification succeeded at
91.906 seconds remaining. At `20:19:11.024Z`, crossing the SDK's 90-second margin
caused a successful provider refresh, one rejected read-only cookie write, RPC
status 0 and **no REST RPC request**. At `20:19:11.292Z`, the corrected reader
used the identical original bearer at 88.708 seconds remaining for provider GET
and hours RPC, both HTTP 200, without refresh or scheduling writes. The matching
fixture compares all five hours tables and audit before/after.

The current hours reader verifies the candidate token with the provider and uses
that same bearer through `accessToken`. It cannot start the SDK cookie-refresh
path between identity verification and RPC. Cookie metadata is not authority;
database live identity/session/owner/shop/expiry checks and writable actions stay
unchanged. The same reader serves weekly, list and detail reads. Targeted source,
unit, genuine-session and browser evidence support this correction. This proves
an application defect and its correction; it does **not** identify Run18/19's cause.

Read-only hash comparisons at this review:

| Recorded inputs | Matches to current files | Differences                           |
| --------------- | ------------------------ | ------------------------------------- |
| Run18           | 127/130                  | Hours server, browser harness, runner |
| Run19           | 127/130                  | Same three files                      |
| Run20           | 129/131                  | Hours server and runner               |
| Run21           | 134/134                  | None                                  |

Run18→19 changes only the browser harness. Run19→20 changes browser diagnostics
and runner dispatch and adds the four-case Auth fixture. Run20→21 changes only
the hours server and runner and adds the reader, its unit tests and the genuine
read-refresh fixture. **The Run20 and Run21 browser files are byte-identical.**
Thus the production read correction did not weaken those browser assertions.
Run18's expected control/value and Run19's exact click remain present in the
final harness; added diagnostics do not replace their failures with success.
Migrations, action/transaction/tenant rules, dependencies and generated types are
unchanged across these four runs. The earlier 16-group API evidence retains the
explicit affected-input mapping in [the acceptance report](OWNER_HOURS_AND_CLOSURES.md#final-runtime-source-hashes).
Run20's four Auth cases retain matching relevant inputs; no legacy result is
substituted for new hours behavior.

## Diagnostic adequacy and review rationale

The final harness records phase/token-remaining/equality observations and
navigation response path/status/method/document/RSC facts. On second-shop failure
it adds final selection/status/unavailable facts and same-current-token provider
and hours-RPC probes. The outer failure path adds final path/query keys, known-shop
selection, week/list status/schema and write-capability observations. These cover
both historical failure locations and separate route/selection, provider denial,
RPC/schema/capability and response-loss/session hypotheses without logging secrets.

Limits remain explicit: these probes occur **after** a failure and cannot prove
the original failed subrequest's outcome; they are best-effort and scoped to the
primary owner page, not a universal trace of every browser context. HTTP 200 may
still contain an unavailable state. There is no detailed historical server/RPC
correlation trace. These limits prevent retrospective attribution; they do not
erase the final positive/negative assertions or establish a current contract defect.

The focused reviewer recommends outcome 1 because current source-bound assertions
cover the failed behaviors, independent causal evidence corrects the demonstrated
read defect, unchanged authorization/transaction tests remain applicable, and no
concrete residual violated assertion was identified. This is an explicit evidence
disposition, not a claim that another passing run diagnosed history. Run20 even
passed with the old reader, illustrating why a pass alone is insufficient.

No additional experiment is required for this disposition and none was run. If
the symptom recurs, the smallest useful experiment is one instrumented replay of
the affected transition in an authorized disposable context: record final DOM
state plus same-request Auth/REST outcome categories and token remaining/equality,
without values/secrets or replacing the session. That distinguishes wrong/stalled
navigation, original provider/RPC failure, schema/capability rejection and read
adapter failure. A repeated full reconstruction/browser suite without such a
discriminator would not recover history or resolve the ambiguity.

Both successful runs retain passed completion/cleanup, zero resource
differences/autonomous changes and stopped previews. Those are historical cleanup
records, not a new infrastructure inventory. No shared or owned resource was
started, stopped or modified for this review. Current Git remains `main` at
`0b80ef8fff7242356c431b7ea108f1a4a7ad987e`, with an empty index.

The review baseline at `.supabase/iss023-review-20261022T204416Z/before.json`
preserves 312 Run18–21 artifacts (top-level files and build traces), the 134
accepted runtime-input hashes, and copies of affected status documents. Final
read-only verification records preservation and documentation checks separately;
it is not fresh runtime acceptance. DONE receives an append-only disposition
entry; its previous “not fully verified” entry remains an accurate historical
checkpoint, superseded for current status by this review.
