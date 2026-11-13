# Executable managed diagnostic coordinator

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

## Exact proposed command and inputs

Run from the repository with Node 20.20.2, after new explicit approval only:

```powershell
& 'C:/Users/USER/AppData/Local/npm-cache/_npx/fcbd4c4b8f6a5cd3/node_modules/node/bin/node.exe' --experimental-websocket scripts/run-hosted-diagnostic.mjs run .supabase/managed-http-next-20261113-01/inputs/approval.json .supabase/managed-http-next-20261113-01/inputs/management.json .supabase/managed-http-next-20261113-01/inputs/pricing.json .supabase/hosted-booking-20261112-01/supabase-ca.crt .supabase/managed-http-next-20261113-01/attempt
```

The public CA SHA256 is
`1dcaafbf6fda7f21e34ff35825c1a1354408ea11e5839157e690af851c73453a`.
The pending approval input is explicitly false; it must receive the user's new
approval time, final published full commit and frozen fingerprint before execution.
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

## Spending and cleanup proposal : approval requested only after review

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
