# Maw3ady integrated booking system contract

**Status: B1–B10 and their detailed rules approved and implemented; integrated acceptance remains incomplete.**

The [hosted acceptance report](HOSTED_BOOKING_ACCEPTANCE.md) distinguishes passed
components, unchanged failed managed HTTP deadline gates and pending email,
fresh reconstruction and staging checks. The rules below remain unchanged.
**Date:** 2026-11-02. **Integration owner:** the coordinating agent.
The user authorized this whole work package, calendar dependency verification,
design, independent review, and local implementation after the unresolved product
choices are approved. On 2026-11-02, after reviewing this concrete bundle, the user
said “You have approval go ahead.” This approves B1–B10 and their detailed rules,
recorded as DEC-080–089. Approval covers the detailed rules, not just table labels.
The reviewed pre-approval contract SHA-256 was
`067085835e93a6c5ab921b3cf6f19750dca842abdf4143c9a6c3f507b053606b`.

This package includes resources, add-ons, operational eligibility, customer
availability, transactional booking, appointment management and offline deposits.
Resource-free or add-on-free booking is not a substitute for this scope. There is
one integrated acceptance report, [BOOKING_SYSTEM.md](BOOKING_SYSTEM.md), maintained
through the internal phases; a design checkpoint is not a final acceptance pass.

## 1. Starting state and authority

The actual branch is `main`, HEAD
`ac2959929538d5bc9b8c27abaf95136a6154aa6d`. The index is empty. The worktree is
**not clean**: it contains the calendar follow-up in `lib/owner-hours/calendar.ts`,
`scripts/test-identity-db.mjs`, `tests/calendar-host-timezone/`, its report, and
six tracker files. Preserve those changes. The starting inventory contains 303
tracked/unignored files and sixteen committed migrations. An ignored baseline
records every file hash and the inherited patch before this package's edits.

Read AGENTS, readiness, decisions and trackers in their prescribed order. Apply
readiness before decisions, tested implementation and legacy examples. The
accepted onboarding, approval, service, hours, staff, staff-schedules and private
preview contracts continue to govern their existing capabilities except for the
explicit, narrowly described B6 extension. Original reports remain historical.

The named ISS-006 shared-helper defect already has a focused correction and
runtime evidence in [CALENDAR_HOST_TIMEZONE_REVIEW.md](CALENDAR_HOST_TIMEZONE_REVIEW.md).
Fresh independent verification reproduces the committed defect, verifies the
current correction in UTC/Beirut/Paris/New York processes, and matches all 222
inputs of the six retained Runtime04 artifacts. It does not rewrite committed UTC
facts or rerun past browser sessions. Runtime04's exit 1 from unexpected unrelated
ERP stops remains qualified, with cause unknown. It is not converted to a pass.
The broader booking/DST/resource acceptance in this contract is still required.

### Reconciliation with sources and implementation

| Governing input | Reconciled implementation consequence |
| --- | --- |
| [Readiness §§12–24](../reference/00_Development_Readiness_And_Conflict_Resolution.md), DEC-013–020 | UTC facts, Beirut wall grid, half-open overlap, full resource quantities, actual staff, transactional rechecks, private schedules, immediate deposit holds and expiry are settled invariants. |
| [Security review F01–F08, F12–F18, D3–D6](SCHEMA_SECURITY_REVIEW.md) | Field allowlists, same-shop FKs, restricted functions, empty-slot locks, global blocks, financial transitions and private assets need implementation and positive/negative evidence. |
| [Owner services](OWNER_SERVICE_MANAGEMENT_CONTRACT.md), DEC-047–052 | Reuse exact USD/text/version/replay conventions; existing `services` has no online, resource, add-on or deposit controls. Add a separate booking-configuration aggregate; preserve the existing seven-field service payload. |
| [Staff](OWNER_STAFF_CONTRACT.md), DEC-060–066 | Profiles are independent of accounts. Preserve the accepted inactive-service assignment rule; it does not authorize inactive selections for new add-on/booking requests. |
| [Hours](OWNER_HOURS_AND_CLOSURES_CONTRACT.md), [staff schedules](OWNER_STAFF_SCHEDULES_CONTRACT.md) | Current weeks and retained UTC exceptions are authoritative. B6 adds appointment protection to schedule writers through a forward migration, without changing old histories or conversion facts. |
| [Preview](AVAILABILITY_CONTRACT.md), DEC-074–079 | Keep the owner-only base-service schedule-fit boundary and its truthful limitations unchanged. A distinct customer calculation evaluates occupancy/resources/add-ons and operational eligibility. |
| [Legacy schema](../reference/Mawaedi_Schema_Complete.md), [forms](../reference/13_Forms_And_Validation.md) | Adopt explicit source-informed fields only. No active/online defaults, cascade deletion of histories, arbitrary resource quantity omission or unchecked arrays. |
| [Business logic §§1–4](../reference/08_Business_Logic.md), [API §3](../reference/07_API_Reference.md) | Replace check-then-insert and multi-request transitions. Never trust requested customer, price, staff assignment, resource IDs, status or timestamps. Upload is not confirmation; a refund request is not a refund payment. |
| [Vision deposit/trust rules](../reference/Mawaedi_Vision.md), readiness §25 | Offline payment only, optional private receipt, owner confirmation. No implicit payment provider, SMS, WhatsApp, real customer email or commercial entitlement. |
| [Security](../reference/15_Security.md), [jobs](../reference/09_Background_Jobs.md), [storage](../reference/05_Storage_Buckets.md) | Enforce current database authority, Origin/CSRF, limits, atomic effects and private validated assets. Legacy broad grants, refresh-token deletion and unverified webhook examples are not adopted. |

## 2. One product approval bundle

These are the genuinely unresolved choices. Routine schema layout, indexes,
function decomposition, React composition and test plumbing need no further
approval. Existing locked UTC/privacy/verification/offline-payment decisions are
not reopened. Alternative business behavior requires a concrete replacement in
this contract before dependent implementation.

| ID | Recommendation to approve, including detailed sections below | Alternative and concrete consequence |
| --- | --- | --- |
| B1 — Resources | Exclusive room/station/equipment units; 1–10 of each type, at most 30 total, occupied for service + every add-on + trailing buffer. At most 100 nonarchived units per shop. Explicit configured-none, inactive creation, terminal archive, future-only bounded unavailability. | Pooled capacity, resource swapping, leading buffers or different resource occupation intervals need different allocation/history rules. A lower total cap excludes otherwise valid three-type bookings; a higher catalog cap requires corresponding load acceptance. |
| B2 — Add-ons and bounds | Explicit same-shop compatibility, at most 100 nonarchived add-ons per shop, 100 compatible and 10 selected distinct add-ons per service/booking, once each. Add-on duration 0–720 and USD 0–10000; free extras allowed. Aggregate service + extras ≤720 minutes and ≤USD 10000; buffer ≤60. No independent add-on resource requirements; selected extras use the service's complete resource set throughout. | Quantities, add-on-specific resources or larger aggregates change configuration, calculation and acceptance. A 720-minute base service cannot take an extra with positive duration under the recommendation. |
| B3 — Publication | Separate explicit shop publication, service online and staff online flags, all initially false. Publish only the exact local public fields in §5. Active private state never publishes automatically. Require original valid trial for new sales. | Automatic publication discloses previously private data without an affirmative owner step. Showing unavailable/expired shops as public profiles is an alternative discovery policy. Paid/grace entitlement needs trusted billing provenance, not an enum check. |
| B4 — Customer and blocks | Explicit customer setup: name and E.164 contact phone; verified Auth email, no phone-verification claim. At most ten new successful bookings per actor per rolling hour; exact retries excluded. Current owner may block/unblock existing own-shop customers, including after trial expiry; current owner-role TOTP admin may apply/remove platform blocks by exact account ID. Reasons private; no automatic expiry, cancellation or appeal workflow. Blocks prevent create/reschedule, preserve reads/cancellation and management of existing commitments. | Optional phone reduces required contact data. A different booking limit changes admission policy. Timed blocks, delegated administration, automatic cancellation or an appeal workflow require additional state and authority. |
| B5 — Time and entitlement | Customer notice 60 elapsed minutes inclusive; 15-minute local-midnight grid; start dates today through today +30 inclusive. Any staff uses display order, then current workload on that local day, creation time, UUID. Original intact trial gates new booking and publication/configuration writes. Existing appointment reads/cancel/reschedule/deposit review/refund recording/complete/no-show survive subscription expiry or unavailability for an otherwise authorized active shop. Reschedule after expiry may only move the same service/add-on set, without raising total or required deposit. | Zero notice permits immediate booking; longer windows change customer access. Denying post-expiry management strands commitments. Allowing new sales after expiry requires a new commercial entitlement policy. |
| B6 — Existing commitments | Catalog retirement/unpublication affects new sales only and retains existing snapshots/allocations. Reject shop/staff week contraction and closure/time-off/resource-unavailability changes that invalidate a live held interval; require explicit cancel/reschedule first. | Allowing those conflicts requires an owner conflict/remediation queue and a customer notification policy. Silently cancelling/reassigning/repricing is never allowed. |
| B7 — Appointment transitions | Customer cancel strictly before start; owner cancel any nonterminal appointment with a reason; owner complete after occupied end, no-show at/after start. Reschedule same-shop using an accepted **current** quote and a new immutable revision; owner must attest customer agreement. Confirmed deposit credit carries only if new total ≥credit and required deposit ≤credit; otherwise preserve old booking and require explicit cancel/refund/rebook. | Full top-up/partial-refund rescheduling needs a monetary ledger and additional payment obligations. Frozen old durations would not satisfy the current-value recheck and is not recommended. Time/staff-only moves with unchanged material configuration are a more restrictive alternative. |
| B8 — Offline deposit lifecycle | Positive fixed USD deposit ≤base-service price, applied to total; per-service 12–2160-hour deadline override or existing shop default 48. Full chosen payment window must end strictly before appointment start. Optional receipt; only owner confirms received funds. No receipt grace or deadline extension. Refundability flag and 0–720-hour cutoff (24 default); equality refundable. Owner cancellation always creates refund due. Owner may acknowledge funds for any superseded/released unconfirmed obligation attempt and record its full refund, without changing booking occupancy/status. Record actual full offline refund separately. | Capping deadlines close to start allows near-term deposits but shortens the advertised payment window. Top-ups, partial refunds or non-applied deposit charges require wider financial rules. Automatically marking a requested refund paid would be false. |
| B9 — Stale configuration | Bind confirmation to an opaque current server quote fingerprint of the selected commercial terms, not a reservation. Any selected price/duration/buffer/deposit change requires refreshed review and explicit acceptance; eligibility/schedule/resource changes are independently rechecked. | Accepting current prices without renewed confirmation risks unexpected charges. Guaranteed old quotes need expiry/price-guarantee policy and persistent quote obligations. |
| B10 — Notifications and receipts | Atomic in-app notification intent for customer and current owners; local outbox/templates and fictional sink acceptance for booking/deposit/cancel/reschedule/completion/no-show. No real delivery/provider selection. Private receipts ≤5 MiB, uploader/active owner or manager/any current TOTP admin/named service access, 60-second signed downloads, one current receipt, immutable replacement history. Five new reservations per uploader per rolling hour, one active upload per deposit, 15-minute upload reservation, 24-hour orphan cleanup age. | Real email needs ISS-012 provider/domain and delivery approval. Narrowing canonical manager/admin receipt eligibility needs an explicit policy change. Different upload limits, URL lifetime or asset retention/deletion needs its own stated consequences. |

