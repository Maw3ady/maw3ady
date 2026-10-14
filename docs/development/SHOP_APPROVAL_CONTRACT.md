# Shop application review and decisions — approved implementation contract

**2026-10-14 — P1–P7 approved; implementation and isolated local acceptance authorized.**
The user explicitly approved this bounded contract. DEC-040–046 record the
approved policy, including DEC-035's narrow outcome extension; DEC-039's live
identity/session/TOTP checks remain unchanged. G1 remains separate. The approval
table retains the considered alternatives for traceability, not pending approval.
P1–P7 implementation and isolated local acceptance are verified in
[SHOP_APPROVAL.md](SHOP_APPROVAL.md), including final source hashes, lock-barrier
evidence and cleanup. This does not close G1 or authorize production activation.

The original documentation task began at the clean baseline below. Implementation
inherits six modified trackers and this contract, with an empty index; it preserves
that work. No new policy proposal cycle is required.

Baseline inspected: clean `main`, empty index, HEAD
`71cf6830c3b8226cb6a085b6f430eb6c923ad2b2`, repository
`C:/Users/USER/Desktop/Maw3ady`, origin `https://github.com/Maw3ady/maw3ady.git`.

## Authority, sources and existing boundaries

Read the [operating contract](../../AGENTS.md), [readiness addendum](../reference/00_Development_Readiness_And_Conflict_Resolution.md),
[decisions](../../DECISIONS.md) and current trackers first. The following sources
inform this contract; older examples are not implementation permissions:

| Source                                                                                                                                                                                                                                                            | Applicable rule or limitation                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Admin TOTP evidence](ADMIN_MFA.md), code boundary and completed runtime sections                                                                                                                                                                                 | Provider identity, live confirmed email, active admin membership, live session and exact verified TOTP factor plus AAL2. Access to `/admin` grants no business power.          |
| [Onboarding contract](SHOP_ONBOARDING_CONTRACT.md) and [acceptance](SHOP_ONBOARDING.md)                                                                                                                                                                           | Pending aggregate, accepted owner, immutable reserved URL, original 30-day trial, three creations/rolling 24 hours, pending-only replay/dashboard, fictional geography only.   |
| [Schema/security review](SCHEMA_SECURITY_REVIEW.md), F01/F02/F04/F12 and D2                                                                                                                                                                                       | Actor/action/field permissions, audited commands and delegated authority require explicit decisions; default deny.                                                             |
| [Logical schema](../reference/Mawaedi_Schema_Complete.md), `admin_users`, `shops`, `audit_log`                                                                                                                                                                    | Admin roles `owner`, `partner`, `employee`; shop status and approval fields are distinct from verification fields. Role enum existence does not allocate actions.              |
| [RLS designs](../reference/03_RLS_Policies.md), `shops`; [API designs](../reference/07_API_Reference.md), Admin section                                                                                                                                           | Historical all-admin shop writes and public reads based solely on active status are too broad for this slice. General admin listing and financial/team APIs are outside scope. |
| [Security](../reference/15_Security.md), authorization/CSRF; [testing](../reference/20_Testing_Strategy.md)                                                                                                                                                       | Database enforcement, server input validation, private output and positive/negative actor tests. Middleware alone is insufficient.                                             |
| [Current aggregate migration](../../supabase/migrations/20261010000002_pending_shop_aggregate.sql), [commands](../../supabase/migrations/20261010000003_onboarding_commands.sql), [MFA migration](../../supabase/migrations/20261013164639_admin_totp_access.sql) | Actual columns, forced RLS, closed direct grants and restricted function owners supersede broader examples.                                                                    |

Settled: DEC-010/031/039 require the established server-only HttpOnly identity and
live MFA boundary; DEC-022 fixes the trial; DEC-033 reserves city-scoped URLs even
for non-active/deleted shops; DEC-036 permits null neighborhoods; DEC-037 fixes
creation accounting; DEC-038 limits local acceptance to fictional fixtures.
DEC-044 now narrowly extends DEC-035 to owner outcomes. DEC-040 assigns the four
actions below to owner-role administrators. Legacy general admin examples do not
authorize wider actions or resolve D2's remaining delegation rules.

