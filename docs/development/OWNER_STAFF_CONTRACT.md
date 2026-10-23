# Private owner staff catalog and service assignments

**2026-10-23 — ST1–ST7 and every detailed rule below explicitly approved by the
user; DEC-060–066 record that approval. Implemented and verified as isolated
private mechanics with fictional fixtures; see [acceptance](OWNER_STAFF.md).**
The original proposal and its source reconciliation remain below.
Approval is not runtime evidence or permission to stage, commit, push or deploy.

Implementation mapping established from the approved invariants: two forward
migrations (storage, then permissions and commands); five tables (`public.staff`,
`public.staff_services`, private `staff_history`, `staff_history_services`,
`staff_mutations`); five restricted RPCs (`owner_staff_catalog`,
`owner_staff_detail`, `owner_staff_service_options`, `create_owner_staff`,
`change_owner_staff`). Relational history records every complete assignment set,
including an explicit history head for empty sets. No existing migration is edited.
This is the implementation design, not a previously approved fixed object count.

Inspected baseline: `main`, full HEAD
`4d307b486ca91b82ab74618fe388b9791dd314b9`, clean working tree and empty index.
The eleven existing migrations, generated types, owner helpers, service/hours
contracts, routes and nearby tests were inspected. There is no staff catalog,
staff-service relation or staff route in this baseline. The existing
`shop_member_role = staff` enum and denial fixtures are account-role scaffolding,
not staff-profile implementation. Accepted service/hours evidence remains scoped
to those features; it is not staff acceptance.

## Boundary and dependencies

Recommend a private roster that lets an eligible owner create a staff identity,
edit its name/order and complete service-assignment set, activate/deactivate it,
and archive it while preserving identity and history. Staff working hours and
time off are a **separate subsequent milestone**. No inherited shop-hours defaults,
leave calendar, recurring shifts or time-off mutation belongs here.

**Catalog eligibility alone does not establish an available booking slot.**
An active assigned staff profile describes a private catalog relationship. Future
availability/booking must separately recheck service and staff state, published
capabilities, shop/staff schedules, closures/time off, appointments, resources,
customer restrictions and transaction-time overlaps. No slot, reservation or
online-bookable flag is produced here.

Exclude photos/uploads, contact details, biographies, invitations, account linking,
delegation, public profiles, availability, bookings, price/duration overrides,
billing, real geography adoption, production, provisioning/recovery and retention
policy changes. Existing unresolved issues and fictional-location limitations
remain. In particular, the [ISS-023 disposition](OWNER_HOURS_ISS023_REVIEW.md)
does not diagnose Run18/19; their causes remain unknown and neither becomes a pass.

The accepted owner identity, approved-shop, original-trial, service and audit
foundations are sufficient dependencies for this smaller slice. No external
provider, new package, staff login, populated real catalog, staff schedule or
booking engine is intrinsically required. A shop with no services can keep an
empty roster or create unassigned staff. Missing/expired entitlement yields the
retained-read behavior below, not a billing implementation dependency. Approval
of ST1–ST7 is the present implementation gate; a fresh owned disposable runtime
is required later to verify new behavior. D2 delegation and D4 scheduling remain
gates for their own later capabilities, not pretexts to expand this proposal.

## Sources and explicit conflict reconciliation

Follow [AGENTS.md](../../AGENTS.md), the [readiness addendum](../reference/00_Development_Readiness_And_Conflict_Resolution.md),
[DECISIONS.md](../../DECISIONS.md) and current trackers. Recommendations below
narrow legacy examples; they do not silently replace active decisions.

