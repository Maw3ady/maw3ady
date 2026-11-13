# Managed HTTP deadline investigation and verification proposal

Status: the latest approved 369d7a3 execution passed fresh 21-migration/types/
privilege/readiness checks and corrected genuine fixture setup. Both intended
HTTP diagnostics ran and failed: read 503/PGRST002 at 16.260s and mutation
TimeoutError/code 23/no response at 30.005s. Fault protection stayed until verified
within-deadline disposal. See the [execution closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md#approved-execution-at-369d7a3---both-diagnostics-failed-disposal-verified).
**All three historical hosted failures remain open**. The earlier f14dc7d setup
failure and consumed approval remain recorded below.
No product/SQL fix is established. Original database/client deadlines, error
contracts, authorization, exact retries, atomicity and concurrency assertions
remain unchanged. The one-project authorization was consumed; no replacement or
extension is authorized, and the integrated booking milestone is incomplete.

## Approved execution outcome, 2026-11-13

This section records the consumed f14dc7d attempt. The later offline setup work
preserves its original receipts and outcomes. It demonstrates a POST/GET schema
mismatch without inventing the historical missing field, and prepares a versioned
direct-request ownership proof rather than treating cross-system timestamps as
causal ordering. No new hosted verification follows from those local corrections.

The user approved the exact proposal/manifest at
`f14dc7dceef974d5fa1c18c2b526d3b8f0e11dc0`, one Micro project in `eu-west-1`, up to
USD1 including tax/usage, three hours of test work and deletion within four hours.
Local/remote hashes, all398 input hashes, current pricing and inactive owned
commands were verified before one creation request. Protected-project inventory
contained only `jaqeqcybxbknzmnlvfhu`. The frozen adapter was not changed.

| Stage | Actual outcome |
| --- | --- |
| Create request | One POST intent at `2026-11-13T16:26:38.160176Z`. The provisioning helper exited1 at16:26:44 with sanitized `KeyError` during receipt normalization. The missing field and original response body were not retained; do not invent them. No POST retry occurred. |
| Read-only reconciliation | Exactly one new reference, `exzmfarjmputmkgazqbl`, matched name `maw3ady-http-diagnostic-20261113`, organization and region. It was absent from the earlier inventory. Management readback confirmed Micro at$0.01344/hour and PostgreSQL17.11.0.019. |
| Authorization precondition | Provider `created_at=2026-11-13T15:59:01.257026Z` predates recorded approval `16:13:38.791287Z` and the creation POST. The unchanged guard requires `approvedAt <= createdAt`; an offline evaluation using these real timestamps and inert credentials rejected with `ERR_ASSERTION`. The complete runner was never launched. |
| Workload | Unrun: fresh21 reconstruction, generated types, receipt privileges, readiness, genuine fixtures, read diagnostic and selected booking mutation. No application schema, Auth configuration, test fault or scheduler pause was installed. Hours65 remains excluded. |
| Cleanup | Reviewed creation-receipt-only cleanup acquired the same exclusive per-target latch in disposal-only mode, retained sanitized evidence, then issued exactly one DELETE. Success at16:32:10.495520Z; absence and protected health verified at16:32:11.372923Z and independently through the connector. |

The provider timestamp was preserved, not replaced with local request time.
Conservative deadlines were derived from it: work cutoff18:59:01Z and hard
deletion deadline19:59:01Z. No approval was backdated and no guard, business
assertion, timer or retry rule was relaxed. The timestamp discrepancy is observed;
preallocation, clock skew or another explanation is **not established**. It has
no demonstrated causal connection to the three historical HTTP failures.

Before creation, independent review and offline checks closed cleanup gaps for
preparation failure before database credentials exist and for competing target
claims. The reviewed operational cleanup needs only the creation receipt,
approval and Management credential; it cannot take over a runner-owned/partial
claim. It records owned command completion/absence, exact identity, retained
hashes and a one-use DELETE intent. Reconciliation never replays DELETE. Its
source and original create failure are retained under ignored
`.supabase/managed-http-live-20261113-01/`; private credentials are separate from
sanitized evidence. The frozen adapter's disposal constructor also enforces the
timestamp relation, so it was not bypassed with fabricated database credentials.
No database session or business mutation was attempted on the temporary target.

Price recheck: provider quote$10/month, Micro$0.01344/hour, usage/tax reserve
included in a conservative$0.94 budget envelope below the authorized$1. This was
not a provider-enforced cap. Only Micro compute was selected; no add-ons, Auth
users or Storage objects were created by this attempt. The final invoiced charge
was not returned and is not claimed. Deletion ended the resource lifetime well
inside the approved bounds.

Fresh read-only protected-project checks before and after cleanup both return20
migrations, latest20261102172647, migration21 absent and receipt-role validator
EXECUTE false. Inventory identity/version/health is unchanged; no protected write
was issued. Prior failure artifacts and earlier passed components remain intact.
Email delivery and staging are pending.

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
that preceding offline investigation, and Docker/WSL maintenance was not resumed.

The diagnostic-only follow-up starts from freshly verified full local/remote
`1b25610e5165141b5d7d0938607320556992522f`, with a clean index/worktree and no owned
acceptance process or application listener. All 2,096 original retained files
and the previous follow-up's 84 retained files still match their hashes. New
evidence belongs to `.supabase/managed-http-diagnostic-20261113-01/`; neither
historical evidence directory is rewritten.

Read-only provider verification on 2026-11-13 in the preceding checkpoint of
protected `jaqeqcybxbknzmnlvfhu` found exactly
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

The previous independent review identified a valid provider-drain concern before
fault removal, exact-key recovery or terminal no-write acceptance. Its blanket
stop before independent reconstruction/diagnostics is superseded by this narrower
path. No provider-drain capability is required to reconstruct an independent
fresh database, compare generated types, verify receipt-role privileges or collect
bounded read observations. Provider answers remain necessary before designing a
safe recovery/terminal-acceptance run on an uncertain mutation target.

## Executable diagnostic-only path

`scripts/test-hosted-diagnostic.mjs` is a separate entry point. It never imports
or invokes the full booking/hours API lanes, their automatic fault removal,
exact-key recovery, cancellation or later browser/receipt/scheduler acceptance.
The legacy full-acceptance runner still accepts only its deleted exact target;
this proposal does not make that runner usable on a replacement.

The diagnostic guard requires a new explicit approval and a creation receipt,
matching project/organization/region/nonce, credential fingerprints, verified TLS,
fixed expiry and exact candidate fingerprint. It denies both the protected and
deleted references. There is no environment-variable target override. A durable
exclusive registry under `.supabase/managed-diagnostic-targets/<ref>.jsonl` consumes
the target before workload starts. Another process, nonce or output directory
cannot start a second attempt, including after a truncated receipt. Disposal is
the only supported re-entry.

The selected mutation is **booking_command**, using the original request/actor
scoped, committed receipt-insert trigger with `pg_sleep(12)`. This fault survives
client/runner shutdown. Retaining it avoids removing the injected condition while
later managed attempts might exist; the delay itself is not a guarantee of no
writes if effective database deadlines fail. Every dispatch is terminal, even if
its response satisfies the original predicate. Before dispatch the adapter
flushes an intent receipt. After settlement it quarantines the target before any
further database/HTTP work. It never drops the trigger, retries the mutation,
compares terminal state or recovers the key. Only local evidence, connection
closure and exact-project disposal follow.

An observer reads only backend PID, state, wait fields and query age, at most four
samples/second, 140 samples, 20 rows/sample. Its own SQL has a one-second statement
limit and 1.5-second client bound. The selected request retains its original
30-second fetch signal. Diagnostic SQL has a separate 180-second client
orchestration bound; that is not a database timeout or rollback certificate. No
SQL/query text, HTTP body, credential, cookie, token or arbitrary exception
message is logged. Correlated helper metadata retains status/code, request ID,
UTC start, phase and elapsed time. Idle snapshots, a settled promise, client
abort, closing a connection and elapsed time are **never backend-drain proof**.

The three known booking jobs are paused with their exact baseline retained before
the genuine fixture/read lane. They remain paused until disposal on this path;
completion records explicitly say **not restored**. Unrelated jobs are not
changed. Historical normal-run restoration requirements/results remain intact.
The default scheduler helper still restores the exact baseline; only this
explicit disposable diagnostic branch retains the pause. A crash can leave an
unknown pause state; do not claim restoration from process absence.

The real lane and control are exercised offline with inert transports/database
doubles. Tests cover unchanged response/timing boundaries; expected PT503 and
unexpected responses; timeout/abort/malformed results; an eventual modeled commit
after abort; evidence-write failure; actual trigger commit with no DROP/recovery;
positive-read failure before mutation; quarantined SQL/HTTP denial; failed-connect
closure; scheduler restoration versus retained pause; one-use re-entry denial;
changed retention/identity/live-owner rejection; child spawn/PID/settlement and
interrupted-command reconciliation; unstarted disposal without workload; and uncertain DELETE with
read-only reconciliation rather than a repeated DELETE. These tests do not prove
provider cancellation, PostgreSQL rollback or any hosted gate.

Current follow-up validation:18 explicit offline adapter scenarios;4 focused files/
31 tests;63 files/364 tests with the established `--maxWorkers=2`; lint, typecheck,
baseline plus changed-input formatting and production build pass. Independent
read-only review closed child-process ownership, unstarted cleanup and completion
receipt findings. The frozen manifest pins398 non-Markdown inputs,11 changed
executable inputs and21 unchanged migrations; fingerprint
`a6495a1afe500ebb73cc7dc47fd9185b9be40b495ad6eeecc7c544ae7c1cf8d6`.
The initial retention-helper `KeyError: files` (old manifest uses `evidenceSha256`)
is retained; the corrected verification rehashed both historical sets unchanged.
The preceding checkpoint's failed/default-worker runs remain historical failures.
Those local checks added no live diagnostic, reconstruction, delivery or staging
result. The later approved attempt above stopped before the database workload.

## Provider-support package ? ready for user review, not sent

Attach the three-case table and request paths above, the separately attributed
single-fetch probe window/request ID, selected sanitized status/code/timing
observations and the candidate manifest. Preserve the distinction between app08
logs, the separate public-profile probe, booking39 and hours65. No common cause
is established. Exclude credentials, cookies, JWTs, request bodies, HTML,
personal data, full SQL text and database dumps.

Questions for Supabase support:

Separately from the three HTTP failures, clarify the creation metadata in the
approved attempt above: the project was absent from inventory at16:16:22 UTC,
the single create POST began at16:26:38, and GET returned
`created_at=2026-11-13T15:59:01.257026Z`. Which timestamps identify allocation,
assignment to this organization, API creation and the start of billable usage?
What request-correlated evidence can explain this ordering? Clock skew,
preallocation and the actual missing create-response field are not established.
This observation does not establish a common cause for the HTTP failures.

1. For request `01a1d266-44cd-7066-87e2-c57bfa0fc6b4` during
   `2026-11-13T00:54:39.685Z`?`00:54:56.995Z`, what gateway/PostgREST/database
   attempt chain explains one native POST dispatch and repeated RPC query starts?
   Which component, if any, redispatches POST after PT503/HTTP503, Retry-After,
   upstream disconnect or cache recovery? Specify conditions, maximum attempts,
   queue/backoff bounds and whether all attempts share a request identifier.
2. Does the actual managed build initiate cache/connection recovery for PT503?
   Can a successful recovery or failed schema query replace the original response
   with PGRST002? Identify exact managed versions/configuration and distinguish
   recovery queries from re-execution of the original RPC. Upstream14.18 behavior
   is a hypothesis source, not proof of the deployed path.
3. For each of `bookable_availability`, `booking_command` and
   `replace_owner_shop_hours`, how are authenticator/anon/authenticated and
   function-local statement/lock limits applied or hoisted? What are the effective
   deadlines at each individual managed attempt's execution start? Do retries get
   a fresh timer, and can schema-cache queries inherit or collide with those
   limits? Catalog `proconfig`/role settings alone are not effective-request proof.
4. What bounded, payload-free metadata can correlate client request, gateway
   attempts and backend transactions to their terminal commit/rollback/cancel
   outcomes? How does a client disconnect propagate to active and queued work?
   Which authoritative event establishes that no queued/later redispatch can
   occur before fault removal and exact-key recovery? Absence from a sampled
   `pg_stat_activity` view is insufficient. If no such supported guarantee exists,
   say so; the diagnostic target will be disposed without recovery/no-write claims.

No request is made to relax errors/timers, enable automatic mutation retries or
change product behavior. This package is ready for the user to send. The agent
has not sent it and will not do so without explicit instruction.

## Approved diagnostic scope — authorization consumed

One new disposable **Micro** project in organization `uvgllpppsdewybxirula`, region
`eu-west-1`, named `maw3ady-http-diagnostic-20261113`. It must be a newly returned
reference, never `twfstqbwffpmdelckyvy` or `jaqeqcybxbknzmnlvfhu`. No plan upgrade,
add-on, SMTP/domain/Vercel/public deployment or persistent-project write. The user
approved this scope at commit f14dc7d; the single creation and verified deletion
above consumed that approval. The retained plan below is historical scope, not
permission for another project. Retain creation intent/result once; never retry
an uncertain create.

The consumed attempt's exact inputs are the reviewed commit f14dc7d named above and
its [historical manifest](https://github.com/Maw3ady/maw3ady/blob/f14dc7dceef974d5fa1c18c2b526d3b8f0e11dc0/docs/development/MANAGED_HTTP_CANDIDATE.json).
The current candidate file instead pins the later offline setup correction and
grants no execution approval. The historical manifest lists changed
executable inputs, all21 ordered migrations, generated types and dependency
hashes; remaining inputs resolve from full checkpoint1b25610 above. Its aggregate
fingerprint uses exact raw Windows bytes; canonical Git blobs are listed separately.
Freeze/review a new manifest if any candidate input byte changes. Use Node20.20.2,
installed lockfile, CLI2.110.0, genuine fictional preconfirmed password/TOTP accounts,
UTC storage/Asia-Beirut business time. No Next app/browser is started for this
small diagnostic. The original proposal called `supabase/hosted-config.toml` an
Auth input; it is the migration CLI configuration. Before creation, the intended
Auth setup was traced to the prior reviewed provisioner and approved fixture
requirements, including120-second tokens and TOTP. No Auth PATCH or configuration
ran in this attempt; no email-delivery acceptance is implied.
Retain actual PostgreSQL/PostgREST/Auth
versions when available, without inventing a managed binary version from SDK
metadata. The adapter requires PostgreSQL17 and fresh ACTIVE_HEALTHY attestation.

The following explicit JSON inputs are kept outside Git, in a separate ignored
authorization directory. No credential file goes inside the evidence directory.

| Input | Required binding |
| --- | --- |
| Approval | `purpose=maw3ady-managed-http-diagnostic`, `approved=true` only after user approval, exact name/org/region above, `selectedMutation=booking-command`, `maximumCostUsd=1`, `quotedMonthlyComputeUsd=10`, `disposeAfterAttempt=true`, manifest fingerprint,48-hex nonce, approvedAt and createBy. |
| Creation manifest | Existing version1 manifest shape: purpose `maw3ady-hosted-booking-acceptance`, approved fresh-project identity, matching nonce/name/org/region, exact returned ref/createdAt, expiresAt=T+4h, operations `[migrate,fixtures,application,storage-cleanup]`, key/CA SHA256 and exact session database host/user. The dedicated entry point uses only its diagnostic subset. |
| Project credentials | Exact `apiUrl`, modern publishable/secret keys, session `databaseUrl` and official `databaseCa`. TLS verification remains enabled; transaction pooling is forbidden. |
| Management credential | `accessToken`, in memory only for pinned CLI type generation and ownership-verified disposal. No inherited credential discovery. |
| Fresh attestation | Management readback `id`, `name`, `organization_id`, `region`, `created_at`, `status=ACTIVE_HEALTHY`, `databaseVersion=17.x`, `checkedAt` within5 minutes. Compare the readback to the immutable creation receipt before invocation. |
| Evidence directory | A new absolute path under this checkout's ignored `.supabase/`; no symlink, preexisting output or reused target. |

Executable command (paths stand for those exact retained inputs):

```powershell
& $node20 --experimental-websocket scripts/test-hosted-diagnostic.mjs run $approval $creation $projectCredentials $managementCredential $attestation $newEvidenceDirectory
```

The prepared path expected creation metadata to satisfy the frozen guard; that
expectation was not met. No code edit or override was made. Approval bound the
frozen candidate, whose runner rejects changed inputs. The authorized sequence
was one pass, in this order:

1. Verify explicit approval, exact candidate/local/remote source, current pricing,
   creation receipt and cleanup clock. Creation/initial configuration/readback
   must complete before workload. No provider-drain prerequisite applies here.
2. Reconstruct all **21 migrations from empty application state**, retaining
   original ordered bytes/versions and rollback probes. Generate types and compare
   them with only the already documented provider metadata difference. Run the
   existing positive/negative receipt-role/anon/authenticated privilege probe,
   including migration21's effective grant. Stop on an independent-check failure;
   retain results and dispose without entering the diagnostic lane.
3. Run the bounded hosted readiness check; pause the exact jobs and prepare genuine
   fixtures. Read configured role/function deadlines (explicitly not proof of
   effective per-request limits). Execute one original availability read-deadline
   diagnostic: lock barrier within4 seconds, HTTP503/temporarily_unavailable,
   null details/hint,4,200 <= elapsed <8,500ms. Record failure faithfully, release
   only this read's owned lock and await its one HTTP promise. This read-only lock
   release does not authorize removing a mutation fault or claiming backend drain.
4. Perform one ordinary positive availability preflight with a genuine refreshed
   customer session. This is a new read, not replay/recovery of the failed read or
   drain proof. If it fails, stop before mutation and dispose. Otherwise capture
   hashes/counts of the original ten-relation pre-state and commit the original
   request-scoped fault. Dispatch **one booking mutation last**, with its unchanged
   30-second signal and original9,000 <= elapsed <14,000ms/HTTP503/error predicate.
5. Retain response predicate and bounded observations independently of acceptance.
   Regardless of its result, quarantine immediately; no trigger removal, terminal
   state comparison, exact-key recovery, cancellation, second mutation or dependent
   acceptance. Close owned SQL handles, retain sanitized source-bound evidence and
   hashes, then dispose of the exact target. A response pass is not a gate pass.

**This target cannot investigate all three failures.** Hours65 is deliberately
unselected and never dispatched. The complete booking lane's terminal no-write,
exact-key recovery, remaining business cases and its final acceptance remain
unrun; the full hours lane,60-race SQL suite, browser/forwarding/receipt/calendar
regressions and scheduler restoration/execution acceptance also remain unrun in
this diagnostic proposal. They retain their original requirements for a later
separately approved acceptance run. An early independent/readiness/preflight
failure may prevent even the selected booking mutation. No broad rerun is promised.

### Price, deadline and disposal

A fresh provider `get_cost` read on2026-11-13 quotes **$10/month** for a project.
The current Micro rate is
[$0.01344/hour](https://supabase.com/docs/guides/platform/manage-your-usage/compute),
rounded up for partial hours; budgeting five billed hours for the four-hour
lifetime is **$0.0672 compute**. Proposed total incremental cap: **$1**, subject to
rechecking metered usage/tax before creation, without assuming available credits.
If the then-current total estimate exceeds$1 or requires a larger plan/size, do
not create. The provider spend cap does not cap compute. Limit fixtures to1GiB,
Storage100MiB, egress1GiB and retained diagnostics20MiB; this path uploads no receipts.
These usage limits are planning bounds, not an API-enforced billing guarantee.

Approval is usable for creation only by **2026-11-15T18:00:00Z**. At creation `T`,
write the immutable hard deadline **T+4h**, never later than2026-11-15T22:00:00Z.
The guard refuses new workload atT+3h; retention is due byT+3h20m, deletion starts
byT+3h30m, absence verification byT+3h45m. Cleanup starts immediately when the
attempt ends or fails, not when the deadline approaches. Reserve the final15m
for read-only reconciliation/escalation. No extension or replacement is implicit.

Before DELETE the adapter checks target/nonce/output against its durable claim,
creation manifest, retained hashes and owned-connection completion. It rereads
Management inventory, matches ref/name/org/region/createdAt and verifies the
protected project is present. It flushes a one-use DELETE intent before sending
exactly one DELETE for that ref. It then verifies absence and protected-project
presence. An uncertain DELETE or still-present target permits only GET
reconciliation, never a replay. Cleanup failure is pending cleanup, not success;
escalate immediately with the exact reference/deadline and retained intent.
A provider outage can prevent timely deletion; the cap is not a promise of an
external billing stop without verified disposal.

After interruption, first reconcile the owner PID and actual commands; do not
kill unrelated processes or relaunch work. The migrator durably records child
spawn intent, PID and settlement for every CLI/git child. Once the recorded
owner is absent, use the same command/inputs with mode `dispose`. It requires each
child to have a settlement receipt or an absent PID before sealing available
evidence and performing disposal/reconciliation. A live/reused PID, partial
command record or spawn intent without a PID/settlement blocks cleanup and needs
explicit process reconciliation. Parent absence alone cannot certify child exit;
even all owned commands stopped cannot establish backend drain.

A source/attestation rejection **before the target claim** can use mode
`dispose-unstarted` with the same approval/creation inputs. This consumes the same
exclusive target latch, records source capture as unavailable when necessary,
and permits only disposal. It cannot replace an existing/partial claim or race
an active claimed runner. A crash between claim and evidence writes, missing
required evidence or tampering fails closed: preserve every partial file and
manually reconcile ownership/commands for cleanup; never forge a completion
receipt. These explicit failure paths may need operator reconciliation before
the paid deadline, so inspect failures immediately. Keep sanitized results after
deletion and secrets out of Git. Normal run completion uses exit2 to distinguish
partial diagnostics from all-pass acceptance; adapter/cleanup errors use exit1.
`runnerFailed`, read/mutation response assertions and retained socket failures
are reported separately. Disposal-only success is not an acceptance result.

## Applicability and remaining acceptance

Product app/lib/components, migrations, types, dependencies and the configured
hosted Auth inputs are unchanged from checkpoint1b25610. Historical SQL06,
browser58, forwarding59, receipts69, scheduler64 and calendar70 evidence remains
applicable to those exact product inputs, with all original qualifications.
It does not verify this new orchestration, a fresh21 reconstruction, provider
versions/cancellation or the three failed gates. Sharing the original deadline
predicate keeps identical boundaries; no old failed receipt becomes a pass.
New offline tests validate the changed guard/scheduler/cleanup and actual-lane
ordering. Fresh hosted invocation of this adapter is still unexecuted.

Actual email delivery, staging, all three managed failures, terminal no-write
and full exact-key recovery acceptance remain pending/failed as recorded. The
persistent migration21 and receipt-role grant were again verified absent by
read-only checks before and after the approved attempt; no persistent write
occurred. The original15passed/10partial/2failed/1unrun lane ledger remains
historical. No provider message, spend extension or public deployment occurred.
The single approved project was created and deleted; no replacement is authorized.

## Later 1a21647 execution: separate fixture failure

The [coordinator closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md) records fresh 21-file
reconstruction/types and receipt privileges now passed on the frozen inputs,
followed by `submit_shop_application` HTTP 503/PT503 in 1,509.9998 ms during genuine
fixture setup. Both selected HTTP diagnostic gates were unrun; no booking fault
or terminal mutation occurred. This is not a reproduction or resolution of any
of the three failures above. Source inspection identifies an omitted fictional
catalog prerequisite; the [offline correction](HOSTED_FIXTURE_SETUP.md) now
adds the guarded bootstrap and real-path ordering regression. Live verification
is pending, with no automatic hosted retry. A live branch explanation was not retained.

The sanitized support evidence additionally retains the ordinary-creation request
ID `01a1d6c6-4f55-738f-8a48-2fb4f00b6c67` at `2026-11-13T21:18:03.109Z` and the
new direct-created project's earlier provider timestamp. Keep the existing
request-redispatch, effective-deadline and correlated-completion questions
separate from this fixture prerequisite. The support package is not sent.

## Fresh 369d7a3 evidence for the unsent provider-support package

The [approved closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md) adds fresh evidence from
owned/deleted project `hhjeosqdzumxekiyvdit` after all 21 migrations, qualified types,
privileges, readiness and corrected genuine fixtures passed. Both assertions failed:

- Read `POST /rest/v1/rpc/bookable_availability`, 2026-11-13T22:12:27.935Z,
  request ID `01a1d6f8-208c-75e6-a91f-e32c5b0ddb83`: one client dispatch,
  complete503/PGRST002 response in 16,260.0482ms, no abort. Retained ERR_ASSERTION
  does not name the individual barrier/response/timing predicate. Duration exceeds
  the unchanged 8,500ms upper bound independently of that missing detail.
- Final `POST /rest/v1/rpc/booking_command`,22:12:45.604Z: one client dispatch,
  no HTTP status/request ID; headers wait aborted at 30,005.0324ms with
  TimeoutError/code 23. Outer diagnostic elapsed30,156ms. Database outcome uncertain.
  The request-scoped after-receipt-insert 12s sleep fault stayed until disposal.
- Ninety-eight bounded observer samples showed PgSleep rows for three PIDs, each
  with observed query ages below 10s. Filtering used application/query text, not an
  HTTP request correlation key. This is not proof of redispatch, rollback or drain.

Ask support to correlate the read request ID and mutation UTC/project window:
whether/how one HTTP dispatch can produce multiple backend executions; which
database deadline actually applied to each execution; how PGRST002/schema-cache
recovery interacts with dispatch and cancellation; and what request-correlated
completion evidence can establish all execution attempts have ended before fault
removal, exact-key recovery or terminal no-write acceptance. Do not assume the
three observed PIDs belong to the same request without provider evidence.

Catalogs showed function availability statement_timeout 5s, booking 10s/lock 5s,
anon role3s, authenticated 8s, authenticator 8s/lock 8s. These configuration values
alone do not establish effective request deadlines. Provider creation metadata
21:26:15.896131Z preceded local POST22:09:12.091Z; its cause remains unknown.

The target was deleted and absence verified 22:13:18.904Z, within the deadline.
There was no recovery or state-after assertion. Hours65 was excluded. Original
historical failures, the earlier fixture503 and timing qualifications remain.
The package is ready for user review and has **not** been sent. No further paid
attempt is authorized; provider-correlated evidence is the next justified action.