Existing runtime reports remain historical evidence for unchanged code, not
evidence that these new commands work. MFA recovery still encounters provider
`401 / insufficient_aal`; no recovery bypass is proposed. The recorded latest
cleanup baseline is **34 containers / 60 volumes / 10 networks**. That is the historical documentation baseline. Fresh inventories and runtime
results are recorded separately in [SHOP_APPROVAL.md](SHOP_APPROVAL.md).

## Approved authorization matrix

All admin columns below require provider-validated identity, live verified email,
current active membership and the existing live TOTP-backed AAL2/session checks
on **every** server read/action and independently inside each database RPC.
JWT role metadata, an enrolled factor, a cached page or `/admin` access is not
authority. Reuse the existing helper; do not repeat or replace the MFA design.

| Caller                                                                                     | List pending applications | Read review detail      | Approve          | Reject                         |
| ------------------------------------------------------------------------------------------ | ------------------------- | ----------------------- | ---------------- | ------------------------------ |
| Active admin `owner`, all prerequisites met, no target conflict                            | Yes, filtered queue       | Yes, bounded projection | Yes, if eligible | Yes, with owner-visible reason |
| Active admin `partner`, including arbitrary permissions JSON                               | Deny                      | Deny                    | Deny             | Deny                           |
| Active admin `employee`, including arbitrary permissions JSON                              | Deny                      | Deny                    | Deny             | Deny                           |
| Admin at AAL1, unverified/inactive/deleted membership, stale session/factor                | Deny                      | Deny                    | Deny             | Deny                           |
| Ordinary account or shop owner/member, including genuine non-admin AAL2 or forged metadata | Deny                      | Deny                    | Deny             | Deny                           |
| Eligible admin with a target-shop conflict                                                 | Omit that application     | Deny                    | Deny             | Deny                           |
| Anonymous                                                                                  | Deny                      | Deny                    | Deny             | Deny                           |

This approved **owner-admin-only** policy deliberately assigns four separate
capabilities with the same initial role predicate. Do not implement a generic
"admin can manage shops" grant, reuse `permissions` JSON as an undocumented
delegation system, or equate the admin `owner` role with shop ownership.
Partner/employee access to the existing minimal MFA landing remains unchanged.
For this slice the approved policy is current TOTP-backed AAL2, with no new
per-decision code prompt or additional recent-authentication time limit. That is
part of P1, not a resolution of D2's wider sensitive-operation/recovery policy.

**Conflict rule:** exclude any shop whose `submitted_by` equals the caller, or
which has any `shop_members` row for that caller, regardless of shop role, activity
or acceptance. An inactive/pending invitation does not remove the conflict. Check
again on reads, decisions and receipt retries. Do not return excluded rows or
their counts; target reads use the same unavailable response as a nonexistent ID.
Current schema has no complete former-member history: this is a recorded-affiliation
rule, not a claim to detect undisclosed or purged historical relationships.
Membership deletion/transfer remains outside scope; the submitter check survives
membership removal. No self-review override. If all eligible reviewers conflict,
the application waits; it is not promoted through a bypass or seed administrator.

## Exact projections and private output

Each named projection has exactly these keys, validated at the server boundary.
UUIDs identify applications/catalog rows, not authority. Dates are UTC instants;
display uses `Asia/Beirut`. Arrays are deterministically ordered. Explicit selected
columns and explicit JSON construction replace `SELECT *` and whole-row responses.

| Projection               | Exact fields                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Queue row                | `shop_id`, `name`, `status` (always pending), `created_at`, `city`, `region`, `neighborhood` (nullable), `city_slug`, `slug`, `categories`                                                                                                                                                                                                                          |
| Queue envelope           | `items` (queue rows), `next_cursor` (nullable `{created_at, shop_id}`); no global count                                                                                                                                                                                                                                                                             |
| Admin detail             | `shop_id`, `name`, `description`, `status`, `created_at`, `updated_at`, `slug`, `city_id`, `catalog_version`, `city_slug`, `city`, `region`, `neighborhood_id`, `neighborhood`, `address_line`, `country`, `timezone`, `phone`, `email`, `categories`, `trial_started_at`, `trial_ends_at`, `trial_remaining_days`, `review_token`, `approval_blockers`, `decision` |
| Detail `decision`        | Null while pending; otherwise exactly `{outcome, decided_at, rejection_reason}` from the immutable decision receipt. No actor identity.                                                                                                                                                                                                                             |
| Owner application/result | Existing pending projection keys: `shop_id`, `name`, `slug`, `city_slug`, `description`, `city`, `region`, `neighborhood`, `address_line`, `phone`, `email`, `status`, `created_at`, `categories`, `trial_started_at`, `trial_ends_at`, `trial_remaining_days`; add only `decision` with the same three-field shape above                                           |
| Decision command result  | `shop_id`, `status`, `decided_at`, `rejection_reason`, `replayed`                                                                                                                                                                                                                                                                                                   |