| Source                                                                                                                                         | Conflict or applicable fact                                                                                                                            | Proposed disposition                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DEC-009/011/031, DEC-047–059; [service contract](OWNER_SERVICE_MANAGEMENT_CONTRACT.md); [hours contract](OWNER_HOURS_AND_CLOSURES_CONTRACT.md) | Verified accepted owners, original-trial writes, retained reads/replays and explicit authorization timing are established for other capabilities.      | Reuse their predicates and limitations, subject to a new staff-specific approval. Do not extend the generic dashboard, onboarding or admin helper.                                                                           |
| DEC-043/044; [schema/security actor matrix and D2](SCHEMA_SECURITY_REVIEW.md)                                                                  | Approval/outcome access is not general operational authority; the broad actor matrix is a design inventory.                                            | Extend only private owner staff commands. No manager, staff-member or administrator override; D2 remains open.                                                                                                               |
| [Logical schema, staff](../reference/Mawaedi_Schema_Complete.md#staff)                                                                         | Optional `user_id`, contacts, photo/bio/specialties/experience, default active/bookable, `on_leave`, last-active tracking and cascading shop deletion. | Independent private profile with name/order only, inactive creation, no bookable/on-leave/account fields, restrictive identity references and terminal archive. Numeric limits below are proposals, not inherited approvals. |
| [Logical schema, staff_services](../reference/Mawaedi_Schema_Complete.md#staff_services); review F02                                           | Independent staff/service FKs permit cross-shop links; custom price/duration and cascading deletion exceed this slice.                                 | Derive shop scope; composite tenant FKs for current and historical associations; no overrides or identity-erasing cascades.                                                                                                  |
| [RLS staff and staff_services examples](../reference/03_RLS_Policies.md#staff)                                                                 | Public reads, owner/manager/admin writes and `user_id = auth.uid()` self-access would leak or delegate this private roster.                            | Closed direct tables, owner-scoped projections and commands, creation-time RLS/privilege controls; no profile self-access policy.                                                                                            |
| [API §5](../reference/07_API_Reference.md#5-services--staff-management); [service form example](../reference/13_Forms_And_Validation.md)       | Staff creation combines services, hours, photos and contact fields; service editing accepts `staff_ids`.                                               | Reject excluded/mixed fields. Edit assignments only through the staff aggregate; preserve the accepted service command's rejection of staff fields. No duplicate REST mutation implementation.                               |
| [Business logic §1](../reference/08_Business_Logic.md); readiness §§20–23                                                                      | Legacy availability joins staff/services and `is_bookable`, then combines scheduling data. Some examples expose raw schedules.                         | Record only catalog eligibility now. Defer scheduling/slots and preserve private raw-data boundaries and transactional booking requirements.                                                                                 |
| [Hours-history trigger](../reference/04_Database_Functions.md); review F17                                                                     | Legacy schedule history closes mutable intervals and is not staff-profile/assignment history.                                                          | Append a complete staff snapshot and its assignment set per staff version. Do not implement or copy schedule-history triggers.                                                                                               |
| Readiness §26; DEC-048/054                                                                                                                     | Seven-day billing grace exists as a billing rule; it is not this catalog's paid/grace entitlement.                                                     | Strict original-trial new writes, including deactivation/archive. No extension, repair, renewal or emergency override.                                                                                                       |
| [Vision](../reference/Mawaedi_Vision.md) and legacy soft-delete guidance                                                                       | Broader onboarding includes services/staff/hours before review and mentions possible restoration.                                                      | Preserve current accepted onboarding/review order. Recommend post-approval private setup and terminal staff archive only; restoration requires another approved transition.                                                  |

The implemented [service command](../../supabase/migrations/20261014160503_owner_service_commands.sql)
and [hours command](../../supabase/migrations/20261022135407_owner_hours_commands.sql)
already share narrow caller-only identity/trial helpers and a shop-first locking
protocol. Inspect their effective grants when extending them; never inherit a
service command role merely to read services. [Supabase's RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security)
requires considering grants as well as row policies. A restricted function's
ownership/EXECUTE/search-path contract remains necessary; ordinary authenticated
role membership alone is not owner authorization.

## ST1 — Owner authority and private access

Recommend the same current, provider-validated, live password-backed identity as
services/hours: confirmed non-anonymous, non-deleted, non-banned Auth user;
matching live session and JWT subject/session; unexpired JWT and non-null session
`not_after` when present; positive password AMR and no recovery AMR. Normal AAL1
and AAL2 are eligible; do not add owner MFA or admit OTP-only confirmation/recovery
sessions. Cookie or user/app metadata is not an alternative authority source.

Every read, command and receipt replay additionally requires current accepted
active owner membership in the selected shop and an undeleted active shop with
consistent immutable approval attribution: active outcome, receipt time equal
to `approved_at`, and receipt administrator equal to `approved_by`. An admin who
also owns that shop uses ownership alone. Do not require the original submitter,
create another owner or repair inconsistent approval data.

| Actor/target                                                                                         | Catalog/detail/service options               | New mutation                       | Exact committed replay |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------- | ---------------------- |
| Qualifying owner/shop, writable original trial                                                       | Allow                                        | Allow subject to payload/lifecycle | Allow                  |
| Same authority, expired or unavailable entitlement                                                   | Allow read-only, including archived profiles | Deny all new writes                | Allow under ST6        |
| Pending/rejected/suspended/deleted or inconsistently approved shop                                   | Deny                                         | Deny                               | Deny                   |
| Foreign owner, inactive/unaccepted owner, manager/staff account role, admin without target ownership | Deny                                         | Deny                               | Deny                   |
| Anonymous/unverified/OTP-only/recovery/revoked/expired identity or forged metadata                   | Deny                                         | Deny                               | Deny                   |

Apply this at each server boundary and independently in SQL. Explicit shop and
staff selectors never grant access; no cross-shop fallback, directory lookup,
global count or existence distinction for foreign/missing targets. An owner of
two shops cannot link one shop's staff to the other's service. The only proposed
new dashboard capability is private staff management; existing owner outcomes,
service/hours contracts and pending-only policies retain their current authority.

## ST2 — Entitlement and retained access

Reuse the exact original-trial predicate from service S2/hours H2. At the fresh
post-lock authorization point, database time `t` must satisfy
`trial_started_at <= t < trial_ends_at`, with status `trialing`, start equal to
shop creation and end exactly 720 hours later. Require initialized clean trial
facts: null paid-period/grace/cancellation/suspension timestamps and associated
reason/actor fields, false cancellation/refund flags and null refund-use time.
Do not infer rights from enum names, price, browser time or a previously returned
`can_write`. Preserve original subscription and trial dates without repair.

An intact origin with status trialing/expired at or beyond the end reports
`trial_expired`; malformed/missing/future/contradictory or otherwise unsupported
entitlement reports `entitlement_unavailable`, as the existing helper defines.
Neither denies otherwise-authorized catalog/detail/options reads or exact receipt
recovery. Context exposes original trial dates only when the origin is consistent.

New create/edit/assignment replacement/activation/deactivation/archive all require
write entitlement. Late approval may leave no write window. After expiry an owner
cannot remove a mistaken assignment or deactivate/archive a staff profile in this
slice. This is a visible consequence requiring approval, acceptable only for
private setup without bookings; future operational safety must be designed before
opening booking. An active catalog relationship after expiry does not establish
paid entitlement or booking access. No billing job or post-trial override is added.

## ST3 — Independent staff identity and minimal fields

A staff profile is a shop-owned catalog identity, **independent of Auth users and
shop memberships**. Recommend no `user_id`, membership link or matching-by-email
in this slice, including nullable placeholders. Creating a profile grants nobody
account access; activation creates no login; archiving revokes no existing login.
Changes to account memberships do not automatically create, rename or archive a
staff profile. Owners who perform services create their own profile explicitly.
One person working in two shops has separate shop-scoped IDs, with no cross-shop
deduplication or identity lookup. D2 account linking/invitations remain separate.

Recommended writable profile fields:

| Field                                                     | Validation and normalization                                                                                                                                                                                                           | Create default |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| `name`                                                    | Required plain text, 2–100 Unicode code points after trimming outer ASCII spaces; preserve case/internal spaces and Unicode; reject U+0000–001F/U+007F–009F. No HTML interpretation or implicit Unicode normalization/transliteration. | None           |
| `display_order`                                           | JSON integer 0–9999; no string/boolean/fractional coercion. Ties allowed, ordered by UUID.                                                                                                                                             | `0`            |
| `service_ids` (aggregate input, not a profile text field) | Complete set of 0–100 valid same-shop service UUIDs under ST4. Canonical lowercase UUIDs, reject duplicates after canonicalization, then sort deterministically. Never silently deduplicate or truncate.                               | `[]`           |

The 100-assignment cap bounds one command, detail projection and history snapshot;
it is a proposed limit requiring approval, not a billing quota. No staff-count
quota is proposed. Duplicate names are allowed and refer to distinct UUIDs. Names
do not prove real-world identity. No bio, role title, specialties, experience,
phone/email, photo, last-active tracking, attendance, pay/commission or notes.

Database-owned fields include profile UUID, immutable shop binding, version
1–2147483647 (initially 1), activity/archive state, creator/updater/archive actor
and UTC timestamps. The selector binds the tenant internally; client input cannot
move a profile. Reject unknown or mixed protected fields atomically, including
account/membership IDs, `is_bookable`, status/on-leave, hours/time off, prices,
duration/buffer overrides, audit facts and publication attributes. SQL and Zod
must use equivalent code-point/normalization vectors and null/type rules.

## ST4 — Service assignments and catalog eligibility

Treat assignments as a complete, versioned set owned by one staff aggregate.
Both staff and service must belong to the authorized shop. Newly added services
must exist and be non-archived; **inactive services may be assigned** for private
preparation. No independent staff-specific price, duration or buffer is stored;
future consumers use the service definition under their own approved contract.

For a stored association, define the read-time boolean:

```text
catalog_eligible = staff is not archived AND staff.is_active
                   AND service is not archived AND service.is_active
```

This is not a computed slot or a booking promise. It does not encode staff
working hours, online publication, operational entitlement or appointment rules.
Activity may be true with no assignments or no active services; show that the
profile currently has no eligible services, without inventing a schedule.

| Event                                                 | Assignment/history behavior                                                                 | Eligibility consequence                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Service deactivated                                   | Keep current links; no automatic staff writes/version changes                               | False for that service; other pairs unchanged            |
| Service reactivated                                   | Kept links become effective again; no reassignment required                                 | True only if staff is active and neither entity archived |
| Service archived                                      | Retain existing links and historical references; terminal service archive remains unchanged | False permanently for that service identity              |
| Staff edit keeps an already-assigned archived service | Permit retaining it unchanged or explicitly removing it                                     | Retaining does not restore eligibility                   |
| New assignment/re-addition to an archived service     | Reject the entire command; an old removed link confers no exception                         | No change                                                |
| Staff deactivated/reactivated                         | Retain its set; create one staff version per actual transition                              | False/derived true according to current service states   |
| Assignment removed                                    | Remove it from the current set within the aggregate transaction; retain prior snapshots     | False; older history remains                             |
| Staff archived                                        | Retain profile, current set and all snapshots as terminal records                           | False for all pairs                                      |

A service rename, price/duration change or lifecycle transition does not bump
staff version or append a fictitious staff mutation. Detail resolves current
service labels/state on each read. Staff history preserves the staff name/state
and assigned identities, not a complete timeline of service fields or past booking
eligibility. A future booking must snapshot the relevant identity/service facts;
it must not reconstruct historical appointments from today's labels.

Service options and eligibility are advisory until a command rechecks locked
current facts. If a new selected service was archived while the form was open,
reject the save; never silently omit it. Existing retained archived links remain
removable during the trial. Do not prune links through service triggers, rewrite
service history or require changing the accepted service mutation payload.

## ST5 — Staff lifecycle and historical identity

Create inactive, even when assignments are supplied. Editing name/order/set does
not activate. Explicit activate/deactivate changes only activity and its derived
version/attribution; it is a reversible private catalog transition. `on_leave`
is omitted because it suggests scheduling semantics that are not implemented.

Archive requires an explicit UI confirmation and ST1/ST2 authority. Atomically
set inactive, set archive actor/time, increment once and retain all identity,
assignment, receipt and history records. Archived profiles remain readable under
ST1, including after trial expiry, but cannot be edited, activated, restored or
hard-deleted. A new-key repeat archive returns `staff_archived`; a matching
committed retry returns its original receipt. A newly created similarly named
profile is a different identity, never a resurrection.

Use restrictive references, no account/shop/service delete cascades that erase
these records. Historical actors are internal attribution, not Auth links giving
the staff profile access. No purge, anonymization or legal retention policy is
implemented; future erasure/retention work must resolve these references explicitly.

## ST6 — Exact projections, mutations, versions and history

The following are proposed logical operations and strict shapes. Their names
make the boundary reviewable; they do not approve a fixed table, migration or RPC
count. After approval, map these operations to the smallest coherent restricted
SQL surface and document the final signatures before implementing them. No
generic CRUD/grant endpoint or client-selected actor is permitted.

### Reads and privacy

| Projection                | Exact keys                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Context                   | `shop_id`, `shop_name`, `access`                                                                                                           |
| Access                    | `can_write`, `reason` (`trial_available`, `trial_expired`, `entitlement_unavailable`), `trial_started_at`, `trial_ends_at`, `evaluated_at` |
| Staff list item           | `staff_id`, `name`, `display_order`, `is_active`, `archived_at`, `version`                                                                 |
| Staff list envelope       | `context`, `items`, `next_cursor`                                                                                                          |
| Staff detail              | All staff list keys plus `created_at`, `updated_at`, `assignments`                                                                         |
| Assignment in detail      | `service_id`, `service_name`, `service_version`, `service_is_active`, `service_archived_at`, `catalog_eligible`                            |
| Staff detail envelope     | `context`, `staff`                                                                                                                         |
| Service option            | `service_id`, `name`, `display_order`, `is_active`, `version`                                                                              |
| Service-options envelope  | `context`, `items`, `next_cursor`                                                                                                          |
| Mutation receipt response | `shop_id`, `staff_id`, `operation`, `version`, `changed_at`, `replayed`                                                                    |

UUIDs are canonical strings; versions are positive bounded integers; booleans
are booleans; receipt `operation` is `create | update | set_active | archive`.
Timestamps are UTC instants. `archived_at` is nullable, as are
inconsistent/unavailable original trial dates. Assignment lists are sorted by
service UUID and contain at most 100 entries; no hidden truncation. A detail read
must return one coherent authorized statement-snapshot view of staff, links and
service facts. Missing/corrupt referenced data fails closed, not silently dropped.

Proposed read inputs:

- `owner_staff_catalog({shop_id, filter, cursor, page_size})`: filter exactly
  `current | active | inactive | archived`, default `current` (live active and
  inactive). Ascending `(display_order, staff_id)`; cursor null or exactly
  `{display_order, staff_id}`; default 25/max 50/min 1. No search/global count.
- `owner_staff_detail({shop_id, staff_id})`: current or archived detail, same
  authority. No raw history, receipt directory or identity directory endpoint.
- `owner_staff_service_options({shop_id, cursor, page_size})`: only non-archived
  same-shop services, active and inactive, sorted `(display_order, service_id)`;
  cursor null or exactly `{display_order, service_id}`, same page limits. Existing
  archived selections come from detail, not options. Reuse an existing service
  read internally only if the returned boundary remains exactly this projection.

Filter/authorize before pagination. Cursors confer no authority and are reset on
shop/filter changes. Pages are current views, not a cross-request snapshot;
concurrent reordering may move entries, so refresh starts over. `evaluated_at`
describes read-time access, not a saved entitlement grant. Return no account,
membership, administrator, contact, billing, audit JSON or history-actor fields.
Never expose prices/durations through the staff boundary just because a service
join can select them. No `SELECT *`, whole-row JSON or implicit relationship embed.

Keep pages/actions private and no-store. No staff payloads in logs, analytics,
URLs or browser persistence; URLs contain validated selectors only. No anonymous,
customer, staff-self, manager or admin roster access, public views/Realtime feed,
export or public profile. All current/history/receipt storage must be denied to
ordinary direct table/PostgREST access. Enable/force RLS on new application tables
and revoke inherited/default access atomically at creation; restricted functions
get only necessary tenant-scoped grants, safe search paths and restricted EXECUTE.

### Mutations and exact retries

| Logical command      | Exact input and behavior                                                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `create_owner_staff` | `{request_id, shop_id, fields, service_ids}`; fields `{name, display_order?}`; service_ids may be omitted only here and defaults to `[]`. Server derives new UUID, version 1 and inactive state. |
| `change_owner_staff` | `{request_id, shop_id, staff_id, expected_version, change}` with one of the strict changes below.                                                                                                |
| Update change        | `{operation: 'update', fields: {name, display_order}, service_ids}`; all fields and the complete assignment set required. Profile and relationship edits commit together.                        |
| Activity change      | `{operation: 'set_active', is_active: boolean}`; retain profile fields/set.                                                                                                                      |
| Archive change       | `{operation: 'archive'}`; ST5 transition only.                                                                                                                                                   |

All selectors/request IDs are valid UUIDs; expected version is a positive bounded
JSON integer. Preserve normal server-side Zod, POST/CSRF/Origin and private-response
rules; SQL validates independently for direct RPC callers. No GET mutations,
partial relationship loops or duplicate REST mutation implementation.

One staff version covers name/order, activity/archive and the entire assignment
set. An actual new change increments once; concurrent distinct-key requests from
the same version have one winner and no partial/merged set. There is no implicit
merge. A new-key no-op returns `staff_unchanged` and writes no version, receipt,
audit or history. Set ordering alone is a no-op. Version exhaustion fails without
wraparound or partial writes. Service state changes are revalidated, not guarded
by a client-provided service version; ST4 defines their effect independently.

Use a namespaced unique `(actor_user_id, request_id)` across all staff commands
and shops. Persist an immutable receipt containing internal ID, derived actor,
request/shop/staff IDs, operation, normalization version, SHA-256 canonical payload
hash, resulting staff version and change time. Canonical payload includes shop,
target (null for create), operation, expected version (null for create), all
normalized profile fields and sorted service IDs where applicable. Normalize
UUIDs/text/defaults and deterministic JSON keys once; excluded fields are errors,
not discarded. Bind the canonicalization version durably; do not reinterpret old
keys after a future format change.

After current ST1 authority and request serialization, resolve an exact committed
receipt **before** new-write entitlement, current version, lifecycle or service
assignment eligibility checks. Return the original receipt with `replayed: true`
after trial expiry/unavailable entitlement, later profile edits/archive or service
deactivation/archive, with zero additional writes. Do not validate old assignments
as a new request or compare its original expected version to today's version.
Revoke identity/ownership or suspend/delete the shop and replay denies. A changed
normalized payload under the same actor/key returns `staff_key_reused`; authorize
the requested target first and disclose no previous hidden target. Another actor
cannot retrieve the receipt using its UUID. Different keys are independent.

Success is the immutable receipt, not an old snapshot presented as current.
Refetch detail after success. Lost response/timeouts are unknown outcomes; freeze
the same key/payload/expected version in component memory and offer exact retry,
including after expiry. Do not rotate keys or re-enable editing until resolved.
Reload/navigation warns that memory-only drafts/keys are lost; inspect current
detail before a deliberate new command. No exactly-once promise across lost keys.

### Atomic history and physical design obligations

Each successful creation/change commits current profile and assignment set,
immutable receipt, one append-only audit event and one complete versioned profile
snapshot with its complete assignment membership. Creation gets version-1 history;
name/order/activity/archive/assignment-only changes all get history. Empty sets
remain explicit. Prior snapshots/receipts cannot be updated/deleted; retries and
no-ops append nothing. Version orders equal-timestamp events; derive validity ends
from successors instead of editing old rows. This is full **staff aggregate**
history, not full service history or a future booking-history implementation.

Model the logical profile, current associations, immutable version snapshots,
historical associations and receipts with tenant-consistent relational references.
Every current/historical service reference must have a database-enforced
`(service_id, shop_id)` FK and every association must reference its same-shop staff
or staff-version parent. The existing services `(id, shop_id)` candidate key is
available. Do not substitute an unchecked array of foreign IDs for these
constraints. Preserve stable UUIDs and actor/time attribution; append complete
snapshots rather than an incomplete name-only or membership-only trail.

Keep audit `entity_type = shop` and `entity_id = shop_id` to respect the existing
shop FK. Propose only `staff.created`, `staff.updated`, `staff.activated`,
`staff.deactivated`, `staff.archived`; derive user actor/null admin attribution.
Details exactly `{staff_id, request_id, before_version, after_version,
changed_fields}` with sorted actual changed field names and null before-version
on create. Use `service_ids` to denote assignment-set change; keep names/sets in
private history, not general logs. Use one database change stamp across state,
receipt, snapshot/associations and audit. Any fault rolls back the whole aggregate.

The final storage/RPC/migration decomposition follows these invariants, not a
preselected count. Preserve all eleven existing migrations; make only necessary
forward additions and narrow privilege/audit extensions. Do not widen ordinary
table grants, existing service/hours commands, Auth permissions, or role inheritance.
Generate types from the later reconstructed disposable database, never by hand.

### Error contract

| Logical code              | Status | Meaning                                                                                                                |
| ------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| `invalid_staff_request`   | 400    | Strict shape/type/limit/normalization failure; no partial application                                                  |
| `not_authorized`          | 403    | Current verified live password identity cannot be established                                                          |
| `staff_unavailable`       | 404    | Missing/foreign/ineligible target shop or staff, including missing qualifying ownership; no existence details          |
| `trial_expired`           | 403    | New write after the intact original trial boundary                                                                     |
| `entitlement_unavailable` | 503    | New-write entitlement cannot be established; authorized reads/replay remain                                            |
| `assignment_unavailable`  | 409    | At least one proposed new service is missing, foreign or archived; reject all, expose no offending foreign ID or count |
| `staff_changed`           | 409    | Expected staff version is stale; reload/reconcile deliberately                                                         |
| `staff_key_reused`        | 409    | Actor/request key used with different normalized payload                                                               |
| `staff_archived`          | 409    | New mutation of terminal staff identity                                                                                |
| `staff_unchanged`         | 409    | Valid entitled new-key request changes nothing                                                                         |
| `staff_version_exhausted` | 409    | Actual change cannot advance the bounded version                                                                       |
| `temporarily_unavailable` | 503    | Bounded lock timeout, internal validation/projection failure or transaction fault                                      |

Server Actions map these to typed state; direct RPC status/code must agree,
allowing PostgREST's standard error envelope. Do not expose SQL details, Auth
facts or foreign records. Validation of shape precedes business lookup; current
authority and exact replay precede new-write failures. For a new command, check
entitlement, terminal state, expected version, assignment validity, no-op and
version capacity in that order. A transport failure is distinct from a confirmed
error response and never proves rollback or success.

## ST7 — Locking, authorization timing and implementation boundary

Recommend the established READ COMMITTED/five-second lock-timeout protocol:

1. Strictly parse/canonicalize, check preliminary current identity and take the
   transaction advisory lock for derived actor/request under a staff namespace.
2. Lock selected shop, caller membership, subscription if present, existing staff
   if applicable, then the same-shop union of retained/requested services in UUID
   order and the current association rows. Derive all scopes from the target;
   foreign service IDs must not cause foreign locks/lookups. No later actor lock.
3. After **all waits**, execute a genuinely fresh SQL statement for current
   identity, membership, approval/shop and trial facts, sampling database time
   there. Receipt recovery uses current read authority. Do not cache the pre-lock
   predicate or rely on outer statement/transaction start time. Reject unsupported
   isolation levels. Derive current staff/association/service facts under the held
   locks, then follow ST6's replay-before-new-write order.
4. A new authorized change commits the complete aggregate atomically with one
   change stamp; release locks only with transaction completion.

The existing service writer locks shop before service. The shared shop lock
therefore serializes service lifecycle/field changes against staff-assignment
commands without adding reverse service-to-staff locks or service triggers.
All future participating membership/subscription/category/service/staff writers
must respect this protocol. Missing subscription protection relies on the shop
guard, not an imaginary absent-row lock. Same-shop commands serialize even for
different staff; this is a disclosed simplicity/throughput tradeoff. Cross-shop
constraints remain necessary regardless of locks.

Revocation committed before the fresh authorization snapshot denies. Auth is
neither locked nor written by application commands: later Auth revocation or
token/session/trial expiry may coexist with an already-authorized commit; the
next request denies as applicable. Business-row changes blocked by held locks
serialize until commit. There is **no commit-time cancellation guarantee** and
no provider trigger, production test hook or entitlement override. These are
the established limitations, not a stronger promise inferred from a helper name.
[PostgreSQL 17 READ COMMITTED semantics](https://www.postgresql.org/docs/17/transaction-iso.html)
explain statement snapshots; actual post-wait freshness still needs observed
independent-connection acceptance, not a `VOLATILE` declaration alone.

Proposed UI routes are `/dashboard/staff?shop=<uuid>`,
`/dashboard/staff/new?shop=<uuid>` and `/dashboard/staff/[id]?shop=<uuid>`.
Use explicit shop selection, English externalized strings, accessible forms,
visible private/read-only notices and archive confirmation. Preserve drafts on
validation/stale conflicts; do not silently merge or retry a changed request.
Paged service selection must preserve the complete selected set, including
retained archived entries, with an explicit removal control and no default-all.
No storage, invitation, payroll, availability or schedule controls.

For read-only server components, reuse the demonstrated hours read pattern:
provider verification and the same bearer for RPC, with middleware owning cookie
refresh. Do not copy a read client that may start a hidden cookie refresh between
identity validation and RPC. If a small shared extraction changes hours inputs,
map and rerun affected checks; do not authorize a broad Auth refactor. The
separately demonstrated read-refresh defect remains distinct from unknown Run18/19
causation. Writable actions retain existing session/CSRF boundaries.

## Focused acceptance after approval

Execution is complete for this bounded slice; results, reuse mapping and limits are recorded in
[OWNER_STAFF.md](OWNER_STAFF.md). Use fresh seed-free reconstruction,
generated type parity, SQL/API/browser coverage for new behavior and affected
quality gates. Preserve existing evidence; reuse unaffected checks only with
matching relevant implementation/dependency/harness inputs and an explicit map.

| Area                    | Required evidence                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Storage/privileges      | Forward migrations/rollback/tracking; creation-time RLS and revoked defaults; restricted owner/EXECUTE/search path; direct anonymous/authenticated/private-table denials; composite same-shop FK failures even under privileged invalid fixtures; immutable history/receipts and generated type parity.                                                                                                                           |
| Identity and scope      | Genuine confirmed password sessions, AAL1/AAL2 owners, independent sessions; foreign/admin-only/manager/staff/unaccepted/inactive/OTP-only/recovery/unverified/metadata-spoofed denials; banned/deleted users, revoked session, JWT and non-null session expiry; pending/rejected/suspended/deleted/unattributed shop denials; identical missing/foreign target outputs.                                                          |
| Account independence    | Create/update/activate/archive changes no Auth users, profiles, memberships, grants or invitations; equal names/accounts across shops do not link; owning a profile is not an account capability.                                                                                                                                                                                                                                 |
| Fields/projections      | Exact key/type checks, all field/Unicode/control/integer/UUID boundaries, duplicate names, duplicate IDs after normalization, empty and 100/101 assignment sets, defaults versus missing update fields, mixed protected input rejection, stable pagination ties and retained archived detail. No extra account/contact/billing/history-actor/secret fields or public catalog access.                                              |
| Assignment/lifecycle    | Same-shop positives, two-shop owner cross-link denial, unknown/archived new additions, retained archived-link editing/removal, inactive service preparation, deactivation/reactivation effects, no automatic staff version/history writes from service changes, zero-eligible-service UI and no price/duration overrides. Terminal staff archive retains identity/set/history; no restore/hard delete.                            |
| Entitlement/replay      | Original trial start/exact end, malformed/missing/unsupported entitlement, late approval, retained list/detail/options and receipt recovery; all new operations including deactivate/archive deny after expiry. Same actor/key/payload returns its original receipt after profile/service changes/archive and expiry, with complete no-write equality; changed payload and revoked authority deny.                                |
| Concurrency/rollback    | Same-key concurrent create commits once; distinct-key stale edits have one winner; profile versus set edits, activity/archive versus update, and service deactivation/archive versus assignment use observed waits and valid serial outcomes. Faults at profile/link replacement/history/receipt/audit roll back all new/deleted association and aggregate state; no partial set or extra event.                                  |
| Authorization barriers  | Observe each relevant lock wait and genuine pre/post-authorization revocation/expiry boundary. Cover JWT expiry, live session removal, non-null `not_after`, email unconfirmation, owner/shop/trial changes and the explicit later-change limitation. No fixed sleep, synthetic JWT or VOLATILE-only claim substitutes for an observed barrier.                                                                                   |
| Browser/read regression | Real create/edit/replace/activate/deactivate/archive/read-only flows; cross-shop selectors and staff URLs; stale draft retention; committed dropped-response exact retry, including expiry; reload/navigation loss warnings; login refresh margin, no read-cookie mutation, logout and same-user independent session. Labels, keyboard/focus/errors/status at 320/390/wide widths; no overflow, CSRF/Origin/private-cache checks. |
| Affected regressions    | Service creation/edit/activation/archive/replay and newly shared service locks; owner dashboard selection, hours reads/actions and onboarding/review/session paths whose inputs changed. Preserve closed public/bookings/schedules, quota/trial behavior and all historical service/hours evidence. Do not rerun unchanged broad suites merely to inflate totals.                                                                 |

Staff application commands must not write Auth tables or install provider triggers;
existing account flows remain unchanged. Ordinary provider signup, confirmation,
login and revocation operations for fictional disposable fixtures are permitted
in the later acceptance scope. That implementation task should explicitly
authorize narrowly scoped privileged
fixtures around genuine disposable sessions for `not_after` and email-unconfirmation
timing, with exact restoration and unchanged-token assertions. This is fixture
setup, not application authority; unchanged broad legacy Auth-write suites may
remain historical only with mapped coverage. Never label skips as fresh passes.

Instrument failure locations before long browser runs: record sanitized stage,
actual failing context/route and selector outcome, relevant Auth/RPC/navigation
status and token timing/equality without token values. Capture the failure state,
not a later unrelated loading screenshot. Distinguish later diagnostic probes
from original request observations; preserve failed artifacts and diagnose new
failures before repeating a run. A subsequent pass is not historical causation.

Obtain one focused independent review of authority/entitlement, tenant references,
service/staff lock compatibility, projections, exact replay and aggregate history.
Correct findings and rerun affected checks before final hashes. If later fixes
change these security/transaction boundaries, request targeted follow-up rather
than repeating the entire review. Do not mark staff verified with missing gates.

Before any later runtime work, capture a fresh selected-engine ownership baseline,
including stopped resources. Use only newly owned disposable targets and fictional
geography/users after seed-free reconstruction. Preserve persistent
`maw3ady-local-65db96c`, ERP/MSP, image-delivery and all unrelated resources. No
shared Docker/WSL restart, maintenance, pruning, remote operations or persistent
admin provisioning. Existing cleanup counts are historical, not a new inventory.
If runtime is unavailable, finish useful offline work and report the exact blocker
without claiming acceptance. Finish with owned cleanup, comparison to that fresh
baseline, no preview, commands/results/failures/corrections/source hashes and final
Git inventory. No new dependencies are presently justified by this design.

## Approved choices and original alternatives

The user approved all ST1–ST7 recommendations and detailed rules on 2026-10-23
(DEC-060–066). These original alternatives are retained for provenance, not
permissions to add excluded scope. See [current acceptance](OWNER_STAFF.md).

| ID  | Recommendation                                                                                                                | Alternative                                                                     | Consequence                                                                                                                           |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ST1 | Verified live password-backed accepted owners only; approved shop; exact private projections                                  | Keep staff unavailable pending a wider authority design                         | No new delegated/admin/self-profile powers; narrow extension of existing owner capabilities                                           |
| ST2 | Original-trial new writes; retained reads and exact replay afterward                                                          | Wait for an explicit post-trial operational entitlement contract                | No deactivation, assignment removal or archive after expiry; late approval may leave no write window                                  |
| ST3 | Independent profile, name 2–100 and order 0–9999 only; no Auth/membership link                                                | Approve different minimal descriptive fields; defer identity linkage separately | No automatic login/access; duplicate names and separate identities per shop are allowed                                               |
| ST4 | Assign live active/inactive same-shop services; retain disabled/archived links; maximum 100 per staff                         | Require active services for new assignment or approve a different explicit cap  | Supports preparation; reactivation automatically restores catalog eligibility; archived links can be kept/removed but not newly added |
| ST5 | Inactive creation, reversible activity, terminal archive                                                                      | Defer archive or separately design restoration                                  | Identity/history retained; an archival mistake is irreversible in this slice                                                          |
| ST6 | One version for profile/set, atomic full history/audit/receipt, exact replay before new-write checks; memory-only drafts/keys | Separate assignment concurrency or separately approve durable recovery context  | Simple all-or-nothing edits; unrelated edits to one staff can conflict; reload loses retry context                                    |
| ST7 | Shop-first serialized service/staff writes and fresh post-lock authorization; stated later-revocation limit                   | Require a separately designed stronger revocation protocol                      | Compatible with current commands; same-shop throughput tradeoff and no commit-time cancellation promise                               |

The original proposal did not fix storage/RPC counts; the implementation mapping
at the top establishes them from the approved invariants. Staff schedules/time off
and all excluded capabilities require separate contracts; approval closes no wider issue.

## Ready-to-use implementation task after approval

The user has explicitly approved the choices above and invoked this task. Its
original ready-to-use wording is retained below; execution evidence is separate.

> Implement the approved ST1–ST7 and detailed rules in
> `docs/development/OWNER_STAFF_CONTRACT.md` as one private owner staff catalog and
> service-assignment milestone. Confirm current branch/HEAD/index and preserve all
> inherited changes and historical evidence; expected design checkpoint is main at
> `4d307b486ca91b82ab74618fe388b9791dd314b9`, but do not assume HEAD stayed there.
> Record the explicit approvals using the next available DEC identifiers. Finalize
> the minimum storage/RPC mapping from the approved invariants before writing
> migrations; do not infer a mandated count. Preserve all eleven older migrations.
> Deliver necessary forward migrations, restricted privileges/RLS/commands,
> generated types from a reconstructed disposable database, protected owner forms
> and atomic versioned profile/assignment state, receipts, audit and full staff
> history. Reuse established identity/trial/read patterns without widening authority.
> Staff profiles grant no account access; no staff schedules/time off, invitations,
> delegation, photos/uploads, public profiles, availability, bookings, billing,
> price/duration overrides, real geography adoption or production work is authorized.
> No dependency installation or upgrades are authorized without a concrete need
> and separate approval. Complete this contract's fresh guarded acceptance, affected
> checks and one focused independent review with corrections. This authorizes only
> newly owned disposable targets, fictional fixtures, and narrowly scoped privileged
> `not_after`/email-unconfirmation setup around genuine sessions with exact
> restoration; staff-command Auth writes and provider triggers remain prohibited.
> Use actual runtime dates, observed barriers and captured failure diagnostics.
> Reuse unaffected evidence only with matching relevant hashes and explicit reasons.
> Capture a fresh resource baseline, preserve all persistent/unrelated/stopped
> resources, and clean up every owned target/preview. If runtime is unavailable,
> report the exact blocker without shared infrastructure changes or acceptance
> claims. Update the contract, truthful trackers and a dedicated acceptance report;
> preserve DONE history and the ISS-023 disposition. Report exact files, checks,
> failures/corrections, source hashes, cleanup comparisons and final Git state.
> Do not stage, commit, push, deploy or modify shared infrastructure.
