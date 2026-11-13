# Executable managed diagnostic coordinator

Current outcome: the approved 369d7a3 execution passed reconstruction/types/privileges,
readiness and corrected genuine fixture setup. Both scoped HTTP diagnostics ran
and failed their original response assertions. The exact project was deleted
within the deadline after retention, with no recovery. See the latest closeout
below. This approval and all previous one-project approvals are consumed.

This is an offline implementation from published checkpoint
`901e41329eec0c769bb76535fde5f5d3e4f91413`. It does not resolve the three historical
HTTP failures or grant spending authorization. The earlier approval is consumed.
The [candidate manifest](MANAGED_HTTP_CANDIDATE.json) identifies the exact source
inputs. No application, SQL migration, generated type, dependency, booking error,
database deadline, exact retry or concurrency assertion has changed.

## Executable path

`scripts/run-hosted-diagnostic.mjs` now connects the reviewed creation module to
the diagnostic runner and disposal in one Node process. It has no credential or
environment discovery and does not start, stop or call the user's preview.

Before its only creation POST it verifies the explicit v2 approval, full commit,
source fingerprint, Node 20.20.2/CLI 2.110.0, exact public CA hash and a price receipt
less than 30 minutes old. It rejects unknown approval/pricing fields. Approval
binds organization, nonce-derived name, eu-west-1, Micro, selected mutation,
USD 1 maximum, creation window and disposal. A nonce cannot be replayed.

Direct POST identity is durable before GET enrichment. Setup then verifies exact
identity/health, PostgreSQL 17, Micro with no additional add-ons, the primary shared
pooler, modern keys and the scoped Auth settings. Keys and database password stay
in memory; the Management token is read from an explicit private file. Configuration
mutations have exclusive intent receipts and are never automatically retried.
Only bounded types, constant errors, identity metadata and required public hashes
enter sanitized evidence. Fresh exact GET attestation immediately precedes runner
entry with the same one-use in-memory lease.