Additional computation/transport bounds in §12 are technical fail-closed limits,
not silent partial-result behavior. The catalog/admission/upload limits are explicit
product choices above. No npm dependency changes are proposed. If secure file
validation or any other implementation proves to need a dependency, propose that
exact change explicitly before installation; do not silently add a transitive
import as an undeclared direct dependency.

## 3. Complete user journeys

1. **Prepare an offering.** Verified accepted owner chooses the exact approved
   shop; configures service, active assigned staff and their independent weeks,
   resources and dated outages, add-ons and compatibility; explicitly declares
   requirements/add-ons, including an intentional empty set. Saves deposit terms
   and offline instructions if needed. Reviews the public-field preview, enables
   service/staff online flags and publishes the shop. UI reports every missing
   prerequisite instead of manufacturing defaults or claiming available slots.
2. **Discover and select.** Anonymous visitor opens canonical
   `/[citySlug]/[shopSlug]`, selects service, compatible extras, explicit/Any staff
   and a local date. Sees current price, treatment duration, full occupied end,
   offset/disambiguated local slots and deposit terms. Slots are advisory; anonymous
   availability explicitly cannot assess the visitor's identity or blocks.
3. **Confirm identity.** Existing server-managed email/password signup/verification/
   password login is reused. Customer setup explicitly saves contact name/phone.
   Customer identity is separate from shop/admin membership. Login return targets
   are allowlisted local routes; no bearer, personal information or retry key in a
   URL. Selection may be reconstructed from public IDs; all authority and quotes
   refresh after login. Loss of memory-only drafts is disclosed.
4. **Book.** Customer reviews the current quote, price, staff preference, time,
   cancellation and deposit terms; submits one frozen request/key. Database
   independently validates everything, selects one actual staff identity and all
   distinct resources, and atomically creates appointment, snapshots, allocations,
   command receipt, deposit when required, history, audit and notification intent.
   Response loss offers exact retry; a timeout never claims definite failure.
5. **See and manage.** Customer finds the booking under `/account/bookings`; owner
   immediately sees the same ID/version in `/dashboard/appointments` for the exact
   shop. Both show authoritative timezone, customer-visible terms and status.
   Owner sees only necessary snapshotted contact and own-shop operational details.
6. **Complete a deposit hold.** Customer sees offline instructions/deadline,
   optionally uploads/replaces one private receipt. Owner confirms actual offline
   receipt of the required amount or rejects receipt review with a customer-visible
   reason. Rejection permits another upload before the same deadline. Every
   unconfirmed deposit state expires identically. Confirmation races expiry under
   the same shop guard; exactly one valid transition commits.
7. **Cancel or move.** Cancel releases occupancy and creates the appropriate
   deposit disposition/notification. Reschedule reviews current terms and swaps
   the complete occupied interval, actual staff and resource set in one transaction.
   Every failed move leaves the original booking, credit, allocations and version
   untouched. Existing appointments remain manageable after trial expiry under B5.
8. **Finish.** Owner completes or marks no-show within the state/time rules. Actual
   offline refunds are recorded explicitly. Past revisions/history remain readable
   through authorized projections and cannot be edited by clients.

English-only externalized UI, keyboard operation, visible labels/errors/focus,
responsive 320/390/1440 widths, and conflict/retry announcements are acceptance
requirements. No fake pay, renew, delivery, refund-success or unavailable support
action. A generic block message may name the configured support email; rendering
that contact sends no communication.

## 4. Authorization matrix and boundaries

“Normal verified session” means the established provider-validated identity plus
live confirmed/nondeleted/nonanonymous/nonbanned Auth user, matching live session,
unexpired JWT and `not_after`, password AMR and no recovery AMR. AAL1/AAL2 normal
owners/customers qualify. OTP-only recovery/confirmation requires password login.
Google remains a separate existing Phase 1 gap; do not invent OAuth acceptance.

Owner means active, accepted `owner` membership of the selected undeleted active
shop, with immutable approval outcome/time/admin matching the shop. Platform-block
authority requires current active owner-role admin, verified email, live session
and exact verified TOTP-backed AAL2 under the existing predicate. Canonical receipt
access separately permits any active admin role with that same current verified
TOTP/session assurance; it confers no block or appointment powers. No
permissions-JSON shortcut.

| Actor | Read | New commands | Explicit denials |
| --- | --- | --- | --- |
| Anonymous | Exact published profile/menu/public staff and computed generic slots | None | Raw tables, customer details, identity-specific eligibility, resource identities/capacity/reasons, all appointments and files |
| Unverified/recovery/invalid session | Existing minimal account/verification flows; public fields | No protected booking/catalog/status/file action | Cookie/metadata/claimed actor cannot grant authority |
| Normal verified customer | Own profile, own booking revisions and customer deposit/receipt projection | Own setup/create/cancel/reschedule/upload within rules | Another customer, shop notes/block reasons, supplied actor/customer/status/price/resource assignment |
| Normal verified accepted owner | Own private configuration/history and own-shop appointments/customer contact; current command receipts | Catalog/publication with trial; appointment management under B5; shop blocks | Foreign shop, manager/staff impersonation, approval/paid entitlement, raw unrestricted DML |
| Active accepted manager | Canonical own-shop private deposit-receipt download only, with normal verified identity | None introduced | No catalog, booking, payment confirmation, platform block or delegation powers |
| Staff member | Public fields and any separately existing account capability | None introduced | No staff-self calendar/contact/status authority |
| Current owner-role TOTP admin | Exact platform-block record by target ID; canonical receipt access | Audited platform block/unblock only | No appointment/catalog override, no account provisioning, no financial impersonation |
| Current partner/employee-role TOTP admin | Canonical private receipt download only | None introduced | No platform block, catalog or appointment powers |
| Restricted expiry/asset/outbox service | Minimum records for named job only | Fixed idempotent job transitions | Not a human identity; no user-supplied actor/tenant or null-identity bypass |

