# Owner service management — approved implementation contract

**2026-10-14 — S1–S6 approved; implementation and isolated local acceptance authorized.**
DEC-047–052 record the user’s explicit approval of the detailed rules and
limitations below. Original recommendation/alternative wording is retained for
traceability; it is no longer an outstanding approval request. Implementation
and isolated local verification are complete in
[OWNER_SERVICES.md](OWNER_SERVICES.md), with explicit fresh/reused evidence.
Acceptance is isolated service mechanics with fictional locations; wider gates
remain open.

The original documentation-only task inspected the baseline below. This task
inherits its nine modified documents and this contract, preserves their hashes
and historical evidence, and adds only the approved private-catalog capability.

Inspected baseline: `C:/Users/USER/Desktop/Maw3ady`, clean `main`, empty index,
HEAD `27aa5ab15ae5e9a61f555c12371cac5f8bc62d30`, origin
`https://github.com/Maw3ady/maw3ady.git`. The seven existing migrations, generated
types, owner/admin helpers, subscription and audit records, dashboard/routes and
nearby tests were inspected. No service table, service command or service route
exists at this baseline. Historical acceptance is not service acceptance.

## Sources, conflicts and current boundaries

Read [AGENTS.md](../../AGENTS.md), the [readiness addendum](../reference/00_Development_Readiness_And_Conflict_Resolution.md),
[decisions](../../DECISIONS.md) and trackers in the mandatory order. Relevant
source conflicts and the proposed resolution are explicit here:

| Source                                                                                                                                                                                                                               | Current fact or conflict                                                                                                                                                                                                               | Resolution for this proposal                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEC-009/011/031; [account evidence](ACCOUNT_AUTH.md); [owner server reads](../../lib/shops/server.ts)                                                                                                                                | Verified identity and memberships are authoritative; server-only HttpOnly sessions already exist.                                                                                                                                      | Reuse the session system; add only the narrower service capability below. No browser Supabase client, service-role application client or metadata authority.                                                                 |
| DEC-035/043/044; [review contract](SHOP_APPROVAL_CONTRACT.md); [owner dashboard](../../app/dashboard/page.tsx)                                                                                                                       | Approval and read-only outcomes do not authorize operations.                                                                                                                                                                           | S1 would extend **only private service management** for approved shops. Application outcomes, pending-only onboarding policies and replay semantics remain unchanged.                                                        |
| [Aggregate migration](../../supabase/migrations/20261010000002_pending_shop_aggregate.sql), [onboarding command](../../supabase/migrations/20261010000003_onboarding_commands.sql), [generated types](../../types/database.types.ts) | Trial records exist; paid lifecycle, invoices and renewal commands do not.                                                                                                                                                             | S2 computes trial eligibility from current database facts/time; it implements no billing lifecycle or repair.                                                                                                                |
| Readiness §26 versus [business logic §5](../reference/08_Business_Logic.md#5-subscription-lifecycle)                                                                                                                                 | Canonical billing rule gives seven days after failed/missing payment, then past_due/suspended. The older job example instead expires trials and later expires past_due subscriptions. Neither defines this private-catalog permission. | Preserve the canonical seven-day **billing** rule. Recommend no automatic trial extension for this slice. Paid/grace eligibility requires a later billing contract; do not copy the old job or relabel states.               |
| [Logical service schema](../reference/Mawaedi_Schema_Complete.md#services), [forms](../reference/13_Forms_And_Validation.md), [API §5](../reference/07_API_Reference.md#5-services--staff-management)                                | Examples include default online booking, deposits, photos and relationship editors. SQL positivity rules are weaker than form limits.                                                                                                  | S3 adopts an explicit private subset with matching SQL/server constraints. All excluded fields are rejected, not displayed as inert controls. Legacy field limits are source-informed proposals, not new approved decisions. |
| [RLS examples](../reference/03_RLS_Policies.md#services); [security examples](../reference/15_Security.md#3-authorization)                                                                                                           | Broad owner/manager/admin writes and public active-service reads would exceed current authority. Older membership example omits accepted membership.                                                                                   | Owner-only, active accepted membership, closed direct tables and exact RPC projections. No public policy or generic admin/manager grant.                                                                                     |
| [Price-history example](../reference/04_Database_Functions.md#service-price-history) and logical schema                                                                                                                              | Mutable effective-until rows and cascading deletes can erase context; buffers are omitted.                                                                                                                                             | S5 proposes append-only price/duration/buffer snapshots keyed by service version; derive interval ends from successors. Retain history and receipts on archive; no cascade deletion.                                         |
| [Schema/security review](SCHEMA_SECURITY_REVIEW.md), F01/F02/F03/F09/F16/F17 and transaction proposal                                                                                                                                | Field grants, tenant relationships, live authorization and history require bounded implementation evidence.                                                                                                                            | Apply only the service-specific gates; do not claim the whole review or ISS-019 resolved.                                                                                                                                    |

The existing `verified_shop_actor()` checks live email confirmation only; the
owner-result wrapper adds no session-liveness predicate. The existing server
`verifiedIdentity()` calls provider `getUser()`. Neither is evidence of the new
service database session check proposed in S1. The admin helper already checks
live sessions and exact TOTP factors, but also requires admin membership: **do
not reuse it as shop-owner authority or broaden it**. [Admin MFA](ADMIN_MFA.md)
and [review acceptance](SHOP_APPROVAL.md) remain the authority for their completed
scopes, including the documented post-authorization revocation limitation and
provider `401 / insufficient_aal` recovery limitation.

## S1 — Actor, shop and capability matrix

Recommended service identity: provider-validated normal account session, current
confirmed email, non-deleted/non-anonymous/non-banned user and current matching
Auth session. At the SQL authorization point, check JWT subject/session identity,
token expiry, live session existence and `not_after`; reject recovery AMR. JWT
signature/issuer verification remains the provider/PostgREST boundary, not a
client-supplied claim parser. **Pinned-provider implementation correction:** GoTrue
2.193.0 issues OTP AMR for both confirmation and recovery. Require positive
`password` AMR for this existing normal-login capability, retaining the explicit
recovery exclusion. OTP-only sessions are insufficient, including confirmation;
log out and sign in with the password before private catalog access. This does
not alter account/onboarding flows or authorize future OAuth/magic-link access.
No new MFA requirement for shop owners: genuine
AAL1 and AAL2 normal sessions are eligible. An administrator who also owns a shop
uses this **shop membership** capability, with no administrative override.

Every operation also requires the caller's current `shop_members.role = owner`,
`is_active = true`, non-null `accepted_at`, and an undeleted `shops.status = active`
with a matching immutable approval receipt. Require receipt outcome `active`,
receipt time equal to `approved_at`, and receipt admin attribution equal to
`approved_by`; inconsistent active state is unavailable, never repaired. The
caller need not be the original submitter if a legitimate accepted owner record
exists. This does not implement ownership assignment, transfer or invitation.

| Caller and target                                                                                                     | List            | Detail, including archived service | Create         | Update fields/order | Activate/deactivate | Archive            |
| --------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------- | -------------- | ------------------- | ------------------- | ------------------ |
| Verified active accepted shop owner; approved non-deleted shop; eligible trial                                        | Allow           | Allow                              | Allow          | Allow live service  | Allow live service  | Allow live service |
| Same owner/shop, expired or unavailable entitlement                                                                   | Allow read-only | Allow read-only                    | Deny new write | Deny new write      | Deny new write      | Deny new write     |
| Same owner, pending/rejected/suspended/deleted or unattributed active shop                                            | Deny            | Deny                               | Deny           | Deny                | Deny                | Deny               |
| Manager/staff, including accepted active membership                                                                   | Deny            | Deny                               | Deny           | Deny                | Deny                | Deny               |
| Platform admin owner/partner/employee without qualifying shop ownership                                               | Deny            | Deny                               | Deny           | Deny                | Deny                | Deny               |
| Foreign owner, inactive/unaccepted/deleted membership, anonymous/unverified/recovery/revoked session, forged metadata | Deny            | Deny                               | Deny           | Deny                | Deny                | Deny               |

An exact committed retry is the limited read exception in S5, not a new write.
Membership/admin permissions JSON, hidden navigation and arbitrary shop hints
confer no authority. Apply the same predicate independently in every server
page/action and database RPC, and tenant-scoped RLS under restricted function
owners. Return indistinguishable unavailable responses for foreign/missing shops
and service IDs; never fall back to a different shop. A valid owned shop with a
foreign service ID is also unavailable. Never return another shop's counts.

**Precisely extended restrictions:** DEC-043's no-operational-access boundary
would gain only private catalog commands and `/dashboard/services` navigation
for this matrix. DEC-044's existing application projection stays read-only with
its existing fields. No generic full-dashboard access, shop/contact/category
editing, staff/manager powers, admin service editor, publication or booking
follows. Pending/rejected application rules in DEC-045 remain unchanged. Do not
change `maw3ady_shop_command`'s pending-only RLS to make this work.

## S2 — Trial and subscription entitlement

### Implemented state, not the broader logical model

`public.subscriptions` has one non-null unique `shop_id`, an ID, status enum
`trialing | active | past_due | cancelled | suspended | expired`, billing period
`monthly | annual`, positive `numeric(10,2)` price, non-null trial dates,
nullable current-period dates, cancellation fields, suspension fields, grace
end, annual-refund fields and creation/update timestamps. The current constraint
enforces `trial_ends_at = trial_started_at + interval '720 hours'`; it does **not**
alone enforce start equals shop creation, period ordering or a consistent state
machine. Do not infer entitlement from enum existence or generated TypeScript
nullability.

Onboarding atomically initializes status `trialing`, monthly price $35, trial
start equal to shop creation and end exactly 720 hours later. Paid-period/grace/
cancellation/suspension/refund dates are null; cancellation/refund flags are false.
`subscription_history` currently accepts only event `created`. Platform settings
fix a 30-day trial and command validation requires $35 monthly/$357 annual prices.
There is no implemented payment proof, renewal, cancellation or expiry job.
Approval preserves the complete original subscription, even after trial expiry.
Existing owner output contains trial dates/remaining days only, not entitlement.

### Proposed behavior

Let `t` be database `clock_timestamp()` sampled at the fresh authorization point
after lock waits. A writable trial requires one subscription whose original trial
start equals shop `created_at`, end equals start plus 720 hours, and
`trial_started_at <= t < trial_ends_at`, with status `trialing`. It must have null
current-period start/end, grace end, cancellation and suspension timestamps/
reasons/actor, false `cancel_at_period_end` and `annual_refund_used`, and null
`annual_refund_used_at`. These are the initialized trial facts, not a paid-period
inference. Billing price/period are not authorization evidence and are not exposed;
their existing constraints remain. No subscription field is writable here.

| Current state, assuming S1 read authority                                                            | Read | New write | UI/access reason          |
| ---------------------------------------------------------------------------------------------------- | ---- | --------- | ------------------------- |
| Consistent trial; start ≤ t < end                                                                    | Yes  | Yes       | `trial_available`         |
| Same trial at exactly end or later, even if status still says trialing                               | Yes  | No        | `trial_expired`           |
| Status expired, intact original dates and t ≥ end, no conflicting lifecycle facts                    | Yes  | No        | `trial_expired`           |
| Missing/malformed dates, future trial start, unexpected lifecycle facts or expired status before end | Yes  | No        | `entitlement_unavailable` |
| Active, past_due, cancelled or suspended subscription, including future current-period/grace dates   | Yes  | No        | `entitlement_unavailable` |

Keep original valid trial dates visible. If their integrity check fails, project
both as null and show unavailable; never synthesize or repair dates. A missing
subscription does not hide retained private services from an otherwise authorized
owner. Shop suspension/deletion still denies **all** service reads regardless of
subscription state. Clock-derived eligibility is checked on every request, so a
stale `trialing` string or an old enabled button cannot extend access. No cron,
status rewrite, trial reset or commercial entitlement is needed for enforcement.

**Seven-day reconciliation:** readiness §26 governs failed/missing invoice
payments; it must not be shortened or replaced by the older example's `expired`
transition. This slice has no invoice/payment due event or trusted paid entitlement.
Recommend that the original free trial ends at its exact recorded end, with no
invented `+7 days` or trust in `grace_period_ends_at`. Applying grace to private
catalog writes after a free trial is an unresolved product choice, not settled by
the billing text. The recommended S2 explicitly excludes it. The alternative is
to authorize that extension and define its start/end and eligibility, or defer
this slice until billing entitlement exists. An owner approved after expiry gets
read-only access and cannot create their first service; the UI must state this
limitation without a nonfunctional pay/renew/support action. There is no renewal
path in this milestone. This consequence must be approved, not hidden.

## S3 — Exact service fields and projections

The user approved the limits below in S3 (DEC-049). The basis/status column
preserves how each limit was sourced in the original proposal; it is not a
remaining approval gate. Tenant isolation, server validation, category vocabulary
and USD/time discipline remain inherited approved requirements.

| Writable field     | Exact proposed rule                                                                                                                     | Basis/status                                                                                      |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `category`         | One of `barber`, `hair_salon`, `nails`, `makeup`, `spa`, and present in this shop's current `shop_categories`                           | Implemented enum; membership requirement proposed, enforced by composite FK `(shop_id, category)` |
| `name`             | Trim outer ASCII spaces; 2–100 Unicode code points; plain text; no control characters                                                   | Limits from legacy forms, proposed adoption with explicit normalization                           |
| `description`      | Null or same trimming, 1–1000 code points, plain text/no controls; empty becomes null                                                   | 1000 from forms; null/normalization proposed                                                      |
| `price_usd`        | Canonical decimal string at API boundary; 0.00–10000.00 inclusive, at most two fractional digits; SQL exact numeric, no silent rounding | Nonnegative USD/two decimals from examples; $10,000 cap proposed                                  |
| `duration_minutes` | Required integer 5–720 inclusive                                                                                                        | Legacy form bounds proposed; do not replace with weaker SQL `> 0`                                 |
| `buffer_minutes`   | Integer 0–60 inclusive, create default 0; one trailing buffer, no before-buffer control                                                 | Legacy form limit and duration-plus-buffer example; proposed interpretation                       |
| `display_order`    | Integer 0–9999 inclusive, create default 0; ties allowed and ordered by ID                                                              | Field from schema; bounds/tie policy proposed                                                     |

Control characters mean U+0000–001F and U+007F–009F, including tabs/newlines, in
both server and SQL validators. Preserve case/internal spaces and other Unicode;
no implicit transliteration or Unicode normalization. Descriptions are single
plain-text values, not HTML/Markdown. Duplicate service names are permitted;
distinct UUIDs preserve identity. No service slug/URL key or separate category
catalog is introduced. Category choices are the existing shop's categories;
changing shop categories remains excluded. No 5/15-minute step is imposed:
DEC-014's 15-minute **availability slot** does not define service duration units.
Duration plus buffer can reach 780 minutes; this stores private planning data,
not a promise of availability or a booking engine.

Money: accept strings matching `^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$` plus the bound;
normalize to two decimals before hashing/storage/output. Reject exponent/sign/
comma/whitespace/NaN/infinity, numeric JSON prices and extra precision; never use
binary-float rounding to accept an invalid input or rely on a scale-limited
numeric cast for validation. Store an unconstrained `numeric` with non-null,
range and exact-cent (`value = trunc(value, 2)`) checks, so direct elevated fixture
writes cannot silently round a third fractional digit.
Integer JSON fields must be integers of the stated range, not booleans, strings,
null, NaN or fractional coercions. Missing required values fail. SQL and Zod use
the same vectors, including Unicode code-point lengths rather than UTF-16 length.

Database-owned fields: `id`, `shop_id` binding, integer `version`
(1–2147483647, starts at 1), `is_active`, `deleted_at`, `deleted_by`, `created_by`, `updated_by`,
`created_at`, `updated_at`. Tenant is supplied as a selector, authorized and then
bound internally; never writable as a service field. Separate activation/archive
commands derive lifecycle fields. IDs/actors/times/versions/history/audit cannot
be supplied as editable fields. Reject whole requests containing unknown,
protected or mixed authorized/unauthorized fields, including any deposit/photo/
staff/add-on/resource/booking/publication attribute.

Exact response definitions (no `SELECT *`, whole-row JSON or implicit relations):

| Projection                | Exact keys                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Context                   | `shop_id`, `shop_name`, `categories`, `access`                                                                                              |
| `access`                  | `can_write`, `reason` (`trial_available`, `trial_expired`, `entitlement_unavailable`), `trial_started_at`, `trial_ends_at`, `evaluated_at`  |
| List item                 | `service_id`, `category`, `name`, `price_usd`, `duration_minutes`, `buffer_minutes`, `display_order`, `is_active`, `archived_at`, `version` |
| List envelope             | `context`, `items`, `next_cursor`                                                                                                           |
| Detail                    | All list-item keys plus `description`, `created_at`, `updated_at`                                                                           |
| Detail envelope           | `context`, `service`                                                                                                                        |
| Mutation receipt response | `shop_id`, `service_id`, `operation`, `version`, `changed_at`, `replayed`                                                                   |

`archived_at` projects `deleted_at`; it is null for live services. `categories`
is a sorted unique enum array. IDs are UUIDs, versions positive bounded integers,
money two-decimal strings, timestamps UTC instants displayed in `Asia/Beirut`.
List default is live services (active and inactive); filters exactly
`current | active | inactive | archived`. Sort ascending `(display_order, id)`;
cursor exactly `{display_order, service_id}`, page size default 25/max 50. Validate
cursor, limit and filter; filter/authorize before pagination. No global counts,
search, bulk reorder, bulk activation or export. Paging is a current view, not a
snapshot: edits/order changes between pages can move rows; reload starts over.
Client resets cursor on shop/filter change. Cursor values never confer access.

No account/member/admin identity directory, subscription billing/status/price
record, review reason/contact data, audit JSON, history actor IDs or Auth/session
material enters these projections. Price/duration history is persisted for
integrity but has no owner-history browser/API in this slice. Pages, action
responses and RPC-backed reads remain private/no-store; no service payloads in
logs, analytics or URLs. URLs contain only validated shop/service/filter/cursor
selectors, never descriptions, prices or mutation payloads.

## S4 — Internal lifecycle, archive and excluded controls

Create an **inactive** live service. Updating editable fields does not activate
it. Explicit set-active/set-inactive preserves all other fields, requires write
entitlement and increments version once on an actual change. An active service
is only marked usable within the private catalog: no public route, anonymous
read, online booking, staff qualification or operational readiness is implied.
Do not add an `is_bookable_online` column defaulting true; omit publication and
booking fields/controls entirely until a separate contract authorizes them.

Archive is terminal in this slice: set `is_active = false`, `deleted_at` and
`deleted_by` from the database actor/time, increment version and retain the row.
Archived services remain selectable in the owner's archive filter/detail while
S1 permits reading; they cannot be edited, activated, restored or hard-deleted.
An exact committed retry is still recoverable under S5. Another archive request
with a new key returns `service_archived`, not a second event. No clone/restore/
delete endpoint. A new independent service has a new identity, not resurrection.
No service-count quota is proposed; the existing **shop creation** limit and shop
URL reservations are untouched. Retain rows, receipts, audit and history without
automatic purge in this slice. This is not a production legal retention policy;
future account/shop erasure and retention rules must handle existing restrictive
foreign keys rather than cascade away evidence.

## S5 — Commands, retry, stale edits and atomic history

Proposed four authenticated RPCs, with matching strict server schemas:

1. `owner_service_catalog(shop_id, filter, cursor, page_size)` — list/context.
2. `owner_service_detail(shop_id, service_id)` — detail/context.
3. `create_owner_service(request_id, shop_id, fields)` — create. Exact `fields`
   are the seven writable fields above; description/buffer/order may be omitted
   only here and normalize to null/0/0.
4. `change_owner_service(request_id, shop_id, service_id, expected_version, change)`
   — strict discriminated object: `{operation: 'update', fields}` (all seven
   fields required), `{operation: 'set_active', is_active: boolean}`, or
   `{operation: 'archive'}`. Other keys/operations fail atomically.

Use POST Server Actions with the existing CSRF/Origin/input/private-output
conventions; PostgREST callers face independent SQL authorization/validation.
Do not add duplicate REST mutation implementations. Require UUID request/shop/
service IDs and positive integer expected versions. New changes use locked-row
version comparison; timestamps and browser state are not concurrency guards.
One changed service increments once; stale edits return `service_changed` without
applying any fields. Two distinct-key edits from the same version have one winner.
A new-key request that changes no value returns `service_unchanged`, with no
receipt, version, history or audit write. Version exhaustion fails atomically.

Private immutable receipt table `maw3ady_private.service_mutations`: unique
`(actor_user_id, request_id)` across all
service commands and shops. Store database receipt ID, actor, request/shop/service
IDs, operation, normalization version 1, SHA-256 normalized payload hash, resulting
version and database change time. Hash canonical shop/service IDs, operation,
expected version (null for create) and complete normalized fields/change payload;
request ID is the key. Sort JSON keys deterministically, retain nulls/defaults,
preserve text case, canonicalize decimals and UUIDs. No client-controlled actor,
time, result or audit facts. Receipt is not a cross-shop lookup API.

After current S1 read authorization and request serialization, an exact matching
actor/key/payload returns the original receipt with `replayed: true`, even if
another edit/archive has since changed the row or the trial has since expired.
This consumes no entitlement and writes nothing. It is permitted even when
subscription data is unavailable because it discloses only a previously committed
result to a currently authorized owner of the still-approved shop. Revoked
identity/membership or suspended/deleted shop denies all retries. Do not recheck
the original expected version against the latest row on an exact replay. Do not
return an old full service snapshot as if current: refetch detail for current data.
Same key with changed normalized payload returns `service_key_reused`; no second
mutation. Authorize the requested target first; conflicts with hidden older
targets expose no old target identity. New keys cannot inherit another receipt.

Each successful new mutation commits service state, immutable receipt and one
append-only audit record in one transaction. Initial creation also inserts the
first `service_price_history` row. A price, duration **or buffer** change appends
one new history row; name/description/category/order/activation/archive changes
do not invent price changes. History fields: database ID, shop/service IDs,
service version, exact price, duration, buffer, `effective_from`, `changed_by`,
`created_at`. Unique `(service_id, version)` and tenant-consistent composite FK;
non-null actor/time, no update/delete API. Derive effective-until by the next
snapshot's `(version, effective_from)`; do not update earlier history. Equal clock
instants remain ordered by version. Archive retains the final snapshot and its
archive audit; a null successor means “no later snapshot,” not bookable forever.

Extend existing `audit_log` constraints for exactly `service.created`,
`service.updated`, `service.activated`, `service.deactivated`, `service.archived`,
actor type `user` with null admin attribution. Preserve existing submission/review
events. Keep `entity_type = shop` and `entity_id = shop_id`, respecting its actual
shop FK; details exactly `{service_id, request_id, before_version, after_version,
changed_fields}` with sorted actual field names and null before-version on create.
The service identifier has its authoritative FK in receipts/history. Do not put a
service UUID into the shop FK or relax it to an unchecked polymorphic ID. Prices
belong in history, not general logs. Actor/time come from the same transaction.
Receipt/audit/history failure must roll back everything, including initial IDs'
records and version advancement; no swallowed exceptions or best-effort audit.

## S6 — Locking and authorization timing

One READ COMMITTED transaction per mutation, with a five-second lock timeout and
the following order for all service commands:

1. Strict validation and preliminary current identity check; take a namespaced
   transaction advisory lock for the database-derived actor/request key.
2. Lock target shop, then caller membership, then subscription if present, then
   existing target service. Derive every row scope from the authorized shop;
   each command targets one shop/service. No later submission-actor lock. This
   respects review/onboarding's actor-guard → shop → membership ordering without
   introducing a reverse dependency. Future category/membership/subscription/
   service writers must acquire shop before dependent rows; absent subscription
   protection also relies on this protocol, not a nonexistent-row lock.
3. In a **genuinely fresh SQL statement after all waits**, re-evaluate S1 identity,
   membership, approval/shop state and current entitlement. Sample current clock
   here for trial/token/session expiry, not transaction/outer statement start.
   Reject unsupported transaction isolation rather than promise freshness under
   a retained snapshot. Do not cache a pre-lock helper result; VOLATILE alone is
   not acceptance evidence. Read-only RPCs use their current statement snapshot.
4. Resolve exact receipt replay under S1 read authority first. For a new mutation,
   require S2 write entitlement, non-archived target where applicable, unchanged
   expected version and valid category/fields. Capture one database mutation
   time for state/receipt/history/audit, then commit the aggregate atomically.

Revocation committed **before** step 3's snapshot denies, including during lock
waits. Membership/shop/subscription rows locked by this command serialize competing
writes to those rows until commit. Auth is not locked or written. Auth revocation
after step 3, or clock crossing trial/session/token expiry afterward, may coexist
with an already-authorized commit. Subsequent requests deny new writes; exact
replays after trial expiry follow S5, while identity/membership/shop revocation
denies them. This is an authorization-point guarantee, not “every revocation or
expiry before COMMIT wins.” Do not add provider triggers, Auth writes, production
barriers or a test bypass. Barrier-controlled independent sessions must prove
the precise ordering; changing this timing guarantee requires an explicit decision.

Errors are fixed codes with no SQL/provider detail: `invalid_service_request`
(400), `not_authorized` (403, unauthenticated server entry redirects to login),
`service_unavailable` (404 for hidden/missing shop/service), `trial_expired` (403),
`entitlement_unavailable` (503), `service_changed`, `service_key_reused`,
`service_archived`, `service_unchanged` (409), `temporarily_unavailable` (503,
including bounded lock timeout/rollback). Server Actions carry these in typed
state; direct RPC status must match. Timeout/disconnect is an unknown outcome,
never a success or proof of rollback.

## Implementation plan after approval

Two ordered forward migrations, with existing seven migrations immutable:

1. **Service storage:** `public.services`, `public.service_price_history` and
   `maw3ady_private.service_mutations`, constraints/indexes, composite category
   and history/receipt tenant FKs, immutable receipts/history, audit action extension.
   Services have unique `(id, shop_id)` for composite references; every required
   field is non-null, deleted-at/deleted-by are null together, and an archived
   service must be inactive. Use restrictive foreign keys, no delete cascades.
   Force/enable RLS and revoke inherited privileges atomically at creation. No
   seed data, subscription mutation or existing row rewrite.
2. **Service permissions/commands:** restricted non-login, non-inheriting,
   non-superuser/non-BYPASSRLS identity/projection/command owners; caller-scoped
   RLS, exact column privileges and the four RPCs. Only the narrow identity helper
   gets self-scoped SELECT on necessary Auth user/session columns; it accepts no
   user argument and exposes no directory/session details. Other roles execute
   it without Auth table access. No admin/helper expansion. Fixed search paths,
   explicit schema qualification, revoked default EXECUTE and temporary migration
   ownership transfer following the established ISS-020-safe explicit-role pattern.

Ordinary `anon`, `authenticated` and application clients receive **no direct**
service/history/receipt/audit or subscription DML/read grants. `authenticated`
executes only the four public service RPCs. Separate read/command roles receive
only necessary existing shop/member/category/subscription/receipt columns; lock
privileges do not imply a callable update path for those existing tables. Service
RLS scopes both old and new tenant values; immutable fields are also protected by
column grants and command derivation. Histories/receipts get INSERT/SELECT as
needed, no UPDATE/DELETE/TRUNCATE, plus immutable triggers as defense against
accidental later grants. Do not grant ordinary users restricted role membership.
Test effective defaults, ownership and every permitted/denied privilege.

Regenerate `types/database.types.ts` from the reconstructed disposable catalog.
Add focused `lib/services` policy/server/action modules and centralized English
strings, reusing existing layout/session/CSRF conventions. Proposed routes:
`/dashboard/services?shop=<uuid>`, `/dashboard/services/new?shop=<uuid>`,
`/dashboard/services/[id]?shop=<uuid>`. Exact shop selector required; no ambiguous
implicit shop or cross-shop fallback. Add a private-catalog link only from an
eligible approved application; list/detail may be read-only after expiry.
Show category, USD, minutes, trailing buffer, order, private active/inactive/
archived state and original trial/access notice. No operational/publication badge.

Forms keep drafts and UUID request keys in component memory only. Clearly warn
that reload/navigation loses unsaved input and pending retry context. On submit,
freeze key/payload/version; disable edits while an outcome is unknown and offer
only an exact retry, including after expiry. Never rotate a key automatically on
timeout. A successful receipt is followed by a fresh detail read. A stale edit
requires reload and deliberate re-entry/confirmation; never auto-merge or silently
overwrite. On reload after a lost response, inspect the catalog/detail before a
deliberate new command; create requests with a newly generated key are independent
and can duplicate names. Do not promise exactly-once across lost keys. No Web
Storage, persistent drafts, background autosave, bulk controls or notifications.

### Required fresh acceptance

Extend the existing [guarded harness](../../scripts/test-identity-db.mjs) and its
[review reconstruction pattern](../../scripts/shop-review-harness.mjs); use pinned
Node 20.20.2/npm 10.9.2/Supabase CLI 2.110.0 and dependencies. Discover actual
commands from local `--help` during that later task. Proposed new service modes
are to be implemented/documented then, not presented as available commands now.

| Area                             | Required assertions against persisted state                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reconstruction                   | Seed-free fresh database, both forward migrations including deliberate transactional rollback faults, tracking and no-pending apply, generated type parity, effective owners/grants/RLS/default EXECUTE, indexes/FKs/checks. Preserve original schemas and account rows.                                                                                                                                                                                                                                          |
| Genuine identity and tenancy     | Real signup/mail confirmation/password sessions and owner onboarding; approval through genuine authorized reviewer TOTP session. Separate privileged admin/geography/malformed-state fixtures from ordinary assertions. AAL1 and AAL2 owners succeed; admin-only, manager/staff, ordinary/foreign/unverified/inactive/unaccepted/recovery/metadata-spoofed users fail. Removed/banned/deleted users and missing/expired sessions deny, including retained tokens.                                                 |
| Shop lifecycle and disclosure    | Pending/rejected/suspended/deleted/unattributed active shops deny; active approved shop with correct receipt succeeds. Wrong shop/service/cursor hints expose no data or counts. Exact response key/type checks, no Auth/member/admin/billing/audit disclosure. Direct PostgREST/table/DML, protected and mixed-field requests fail with unchanged persisted state.                                                                                                                                               |
| Entitlement                      | Before/start/end-minus-one-microsecond/exact-end/after-end database predicates; stale trialing, future start, expired status before end, missing/malformed trial, paid/grace/cancel/suspension/refund contradictions. Grace does not extend access under recommended S2. Verify reads survive unavailable entitlement, writes deny and original trial never changes; approved-after-expiry cannot create. Live no-test-clock boundary and expiry-during-lock-wait tests supplement deterministic predicate tests. |
| Fields and lifecycle             | All limit boundaries, Unicode/control/decimal rejection, fractional/exponent inputs, wrong/unassigned category, null/empty description, buffer/defaults, stable order/page ties, duplicate names, inactive create, activation distinct from publication, archive retention, update/restore/delete denials.                                                                                                                                                                                                        |
| Mutation consistency             | Concurrent same-key creates yield one service/receipt/audit/initial history; changed-payload key reuse denies across operations/shops. Distinct-key stale-version edits have one winner. Update versus activation/archive races, exact original replay after later edits/archive/expiry, replay after revocation denial, no-op behavior and unrelated shop isolation. Persisted price/duration/buffer history is complete and unaffected by text-only changes or retries.                                         |
| Rollback and timing              | Separate receipt, audit and history write faults roll back all aggregate state without harming existing data. Observe locks with barriers; revoke membership/shop/entitlement before the fresh statement and deny. Auth revocation after it demonstrates the qualified commit behavior. Locked-row revocation waits; expired-trial/token/session checks use current time after waits. No production hooks, fixed sleeps or VOLATILE declarations count as proof.                                                  |
| Browser                          | Real owner list/create/edit/activate/archive and archived detail, cross-shop URL manipulation, read-only expired/missing entitlement, stale form, dropped response/exact retry, reload draft warning, refresh/session isolation/logout. Keyboard labels/focus/errors/confirmation, narrow 320/390px and wide layout, no overflow, screen-reader status and disabled-control explanation; private/no-store and CSRF/Origin/GET-mutation denials.                                                                   |
| Closed consumers and regressions | Anonymous active-shop/service/history access remains closed; public shop route, publication, bookings, availability and all unrelated operational routes stay unavailable. Existing review browser test's blanket `/dashboard/services` 404 must become actor/shop/entitlement-specific assertions; `/dashboard/bookings` and public-closure assertions remain. Recheck affected owner results, trials, submission quota/replay, review decisions/audit, account session/CSRF and admin-only MFA boundaries.      |

Run affected format/lint/typecheck/unit/build checks and new SQL/API/browser
acceptance. Reuse unaffected runtime evidence only with input hashes and an
explicit explanation; do not rerun unrelated geography research, broad MFA
enrollment/recovery suites or scheduling suites merely because they exist. New
identity/session/service behavior needs fresh genuine tests. Obtain **one focused
independent review** of authorization/entitlement, transaction/retry/history and
data exposure; correct findings and rerun affected checks before final hashes.

Before later runtime work, capture a fresh selected-engine ownership baseline,
including stopped containers/volumes/networks. Use only newly owned disposable
targets; fictional geography only after seed-free reconstruction. No production
test switch, catalog adoption, real admin provisioning or persistent seed admin.
Preserve `maw3ady-local-65db96c`, ERP/MSP, image-delivery and every unrelated
resource. No restart/prune/maintenance/WSL/remote/deployment operations. If runtime
is unavailable, complete useful code/offline work and mark new acceptance blocked.
Finish with ownership-verified cleanup, fresh baseline comparison, no preview,
actual commands/failures/corrections/source hashes and exact file/Git inventory.
Historical 34-container/60-volume/10-network comparisons are **not** that future
baseline. Acceptance remains mechanics with fictional locations, not production.

## Approved choices — S1–S6

The user approved all six recommendations and their detailed rules. Alternatives
remain historical considerations, not delegated choices. DEC-047–052 are current.

| ID  | Recommendation                                                                                                                       | Alternative                                                                | Consequence                                                                                                                                         |
| --- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| S1  | Owner-only private catalog on approved, non-deleted shops; verified live normal sessions; no owner MFA/delegation/admin override     | Add named delegated roles or retain outcomes-only access                   | Narrow extension of DEC-043/044; a new service-specific live-session DB check is required; broader roles need another contract                      |
| S2  | New writes only during the original consistent trial, strict end boundary; retained reads afterward; no inferred paid/grace rights   | Explicitly add a defined post-trial grace entitlement, or wait for billing | Late-approved/expired shops cannot create/edit services and have no renewal path in this slice; canonical seven-day billing grace remains unchanged |
| S3  | Adopt the exact field/projection contract, including $0–$10,000 price, 5–720-minute duration, 0–60 trailing buffer and 0–9999 order  | Approve different explicit limits/fields before implementation             | Bounds become shared server/DB constraints; zero-price services and duplicate names are allowed; no deposit/booking/media controls                  |
| S4  | Create inactive; explicit private activation; terminal soft archive with retained reads/history, no restore/hard delete              | Add a separately specified restore transition, or defer archiving          | Archival mistakes cannot be reversed in this slice; activation never publishes or enables booking                                                   |
| S5  | Versioned atomic mutations/immutable receipts/audit/history; authorized exact replay allowed after expiry; memory-only retry context | Deny replay on expiry, or authorize durable draft/key recovery             | Reliable same-key recovery without new writes, but reload loses the key and a deliberate new create may duplicate a name                            |
| S6  | Fresh post-lock authorization point; locked business rows serialize changes, later Auth/time revocation may coexist with commit      | Require stronger commit-time revocation coordination                       | Precise testable guarantee consistent with review mechanics; no claim that every revocation/expiry before commit cancels work                       |

Separate gates are not approval choices here: geography adoption/maintenance/
nationwide completeness, publication/booking, billing implementation, delegation,
admin provisioning/recovery, production, legal retention and ISS-016–020 remain
open. Deposits, uploads, staff assignments, add-ons, resources, team management,
notifications, service cloning and shop/category edits are excluded. S1–S6 are now recorded as DEC-047–052; the separate gates are unchanged.

## Bounded implementation task ready after decisions

> Implement this contract's approved S1–S6 as one private owner-service milestone
> from the verified current Git baseline, preserving documentation and completed
> evidence. Record the approved choices with the next available DEC identifiers;
> do not change existing approved decisions or remaining gates. Deliver the two
> forward migrations, restricted roles/RLS/four RPCs, live generated types,
> service UI/actions and exact retry/entitlement/history behavior. Extend the
> guarded disposable harness and complete the acceptance matrix above, affected
> checks and one focused independent review with corrections. Use genuine owner
> sessions and fictional fixtures, capture fresh resource baselines and clean up
> owned resources/previews. Reuse unchanged evidence with hashes, record failures
> truthfully, and provide exact changed files/results/source hashes/final Git
> status. Do not upgrade dependencies, deploy, stage, commit or push. If runtime
> access is unavailable, report the specific blocker without shared-engine changes.

The earlier documentation-only task and its checks remain in
[DONE.md](../../DONE.md). Implementation and fresh acceptance are tracked in
[OWNER_SERVICES.md](OWNER_SERVICES.md); original acceptance reports remain intact.