The shared pooler host/user come from the authenticated PRIMARY config response.
The [documented endpoint mapping](https://supabase.com/docs/guides/database/connecting-to-postgres#endpoints-and-ip-versions)
uses that shared host on 5432 for session mode and 6543 for transaction mode. Either
documented metadata row can identify the host; the runner connects only on 5432.
It does not synthesize a host from region, select a replica/dedicated pooler, alter
pooler configuration, purchase IPv4 or disable TLS verification.

The same elapsed lease covers setup and workload. An overall work cutoff aborts
owned HTTP/CLI work and closes owned database connections, while preserving each
original request signal/watchdog. In-flight local work must settle before disposal.
Abort, process exit and idle observations never certify database rollback/drain.

## Scope and order of one proposed attempt

1. Reconstruct all 21 committed migrations on the newly created owned project;
   verify tracked versions and generated TypeScript types using the pinned CLI.
2. Verify receipt-role privileges and hosted readiness. These are independent
   checks; provider drain support is not a blanket prerequisite.
3. Run the scoped genuine-session read diagnostic with its original HTTP/error
   and 4,200-8,500 ms assertion and bounded sanitized observations.
4. Install the original booking fault and dispatch **one booking mutation last**,
   preserving the required response and 9,000-14,000 ms assertion. Every outcome
   ends the attempt; keep the fault and paused scheduler until project disposal.
5. Quarantine, settle local commands/connections, retain and rehash evidence,
   dispose exactly the owned target once, then verify absence and protected-project
   presence. Report deletion timing separately from deletion success.

Hours65, recovery, terminal no-write acceptance, scheduler restoration, broad
acceptance, actual email delivery and staging are outside this attempt. A failed
prerequisite leaves later cases unrun. The selected mutation always stops further
work; this proposal does not promise all three historical failures on one target.

## Failure and interruption handling

- Failed enrichment with a known direct creation receipt enters credential-free
  disposal. An issued lease must first be irreversibly surrendered. An absent
  original owner can be reconciled for disposal, never workload resumption.
- The exclusive target latch distinguishes unstarted, claimed and partial work.
  A claimed/partial runner is never silently taken over by unstarted cleanup.
- Creation/setup/source/pricing and owner receipts are frozen before runner
  entry, verified again before disposal, and retained with runner evidence.
  Evidence failure or tampering prohibits DELETE until resolved.
- An uncertain POST without a valid direct identity receipt is not ownership
  proof. Stop, preserve the intent and seek request-correlated provider/operator
  reconciliation; never select a project from inventory alone or create another.
- An uncertain DELETE has a durable one-use intent. The `reconcile` command can
  issue GETs to establish absence; it never repeats DELETE. Original owner/child
  absence or settlement is required. Missing/partial journals fail closed.
- Disposal remains available after expiry, but late deletion is explicitly
  recorded as late. Absence receipts include observation time, deletion deadline
  and original monotonic elapsed time when available. After a process restart,
  monotonic proof is unavailable and an otherwise timely wall-clock observation
  is qualified as unknown. No timeout or missing receipt is a success.

## Historical command and consumed inputs

This records the single approved execution with Node 20.20.2. Its nonce and
input paths are consumed and cannot be reused; no new execution is authorized:

```powershell
& 'C:/Users/USER/AppData/Local/npm-cache/_npx/fcbd4c4b8f6a5cd3/node_modules/node/bin/node.exe' --experimental-websocket scripts/run-hosted-diagnostic.mjs run .supabase/managed-http-next-20261113-01/inputs/approval.json .supabase/managed-http-next-20261113-01/inputs/management.json .supabase/managed-http-next-20261113-01/inputs/pricing.json .supabase/hosted-booking-20261112-01/supabase-ca.crt .supabase/managed-http-next-20261113-01/attempt
```

The public CA SHA256 is
`1dcaafbf6fda7f21e34ff35825c1a1354408ea11e5839157e690af851c73453a`.
At preparation, the pending approval input was false. The execution below received
the user's explicit approval time, published commit and frozen fingerprint; its
retained input is now true and consumed. Do not relabel it as a pending approval.
The private Management input has one `accessToken` field, populated securely only
for authorized execution; it is never copied into the evidence directory or Git.
Recheck pricing immediately before creation and preserve the new dated receipt.

If execution stops, inspect its actual process/command receipts first. After the
original owner has exited, use this disposal-only command when applicable:

```powershell
& 'C:/Users/USER/AppData/Local/npm-cache/_npx/fcbd4c4b8f6a5cd3/node_modules/node/bin/node.exe' --experimental-websocket scripts/run-hosted-diagnostic.mjs reconcile .supabase/managed-http-next-20261113-01/inputs/management.json .supabase/managed-http-next-20261113-01/attempt
```

Exit 2 means a diagnostic-only run/disposal completed with acceptance still
incomplete; individual response assertions may have failed. Exit 1 means setup,
execution or cleanup stopped and its sanitized receipts must be inspected.
Neither exit denotes full hosted acceptance. `--help` performs no network work.

## Historical spending and cleanup proposal - consumed by the execution below

Propose one new Micro project in eu-west-1 in organization
`uvgllpppsdewybxirula`, with **up to USD 1 total additional spending including
metered usage and tax**. No replacement, extension, compute upgrade, add-on,
protected-project change or deployment is included.

The provider quote rechecked on 2026-11-13 is $10/month. Published
[Micro pricing](https://supabase.com/docs/guides/platform/manage-your-usage/compute)
is $0.01344/hour: four hours compute is $0.05376 before usage/tax. The reviewed
conservative envelope is $0.25: $0.06 compute, $0.09 metered reserve and $0.10 tax
reserve. Actual invoiced cost is unknown. The requested $1 authorization is not a
provider-enforced billing cap; unexpected pricing requires a revised proposal.

Creation must occur by **2026-11-15T20:00:00Z**, and within 48 hours of the new
approval. Stop test work within 3 hours and verify deletion within 4 hours of the
earlier of local POST start and provider creation metadata. Thus the absolute
latest deletion deadline is **2026-11-16T00:00:00Z**, usually substantially earlier.
Preserve evidence immediately on termination; target retention by +3h20,
DELETE by +3h30 and absence verification by +3h45, leaving reserve before +4h.
If retention/ownership/provider availability blocks cleanup, surface that failure
immediately and use only permitted reconciliation; no deadline extension is implied.

Sanitized results stay in ignored `.supabase` through review and source publication;
no automatic evidence deletion is authorized. After verified target absence,
remove only this attempt's private Management input. Keep the public CA, original
evidence and user preview. Protected `jaqeqcybxbknzmnlvfhu` and both consumed
temporary references remain excluded by the existing capability guards.

## Verification and remaining evidence

Final local gates pass 65 files/366 tests, including 19 integrated coordinator
scenarios, 29 creation scenarios and the unchanged 18 diagnostic scenarios, plus
lint, typecheck and formatting. Independent semantic review has zero material
findings open. The frozen 407-input fingerprint is
`c2e57edd2fe6d41236cdae3b8748dc965e34b7b3b06cac5ba6872fd53651cb04`;
13 executable inputs changed. All 21 migrations, types, product inputs and
package pins remain unchanged. Exact manifest/byte review is retained with the
published source checkpoint.

The first sandboxed invocation failed before the harness with Windows EPERM.
One initial full-suite run failed because its setup return-object expectation
omitted newly added disposal timing fields; the strict expected fields were
extended and the full suite then passed. Both failures remain retained. Neither
was a hosted/product result.

Offline integration covers successful setup, failed enrichment, uncertain key/Auth
changes, expired approval/stale pricing/source mismatch, caller/lifetime aborts,
one terminal uncertain mutation, retention failure/tamper, uncertain DELETE and
actual cross-process GET-only reconciliation on both cleanup paths, plus explicit
late-deletion reporting. Reconciliation observations use separate directories;
repeated GETs preserve and reverify every earlier full-file retention hash.
The real runner/control/ownership/disposal code executes with injected inert
transports and DB/stage doubles. These checks do not reconstruct a hosted database
or validate provider behavior. Earlier product evidence applies only to unchanged
application/database/dependency inputs with all historical qualifications.

The separate [historical failures](MANAGED_HTTP_DEADLINES.md#three-separate-failures)
remain: booking39 read 503/PGRST002, booking39 mutation TimeoutError code 23 under its
30-second watchdog, and hours65's generic HTTP failure under its 15-second watchdog.
No common cause is established. The historical missing response field and timestamp
discrepancy also remain unknown; the provider-support package is still unsent.

## Approved execution at 1a21647 - closed after fixture prerequisite failure

The user approved exactly one execution of
`1a216479d51bc23e464b04f1bb77441aa6caea86` with the frozen fingerprint above,
USD 1 total including usage/tax, and the unchanged creation/work/deletion bounds.
Local and actual remote HEAD, all 407 inputs, pinned runtimes, public CA, unused
nonce, absent diagnostic owners and existing preview identity were verified.
Current pricing remained $10/month / $0.01344/hour; the conservative estimate
remained $0.25. The actual invoice is not available and no billing-cap enforcement
is claimed. The original proposal and offline results above are preserved.

Exactly one project, `xhyixwqsntamhimepuxc`, was created as Micro/eu-west-1.
The local POST began at `2026-11-13T21:14:56.132Z`; direct HTTP 201 identity and
exact GET readback are retained. Provider creation metadata was
`2026-11-13T20:29:51.026751Z`, earlier than the local request. Its cause remains
unknown. Ownership came from the reviewed direct-response/before-inventory chain,
not timestamp ordering. The earlier timestamp shortened the work cutoff to
`2026-11-13T23:29:51.026Z` and deletion deadline to `2026-11-14T00:29:51.026Z`.

| Stage | Retained result |
| --- | --- |
| Creation/setup | Passed direct ownership, Micro/no-add-on readback, scoped Auth/key preparation, fresh attestation and same-process lease handoff. |
| Reconstruction | Passed all 21 committed migrations from an empty application baseline, exact version tracking, final dry-run and five deliberate rollback probes. Canonical committed bytes were applied; Windows worktree hashes remain separately frozen. |
| Generated types | Application schema types match. The sole permitted provider metadata difference is PostgrestVersion: committed 14.5, isolated 14.18. This is not a product type change. |
| Receipt privileges | Passed receipt-role validator execution, invalid-text rejection and denial for anonymous/authenticated/service API roles. |
| Readiness | Passed 97 same-session samples over 100.958 seconds and Auth Date consistency. This does not certify host synchronization or backend drain. |
| Genuine fixture prerequisite | Failed `ordinary owner creation`: one POST to `/rest/v1/rpc/submit_shop_application` at `21:18:03.109Z` returned HTTP 503 / PT503 in 1,509.9998 ms. Response completed; no client abort. Earlier sign-in and MFA requests returned HTTP 200. |
| Read/final booking diagnostics | Both unrun. No diagnostic fault was installed and no selected booking mutation was dispatched. Hours65 was excluded. |
| Cleanup | Passed evidence retention, quarantine, owned connection closure and settlement of all 36 child commands; one exact-target DELETE and verified absence within both time limits. |

The high-level runner failure retains `Error` with null code; the separate
`availability-setup-first-failure.json` identifies the exact owner-creation step,
HTTP status/code, one client dispatch, request correlation ID and timing. Neither
is substituted for the other. Coordinator/process exit **2** means diagnostic
closeout with `runnerFailed: true` and acceptance incomplete; it is not a pass.

The three scheduler jobs were paused and intentionally **not restored** before
project disposal. The completion is not terminal no-write, backend-drain or
exact-key-recovery evidence. No further application acceptance or recovery ran.
The original booking39 read, booking39 mutation and hours65 failures remain open
and unchanged; this new setup PT503 is a separate fourth failure location.

### Supported next action and limits

Static inspection identifies a missing fixture prerequisite in this candidate:
the seed-free migrations intentionally leave geography empty, while
`executeDiagnosticPlan -> managed-diagnostic.run -> setupGenuine -> availability.setup
-> makeContext -> approvedServiceShop -> reviewApplication` reaches ordinary shop
creation without invoking the existing `installFictionalCatalog` helper.
`submit_shop_application` explicitly raises PT503 when no active catalog/locality
exists; its configuration guard can also raise PT503. The retained request result
is consistent with the missing catalog, but no live catalog-count or server-side
branch receipt was taken before disposal. Do not claim a directly observed
backend branch, provider redispatch or timeout from this response.

The next justified work is an offline empty-database fixture-ordering regression
and a reviewed correction that reuses the guarded fictional catalog installer
**after** independent reconstruction/type/privilege checks and **before** genuine
shop creation. Preserve fresh-baseline assertions, canonical migrations, product
authorization, database deadlines and no-retry rules. This execution changed no
executable source and did not validate that prospective correction. Provider
support is still needed for the separate historical metadata/deadline questions;
the support package remains unsent. No second execution or replacement is implied.

### Retention and disposal

Before DELETE, 45 run files plus the 16-entry external setup/ownership inventory
were retained and verified by the coordinator. DELETE returned success at
`2026-11-13T21:18:07.795Z`; absence and protected-project presence were observed at
`21:18:07.874Z`, 191,742.9506 ms after local POST start, with `deadlineStatus: within`.
An independent connector inventory then listed only healthy protected
`jaqeqcybxbknzmnlvfhu`. The 48-file run-final and 66-file coordinator-final manifests
also rehash without mismatch. All 36 recorded child PIDs plus coordinator/wrapper
were absent in the post-run process check. The original preview remains running.

The later independent audit helper initially misread the virtual `owner-claim`
manifest label as a relative file and stopped with FileNotFoundError. Its failure
is retained; using the coordinator's exact creation-registry mapping passed.
This was a post-disposal audit-helper error, not an execution or retention rewrite.
Only this attempt's private Management input was removed, after verified absence.
Original evidence, creation/target latches, CA and earlier failed attempts remain.
Evidence is ignored under `.supabase/managed-http-next-20261113-01/`.

The one-project approval is consumed. No protected write, persistent migration,
Docker/WSL maintenance, email-delivery acceptance, staging or deployment occurred.
Persistent migration21 absence retains its earlier read-only qualification; this
run did not query or apply that persistent migration. Any future hosted execution
requires a new reviewed candidate and separate approval.

## Subsequent offline fixture correction

The [fixture setup review](HOSTED_FIXTURE_SETUP.md) documents the corrected
fresh-only geography installation after independent gates and before genuine
setup. The actual coordinator/fixture regression now detects omitted or wrongly
ordered prerequisites and insertion failure stops dependent work. The original
execution/503 receipt and all three historical HTTP failures above are preserved.

The current candidate manifest supersedes the executed candidate for future
review only. Its new fingerprint is not covered by the consumed approval.
The old command inputs/nonce/window above remain historical and must not be
replayed. No new paid attempt is proposed or authorized by this offline change.

## Approved execution at 369d7a3 - both diagnostics failed, disposal verified

The user approved one execution of
`369d7a3ded86dd4a2b72f0128b54bd3ca56083ba`, frozen 408-input fingerprint
`684a74b63ba7bed8b43c13dcc06f0b1b129fadd19c70fc8e97561d859cf5dee2`,
Micro/eu-west-1 and up to USD 1 total including usage/tax. Current organization
quote and official pricing remained $10/month / $0.01344/hour. The reviewed
$0.25 conservative estimate was unchanged; actual invoiced cost remains unknown
and no provider-enforced cap is claimed. The original creation ceiling of
2026-11-15T20:00:00Z and absolute deletion ceiling of 2026-11-16T00:00:00Z remained.
The frozen manifest's preparation-time false authorization flags were not edited;
the new explicit v2 approval bound this exact published commit and fresh nonce.

The first local wrapper invocation stopped with a Python encoding-header
SyntaxError before any module statement, Node child, launch intent or creation.
That failed copy and receipt are retained. A byte-preserving copy of the existing
wrapper corrected only this ignored local file; tracked candidate inputs were
unchanged. This was not an uncertain creation or a replay of a paid attempt.

Exactly one new project, `hhjeosqdzumxekiyvdit`, was created from local POST start
`2026-11-13T22:09:12.091Z`, with direct 201 ownership receipt and exact readbacks.
Provider createdAt was `2026-11-13T21:26:15.896131Z`; its cause remains unknown.
The conservative work cutoff was **2026-11-14T00:26:15.896Z**, and deletion limit
**2026-11-14T01:26:15.896Z**. Ownership relied on the direct-response/before-inventory
chain, not timestamp ordering. No replacement or extension occurred.

| Intended stage | Actual result |
| --- | --- |
| Creation/setup/attestation | Passed exact ownership, Micro/no-add-on, scoped Auth/key configuration and fresh attestation in the original process/lease. |
| Fresh reconstruction/types | Passed all 21 committed migrations, version tracking, final dry-run and five deliberate SQLSTATE 22012 rollback probes. Application schema types match; provider-only PostgrestVersion qualification remains committed 14.5 versus isolated 14.18. |
| Receipt privileges | Passed receipt-role validator execution, invalid-text rejection and ordinary API-role denial. |
| Readiness | Passed 97 same-session samples over 101.2601305 seconds and Auth Date consistency. This does not prove host synchronization or backend drain. |
| Corrected catalog/genuine fixtures | Passed fresh-only catalog transaction, actual account/MFA/shop/service/staff/schedule/customer/resource/add-on/publication setup. Reached configured deadline reads and both selected diagnostics. This verifies the correction here, not the deleted prior target's PT503 branch. |
| Lock/read diagnostic | Ran once; HTTP503/PGRST002 after 16,260.0482ms, complete response/no abort. `responseAssertion: failed`, `ERR_ASSERTION`. The receipt does not identify which individual barrier/response/timing predicate threw; the observed request duration independently exceeds8,500ms. |
| Ordinary positive read | Completed as the prerequisite for slot/quote extraction, pre-state hashes and final mutation preparation; it is not a retry of the failed request or backend-drain proof. |
| Final booking mutation | Fault committed, one client dispatch, then TimeoutError/code 23 while waiting for headers at 30,005.0324ms; no HTTP status or response request ID. Outer diagnostic elapsed30,156ms, response assertion failed. Database outcome remains uncertain. |
| Quarantine/disposal | Fault retained, scheduler stayed paused, no recovery or terminal no-write claim. Evidence retained before one exact DELETE; absence independently verified within deadline. |

The read request began `2026-11-13T22:12:27.935Z`, correlation ID
`01a1d6f8-208c-75e6-a91f-e32c5b0ddb83`. The final mutation began
`2026-11-13T22:12:45.604Z`; `dispatchCalls: 1`, `signalAborted: true`.
The existing catalog records showed availability function statement_timeout 5s,
booking function statement_timeout 10s/lock_timeout 5s; anon role3s,
authenticated 8s and authenticator 8s/lock_timeout 8s. Catalog configuration does
not establish the effective deadline of an individual PostgREST request.

The 98 bounded observer samples included PgSleep observations for three backend
PIDs, with observed query ages below 10 seconds. These samples were selected by
application/query text and were not tied to an HTTP request ID. They do not prove
provider redispatch, commit, rollback, cancellation propagation or complete drain.
No fault removal, state-after/no-write assertion or exact-key recovery followed.
The original booking39 read/mutation failures remain historical; this adds two
fresh failed diagnostics. Hours65 was excluded and remains unresolved separately.

Actual coordinator process exit was **2** with `runnerFailed: false`, both
`responseAssertion: failed`, and `acceptance: incomplete`. This means the
diagnostic-only orchestration reached cleanup, not that either HTTP gate passed.
The earlier local Python parser exit1 is a separate failure before Node launch.

Before DELETE, 16 setup/ownership entries and 44 run files were retained; the 47-file
run-final and 65-file coordinator-final inventories also rehash without mismatch.
DELETE intent was 22:13:16.082Z; success returned 22:13:18.807Z; absence/protected
presence was verified 22:13:18.904Z, 246,813.0566ms after local POST start, with
`deadlineStatus: within` and original monotonic proof available. Independent
connector inventory listed only healthy protected `jaqeqcybxbknzmnlvfhu`.
All36 owned children plus coordinator 1492/wrapper 29164 exited. The original
preview31724/34036 and loopback listener remain; `.env.local` is unchanged.

A post-disposal audit first hit sandbox PermissionError on its deliberately
ACL-restricted private input. That failure is retained; the same audit completed
with authorized OS permissions without weakening the ACL. Only this attempt's
private Management input was then removed. Creation/target latches and sanitized
evidence remain under `.supabase/managed-http-fixture-20261113-01/`.

No product, migration, type, dependency or assertion changed during execution.
Prior offline checks remain source-applicable; this closeout is documentation
only, not a new local regression/build run. No protected write or persistent
migration query/application, Docker/WSL maintenance or public deployment occurred.
Email delivery and staging remain pending. The approval is consumed. The next
justified action is review of the updated, unsent provider-support package for
request-correlated dispatch/deadline/completion evidence; no automatic rerun or
new paid project is authorized.