Queue: pending, non-deleted, non-conflicted rows only, oldest `created_at` then UUID
first; keyset pagination defaults to 25, maximum 50. Validate the exact cursor and
limit shape. No search by owner identity, export, arbitrary sort or other status
filter. Authorization/filtering happens before pagination; cursors grant no access.
Admin detail allows pending and this milestone's decided active/rejected applications
for result recovery. It is not an all-shop directory. Suspended/deleted/unknown
targets return unavailable. No decision receipt for an unexpectedly already-active
row returns unavailable, never invented decision attribution or an editable form.

Nullable submitted values stay null. A missing subscription yields null trial
fields and `invalid_trial_snapshot` in admin detail, never an invented trial.
Owner outcomes likewise retain nullable trial dates/remaining days: rejecting a
missing-trial application must not hide its result.
`review_token` is present only for pending applications. `approval_blockers` is a
sorted, deduplicated array restricted to `owner_unavailable`,
`geography_unavailable`, `invalid_application_snapshot`, `invalid_trial_snapshot`;
it contains no user IDs or account diagnostics. A decided application has no token
and an empty blockers array. Trial remaining days use the database clock and
`max(0, ceil((trial_ends_at - now) / 86400 seconds))`, as the current dashboard does.

Shop `phone`/`email` are the **submitted business contact details**, shown only in
authorized detail/owner output and labeled accordingly; they are not proof of
contact ownership. They must never be filled from `auth.users` or `user_profiles`.
No queue contact fields, owner names/user IDs/account emails, member directory,
admin names/IDs, permissions JSON, session/factor/Auth records, tokens, billing
prices/payment/history, deposit settings, verification notes/documents or audit
contents. Original trial dates are the only subscription projection. Internal
review notes are **not collected or implemented** in this slice. A rejection reason
is explicitly owner-visible, not an internal note.

All pages/actions/projections are dynamic and private/no-store, using the existing
session and sensitive-output controls. No contact/reason logging, analytics,
URLs, Web Storage or raw evidence captures. Later fixtures use fictional contacts;
no MFA secret, QR, session material or captured email may enter screenshots/evidence.

## Decision transitions and eligibility

Both decisions require a non-deleted pending shop, the role/conflict checks, an
unchanged review token and no previous decision. Lock and re-read; UI eligibility
is advisory. A rejection additionally requires a trimmed **10–500 Unicode code
point** plain-text reason, no control characters, rendered as escaped text. Validate
identically in Zod and SQL. Approval requires `rejection_reason: null`; unknown or
protected fields reject the entire request. No separate internal reason exists.

Approval also requires:

- The original submitter still has an active, accepted `owner` membership in this
  shop. Do not create/repair/transfer ownership during review. A conflict or missing
  owner blocks approval; rejection can still close an otherwise reviewable pending
  application. No cross-user Auth lookup is added: owner verification is checked
  when that owner accesses their outcome, not exposed to an administrator.
- Submitted fields/categories still satisfy the onboarding constraints. The
  referenced catalog/version/locality and any supplied neighborhood are active,
  with valid parent/governorate/URL relationships. Null neighborhood remains valid.
  Unsupported or unavailable catalog data blocks approval; rejection does not
  require repairing it. Do not replace historical labels/URLs or adopt candidate
  mappings as a side effect. Real-data adoption remains a separate prerequisite
  for real applications; fictional fixture availability proves local mechanics only.
- The original subscription exists with `trial_started_at = shops.created_at` and
  `trial_ends_at = trial_started_at + 720 hours`. Expiry **does not block approval**.
  An inconsistent/missing trial blocks approval instead of being repaired. No
  financial configuration/entitlement override or change to subscription status.