Multiple roles do not combine across tenants. A user who owns one shop and is a
customer of another is authorized independently for each command. Customer own
reads/cancellation survive publication, service/staff archive and entitlement
loss; shop suspension/deletion still closes owner operations under existing
authority. Automated expiry remains operational; no suspension-management UI is
introduced. A block does not remove a customer's retained appointment rights.
Auth ban/revocation remains an identity denial, distinct from an application block.

RLS is enabled and forced on all new application relations at creation. Ordinary
anon/authenticated roles receive no raw scheduling/customer/history/receipt DML or
whole-row SELECT. Narrow RPCs use dedicated nonlogin, NOBYPASSRLS owners, fixed
empty `search_path`, qualified names, explicit grants and role-specific policies.
Private pure helpers are not callable by clients. Public wrappers revoke default
PUBLIC execution in the migration transaction. No business role can SET a stronger
role, CREATE in schemas, mutate Auth, create provider triggers, alter audit/history,
or manufacture a service identity. Test effective grants, not only policy text.

## 5. Publication and exact projections

Separate versioned shop publication, staff online flags and service booking
configuration from accepted private catalog state. Initially all flags are false
and both service relationship declarations are unconfigured. No migration
publishes an existing private record or certifies absence of requirements.

Publication requires current owner/trial authority, approved shop, Asia/Beirut,
usable active fictional locality/category references, and at least one eligible
online offering with active online assigned staff and explicitly configured shop
and staff weeks. It need not have a slot on every date. Service configuration can
be prepared privately; enabling online requires explicit requirements/add-on
declarations, valid deposit terms/instructions, and enough active resource units
of every required type. A subsequent retirement can remove availability without
rewriting configuration. Public reads compute effective eligibility every time.

Exact public profile: `shop_id, name, city, city_slug, slug, region, neighborhood,
timezone, categories, public_description`. The new optional public description
is plain text ≤2000 code points and explicitly reviewed by the owner. No submitted
business email/phone, account owner, street address, coordinates, approval actor,
trial dates, private reasons or verification records are exposed. Real geography
remains unapproved; runtime fixtures clearly identify fictional places.

Exact menu item: `service_id, name, description, category, price_usd,
duration_minutes, buffer_minutes`, compatible public add-ons with
`addon_id, name, description, price_usd, duration_minutes`, public staff with
`staff_id, name`, and customer-facing deposit/cancellation terms. Internal versions
are replaced by opaque quote fingerprints. Display order controls ordering but
need not be returned. Resource names/IDs/types/quantities and raw schedules are
never public response fields. Whole-shop capacity is not an availability result.

Customer appointment detail: own appointment ID/version/status, snapshotted shop
name/URL/timezone, selected service/add-on names and prices/durations, assigned
public staff name, start/treatment-end/occupied-end, total, customer notes, public
transition reason, deposit obligation/reference/deadline/instructions/state,
current own receipt metadata, refund disposition and safe available actions.
Exclude private resource allocation, internal notes/block reasons, other customers,
admin/owner account IDs and notification delivery internals.

Owner detail adds snapshotted customer name/contact phone/verified email, assigned
resource IDs/names/types for this shop, own operational history and action
eligibility. Email is fetched from validated Auth/profile authority at booking,
not caller input. Existing appointments retain the recorded contact facts; editing
customer contact never rewrites previous bookings. Owner has no global directory.

## 6. Resources, requirements and add-ons

Resource identity and type are immutable. Names are 2–100 Unicode code points,
optional descriptions ≤1000, order 0–9999. Reuse ASCII-edge trimming, control
rejection and exact decimal conventions; duplicate display names are allowed,
UUIDs distinguish units. Creation inactive, activation reversible, archive
terminal; no hard delete/restore or removal of history/allocations.

One unit serves at most one live occupied interval. Requirements are a complete
set of unique types (`room`, `station`, `equipment`), integer quantities 1–10,
sum ≤30. Resource selection is server-only, ordered by display order, creation
instant then UUID. A requirement is satisfied only by that many distinct active,
unarchived same-shop units free for the **entire** occupied interval. No swapping
units halfway through, pooled fractions, category substitution or cross-shop use.

Resource unavailability reuses approved all-day/timed wall-intent representation:
future starts; 366-calendar-day planning horizon; all-day ≤31 inclusive local
dates, timed ≤168 elapsed hours; gaps reject and folds require occurrence/offset.
Separate period versions, create/correct/cancel before existing start, terminal
cancellation; overlaps allowed, exact uncancelled UTC duplicates rejected.
Reasons private. Current committed UTC bounds never recompute after tzdata change.
B6 additionally prevents conflict with a live held allocation. Archive retains
periods; reads/replays remain, new period changes deny on archived resources.

Add-ons share resource name/description/order/lifecycle conventions. Exact USD
0–10000 and integer duration 0–720; zero/zero is an allowed free extra. No extra
buffer, override price, repeated quantity, negative discount, or independent
resource bundle. A service's resource requirement covers the complete selected
offering including extras. Catalog description must not imply unsupported capacity.

Service configuration has its own version and complete association sets:

- `requirements_configured = false` differs from explicitly saved `[]`.
- `addons_configured = false` differs from explicitly saved `[]`.
- At most 100 compatible add-on IDs; duplicate normalized UUIDs reject. New links
  require active unarchived same-shop add-ons. Retained links made stale later
  remain visible/removable to the owner and in history, but are never selectable.
- Selection is a unique subset of at most ten currently active compatible extras.
  Unknown, duplicate, foreign, inactive, archived or incompatible IDs reject the
  whole request; never ignore an item and reduce price/duration silently.
- `service.duration + sum(selected.duration) ≤720`; total price ≤USD 10000;
  trailing service buffer 0–60. All sums use exact cents/integer minutes. No
  rounding to grid and no floating-point monetary arithmetic.

Catalog edits use expected versions; history captures every version/lifecycle
and complete association membership, not just monetary changes. Same-shop
composite FKs cover current and historical links. Existing service/staff history
remains unchanged. Owner selectors paginate completely and preserve selected
identities across pages; a partial option page cannot mean complete configuration.

## 7. Customer identity, blocks and entitlement

Customer setup explicitly creates/updates one stable profile bound to the current
Auth user: name 2–100, E.164 `+` followed by 8–15 digits with nonzero first digit,
version, server attribution. Phone is contact information, not identity proof.
No walk-in merge, DOB/gender, marketing consent, staff account or automatic shop
membership is created. Successful booking creates the same-shop association
atomically if absent. Foreign customer IDs in creation input are forbidden.

Shop blocks target only an existing own-shop association. Platform restrictions
target an existing account ID, even before customer setup/first booking, using a
stable identity guard that exists logically without a restriction row. Both are
versioned, append-only-history, exact-retry audited commands; required private
reason 5–500 code points on block and unblock. No generic admin customer listing.
Shop block/unblock is retained commitment management and survives trial expiry or
unavailable subscription under current owner/shop authority. Blocks remain until
explicit authorized removal. Generic eligibility error does
not disclose which block or reason. Block/unblock never cancels existing bookings
or silently refunds/forfeits money. Self/customer cannot edit restrictions.

New sale entitlement reuses the exact original trial predicate: shop creation
equals trial start; trial end=start+720 elapsed hours; initialized lifecycle facts;
database stamp in `[start,end)`. An `active`, `past_due` or future paid/grace field
is not trusted paid evidence. No trial repair/reset, invoice/provider integration
or inferred seven-day free extension. Original dates remain unchanged.

Trial expiry hides public offers/slots and denies new creates; already confirmed
appointments can take place after trial end. Retained appointment management and
exact receipt recovery remain available to otherwise current authorized actors.
After expiry/unavailable subscription, reschedule must preserve the same service
and exact add-on set, with current price and deposit no greater than prior values.
It still needs valid active offerings, schedules/resources and customer eligibility;
it does not require current public visibility or new-sale entitlement. No ability
to create unrelated new appointments through this exception. Configuration-write
rules remain trial-only, including hours and resources.

## 8. Calculation, dates and truthful availability

One database statement snapshot/clock supplies read eligibility, configuration,
schedules, conflicts and `evaluated_at`. Request is one shop/service, unique add-on
set, explicit or null staff, and one local date. No caller clock, timezone, price,
duration, resource allocation, occupation end or eligible flag is accepted.

For UTC `s`, current elapsed treatment duration `d` and trailing buffer `b`:

```text
treatment_end = s + (base_duration + selected_addon_durations) minutes
occupied_end  = treatment_end + base_buffer minutes
occupied     = [s, occupied_end)
overlap(a,b) = a.start < b.end AND a.end > b.start
```

Start is a real Beirut minute on the local-midnight 15-minute grid; nonexistent
minutes do not exist, both fold occurrences remain distinct UTC starts with offset
and first/second labels. `s >= evaluated_at + 60 elapsed minutes`; equality is
allowed. Start local date lies today through today+30 inclusive, in supported
2000–2099 domain with the necessary next day valid. Occupied end may cross the
last horizon midnight, but must fit the next day's actual schedules. No server
local timezone rules. Generate the same independent PostgreSQL/Node calendar
proof used by the accepted recurrence logic; mismatch fails closed.

