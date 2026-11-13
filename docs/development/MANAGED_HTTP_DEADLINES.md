# Managed HTTP deadline investigation and verification proposal

Status: offline diagnostics improved; **all three hosted failures remain open**.
No product, SQL, dependency, watchdog, error-contract, authorization, retry or
concurrency rule changes. This is a review package, not provisioning approval or
a claim that the integrated booking milestone passes.

## Starting state and preservation

On 2026-11-13, local `main` and remote `main` both resolved to
`90782157cfb18a67b8114cf7994b9c5cbdced3cf`, with a clean worktree/index. Remote:
`https://github.com/Maw3ady/maw3ady.git`, using the verified Maw3ady credential
context. No owned acceptance process or port-3000 listener was active. All 2,096
files in the previous retention manifest were rehashed successfully. The original
closeout and failure receipts remain immutable under
`.supabase/hosted-booking-20261112-01/`; new local evidence is under
`.supabase/managed-http-deadlines-20261113-01/` and is excluded from Git.

The previous temporary project `twfstqbwffpmdelckyvy` was deleted. Its former
approval cannot authorize a replacement. No project was created or modified in
this investigation, and Docker/WSL maintenance was not resumed.

Read-only provider verification of protected `jaqeqcybxbknzmnlvfhu` found exactly
20 migration records, latest `20261102172647`. Migration `20261113014500` is
**absent**. Effective EXECUTE on
`maw3ady_private.service_text(text,integer,integer)` is false for
`maw3ady_booking_receipt`, `anon` and `authenticated`. Thus the receipt-role grant
verified on the deleted temporary project is **not deployed to the persistent
project**. Applying it there is outside this task; no write was made.

## Three separate failures

| Case | Established facts | Not established |
| --- | --- | --- |
| booking39 read | Stage `PostgREST actual read statement deadline`; HTTP503/PGRST002. `ERR_ASSERTION`: schema-cache retry message differs from required `temporarily_unavailable`. Required PT503 behavior and 4,200–8,500ms window remain unchanged. | Which intermediary reissued work or substituted the client-visible response; elapsed time for this specific failed case was not retained. |
| booking39 mutation | Stage `PostgREST actual mutation deadline and atomic rollback`; `TimeoutError`, code23. Direct native POST has a configured **30,000ms** watchdog. The receipt does not record elapsed time. | Managed request/backend attempt count, cancellation propagation, and actual ten-second statement-deadline behavior for this request. |
| hours65 | `before_authorization / lock_timeout`; a blocked backend was positively observed. Generic `Admin acceptance: local HTTP request failed` under the configured **15,000ms** watchdog. Seventeen groups and fifteen barriers had passed. | Whether headers, body consumption, JSON parsing, network failure or timeout caused the generic error; actual elapsed time; terminal complete no-write predicate. |

The old closeout's booking35-second claim referred to the wrong helper. The
35-second fetch in `tests/booking/api.mjs` serves loopback Next requests; these
two deadline cases call `g.call` in `genuine-fixtures.mjs`, whose exact app39
source hash matches checkpoint 907 and uses 30 seconds. Likewise, hours65's
generic exception does not independently prove watchdog expiry. Current trackers
correct those descriptions; original receipts and DONE history are preserved.

Booking39 subsequently compared all ten appointment/allocation/deposit/history/
receipt/audit/notification relations with the pre-injection state, then explicitly
recovered with the same key and `replayed=false`. Those observed comparisons
remain passed components. They do not prove that no delayed intermediary request
could arrive after injection removal. Neither failed deadline becomes passed.
Hours65's terminal no-write comparison did not execute and remains pending.

## Request paths and provider observations

- Booking39: `booking/api.mjs` → `genuine-fixtures.mjs::call` → native POST fetch
  to `/rest/v1/rpc/bookable_availability` or `/booking_command`. The hosted fetch
  guard validates destination and dispatches once; it adds no retries.
- Hours65: `owner-hours/api.mjs::save` → `admin/acceptance.mjs::rpc/request` →
  `hostedRequest` → native POST to `/rest/v1/rpc/replace_owner_shop_hours`.
  No Next route or Supabase SDK retry builder participates in these calls.
- Product booking RPCs independently use native POST in `lib/booking/rpc.ts`.
  Unknown provider/transport outcomes retain mutation uncertainty. Product hours
  actions use the request-scoped Auth client and installed PostgREST builder;
  unknown outcomes retain the frozen exact retry. Those are distinct paths.