| Operation | Atomic shop changes                                                                                                                                        | Fields explicitly preserved                                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approve   | `status = active`, `approved_by = current admin_users.id`, `approved_at = database decision time`, `rejected_reason = null`, `updated_at = same time`      | All submitted fields, `submitted_by`, `created_at`, verification fields, URL reservation, members/categories, subscription/trial/defaults/history |
| Reject    | `status = rejected`, `rejected_reason = validated owner-visible reason`, `approved_at = null`, `approved_by = null`, `updated_at = database decision time` | Same preserved fields and original trial; no refund of creation allowance                                                                         |

Both write one immutable decision receipt and one audit event with actor and time.
The receipt supplies rejection attribution without pretending `approved_at` means
rejected-at. No additional mutable shop rejection-attribution columns are needed.

**Active means application approved here, not published, verified, subscribed or
operationally ready.** No badge, verification field, paid period, trial restart,
booking capability or operational dashboard follows. The UI must say "Application
approved — operational access and publication are not enabled" and keep the URL
as reserved text. An expired trial remains expired and visible. No subscription
history event is written because no subscription change occurs.

This distinction is an implementation gate: current direct grants are closed,
but the historical RLS example exposes active shops publicly. Do not install it.
Prove that approval leaves anonymous/public/direct shop access closed and that
no existing consumer treats active alone as an operational entitlement. If that
cannot be preserved, stop the slice for a separately approved publication/access
design; do not silently add a publish flag or relax the boundary. Future public
profiles/booking must define their own eligibility contract before implementation.

Already-active/rejected targets cannot be decided again except an authorized exact
receipt retry. New decisions on them return `application_already_decided` (409).
Suspended/deleted targets are unavailable even for old receipt retries; this slice
does not unsuspend, restore, reverse, reopen or delete. Changed pending data returns
`application_changed` (409), requiring fresh detail and explicit confirmation.

## Owner result and rejected applications

DEC-044 approves this narrow extension of DEC-035: `/dashboard?shop=<uuid>` remains
read-only and lists pending, active and rejected applications for the caller's
**current active, accepted owner** membership, with live verified identity and
non-deleted shop checks. No MFA is imposed on ordinary owners. Suspended/deleted
shops remain unavailable. Display the current outcome, decision time and rejection
reason, original submission/trial and reserved URL; never the administrator's
identity or audit record. Do not expose a decision from a different shop.

Use a new `owner_shop_applications` RPC and a separate narrowly scoped projection
owner/policy. Keep `pending_shop_applications` and the submission command's existing
pending-only policies/semantics intact. Do not broaden the shared onboarding
function owner's table policies just to show outcomes. Preserve multiple-shop
selection and fail-closed handling of malformed, duplicate or foreign hints,
without falling back to another application's details. Reload/login recovers the
committed result; no notification/email or operational navigation is introduced.
Active/rejected results require a matching immutable receipt; inconsistent or
unattributed legacy state is unavailable, not a fabricated decision or pending
application. The new transaction must make that inconsistency impossible for its
own successful decisions.

**Rejected editing, resubmission, appeals and URL release remain deferred.** Show
the reason and that correction/resubmission is unavailable; do not promise a
support channel or invent one. A separate new application uses normal onboarding,
a fresh key and an available city/slug, subject to the same three-creation window.
It is not a reopening and does not erase the rejected shop. Rejection/approval
neither refunds quota nor releases the old URL. Submission-key replay after either
decision continues to deny; use the owner result view to resolve an unknown
submission outcome instead. The decision ledger is separate from submission
idempotency/accounting and never consumes or resets a creation allowance.

## Restricted command, concurrency and audit

Approved callable surface (implementation targets):

- `admin_shop_application_queue(cursor, page_size)` and
  `admin_shop_application_detail(shop_id)`: independent business-role and MFA
  checks; exact read projections above. No arbitrary target user parameter.
- `decide_shop_application(request_id, shop_id, expected_review_token, decision,
rejection_reason)`: `decision` is exactly `approve` or `reject`; UUID request/shop
  IDs and a versioned SHA-256 token are mandatory. No actor, status, approval time,
  member, subscription, verification or audit arguments. One strict CSRF/Origin-
  protected POST Server Action invokes it; direct PostgREST calls face the same SQL
  authorization/validation. No duplicate REST mutation implementation is needed.
- `owner_shop_applications()`: zero-argument, caller-owned result projection.