For one candidate staff, expand and intersect the complete shop/staff week sets,
subtract uncancelled stored UTC closures/time off, and require the entire occupied
interval in that one person's remaining set. Unknown/unconfigured days contribute
no working time. Never join two people's shifts, bridge a real gap, or test only
endpoints. Subtract live staff appointments and verify all resource quantities
against their stored outages and current appointment allocations for the same
occupied interval. Query conflicts by true overlap over the entire possible end
range, including next-day buffer. Adjacent half-open intervals are compatible.

The shared slot predicate also checks the selected deposit window: a new required
deposit only offers `evaluated_at + configured_hours < starts_at`. Do not advertise
near-term slots that the transaction must reject. For a reschedule, apply its
retained-credit/earlier-deadline rules instead of blindly resetting the payment
window. Equality boundaries have independent read/write tests. A time can become
unavailable between read and submit because the database clock advanced; the
transaction still rechecks it and the UI refreshes without claiming a reservation.

Occupancy statuses: `confirmed` and `pending_deposit` with an unexpired
unconfirmed obligation. Cancelled/completed/no-show are terminal and do not hold
future slots; completion is not allowed before occupied end. Expired unconfirmed
holds are effectively nonoccupying at `stamp >= deadline` even before worker
materialization. Customer/owner projections report this effective expiry
truthfully. Commands encountering such a hold may only expire/replay/cancel it,
never confirm or resurrect it. Worker materializes cancellation/history/outbox.

Any staff allocation order is `(display_order, day_workload, created_at, id)`.
Day workload counts each current confirmed, unexpired pending-deposit or completed
appointment whose start is on the requested local day; excludes cancelled/no-show.
Choose the first fully qualifying staff only **inside** booking. The read need
not expose workload counts or internal witnesses. Resource assignment ordering is
independent and deterministic. No resource or staff reservation arises from a read.

Generic public response exact keys: `scope: "bookable_slots", evaluated_at,
timezone, local_date, quote, slots, reservation: false,
customer_eligibility: "not_evaluated"`. Quote contains current public selected
terms, total/duration/buffer/deposit policy and opaque fingerprint. Each slot has
`starts_at, treatment_ends_at, occupied_ends_at`; no appointment/free-resource
counts, private schedule periods, staff workload or private IDs. Explicit staff
is validated against public eligibility; Any is null. A verified customer boundary
uses the same calculation plus current own setup/blocks and returns
`customer_eligibility: "evaluated"`; this still is not booking authorization.

An additional **protected existing-appointment quote/availability** boundary takes
`appointment_id, expected_version, service_id, addon_ids, staff_id, local_date`.
It derives shop/customer from an authorized appointment, never accepts an arbitrary
exclude-appointment ID, and requires current customer-own or owner authority and
a nonterminal unexpired booking before its original start. Its coherent read
snapshot excludes only that appointment's current allocation. It uses current
active compatible catalog identities and full schedules/resource requirements,
but waives shop publication and service/staff online flags for already committed
appointments. Same-shop approved/undeleted state remains mandatory. The exact B5
post-entitlement restrictions, current blocks, confirmed-credit and retained
deadline rules apply in both this boundary and the move transaction. It returns
only the authorized actor's projection, the current quote and complete eligible
slots. It is never an anonymous endpoint or a way to create a new appointment.

The quote fingerprint is SHA-256 of one canonical database JSON value with
`contract_version, currency, shop_id`, selected service ID/name/price/duration/
buffer, selected add-on IDs/names/prices/durations sorted by canonical UUID,
deposit required flag/amount/payment-window-hours/instructions/applies-to-total/
refundable/refund-cutoff, and the customer-facing cancellation-policy identifier.
Amounts are exact two-decimal strings; arrays have one canonical order. The
database recomputes it after locks; clients only echo the opaque fingerprint.
It contains no private resource set/count, workload, internal version, identity,
block state, or schedule digest. A forged matching fingerprint cannot override
any current value or eligibility check. Resource/schedule changes are re-evaluated
even when the commercial fingerprint is unchanged. Treatment/deposit terms shown
to the user are the same canonical values that the command snapshots.

Use no-store responses, clear old results on selection/date/shop/session/history
navigation changes, and display a refreshed-review requirement after errors.
Ineligible/hidden foreign targets return uniform unavailable; corrupt/unavailable
inputs return an error, not a misleading empty slot list. A complete valid
calculation with zero slots returns an empty list. Keep the private schedule-fit
route, scope label, unsupported fields and post-trial read policy unchanged.

### Independent interval examples

- Ordinary local 09:00–12:00, service 30 + extra 15 + buffer 15: 11:00 fits,
  11:15 does not; a resource outage starting exactly 12:00 does not conflict.
- Staff works 09:00–10:00 and 10:15–12:00: 09:30 for 60 minutes fails despite
  matching endpoints. Two staff working separate halves cannot jointly satisfy it.
- Requirement two stations with only one fully free station fails. Two competing
  quantity-two bookings with three free stations cannot both succeed.
- Literal Beirut spring gap `2026-03-29T00:30` has no UTC occurrence. The corrected
  retained label for `2026-03-28T23:00Z` is Beirut `2026-03-29 02:00 +03:00` in
  all supported host zones. Do not derive expected values from the tested helper.
- Literal Beirut fold `2026-10-24T23:30` has two starts, `20:30Z` (+03) and
  `21:30Z` (+02). A staff/resource occupying one occurrence does not erase the
  other unless its actual elapsed interval overlaps it.
- All-day exceptions cover earliest real start of a local day to earliest real
  start after its inclusive final date; 23/25-hour days are not 24-hour additions.
  Fresh future fixtures must not require both transitions inside a fixed horizon.

## 9. Transaction and concurrency protocol

Use the existing shop row as the universal same-shop scheduling guard, including
when no appointments exist. It already serializes service, staff, hours and
staff-schedule mutations. Locking only matching appointments is insufficient.
READ COMMITTED is mandatory; reject an incompatible isolation level. No Auth
row locks/writes, provider triggers or production clock overrides.

Human command lock order:

1. Scoped actor/request transaction advisory lock (for the whole booking command
   family; payload includes operation and target). Preliminary identity/shape checks
   grant no authority to write.
2. For commands that depend on customer identity/blocks, transaction advisory
   customer guard derived from the immutable Auth user ID, including absence of
   a customer/block row. One namespace shared by setup, create, reschedule,
   platform block and shop block. Hash collisions can serialize unnecessarily,
   never allow a bypass.
3. Exact shop row `FOR UPDATE`. No command acquires a customer guard after holding
   a shop guard. Current legacy shop-only writers never acquire the new guard.
4. Owner membership if applicable, subscription if consulted, appointment head,
   then dependent configuration/staff/resource/deposit rows in documented
   table order and UUID order. All are same-shop constrained. No caller chooses
   arbitrary cross-shop lock order. One appointment per human command.
5. A **new statement after all possible waits** samples the database clock and
   checks current identity/session/email, actor capability, shop approval and
   current command authority. Revalidate lookup-derived target/customer relations;
   an untrusted pre-lock hint never authorizes a target.
6. Look for same actor/key canonical payload receipt. Exact authorized replay
   returns the original receipt only, with no new version/audit/outbox. Reuse for
   a different payload/operation/target denies. Replay precedes current trial,
   selected configuration, lifecycle and expected-version checks. Retained own
   booking receipt recovery is a read, so a later application block does not
   strand a successfully created booking; revoked identity/relationship still denies.
7. New command checks current entitlement when needed, lifecycle/version,
   customer eligibility, quote terms, all offering values, complete schedules,
   occupied intervals, actual staff and full resource requirements. Independently
   derive monetary/duration/deposit snapshots; client totals never participate.
8. Write the complete state/revision/allocation/deposit/history/receipt/audit/outbox
   effect set with one authoritative stamp, or roll back everything. Subsequent
   response projection is validated against an exact schema.

Business guards remain held through transaction completion. A global block that
gets the customer guard first denies a later booking, even across different shops.
If booking gets it first and commits, the later block affects subsequent requests
without retroactively cancelling that booking. Same-shop configuration and block
changes serialize on shop; schedules/configurations cannot slip between recheck
and insert. Auth revocation/time expiry committed **before** the fresh statement
denies; a later Auth change may coexist with the already-authorized transaction,
as in DEC-052/058/066/073. Do not promise commit-time Auth cancellation.

