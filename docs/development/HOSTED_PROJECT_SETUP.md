# Hosted diagnostic setup corrections

Current continuation: the same-process executable was implemented, reviewed and
subsequently executed once under new explicit approval. Its [closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md)
records successful creation/setup and fresh reconstruction, then a separate
ordinary-shop fixture HTTP 503/PT503 and verified exact-project deletion. That
approval is consumed. The sections below retain the original setup evidence.

Status: prepared and tested offline from published checkpoint
`6c5e50e83762ee2833cacce97ac7c92c54df19e3`. No new project, spending, migration,
fixture, Auth configuration, protected-project write or deployment is authorized
or performed. The earlier one-project approval is consumed. All three managed
HTTP failures remain failed/open; this is setup work, not a product correction.

## Local application review

The existing checkout and actual remote HEAD matched the checkpoint, with a clean
index/worktree before edits. The existing ignored environment targets protected
`jaqeqcybxbknzmnlvfhu`, using modern keys and the approved hosted-development
origin `http://127.0.0.1:3000`. A read-only provider check found it healthy. Port3000
was free; Node20.20.2 started Next development mode on loopback and was left running
at the user's request. No environment file or hosted setting changed.

Anonymous GET checks returned200 for `/`, `/login`, `/signup`, `/forgot-password`
and the denied `/admin` landing page. `/account` and `/dashboard` redirected307
to `/login`. Account/booking history needs sign-in; owner screens need an owner
account and shop records; admin functionality requires authorized membership,
verified email and TOTP. Public shop and booking pages require published shop
data. These are the existing real application screens, not seeded demonstrations.
Submitting forms can change the connected hosted data; no forms were submitted
by the agent. Signup/recovery email delivery remains unaccepted.

The frontend owner/start and anonymous response receipts are retained under
ignored `.supabase/setup-review-20261113-01/`. Runtime logs are excluded from
sanitized retention because subsequent user activity may contain private data.

## Established response-normalization defect

