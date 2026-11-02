# Private owner availability milestone proposal

**Approval update - 2026-10-24:** A1-A6 and all detailed rules below are approved
as DEC-074-079; the user invoked the implementation task and independent review.
The original proposal wording, inspected checkpoint and alternatives below are
retained as historical evidence. Approval does not establish runtime acceptance;
see [AVAILABILITY.md](AVAILABILITY.md) for implementation and actual results.

**Status: proposal only, 2026-10-24. A1–A6 and all detailed recommendations below
require explicit approval before implementation.** No new decision, runtime
capability, migration, dependency or infrastructure operation is authorized by
this document. The recommended first slice is a **private schedule-fit preview**,
not bookable availability.

## Inspected checkpoint and authority

The actual branch is `main`. The latest local commit inspected for this proposal
is `574d4b50ae3bb8efdf216736b2d160fd10022ed8`, subject
`feat(staff): add private owner staff catalog and assignments`, committed at
`2026-10-23T18:09:19+02:00`. The initial working files match the index, but the
index contains **42 staged paths** for the staff-schedules checkpoint. There were
zero unstaged changes and zero untracked files. Thus the repository was **not
clean**, and the completed staff-schedules implementation was not in HEAD.
Preserve the staged changes; do not reset, unstage, amend or commit them.

Proposal validation also found an inherited staged whitespace warning:
`supabase/migrations/20261023191316_owner_staff_schedules_commands.sql:295`
has an extra blank line at EOF. It is preserved, not repaired in this
documentation-only task. No clean-index or repository-wide whitespace pass is
claimed.

The [staff-schedules acceptance report](OWNER_STAFF_SCHEDULES.md) records completed
isolated private acceptance under DEC-067–073. Its earlier empty-index statement
describes that historical checkpoint, not this inspection. Its 43 focused tests,
ten API groups, 50 observed barriers and six functional browser groups are
recorded evidence, **not rerun by this proposal**. Preserve its exact component
reuse, capture limitations, failed attempts and cleanup qualifications, together
with the [hours ISS-023 disposition](OWNER_HOURS_ISS023_REVIEW.md).

Follow [AGENTS.md](../../AGENTS.md), the
[readiness addendum](../reference/00_Development_Readiness_And_Conflict_Resolution.md),
[DECISIONS.md](../../DECISIONS.md), current trackers and
[SOURCE_MAP.md](../../SOURCE_MAP.md). The accepted contracts are
[services](OWNER_SERVICE_MANAGEMENT_CONTRACT.md),
[staff/assignments](OWNER_STAFF_CONTRACT.md),
[shop hours/closures](OWNER_HOURS_AND_CLOSURES_CONTRACT.md), and
[staff schedules/time off](OWNER_STAFF_SCHEDULES_CONTRACT.md).

## A1: Smallest useful scope and dependencies

Recommend an owner choosing one approved shop, one active service, one Beirut
calendar date, and either one qualifying staff UUID or all qualifying staff.
Show start times at which that base service and its trailing buffer fit the
configured schedules. This makes split shifts, missing configuration and dated
exceptions useful to the owner while building the calendar logic needed later.
It does not identify why an individual start was excluded.

Use the English title **Schedule-fit preview** and a persistent explanation:
“These times fit the configured shop and staff schedules. Appointments, resources
and add-ons are not checked. Nothing is reserved.” Empty output says “No matching
schedule times for this selection,” not “fully booked” or “no availability.”
There is no booking button, customer exposure or public shop route in this slice.

| Input or prerequisite                                                             | Current inspected state                                                                                                | First-slice treatment                                                                                                     |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Owner identity, accepted membership, immutable shop approval                      | Existing private owner predicates and server-only sessions                                                             | Reuse their exact authority checks, subject to A2's new read capability.                                                  |
| Service                                                                           | Private same-shop active/non-archived state, integer duration 5–720 minutes, one trailing buffer 0–60; version/history | Use current base service values. No price, staff duration override, online-bookable or publication flag is inferred.      |
| Staff and assignments                                                             | Private UUIDs, active/non-archived state, display order and same-shop service links                                    | Both entities must be active and live, with the current assignment present. Profiles grant no account access.             |
| Shop week and closures                                                            | Explicit unconfigured/closed/open days; up to three normalized intervals/day; retained UTC closures                    | Expand the current week; subtract every overlapping uncancelled closure.                                                  |
| Staff week and time off                                                           | Completed staged checkpoint: independent unconfigured/non-working/working days and retained UTC periods                | Expand each current staff week; subtract only that person's uncancelled time off. No copying, clipping or inheritance.    |
| Calendar libraries                                                                | Existing exact date-fns 4.1.0 and date-fns-tz 3.2.0 pins, concrete-time helpers                                        | Reuse compatible helpers; recurrence expansion and its acceptance are new work. No dependency addition.                   |
| Lead time, preview horizon, grid anchor                                           | No implemented booking-policy settings                                                                                 | A3 proposes fixed preview rules; do not create settings storage or claim customer policy is settled.                      |
| Resources, service requirements, exclusive allocation and resource unavailability | Not implemented                                                                                                        | Explicitly unevaluated under the restricted preview approval below; never assume unlimited capacity or zero requirements. |
| Add-ons, compatibility and duration/price snapshots                               | Not implemented                                                                                                        | Base service only; no add-on selection or silent ignored IDs.                                                             |
| Appointments and occupancy, customer identity/blocks, booking/deposit lifecycle   | Not implemented                                                                                                        | Not evaluated. Neither an empty appointment table nor conflict-free booking is assumed.                                   |
| Public profiles/online eligibility, operational billing and real geography        | Separate unfinished gates                                                                                              | Not prerequisites for fictional private mechanics; mandatory separate decisions/evidence before customer exposure.        |

### Resources and add-ons: explicit dependency decision

**Recommended restricted first slice:** approve a calculation of the base
service's schedule fit only. Every result declares resources and appointments
unevaluated and add-ons unsupported. Reject `addon_ids`, resource fields and
duration overrides, including empty arrays, as unknown input. Do not add dormant
controls, placeholder capacity, resource-free flags or test-only service exceptions.
There is currently no authoritative model with which to certify that a service
requires no resources; do not label services “resource-free.”