The database builds `review_token` as a versioned digest of canonical application
fields in the detail projection, sorted categories, original submitter identity
(not returned), original owner's membership eligibility, catalog active/parent
facts and original trial dates. Include status/deletion and `updated_at`; exclude
clock-derived remaining days, `approval_blockers`, `decision` and the token itself.
An owner/catalog/category/contact/trial change must
invalidate a pending token. It is a stale-review guard, not an authorization token.

Use one transaction and a private immutable `shop_application_decisions` receipt
table. Require unique `shop_id` and unique `(actor_user_id, request_id)`; store
database-generated decision ID, actor user/admin IDs, role-at-decision, shop ID,
request ID, normalization version, normalized payload hash, reviewed token,
outcome, owner-visible reason and database decision time. Retain receipts with
their shops; no expiry, UPDATE/DELETE API or normal-client table access. Actor
attribution must remain durable; any future admin/account deletion policy must
respect the existing `approved_by` foreign key and retained audit history.
Normalization version 1 hashes exactly canonical `shop_id`, `expected_review_token`,
`decision` and `rejection_reason`: UUIDs use database canonical spelling, reasons
are trimmed without case folding, approval reasons are null. The request ID is
the ledger key, not a mutable payload field. Use deterministic JSON key/category
ordering for both fingerprints and retain the normalization version for retries.

Transaction protocol:

1. Validate provider identity at the server; SQL independently checks current
   admin readiness and the owner-admin role before touching business state.
   Reject malformed/extra input fields. Serialize requests for `(actor, request_id)`
   using a private namespaced transaction advisory lock; it is not a quota.
2. Derive the target's submitter internally. Respect onboarding's existing lock
   order: submitter's submission-actor guard, target shop, then relevant membership
   rows in stable UUID order. Take no actor guard after a shop lock. This coordinates
   decisions with pending submission replays; do not change their private ledger.
   Take the request lock before these locks in every decision call. Bounded lock
   waits fail as retryable failures, never success. No client chooses lock identities.
3. After all waits, take a **fresh READ COMMITTED authorization snapshot** for
   live admin role/membership, email, session/exact TOTP factor, target conflict,
   lifecycle and, for a new decision, token and eligibility. Exact receipt retries
   need current authorization and the recorded shop outcome, not renewed catalog
   eligibility. Do not reuse a pre-lock helper result. New
   commands are VOLATILE; the existing stable readiness helper is evaluated in
   this new statement, not cached across statements. Future application/category/
   membership writers must acquire the shop lock before dependent mutations;
   none are introduced here. No Auth writes/locks or provider triggers are added.
4. An existing receipt succeeds only for the same actor/key and exact normalized
   payload, with current authorization and the shop still in its recorded outcome.
   Return the original time/result with `replayed: true`. Do not compare its old
   pending token to a newly decided token. Different payload under the key returns
   `decision_key_reused` (409), without another receipt or audit event. Check access
   before revealing receipt conflicts; keys never grant target access.
5. For a new key, a pending unchanged/eligible target transitions once. Capture one
   database time for shop, receipt and audit. A different actor/key asking for the
   same decision gets `application_already_decided`; it does not inherit the first
   actor's receipt. Concurrent approve/reject or two approvals have one winner.
6. Insert the append-only audit and receipt in the same transaction as status.
   Any audit/receipt/constraint failure rolls everything back. Never return success
   after catching it, perform follow-up audit outside the transaction, or emit a
   success side effect before commit. Accounts and unrelated shops stay unchanged.

Extend the existing audit constraints for exactly `shop.application_approved` and
`shop.application_rejected`, actor type `admin`, preserving submission events with
actor type `user`. Add nullable `actor_admin_id` for legacy entries and enforce it
for the two new actions; derive it and `actor_user_id` from the current membership.
Audit `details` contains only decision ID, request ID, before/after status and the
review token. Reason lives in the receipt/shop, not duplicated in logs/audit JSON;
no contacts, MFA/session secrets or client-authored audit facts. Deny all normal
client audit INSERT/UPDATE/DELETE, including an otherwise eligible administrator.
The command role gets INSERT only; no audit browser/directory is added.

