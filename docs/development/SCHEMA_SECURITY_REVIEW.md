# Maw3ady pre-implementation schema and security review

**Date:** 2026-10-09. **Disposition:** review complete; business implementation
and acceptance remain pending. This is a design review, not evidence of
vulnerabilities in the committed application or authorization to implement SQL.

The review sections below preserve their original pre-implementation snapshot.
The subsequent identity implementation status at the end records the later,
separately authorized subset; original absence statements are historical.

**Current-scope pointer (2026-10-14):** later [implemented capabilities](../../IMPLEMENTED.md)
and [DEC-032–046](../../DECISIONS.md) supersede historical absence/proposal status
for bounded onboarding, admin MFA and application review. Original findings and
evidence below are retained. The actor matrix is a design inventory, not a grant
of manager/staff/admin service powers. The new
[owner service contract](OWNER_SERVICE_MANAGEMENT_CONTRACT.md) now has approved
S1–S6 / DEC-047–052 for only a private owner catalog. Implementation/evidence is
tracked in [OWNER_SERVICES.md](OWNER_SERVICES.md); broader gates remain open.
The later [hours/closures contract](OWNER_HOURS_AND_CLOSURES_CONTRACT.md) is approved
as DEC-053–059 on 2026-10-22 for private weekly/closure representation, authority,
history and concrete DST conversion. Code and the two exact libraries now exist;
fresh acceptance is tracked in [OWNER_HOURS_AND_CLOSURES.md](OWNER_HOURS_AND_CLOSURES.md).
This bounded slice does not close broader D4/ISS-006 or booking/availability gates.

The [staff catalog contract](OWNER_STAFF_CONTRACT.md), dated 2026-10-23, maps
F01–F04/F12/F16/F17 to the approved DEC-060–066 / ST1–ST7 private owner roster
and same-shop service assignments. Independent identities grant no Auth/membership
access. Exact projections, restricted owners, tenant/version FKs and complete
aggregate history have [source-bound isolated acceptance](OWNER_STAFF.md):
SQL/API/browser evidence, 27 observed authorization/concurrency barriers, focused
review corrections and ownership cleanup. D2 delegation, staff schedules/time
off, public availability/booking and broader review gates remain separate.

The [staff schedules contract](OWNER_STAFF_SCHEDULES_CONTRACT.md), 2026-10-23,
maps F02/F05/F12/F15/F17 to SS1-SS7, now explicitly approved as DEC-067–073. It reconciles public
schedule/delegated policies, paid-leave fields and destructive weekday history
with approved owner-only independent week snapshots and versioned future time off.
Whole-week identity/history is the approved alternative to F17's per-shift approach.
The private implementation has [source-bound isolated acceptance](OWNER_STAFF_SCHEDULES.md):
restricted RPCs/RLS, retained history/replay, ten API groups, 50 observed barriers,
functional browser evidence, focused capture correction and ownership cleanup.
These results close only the approved private slice; broader
scheduling/booking/D4 and privacy gates retain their own criteria.

Starting state verified: `main`, HEAD
`342e3fbf8c69d093bfc806b3279269027a53eb23`, clean working tree, empty index.
Three independent read-only streams reviewed schema/migrations,
authorization/auth/privacy, and transactions/tests. The coordinator reconciled
their findings and alone edited documentation. Source labels such as
“complete” and “ready” were not treated as verification.

The [Sprint 0.2 evidence](SPRINT_0_2_RECOVERY.md) and
[local runbook](LOCAL_SUPABASE.md) remain historical runtime evidence, unchanged.
The fixed project ID is `maw3ady-local-65db96c`. Application migrations/seeds
remain absent and disabled; Auth and Storage remain disabled. Current application
behavior is the scaffold and health endpoint, not any reviewed business flow.

## Sources and reconciliation

The current task governs scope; **A** overrides older references, followed by
[DECISIONS](../../DECISIONS.md) and tested implementation. References below use
`key:line–line` locations in the unchanged files at the starting HEAD.

| Key | Source                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------- |
| A   | [00 — Readiness and conflict resolution](../reference/00_Development_Readiness_And_Conflict_Resolution.md) |
| S   | [Complete logical schema](../reference/Mawaedi_Schema_Complete.md)                                         |
| M   | [02 — Migrations](../reference/02_Migrations.md)                                                           |
| R   | [03 — RLS policies](../reference/03_RLS_Policies.md)                                                       |
| F   | [04 — Database functions](../reference/04_Database_Functions.md)                                           |
| U   | [05 — Storage](../reference/05_Storage_Buckets.md)                                                         |
| H   | [06 — Authentication](../reference/06_Auth_Configuration.md)                                               |
| API | [07 — API](../reference/07_API_Reference.md)                                                               |
| B   | [08 — Business logic](../reference/08_Business_Logic.md)                                                   |
| J   | [09 — Background jobs](../reference/09_Background_Jobs.md)                                                 |
| V   | [Vision](../reference/Mawaedi_Vision.md)                                                                   |
| VAL | [13 — Forms and validation](../reference/13_Forms_And_Validation.md)                                       |
| SEC | [15 — Security](../reference/15_Security.md)                                                               |
| T   | [20 — Testing](../reference/20_Testing_Strategy.md)                                                        |

