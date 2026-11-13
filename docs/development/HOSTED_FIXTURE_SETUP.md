# Hosted diagnostic fixture correction

This records the offline correction after published `cc8929fa`. A subsequent
separate approval executed this candidate once: corrected fixture setup passed,
both HTTP diagnostics failed, and exact disposal passed. See the
[369d7a3 closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md). That approval is now consumed;
this document grants no further spending authorization.

## Established defect and historical limit

The actual runner reconstructed a deliberately empty geography baseline, then
entered `managed-diagnostic.run -> setupGenuine -> availability.setup ->
makeContext -> approvedServiceShop -> reviewApplication` without installing the
fictional catalog. `sampleApplication()` supplies the fixed fictional locality.
The missing prerequisite is established by the migration and call path.

The retained live failure remains **HTTP503/PT503 at ordinary owner creation**,
`POST /rest/v1/rpc/submit_shop_application`, 1,509.9998 ms, one client dispatch,
complete response, no abort. `20261010000003_onboarding_commands.sql` raises PT503 both for no active
catalog/locality and for missing/noncanonical platform settings. No live branch
receipt or post-failure catalog count was taken before disposal. The offline
reproduction demonstrates the omitted dependency; it does **not** establish
which branch executed on the deleted target or a provider timeout/redispatch.

The original three managed failures remain separate and unresolved:

| Historical gate | Unchanged evidence |
| --- | --- |
| booking39 read | HTTP503/PGRST002 instead of required `temporarily_unavailable`; original 4,200-8,500 ms bound retained; actual elapsed not retained. |
| booking39 mutation | TimeoutError/code23 under a configured 30,000 ms watchdog; actual elapsed not retained. |
| hours65 | Generic HTTP failure at before_authorization/lock_timeout under a configured 15,000 ms watchdog; cause/elapsed not retained. |

## Required creation order on a fresh database

| Prerequisite | Source and order |
| --- | --- |
| Tables, roles, RPCs, category/governorate enums and constrained resource-type text | All 21 committed migrations, then generated types, receipt-role privilege verification and target-specific readiness. No catalog fixtures precede these checks. |
| Canonical platform settings | Migration `20261010000001_onboarding_reference_data.sql` inserts id1: trial30 days, monthly35, annual357, deposit deadline48 hours. Do not overwrite these defaults in fixtures. |
| Active fictional geography | Existing `installFictionalCatalog(connect)` transaction: active `fictional-test-v1` version, two active localities, then their active/inactive test neighborhoods, then COMMIT. A locality references its catalog; a neighborhood references its locality. The current application uses the fictional city and null neighborhood. |
| Reviewer and owner | Existing guarded preconfirmed account creation, password login, scoped admin membership, reviewer TOTP AAL2; then ordinary owner shop submission. Actual email delivery remains pending. |
| Shop aggregate | `submit_shop_application` checks identity, normalized fields, active geography and canonical settings, then atomically creates shop, owner membership, categories, trial subscription, shop deposit settings, history, audit and submission receipt. These are RPC outputs, not separately seeded lookups. |
| Approved service and staff | Reviewer detail/token and approval; owner creates/activates barber service, then two staff members with service assignments and activates both. Category membership is created by submission. |
| Scheduling and customer | Reviewer refresh preserves AAL2; customer account; shop hours for all seven days; both staff schedules; customer booking profile. The selected date is today+4 within the normal trial/horizon. |
| Bookable publication | Two active equipment resources, one active add-on, service requirements/add-on configuration, online staff, then shop publication. Publication and availability recheck geography. The submission-created deposit settings remain required even when deposit=false. |
| Read and final mutation preparation | Configured deadline reads; lock/read diagnostic; release read lock; one ordinary positive availability read with calendar proof; returned slot/quote; pre-state hashes; observer; request/actor-scoped fault; one selected booking mutation last. |

No second missing global lookup seed was found in this path. This is a source
dependency audit plus offline orchestration coverage, not live SQL execution.

## Executable correction and regression