| Writer family | Required guards / effect |
| --- | --- |
| Service/staff/hours/staff schedules | Existing actor/key → shop → existing child order retained. B6 guards run under that shop lock; no customer guard. |
| Resources/add-ons/requirements/publication/deposit terms | Actor/key → shop → own membership/subscription → ordered configuration children; immutable history and versions. |
| Customer setup, platform restriction | Actor/key → target customer guard; platform command rechecks current admin after waits, never then acquires unrelated shops. |
| Shop block | Actor/key → target customer guard → shop → membership/customer relation; current owner authority after waits. |
| Create/reschedule | Actor/key → customer guard → shop → dependent rows; recheck both blocks, all current values and occupancy. |
| Cancel/confirm/reject/complete/no-show/refund record | Actor/key → shop → appointment/deposit; these do not require absence of application blocks and never later take customer guard. |
| Expiry | Restricted service → shop → expired appointment/deposit; no customer guard or Auth dependency, no new allocation. Ordered shop batches only. |
| Receipt reserve/finalize/replacement | Actor/key → uploader customer guard → shop → appointment/deposit/asset; quota serializes across shops; current uploader authorization after waits. No later reverse-order guard. Never extends deadline or confirms payment. |

Every callable mutation and job is inventoried against this table during review.
No raw DML path may bypass it. Narrow database guard triggers protect B6 in old
commands and compare the proposed new schedules against retained **booked**
intervals. They do not rewrite old command receipts or accepted UTC resolution.
For an appointment already running, protect `[max(starts_at, stamp), occupied_end)`;
fully elapsed intervals do not block a new recurring week. Future appointments
protect their whole occupied interval. Catalog name/price/lifecycle changes never
reinterpret those immutable booked intervals. No configuration command may first
lock a child and then acquire the shop guard through a trigger.
Administrative maintenance that bypasses the application protocol is outside
this guarantee and outside the task. Tests exercise ordinary public entrypoints
and privileged negative constraint fixtures separately.

Five-second lock waits; five-second database read/calculation deadline;
ten-second database mutation execution deadline; 30-second complete application
request deadline including
identity/body/provider work. Configure actual role/request limits before execution
where a function-local statement timeout cannot bound its caller. On lock timeout,
deadlock/serialization or uncertain transport completion, no blind new-key retry.
Offer at most three explicit retries of the same frozen command/key; then retain
the key in memory and direct the user to current bookings/refresh. A proven
conflict needs a fresh selection/version/key. Response loss cannot duplicate a
committed effect. Idempotency scope, canonical payload and effect uniqueness are
database constraints, not only process memory.

An exclusion constraint is not required to substitute for the proven shared
guard; avoid a new extension solely for a redundant constraint. Acceptance must
prove actual empty-slot and quantity races on independent connections, including
every writer that could invalidate the recheck. Index conflicts by shop, current
status/staff/resource and real overlap; do not retrieve unbounded tenant history.

## 10. Appointment and deposit state machines

Appointment heads have an optimistic version and current immutable revision.
States: `pending_deposit`, `confirmed`, `cancelled`, `completed`, `no_show`.
Cancellation reason code distinguishes customer, shop and deposit expiry.
No generic arbitrary-status update endpoint, reopening or deletion.

| Transition | Actor and condition | Atomic effect |
| --- | --- | --- |
| Create → confirmed | Eligible customer, no required deposit | Reserve actual staff/resources; append initial snapshot and notification |
| Create → pending_deposit | Eligible customer, positive required deposit, valid deadline | Same full reservation plus one logical deposit/reference/terms |
| Pending → confirmed | Authorized owner, required offline funds received, `stamp < deadline` | Confirm deposit and appointment, history/audit/outbox together |
| Pending → cancelled | Customer before start; owner with reason; service at `stamp >= deadline` | Release occupancy, release unconfirmed obligation, preserve receipts/history |
| Confirmed → cancelled | Customer `stamp < start`; owner any nonterminal time with 5–500-character reason | Release occupancy; refund_due or forfeiture derived from snapshot; no fabricated refund |
| Confirmed → completed | Owner `stamp >= occupied_end` | Terminal completion, apply confirmed deposit to total, one event |
| Confirmed → no_show | Owner `stamp >= start` | Terminal no-show, release remaining occupancy, forfeit confirmed deposit per approved terms |
| Pending/confirmed → new revision | Customer or authorized owner before original start; current quote/new slot valid | Replace current complete allocation atomically; history retains old revision; source status/credit rules below |
| Any terminal → new state | No actor | Deny, except exact authorized receipt replay and outstanding refund recording |

Owner rescheduling requires explicit confirmation that the customer agreed to the
displayed new terms; it is audited as owner action, not evidence of an independently
captured customer signature. Within an eligible trial, service/add-on selections
may change within the same shop; after expiry B5 restricts them. Each new revision
rederives current price/duration/buffer/resources, requires current active compatible
catalog identities and valid staff/schedule, and retains the old immutable revision.
Exclude only this appointment's old allocation from its own new conflict check.
Check expected head version after locks; two moves cannot overwrite each other.

Rescheduling a confirmed offline deposit carries its actually recorded received
amount only when the new total is at least that credit and the new required
deposit is no greater. Remaining balance is new total minus credit. Otherwise
`deposit_adjustment_required` preserves the original booking and explains the
explicit cancel/refund/rebook path. No phantom top-up or partial refund.
Unconfirmed obligations use the new required amount/terms, but deadline is no
later than the original deadline or the new valid payment-window end. A changed
obligation invalidates current receipt-review selection, retaining file/history;
new review remains optional-file/manual-confirmation. Removing an unconfirmed
deposit confirms the moved appointment and releases that obligation. Adding a
deposit to an unpaid no-deposit appointment creates a normal pending hold with
all completion/expiry/cancellation paths. Never resurrect an already expired hold.
If a released unconfirmed deposit becomes required again on a still-nonterminal
appointment, retain the same logical deposit/reference and create a new immutable
obligation attempt. Previously received/refunded/forfeited credit cannot be erased
or reused. An earlier applicable unpaid deadline remains a cap; once it has
passed, adding the obligation is denied. A cancelled/expired appointment never
returns to pending through this path.

Deposit fixed amount is positive, ≤base-service price and applied to total. A
zero-price base cannot require a positive deposit. Required instructions are
plain text 1–2000 code points, displayed as offline directions, never interpreted
as executable HTML/provider credentials. Snapshot instructions and refund terms
at booking/revision; later configuration does not change existing obligations.
Default deadline uses existing shop setting (48, allowed 12–2160 hours), or the
explicit service override. For new obligation `deadline = stamp + configured hours`
and require `deadline < starts_at`; equality rejects. No clamping or invented
short payment window. For a retained earlier reschedule deadline, confirm it is
still strictly future and before new start; no full-window extension.

Logical deposit review states: `pending`, `awaiting_review`, `rejected`,
`confirmed`, `released`; settlement after confirmation: held credit, applied,
forfeited, refund_due, refunded. Separate review from settlement so requesting a
refund is never indistinguishable from paying one. One deposit per appointment,
immutable attempts and reference, append-only monetary/transition facts; no
customer-controlled amount, confirmation actor or financial timestamp.

Optional receipt upload makes `awaiting_review`; rejected receipt permits another
upload before the original deadline. Owner may confirm actual received funds
without a file. `pending`, `awaiting_review` and `rejected` all expire at the same
deadline. Confirmation uses `< deadline`; expiry uses `>= deadline`, including
exact equality. No manual extension, receipt grace, or partial-confirmation state.

Customer cancellation refunds confirmed credit only when snapshot refundable=true
and `start - stamp >= snapshot_refund_cutoff_hours`; otherwise forfeits it. Shop
cancellation always creates full refund_due. Cancellation of an unconfirmed
obligation releases it. An owner records actual full offline refund with required
notes and expected version; only then settlement becomes refunded. No refund
processor, automatic banking claim or unlocked terminal-state editing.

Funds may have arrived offline even when the owner had not confirmed them before
cancellation/expiry or replacement of an obligation during rescheduling. An explicit
owner-only **acknowledge late funds** command targets the immutable ID of any
superseded/released unconfirmed obligation attempt. It records that attempt's full
agreed amount and creates full refund_due, with required notes and current
appointment/deposit versions. This applies even if a newer appointment revision
is confirmed, completed or has a different/no deposit. It does not confirm/reopen
the appointment, restore occupancy, credit a newer obligation, mark a refund paid
or alter its original cancellation. One received-money acknowledgement per attempt,
immutable monetary event and exact-retry receipt prevent duplicate credit. Refund
due/actual full refund are tracked per attempt, never overwritten by the current
obligation's amount. The ordinary record-actual-full-refund command targets that
same attempt and completes settlement. These retained financial actions survive
trial expiry. Partial/overpayments beyond an attempt's agreed obligation have no
accounting workflow in this milestone and cannot be represented as a false full
confirmation. Test a superseded USD 100 obligation followed by USD 50/no deposit;
acknowledging the old USD 100 must preserve the new booking and refund that USD 100.
An already confirmed, acknowledged, refunded, applied or forfeited attempt cannot
be acknowledged again. Credit carried across revisions keeps its original money
event/attempt identity; it is never copied into an unconfirmed attempt. A genuinely
additional payment for a different superseded unconfirmed attempt is refund-only,
even when a later attempt was confirmed. Owner attestation records actual distinct
offline funds, not a way to relabel or duplicate previously recorded credit.