The current [POST project API](https://supabase.com/docs/reference/api/v1-create-a-project)
documents identity, region, creation timestamp and status; it does not promise
database metadata. [GET project](https://supabase.com/docs/reference/api/v1-get-project)
documents the separate database object. Both prefer `ref` and
`organization_slug`; the deprecated IDs need not equal those canonical values.

The immutable failed Python provisioner applied its GET-shaped `snapshot()` to
the POST response and unconditionally indexed `database`. An isolated execution
of that exact function against a synthetic documented POST shape reproduces
`KeyError: database`, without importing credential code or making requests.
This establishes a compatibility defect. **It does not identify the missing field
in the historical response**, whose body and missing-key detail were not retained.

The tracked replacement module `scripts/hosted-project-creation.mjs`:

- Separates creation identity from GET database metadata and durably records the
  successful direct POST identity before enrichment. A persistence/validation
  failure prevents further setup and never retries creation.
- Uses canonical identity fields throughout creation, attestation and disposal.
  Narrow legacy fallback applies only when canonical fields are absent; a present
  invalid canonical field cannot fall back to a valid deprecated alias.
- Reports a constant failure code, operation, validation stage and at most16
  allowlisted field/type observations. Unknown key names, values, credentials,
  complete bodies, parser excerpts, transport messages and stacks are omitted.
- Validates directory ancestors, including junctions, before creating descendants.

It has no CLI, default transport or credential discovery. Tests supply in-memory
transports. The original operational provisioner and failure receipts are unchanged.

## Authorization and creation ownership

Provider `created_at` and a workstation timestamp come from different systems.
Their numeric ordering alone does not prove whether the approved request caused
creation. The observed earlier timestamp remains unchanged; its cause is unknown.
The original v1 predicate and failed result remain preserved as historical evidence.

The prepared v2 path replaces that inference with a stronger request binding:

1. A new explicit v2 approval binds the candidate, organization, region, Micro
   limit, nonce and nonce-derived exact project name. An exclusive durable nonce
   claim prevents another directory from replaying the same creation intent.
2. A complete same-run pre-POST inventory must exclude the requested name. The
   returned reference must also be absent from that inventory. Protected and both
   previously deleted references are always forbidden.
3. Exactly one approved POST is recorded. Local wall and same-owner monotonic
   creation-window checks run again after intent persistence and immediately
   before dispatch. A failed or uncertain request is not redispatched.
4. A successful direct201 response must supply the matching identity; it is saved
   before GET. Inventory-only reconciliation cannot substitute for this response
   or authorize workload. GET must agree exactly on reference, name, organization,
   region and the unchanged provider creation timestamp.
5. Work requires a one-use in-memory lease from the process that made that request.
   Serialized receipts cannot mint a lease or reset its elapsed budget. Every
   guarded workload call checks elapsed time. A restarted process may reconcile
   disposal; it cannot resume the workload from files alone.

The lease anchors the local three-hour/four-hour limits to the POST start. Earlier
provider-derived cutoffs conservatively shorten them; future provider metadata
cannot extend them. Provider time is not used to infer authorization order.
Backward local clocks or expired elapsed budgets fail closed. No database/client
deadline, business rule, exact retry or atomicity/concurrency assertion changes.

The old file-only `run` command now requires v2 and cannot obtain a lease by itself.
A future reviewed coordinator must call preparation and `main(args, lease)` in
the same process, provide explicit credentials and fresh attestation, and preserve
the existing final-mutation quarantine/disposal sequence. The source manifest is
not spending approval; neither old approval is reusable.

## Failed enrichment and disposal

`scripts/hosted-creation-disposal.mjs` handles a known direct-POST-created project
when GET enrichment or proof persistence failed before a work lease was issued.
It requires the original nonce/intent/before inventory/direct response, creator
settlement and either the same process or absence of the prior owner. It obtains
a fresh exact GET and creates a capability quarantined at birth, with no database
credentials or permitted workload operations.

Cleanup acquires the same exclusive target latch as the diagnostic runner, retains
the complete sanitized creation directory and owner claim in an immutable hash
inventory, verifies those hashes again before DELETE/reconciliation, and uses the
existing one-use DELETE/GET reconciliation. Unknown artifacts require review;
none are silently omitted from retention.
An uncertain DELETE cannot be replayed. Issued work leases, unsettled owners,
foreign/partial claims or missing evidence fail closed. Interrupted partial
journals that cannot establish ownership still require operator reconciliation;
no receipt or process completion is fabricated. This path does not remove faults,
recover booking mutations or claim backend drain/no-write acceptance.

## Verification and applicability

Focused tests exercise the documented and retained legacy shapes, malformed and
missing fields, secret-shaped unknown data, durable-record failures, POST/GET
identity mismatches, preexisting/protected/deleted targets, altered proof fields,
the observed earlier and hypothetical future provider timestamps, clock/lease
expiry, same-process ownership, directory redirection and partial-creation cleanup.
The existing original response/timing, quarantine, recovery prohibition and
disposal regressions remain unchanged. Final local checks pass29 setup scenarios,
the existing18 diagnostic scenarios, and64 files/365 tests with the established
two-worker setting, plus lint and typecheck. Independent review closed the late
POST window, error attribution, ancestor validation and partial-failure retention
findings. No test double is provider evidence.

The new [source manifest](https://github.com/Maw3ady/maw3ady/blob/901e41329eec0c769bb76535fde5f5d3e4f91413/docs/development/MANAGED_HTTP_CANDIDATE.json) pins404 executable/configuration
inputs and10 changed executable inputs from6c5, with all21 migrations unchanged.
Its fingerprint is
`f18eadd852ba0f3ad48ae3c8a5582adf0bc5631f16efdc27ae45e846866c5dd0`.
It explicitly has `executionAuthorized=false` and requires new v2 approval.
The consumed f14 manifest remains available in the published history and retained
evidence; updating the current candidate does not rewrite that failed attempt.

Product application, database migrations, generated types, dependencies and booking
business/concurrency assertions are unchanged. Earlier product build/runtime
evidence applies only to those identical inputs with its original qualifications.
The running development frontend is not a new production build or end-to-end
acceptance. No database reset, fresh21 reconstruction or hosted setup ran here.

## Provider questions and next attempt

No provider answer is needed to correct the documented POST/GET schema mismatch
or to validate ownership from a successful approved direct POST and exact GET.
A provider answer is still needed to explain the original timestamp discrepancy;
the exact historical missing response field may remain unavailable. These unknowns
must not be recast as proven causes of the three HTTP failures.

The unsent [provider-support package](MANAGED_HTTP_DEADLINES.md#provider-support-package--ready-for-user-review-not-sent)
still asks about redispatch, effective database deadlines and request-correlated
completion. Such guarantees remain necessary before removing fault protection,
recovering an uncertain mutation or claiming terminal no-write acceptance; they
are not a blanket prerequisite for independent reconstruction/read diagnostics.

The subsequent coordinator implementation completes the executable handoff and
prepares a separate new proposal. Another attempt still requires exact reviewed
candidate/approval inputs, current pricing and new explicit single-project
spending/window approval. The prior approval is consumed. Email delivery, staging
and the original managed failures remain open.

## Later fixture orchestration correction

The reviewed creation/ownership components are unchanged. The separate
[fixture correction](HOSTED_FIXTURE_SETUP.md) installs the existing fictional
geography transaction before ordinary owner creation, after independent gates.
It adds actual-path offline coverage without asserting a live database branch
for the retained PT503. Previous approval is consumed; no new creation is authorized.

The subsequent single approved 369d7a3 execution passed creation/ownership/setup,
fresh 21/type/privilege checks and the corrected genuine fixtures. Both HTTP
diagnostics then failed; exact disposal passed with fault protection retained.
This verifies the setup correction for that target, not the original PT503 branch
or provider timestamp cause. See the [closeout](HOSTED_DIAGNOSTIC_COORDINATOR.md).
No further creation is authorized; all earlier receipts remain historical.