- Installed postgrest-js 2.109.0 retries GET/HEAD/OPTIONS for 503/520 or eligible
  network failures, with at most three retries. POST RPCs are excluded. Its stale
  nearby comment mentioning only 520 is not the actual status constant.

The separate retained `timeout-probe.json` targets
`public_shop_booking_profile`, not booking39's availability RPC. It records one
client fetch, repeated RPC query starts approximately five seconds apart, and
HTTP503/PGRST002 after **16,545.6284ms**, with the gate released afterward. Its
request ID is `01a1d266-44cd-7066-87e2-c57bfa0fc6b4`; UTC window
`2026-11-13T00:54:39.685Z`–`00:54:56.995Z`. Its `schema_query` classifier stayed
false; this probe alone does not identify a schema-cache query.

Separately retained **app08** provider logs record PT503 responses around
00:49:10/15/20Z, schema-cache query cancellation 57014 around 00:49:18Z, PGRST002
responses, then cache recovery around 00:49:21Z. These are not direct logs of
app39 or hours65. The earlier report's hours51 provider observations also cannot
be transferred to hours65 as request-correlated proof.

[Upstream PostgREST 14.18](https://github.com/PostgREST/postgrest/blob/v14.18/src/PostgREST/App.hs)
launches its recovery worker for an HTTP503 while a cache exists and adds a retry
hint; an empty cache produces PGRST002. This supports a recovery hypothesis for
the read evidence. It does not prove the hosted binary is identical, identify
the component repeating RPC execution, or explain either mutation failure.
The [error reference](https://docs.postgrest.org/en/v14/references/errors.html)
distinguishes PGRST errors from database SQLSTATE errors. No correction may
substitute PGRST002 for the required PT503 assertion.

The SQL still specifies five-second lock/read limits and ten-second mutation
execution limits. SQL06's lock-timeout success is not proof that the managed
ten-second statement timeout fired. PostgREST timeout hoisting, gateway retries
and client-to-backend cancellation remain separate questions requiring fresh
correlated evidence. A client abort does not establish database rollback.

## Supported correction and offline evidence

An offline reproduction loads the exact checkpoint 907 admin fixture source and
injects header, body and JSON failures. All three dispatch once, discard the
original cause and retain zero request events. This demonstrates a diagnostic
defect, not the cause of the historical hours failure.

`tests/http/observed-json.mjs` now records only UTC start, monotonic elapsed and
header timing, phase, HTTP status, bounded error codes, UUID-shaped provider
request ID, allowlisted exception name/code and abort-signal classification.
`dispatchCalls=1` counts the helper's invocation, not gateway/backend executions.
It never stores a body, cookie, token, URL, arbitrary message or stack. Existing
admin generic errors, empty-body behavior, genuine JSON rejection, original
exceptions and the 15s/30s watchdogs remain unchanged. Booking failure records
separately retain gate timing and only a correlated request observation, or null.

Offline tests cover delayed503/PT503 and503/PGRST002, abort before headers and
during body consumption, malformed/empty JSON, diagnostic redaction, and one
installed PostgREST POST dispatch for 503/520/network/abort/malformed outcomes.
Product transport tests preserve uncertain errors and exact explicit recovery.
A loopback receiver deliberately commits its modeled state/history/audit/receipt
after client abort: this demonstrates why abort cannot prove rollback; it is
**not a PostgreSQL atomicity or managed cancellation test**. UI tests retain the
same frozen payload/key and perform no automatic retry.

The first focused run retained six test-setup failures (61 passes): constructing
the complete Supabase client initialized unrelated Realtime without WebSocket
support inside Vitest. The corrected test directly exercises the installed
PostgREST HTTP builder; no dependency or product behavior changed. Focused02
passes eight files / 67 tests. Full `vitest run --maxWorkers=2`, the established
checkpoint setting, passes **62 files / 363 tests**. Lint, typecheck, repository
plus changed-file formatting and a fresh production build pass. Two full runs
with default worker scheduling each retain one existing 5,000ms availability
focus timeout and 362 passes; that scheduling sensitivity is unresolved, not
silently relabelled. No assertion, watchdog or business-race concurrency changed.

Independent read-only review corrected stale diagnostic stage/request attribution
and identified the missing provider-drain adapter prerequisite in the proposal.
Both corrections are reflected here. No product/SQL root-cause correction was
established. The candidate manifest pins 392 non-Markdown inputs, including all
21 migrations and unchanged hosted Auth configuration; canonical Git blob IDs
are separate from raw Windows worktree hashes. Future byte changes require a new
manifest, never silent normalization.

## Provider-support package — review only, not sent

Provide the three-case table, exact request paths, upstream-version qualification,
single-fetch probe window/request ID, selected sanitized code/status/timing
observations, and candidate fingerprint. Exclude credentials, cookies, JWTs,
request bodies, HTML, personal data, full SQL text and database dumps.

Ask the provider to establish independently:

1. Which gateway/PostgREST component executed the read RPC repeatedly for the
   one probe request; whether503/Retry-After causes POST redispatch; the exact
   policy, maximum attempts and relevant supported configuration.
2. Whether PT503 invokes connection/cache recovery in the managed14.18 build and
   why the original error did not reach this client before PGRST002.
3. Which request/role/function statement limits are active for each RPC and
   how client disconnects propagate to active queries and queued attempts.
4. How to obtain request-correlated attempt and completion metadata without
   payload/credential logging, including a bounded way to establish backend drain.

Do not request a relaxed error contract, larger timer or automatic mutation
retry. No supported product/SQL fix is established; review this package before
authorizing the hosted proposal below. Sending it requires explicit permission.

## One proposed hosted verification run — approval required

**Authorization requested, not granted:** one new disposable **Micro** project in
the existing organization `uvgllpppsdewybxirula`, region `eu-west-1`, named
`maw3ady-http-deadlines-20261113`. Never recreate the deleted reference or target
`jaqeqcybxbknzmnlvfhu`. No plan upgrade, paid add-on, domain, deployment or SMTP
configuration. The current guard intentionally only accepts the deleted project;
it must not be used to contact a new one through an override.

Candidate inputs are the commit containing this proposal and
[MANAGED_HTTP_CANDIDATE.json](MANAGED_HTTP_CANDIDATE.json): acceptance-input
fingerprint, exact changed-input hashes, all 21 ordered migration hashes, generated
types and lockfile hash. Unchanged files resolve from full checkpoint 907 above.
Use Node 20.20.2, the installed lockfile, Supabase CLI 2.110.0, genuine fictional
preconfirmed password/TOTP sessions, UTC storage/Asia-Beirut business time, and
loopback application only. Record actual PostgreSQL/PostgREST/Auth versions and
effective request limits; version drift is evidence, never silently substituted.

**Stop before approval/provisioning:** this is a bounded proposal, not an
execution-ready candidate. First establish provider-supported request correlation
and completion/drain semantics. Then prepare, offline-test and independently
review a narrow observation/drain/stop adapter wired into the actual failed lanes,
and freeze a revised candidate. The current booking harness removes the delay
trigger and attempts exact-key recovery after a failed deadline; it cannot
enforce the stronger drain prerequisite below. No such adapter is prepared or
approved here. If the provider cannot establish the required semantics, retain
this support package and do not provision or repeat acceptance. These missing
inputs cannot be silently filled during a paid run.

The additional target-binding follow-up is an explicit reviewed change to
the guard's exact isolated reference/name and matching offline fixtures, using
the single creation receipt and new four-hour expiry. Keep the persistent deny,
organization/region/TLS/credential fingerprints and operation restrictions intact.
Re-run target checks and retain the exact binding diff/new full input manifest
before any database/application traffic. This future binding is **not prepared
or approved now**, and the current candidate is not represented as runnable
against an unspecified project. Any other code correction requires a new review
and revised candidate, not an acceptance rerun hidden within this proposal.

One pass, in order:

1. Verify approval, exact Git/manifest hashes, private repository controls,
   current organization pricing, target identity and cleanup clock. Create once;
   retain the intent/receipt before proceeding. Do not retry an uncertain create.
2. Reconstruct **all 21 migrations from empty application state**, in order.
   Record versions/checksums and clean reconstruction result; no seed/reset or
   persistent-project write. Generate hosted types and compare application SQL
   types, separately identifying only the established PostgREST metadata field
   difference. Execute positive/negative receipt-role, anon/authenticated and
   RLS/privilege checks; verify migration 21's effective grant, not just its row.
3. Run readiness, fixture-reuse, catalog and full booking SQL regressions,
   including all 60 original independent-connection races, timezone/DST/overlap,
   blocked actors, resources, state/history/audit/receipts and SQL deadlines.
4. Before either lane starts, arm the reviewed adapter. For each injection, snapshot the original complete relevant state first.
   Observe backend identity/query-start/wait-state metadata at at most four
   samples/second, at most 60 seconds/case, and provider metadata at most once/case
   for its UTC window. Correlate gateway attempts if the provider supports it.
   Do not print SQL text, claims or bodies. Capture effective deadlines before
   dispatch, helper dispatches, response status/code/request ID/phase and timing.
   Stop independent work after an uncertain mutation. Client abort is no drain
   proof. Establish termination of all correlated attempts before removing the
   injection/releasing guards and checking every required state/history/audit/
   receipt row. If queued/later attempts cannot be excluded within the observation
   bound, record drain/no-write as **unproved**, retain evidence and clean up;
   do not attempt recovery or further acceptance on that target. If drain is
   established, verify the original no-write predicate, then explicitly recover
   the exact key/payload and verify one atomic effect/history/audit/receipt.
5. With the controls above active inside each injection, execute the **complete booking-api and hours-api lanes once**, with all original
   business/concurrency/response/timing assertions. Retain each of the three
   failure cases independently; no broad rerun if one fails. Preserve the original
   read 4,200–8,500ms, mutation 9,000–14,000ms and required 503/temporarily_unavailable
   checks, plus the configured client 30s/15s watchdogs.
6. Only if those gates pass, execute affected genuine-fixture regressions:
   prerequisites/auth non-email cases; services/staff/staff-schedules/preview API;
   booking browser, action forwarding, receipts, calendar and scheduler; plus the
   owner-hours, services, staff, staff-schedules, onboarding and review browser
   lanes using the shared fixture helper. Email-dependent cases stay pending.
   Keep every original barrier and compare prior fixture rows after each lane.
7. Restore the exact scheduler baseline and stop only owned runtimes. Save
   sanitized source-bound results, first failures, completion receipts, no-write/
   drain qualifications and SHA256 inventory **before deletion**, then delete
   exactly the newly approved reference once. Reconcile uncertain deletion with
   read-only inventory; verify absence and protected-project presence/health.

Budget estimate: Micro is currently
[$0.01344/hour](https://supabase.com/docs/guides/platform/manage-your-usage/compute);
rounding to five billed hours gives **$0.0672 compute**. Proposed total incremental
spending ceiling: **$1**, subject to a fresh preflight estimate including any
metered usage/tax; no assumption that credits remain available. Limit temporary
data to 1 GiB, Storage to 100 MiB, egress to 1 GiB and retained diagnostics to 20 MiB.
Compute is not protected by the provider spend cap. Abort provisioning if the
current estimate exceeds the ceiling; do not change the plan or size.

Proposed approval must be used by **2026-11-15T18:00:00Z**. For creation time `T`,
write an immutable deadline **T + 4 hours**, never later than
**2026-11-15T22:00:00Z**. Stop starting tests at T + 3 hours; retain sanitized results
by T + 3h20m, initiate cleanup/deletion by T + 3h30m and verify by T + 3h45m. The final
15minutes are reserved for read-only reconciliation/escalation, not more tests.
No extension or replacement is authorized by elapsed time or incomplete tests.
Preserve sanitized local results after deletion; private credentials remain
outside Git. Interruption requires a checkpoint with active process identities,
last exact stage, retained results, hard deadline and cleanup obligation.

## Applicability and remaining acceptance

Product app/lib/components, migrations, generated types and dependencies are
unchanged. Prior SQL06, browser58, forwarding59, receipts69, scheduler64 and
calendar70 results remain historical evidence for those exact product inputs.
They do not prove the new fixture diagnostics ran on a provider, fresh 21-file
reconstruction, managed cancellation, later provider versions or the three failed
gates. The shared admin/genuine helpers changed, so their hosted invocation paths
require the fresh cases above rather than being called newly verified.

Actual email delivery, fresh 21 reconstruction/types/privileges, all three managed
deadline outcomes, hours terminal no-write, staging and the integrated milestone
remain incomplete. The persistent receipt grant remains unapplied. No new hosted
run or support message was executed. The prior 15 passed/10 partial/2 failed/1
unrun lane ledger is retained as historical evidence, not a new all-pass result.