Restricted scheduled expiry operates on owned local database work, with no public
human-callable clock/actor override. Use the pinned platform's database scheduler
if present, with a narrow procedure, per-shop ordered guards, bounded batches and
one effect key per expiry. It must remain correct under duplicate workers,
confirmation/upload races, timeouts and retry. If scheduler support is absent,
record the concrete dependency before changing infrastructure; a manually called
expiry function alone is not complete unattended expiry acceptance.

## 11. Private receipts, history and notification intent

Receipt files use private `deposit-receipts` storage. Server validates actual
bytes and declared type, allowed JPEG/PNG/WebP/PDF, size 1 byte–5 MiB, bounded filename
and format structure; rejects HTML/SVG, mismatched/truncated payloads and active
content detected by the allowed-format policy. No inline PDF or arbitrary HTML
preview; serve downloads as attachments. This is content/format validation, not
a claim of malware scanning or production upload clearance.

Immutable asset ID derives a unique object path bound to shop, appointment,
deposit and uploader; clients never supply arbitrary bucket/path/owner values.
Reservation → bounded upload → server validation → database finalization is an
explicit multi-system protocol, not a fictitious SQL/object-store transaction.
Reservations expire 15 minutes after their database stamp, capped by the deposit
deadline. Any appointment cancellation, deposit confirmation/expiry or obligation
change/release terminates pending reservations; the uploader can explicitly
abandon one. A committed reservation consumes its hourly
allowance even if later abandoned; a rolled-back reservation or exact retry does
not. At most one live reservation per deposit, enforced under the shared guard.
An expired reservation cannot finalize; a new eligible upload needs a new key.

The trusted server validates bytes, computes SHA-256/length/type, and binds that
immutable tuple to the reservation. Storage writes use a unique non-upsert path;
ordinary clients have no INSERT/UPDATE/upsert/DELETE or signed-upload capability.
Only a server-side Storage service client uploads the already validated bytes
after ordinary user-scoped reservation authorization. No uploader or ordinary
RPC can attest that its own bytes passed validation. The service-only finalizer
rechecks the persisted uploader/appointment relation and current live user/session
authority, pending obligation, reservation expiry and expected versions. It accepts
only the server-computed digest/size/type for that immutable object. The service
client is never used for ordinary booking, catalog or appointment authorization.

Unfinalized objects are never eligible for receipt reads/review. Finalization
under uploader-then-shop guards rechecks live authority, pending status/deadline and expected
version, switches the single current receipt, appends history/receipt/audit/intent
atomically. Concurrent replacement chooses one winner; failure preserves the old
current file. Upload success followed by lost finalization response retries the
same reservation/key with identical bytes; an existing object must match the
server-computed digest/size/type and may never be overwritten. Changed bytes under
the same key reject. A finalized exact retry returns its existing receipt after
current authorization even if the reservation has since expired.

Never expose the service credential or use it for normal queries. Finalization
may not trust client-supplied uploader/session/expiry claims: those are derived by
the trusted server from its provider-validated bearer and matched to the persisted
reservation. Reject direct Storage upload/finalization bypass in acceptance. A
raw SQL insert into `storage.objects` does not create a valid file. Service-role
capability remains trusted-server infrastructure, not an application user grant.

Authorize every download against immutable uploader, current own-shop owner/
manager or current TOTP admin; service only for named maintenance. Signed download
TTL 60 seconds, private no-store, no URL logging, exact asset-ID lookup. Revocation
denies new signing; an already issued URL can remain usable for its remaining TTL,
an explicit capability limitation. Replacements retain prior files/history with
authorized access; no historical retention/deletion policy is invented. Uploader
access requires that same immutable uploader's normal verified live identity and
survives appointment cancellation and shop suspension/deletion. Owner/manager
access requires active accepted target-shop membership, normal verified identity,
and an undeleted active consistently approved shop; trial expiry is irrelevant.
Any active admin role requires current exact-factor TOTP/session assurance and may
access retained files without owner membership. Service access is limited to its
named maintenance operation. These predicates apply to old as well as current
receipts, and are tested separately from appointment/capability projections.

Only unfinalized objects bound to expired/abandoned owned reservations and at least
24 hours past reservation end are orphan-cleanup candidates. Cleanup locks and
marks the reservation before object deletion, rechecks absence of finalized
references, deletes that exact recorded path, then records completion. Failed
deletion is retryable; a finalized file can never become a candidate. No bucket
purge, prefix-based adoption of unknown files or deletion of historical receipts.

Command receipts are distinct from deposit-upload receipts. They retain canonical
operation/payload, actor/target, original result and stamp; no secret, bearer, CSRF
or signed URL. Append-only appointment revisions freeze shop/service/add-on/staff
and resource identities/names, source versions, money/duration/buffer/UTC/local
offsets, selected preference, customer contact, resource requirement set and
deposit/cancellation terms. Current heads may advance; old revision facts cannot.

Notification intent is inserted in the same SQL transaction, unique by immutable
transition-event ID, recipient and channel. The event binds appointment revision
and, for money/file actions, obligation attempt/asset ID. Distinct historical
attempt settlements cannot suppress each other. Include booking created, deposit needed/
receipt submitted/rejected/confirmed/expired, cancellation, reschedule, completed,
no-show, late funds and refund due/recorded. Resolve customer and current accepted owner recipients internally;
no arbitrary client destination. In-app notifications are protected projections.
Outbox claim/send/ack uses bounded lease/retry and idempotency keys; delivery intent
is not delivery evidence. Before dispatch or in-app detail read, recheck the
recipient still owns the customer appointment or is an active accepted owner of
the active approved shop, plus current nondeleted verified account/destination.
Suppress revoked recipients while retaining immutable intent and suppression
reason internally; do not retarget an old owner's message to a new owner. No live
login session is required to be an email recipient. Revocation after the dispatch
authorization point may coexist with an already authorized delivery; no impossible
external recall guarantee. In-app reads still require the actor's live session.
Claims lease for 60 seconds; expired claims return to retryable pending. At most
five attempts with bounded backoff, then visible internal failed state; successful
delivery or authorization suppression is terminal. Test crash/reclaim/suppression,
same-key sink deduplication and safe failure diagnostics. Local acceptance uses fictional recipients and a local
sink only. A future real provider must support the recorded delivery semantics;
external exactly-once delivery is not promised. No real customer communications.

## 12. Validation, errors and bounded work

Server Zod and database validation agree on strict operation discriminators,
unknown-key rejection, canonical UUIDs, nullability, cent strings, Unicode limits,
integer bounds, timestamp/minute precision, exact dates and expected versions.
No `any`, loose CRUD dispatch or client-trusted actor/context. Lists use complete
cursor pagination (25 default, 50 maximum), stable `(order,id)` or `(time,id)` keys
and no offset-based lost selections. Catalog heads cap at 100 nonarchived resources
and 100 nonarchived add-ons per shop; archive preserves history without consuming
active catalog capacity. Resource requirements and customer selections retain B1/B2
bounds, independently of display pagination.

Availability body ≤4 KiB; booking/transition body ≤8 KiB; configuration ≤32 KiB;
bounded multipart receipt body ≤6 MiB including overhead. Enforce streaming byte
limits even when content-length is absent/false and real request deadlines while
reading. No truncated success. At most 50 candidate staff, 100 candidate resources,
100 grid starts, 1000 overlapping exceptions and 10000 overlapping allocation rows
per one-date request; ≤1 MiB projected output. Overflow returns explicit
`calculation_limit_exceeded`, never an empty/partial list. Count/load limits apply
at SQL entrypoints too, so direct PostgREST cannot bypass them.

New successful bookings limited to ten per actor per rolling hour (strict
`created_at > stamp - 1 hour`) under customer guard; failure/replay consumes none.
Receipt reservations limited to five per actor per rolling hour and one active
upload per deposit; exact retries consume none. These proposed numerical safety
limits require B4/B10 approval; the legacy security table is an input, not approval.
In-process request throttles add protection
but are not distributed-abuse/production clearance; no Redis/Turnstile install.

