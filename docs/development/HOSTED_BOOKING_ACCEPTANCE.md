# Hosted integrated booking acceptance

Latest continuation: the approved 1a21647 coordinator passed fresh21 reconstruction,
schema types, privileges and readiness, then failed ordinary shop fixture creation.
Both HTTP diagnostics were unrun and the exact project was deleted within deadline.
See the final section and [closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md); the historical
lane ledger below and all three original HTTP failures retain their qualifications.

## Approved target and scope

Inspection on 2026-11-12 found one project, the protected persistent
`jaqeqcybxbknzmnlvfhu`, and no branches. It is never an acceptance fixture target.
The existing organization is Maw3ady's Org (`uvgllpppsdewybxirula`), on Pro.

The user approved one new, temporary project named `maw3ady-booking-acceptance-20261112`
in that organization, region `eu-west-1`, Micro compute, default included disk,
no high availability, PITR, custom domain, extra compute or other paid add-ons.
Verify PostgreSQL major 17 after creation before applying any application change;
the current project-creation API does not allow selecting its engine version.
Use a new securely generated database password, modern publishable/server-only
secret keys and asymmetric Auth signing. Never copy the persistent project's
credentials, Auth internals or data. Keep credentials in ignored local storage.

A fresh project permits seed-free forward reconstruction and accurate migration
tracking from the 20 committed files. A data-free preview branch is also available
on Pro, but it initializes from the parent schema/history and does not establish
the same fresh-reconstruction evidence. No branch merge or GitHub deployment
integration is proposed.