Also reviewed the operating contract, trackers, [source map](../../SOURCE_MAP.md),
[source manifest](../reference/SOURCE_MANIFEST.md), and
[setup reference](../reference/01_Supabase_Setup.md).
All required local review domains are available. Missing legacy basenames
`Mawaedi_Database_Functions.md` and `Mawaedi_RLS_Policies.md` at M:1397,1457
map to F and R; they are not additional unavailable technical domains.
Executable business migrations, generated business types, live business grants,
auth/storage acceptance, and concurrency evidence do not exist in this checkpoint.
No remote schema, deployed settings, or provider contract was assessed.

The root/reference schema copies are byte-identical (SHA-256
`604c5c0f2339d6a2549bdf0cc9337ce213251bc14557388b68d0b47073e8e748`).
S and M contain the same **45 core table definitions and 22 enums**, with matching
column declarations except M intentionally defers the deposit-to-appointment FK
to migration 011 (M:650–655,861–865). M:1415–1421 adds a 46th proposed table,
`lebanese_neighborhoods`, outside that inventory. The claimed 16-enum totals
(S:1549–1559; M:1473–1477) are inaccurate. Matching declarations do not resolve
the ownership, state, and privilege gaps below.

## Proposed actor/action/field contract

This matrix applies governing decisions and proposes the minimum remaining
permissions. It is not an approved replacement for canonical decisions.
Undeclared powers remain denied; a multi-role user is evaluated for the target
shop/action, not granted a union of all shops' privileges.

| Actor                                                | Read scope and fields                                                                                     | Permitted mutation contract                                                                                          | Protected fields / denials                                                                                                              |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Anonymous                                            | Allowlisted active-shop profile, public services/staff/photos/reviews, shop opening hours, computed slots | None                                                                                                                 | No customers, raw schedules, appointments, private files, billing, audit, fraud, or admin records                                       |
| Authenticated, unverified                            | Own minimal account/profile and invitation/setup state                                                    | Own profile allowlist; verification/setup only                                                                       | No booking, full dashboard, or admin operations                                                                                         |
| Verified customer                                    | Own profile, customer-facing appointment/deposit fields, own uploaded receipts                            | Booking/cancel/reschedule commands; own notes; receipt upload/replacement in allowed state                           | No price/payment/completion/approval edits, private shop notes/block reasons, arbitrary tenant/staff/service or asset ownership changes |
| Verified, accepted, active shop owner                | Own-shop operational data and necessary customer contact; receipts/documents; billing                     | Profile/catalog/schedule allowlists; guarded invitation/team and appointment/deposit commands; subscription requests | No self-approval/verification, manufactured trial/payment/refund facts, audit edits, or unrestricted ownership transfer                 |
| Verified, accepted, active manager                   | Own-shop operational projection; receipts/documents as A permits; authorized billing reads                | Delegated operational and appointment/deposit commands                                                               | No implied owner transfer, team delegation, financial authority, or admin approval                                                      |
| Verified, accepted, active staff                     | Public fields and authorized own profile                                                                  | No broader powers until F12 is decided                                                                               | Assigned calendar/contact/status powers are unresolved; no implicit manager rights                                                      |
| Active admin, verified email, current TOTP assurance | Administrative scope, including canonical private-document eligibility                                    | Audited approval/moderation and delegated administrative commands                                                    | Employee financial delegation needs D2; narrower document access is only a proposal; no audit UPDATE/DELETE                             |
| Service operation                                    | Minimum records for a named trigger/job/webhook purpose                                                   | Derived state, audit and notification effects, idempotently                                                          | Not a human identity or public bypass; never accept client-declared actor/tenant authority                                              |