| Code / status | Meaning and client behavior |
| --- | --- |
| `invalid_request` / 400; `request_too_large` / 413 | Shape, duplicate selection, invalid date/amount/unknown fields or bytes; no mutation |
| `not_authorized` / 401; `csrf` / 403 | No current eligible identity or invalid first-party request boundary |
| `unavailable` / 404 | Indistinguishable missing/foreign/hidden target; no private identifiers/details |
| `booking_not_allowed` / 403 | Own current customer eligibility fails; generic block/setup message without reasons |
| `entitlement_unavailable` / 403 | Own new-sale/configuration action unavailable; retained actions separately shown |
| `version_conflict`, `quote_changed`, `slot_unavailable`, `appointment_conflict` / 409 | Refresh latest state/review; rejected command leaves no partial mutation |
| `request_key_reused` / 409 | Same scoped key with different canonical command; never reinterpret |
| `invalid_transition`, `deposit_adjustment_required`, `deadline_window_unavailable` / 409 | Explicit lifecycle/financial policy; preserve original appointment on failed move |
| `selection_limit_exceeded`, `calculation_limit_exceeded` / 422 | Complete computation impossible within supported contract; no silent truncation |
| `rate_limited` / 429 | Bounded admission limit; authorized exact receipt recovery still works |
| `timezone_unavailable`, `temporarily_unavailable` / 503 | Conversion disagreement, bounded timeout/provider failure; read clears stale output; mutation completion may be uncertain |

Foreign IDs never produce informative version/configuration errors before current
target authority. Errors expose no SQL, stack, raw provider payload, private reason,
resource count or stored contact. First-failure diagnostics keep operation/phase,
safe status/code, timing and owned fixture IDs; never credentials or document bytes.

## 13. Storage and interface derivation

### Approved-policy implementation details

Cancel and reschedule commands carry an explicit `acting_as` value, `customer`
or `owner`, validated against current database authority after lock waits and
included in the exact-retry payload. An owner who booked as a customer can choose
the appropriate context; role overlap never silently grants owner cancellation
terms to a customer action. Appointment detail uses a null shop ID for customer
context and an explicit authorized shop ID for owner context.

Receipt filenames are bounded to 1–200 Unicode code points and 512 UTF-8 bytes,
excluding controls and path separators; they never become object paths. Content
validation deliberately accepts a conservative inert subset of the four approved
formats. Images have bounded dimensions/pixel/decompression work. WebP accepts
the bounded structural RGB ICC subset emitted by the installed browser, including
valid identical shared tag ranges, while rejecting overlapping or executable
metadata. PDF acceptance uses classic cross-reference tables and uncompressed
streams, with no encryption, embedded assets, interactive actions or encoded
object streams. This technical subset must be stated in the upload UI; it is not
a general PDF compatibility or malware-scanning claim.

In-app notifications use complete 25-default/50-maximum cursor pages. Their
`(created_at,intent_id)` cursor preserves six fractional UTC timestamp digits so
events within one millisecond cannot be lost through rounding. Other established
UTC facts and historical precision remain intact. A failed local delivery retains
its claim attempt and retries after its 60-second lease; it cannot roll back the
attempt count forever. Orphan object deletion has bounded batches of at most 25
exact recorded keys and a 30-second caller deadline, with failed keys remaining
retryable in later batches; it has no permanent five-failure dead end.

The pinned database's existing pg_cron facility executes the collision-guarded
`maw3ady.booking.expiry.v1`, `maw3ady.booking.upload_expiry.v1` and
`maw3ady.booking.inapp.v1` jobs every 30 seconds. Appointment and upload expiry
execute in separate transactions: combining individually ordered shop loops in
one transaction would restart the second loop below already-held shop locks.
This installs no new package and changes no shared platform configuration.
Acceptance distinguishes direct worker-function tests from actual unattended
scheduled completion. Storage deletion is the separately injected trusted
maintenance adapter; no bucket enumeration or unknown-file adoption is allowed.

Receipt recovery exposes only the current uploader's unfinished asset ID and
expiry for its own appointment. A successful protected read is required before
the upload form is enabled after reload; the uploader can abandon that reservation
and start a new eligible upload. No object key is part of this recovery projection.

Appointment histories and deposit attempts have independent complete cursor
pages. The current attempt and earliest retained unpaid deadline are separate
bounded summary facts, so browsing older records never changes action eligibility,
credit, or deadlines. Public service menus and protected reschedule offerings use
bounded page replacement with a pinned selected offering; they do not accumulate
an unlimited menu in the browser. Public cursors identify only eligible public
offerings. An explicitly unavailable optional reschedule menu never removes
cancellation, receipt review, refund, completion or no-show controls.

Next Server Action forwarding is part of the request boundary. An earlier valid
deadline is preserved across internal middleware passes; a supplied later value
cannot extend thirty seconds. Every action POST receives the complete SDK-await
deadline, including entry through another page, and generated public worker paths
receive the same booking byte bounds before parsing. A masked or malformed action
response is an uncertain outcome with an exact-retry option, never definite
success or a new key generated automatically.

Storage follows invariants, not a preselected object count. Forward migrations
add coherent groups and leave all sixteen accepted migration bytes unchanged:

1. Private resource/add-on heads, histories/receipts, resource exception heads and
   immutable period history; tenant-consistent candidate keys and lifecycle checks.
2. Versioned service booking configuration, current/historical complete resource
   requirements and compatibility links; publication/staff online state and history.
3. Customer identity/shop relation, platform/shop restrictions and histories with
   stable pre-profile identity locking; minimal role capabilities.
4. Appointment heads, immutable revisions/selected add-ons/resource allocations,
   command receipts/transition history, deposit obligation/attempt/settlement and
   private asset metadata, atomic audit/notification intents.
5. Restricted calculation/command/job interfaces and the B6 legacy-writer guards;
   private Storage policies and named expiry/outbox/orphan jobs where supported.

A coherent migration may combine or split these dependencies when implementing;
no table/function count is itself an acceptance criterion. Every exposed table
starts denied with RLS; historical references use same-shop relational FKs and
restrictive deletion, not unchecked JSON-only foreign identities. Necessary
snapshot JSON is constrained/versioned and cannot be the sole tenant relation.
Default function grants are revoked atomically. Generate public TypeScript types
from a seed-free reconstructed disposable database; no hand-edited type fiction.

Logical interface families, exact fields determined above:

| Boundary | Interface/implementation location |
| --- | --- |
| Resource/add-on private catalogs and exception management | `lib/booking-catalog/`, protected `/dashboard/resources`, `/dashboard/addons`, narrow list/detail/create/change and resource-period RPCs |
| Offering/publication configuration | Selected service booking-configuration form and shop publication form; strict versioned replace commands, complete options |
| Customer setup / blocks | `lib/booking/identity.ts` and typed booking actions; own profile command, owner own-shop block and owner-role admin exact-target platform block |
| Public menu / availability / quote | `lib/booking/`; `/[citySlug]/[shopSlug]`, `/book`, bounded read-only availability Route Handler and restricted computed RPC; separate authorized appointment/version-bound reschedule quote/slots |
| Transactional commands | One typed create/reschedule/cancel/status/deposit command family with distinct approved operation schemas, no arbitrary field updates |
| Customer/owner appointment reads | `/account/bookings`, `/dashboard/appointments`, scoped list/detail/history projections; current authority on every request |
| Private files / jobs / notification views | Dedicated bounded upload/download Route Handlers, restricted database job interfaces, in-app projection and local outbox sink |

Application reads use the identical provider-verified bearer pattern so read-only
Server Components do not trigger hidden refresh between identity and RPC. Existing
middleware owns refresh cookies. Writes use existing request-scoped server session,
Zod, Origin/CSRF and independently authorized user RPCs; unknown response is
uncertain. Memory-only frozen command payload/key and draft-loss warnings follow
the established owner forms. No new browser Auth client or session system.

## 14. Acceptance matrix

All rows are required before this package is called complete. Evidence must name
the exact current inputs, separate privileged fixture setup from assertions and
retain first failure. Passing an unrelated suite does not close an omitted row.