`scripts/test-hosted-diagnostic.mjs` now calls the existing installer once with
the owned target's guarded connection, after reconstruction/types/privileges/
readiness and before scheduler pause or account creation. It does not enable
catalog reuse or adoption. Intent/completion receipts contain fixed stage fields
only. Installer failure uses the existing transaction rollback and connection
closure, stops dependent work and enters evidence retention/guarded disposal.
No migration, product helper, business rule, deadline, retry or assertion changed.

`tests/hosted-booking/coordinator.selftest.mjs` now invokes the actual coordinator,
runner, managed lane and genuine fixture helpers without a `runtime.lane`
override. `fixture-backend.mjs` supplies inert SQL/HTTP boundaries and rejects
unknown operations. Reconstruction, privilege, readiness and scheduler callbacks
remain explicit stage doubles: this test does not execute PostgreSQL, validate
provider sessions, or establish live scheduler behavior.

The regression checks committed catalog data rather than a successful stage
label. It catches omitted installation, installation before independent gates,
localities before their version, neighborhoods before their locality, and shop
submission before catalog commit. Its positive path reaches both read requests,
the pre-state snapshots, fault preparation and exactly one selected mutation.
It also checks the remaining service/staff/schedule/profile/resource/add-on/
publication dependencies at those boundaries. A failed catalog insert must
roll back, close all owned connections, create no account, execute no read/fault/
mutation, and reach exact-target disposal through the existing coordinator.

Retained baseline-red evidence shows the uncorrected runner reaching simulated
submit503/PT503 with no committed catalog. Two deliberate source mutations
(early installation and reversed version/locality inserts) were rejected, and
the exact candidate bytes were restored. Instant simulated read/mutation
responses still fail the original timing assertions; test success is wiring and
stop-path verification, never hosted deadline acceptance.

Focused checks pass (10 files / 38 Vitest tests, including 21 internal
coordinator groups), as do lint, strict typecheck and formatting. The initial
full parallel suite retained one coordinator-child failure at 30,068 ms against
its existing 30,000 ms process limit (365 other tests passed); no child assertion
detail was retained. A rerun with two workers passed all 65 files / 366 tests,
without changing any timeout. That worker-sensitive result is not a hosted
HTTP finding. Baseline and ordering failures are expected regression-sensitivity
evidence, distinct from this failed full-suite invocation.

## Evidence applicability and remaining live questions

The earlier successful fresh21 reconstruction, five rollback probes, generated
application-schema types and receipt-role privilege results remain applicable to
their unchanged inputs. The migration driver, all 21 SQL files, type generator,
generated types, receipt privilege test, dependency pins and business assertions
are unchanged. Provider metadata qualification remains: PostgrestVersion14.5 in
committed types versus14.18 on the deleted isolated target. The only executable
changes are the runner's post-gate bootstrap and offline regression files.

That evidence is historical and source-applicable, not a pass on a future target.
Every future target must reconstruct all21 migrations and rerun types/privileges
and readiness. The old readiness pass is specific to its target/time. No fresh
browser/build, Docker reset, integration database or hosted acceptance is claimed
by this tooling-only correction. The existing app and local preview are unchanged.

The subsequent approved 369d7a3 run verified that corrected setup reaches scoped
reads and the final mutation against Supabase; both response assertions failed.
This does not retroactively prove the prior deleted target's PT503 branch. Request-correlated provider evidence would be
needed for that attribution and the separate historical HTTP/timestamp questions.
No provider answer is needed to justify the demonstrated offline dependency fix.
The provider-support package remains prepared and unsent.

The exact frozen inputs are in [MANAGED_HTTP_CANDIDATE.json](MANAGED_HTTP_CANDIDATE.json).
The executable command remains:

```text
node --experimental-websocket scripts/run-hosted-diagnostic.mjs run <new-approved-v2.json> <private-management.json> <fresh-pricing.json> <public-ca.crt> <new-output-directory>
```

This is a command contract, not permission to execute it. A new concrete proposal
must bind the reviewed published commit/fingerprint, fresh nonce/creation window,
current cost estimate and total spending authorization, three-hour work cutoff,
four-hour deletion limit, absolute deadlines, retained evidence and exact owned
disposal. Consumed inputs must never be replayed. Protected-project changes,
hours65, recovery, email delivery, staging, Docker/WSL and deployment remain
excluded or pending as previously recorded.