Enforce row **and** field permissions at the database boundary. All human JWT
contexts normally use the database `authenticated` role, so column grants alone
do not distinguish customer from manager. Combine RLS with guarded commands and
specific column grants; revoke broader table grants that would defeat them.
Use explicit public/customer projections with reviewed view-owner/RLS semantics.
See [Supabase column privileges](https://supabase.com/docs/guides/database/postgres/column-level-security).

## Consolidated findings, in severity order

P0 blocks the named security/integrity gate; P1 must be settled before the named
feature; P2 is bounded correctness debt before its feature ships. These priorities
do not assert exploitation or current application exposure. “Decision: none”
means the governing behavior is already settled, not that implementation is tested.

### F01 — P0: row policies do not restrict sensitive field changes

**Gate:** membership/onboarding, appointment/deposit/billing writes and audit.
**Class:** confirmed document conflict. R:192–196 describes invitation acceptance
but permits whole-row updates; R:154–164 leaves shop approval fields writable.
R:828–846 delegates appointment field safety to application logic; R:1043–1046
allows owner subscription updates. “System” deposit/audit/identity inserts use
broad checks (R:653–657,1127–1132,1155–1158). Governing: AGENTS §4.1,
A:731–756,1069–1092; admin approval at API:858–864.

**Resolve:** commands derive identity and immutable fields; acceptance changes
only `accepted_at`; onboarding forces pending/unverified; approval is audited
admin work. Deny raw aggregate writes and forged audit/system facts. Walk-in and
merge commands must prove source/target shop authority (R:759–765,809–812).
Server mutations also require Zod validation, CSRF and risk-appropriate rate
limits; service jobs/webhooks authenticate before applying scoped transitions.
**Future test:** direct PostgREST/RPC attempts to change membership role/shop,
approver, price, payment, trial expiry or audit actor fail; legitimate commands
pass and roll back their audit on failure; CSRF/invalid service authentication
causes no mutation. **Decision:** D2; never relax the
field boundary to resolve it.

### F02 — P0: independent foreign keys do not establish tenant consistency

**Gate:** each tenant-owned relationship. **Class:** proposed improvement for a
confirmed schema gap. S:488–493,529–534,786–792,843–864,877–915,
1045–1048,1073–1076,1134–1138 allows independent staff/service/add-on/resource,
review and billing references without shared-shop constraints. Governing:
AGENTS §§4.1/4.4 and A:733–749.

**Resolve:** propose composite parent candidate keys and `(shop_id, related_id)`
FKs for tenant-owned relationships; derive redundant ownership values. Include
appointment-to-review customer identity and invoice/subscription consistency.
Global customers remain global; shop association still needs authorization.
**Future test:** same-shop positives and cross-shop inserts/reassignments,
including nullable references, under both ordinary roles and privileged fixture
connections; invalid relationships must fail independent of RLS.
**Decision:** none on isolation; physical constraint design is a proposal.
See [PostgreSQL 17 constraints](https://www.postgresql.org/docs/17/ddl-constraints.html).

### F03 — P0: privileged function contracts are incomplete

**Gate:** first helper, trigger or RPC. **Class:** proposed improvement addressing
documented omissions. F:27–74,594–626,639–656,751–770 uses definer functions
without an owner/EXECUTE/search-path contract; helpers accept audit targets/actions.
Governing: AGENTS §4.1 and A:1069–1092.

**Resolve:** inventory every function's caller, target, returned fields, owner,
invoker/definer need and grants. Prefer invoker; necessary definers use a
least-privilege non-login owner, fixed safe `search_path` (proposed empty path
with fully qualified names), and body authorization using trusted `auth.uid()`.
Create/revoke default PUBLIC execution atomically; grant only intended signatures
to intended callers. Keep internal helpers outside exposed schemas, with only
the execution needed by policies/triggers. Distinguish service calls from human
actors; null caller identity is not permission. **Future test:** inspect catalog
owners/config/grants, deny unintended calls and cross-tenant IDs, test name
shadowing and permitted trigger paths. **Decision:** none; technical design review
required. [PostgreSQL definer guidance](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY)
documents default PUBLIC execution and safe search paths.

### F04 — P0: authentication examples do not enforce the canonical boundary

**Gate:** booking, full dashboard, admin data/RPCs. **Class:** confirmed document
conflict. F:27–46 and H:536–549 check admin membership without current MFA;
H:566–573 checks enrollment. SEC:75–92 checks `aal2` only in middleware;
H:486–488 uses an old booking route guard. SEC:117–123 omits accepted membership.
Governing: A:149–183 and DEC-008/009/010.

**Resolve:** verified email at protected server/database boundaries; accepted,
active target-shop membership; admins additionally need active capability and
current TOTP-backed assurance. Enrolled factors alone are insufficient. Allow
only minimal MFA bootstrap access; reject user-editable verification/role claims.
Keep Phase 1 email/password + Google and secure-cookie sessions; phone, magic
links and Apple stay deferred. **Future test:** direct protected booking,
full-dashboard and admin data/RPC access denies unverified users,
unaccepted/revoked members and AAL1 admins; authorized AAL2
passes, spoofed metadata does not. **Decision:** D2 for recovery/recent-auth details,
not whether MFA is mandatory. [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa)
supports database enforcement of current assurance.

### F05 — P0: public and customer reads need explicit field projections

**Gate:** public profile/availability and customer views. **Class:** confirmed
document conflict. R:329–339,381–390 exposes raw staff schedules against
A:601–639. Whole-row shop/staff reads (R:143–147,298–307) do not separate private
verification/contact/auth fields (S:244–253,359,367–368). Customer reads include
private block reasons/shop notes (R:787–790,823–826; S:747–753,812–814).
Governing: A:643–676 and DEC-017.

**Resolve:** no public/unrelated-user reads of the five raw scheduling tables;
return computed slots and allowlisted public fields only. Separate private
columns from otherwise visible records, including global customer demographics.
**Future test:** direct column queries, joins, views and RPC responses deny
private fields while approved projections work; slot output has exact keys.
**Decision:** D2 for staff/customer contact needs; scheduling privacy is settled.

### F06 — P0: the booking example cannot prove empty-slot concurrency safety

**Gate:** booking RPC; ISS-005. **Class:** confirmed document conflict.
B:446–455,466–488 performs checks without a competing guard lock, despite the
row-lock claim at B:598–600. Governing: A:760–779, DEC-018.

**Resolve:** the proposed transaction protocol below locks an existing shop row
before rechecks; locking only matching appointments cannot guard an empty slot.
Every competing writer must participate. **Future test:** independent connections,
synchronized before competing requests, produce one winner for overlapping
requests to an initially empty single-capacity slot; no orphan allocations or
deposits. Repeat explicit/Any staff, manual booking and reschedule/resource races.
**Decision:** none on safety; the lock architecture remains a technical proposal.

### F07 — P0: staff assignment, eligibility, resources and snapshots disagree

**Gate:** booking validation/allocation. **Class:** confirmed document conflict.
B:395–455,529–540 misses required rechecks and inserts requested staff directly;
API:323–330 permits null while S:789–792 requires actual staff. B:457–496 allocates
one resource despite quantity at S:580–589. Add-on pricing and snapshot selection
differ (B:431–440,548–562). Governing: A:544–597,731–756.

**Resolve:** recheck every canonical condition under the guard; derive customer
identity, choose an actual qualified staff member, allocate the required distinct
exclusive resource rows for the full interval, and freeze one validated
price/duration/add-on set. Reject unknown/inactive/deleted/incompatible add-ons.
Manual bookings require a distinct authorized contract. **Future test:** stale
displayed slot after shop/staff/block changes fails; null staff assigns correctly;
quantity two needs two units; two competing quantity-two bookings cannot share
three units; duplicate add-ons cannot skew totals. **Decision:** D4.

### F08 — P0: deposit confirmation and expiry are not one atomic transition

**Gate:** pending-deposit holds/jobs. **Class:** confirmed document conflict.
J:123–173 selects only `pending` then separately updates deposit/appointment;
B:634–643,665–688 separately confirms state. Governing: A:783–799 requires
immediate holds and cancellation after deadline without confirmation.

**Resolve:** under the booking guard, lock/re-read deposit and appointment and
atomically apply permitted state, allocation, audit and outbox changes. Receipt
upload is not confirmation; `awaiting_review`/rejected state cannot silently
avoid expiry. Conditional transitions and unique effect keys make retries safe.
**Future test:** confirmation/expiry, upload/expiry and duplicate-worker races
have one valid result, no resurrection, no duplicate effect and consistent slot
release. **Decision:** D5; receipt grace would qualify the canonical rule and
therefore remains a proposal.

### F09 — P1: migration inventory and access-at-creation need correction

**Gate:** first migration acceptance. **Class:** confirmed document conflict.
M:1401–1450 mixes a lookup table and “development-only” seed content into the
normal chain without an environment guard or RLS for that table. The 45 core
tables already enable RLS at creation; the extra lookup table is the exception.
Deferring usable policies to migration 020 (M:1455–1457) is not itself an access
window. Governing: A:303–381,1074 and AGENTS §§4.1/4.5.

**Resolve:** use the dependency order below; pair RLS at creation with explicit
grant/default-privilege review. Separate optional fixtures from
production schema; explicitly classify any required geography reference data.
Keep ordered, applied-once semantics, not blanket rerun wrappers.
**Future test:** seeds-off rebuild, exact catalog inventory, defaults/constraints/
grants and denial after each exposed-table migration; failed migration rolls back
creation and security together. **Decision:** D1 for geography data only.

### F10 — P1: canonical city URLs conflict with schema and slug helpers

**Gate:** shop schema/onboarding/public routes. **Class:** confirmed document
conflict; normalization remains an unresolved design question. S:209–265 and
M:220–279 lack `city_slug` and use `(city, slug)`; F:485–523 checks slug globally;
VAL:101–123 lacks the canonical city identifier. Governing: A:211–277, DEC-012.

**Resolve:** required normalized `city_slug` and shop `slug`, unique
`(city_slug, slug)`, separate display names, city-scoped collision handling backed
by the database constraint. **Future test:** identical shop slugs in different
cities pass; same-city normalization collisions and simultaneous duplicates fail
predictably; blank/invalid identifiers fail. **Decision:** D1.

### F11 — P1: shop drafts and bootstrap dependencies are unresolved

**Gate:** onboarding/owner/trial creation. **Class:** unresolved design question.
Checklist shop drafts precede pending submission; S:91–93,209–221 has no draft
state/partial-row model; H:291–303 inserts at wizard completion. F:681–770 needs
settings, subscription, deposit settings and membership tables, and hardcodes
trial price; settings are at M:1162–1191. Governing: A §26 and
[onboarding acceptance](../../IMPLEMENTATION_CHECKLIST.md#shop-onboarding-and-approval).

**Resolve:** propose an unpersisted wizard draft and one complete pending-shop
transaction; install dependencies before enabling creation. Validate configured
trial/price defaults; derive a non-null owner and roll back shop/owner/trial
together. Do not silently change trial start. **Future test:** exactly one accepted
owner and 30-day trial; missing settings/dependency failure leaves no partial shop;
retries do not duplicate creation. **Decision:** D1; persisted drafts need an
explicit schema/state proposal.

### F12 — P1: delegated capabilities and platform blocking lack a full contract

**Gate:** delegated staff/admin operations and booking eligibility.
**Class:** unresolved design question. S:193–200,274–283 has roles/permissions;
API:889–896 has employee financial permission, while R:1049–1088,1165–1169 uses
broad admin checks. A:741 requires platform blocks, but S:703–750 and B:409–415
provide only shop blocking. Governing: AGENTS §4.1, A:187–207,733–749.

**Resolve:** approve actor/action/field capabilities and an admin-controlled,
audited platform restriction source. Keep shop blocks scoped; do not silently
make global customer merges a manager power. **Future test:** manager(A)/staff(B)
cannot act as manager(B); employee without financial permission denied;
revoked role fails; platform block applies to all shops and shop block to one.
**Decision:** D2/D3. Default deny until each affected capability is specified.

### F13 — P1: private asset ownership and replacement examples disagree

**Gate:** receipts/verification documents and signed URLs. **Class:** confirmed
document conflict plus unresolved lifecycle details. U:258–270 and R:665–671
authorize the appointment's current customer, not recorded uploader (S:659–674).
U:413–445 uses upsert/customer deposit UPDATE absent from its policy set.
U:323–371 excludes managers and some admins. Governing: A:680–725,1026–1065.

**Resolve:** authoritative asset ID binds immutable object path, uploader, tenant
and deposit/document purpose. Preserve private buckets and governing uploader/
owner/manager/admin/service access; narrowing that set needs an explicit proposal.
Authorize asset access before signing, never accept arbitrary paths; short bounded
TTL, no public URLs or signed-URL logging/caching. Upload/finalization needs
reconciliation after partial failure; replacement must preserve state rules.
Enforce A's MIME/size limits server-side against file content, not just declared
extension/MIME (SEC:439–500).
**Future test:** forged path/uploader, wrong shop, spoofed MIME, oversized files
and post-confirmation replacement fail. A newly assigned appointment customer
does not gain a prior uploader's receipt; retain the uploader's governing access.
Allowed access, orphan handling and URL expiry are tested. **Decision:** D6. Upsert requires additional
permissions; do not solve it with broad grants
([Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)).

### F14 — P1: cancellation/rescheduling and deadline cutoffs need decisions

**Gate:** appointment transitions/offline deposits. **Class:** unresolved design
question plus conflicting examples. B:504–511,705–709,733–773 lacks a unified
contract; API:340–359 places a deadline after appointment start; API:461–467 is
only a reschedule stub. V:112–117 permits configured 12-hour–90-day deadlines.
Governing: A:731–799,809–823.

**Resolve:** revalidate/reserve the new interval and release the old atomically;
failure preserves the original. Define legal source states, actor, cutoff equality,
price snapshots, deposit/deadline carry-over and actual offline refund evidence.
**Future test:** failed/competing reschedules, stale cancel/complete calls, exact
cutoff equality and retries cannot lose holds, duplicate refunds or overwrite a
later transition. **Decision:** D5; a refund request is not proof of payment.

### F15 — P1: interval and timezone examples contradict the correction layer

**Gate:** availability; ISS-006. **Class:** confirmed document conflict.
B:126–133 misses partial overlaps; B:230–241,298–331 and T:95–165 use host-local
date assumptions. Governing: A:385–540, DEC-013/014/015; V:329 already requires
rejecting nonexistent local times and explicitly resolving duplicated times.

**Resolve:** half-open overlap everywhere; shop-local 15-minute generation using
date-fns/date-fns-tz, UTC boundaries, service/add-on/buffer occupancy. Validate
positive intervals and full containment in opening/working periods.
**Future test:** adjacency, both partial overlaps, containment, buffer/closing-time
edges, split shifts, cross-date ranges, Beirut DST transitions and round trips give
the same result under different process timezones. **Decision:** D4 for duplicate
time representation/overnight hours, not whether to handle DST.

### F16 — P1: example tests do not prove the required security/concurrency gates

**Gate:** future migration/RLS/RPC acceptance. **Class:** proposed improvement.
T:469–497 is sequential; T:388–414 uses service-role fixtures; T:531–596 checks
coarse rows; T:774–793 proposes a destructive definer reset helper. Governing:
A:1096–1126, AGENTS §§6–7, DEC-026/027/028.

**Resolve:** privileged fixture setup is separate from assertion clients. Exercise
the matrix through ordinary JWTs/direct data/RPC/Storage paths, including denied
columns and functions. Use independent connections/barriers for races; never ship
a callable destructive reset helper in application migrations. **Future test:**
catalog and role checks described here run in a separately authorized isolated
test target; a restart is not a fresh database. **Decision:** authorize that future
test environment separately; no reset or business tests were run in this review.

### F17 — P2: history examples lose distinct shifts and billing transitions

**Gate:** scheduling history/billing/audit. **Class:** confirmed document conflict.
S:386–410 supports split shifts; F:194–210 closes all staff/day history on one
shift update. F:379–386 maps `past_due` to `cancelled`; S:1050–1053 lacks the
matching history event. Governing: history model and A:841–860,1083.

**Resolve:** stable shift identity and explicit old/new versions; accurate billing
transition events. Guard terminal-state metrics too (F:313–354).
**Future test:** changing/deleting one shift preserves the other; past-due differs
from cancellation; replayed completion/job execution does not double-count.
**Decision:** none on correctness; event vocabulary is a bounded implementation
proposal, not a change to subscription policy.

### F18 — P2: deposit cardinality and financial constraints need explicit rules

**Gate:** deposit/billing schema. **Class:** proposed improvement with unresolved
cardinality. S:448–455,628–674,1073–1125 lacks complete null/value/cardinality
constraints. Governing: A:1108 and
[checklist deposit rules](../../IMPLEMENTATION_CHECKLIST.md#deposits),
baseline lines 247–250 (single receipt/replacement).

**Resolve:** propose one logical deposit per appointment with attempt history,
one active receipt and atomic replacement; explicit non-null state fields,
positive/non-negative amounts as appropriate, valid deposit configuration and
consistent totals. Defaults alone do not reject nulls.
**Future test:** invalid values, duplicate logical deposits and simultaneous
receipt replacements cannot violate the agreed invariant, including through
privileged fixture writes. **Decision:** D5 for attempts and deposit caps.

## Proposed transaction invariant

This is a design to validate later, not implemented or approved SQL. For the
first booking implementation, serialize same-shop scheduling mutations on the
existing shop row. Lock it **before** reading eligibility/availability; perform
rechecks in subsequent READ COMMITTED statements after any wait. Row locks cover
retrieved rows, and successive READ COMMITTED statements obtain fresh snapshots
([PostgreSQL locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS),
[isolation](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED)).
This deliberately trades per-shop write concurrency for an auditable protocol.

All create/manual-create/reschedule/cancel/expiry/confirmation/completion/no-show paths and competing
shop/service/staff/resource/schedule/block mutations must follow the protocol.
Shared identity/platform-block changes need a defined compatible lock order as
well; a shop lock alone does not serialize a global block. Deny bypass DML,
document lock order and bounded retry/idempotency behavior, and test the actual
RPC isolation/snapshot behavior. Exclusion constraints may add defense; the
addendum does not require silently replacing the architecture with them.

Inside the guard: derive actor/customer, check canonical eligibility, derive
duration/price once, choose actual staff, allocate all required distinct resources,
then insert appointment/snapshots/deposit/audit/outbox atomically. Use
`existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`
for every conflict. `pending_deposit` and `confirmed` hold the full occupied
interval; cancellation/expiry releases occupancy while retaining history.
The existing resource model represents exclusive units, not pooled capacity.
Rescheduling reserves the new allocation in the same transaction as releasing
the old; any failure preserves the old booking.

## Proposed migration dependency order

Each step is future, separately scoped work, not permission to copy the entire
schema. Every application table is created with RLS and explicit table/sequence
privilege restrictions in the same migration transaction. Restrict defaults for
the actual object-creating roles; no client schema CREATE/TRUNCATE or accidental
function EXECUTE. Enabled RLS without policies denies ordinary users, but owners
and BYPASSRLS roles need separate treatment and tests
([PostgreSQL RLS](https://www.postgresql.org/docs/17/ddl-rowsecurity.html)).

1. Minimum schemas/privileges/types/extensions required by the first slice.
2. Profiles and admin identity; profile trigger only after dependencies exist.
   Keep admin bootstrap/operator provisioning separate from ordinary signup.
3. Canonical shops, memberships/categories, settings, audit and minimum trial/
   subscription dependencies; then hardened helpers and atomic onboarding.
   Enable usable policies/commands only with their field/role tests.
4. Services/staff/hours/add-ons/resources and tenant constraints/history.
5. Customers/shop association, appointments and allocations with concurrency
   protection. Deposit tables can follow appointments; if retaining historical
   ordering, explicitly defer their FK until its target exists. Install sequences
   before reference-code functions and functions before dependent triggers.
6. Receipts/private Storage, reviews, billing/jobs and notifications only with
   their authorized feature. Reconcile all F/J RPC and API contracts against the
   resulting catalog. Separate optional fixtures from required reference data.

Migrations remain ordered and applied once; test reconstruction on a fresh,
explicitly authorized isolated target, then incremental migration tracking and
generated types. Validate denial at each exposure boundary, constraints,
function ownership/grants, and seed independence. Later staging acceptance is
separate. Do not reset this data-preserving local project for this review.

## Decisions needing input before their gates

| Decision                                                                | Needed before                           | Proposed starting position; not a canonical decision                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 — geography, URL changes, draft persistence                          | Shop schema/onboarding (F09–F11)        | Controlled city/neighborhood identifiers, stable URLs; wizard-only draft and one pending-shop transaction. Decide rename/redirect behavior and whether persisted drafts are required.                                                                                             |
| D2 — owner transfer, staff/manager/admin delegation, sensitive recovery | Team/admin operations (F01/F04/F05/F12) | Deny final-owner removal/transfer until specified; define assigned-calendar/contact/status and financial/document capabilities. Decide global customer-merge authority and recent-auth/recovery rules. Any narrowing of A's private-document access remains an explicit proposal. |
| D3 — platform restrictions                                              | Booking eligibility (F12)               | Admin-only audited restriction source; decide identity target, expiry, unblock and appeal authority.                                                                                                                                                                              |
| D4 — scheduling input details                                           | Availability/booking (F07/F15)          | Reject duplicate add-on IDs; exclusive resource units; explicit offset/instant for duplicate local times. Decide overnight hours. Pooled capacity would need a new model.                                                                                                         |
| D5 — deposits and appointment transitions                               | Booking/deposit mutations (F08/F14/F18) | One logical deposit with attempts; define deposit cap, near-term booking/deadline rule, cutoff equality, reschedule snapshots and deposit carry-over. Receipt grace is a proposed change to canonical expiry, not silently adopted.                                               |
| D6 — private asset lifecycle                                            | Storage/signing (F13)                   | Approve short signed-URL TTL, replacement/finalization and retention/deletion rules while preserving canonical eligible actors.                                                                                                                                                   |

None requires an answer to complete this documentation review. Do not reopen
settled city-scoped uniqueness, privacy, verified email, admin TOTP, true overlap,
actual-staff assignment, or transactional booking requirements.

## Smallest recommended first implementation task

**Proposal: deny-by-default identity schema and migration acceptance harness.**
Limit to required types, `user_profiles`, `admin_users`, narrowly scoped profile
initialization, and permission/catalog tests. Keep admin data entirely closed to
ordinary signup; no privileged admin RPC is needed yet. Defer shops until D1,
and defer booking, billing, Storage and auth UI. This smaller slice avoids
silently deciding the unresolved tenant/bootstrap product contracts.

Acceptance for a later authorized task:

- Ordered applied-once migrations rebuild an explicitly approved isolated local
  test target with fixtures disabled; migration tracking and generated types agree.
- Creation and security are atomic; no client access window. Catalog assertions
  verify RLS, privileges, required constraints and any helper owner/search path.
- Profile initialization cannot grant admin capability; only approved own-profile
  columns are writable. Anonymous/cross-user access and admin role/permission/
  active-state mutation fail; permitted self-profile behavior passes.
- Tests use ordinary actors for assertions, separate fixture administration, and
  do not install a destructive public reset RPC. Existing application gates pass.
- The fixed project's data and unrelated workloads remain protected; any needed
  runtime/configuration/test-target changes require the subsequent task's scope.

## Evidence and tracker disposition

Review findings are tracked by open ISS-019; ISS-004/005/006/007 retain their
specific implementation gates. ISS-016/017/018 remain open: this review supplies
no new dependency audit or shared-host security clearance. DECISIONS and all
historical references/recovery evidence are unchanged.

Documentation validation under Node `20.20.2` / npm `10.9.2`:

- Prettier `3.9.6` formatted only this new report; its `--check` passes. Existing
  trackers retain their established layout; no broad formatting rewrite.
- `git diff --check` and a whitespace/conflict-marker check including the new
  file pass. Git's LF-to-CRLF notices are informational.
- All 27 local links, both linked anchors and 130 cited source ranges validate;
  the three reviewers also checked substantive citations and the consolidated
  proposals. Official platform references were read for mechanics, not authority
  to change project decisions.
- Scoped credential-pattern scan: zero findings in seven deliverables. Ten
  environment/runtime/private-upload/recovery-path ignore probes pass, with no
  sensitive path already tracked. This is not a full-history secret audit.
- Tracked diff is limited to six Markdown trackers, plus this new untracked
  report; index remains empty. Package/lock/config hashes still match committed
  recovery evidence. No application, dependency, configuration or historical
  reference/evidence file changed.

The ordinary execution helper initially returned
`helper_unknown_error: setup refresh had errors` before process launch; approved
scoped commands completed the reads/document checks. This did not require any
Docker or WSL diagnosis or change.

Unchanged application/runtime evidence is reused from the committed recovery
report; no installation, application tests, business tests, migrations, resets,
Docker/WSL operations or remote work were run. Ending branch/HEAD remain
`main / 342e3fbf8c69d093bfc806b3279269027a53eb23`; six modified tracked files,
one untracked review, empty index. Nothing staged, committed or pushed.

## Subsequent identity implementation status — 2026-10-09

The user subsequently authorized the bounded first identity slice and a separate
disposable runtime target. The proposal/history above is preserved. See
[IDENTITY_DATABASE.md](IDENTITY_DATABASE.md) for implementation, commands,
failures, exact permission contract and evidence limits.

- F01: identity-only SELECT/UPDATE own-row policies and explicit two-column
  UPDATE privileges pass; anonymous/protected-field/admin denials are tested.
- F03: the private initializer uses `NEW.id`, bounded untrusted metadata, a
  restricted non-login owner, fixed search path and no client execution.
  Exactly-one-profile/no-admin and failure rollback pass.
- F09: one ordered atomic migration, actual platform default-ACL inspection,
  fresh seed-free reconstruction, no-pending apply and generated types pass.
- F16: 14 grouped SQL catalog/role/claim tests separate fixtures from ordinary
  assertions and distinguish exact denial SQLSTATE from correctly filtered rows.

These are demonstrated identity subcriteria, not closure of the broader findings
or ISS-019. Real signup/JWT/PostgREST, verified-email/MFA/session enforcement,
admin provisioning, tenant isolation and all transaction/business gates remain
pending. The limited own-profile contract does not require verified email and
grants no protected capability. Decisions D1–D6 are unchanged; no new answer is
needed for this completed slice. ISS-016/017/018 remain open; ISS-020 records a
pinned-platform crash with a verified migration workaround.

The fixed persistent project/configuration/data and unrelated workloads were
preserved. Only recorded disposable resources were reconstructed and removed.
Fresh application checks pass; this does not establish business or production
readiness. No staging, commit or push.

## Subsequent local Auth/PostgREST acceptance — 2026-10-09

The separately authorized follow-up to local checkpoint `e5f539a` adds real
public signup, local email confirmation and password-session/PostgREST evidence
for the existing identity contract. The migration and canonical decisions are
unchanged. See [identity acceptance evidence](IDENTITY_DATABASE.md#local-auth-and-postgrest-acceptance--2026-10-09).

- F01: both genuine users pass own reads/name-language updates; protected/mixed
  writes, direct INSERT/DELETE and admin access fail with exact HTTP/SQL codes.
  Cross-user reads/updates are correctly filtered with unchanged persisted state.
- F03: public signup initializes exactly one expected profile, rejects metadata
  authority and creates no admin membership; malformed display input falls back.
- F09/F16: immutable schema/type applicability, 14 SQL groups and 10 genuine API
  groups pass on a new disposable target with source-bound evidence and cleanup.
  Two earlier assertion-expectation failures remain documented.

This narrows the local identity evidence gap only. It does not close ISS-019,
other actor/tenant/business findings, browser session/token lifecycle, OAuth,
real MFA, business verified-email or production gates. ISS-016–020 remain open;
ISS-020's root cause/platform remediation is still unproven. The persistent
project and unrelated resources were preserved. Nothing staged, committed or pushed.

## Subsequent local account application — 2026-10-09

[ACCOUNT_AUTH.md](ACCOUNT_AUTH.md) records the authorized application milestone
from checkpoint `8e0ee12`: genuine browser signup/confirmation/login, password
recovery/reset, protected profile editing, HttpOnly session refresh and local
logout. Final SQL/API/browser evidence and independent review corrections narrow
F01/F03/F16's local identity/session subcriteria; F09's migration/types remain
immutable and verified. No customer/shop/admin membership is created.

This does not amend D1–D6, close ISS-019 or establish tenant/business authorization.
Distributed rate/recovery state, broader token lifecycle, OAuth/MFA, business
verification and production remain pending. ISS-016–020 remain open. Earlier
findings, failed attempts and evidence limitations above remain historical.

## Proposed onboarding contract — 2026-10-10

[SHOP_ONBOARDING_CONTRACT.md](SHOP_ONBOARDING_CONTRACT.md) develops D1 into
concrete recommendations for controlled geography, its reference-data authority,
city-scoped URL normalization/immutability and memory-only wizard drafts. It
preserves the canonical 30-day trial starting at shop creation and maps
F01–F05/F09–F11/F16 plus initial history/value constraints to future acceptance.
P1–P3 and the proposed complete submission/pending-dashboard scope require user
approval; an approved national catalog is still missing. D1 is not resolved by
writing the proposal. No migration, RLS, tenant authorization or shop runtime test
is implemented. D2–D6 and ISS-016–020 remain open; earlier evidence is preserved.

## Onboarding design approval and geography review — 2026-10-10

The preceding proposal entry is historical. The user subsequently approved P1's
catalog structure, P2's ASCII/uniqueness/no-URL-change rules, P3's memory drafts
and the pending-only read-only field/access subset except neighborhood requirements.
DEC-032–035 record that scope. D1 remains **partially resolved**: dataset/individual
mapping/coverage and neighborhood decisions are pending, as are numeric creation
limits and separate implementation authorization.

[SHOP_ONBOARDING_CONTRACT.md](SHOP_ONBOARDING_CONTRACT.md) now requires current
verified identity, active accepted ownership and pending/non-deleted lifecycle
for replay. A6 covers revocation/lifecycle races and original-result preservation
despite catalog/configuration changes; A10 covers the proposed database creation
allowance, concurrent distinct keys and authorized replay at the limit.
[GEOGRAPHY_DATA_DECISION.md](GEOGRAPHY_DATA_DECISION.md) compares three primary
datasets and supplies an unapproved candidate with measured mapping/slug/coverage
gaps. F09–F11 have clearer design requirements, **not** migration/catalog/tenant
acceptance. No finding is closed by candidate preparation. D2–D6 and ISS-016–020
remain open; all prior implementation and failure evidence is retained.

## Verified fictional-catalog onboarding mechanics ? 2026-10-11

DEC-036?038 approve nullable reviewed subdivisions, the transactional three-creation
rolling allowance and isolated fictional-only implementation. The successful
[onboarding acceptance](SHOP_ONBOARDING.md) narrows F01?F05/F09?F11/F16 for the
verified-owner pending-shop boundary, with initial trial/history/audit invariants
only. Restricted commands, closed tables/RLS, actor-derived ownership, rechecked
replay authorization, quota/concurrency/rollback and explicit owned selection
pass real local SQL/Auth/API/browser checks. Original identity and account-browser
regressions pass on the same final target.

The real dataset, locality mappings, immutable catalog-publication model and
nationwide acceptance remain unapproved. This does not close D1's real-data gate,
D2?D6, ISS-019 or ISS-016?020. No admin approval, operational membership, booking,
payment, upload or production capability is implied. The report preserves failed
attempts, corrections, independent review, source hashes and cleanup evidence.