The approved 2026-11-12 Micro pricing estimate was **USD 0.01344/hour**, approximately **USD 0.33
for 24 hours** (allow USD 0.34 for hour rounding), plus any metered usage and tax.
Do not assume unused compute credits: the existing project also consumes them.
Compute is not covered by the spend cap. This is an estimate, not a hard billing
cap. Sources: [compute pricing](https://supabase.com/docs/guides/platform/manage-your-usage/compute)
and [branch usage](https://supabase.com/docs/guides/platform/manage-your-usage/branching).

The approval covers fictional SQL/Auth/Storage fixtures and the existing
narrow, exactly restored Auth fact adjustments on this new target only. Keep
email confirmation and TOTP enforcement enabled. Use explicitly labelled
preconfirmed fixture accounts for independent booking tests, followed by genuine
provider password login and TOTP sessions. They do not prove signup, confirmation
or email delivery. Provider-dependent signup/recovery/delivery cases stay pending.
Use a 120-second test JWT lifetime for the existing bounded natural-expiry tests;
normal application settings and the persistent project remain unchanged.

Run the application only on Windows loopback. No domain, Vercel, Resend or SMTP
configuration is needed for the independent lanes. Set exact loopback callbacks
and retain the implemented password, confirmation, session and authorization
boundaries. No test token, password, OTP, secret key or signed URL enters logs/Git.

Retention: one target for this acceptance attempt, at most 24 hours while the
agent is executing. Record its exact project reference and creation identity.
Retain sanitized first-failure/source-bound evidence locally, stop only owned
application/browser processes, and delete only this exact new test project when
the attempt ends or its approved window expires. Do not delete the parent or any
unrelated project. No automatic replacement target or extension is approved.
If execution is interrupted, cleanup remains an explicit recorded obligation;
the agent cannot promise an unattended timer will run after the session ends.

The single created reference is `twfstqbwffpmdelckyvy`, PostgreSQL 17.11.
The guard pins this exact reference; another project requires a new reviewed
authorization. It rejects the persistent project before connecting, checks modern
key fingerprints, binds the SQL connector to its target, requires verified TLS
and session pooling, and enforces the approval deadline. Credentials, command
receipts and raw evidence stay under ignored `.supabase/hosted-booking-20261112-01`.
The initial read found zero public tables, Auth users and Storage objects.
The client-to-session-pooler TLS certificate and hostname were verified using
Supabase's official CA. `pg_stat_ssl` reported the separate pooler-to-database
connection as not using SSL; client TLS proof does not claim otherwise.

The implemented hosted Auth settings are applied only to this temporary project,
including password policy, code templates, confirmation, refresh rotation and
TOTP. No SMTP provider or delivery claim is introduced. Current ES256 signing
is used with modern API keys; persistent credential retirement remains unchanged.

## Executable harness and evidence rules

`npm run test:booking:hosted -- <mode> <manifest.json> <credentials.json>
<live-project.json> <new-output-directory> [application-lane]` supports `migrate`,
`sql` and `application`. Every invocation requires explicit local files and a
fresh provider metadata attestation. There is no `.env.local` fallback. The
output directory must be new and beneath ignored `.supabase`. An expired or
deleted target cannot be adopted for a new attempt.

The runner reuses the original SQL/API/browser modules. New adapters cover
target ownership, fresh reconstruction, fixture setup and evidence transport;
they do not change SQL authorization, concurrency barriers, idempotency, expiry,
receipt rules or the 5-second maximum calculation deadline. Every live result
records source hashes and checks that executable inputs did not change during
its lane. The production build is copied into an owned Windows application
directory and serves only `http://127.0.0.1:3000`; an occupied port is not stopped.

Hosted preconfirmed Auth-admin accounts are labelled **fixture setup only**.
Password login, refresh and TOTP use genuine provider sessions. Before dependent
application assertions, password-token issuance/lifetime is checked against
database UTC. No synthetic JWT is treated as genuine-session proof. SQL predicate
fixtures remain separately labelled. Email-dependent assertions remain in their
original suites and are explicitly pending in hosted results.

All 20 committed migrations applied through CLI 2.110.0, with original version
tracking, no seed/reset and four deliberately faulted booking rollback probes.
The first generated-type comparison failed and remains retained. Its only
difference was `__InternalSupabase.PostgrestVersion`, `14.5` in the persistent
project's committed types versus `14.18` in this fresh managed project. The
comparison now permits only those exact metadata values; any SQL type difference
or another version fails. Both raw outputs remain preserved. No dependency pin,
migration or persistent type contract was changed to disguise this difference.

Security advisors report three intentionally anonymous and 53 authenticated
SECURITY DEFINER entry points. They are the existing narrow RPC architecture,
not automatically harmless findings; role/grant, RLS and actor checks remain
required. See the [anonymous](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
and [authenticated](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
advisor explanations. No RLS or JWT verification is relaxed.

## Hosted timing evidence and retained first failure

The original Windows/WSL gate and all of its historical failed results are
unchanged. This hosted target does not share that guest kernel. No Windows source
freshness, NTP discipline, guest tick or absolute UTC accuracy is certified here.

The first hosted adapter incorrectly required the independent Windows and
database wall clocks to coincide within a network-read bracket. It stopped before
fixtures: database `22:15:16.674094Z`, host `22:15:17.208–17.256Z`, read latency
48.3768 ms on 2026-11-12. This establishes an offset, not an excessive rate or a
backward step. The failed sample and comparison remain in `run-sql01`.

The reviewed correction records the offset interval and requires a common
intersection over the bounded 100-second observation. Adjacent and whole-window
database rates must still fit measured host-monotonic transport bounds; backward
steps, stalls, identity changes, writable transactions and unexplained offset
changes fail. Only Date.now's millisecond and PostgreSQL's microsecond
representation uncertainty is used. HTTP Date must agree with projected database
UTC within its one-second representation; it is gateway evidence, not issuer
proof. Genuine password JWT `iat`/`exp` are separately compared with database
reads bracketing issuance, with an unchanged 120-second lifetime and natural
expiry tests. No business timestamp or machine clock is changed.

Technical basis: [PostgreSQL current-time semantics](https://www.postgresql.org/docs/17/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT),
[HTTP Date](https://www.rfc-editor.org/rfc/rfc9110.html#name-date), and
[Supabase JWT claims](https://supabase.com/docs/guides/auth/jwt-fields).

## 2026-11-13 continuation: retained failures and correction

The latest inherited attempt was `run-sql03`. Its runner exited 1 at
**fictional SQL fixture setup**, SQLSTATE `23505`, constraint
`geography_localities_city_slug_key`: `fictional-booking-city` already existed
from the previous attempt on the same temporary project. The separate Codex
“Bad Request” message is not the runner's SQL failure or exit status. Its
completion record reports failed acceptance and application stopped. The exact
attempt's scheduler record restores all three jobs to its original definitions;
a fresh read on continuation confirmed those definitions and all three active.
Process inspection found no surviving hosted runner/application. All 69 existing
attempt artifacts were hashed before changes and remain preserved unchanged.

Each booking SQL attempt now creates its own fictional locality and uses that
locality's slug for its public lookup. There is no deletion, adoption, upsert,
schema change or weaker uniqueness check. A live repeated-setup regression
creates two distinct valid localities and compares every earlier locality exactly.

The preceding `run-sql02` remains failed at **C15 confirmation first survives
deadline and competing expiry**: `Independent connection did not reach the
expected database lock barrier`. It had completed 37 groups and 60 race cases.
Its existing successor source uses a bounded database-clock deadline observation
instead of comparing a database deadline with Windows wall time. The unchanged
race and business assertions still require fresh completion; the failed ancestor
is never relabelled as a pass.

`run-sql04` passed readiness, repeated setup, ten catalog groups, all sixty race
cases and both C15 confirmation/expiry orderings. It then failed with
`XX000 / EMAXCONNSESSION`: the session pool permits fifteen clients. The recorded
stage still named the preceding C14 post-history check, but 41 returned groups
and the next connection-creation path place the failure at authority setup.
The suite retained four prefix connections, three race connections and three
lifecycle connections until final cleanup, then requested four authority
connections alongside its main and scheduler connections. The correction closes
only completed phases' connections before the next phase and labels connection
setup explicitly. All connections required simultaneously by each race, barrier,
timeout and business assertion are unchanged. No provider pool/configuration,
compute size or database function changes are involved. The failed run's thirteen
artifacts and exact scheduler restoration are retained separately.

The first application attempt, `run-app01`, stopped before any application lane
or scheduler pause: genuine issuer preflight raised `ReferenceError: claims is
not defined`. The hosted fixture login referenced a decoder scoped inside a
different test function. Moving that unchanged decoder to module scope fixes
the reference. The offline fixture transport regression exercises login and
rejects incorrect issuer time and lifetime; it is explicitly not genuine Auth
evidence. The original failure, runner exit 1 and owned app's clean stop remain
retained.

`run-app02` passed issuer preflight and six onboarding API groups, then the
process exited 1 on an unhandled PostgreSQL client event: **Connection terminated
unexpectedly**. No normal runner completion or scheduler restoration receipt
was written. Provider logs record closed idle sockets but do not establish why
the connection closed. Fresh process, listener and owned database-session checks
proved the runner and application gone. A separate guarded recovery restored all
three job definitions exactly from this attempt's original receipt. Its original
artifacts remain unchanged; the application's actual exit code is unknown.
The interrupted prerequisite wrapper had kept its original fixture snapshot only
in memory, so exact original fixture restoration for this attempt is **unproved**.
Current fictional catalogs/settings were captured; no Auth timestamp was invented.

The connector now retains sanitized asynchronous connection errors and fails
acceptance instead of crashing past cleanup. Scheduler and prerequisite cleanup
may reopen a connection solely to restore captured state; no business query or
suite is retried. A scheduler-definition mismatch still refuses mutation. The
prerequisite snapshot is persisted before mutation, and reuse of the existing
fixed fictional catalog requires exact provenance and locality/neighborhood rows.
Regression checks cover disconnect handling, restoration, configuration mismatch,
no business replay, and rejection of altered fictional fixtures.

The continuation initially selected system Node 24.7.0, including `run-sql05` and
`run-app01`/`run-app02`. Those records retain that qualification. The previously
installed Node 20.20.2 is now selected explicitly; the runner rejects other major
versions and records the runtime. The Node 20 offline run passed 58 files / 331
tests, lint, typecheck, formatting and production build before `run-app03` began.
An initial build-console wrapper encoding failure is preserved separately; its
process was verified gone before the corrected wrapper's successful build.

`run-app03` passed onboarding and fourteen shop-review groups, then failed the
unchanged **no publication/operations route** HTTP-404 assertion. Its scheduler
and captured original fictional rows were restored exactly; the application
stopped with exit 0 while the runner correctly exited 1. A separate read-only
probe established anonymous RPC `404 / PT404` but page HTTP 200 with generic
unavailable copy, no private shop name/contact and no booking form. The first
probe's incorrect RPC argument envelope (`PGRST202`) remains separate from the
corrected probe. The public page now invokes the existing `notFound()` boundary
when no menu is available. Both public URL variants share this page, and two
focused tests verify denial before identity or form loading.

`run-app04` retained the same failed HTTP assertion after this change. A fresh
probe established a streamed HTTP 200 **not-found** document with `noindex`, no
private fields/form, and unchanged anonymous RPC `404 / PT404`. This matches
[Next.js 15's documented streamed not-found behavior](https://nextjs.org/docs/15/app/api-reference/file-conventions/not-found).
At that earlier checkpoint, the integrated check required exact anonymous RPC `404 / PT404 / unavailable`, no
additional response fields, rendered not-found UI, `noindex`, no booking form,
and absence of the private shop ID/name/description/contact at both URL variants.
That earlier page transport qualification accepted the documented 200/404
outcomes. It is superseded by the strict HTTP 404 correction below; those earlier
passes do not prove strict document status. The original review-only target
continued to require HTTP 404. Regression
cases reject missing denial markers, forms, disclosure, redirects/server errors,
RPC success and `PGRST202`. Publication, business and concurrency assertions are
unchanged. `run-app03` and `run-app04` remain failed with exact restoration proved.

`run-app05` then failed **Not-found UI required**: the raw React stream contained
serialized denial data but no rendered heading. The integrated check now uses
the actual rendered browser document with the same strict denial predicates.
The existing Edge channel is used, matching all other repository browser suites;
an initial default Chromium diagnostic failed because that pinned browser binary
was absent, without installing anything. The succeeding 390px Edge probe passed
the exact helper, RPC denial, private-field/form absence and `noindex`; its
not-found screenshot was visually checked. All failed diagnostic and application
records remain separate, with process cleanup and exact fixture/job restoration
for `run-app05` retained.

`run-app06` completed all 24 prerequisite groups and the three non-email Auth
groups, including unchanged-token current-fact denials, session-local logout and
natural expiry against database UTC. Its parent remains failed: **booking API,
genuine public projection** raised a JSON parse error on the foreign-Origin
negative case. Middleware correctly returned HTTP 403, but its text response
preceded the booking handler's expected JSON `csrf` error. Three regression cases
reproduced the wrong content type before correction. Middleware now returns the
existing JSON error shape for booking APIs and receipt APIs while preserving the
403 rejection before body/Auth work and the existing Server Action text response.
All 23 affected middleware/route/receipt checks pass. No Origin/CSRF, booking,
receipt, concurrency or timeout assertion was weakened. This attempt's exact
scheduler and original fictional fixture restoration are retained.

`run-app07` passed the corrected first-party API error boundaries, then failed
**booking API, genuine customer books and owner sees** at the joined-read privacy
probe: HTTP 400 / `PGRST200`. The query incorrectly joined resource allocations
directly to appointment heads. Both the committed migration and live constraints
place them under immutable revisions. A read-only comparison reproduced the old
400 and returned 401 / `42501` with the correct, explicitly disambiguated nested
join. Only the query is corrected; the original 401/403/404 denial assertion and
all four actor cases remain unchanged. Failed evidence, exact scheduler restoration
and clean application completion are preserved.

`run-app08` verified all four corrected join denials and completed five booking
API groups, including customer-books/owner-sees, paging/role privacy, platform
blocks, observed concurrent global guards and post-wait authority restoration.
It failed **PostgREST actual read statement deadline**: the client received
503 / `PGRST002`, not the required `PT503 / temporarily_unavailable`. Provider
logs retain the preceding expected RPC `PT503` responses, followed by schema-cache
timeout and recovery. A separate single-fetch read-only probe reproduced this:
three successive approximately five-second RPC waits, one client invocation,
16,546 ms to `PGRST002`, and exact release of its owned relation lock. No client
retry was installed. The precise intermediary responsible for repeated dispatch
is not established. PostgREST 14.18 itself starts schema recovery for a 503
response ([upstream implementation](https://github.com/PostgREST/postgrest/blob/v14.18/src/PostgREST/App.hs#L128-L139)).
The original error and 4,200–8,500 ms acceptance bounds remain unchanged and this
gate remains **failed**, with the later API mutation-timeout tail unrun. No
supported scoped correction of the managed transport has been established.
Independent lanes continue under their existing selectors; this is not a full
application pass. Original scheduler definitions and app shutdown are verified.

`run-app09` passed all 31 Server Action forwarding groups, including the unchanged
30-second streaming deadline, with exact scheduler restoration and clean app exit.
`run-app10` then failed the booking browser's **staff booking settings main
landmark** assertion (`2 !== 1`). The retained screenshot/DOM shows the streamed
`Loading` fallback; the actual page uses one catalog shell. The accessibility
helper now waits for the visible page heading and exactly one main before measuring
all three widths. The landmark, contrast, name, focus, overflow and business
assertions are unchanged; the failed attempt and original screenshots remain.

`run-app29` passed owner resource/add-on/staff/service/publication forms and their
responsive checks, then failed the **Choose a time focus** assertion during real
navigation acceptance. A component regression reproduced focus remaining on the
document body after results committed. The wizard now focuses the results heading
in a React effect tied to the committed result instead of a zero-delay timer that
can run before its heading exists. The regression also repeats after invalidation;
booking rules and the browser's focus assertion remain unchanged.

`run-app30` passed the focus fix, real back/forward and persisted-pageshow
invalidation, and resource-capacity/privacy checks. It then timed out waiting for
the customer's terms checkbox. Its rendered DOM still contains the unsaved booking
contact form: the test's immediate `count()` after streamed navigation had skipped
profile setup. The browser now waits for the rendered service field and, for its
new profile-less fixture, requires the profile form to appear before completing it.
No customer verification, profile requirement or terms assertion is bypassed.

`run-app31` completed customer profile setup and reached the intentionally lost
booking-response retry. The next focus locator was ambiguous between the booking
warning and Next.js's route announcer. It now selects the alert within `main`,
retaining the same required focus and retry assertions. The failed attempt and
its exactly restored scheduler/app completion are retained.

`run-app32` passed that retry, genuine customer booking and owner visibility,
and owner restriction/removal. Its next foreign-actor privacy assertion had the
same page-alert/route-announcer ambiguity. Both exact denial-text assertions are
now scoped to `main`; actor access and privacy expectations are unchanged. The
failed record, screenshots, original job definitions and clean app shutdown remain
preserved. The failure stage now identifies foreign-actor history access directly.

`run-app33` passed ten browser groups through rescheduling/cancellation, immutable
history privacy, four browser timezones and abandoned-upload recovery. Uploading
the next receipt returned application HTTP 503. Provider evidence shows Storage
POST 200, finalizer HTTP 403 and SQLSTATE `42501`: **permission denied for function
service_text**. The receipt role updates appointment version/time, which also
evaluates the appointment text constraint. A rollback-only regression reproduces
the missing privilege and passes with the exact one-function grant to the existing
NOLOGIN receipt role; public API roles remain denied and original ACL/membership
snapshots restore exactly. Additive migration
`20261113014500_booking_receipt_constraint_permission.sql` preserves the original
20 applied files. Commit `f7fca283` contains the migration and focused regression;
CLI 2.110.0 dry-run selected exactly that new version, forward application passed,
and the positive/negative role checks pass against the applied state. Affected
live acceptance is continuing. No Docker reset or new hosted project is permitted;
the original 20-file fresh reconstruction and this additive migration's scoped
rollback/forward evidence must be distinguished from a fresh 21-file reset.

The API deadline orchestration now retains failures from both independent deadline
cases and still fails the parent lane when either original assertion fails. It also
checks atomic state after trigger removal and the existing exact-key recovery.
Neither timeout, expected error code nor business/concurrency assertion changes.

`run-app34` failed before reaching the corrected receipt step: closing the saved
revision had not removed its region within the assertion's five-second window.
The retained customer screenshot still shows the earlier revision and the exact
close href, with no browser/request/HTTP error. The browser now waits for the
destination URL without `revision` before the unchanged zero-region assertion,
for both customer and owner. This separates navigation completion from checking
the resulting view; no business timeout or history/privacy condition changes.

`run-app35` passed all twelve booking-browser groups with the corrective migration
applied, including exact lost-response retry, current/historical tenant privacy,
rescheduling/cancellation, private receipt upload, offline confirmation and full
refund. The unchanged automated checks passed at 320/390/1440 pixels and across
the four historical calendar timezones. Public 390px, customer 320px and owner
deposit-review 1440px screenshots were also inspected visually. Scheduler state
restored exactly, application shutdown completed and the parent exited 0.

Quality refresh 36 passed format, lint and typecheck, but its full unit run timed
out the first availability-focus test after five seconds (337 passed / 1 failed)
while other quality/browser processes were active. The failure log is retained;
the unchanged focus test then passed alone (17 component tests), and the full
idle refresh 38 passed 59 files / 340 tests. No test timeout or focus assertion
was increased. Refresh 38 also passes lint; its rebuilt application is the next
runtime input. The earlier failed refresh remains retained.

`run-app11` passed five dedicated receipt groups: transaction-isolation refusals,
invalid/oversized/content/CSRF cases, genuine PNG/JPEG/WebP/PDF replacements and
exact retries, cross-shop uploader quota, and ordinary raw Storage/table/RPC
denials. The signed-download role matrix then returned **401 / not_authorized**
instead of 303 for the TOTP reviewer. Provider logs show successful refresh and
Auth verification, but no subsequent receipt RPC. Middleware kept an empty retired
base cookie alongside refreshed chunks, and the strict booking parser rejected
the ambiguous layout. Two focused regressions reproduce this in both directions
(single cookie to chunks and chunks to single cookie). Middleware now deletes
retired request cookies when the SDK sets `maxAge: 0`, while preserving response
deletions, secure attributes, deadline guards and the strict parser. All 25 affected
middleware/route/receipt cases pass. The original five receipt passes are retained
as components of a failed parent; its later file/race/cleanup gates still require
a fresh run. All three scheduler jobs and owned app cleanup passed for this attempt.

`run-app36` passed the corrected TOTP download matrix, exact factor revocation,
observed independent replacement/confirmation races, dropped-response and
post-history rollback recovery, and actual expiry (eleven groups). It failed
fixture aging in **abandonment quota and recorded-orphan cleanup**, SQLSTATE
`23514`, constraint `booking_receipt_assets_check`. Three separate volatile
`clock_timestamp()` evaluations could make the intended 15-minute interval longer
by microseconds. Only this fixture now uses the statement's single timestamp for
all three values and asserts the exact interval/end equality. The unchanged
database constraint, 23h/25h cleanup boundaries, quota and ownership assertions
remain. Original failure/cleanup records are preserved and jobs restored exactly.

`run-app40` passed all fifteen dedicated receipt groups on the corrected build:
genuine file formats/size limits, actor and TOTP boundaries, independent replacement
and confirmation races, rollback/retry, real expiry, exact orphan cleanup, in-app
lease/retry/terminal failure and signed-URL expiration. The unchanged 500ms SQL
sink-timeout cases measured 532/533/534/535/532 ms. Cleanup reported no failures,
all three scheduler definitions restored exactly, application shutdown completed
and the parent exited 0. Earlier receipt failures remain failed and retained.

`run-app37` then failed opening saved revision 1: the expected historical region
was absent after five seconds. Its retained DOM still shows the current appointment
without a historical error, and the revision request returned HTTP 200 with no
browser, console or request errors. The browser now waits for the requested
`revision=1` URL before the unchanged saved-term assertions, matching the explicit
navigation wait already used when closing history. The failed parent, six completed
component groups, screenshots and exact scheduler restoration are preserved.
`run-app41` then passed all twelve groups on the latest build, including the
unchanged history/privacy and deposit flows. Its 320px saved-history screenshot
was inspected visually; all three scheduler definitions restored exactly and the
owned application stopped. No business deadline was changed.

`run-app38` passed 24 forwarding groups, then received HTTP 408 after 31,825 ms at
**caller cannot extend the 30-second streaming deadline**. The unchanged assertion
requires the application 413/503 response (or Next's empty masked response), with
29–34 seconds elapsed and no mutation. The harness HTTP server itself also had a
30-second request timeout. The exact Node 20 implementation maps this timeout to
408; an owned loopback reproduction demonstrates the transport/app deadline race.
Only the harness transport limit is moved to 40 seconds, outside the existing
35-second probe watchdog. The application's 30-second deadline, 29–34 second gate,
state-equality checks and accepted response codes are unchanged. The failed parent
and its exact scheduler restoration are preserved.

`run-app44` next returned Next's empty response after 19,523 ms, below the original
29-second lower bound. `run-app45` passed the 31 original groups but is qualified:
new sanitized diagnostics show `ERR_HTTP_REQUEST_TIMEOUT` on a forwarded socket
that had not reached the request handler, after 31,647 ms. Node's 15-second header
timer, checked periodically, could therefore either fail or incidentally satisfy
the elapsed-time assertion. This is not sufficient application deadline evidence.
Both original failures and the diagnostic pass remain retained.

Middleware now checks the body at the initial Server Action entry point before
Next opens its forwarding fetch. An otherwise unknown destination retains the
pinned Next default 1 MiB body ceiling; the actual booking worker keeps its
8/32 KiB limit. The existing inherited 30-second budget includes this first read.
Non-action legacy requests are unchanged. Both harness transport timers are
40 seconds, beyond the unchanged 35-second probe watchdog. Two focused regressions
failed before this correction and pass afterward; all 27 affected middleware,
route and receipt tests and all 342 unit tests pass. No business, race, response
code or elapsed-time assertion has been relaxed. Build 46 also passes.

`run-app46` then passed all 31 forwarding groups on that build under the unchanged
29–34 second deadline assertion. The stopped-runtime receipt contains zero
`ERR_HTTP_REQUEST_TIMEOUT` events, zero forwarding failures and no provider/socket
diagnostic codes. Its seven incomplete-body EOF events match the six 1.5-second
probes and the 30-second probe deliberately closed by the client after the response.
Unlike the qualified `run-app45`, no transport timer supplied the deadline result.
Scheduler restoration and owned application exit 0 passed.

`run-app47` failed saved-history opening again, this time at the explicit
45-second URL-navigation wait; the current appointment remained visible.
The original failure, six completed groups and exact scheduler restoration are
preserved. Diagnostic `run-app49` passed all twelve groups without a navigation
correction, establishing intermittency rather than resolving the prior failure.
The exact internal client-router cause is not established. Open/close saved-history
links now use native document navigation to the same revision URLs, and the browser
suite additionally requires actual successful document responses for customer
open/close and owner close. Existing authorization, immutable-term and current
management assertions remain unchanged. Unit refresh 50 passes all 342 tests,
lint and the production build. `run-app50` passes all twelve browser groups on
that build, including the three new document-response checks, original immutable
history/privacy assertions, receipt/refund flow and all responsive/accessibility
checks. Its parent exits 0, the app stops and scheduler definitions restore exactly.

A diagnostic runtime copy then failed `ENOSPC`. A no-copy probe established that
Node 20 supplies Windows extended-length paths to `fs.cp`, whereas the previous
relative-path filter assumed plain paths and copied `.next/cache`. Both paths
are now normalized before the existing exclusion. An actual temporary copy
regression proves runtime files retained and build cache/trace excluded. Exactly
five task-created copied cache directories (2,612,139,319 bytes) were removed
after process absence, absolute-path and reparse checks; their build IDs, runtime
files, failed evidence, original build cache and unrelated resources were retained.

The final-build receipt refresh, `run-app48`, passes all fifteen groups. Its
cleanup record has no primary or cleanup failure; the app stops and the exact
scheduler definitions are restored. This refresh supplements the earlier
`run-app40` result without replacing any failed evidence.

`run-app18` failed the hours API lane after six groups. During independent
subscription-anomaly checks, `change_owner_shop_closure` returned 403 / `PT403`
instead of the required 503 / `entitlement_unavailable`. Provider logs identify
`not_authorized` at `03:39:17.241Z`, coinciding with the owner fixture's 120-second
token expiry; its account and session remained valid. The independent anomaly
loop lacked a session refresh after the preceding long fault sequence. It now
refreshes the genuine fixture session before each anomaly, preserving assurance
and leaving explicit expiry, revocation, post-wait and concurrency checks intact.
The original failure and exact scheduler restoration are retained. Its regression
result is recorded in the lane table below. A services evidence label now says
preconfirmed fixture/password login explicitly; the earlier result's wording
never establishes signup or email delivery.

`run-app51` passes that corrected entitlement sequence and nine complete groups,
plus six observed pre-authorization barriers (ban, session, trial expiry,
membership, shop status and subscription). It then fails the independent
`lock_timeout` barrier with the sanitized `Admin acceptance: local HTTP request
failed` under a configured15-second watchdog while the original lock remains
held. The generic exception discards the original cause/phase, so watchdog
expiry is not independently established. Provider logs contain `temporarily_unavailable` at `03:50:51.876Z` and
`03:50:56.943Z`. This is consistent with the unresolved managed HTTP deadline
behavior, not proof of the intermediary responsible for repetition. The lane
remains failed, its dependent tail is unrun, and its app shutdown and exact
scheduler restoration pass. Neither the expected 503 error nor lock/statement
deadlines are relaxed; other independent lanes continue.

`run-app19` similarly exposed fixture-token expiry during the staff-schedules
fault sequence: six groups and thirteen injected fault responses completed,
then `mutate_owner_staff_schedule` returned 403 / `PT403` instead of the required
503 / `temporarily_unavailable`. The provider's `not_authorized` event at
`03:57:12.117Z` coincides with the owner session's 120-second token lifetime.
The existing refresh helper now runs before each independent fault command;
original rollback/error and explicit Auth-denial assertions are unchanged.
The failed attempt, app completion and exact scheduler restoration are retained.

`run-app52` passes the corrected fault sequence and nine groups, then fails the
final history audit (`2 !== 1`). The audit read all retained fixtures, including
six earlier SQL-created weekly chains whose first history version is 2; their
timestamps precede this API run. The corrected audit explicitly records every
shop created by this run and applies all original chain, current-state, actor,
tenant, receipt, audit and exact-microsecond assertions to those shops. A new
before/after hash comparison covers every earlier schedule, history, receipt and
related audit row, so retained evidence is neither erased nor normalized to fit
the current run. The original failed run and its exact cleanup remain retained.

`run-app53` passes all eleven executed staff-schedules groups, including complete
owned histories and exact preservation of earlier rows. Provider-dependent
signup/confirmation/recovery denials remain explicitly pending. Its parent exits
0, the application stops and all three scheduler definitions restore exactly.

The approval expires **2026-11-13 21:57:17 UTC**. Only `twfstqbwffpmdelckyvy`
is reusable within that window. No replacement project, extension, persistent
project mutation or Docker/WSL maintenance is authorized. Email delivery and
provider-dependent signup/confirmation/recovery acceptance remain pending.

## Requirement status

### Interrupted review diagnostic recovery, 2026-11-13

`run-app21` failed at `owner outcome isolation and reload`, assertion
`owner operations unavailable` (required HTTP 404). Both review decisions had
persisted exactly once. Its normal failed completion and exact scheduler
restoration are retained. The subsequent diagnostic `run-app54` was interrupted
after readiness passed; it has no diagnostic response, runner exit or completion
receipt. Session 40031 could not be reattached. At 10:17 UTC, current process and
listener inspection found no owned runner, app, automation browser or port 3000
listener. All eight original files were hashed before recovery.

The three scheduler jobs were still disabled. Their complete live definitions
matched the last completed `run-app21` baseline except for `active=false`.
Recovery restored only those active flags in a transaction and verified all
definitions exactly. This is a separately recorded recovery from the last
completed baseline, not a fabricated normal completion or an original baseline
receipt for the interrupted attempt. The original HTTP 404 assertion is retained
for `run-app55`; no HTTP 200 response qualifies as passing it.

`run-app55` completed with runner exit 1 at the same original assertion. Its
sanitized response record is exactly: path `/dashboard/bookings`, status 200,
not-found heading false, noindex true, form false. No HTML or session material
was retained. Normal app stop and exact restoration of this attempt's original
scheduler definitions passed; all twelve failed evidence files were hashed.

The build has no `/dashboard/bookings` route, so this two-segment path matches
the public shop route. That page awaits its menu before calling `notFound()`.
The root `app/loading.tsx` wrapped that work in a streaming Suspense boundary,
allowing the response status to commit first. The pinned framework implementation
and [Next.js 15 loading documentation](https://nextjs.org/docs/15/app/api-reference/file-conventions/loading)
explain that boundary. Removing the root loading file lets the availability
decision establish the status first. Existing form-specific pending feedback
remains. Strict document HTTP 404 is also restored in the unpublished-shop
regression helper; a not-found-looking HTTP 200 now fails it. Live verification
follows, with the original failed attempts unchanged.

Scheduler recovery evidence is now written before pausing any job, so an
interruption while waiting for a running job cannot lose its captured baseline.
The recovery regression asserts that this receipt precedes scheduler mutations.

The first post-correction launch, `run-app56`, exited 1 before application or
scheduler setup: source inventory raised `ENOENT` for the deliberately deleted
`app/loading.tsx`. Its empty attempt directory and wrapper intent/process/exit
receipts are preserved, with a separate sanitized bootstrap diagnosis. The
source snapshot now represents tracked deletions explicitly and rejects their
recreation, changed executable bytes or newly added executable inputs during a
lane. Build freshness also checks the parent directory timestamp for a deletion.
Thirty-four focused tests, lint and typecheck pass after this harness correction.

Production build 57, including type validation, and format checks pass. The full
unit run 56 retained one five-second availability-focus test timeout (341 passed,
one failed). Its unchanged focused suite passed 17 tests, followed by all 342
tests across 59 files with two Vitest workers. This bounds host test-worker load;
it changes no business/concurrency assertion or acceptance deadline. The added
source-snapshot regression is included in the later final full-suite refresh.

`run-app57` passes all five review-browser groups with the original HTTP 404
assertion unchanged. The same diagnostic now records status 404, noindex true,
form false and raw-response heading false (this flag does not claim a rendered
browser heading). Genuine approval/rejection, exact lost-response retry, owner
isolation, revocation and TOTP reauthentication pass. The runner exits 0, its app
stops normally, and its final three scheduler definitions equal its original
baseline exactly. The new pause-intent receipt is present before mutation.

`run-app42` then completes all 24 prerequisite groups, including both unpublished
shop URL variants with strict HTTP 404, rendered not-found/noindex, no form and
no private-field disclosure. Concurrent onboarding, current-authority checks,
genuine reviewer races, fault rollback and exact retained fixture restoration
pass. The lane is **partial solely for signup/email-confirmation delivery**;
runner exit 0, app stop and exact scheduler restoration do not close that gap.

### Service editor refresh boundary

`run-app22` failed in `keyboard create and responsive private service edit`.
The diagnostic `run-app62` narrowed it to
`lifecycle draft-loss confirmation preserves dismissed draft`: two preceding
groups passed, the service was committed at version 2, inactive, price 12.30,
with one activation control and no deactivation control. Both failed attempts
stopped their apps and restored their own scheduler baselines exactly.

The editor unlocked its old version as soon as the write response arrived,
before navigation/refresh supplied the committed version. That leaves a window
for a new draft to be replaced by the subsequent version-keyed remount. Two
focused regressions failed on this premature unlock before correction. Successful
writes now keep the old editor locked until the committed version mounts, and
existing-service writes refresh once instead of also replacing the same URL.
Definite rejection still unlocks; uncertain outcomes keep the exact frozen retry
payload. Both component regressions pass after correction. The original browser
draft-preservation assertion remains unchanged for the next live attempt.

Corrected `run-app63` completes nine browser groups, including that unchanged
draft-preservation assertion, responsive layouts, stale-version denial,
lost-response exact retry after expiry, archive confirmation, current-session
logout, independent-session survival and strict 404 responses. Only the
email-provider recovery-token selector case remains pending. Normal app stop
and exact scheduler restoration pass. Build 63, lint/type validation, formatting
and all 345 tests across 61 files pass with two Vitest workers.

`run-app23`, `run-app24` and `run-app25` pass the affected staff, hours and
staff-schedule browser lanes (4, 9 and 6 groups). `run-app26` and `run-app27`
complete 8 admin API and 4 admin browser groups; their email-dependent cases
remain explicitly pending.

`run-app28` then fails at **genuine deposit booking and isolated historical
clone**, SQLSTATE `42P08`: inconsistent types deduced for parameter `$2`.
The historical upload INSERT inferred that shared parameter as text for its
object key before assigning it to the UUID ID column. A rollback-only EXPLAIN
reproduces the original error and successfully plans the same statement with
an explicit first `$2::uuid` cast. No INSERT is executed by that diagnostic.
The failed attempt reached no scheduled-worker observations; its twelve files,
runner exit 1, clean app stop and exact scheduler restoration remain retained.
`run-app64` passes all four scheduled-worker groups after that one cast correction:
unattended deposit expiry and exact history/audit effects, separate upload expiry,
in-app delivery, and genuine rebooking with both released resources. The jobs'
definitions are unchanged, the runner exits 0 and the owned app stops normally.
The historical upload fixture reaches the end of its full 15-minute TTL naturally;
the suite does not wait all 15 minutes and writes no Storage bytes for that tuple.

The authorized independent read-only review found two evidence-guard defects:
the final database check omitted authenticator/PostgREST clients, and executable
source equality omitted the build input `tsconfig.json`. Both source corrections
and their follow-up review are complete. The final database guard records 21
metadata-only observations over at least 20 seconds, rejects non-idle states and
retains the actual observations before deletion. This establishes observed
quiescence, not a guarantee about an unknown future gateway retry. Source equality
now includes build/configuration inputs and Node pins; the focused suite passes
35 tests. Full quality64 passes 61 files / 346 tests, lint, typecheck and formatting.
The unchanged product inputs retain the successful build63 evidence.

An hours-history preflight counts six pre-existing weekly chains whose first
stored version does not start at zero. The suite's clean-target assumption was
therefore incompatible with this deliberately retained target. Every newly owned
shop now remains subject to the same complete history, receipt, audit, actor,
timestamp and current-state assertions; the complete pre-existing five hours
tables and related audit rows must independently remain hash-identical. No
historical fixture is deleted or repaired. The unchanged independent lock-timeout
case runs last, after a separate retained tail result, so an aborted request is
never followed by further acceptance. Its original response/watchdog/no-write
assertions remain required, and any failure still fails the whole hours lane.

`run-app65` completes 17 groups and 15 observed barriers, including the previously
unrun post-authorization races, start-crossing cases, both genuine JWT-expiry
orderings, history/receipt/audit checks and onboarding/TOTP regressions. All
pre-existing hours/history/mutation/audit rows are exactly preserved across 26
new owned shops; the retained before/after SHA-256 values match. Its independent
tail receipt deliberately still marks the final timeout case pending. That last
case then fails at **before_authorization / lock_timeout**, sanitized error
`Admin acceptance: local HTTP request failed`, under the unchanged 15-second
watchdog. No HTTP status/code is retained and no later acceptance is run. The
original exception, response phase and elapsed time were discarded; this does
not independently establish watchdog expiry.
The lane remains failed; the timeout case's complete no-write assertion is not
claimed passed. Its thirteen files, exit 1, clean app stop and exact scheduler
restoration remain preserved. Actual email cases are still pending.

`run-app43` completes all three genuine-session groups, with only confirmation
and recovery-email cases pending. The current build passes `run-app58` booking
browser (12 groups), `run-app59` action forwarding (31), `run-app60` private preview
browser (8), and all nine independent onboarding-browser groups in `run-app61`.
The preview's date-window-dependent literal fold retains its existing historical
mapping; booking58 separately renders literal spring/fold fixtures in four zones.
Fresh 320px saved-terms and 1440px owner-receipt screenshots were reviewed; the
owner's service-picker loading state at capture remains explicitly qualified.
Forwarding59 records no HTTP request-timeout event or forwarding failure; its
seven expected incomplete-stream EOF events include the original 30-second case.

`run-app39` retains **both** failed managed deadline gates. The read returns
503 / `PGRST002`, with the schema-cache retry message instead of the required
`PT503 / temporarily_unavailable`. The mutation then raises `TimeoutError`,
sanitized code `23`, under its unchanged **30-second** direct-fetch watchdog;
elapsed time was not retained. The separate35-second loopback helper is not on
this path. Six component groups pass, including complete observed state comparison and exact-key
recovery without a phantom receipt or allocation. Neither deadline assertion
passes; the whole lane remains failed. Its thirteen artifacts, exit 1, exact job
restoration and clean app stop are retained. No supported scoped managed-transport
correction is established, and no business timeout or response predicate changes.

The [managed deadline follow-up](MANAGED_HTTP_DEADLINES.md) corrects the earlier
35-second description and unproved hours-timeout attribution while preserving
the original closeout/DONE history. It separates request paths and provider
observations, proves a diagnostic-loss defect offline, and prepares a provider
support package and one unapproved hosted proposal. Abort does not establish
database rollback or exclude a delayed intermediary request; the passed booking
state comparisons remain point-in-time evidence. Actual email delivery, staging,
fresh21 reconstruction and all three managed failures remain pending/failed.
Read-only checks verify migration21 and its effective receipt grant remain absent
on protected persistent `jaqeqcybxbknzmnlvfhu`; no persistent write was performed.

All rows remain required; partial rows do not close the integrated milestone.
Historical local evidence is retained but is not relabelled as fresh hosted proof.

Earlier Node 24 `run-sql05` completed at `2026-11-12T23:28:07.537Z`, runner exit 0:
readiness, one repeated-fixture regression, ten catalog groups and fifty booking
SQL groups passed, including all sixty observed race cases and the complete
lifecycle/authority tail. Final scheduler definitions equal this attempt's
original definitions exactly and all three jobs are active. The maximum complete
calculation took 1,886 ms under the unchanged five-second SQL deadline; the
ordinary guard with 2,500 historical heads took 1,609 ms under ten seconds.
All 66 menu reads passed (maximum 1,205 ms). Earlier failed runs remain failed.

Fresh Node **20.20.2** `run-sql06` completes at `2026-11-13T12:08:28.163Z`,
exit 0: receipt privileges (1 group), fixture reuse (1), catalog (10) and booking
SQL (50), including all **60 observed race cases** and the complete lifecycle and
authority tail. Its exact original scheduler definitions are restored. Maximum
calculation is **811 ms** under the unchanged 5-second SQL deadline; the ordinary
guard with 2,500 historical heads is **1,604 ms** under 10 seconds. All 66 menu
reads pass, maximum **2,674 ms**. This supplies fresh supported-runtime evidence;
it does not relabel any older failure or the failed managed HTTP deadline gates.

| Contract | Existing executable evidence reused | Current hosted status |
| --- | --- | --- |
| C01 starting inputs | Git HEAD/index/worktree/remote, runner source hashes, dependency/config pins | Starting HEAD `9e3e2e3`; remote matched; pins preserved |
| C02 reconstruction | `hosted-booking-migrations.mjs`, catalog inventory, generated types | Fresh 20-file forward reconstruction + 4 rollback probes; additive 21st grant and fresh role/catalog checks pass. Exact type metadata qualification above; fresh 21-file reset remains unrun |
| C03 catalog/forms/history | `booking-catalog/database.mjs`, `booking/browser.mjs`, `booking-catalog/*.test.ts` | SQL06 catalog (10 groups) and browser58 forms/history pass |
| C04 explicit configuration/limits | `booking/database.mjs`, `menu-cases.mjs`, `bounds-cases.mjs`, catalog/browser suites | SQL06 full quantities/add-ons/configured-none, aggregate limits and paging pass; browser58 passes |
| C05 publication/eligibility | `booking/database.mjs`, `api.mjs`, `browser.mjs` | SQL06, API39 non-deadline groups and browser58 pass; strict unavailable-page404 passes review57/prerequisites42 |
| C06 sessions/current authority | `booking/auth-cases.mjs`, `authority-cases.mjs`, `admin/acceptance.mjs`, affected API regressions | Genuine Auth43/admin26/27/review57 and SQL06 authority components pass; actual signup/confirmation/recovery-email cases pending |
| C07 privacy/tenant/role/Realtime | `booking/read-scope-cases.mjs`, `api.mjs`, catalog/API/receipt-isolation suites | SQL06 raw/helper/Realtime and tenant denials, API39 and browser58 privacy components pass; receipt refresh listed below |
| C08 intervals/clock/timezones | `calculator-cases.mjs`, `database.mjs`, `calendar-host-timezone/acceptance.mjs`, preview/browser | SQL06 literal UTC/half-open/full-resource calculations and browser58 four-zone fixtures pass. Hosted readiness is bounded, not Windows/WSL clock certification |
| C09 gaps/folds/day bounds | calculator/database/calendar and `browser-calendar.mjs` | SQL06 and browser58 literal gap/fold/23–25h cases pass; preview60 retains its date-window-dependent historical fold qualification |
| C10 empty-slot races | `booking/races.mjs` observable independent-connection barriers | SQL06 full 60-case race matrix passes with unchanged simultaneous connections/barriers |
| C11 schedule/catalog/block races | `races.mjs`, `calculator-cases.mjs`, `authority-cases.mjs` | SQL06 writer/block/retained-move races and API39 genuine global-guard cases pass |
| C12 post-wait authority/timeouts | `authority-cases.mjs`, `races.mjs`, services/hours/schedules API regressions | SQL06 authority/lock/deadlock and hours65 post-point cases pass; booking39 read/mutation and hours65 HTTP deadline gates **fail** |
| C13 exact replay/rollback | `database.mjs`, `revision-cases.mjs`, `action-forwarding.mjs`, API/browser/receipt races | SQL06, forwarding59, browser58 and API39 complete rollback/same-key recovery components pass; HTTP deadline outcomes remain failed |
| C14 customer books/owner sees/lifecycle | `lifecycle-cases.mjs`, `booking/api.mjs`, `booking/browser.mjs` | SQL06 and genuine API/browser58 creation, owner visibility, moves, cancellation and retained terms pass; preconfirmed setup never proves signup or staging |
| C15 deposit lifecycle/expiry | `lifecycle-cases.mjs`, `races.mjs`, `receipts.mjs`, `scheduler.mjs` | SQL06 both expiry/confirmation orders and refund/lifecycle tail pass; browser58 and unattended scheduler64 pass |
| C16 genuine files/isolation/cleanup | `receipts.mjs`, `receipt-isolation-cases.mjs`, `receipt-race-cases.mjs`, route unit tests | Fresh receipt69 passes all 15 groups, including actual files, actor/TOTP denials, replacement races, retries, TTL and exact orphan cleanup |
| C17 notifications/retry/jobs | database atomic-effects checks, `notification-job-cases.mjs`, `scheduler.mjs`, browser notifications | SQL06 atomic intents and scheduler64 pass; all three jobs succeed at least twice. In-app sink only; no real email delivery |
| C18 input/load bounds | `load-cases.mjs`, `bounds-cases.mjs`, route/middleware tests | SQL06 maximum 811 ms < 5 s, historical guard 1,604 ms < 10 s, 66 menu reads maximum 2,674 ms; forwarding59 passes 31 groups. Managed HTTP deadlines remain failed |
| C19 real browsers/accessibility | booking/action-forwarding/browser-calendar suites, 320/390/1440 layouts | Browser58 passes 12 groups, forwarding59 passes 31; affected current browser lanes pass independent cases, with responsive/focus/contrast assertions and qualified screenshot review |
| C20 affected regressions | lane map below | Five input-dependent lanes refreshed in66–70; schedule-sql15/staff-schedules53 have qualified input reuse. Hours65 remains failed; email-only account lane pending provider |
| C21 quality/review | format/lint/typecheck/Vitest/build, focused independent review | 61 files / 346 tests; final 35 focused, lint/typecheck/format pass; applicable build63 passes. Independent source, applicability, final ledger and cleanup review completed; Git verification remains separate below |
| C22 owned cleanup/preservation | exact hosted reference, provider receipts, owned runtime IPC/identity and final deletion | Completed: retained hashes, 21 idle-backend observations, no owned commands/listener/browser, exact temporary deletion and protected-project presence; see final cleanup record below |

C02 uses a new hosted database and forward-only reconstruction instead of a local
Docker reset. C22 replaces Docker resource enumeration with exact hosted project
and owned Windows process identities. These are explicit hosted adaptations under
the user's architecture decision; original local evidence and blockers remain.

| Application lane | Original test module | Email qualification |
| --- | --- | --- |
| prerequisites | `booking/prerequisite-regressions.mjs`: onboarding + shop-review API | Signup/confirmation setup explicitly pending |
| auth | `booking/auth-cases.mjs` | Confirmation-only and recovery-token cases pending; other denials retained |
| booking-api | `booking/api.mjs` | Genuine preconfirmed fixture sessions |
| action-forwarding | `booking/action-forwarding.mjs` | Real browser/Server Action requests |
| booking-browser | `booking/browser.mjs` | Customer booking/owner management, not signup acceptance |
| receipts | `booking/receipts.mjs` | Genuine sessions and private Storage |
| calendar | `calendar-host-timezone/acceptance.mjs` | No email dependency |
| preview-api / preview-browser | `availability/api.mjs`, `browser.mjs` | Only recovery-token subcase pending |
| schedule-sql | `owner-staff-schedules/acceptance.mjs` | SQL predicate fixtures, not genuine Auth proof |
| services-api / staff-api / hours-api / staff-schedules-api | matching existing API modules | Confirmation/recovery subcases pending; ban/logout/authority/races retained |
| onboarding-browser | `e2e/onboarding.mjs` | Actual password login/wizard; signup/confirmation pending |
| review-browser | `shop-review/browser.mjs` | Genuine TOTP reviewer and owner sessions |
| services-browser | `services/browser.mjs` | Recovery-token selector subcase pending |
| staff-browser / hours-browser / staff-schedules-browser | matching existing browser modules | Genuine sessions; original product assertions |
| admin-api / admin-browser | `admin/acceptance.mjs`, `browser.mjs` | Recovery subcases pending; independent MFA boundaries retained |
| scheduler | `booking/scheduler.mjs` | Actual scheduled jobs, separately from manual worker assertions |
| account-email-browser | `e2e/account.mjs` | Unrun: signup/confirmation/recovery requires provider |

## B1–B10 component evidence

These rows map the unchanged approved product rules to executable evidence.
They do not turn the integrated milestone green: C12's managed HTTP deadline
gates fail, actual email delivery is pending, and fresh 21-file reconstruction
and staging remain unrun.

| Approved rule | Current evidence | Qualification |
| --- | --- | --- |
| B1 resources | SQL06 catalog/configuration, full-interval allocations and observed conflicts; browser58 resource forms | Exclusive units and original quantity/capacity assertions unchanged |
| B2 add-ons | SQL06 compatibility, quantities, aggregate price/duration bounds and immutable revisions; browser58 current/saved terms | No extra quantities or independent add-on resources introduced |
| B3 publication | SQL06 eligibility; API39 minimal public projection; review57/prerequisites42 strict unavailable-page HTTP404; browser58 publication | Private active state never publishes; API39 remains failed overall |
| B4 customers/blocks | SQL06 contact, block, rolling-limit and exact-retry cases; genuine auth43/API39/browser58 authority components | Preconfirmed fixtures and current-email checks do not prove signup/confirmation delivery |
| B5 time/entitlement | SQL06 notice/grid/horizon/Any-staff/post-expiry cases; calendar70 and browser58 literal UTC/zone evidence | Managed HTTP failures remain separate; no host clock repair is claimed |
| B6 existing commitments | SQL06 writer/held-allocation races and retained snapshots; independent hours65 authority/history cases | Hours65's terminal HTTP timeout/no-write gate remains failed/unproved |
| B7 transitions | SQL06 lifecycle/revision/authority tail and browser58 customer/owner transitions | Recorded customer agreement, current quote and immutable revisions; no automatic repricing |
| B8 offline deposits | SQL06 confirmation/expiry orders/refund tail; browser58 receipt/refund flow; scheduler64 real expiry/rebooking | Fictional offline-funds records, not online payment processing; historical expiry fixtures are labelled |
| B9 stale configuration | SQL06 fingerprint/current-value races and exact replay; browser58 stale-review/revision checks | Quotes remain advisory; no reservation or guaranteed old price |
| B10 receipts/notifications | Fresh receipt69 (15 groups), SQL06 atomic intent and scheduler64 (4 groups) | Genuine private files/access/TTL/races and in-app sink pass; real email delivery remains pending |

## Final regression selection and applicability

Fresh refreshes66–70 complete preview API (15 groups), service API (14), staff API
(8), receipts (15) and calendar (3). The first three remain partial solely for
their explicitly pending email-dependent cases. Calendar70 completes at
`2026-11-13T12:28:52.181Z`: four Node hosts, four SQL session zones and genuine
future closure/time-off forms agree on literal UTC, explicit folds, rejected gaps,
23/25-hour days, stored labels and unchanged history. Narrow Paris-closure and
New-York-time-off screenshots were inspected. These are future helper/form cases;
browser58's separate historical rendering does not claim a historical booking.

Two earlier lanes have complete retained input manifests for their called scope:

- `run-app15` schedule SQL: three-module called/imported closure, unchanged
  migration/library/configuration inputs; entry SHA-256
  `4025ece1927fc9cbbbf67bbe70e95f04a9ed4e1eabd7054067167f1adb97580d`.
- `run-app53` staff-schedules API: fifteen called/imported modules plus calendar
  probe/policy inputs, unchanged migration/library/configuration inputs; entry
  SHA-256 `b1d5b9de9e38bcd48cee9e969259d88710f4df255f3f5ce5ac25a44002ef4ab9`.
  Its transitive public-boundary helper changed, but only a side-effect-free
  assertion used by an uninvoked review-suite function is affected. The complete
  transitive graph is therefore **not** described as byte-identical.

Both records include all 21 migrations, 79 library files, ten configuration/
type/pin inputs and three hosted adapters. Their complete manifests are retained
privately. Older calendar12/preview13/services16/staff17/receipts48 passes remain
historical because earlier imported helper bytes could not be established; the
five fresh lanes above replace them. Across all 76 recorded source snapshots,
`tsconfig.json`, both Node pins and both Supabase configurations match current
bytes. This reconciles the old predicate omission without claiming that the old
guard checked those paths during execution.

There are three additional applicability qualifications. Hours-browser24 calls
only `hoursModules()` from the later-changed hours API module. Its retained
continuation patch changes the other API entry point and import aliases, not
the `let loaded` / `hoursModules` block; that block matches HEAD with SHA-256
`a91e541856da9cf47bf6b1547ccb7d2fc632f1b265283252e8e1289949f26170` (UTF-8 LF),
and both dynamically loaded calendar/policy inputs match the attempt. The full
hours API module is not byte-identical. Prerequisites42 and review57 precede
the unrelated service-editor correction; their called modules and applicable
product boundaries are unchanged. Other selected lanes' entry modules and
applicable product inputs were checked by the independent reviewer; the
staff23/staff-schedules25/admin26/admin27 static import graphs are unchanged.

The user-authorized read-only reviewer recommends closing only ISS-005's stated
concurrency criterion, ISS-006's executable DST/UTC criterion and ISS-007's public
slot/privacy criterion. Their dated dispositions retain historical failures and
the unresolved ERP/clock incidents. ISS-025 and wider release gates stay open.

## Final lane results

Counts are completed assertion groups, not individual cases. A failed lane
remains failed even when earlier component groups passed. Partial lanes below
retain explicit email-dependent cases; preconfirmed fixture setup is not delivery.

| Lane | Attempt | Status | Passed component groups | Runtime |
| --- | --- | --- | ---: | --- |
| receipt-privileges | `run-sql06` | passed | 1 | `v20.20.2` |
| fixture-reuse | `run-sql06` | passed | 1 | `v20.20.2` |
| catalog | `run-sql06` | passed | 10 | `v20.20.2` |
| booking-sql | `run-sql06` | passed | 50 | `v20.20.2` |
| prerequisites | `run-app42` | partial | 24 | `v20.20.2` |
| auth | `run-app43` | partial | 3 | `v20.20.2` |
| booking-api | `run-app39` | failed | 6 | `v20.20.2` |
| action-forwarding | `run-app59` | passed | 31 | `v20.20.2` |
| booking-browser | `run-app58` | passed | 12 | `v20.20.2` |
| receipts | `run-app69` | passed | 15 | `v20.20.2` |
| calendar | `run-app70` | passed | 3 | `v20.20.2` |
| preview-api | `run-app66` | partial | 15 | `v20.20.2` |
| preview-browser | `run-app60` | passed | 8 | `v20.20.2` |
| schedule-sql | `run-app15` | passed | 3 | `v20.20.2` |
| services-api | `run-app67` | partial | 14 | `v20.20.2` |
| staff-api | `run-app68` | partial | 8 | `v20.20.2` |
| hours-api | `run-app65` | failed | 17 | `v20.20.2` |
| staff-schedules-api | `run-app53` | partial | 11 | `v20.20.2` |
| onboarding-browser | `run-app61` | partial | 9 | `v20.20.2` |
| review-browser | `run-app57` | passed | 5 | `v20.20.2` |
| services-browser | `run-app63` | partial | 9 | `v20.20.2` |
| staff-browser | `run-app23` | passed | 4 | `v20.20.2` |
| hours-browser | `run-app24` | passed | 9 | `v20.20.2` |
| staff-schedules-browser | `run-app25` | passed | 6 | `v20.20.2` |
| admin-api | `run-app26` | partial | 8 | `v20.20.2` |
| admin-browser | `run-app27` | partial | 4 | `v20.20.2` |
| scheduler | `run-app64` | passed | 4 | `v20.20.2` |
| account-email-browser | — | Pending email provider | 0 | — |

Every listed completed attempt has its normal parent completion and owned
application stop receipt. The separately interrupted app02/app54 and bootstrap
app56 retain their distinct recovery/unknown-exit qualifications above.

The 28 required lanes comprise 15 passed, 10 partial, two failed and one unrun
email lane. Every selected completed attempt has a normal parent completion,
owned application stop and exact restoration of its own three scheduler
definitions. Failed booking39 and hours65 remain failed despite their passed
components. Separate interrupted/bootstrap recovery qualifications are unchanged.

## Final cleanup and checkpoint boundary

The final database check completed at `2026-11-13T12:33:18.446Z`. All three job
definitions match the restored baseline exactly and are active. Twenty-one
metadata-only samples from `2026-11-13T12:32:57.590Z` through
`2026-11-13T12:33:18.416Z` found only idle relevant client backends,
including authenticator/PostgREST and the owned session pooler. No query text,
tokens or session settings were collected. This is observed quiescence, not a
promise that an unknown future managed retry could never occur.

The final Windows identity check at `2026-11-13T12:45:14.8053983Z` found no owned
runner/helper/application, no loopback listener on port 3000 and no automation
browser. Recorded PIDs were checked against current identities; no process was
terminated. Before deletion, `2096` sanitized evidence files were hashed and
`741` previously preserved failure artifacts were reverified. The original
app54 interruption remains unknown-exit, and app56 remains a bootstrap failure;
neither is rewritten as a normal successful completion.

The retention guard itself first stopped with `KeyError: sha256` on app01's
older `files` hash-map format, then at migrate01's `applicationStopped` assertion.
Both failed helper versions and sanitized receipts are preserved. All nine app01
hashes match. The exact migration-only attempt retains its original failed type
assertion, false application-stop flag and absence of app/scheduler records;
normal application/SQL attempts still require stopped applications. The corrected
complete rehash passes before any DELETE intent is issued.

The one-use guarded DELETE for **`twfstqbwffpmdelckyvy`** completed at
`2026-11-13T12:45:42.104729+00:00`, before the fixed `2026-11-13T21:57:17.158537Z` deadline.
The immediate post-DELETE inventory still listed the target; that original
observation is preserved. A read-only Supabase connector inventory subsequently
confirmed absence at `2026-11-13 12:46:54 UTC` without repeating DELETE.
That final provider inventory confirms temporary-project absence and
**`jaqeqcybxbknzmnlvfhu`** still present. Only that exact temporary project was
deleted. Sanitized results and private operational receipts remain locally
under ignored `.supabase/hosted-booking-20261112-01`; no credentials, fixtures,
receipt files, session artifacts or screenshots belong in Git.

The user-authorized independent reviewer completed the source, applicability,
retention, cleanup and final documentation review. It independently rehashed all
2,096 retained files with zero mismatches and verified the unchanged 100,929-byte
`DONE.md` history prefix. Its findings and follow-up corrections are retained.

The source/documentation checkpoint is explicitly partial. Booking39 and hours65
remain failed, actual email delivery is pending, and fresh 21-file reconstruction,
staging, production and wider release checks remain unrun. No replacement project,
authorization extension, Docker/WSL maintenance, domain purchase, Vercel setup
or public launch occurred. The already-authorized private `origin/main` commit/
push is verified separately after this documentation freeze, with exact candidate
and staged blobs, full reachable-history/candidate secret and artifact checks,
and final remote HEAD verification; the report does not preclaim publication.

The subsequent [diagnostic-only proposal](MANAGED_HTTP_DEADLINES.md) preserves
this entire lane ledger and all three failures. It separates fresh21/types/
privileges/read observations from uncertain-mutation recovery, and proposes one
selected booking mutation last with no fault removal/recovery on that target.
Provider drain remains necessary for terminal no-write acceptance, not for the
independent diagnostics. This adapter has only offline evidence; the subsequent
approved attempt below adds no hosted pass, persistent migration or delivery/
staging acceptance.

## Subsequent diagnostic attempt — stopped before workload

The user approved the reviewed f14dc7d proposal for one Micro project in eu-west-1,
USD1 including usage/tax, three hours of work and deletion within four hours.
Only `exzmfarjmputmkgazqbl` was created. Its provisioner exited1 with sanitized
`KeyError` during receipt normalization; the actual missing field was not retained.
Read-only reconciliation found the unique new project without replaying creation.
The provider timestamp15:59:01Z preceded approval16:13:38Z and POST16:26:38Z.
The frozen authorization predicate `approvedAt <= createdAt` rejected those real
timestamps (`ERR_ASSERTION`) in an offline invocation. The full runner never ran;
no timestamps or guard were changed.

Fresh21 reconstruction, generated types, target privileges, readiness/read and
selected mutation diagnostics are all **unrun**. No fault or fixture was installed,
no scheduler was paused, and no recovery or terminal no-write acceptance occurred.
The original lane ledger and three failed gates above remain unchanged.

The independently reviewed creation-receipt cleanup acquired the exclusive
disposal-only ownership latch and retained sanitized evidence before one DELETE.
Deletion and protected-project health were verified at2026-11-13T16:32:11Z, before
the conservative provider-timestamp-based19:59:01Z deadline. A separate provider
inventory also confirmed absence. Protected `jaqeqcybxbknzmnlvfhu` still has20
migrations, no migration21 or receipt-role validator EXECUTE grant, and no
persistent changes. New ignored evidence is in
`.supabase/managed-http-live-20261113-01/`; prior retained evidence is unchanged.
The approval is consumed; no replacement, extension, Docker/WSL maintenance or
deployment followed. See the [detailed outcome and unsent provider questions](MANAGED_HTTP_DEADLINES.md).

The later [offline setup correction](HOSTED_PROJECT_SETUP.md) reproduces the
documented POST/GET schema mismatch and prepares direct-request ownership without
using cross-system timestamp order as proof. It preserves this entire ledger,
including all three failed managed gates and the unrun diagnostic workload.
The existing local frontend was started for user inspection using unchanged hosted
configuration; no forms, fixtures, migrations or hosted settings were changed by
the agent. Local setup tests do not add a hosted acceptance pass.

## Offline coordinator continuation from 901e413

The [complete executable coordinator](HOSTED_DIAGNOSTIC_COORDINATOR.md) now
connects reviewed v2 creation and setup to the diagnostic runner/disposer in the
same process, with offline lifecycle regressions and independent review. This
changes setup/tooling only. The lane ledger and all three historical HTTP failures
remain unchanged; fresh21/types/privileges and read/mutation provider verification
require a newly approved project. Email delivery and staging remain pending.

## Approved 1a21647 coordinator execution - partial verification and cleanup

The [execution closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md) records one newly
approved Micro target, fresh reconstruction of all 21 committed migrations,
generated schema-type equality (separate PostgREST metadata qualification),
receipt-role privileges and hosted readiness passed. The first ordinary owner
shop creation then returned HTTP 503/PT503 in 1,509.9998 ms. Its sanitized first
failure is retained; both read and selected booking diagnostics were unrun.
No fault or selected booking mutation was installed/dispatched. Scheduler jobs
remained paused until exact-project disposal, not restored. The coordinator exited
2 with runnerFailed=true and acceptance incomplete. Evidence preceded one DELETE;
absence was verified at2026-11-13T21:18:07.874Z within the conservative deadline,
and the protected project remained healthy. All owned commands exited and the
user preview stays running. The one-project approval is consumed. This adds
source-bound reconstruction/privilege evidence, not an HTTP lane pass or milestone
completion. All three historical failures, terminal no-write/recovery, email
delivery and staging remain open. No persistent migration was applied.

## Offline correction after the 1a21647 fixture closeout

The [fixture setup review](HOSTED_FIXTURE_SETUP.md) corrects the missing fictional
geography installation and exercises the actual coordinator/genuine helpers with
inert boundaries through read/final mutation preparation. Live verification of
this correction is pending. All21 migration, generated-type and receipt-privilege
inputs are unchanged: their successful isolated evidence remains historical and
source-applicable, while any future target must rerun those gates and readiness.
The original lane ledger, three managed failures and separate fixture503 remain
unchanged; actual email delivery and staging are still pending.

## Approved369d7a3 diagnostic closeout

Fresh 21/types/privileges/readiness and corrected genuine fixture setup passed on
the single owned target. Both intended diagnostics ran: read 503/PGRST002 in
16,260.0482ms (generic ERR_ASSERTION; individual predicate not retained), then one
booking mutation with TimeoutError/code 23/no HTTP response in 30,005.0324ms. Both
response assertions failed. No business/HTTP assertion was weakened. The mutation
outcome remains uncertain; fault and scheduler protection stayed until disposal.
No recovery/terminal no-write/hours65 acceptance occurred. Exact target absence
was verified 22:13:18.904Z within the conservative deadline after evidence retention;
protected project and preview were preserved. This approval is consumed. The
historical lane ledger and failures remain; email delivery/staging are pending.
See the [detailed closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md).