**Revocation ordering is an explicit approved guarantee, not commit-time cancellation.**
A revocation committed before step 3's fresh snapshot must deny, including one
committed while the decision waits for its shop/member lock. A revocation committed
after that authorization point may coexist with a decision that commits afterward;
the decision was already authorized, as in the existing MFA contract. Subsequent
reads/retries/decisions must deny. Recheck even an exact replay. Do not claim an
old token changed, or that a final application-level check closes this race.
Stronger "any revocation before COMMIT wins" would need a separately reviewed
coordination protocol with provider-managed Auth writes and is not silently
promised. This timing choice is approved in DEC-046 (P7).

This approved snapshot/lock protocol is informed by PostgreSQL 17
[Read Committed semantics](https://www.postgresql.org/docs/17/transaction-iso.html),
[function volatility](https://www.postgresql.org/docs/17/xfunc-volatility.html) and
[row/advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html), checked
2026-10-14 for the repository's major-version pin. Those references explain the
mechanisms, not proof that a future RPC implements the guarantee. Barrier-controlled
independent-connection acceptance must prove both sides of the authorization point.

Stable outcomes: `invalid_review_request` (400), `not_authorized` (403; server
unauthenticated entry uses existing login handling), `application_unavailable`
(404, absent/conflicted/suspended/deleted), `application_changed`,
`application_not_eligible`, `application_already_decided`, `decision_key_reused`
(409). Sanitized `temporarily_unavailable` (503) covers execution/lock/transport
failure, never a verified business denial. Direct RPC tests assert HTTP/SQL error
mapping; unexpected backend errors fail acceptance. A transport timeout is an
unknown outcome: retain the same key and frozen payload in component memory,
retry or reload authorized detail. Do not automatically retry with a new key or
clear the reason while outcome is unknown.

Transport clarification: the HTTP mappings above are asserted at the PostgREST
RPC boundary. Next Server Actions use their transport envelope with the same
structured business errors. Next 15.5.27 can stream a generic `notFound()` HTML
view with HTTP 200 after headers have been sent, or HTTP 404 without streaming
([official behavior](https://nextjs.org/docs/15/app/api-reference/file-conventions/not-found)).
HTML acceptance must assert the same unavailable view for forbidden/unknown
targets, no application fields or decision form, and separately retain strict
RPC denial/status checks. A streamed 200 is never evidence of authorized access.
This clarifies transport handling; it changes no action or disclosure permission.

## Authorized implementation and acceptance plan

Plan **two ordered forward migrations**, preserving all five existing migrations:

1. Review storage: private immutable decision receipt, uniqueness/checks/indexes,
   compatible audit constraints/attribution, closed grants and forced RLS from
   creation. No data import, admin fixture or subscription changes.
2. Restricted commands/projections: role/conflict/eligibility/token helpers, four
   public RPCs above, dedicated non-login/non-inheriting/non-BYPASSRLS owners,
   column privileges and RLS. The review role may read only necessary shop/catalog/
   category/member/trial columns and its own admin `id/user_id/role/is_active`;
   it invokes the established readiness helper without new Auth table access.
   It may UPDATE only status/approval/rejection/updated-at shop columns plus
   narrowly necessary lock columns, and INSERT receipts/audit. The separate owner
   projection role has no mutations. No function owner owns tables; empty fixed
   search paths, qualified objects, explicit execute revocations and no inherited
   service role. `admin_users` stays closed to direct ordinary-client access.

Public callable grants go only to `authenticated`, with authorization inside the
body. Restrict private helpers to their function owners. Review pending-to-active
RLS USING/WITH CHECK and receipt replay access explicitly; adding a role predicate
must not accidentally grant blanket UPDATE or broaden existing onboarding policies.
Regenerate public TypeScript types against the reconstructed disposable catalog;
validate exact projected JSON with strict schemas. No fabricated generated types.

Application work: Server Component queue at `/admin/shops` and detail at
`/admin/shops/[id]`; a small confirmation/rejection Client Component and one protected
Server Action; `lib/admin/shop-review` policy/server/action modules with focused
tests and externalized copy. Entry/navigation appears only after a capability
check; every direct route/action rechecks. Reuse existing login → `/admin` → MFA
entry; do not widen arbitrary login-return URLs. Extend the owner `/dashboard`
loader/schema/copy for the new projection, keeping the pending RPC available.
No review notes, document screen, subscription actions, public profile or admin
overview. An approved application must not navigate into an operational dashboard.

### Required acceptance for that implementation

| Area                       | Required positive and negative evidence                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reconstruction/permissions | Seed-free owned disposable rebuild; new migration atomic rollback; exact tracking and subsequent no-pending apply; live generated types; function ownership, effective column grants, RLS and audit immutability. No fixture administrator or geography in migrations/seeds.                                                                                                                 |
| Genuine actors             | Auth signup/local confirmation/password login/TOTP AAL2, separate fixture provisioning; owner-admin success and partner/employee/ordinary/shop-owner denial, including genuine non-admin MFA and forged role/permissions metadata. AAL1 and enrollment-only deny all four capabilities.                                                                                                      |
| Live authorization         | Inactive/deleted/downgraded admin membership, removed confirmation, revoked session, removed exact factor with old AAL2 token; direct route, Server Action, PostgREST and genuine-claim SQL checks. No synthetic JWT authority. Reuse unchanged MFA tests; do not redo a broad MFA review.                                                                                                   |
| Conflict/privacy           | Submitter, owner, manager, staff, inactive member and unaccepted invitation excluded from queue/detail/commands/replays; unrelated reviewer succeeds. Exact response key assertions, no owner/Auth/billing/audit leaks, no global count; list/detail permissions tested independently from decisions.                                                                                        |
| Direct/field boundary      | Anonymous/non-admin/AAL1 and eligible-admin raw table reads/DML denied; protected and mixed shop/subscription/member/audit payloads fail atomically with persisted-state comparison. CSRF/missing or foreign Origin and non-POST mutations deny; no client-controlled audit actor/time.                                                                                                      |
| Eligibility/lifecycle      | Null neighborhood succeeds, invalid/inactive/mismatched catalog blocks approval, missing owner blocks approval, eligible pending rejection works despite those blockers; stale token, suspended/deleted and already-decided behavior. Expired trial approves without trial/status/paid-period changes. Active alone exposes no public or operational access.                                 |
| Concurrency/retries        | Independent connections and distinct genuine admin sessions race approve/reject and approve/approve; one receipt/audit/transition. Same actor/key/payload returns one original and matching replay; changed reason/decision/target/token under a key fails. Different-key same-decision conflicts. Submission replay versus decision follows the existing lock order and quota is unchanged. |
| Revocation in flight       | Barrier holds shop/member lock, commits membership/role/email/session/factor revocation, then releases: denied with no decision writes. Separately pause after the authorization point using owned test-only fault coordination, commit revocation, observe permitted already-authorized completion and denied next request. No production RPC delay/test switch.                            |
| Rollback                   | Inject receipt/audit failure only through privileged owned fixture setup; status, attribution, receipt and audit all roll back, existing shops/accounts/trials and submission allowance unchanged; retry succeeds after removing the fault. Record exact failures, not only caught exceptions.                                                                                               |
| Owner results              | Two owners and multi-shop selection through pending/active/rejected, reload/new login, original trial/URL and reason display; foreign/invalid/duplicate selection, inactive/unaccepted/non-owner membership and unverified owner deny. Suspended/deleted outcomes unavailable; legacy pending projection and submission replay still exclude decided shops.                                  |
| Browser/accessibility      | Real MFA reviewer opens queue/detail, keyboard confirmation/reason errors and focus, visible pending/loading/unknown-outcome retry, decision result and owner refresh; 390px/1440px layouts, no overflow, semantic labels and escaped text. No sensitive screenshots/traces/storage/logs. Approval/rejection messages must not promise live service, billing or notification.                |
| Regressions/evidence       | Affected identity/account/onboarding/MFA SQL/API/browser checks plus focused unit tests, formatting/lint/typecheck/build. One focused review of new decision boundaries and corrections. Record commands, actual failures/successes, source hashes, evidence reuse and scoped cleanup.                                                                                                       |

Extend the **existing guarded harness**, not a new unguarded database runner.
The guarded modes are `shop-review-db` / `shop-review-all`. Discover
commands through pinned local `--help`; keep Node 20.20.2, npm 10.9.2 and Supabase
CLI 2.110.0/dependency pins. First capture a fresh read-only engine/resource baseline,
then use newly owned disposable targets and install clearly fictional geography
and privileged admin membership fixtures only after seed-free reconstruction.
Ordinary sessions perform all assertions. Preserve persistent `maw3ady-local-65db96c`,
ERP/MSP, image-delivery and every unrelated running/stopped resource. Ownership-
verified cleanup must leave no preview and compare with that fresh baseline.
No remote Supabase, shared-engine/WSL maintenance or deployment is part of the plan.

## Approval table — P1–P7 approved; G1 retained

The user approved P1–P7 and explicitly authorized implementation and disposable
acceptance. The last column records required implementation conditions; it does
not request policy approval again. G1 still blocks real/production activation.

| ID / approved boundary            | Approved policy                                                                                                                                  | Alternatives                                                                                     | Consequence                                                                                                         | Required condition / separate gate?                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| P1 — Action authority             | Owner-admin role only for each of list, detail, approve, reject; current live AAL2 without an extra per-decision prompt; ignore permissions JSON | Partner read-only or decisions; delegated employee capabilities; fresh step-up for each decision | Smallest role surface; partner/employee wait; broader D2 stays open                                                 | Yes                                                                        |
| P2 — Self-review                  | Exclude submitter and any recorded membership, including inactive/unaccepted, from all four operations                                           | Deny decisions only; active affiliations only; fuller historic-conflict registry                 | No override; another non-conflicted reviewer is needed; purged/undisclosed history is not detectable                | Yes                                                                        |
| P3 — Data/reason                  | Exact projections above; submitted contacts in detail only; mandatory owner-visible 10–500-character rejection reason; no internal notes         | Coded reasons only; separate private notes; wider identity access                                | Owners receive an explanation without an identity/audit directory                                                   | Yes                                                                        |
| P4 — Approval meaning/eligibility | Pending→active only with intact original owner, valid active geography and original trial; expiry allowed; no publication/operations/entitlement | Wait for operational readiness; reject expired trials; change status model                       | Active is approval only; legacy active-public RLS is forbidden; trial still runs from creation                      | Yes; inability to preserve closed active access is a stop condition        |
| P5 — Owner outcomes               | Narrow DEC-035 extension to read own pending/active/rejected applications through separate projection; suspended/deleted remain unavailable      | Separate result page; retain pending-only UI                                                     | Decision does not make the application disappear; no operational powers                                             | Yes                                                                        |
| P6 — Rejected lifecycle           | No edit/reopen/resubmit/appeal or URL release; a genuinely new submission follows unchanged quota/key/URL rules                                  | Audited revision/resubmission retaining identity; URL-release process                            | Rejected URL remains reserved; three-creation limit and pending-only submission replay unchanged                    | Yes                                                                        |
| P7 — Decision consistency         | One receipt/audit; exact same-actor/key retry only; fresh post-lock authorization point; no retrospective cancellation                           | Cross-key same-decision success; stricter commit-time revocation coordination                    | One winner, truthful attribution, explicit concurrent-revocation window; stronger guarantee needs additional design | Yes                                                                        |
| G1 — Real-world gates             | Keep real provisioning, recovery/delegation, real catalog adoption/publication model, nationwide completeness and production acceptance separate | Expand into those milestones first                                                               | Local fictional mechanics can proceed after P1–P7; real-shop rollout cannot                                         | No for authorized disposable mechanics; yes for real/production activation |

No reviewer sign-off, real administrator or maintenance owner is assigned here.
Unresolved geography mappings/parents and unapproved URL alternatives remain
unchanged. Keep D2's broader authority/recovery/provisioning and ISS-016–020 open.
Local onboarding acceptance remains **onboarding mechanics verified with fictional
locations**. Exclude admin team management, MFA recovery, financial overrides,
verification documents/badges, services, booking, notifications and real data import.

## Evidence and documentation validation

The original contract task was documentation only; its historical entry remains in
[DONE.md](../../DONE.md). The subsequent user authorization covers implementation
and disposable runtime acceptance in [SHOP_APPROVAL.md](SHOP_APPROVAL.md).
Validate documentation with pinned Prettier, local Markdown target/anchor checks
and `git diff --check`. Historical results do not establish new runtime behavior.

The second forward migration preserves the existing MFA helper's identity, owner
and narrow privileges while changing timed checks to `clock_timestamp()`. The
outer command's `statement_timestamp()` does not advance during lock waits.
A separate post-lock SQL statement supplies fresh MVCC visibility; an observed
session-expiry barrier tests the clock independently of committed revocation.
No new Auth writes, provider triggers or application test switches are introduced.