This is an explicit restriction of the preview question, not a waiver of
readiness §17 or of future booking requirements. If this restricted interpretation
is not approved, **resource/requirement/unavailability and add-on contracts and
milestones must precede an availability implementation that claims to handle
them**. A later genuine booking slice must either implement those requirements or
obtain a separate, enforceable resource-free/no-add-on product restriction with
authoritative eligibility data. Absence of tables or request fields proves neither.

Resources/add-ons remain dependencies of full availability even though
[REMAINING.md](../../REMAINING.md) lists them under marketplace completeness.
Before connecting new resource/add-on/occupancy models to this preview, revise its
contract and coverage declaration; schema presence alone cannot upgrade its claim.

Exclude booking mutations, appointment storage, pricing, deposits, billing,
notifications, resources/add-on management, delegated access, customer/public APIs,
new timezone settings, recurring leave, uploads, real geography adoption and
production. No cache service, job, queue, reservation token, snapshot store,
Realtime feed or other speculative infrastructure is needed.

### Legacy-source reconciliation

| Source                                                                                                                                                                                                                                   | Required disposition                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Business logic §1](../reference/08_Business_Logic.md#1-availability-calculation)                                                                                                                                                        | Replace host-local getters, single-shift assumptions, whole-row reads and endpoint-only conversion with A3/A4. Load conflicts by true overlap against the entire required range, including next-day buffer time. |
| [Legacy availability and booking API](../reference/07_API_Reference.md#3-booking-endpoints)                                                                                                                                              | Its public slots, arbitrary date ranges, add-ons and “available staff” imply capabilities missing here. Use the exact private projection below; its 14-day default is not an approved horizon.                   |
| Readiness §§12–18; DEC-013–017                                                                                                                                                                                                           | Preserve true overlap, Beirut-local 15-minute starts, UTC output and private raw schedules. Active catalog state is not online-bookable state.                                                                   |
| [Booking example](../reference/08_Business_Logic.md#2-booking-creation-flow) and [security F06/F07](SCHEMA_SECURITY_REVIEW.md#f06--p0-the-booking-example-cannot-prove-empty-slot-concurrency-safety)                                    | A transaction-shaped example does not prove locking an empty slot, correct null-staff allocation, resource quantity or validated add-on snapshots. A5 remains a later gate.                                      |
| [Security F15/D4](SCHEMA_SECURITY_REVIEW.md#f15--p1-interval-and-timezone-examples-contradict-the-correction-layer), [vision DST rule](../reference/Mawaedi_Vision.md), [legacy tests](../reference/20_Testing_Strategy.md#1-unit-tests) | Use independently specified UTC expectations, both fold occurrences, missing starts and separate-process TZ tests. Counts/host-hour assertions alone do not prove correctness.                                   |

## A2: Owner authority and read entitlement

Each page, server boundary and database entrypoint independently requires current
provider-validated identity and the existing private-owner predicate: confirmed,
non-anonymous, non-deleted, non-banned user; matching live password-backed session
and JWT subject/session; unexpired JWT and non-null `not_after` when present;
positive password AMR and no recovery AMR. Normal AAL1/AAL2 owners qualify without
new MFA. OTP-only, recovery and unsupported OAuth authority do not qualify.
Metadata, cookie contents and a client-supplied actor are never authority.

Require current active accepted owner membership in the selected undeleted active
shop, with immutable active approval matching `approved_at` and `approved_by`.
No manager, staff-self, customer or administrator override. An administrator who
independently owns the shop qualifies through that ownership alone. Bind service,
assignment and every staff/schedule/exception to the selected tenant, including
when the same user owns both shops. Never fall back to another owned shop.

**Recommend allowing this read after original-trial expiry or unavailable
subscription entitlement**, as with retained private configuration reads. This
is a newly proposed computed-read capability, not permission already conferred
by DEC-048/054/061/067. It makes no subscription writes and grants no paid/grace,
publication or booking entitlement. All configuration writes retain their current
trial restrictions, including inability to cancel a mistaken future exception
after expiry. The UI states that preview access does not restore editing rights.
Suspended/deleted/unapproved shops or revoked ownership still deny every preview.
Alternative: gate computation on the intact trial; approve that different product
choice explicitly rather than quietly treating a read as a write.

Use the existing identical-provider-verified-bearer read pattern in
[read-identity.ts](../../lib/owner-hours/read-identity.ts), preserving middleware's
refresh ownership. No browser Auth client, new session system, application Auth
writes/locks, provider trigger or application service-role bypass. Grant any
necessary database read/computation capability narrowly; do not inherit command
roles or enable general authenticated table reads. Keep current raw tables,
histories, helpers and receipts closed to direct ordinary clients.
[Supabase API guidance](https://supabase.com/docs/guides/api/securing-your-api)
requires both object grants and row policies; verify the effective callable
surface and RLS, including joins/views/functions, rather than assuming defaults.

## A3: Calculation and calendar semantics

### Duration, start grid and planning window

The following are recommended preview rules, with existing invariants identified:

| Rule               | Exact interpretation                                                                                                                                                                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Service and buffer | Current service duration `d` (5–720) and trailing buffer `b` (0–60), in elapsed minutes. No rounding to the grid. No leading buffer. Total `d + b` is at most 780 minutes.                                                                                               |
| Endpoints          | For UTC start `s`, `service_ends_at = s + d minutes`; `required_ends_at = s + (d + b) minutes`. Both intervals are half-open.                                                                                                                                            |
| Start grid         | Existing DEC-014 15 minutes, with proposed midnight wall-clock anchor: `00:00, 00:15, …, 23:45`. Opening at 09:07 gives first possible start 09:15, not 09:07.                                                                                                           |
| Lead time          | Proposed zero extra preview lead time, but require `s > evaluated_at` strictly. A start exactly at the sampled database clock is excluded. This does not settle later customer notice requirements.                                                                      |
| Horizon            | Proposed start-date range: Beirut today through today + 30 calendar days, inclusive (31 selectable dates). The required end may cross the horizon's last midnight; it must still fit the following day's schedules.                                                      |
| Request window     | Exactly one explicit local start date. The UI may initialize today; the server never supplies an omitted date or accepts caller `now`, UTC range, timezone, duration or grid.                                                                                            |
| Supported dates    | Selected and derived working dates must lie in 2000–2099. Require the next working date in that domain too, so 2099-12-31 is not a valid preview date. A derived exclusive boundary may be 2100-01-01. Intersect this domain with the rolling horizon; fail on overflow. |

Sample `evaluated_at` once from the database at the authorization/snapshot
statement, not from browser time or a long-lived transaction-start timestamp.
Derive today and both horizon endpoints from that same instant in Asia/Beirut.
Existing service durations and week intervals remain unchanged by preview rules.

### Set calculation and full coverage

For each eligible staff identity `i`, expand the current shop week into a set of
real instants `Shop`, and that person's independent current week into `Staff_i`.
Use the selected date and the next date for cross-midnight coverage. Unknown or
closed/non-working days contribute the empty set; never infer shop hours for a
missing staff week. Invalid stored data fails the request; a valid virtual
unconfigured week is an empty set, not corrupt data.

```text
Working_i = (Shop intersect Staff_i) minus (Closures union TimeOff_i)
required = [s, s + (d + b) elapsed minutes)
qualifies(i, s) = current active same-shop service/staff assignment
                  AND required is wholly contained in Working_i
candidate(s) = at least one i qualifies(i, s)
```

One person must cover **every instant of the entire required interval**, including
the trailing buffer. Do not union different people's shifts and then test the
combined coverage. Do not test only endpoints, service duration without its buffer,
or sums of separated interval lengths. Adjacent segments for the **same** person
may form continuous coverage, including across midnight; a positive gap cannot.
Return all qualifying witnesses within A4's bound, without choosing/assigning one.

Only uncancelled stored closures and time off subtract. Load every period satisfying
`starts_at < range_end AND ends_at > range_start`, including periods beginning
before, ending after or enclosing the calculation range. The range must include
every possible required end, not just the requested date. A conservative bounded
range is `[dayBoundary(date), dayBoundary(date + 1) + 780 elapsed minutes)`;
expand the relevant next-day week segment as well. A fully closed selected day
does not authorize ignoring a malformed target or skipping authority checks.

Subtract the union of exceptions without merging their stored identities. Overlap
is allowed; canceling one does not cancel another. A shop closure affects all
staff; time off affects only its staff UUID. Private reason/kind/local-intent
fields are unnecessary inputs to this calculation; use stored UTC bounds and
cancellation state. Do not re-resolve committed exceptions through today's tzdata.

### Beirut dates, gaps, folds and overnight periods

Weekly intervals retain their approved wall-minute meaning (Sunday=0). They are
not permanently translated to UTC or a fixed offset. Expand the actual inverse
image of each included wall-minute interval under Asia/Beirut. Nonexistent gap
minutes contribute no instants. Both occurrences of included fold minutes
contribute their real intervals. Mapping only the earliest start and latest end
can bridge excluded real time and is forbidden.

Generate grid labels in local time, resolve all valid occurrences, and keep their
UTC identities separate. Omit nonexistent grid starts; do not shift them into the
next hour. A later concrete booking selection must name the UTC instant or an
explicit validated offset/occurrence. Never select a fold occurrence by default.
Duration is elapsed time; crossing a transition is allowed only when the full
real interval remains covered. Ending at an earlier/equal local wall label is
possible across a fold and does not reverse UTC order.

For example, a fold-day 23:15–23:45 week interval can produce two disjoint
30-minute UTC segments. The excluded interval between them must remain excluded,
even though both segments have the same wall labels. Merge only overlapping or
exactly adjacent real segments belonging to the same calculation set; deduplicate
identical UTC starts, never identical wall labels. This also preserves separate
fold occurrences in output and the gaps after exception subtraction.

Use the existing first-real-instant local-day boundary rule: skipped midnight
uses that date's first actual instant; repeated midnight uses its first occurrence.
Next day is calendar arithmetic, not `+24h`; days may last 23 or 25 hours. A
nonexistent whole date or unavailable/inconsistent zone fails closed. Plain
timestamp casts can silently choose gap/fold interpretations, as documented by
[PostgreSQL](https://www.postgresql.org/docs/17/datetime-invalid-input.html);
they do not implement this specification.

Overnight storage remains explicitly split, e.g. Saturday `[22:00,24:00)` and
Sunday `[00:00,02:00)`. Computation can join their touching real coverage for the
same person without rewriting either day. Sunday closed/unconfigured or a Sunday
all-day exception removes Sunday's segment; Saturday's segment is unchanged.
This applies at the week seam and to either shop or staff configuration. Full
containment can end exactly at a closed period's start; it cannot extend into it.

For any two half-open intervals use the canonical strict overlap rule. A closure
ending at the required start, or starting at the required end, does not overlap.
A one-minute overlap anywhere, including only in the buffer, excludes that person.

Use the installed date-fns/date-fns-tz with explicit zones and compatible approved
calendar helpers; no host-local date getters or browser-local authority. Record
Node/ICU/tzdb and database image/zone provenance during later acceptance and compare
the relevant vectors and round trips. Pins do not freeze tzdata. Disagreement
must block affected computation, not fall back to UTC or trigger a platform update.
Current weeks may produce different future results after a timezone-data change;
committed exception UTC facts/history must stay unchanged.

## A4: Exact private boundary, limits and errors

Recommend a protected owner page reached from the existing selected-shop context
and a read-only POST Route Handler for its bounded calculation. POST keeps the
request out of URLs and is not a mutation or reservation. Apply existing
same-origin/CSRF controls and server-only session handling. Final route names and
physical SQL signatures are implementation decisions after approval; do not add a
parallel public API. Any directly callable database entrypoint must independently
enforce the same authority, input limits and result projection.

The logical JSON request has exactly four required keys:

```json
{
  "shop_id": "10000000-0000-4000-8000-000000000001",
  "service_id": "10000000-0000-4000-8000-000000000002",
  "staff_id": null,
  "local_date": "2026-11-02"
}
```

IDs are canonical lowercase UUIDs; `staff_id` is either such a UUID or null
(“Any qualifying staff”). No coercion, whitespace trimming or missing/null default
for other keys. Date is a real Gregorian `YYYY-MM-DD` under A3. Strict server Zod
and database validation reject unknown/protected fields. No arrays, range,
pagination, sorting override, add-on IDs, resource quantities or client clock.
Bound raw body bytes before parsing; never echo offending values in errors.

### Bounded work and completeness

| Bound          | Proposed behavior                                                                                                                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Request body   | At most 1,024 UTF-8 bytes; JSON object only.                                                                                                                                                                                                             |
| Eligible staff | At most 50 current active, non-archived same-shop assignees for this service when staff is null; an explicit staff selection considers just that eligible person. Detect the 51st before loading weeks/exceptions.                                       |
| Exceptions     | At most 1,000 overlapping uncancelled shop-closure and selected-staff time-off records in total for the full calculation range. Count each stored record once before union; use bounded sentinel reads, not an unbounded global count.                   |
| Weekly input   | Existing seven-day/three-interval constraints; selected and next-day expansion only. No history loading or loop through every catalog page.                                                                                                              |
| Candidate work | At most 100 actual grid occurrences on a supported Beirut date, at most 5,000 start/person checks. Reject unexpected expansion beyond the cap; do not truncate a changed timezone rule.                                                                  |
| Output         | At most 100 candidates, 50 unique staff labels and 50 staff IDs per candidate; at most 1 MiB serialized JSON. Complete daily output or an error, never partial success.                                                                                  |
| Execution      | Bounded database statement execution (recommended five seconds) and a bounded end-to-end request deadline (recommended 30 seconds including existing provider calls). Cancellation must reach database work; a client timeout alone is not a work bound. |

Apply tenant/service filters and limit-plus-one sentinels before materializing
large arrays or running the expansion. Instrument worst-case loaded rows,
candidate checks and timeouts in test evidence. Prove query plans/time bounds on
large irrelevant and relevant fixture sets; a response limit alone does not
bound a table scan. Numeric limits are computation bounds, **not** new limits on
stored staff or exception records, subscription quotas or production rate limits.
An over-limit owner can choose a single staff member; exceptional density may
still require a narrower future design. Do not silently omit anyone or any conflict.

**No pagination in the first slice.** A one-date response is small enough to
return completely, including both fold occurrences. Reject cursor/page-size inputs.
This avoids mixing different snapshots across pages. Larger date windows,
paginated results, caching and distributed abuse controls need later scope.
An empty complete result is valid and is not an error or proof of zero occupancy.

### Allowlisted success projection

Return exactly these keys; every nested object is strict. UUIDs are canonical,
minutes integers, strings plain text, and timestamps canonical UTC `Z` strings
with seconds and exactly three fractional digits. Candidate timestamps have zero
seconds/milliseconds. `evaluated_at` is presentation-rounded down to milliseconds;
eligibility uses the original database precision. The constants are contract
metadata, not editable settings or inferred capabilities.

| Object         | Exact keys and values                                                                                                            |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Envelope       | `kind`, `evaluated_at`, `timezone`, `shop`, `service`, `query`, `rules`, `coverage`, `staff`, `candidates`, `complete`           |
| Constants      | `kind: "schedule_fit_preview"`, `timezone: "Asia/Beirut"`, `complete: true` (complete only for this restricted calculation)      |
| `shop`         | `shop_id`, `name`                                                                                                                |
| `service`      | `service_id`, `name`, `duration_minutes`, `buffer_minutes`                                                                       |
| `query`        | `local_date`, `staff_id` (nullable), echoing the validated request selection                                                     |
| `rules`        | `slot_interval_minutes: 15`, `lead_time_minutes: 0`, `horizon_days: 30`                                                          |
| `coverage`     | `appointments: "not_evaluated"`, `resources: "not_evaluated"`, `addons: "not_supported"`, `booking_eligibility: "not_evaluated"` |
| `staff[]`      | Exactly `staff_id`, `name`, only for staff appearing in at least one candidate                                                   |
| `candidates[]` | Exactly `starts_at`, `service_ends_at`, `required_ends_at`, `qualifying_staff_ids` (nonempty)                                    |

Candidates sort by UTC `starts_at` ascending and have unique starts. Staff sort by
current `(display_order, staff_id)` ascending, with UUID as a bytewise tie-breaker;
each candidate's unique staff IDs follow that same order. Do not expose display
order just to sort it. This is presentation ordering, not booking's “Any available”
assignment algorithm. No load-balancing claim is possible without appointments.

The UI formats all endpoints in Beirut, including the local **date and numeric
offset** at midnight/transitions. Repeated labels remain separate rows, explicitly
marked first/second occurrence by UTC order; no occurrence is preselected. Show
service end and buffer end distinctly. Use server-verified formatting or verify
presentation round trips; browser timezone disagreement must not mislabel UTC facts.

Exclude raw weeks, time-off/closure IDs or existence explanations, reasons, local
exception payloads, cancellation facts, history, audit/receipt/request keys,
account/admin/member IDs, contacts, billing fields, prices and provider payloads.
There is no `is_bookable`, `available`, free-capacity or reserved field. Existing
owner configuration pages retain their separate exact authorized projections;
the preview adds no raw-snapshot or debugging endpoint.

Use `Cache-Control: private, no-store` on page/API success and errors, with no
shared result cache, static generation or private ETag. Keep selections/results
only in component memory; discard them on context change/logout. No local/session
storage, query-string payload, analytics or logs containing request/results,
tokens, private reason values or schedule inputs. Render plain text safely.

### Stable error contract

Errors are exactly `{ "error": { "code": "…" } }`, with externalized safe English
messages chosen by the UI. Never relay SQL/provider exceptions or target details.

| HTTP | Code                      | Meaning                                                                                                                                                                           |
| ---- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400  | `invalid_request`         | Bad shape/type/UUID/date, unknown keys, invalid horizon/domain or malformed JSON.                                                                                                 |
| 401  | `authentication_required` | No qualifying current identity/session, including expired/revoked/unverified/unsupported session.                                                                                 |
| 403  | `preview_denied`          | Origin/CSRF failure or no qualifying owner/approved-shop access. Missing/foreign/ineligible shop selections share this result.                                                    |
| 404  | `selection_unavailable`   | After shop authorization: missing/foreign/inactive/archived service or explicitly selected missing/foreign/inactive/archived/unassigned staff. These cases are indistinguishable. |
| 413  | `request_too_large`       | Raw request exceeds the byte limit.                                                                                                                                               |
| 422  | `preview_limit_exceeded`  | Any input-work/output bound would be exceeded; no partial candidates, counts or identifiers.                                                                                      |
| 503  | `timezone_unavailable`    | Unsupported/inconsistent zone, unresolved boundaries or detected conversion disagreement.                                                                                         |
| 503  | `preview_unavailable`     | Database/provider transport failure, deadline, malformed stored state or unexpected internal failure. No optimistic fallback.                                                     |

Transport/body/shape checks may run first; all target-sensitive validation and
limit disclosure follow identity and selected-shop authorization. With null staff,
zero eligible assignees returns an empty success; an explicit ineligible choice
uses 404. A qualifying but unconfigured staff/week returns empty success. A public
Data API signature error may retain its platform status, but must disclose no
private data and perform no write; the first-party route maps its documented errors.

## A5: Snapshot consistency and the booking boundary

One preview must use **one coherent committed database statement snapshot** of
authorization, approval, service values/lifecycle, staff/assignments, weeks and
uncancelled exceptions, plus one sampled clock. A chain of existing paginated
catalog/week/time-off RPCs cannot establish this guarantee. Do not read an old
duration, a new assignment and a later cancellation as if they were one state.
Any new narrow computation/read boundary must prove its actual snapshot behavior,
including nested helper reads. Choosing a SQL function label alone is not proof.

Recommend a read-only READ COMMITTED statement snapshot without locking scheduling
writers. A normal SELECT sees committed state from its statement start; successive
SELECTs can see different states. This is why the proposal requires one coherent
read rather than assuming a transaction alone is sufficient.
[PostgreSQL isolation documentation](https://www.postgresql.org/docs/17/transaction-iso.html#XACT-READ-COMMITTED).
Physical function allocation and pure calculation placement remain implementation
choices; do not use a browser-accessible raw snapshot or privileged service-role
loader to avoid the current grants. No persistent snapshot identifier is necessary.

Changes committed before that snapshot must be reflected. Concurrent changes
after it may leave the returned preview stale immediately, even before delivery:
duration/buffer edits, activation/archive, assignments, weeks, closures/time off,
ownership/shop changes, Auth revocation or clock expiry. The next request rechecks
everything. There is no response-time revocation or commit-time cancellation
promise. `evaluated_at` is information, not a lease or proof of current validity.

Refreshing replaces the entire result. Changing shop/service/staff/date clears
previous results; discard out-of-order responses from older selections. Never
combine an old result with new labels/duration. No automatic mutation, schedule
rewrite, version increment, audit/receipt entry or reservation is created by a
preview, including a successful empty result. Existing writer lock protocols and
history are unchanged. Display the snapshot time and a refresh action; promise no
freshness TTL. No five-minute cache is inherited from the legacy example.

### Later transactional booking must recheck

This proposal creates no occupancy and cannot close ISS-005. Before implementing
customer booking, a separately approved contract must recheck, under a concurrency
protocol shared by every competing writer:

1. Derived authenticated customer identity, current verified email/live session,
   shop and platform blocks, current shop approval/publication/operational
   entitlement, active online-bookable service and permitted booking source.
   No owner-supplied customer ID or private-preview entitlement substitutes.
2. Strict date/instant/occurrence, current notice/horizon/grid rules, same-shop
   service/staff relationships, current active/bookable staff and assignments.
   For null staff, choose one actual qualifying staff member transactionally;
   finalize deterministic allocation, not merely preview ordering.
3. One validated current service/add-on set, rejecting duplicates and unknown,
   inactive, archived, foreign or incompatible add-ons. Derive duration, buffer,
   price and immutable snapshots once; reject rather than silently skipping input.
4. Full occupied interval within both current weekly sets, with current closures
   and that staff's time off removed, including DST, next-day and buffer edges.
5. All blocking appointment occupancy using true overlap, at least `confirmed`
   and `pending_deposit`; finalize the full blocking-status/transition contract.
   Check both existing appointments' occupied buffers and the new required interval.
6. The full required quantity of distinct same-shop active exclusive resource units,
   each covering the entire interval without unavailability or conflicting
   allocations. No mid-service resource swapping or pooled-capacity inference.
   Resource occupation/buffer rules require explicit adoption before that milestone.
7. Deposit rules/deadline and initial status: `pending_deposit` immediately holds
   occupancy; otherwise `confirmed`. Atomic appointment, actual staff/resources,
   validated snapshots and required audit/notification intent; failure leaves no
   partial booking. Expiry/release and retries must be idempotent.

Guard initially empty capacity with an existing serialization target or another
proved database invariant; locking matching appointments alone protects nothing
when none exist. Evaluate exclusion constraints and compatible shop-first locking,
but do not approve a particular SQL architecture here. Global block/Auth changes
need their own defined ordering and limitation; a shop lock does not serialize
them. Independent-connection races must cover explicit/Any staff, resource quantity,
manual booking, rescheduling and cancellation/deposit transitions as introduced.
A preview start/token, even if just refreshed, never replaces these rechecks.

## A6: Acceptance and evidence after approval

All items below are **future required evidence**, not results of this proposal.
Use deterministic fictional fixtures and literal expected UTC results reviewed
independently of the implementation. Do not generate expected values with the
same resolver/calculation function under test. Compare the same expected vectors
at pure-helper, database and HTTP boundaries; counts alone are insufficient.

### Independent ordinary-day examples

Freeze the test clock before each example date. These are mathematical fixtures,
not requests to bypass future-only configuration commands or expose a test clock.
All times below are Beirut-local; November 2026 uses +02 under the referenced
timezone dataset. Give A and B distinct fixed UUIDs, display order A before B.

| Example                           | Inputs                                                                                                                                                                   | Exact expected result                                                                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1: intersect, subtract, buffer   | 2026-11-02. Shop 09:00–12:00. A: 09:00–10:00 and 10:30–12:00. B: 09:30–12:00. Both assigned/active. Closure 10:45–11:00; B time off 09:45–10:15. Duration 30, buffer 15. | Local starts 09:00(A), 09:15(A), 11:00(A,B), 11:15(A,B), and no others. UTC starts 07:00Z, 07:15Z, 09:00Z, 09:15Z. Service ends 07:30Z, 07:45Z, 09:30Z, 09:45Z; required ends 07:45Z, 08:00Z, 09:45Z, 10:00Z on Nov 2. |
| E2: no staff handoff              | Shop 09:00–11:00, A 09:00–10:00, B 10:00–11:00; duration 60, buffer 0.                                                                                                   | Only 09:00(A) and 10:00(B). 09:15/09:30/09:45 cannot combine A and B.                                                                                                                                                  |
| E3: grid and exact closing        | Shop/staff 09:07–10:00, duration 30, buffer 15.                                                                                                                          | Only 09:15 (required end 10:00); neither 09:07 nor 09:30. Duration 31 instead gives no starts.                                                                                                                         |
| E4: Saturday/Sunday and lookahead | Nov 7/8, shop/staff Sat 22:00–24:00 + Sun 00:00–02:00; duration 90, buffer 30; Sunday closure 00:30–01:00. Request Saturday.                                             | Starts Sat 22:00, 22:15, 22:30 only (20:00Z, 20:15Z, 20:30Z). Required ends Sun 00:00, 00:15, 00:30. A Sunday all-day closure instead leaves only Sat 22:00; a missing Sunday staff segment does the same.             |
| E5: strict lead and horizon       | All-day configured weeks; fixed clock 2026-11-02T07:00:00Z.                                                                                                              | Local 09:00 is excluded, next eligible grid is 09:15. Dec 2 is a valid selected date; Dec 3 is rejected. Moving clock to 06:59:59.999Z permits 09:00.                                                                  |

Also cover durations 5/720, buffers 0/60, maximum 780-minute lookahead,
one-minute intervals, same-person adjacency, split gaps, no assignments,
inactive/archived services/staff, reactivation and retained assignments, virtual
weeks and out-of-shop staff intent. Cover all overlap relations and exact touching,
including exceptions enclosing the whole range, starting before it or only
intersecting next-day buffer. Cancellation of one of two overlapping exceptions
must leave the other's effect; time off for B must never exclude A.

### DST vectors and provenance

These literal reference expectations derive from
[tzdb 2025c Lebanon rules](https://github.com/eggert/tz/blob/2025c/asia#L2612-L2642)
and the accepted [H5 vectors](OWNER_HOURS_AND_CLOSURES_CONTRACT.md#verified-example-provenance-and-later-acceptance-vectors).
They specify known-data behavior, not future government policy. Reconfirm the
actual implementation/runtime zone data before acceptance; do not silently change
expected values to make a mismatch pass.

| Vector                        | Independent expected result                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spring date 2026-03-29        | Local 00:00–00:59 has no occurrences. Local 00:30 must never become a 01:30 candidate. Day bounds are `[2026-03-28T22:00:00Z, 2026-03-29T21:00:00Z)`, 23 hours.                                            |
| Spring partial interval       | Shop/staff Sunday 00:30–01:30, duration 30, buffer 0: only local 01:00, UTC start Mar 28 22:00Z and end 22:30Z. No phantom 00:30 start.                                                                    |
| Fold date 2026-10-24          | Local 23:30 occurs at 20:30Z (+03) and 21:30Z (+02), both on Oct 24. This fold is not Oct 25 01:30. Day bounds `[Oct 23 21:00Z, Oct 24 22:00Z)` span 25 hours.                                             |
| Fold separated segments       | Shop/staff Saturday 23:15–23:45 maps to `[20:15Z,20:45Z)` and `[21:15Z,21:45Z)`. Duration 15/buffer 0 yields starts 20:15Z, 20:30Z, 21:15Z, 21:30Z. Duration 45 yields none. Never fill `[20:45Z,21:15Z)`. |
| Fold exception occurrence     | For those segments, stored closure `[20:15Z,20:45Z)` removes only the first occurrence; duration 15 leaves 21:15Z and 21:30Z. An all-day Oct 24 closure removes both.                                      |
| Elapsed duration through fold | Fully covered Saturday 23:00–24:00: start 20:30Z, duration 60/buffer 0 ends 21:30Z. Both labels are local 23:30 but offsets differ; interval is positive.                                                  |
| Full-day grid size            | With full shop/staff coverage including next date, clock earlier and duration 5/buffer 0: spring date has 92, ordinary date 96, fold date 100 distinct UTC starts.                                         |

Run the same vectors in separate processes with `TZ=UTC`, `Asia/Beirut` and
`America/New_York`, plus database comparisons. Test year/week boundaries, both
fold endpoints, unsupported zone and deliberately mismatched conversion results.
Prove existing committed closure/time-off UTC/history facts survive changed or
unavailable presentation conversion. Historical dates belong in helper/fixture
tests; real browser/configuration acceptance uses dates valid against the actual
database clock. Do not add a production clock override or weaken existing commands.

### Authorization, work bounds, races and browser matrix

| Area                     | Required evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor/tenant denials     | Genuine owner A/B sessions; same owner with two shops; crossed service/staff/assignment IDs; anonymous, customer, manager/staff, admin-only, inactive/unaccepted owner, unverified/banned/deleted user, OTP/recovery, revoked session, expired JWT/non-null `not_after`, pending/rejected/suspended/deleted or inconsistent approved shop. All entrypoints deny independently with no foreign-target existence leak.                                                    |
| Entitlement/lifecycle    | Preview reads work for qualifying owners after expired/missing/malformed trial under A2; they grant no configuration write. Inactive/archive/assignment removal affects next preview; reactivation restores only genuinely qualifying current configuration. All original trial-write/replay rules regress unchanged.                                                                                                                                                   |
| Privacy                  | Exact nested response keys; no raw schedules/reasons/exception identifiers in success, errors, HTML, URLs, browser storage, telemetry or captured diagnostics. Direct table/column/join/view/helper/Realtime access remains denied for ordinary/public actors. Anonymous preview itself denies; this is not ISS-007's eventual positive public-slot test.                                                                                                               |
| Bounded work             | Exact 1,024/1,025-byte, 50/51-staff, 1,000/1,001-exception boundaries; selected-staff escape from all-staff cap; 92/96/100 grid cases; 1 MiB response guard and timeouts; large unrelated tenants and out-of-range history. Overflow never becomes empty/truncated success. Verify bounded retrieval, operation counts and execution cancellation, not just response size.                                                                                              |
| Snapshot races           | Independently synchronized reads against service duration/buffer/lifecycle, assignment, staff lifecycle, both weeks and exception create/correct/cancel commits. Each response corresponds to one possible committed state, never a hybrid. A paired service/week change in one fixture transaction must not produce an impossible combination. Prove changes before snapshot are seen, later changes may yield an old coherent result, and refresh sees the new state. |
| Authority timing         | Observe membership/shop/Auth revocation and real JWT/session expiry on both sides of the read authorization snapshot, without sleeps as proof. Subsequent requests deny; document the permitted already-authorized stale response. Narrow privileged `not_after`/unconfirmation fixtures around genuine sessions require the later task's explicit fixture authorization, exact restoration and unchanged-token assertions.                                             |
| No reservation/no writes | Repeated identical successful previews may both return the same starts. Verify no new/changed database rows, versions, histories, receipts, audit events or allocations. This demonstrates non-reservation, not successful booking concurrency.                                                                                                                                                                                                                         |
| Real browser             | Protected entry, explicit shop/service/staff/date selection, E1-like results, empty/error/over-limit states, expired entitlement disclosure, both DST occurrence labels, correct service/buffer ends, refresh and snapshot time. Rapid selector changes/out-of-order responses, navigation/reload/logout and second-shop switches never display old context. Genuine refresh-margin and independent-session behavior remain correct.                                    |
| Accessibility            | Keyboard and focus order, labels/error associations/status announcements, readable date/offset distinctions, English externalized copy, logical layout, contrast and no horizontal overflow at 320/390/wide widths. No misleading Book/Reserve or “available” UI claims.                                                                                                                                                                                                |
| Affected regressions     | Service edits/lifecycle/history; staff catalog/assignments/lifecycle; shop week/closure and staff week/time-off edits/replays; current owner read/refresh/session/dashboard behavior. Rerun approval/onboarding/account paths when shared inputs change. Preserve existing strict fields, raw-table denials, writer locks and history.                                                                                                                                  |

Before browser acceptance, enable safe first-failure route/status/context/DOM and
redacted screenshot diagnostics. Never capture private reason/token values to
explain an exclusion. Preserve original failures and unknown causes; later probes
or passes do not diagnose missing historical observations. Reuse prior evidence
only with an exact input/coverage map; changed shared inputs require affected runs.

For later implementation, run applicable repository formatting/lint/typecheck,
unit tests and production build, plus focused SQL/API/browser and concurrency
checks. For any schema/privilege/function migration, require seed-free reset,
ordered application/rollback checks, grants/RLS tests and freshly generated types
on a newly owned disposable target. Existing `test:integration`/`test:e2e` npm
aliases are absent; use the repository's guarded focused harness commands and
document them rather than claim nonexistent scripts passed. No runtime checks or
infrastructure operations are part of preparing this proposal.

### Issue and D4 disposition

| Gate          | What the first slice can establish                                                                                                | What remains open                                                                                                                                                                                                                                 |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ISS-005 / F06 | Read snapshot consistency and explicit non-reservation                                                                            | Transactional occupancy, empty-slot protection and genuine competing booking/resource tests. Never close it on preview tests.                                                                                                                     |
| ISS-006 / F15 | Executable recurring Beirut expansion, full-interval fitting, gap/fold output and cross-runtime round trips                       | Booking-time concrete selection/rechecks and broader scheduling acceptance. Proposal text closes nothing; later evidence narrows only named subcriteria.                                                                                          |
| ISS-007 / F05 | Owner-only exact computed projection and preserved raw scheduling denials                                                         | Positive anonymous computed-slot behavior and negative raw appointment/resource paths when those capabilities exist.                                                                                                                              |
| D4            | Approved H3/SS2 already define split overnight storage; A3 proposes exact cross-day calculation and separate UTC fold occurrences | Explicit A1 approval for restricted preview; duplicate add-on rejection/compatibility/duration policy, exclusive resource quantity/allocation and booking selection still need their own approvals/evidence. Pooled capacity remains a new model. |

Keep ISS-019 and wider F07/F12/F16 gates open. No availability proposal resolves
real geography, production, delegated powers, D2/D3/D5, retention or ISS-016–020.
Existing decisions/history and accepted configuration evidence stay intact.

## Recommended staged sequence

1. **Approve A1–A6 and their detailed rules.** Resolve any changed product limits
   explicitly; record only actual approvals under the next available DEC IDs.
2. **Implement the private one-date schedule-fit slice.** Specify the minimal
   protected database/computation boundary from the snapshot and projection
   invariants; implement bounded calendar logic, owner route/UI and focused
   acceptance. Derive migrations, object counts and grants from that design.
   Do not preselect table/RPC counts or store calculated candidates.
3. **Approve genuine booking inputs and operational eligibility.** Resolve public
   online flags, notice/horizon, customer/block identity, post-trial operational
   restrictions and D4 add-on/resource choices. Implement missing supported
   resource/add-on milestones first, or approve and enforce a narrower booking
   domain using authoritative data. Decide full occupancy/deposit transitions.
4. **Implement transactional booking and occupancy together with its preview
   rechecks.** Prove empty-slot and allocation races, then introduce truthful
   computed bookable-slot output, customer selection and shop appointment views
   under separate scope. Only appropriate evidence can narrow ISS-005/006/007.
5. **Complete the customer loop and release gates separately.** Public privacy,
   end-to-end customer-books/shop-sees acceptance, real geography, staging and
   production retain their own authorization and evidence requirements.

Product choices needing approval now are the restricted meaning, retained
post-trial computed read, single-date/Any-staff scope, midnight grid anchor,
strict-future zero lead, 30-day horizon and owner-visible work/result limits.
Inherited privacy, true overlap, tenant identity and transactional booking
requirements are settled, not optional alternatives. Physical object/signature
mapping, exact file/route names, pure interval representation, query plans,
indexes justified by measured work, and accessible presentation details are
routine implementation decisions within the approved invariants. Broader customer
policy and resources/add-ons remain unresolved; implementation convenience must
not silently decide them.

## Approval table

**All rows are unapproved.** Approval of this document alone should specify
whether it also invokes the implementation task below; drafting it grants no
runtime or infrastructure authorization.

| ID  | Recommended choice                                                                                                                                                              | Consequence / alternative                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| A1  | Private base-service **schedule-fit preview**, one day, selected/Any qualifying staff; resources/add-ons/occupancy explicitly unevaluated                                       | Useful preparation only. Otherwise implement missing resource/add-on prerequisites before full availability. |
| A2  | Existing verified live accepted-owner authority; allow computed reads after trial expiry/unavailable entitlement                                                                | No restored editing, billing or booking rights. Alternative: intact-trial-only computation.                  |
| A3  | Whole required interval, elapsed duration + trailing buffer, 15-minute midnight grid, strictly future starts, zero extra lead, 30-day horizon; exact Beirut sets/DST/week seams | Different notice/horizon/grid policy needs an explicit amendment; no staff handoff or gap bridging.          |
| A4  | Exact private projection, deterministic ordering, complete single-day response; 50 staff/1,000 exceptions/100 starts and bounded execution                                      | Oversized work fails explicitly; no pagination, truncation or new record quota.                              |
| A5  | One coherent read snapshot, no reservation, no freshness lease, current checks on refresh                                                                                       | Later writes/revocation can stale a response; transactional booking remains separate.                        |
| A6  | Independent UTC examples, DST/tenant/privacy/bounds/race/browser acceptance and affected regressions on newly owned fictional targets                                           | This proposal is documentation only; implementation authorization and future evidence are still required.    |

## Ready-to-use implementation task after approval

> Implement the explicitly approved A1–A6 and all detailed rules in
> `docs/development/AVAILABILITY_CONTRACT.md` as the private owner one-date
> schedule-fit preview. This task applies only after I approve those choices and
> invoke implementation. Read AGENTS.md and current mandatory sources. Record
> actual branch, latest HEAD and separate working-tree/index state again; do not
> assume the proposal's hash or clean state. Preserve unexpected/staged work and
> all historical evidence. Record only actual approvals using the next DEC IDs.
>
> Build the smallest complete protected owner flow for a same-shop active service,
> selected staff or null/Any qualifying staff, and one Beirut date. Reuse existing
> authority, identical-bearer reads, calendar/dependency pins and tenant contracts.
> Deliver bounded recurrence expansion/intersection/subtraction, elapsed service
> plus buffer containment for one staff member, separate fold occurrences and
> the exact schedule-fit-only output/errors. Enforce the approved lead/horizon,
> body/work/result limits and snapshot consistency without exposing raw inputs.
> Show the persistent unevaluated-appointments/resources/add-ons explanation,
> service/buffer ends, snapshot time and refresh; return no booking promise.
>
> Document the minimal physical read/computation/grant design and actual SQL
> signatures before implementing it; no table/RPC count is preapproved. Preserve
> all current migrations and command/history behavior. Add only necessary forward
> migrations, narrow grants/RLS and generated types if database changes are needed.
> No raw snapshot endpoint, application service role, Auth writes/locks, new
> dependency, settings store, cache service, job or reservation infrastructure.
>
> Complete A6's independent expected-result, DST, tenant/privacy, bounded-work,
> observed snapshot/authority race and real-browser matrix, affected regressions
> and applicable repository gates. This later invoked task authorizes fresh owned
> disposable local targets with fictional fixtures, including narrowly scoped
> privileged `not_after` and email-unconfirmation fixtures around genuine sessions,
> exact restoration and unchanged-token assertions. Keep application Auth writes,
> provider triggers and production test hooks prohibited. Use historical DST
> fixtures without weakening current future-only commands. Run reset/types/grant
> checks for migrations. Record fresh versus exactly mapped reused evidence.
>
> Begin runtime work with a fresh selected-engine ownership/port baseline;
> preserve persistent Maw3ady, ERP/MSP, stopped and unrelated resources. Capture
> safe diagnostics from the first browser run and retain failures/unknown causes.
> Finish ownership-verified cleanup and no owned preview running. If runtime is
> unavailable, complete useful offline work and report every missing gate without
> claiming acceptance or repairing shared infrastructure. Review the final diff
> for authority, privacy, timezone, snapshots, work bounds and scope; correct
> findings and rerun affected checks.
>
> Update necessary trackers and a dedicated acceptance report with commands,
> results, changed files, source hashes, failures/corrections, reuse and cleanup
> evidence. Keep broader ISS-005/006/007, ISS-019 and D4 criteria open unless their
> own separately scoped evidence is met. Do not implement customer/public
> availability, appointments/booking, resources/add-ons, billing/delegation or
> other exclusions. No dependency installation, shared infrastructure changes,
> staging, commits, pushes or deployment.