| ID | Required executable evidence |
| --- | --- |
| C01 Starting state | Exact HEAD/branch/index/worktree, inherited file hashes, sixteen migration and dependency/config pins, source-bound calendar evidence |
| C02 Reconstruction | Fresh owned seed-free `supabase db reset`, forward migration tracking, rollback probes, live generated-type comparison, RLS/grants/default EXECUTE/role ownership inventory |
| C03 Catalog | Protected forms and SQL/API create/update/activate/deactivate/archive, strict text/money/quantity bounds, inactive/foreign/duplicate/archived selection denials, stale/no-op/version exhaustion, history/receipt/audit atomicity |
| C04 Explicit configuration | Missing versus configured-none resources/add-ons, full compatibility sets across pagination, inactive retained links, resource count/aggregate durations/prices, ordinary zero/free extras |
| C05 Publication | Default-closed existing/new records, exact public-field snapshots, no contact/geography adoption leak, unpublish/service/staff eligibility and expired/invalid original-trial denials |
| C06 Sessions/roles | Genuine password sessions, unverified/OTP/recovery/expired JWT/revoked session/not_after/unconfirmed email/ban, accepted/inactive/foreign roles, admin AAL1/exact-factor revocation, current replay authority |
| C07 Privacy/isolation | Anonymous positive slots plus direct raw table/column/join/view/helper/Realtime denials; customer A/B, owner A/B, two shops of same owner, staff/manager/admin capability matrix; composite FK negative privileged fixtures |
| C08 Interval/clock | Independent literal adjacency/containment/partial overlaps, split shifts/week seams, full buffer, explicit/Any staff, distinct resources quantity, multi-day exceptions; proof and UI in UTC/Beirut/Paris/New York |
| C09 DST | Literal spring gap/both folds/23- and 25-hour day boundaries; resource and staff occupancy on one/both folds; actual PostgreSQL/Node/browser consistency; future-horizon-qualified live forms, retained UTC facts unchanged |
| C10 Empty-slot races | Independent connections synchronized on observable lock barriers: same explicit staff, Any staff, overlapping different starts, two-of-three resources, zero appointments, non-overlap successes, different-shop progress |
| C11 Writer races | Booking/reschedule against services/add-ons/requirements/staff/week/closure/time-off/resource retirement/outage/publication and shop block; global block across shops and before customer setup; observed order and no bypass DML |
| C12 Authority timing | Both sides of fresh post-wait Auth/membership/entitlement clock; documented after-authorization limitation; bounded lock timeout/deadlock and correct retry receipts/no partial effects |
| C13 Idempotency | Lost create/move/cancel/deposit response, exact retry across config/state/trial changes, simultaneous same key, changed payload/operation/target rejected, per-effect uniqueness and complete rollback faults |
| C14 Operational lifecycle | Customer books → owner sees same booking in real browsers; customer/owner cancellation equality, failed/successful/reschedule race preserves old on failure, actual current quote revisions, post-trial retained management restrictions |
| C15 Deposit | No-deposit/required creation, cap/window/equality, optional receipt, confirmation/rejection/reupload, all unconfirmed states expiry, confirmation/expiry/upload races, duplicate jobs, no resurrection, refund_due versus actual refunded, carry restriction |
| C16 Files | Genuine private Storage upload/download, MIME/content/size/path/uploader/tenant denials, one-current concurrent replacements, dropped finalization response, authorized old receipt access, signed URL expiry/revocation limitation, orphan cleanup |
| C17 Notification | Atomic unique intent with booking/status rollback, fictional recipients only, customer/owner in-app isolation, local outbox claim/retry/lease/sink behavior; intent and local delivery distinguished |
| C18 Bounds | Oversized/malformed streaming input, SQL direct-call limits, aggregate overflow, complete-list/error behavior, worst supported date/staff/resource/exception load and actual execution deadlines |
| C19 Browser/accessibility | Real owner setup→public selection→verified customer book→owner see/manage; keyboard/focus/error announcements, 320/390/1440, back/forward/pageshow clearing, response loss/retry, forbidden route/actions and console/network failures |
| C20 Regressions | Affected account/onboarding/admin/review/service/hours/staff/staff-schedules/private-preview suites, with exact unchanged-source reuse mappings only; new integration cannot inherit unaffected-only proof |
| C21 Quality/review | Full applicable format/lint/typecheck/unit/build gates; focused independent design and implementation review, findings corrected and affected checks rerun; `git diff --check` and final status |
| C22 Resource preservation | Fresh selected-engine all/stopped container-volume-network and port baseline; ownership evidence for every created target/process; exact owned cleanup and comparison; first failure retained, no global prune/stop/restart or attribution invented |

Use disposable fictional locations/accounts and genuine Auth/MFA/Storage sessions.
Narrow privileged `not_after`/email-confirmation fixtures may set and exactly
restore fields around genuine disposable sessions under the existing approval;
assertions use unchanged tokens and ordinary endpoints. No shipped test hook,
synthetic token as genuine-session proof, production clock override or Auth lock.

## 15. Internal phases, review and delivery

The coordinator retains integration ownership. After this contract/interface
review and B1–B10 approval, parallel implementation can separate catalog/forms,
public/customer UI and test construction; the coordinator owns migration ordering,
shared locks, transaction integration and final acceptance. Shared-file edits are
assigned explicitly; no overlapping uncoordinated migration/type/tracker writes.

1. Preserve/verify calendar follow-up and starting evidence; settle this one bundle.
2. Implement coherent forward storage/RPC boundaries, resources/add-ons and offering
   configuration, with focused unit/schema checks as each interface stabilizes.
3. Integrate publication/customer blocks, complete availability and transactional
   create/revision/lifecycle/deposit/files/outbox with all relevant writers guarded.
4. Obtain focused independent implementation review; correct findings and rerun
   affected checks. Run the complete required matrix on newly owned targets.
5. Reconcile evidence and final source hashes, exact changed-file inventory,
   historical reuse, remaining limitations and resource cleanup in BOOKING_SYSTEM.md;
   update truthful current trackers and append DONE without rewriting history.

No staging, commit, push, deployment, dependency installation, shared Docker/WSL
maintenance, real geography import, persistent-project reset or real customer
communication is authorized. A missing Docker engine is an environmental blocker,
not permission to restart shared infrastructure. Baselines must be captured fresh
when it becomes available; historical preservation failures stay qualified.

Technical references checked for this design: PostgreSQL 17
[row/advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html) and
[READ COMMITTED snapshots](https://www.postgresql.org/docs/17/transaction-iso.html),
Supabase [function security/grants](https://supabase.com/docs/guides/database/functions)
and [API/RLS boundary](https://supabase.com/docs/guides/api/securing-your-api).
The proposed protocol relies on fresh statements after guard acquisition;
function-local intent alone is not concurrency proof. The Supabase changelog was
checked without changing pinned CLI/platform/library versions. Local acceptance
will not imply staging, production, full Phase 1, legal, billing or launch readiness.

### Subsequent narrow operational approval — 2026-11-05

The user separately approved the exact CLI-pinned Storage image download recorded
in BOOKING_SYSTEM.md and, later, one reviewed runtime-only shared-WSL ADJ_TICK
correction using `restore-guest-tick.py` and its exact command. The latter's
reviewed SHA-256 is
`fbfdc14581b72134ec4e2a452cbe9934466cbb981ceb8c932524b1c8f2f17aa8`.
These explicit exceptions do not widen the general restrictions above. The tick
correction ran once after all guards passed; its immediate postcondition passed,
but bounded verification failed when tick 10833 and backward steps returned.
Live acceptance remains blocked. Further clock changes, Windows resynchronization,
restarts, installations and persistent configuration changes are unapproved.
All product, timestamp, trial, authorization and acceptance requirements remain intact.

### Subsequent attribution approval and preparation boundary — 2026-11-05–06

The user separately approved one execution of the exact reviewed private-perf
attribution package, including a possible inactive `__do_adjtimex (0)` history
marker and guarded cleanup. That single attempt is consumed: strict generated
event-field validation failed before perf collection; the owned probe was removed,
baseline tracing/callback state and workloads were preserved, and no history
addition, sample or attribution was obtained. Original package/failure evidence
is retained in BOOKING_SYSTEM.md. This was not approval for automatic retry.

The subsequent 2026-11-06 instruction authorizes correction preparation and
independent review, including truthful documentation reconciliation. It does not
authorize new probe registration, perf collection, clock/service changes or
acceptance execution. Any future capture needs a new reviewed concrete proposal
and explicit approval. These operational exceptions do not alter B1–B10 or reduce
the remaining C01–C22 requirements.

### Tracing closure and independent acceptance environment — 2026-11-06

Later separate approvals covered one corrected capture and then one exact
cleanup-only command. The capture observed two tick10055 requests, without
tick10833 attribution or proof of an actual clock change. The final cleanup
removed only the positively identified inactive registration; both full baseline
postchecks and callback/history/journal/workload preservation passed independent
review. Its journal and all original failures remain intact. The user has closed
tracing cleanup and prohibited further captures or tracing tools.

The user has returned priority to the full integrated milestone and authorized
assessment of an already available independent test environment. Local disposable
acceptance is not intrinsically tied to WSL, but every C01–C22 requirement and
current worktree input still applies. Resume only on an already-authorized target
after bounded readiness. New host/engine provisioning, off-machine transfer,
additional source/evidence copies outside the approved harness, installations or
shared changes require a concrete proposal and approval first. This preserves the
existing approval for fresh owned disposable projects and exact allowlisted local
fixture/build copies on an eligible already-authorized engine.
No suitable target was found in the current read-only inventory; the separate-host
proposal and all 17 application capabilities are recorded in BOOKING_SYSTEM.md
and its linked environment assessment. The original host clock issue stays open;
results from another environment must identify that environment explicitly.
