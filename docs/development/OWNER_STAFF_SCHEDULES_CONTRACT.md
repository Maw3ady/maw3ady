# Private owner staff weekly working hours and time off

**2026-10-23: SS1-SS7 and all detailed rules approved as DEC-067–073;
the isolated private implementation is verified.**
[Acceptance evidence](OWNER_STAFF_SCHEDULES.md) preserves failures, source hashes,
component reuse, capture qualifications, cleanup and all remaining boundaries.
The original proposal did not prescribe migration, table, role or RPC counts.
The implementation mapping below is derived from the approved invariants.

Inspected baseline: clean `main`, empty index, full HEAD
`574d4b50ae3bb8efdf216736b2d160fd10022ed8`. Thirteen migrations and generated
types implement the accepted identity, onboarding, review, service, shop-hours
and staff-catalog foundations. At that checkpoint they did not implement staff
weekly schedules or time off. No unexpected changes were present. Existing source/evidence hashes
were captured read-only before this documentation work.

## Scope, dependencies and source reconciliation

This is private owner configuration for an existing shop-owned staff UUID.
It grants no account access and produces no available booking slots. Exclude
availability/recurrence expansion/slot endpoints, bookings, resources, add-ons,
delegation, invitations, uploads, billing, real geography adoption, production,
recurring leave, payroll, paid/unpaid leave classification and attendance.
Do not add notifications, leave approval workflows, special opening overrides,
timezone editing, account linking, provisioning/recovery or retention tooling.

The [readiness addendum](../reference/00_Development_Readiness_And_Conflict_Resolution.md)
and [DECISIONS.md](../../DECISIONS.md) govern. Accepted
[services](OWNER_SERVICE_MANAGEMENT_CONTRACT.md),
[shop hours/closures](OWNER_HOURS_AND_CLOSURES_CONTRACT.md) and
[staff catalog/assignments](OWNER_STAFF_CONTRACT.md) supply compatible patterns;
their approvals do not authorize the new schedule capability. Preserve their
payloads, versions, projections, entitlement and public-access restrictions.

| Source                                                                                                                                                                                                        | Conflict or prerequisite                                                                                                                                                                     | Approved resolution                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Logical staff hours/history/time off](../reference/Mawaedi_Schema_Complete.md#staff_hours)                                                                                                                   | Per-shift rows cannot distinguish an unknown day from an explicit non-working day; cascading references erase facts; time off has `is_paid` and no correction/cancellation/version contract. | Complete versioned week, explicit states, retained staff identity, versioned dated exceptions, no payroll fields or cascading history loss.                                                                                |
| [Legacy schedule RLS](../reference/03_RLS_Policies.md#staff_hours-staff_hours_history-staff_time_off)                                                                                                         | Public hours/time-off existence and broad shop-member/admin powers conflict with readiness privacy and current owner-only scope.                                                             | Close direct tables/helpers; narrow owner projections and commands. Neither existence nor reasons become public.                                                                                                           |
| [Staff history trigger](../reference/04_Database_Functions.md#staff-hours-history) and [security review F17](SCHEMA_SECURITY_REVIEW.md#f17--p2-history-examples-lose-distinct-shifts-and-billing-transitions) | Updating `effective_until` by weekday can close unrelated shifts. F17 proposed stable shift identities.                                                                                      | Stable staff/week identity plus immutable complete before/after week versions preserves every shift without exposed shift IDs. This approved alternative to per-shift identity does not permit copying the legacy trigger. |
| [Legacy business logic](../reference/08_Business_Logic.md#1-availability-calculation)                                                                                                                         | Host-local date/time operations and per-shift fitting snippets are not a complete DST/intersection specification.                                                                            | Named-zone wall-minute semantics and true half-open overlap. Document future intersection; implement no availability algorithm here.                                                                                       |
| [API calendar example](../reference/07_API_Reference.md), [forms](../reference/13_Forms_And_Validation.md)                                                                                                    | Broad calendar reasons and staff creation bundled with other capabilities exceed the accepted strict catalog payload.                                                                        | Separate private schedule forms/commands; retain existing rejection of hours/time-off fields by staff/service commands. No appointment calendar or extra generic CRUD API.                                                 |
| [Staff commands](../../supabase/migrations/20261023131321_owner_staff_commands.sql), [hours commands](../../supabase/migrations/20261022135407_owner_hours_commands.sql)                                      | Staff archive is terminal; writers share shop-first locks; concrete conversion and retained receipt patterns already exist.                                                                  | Serialize against these writers; retain archived reads/replay; do not alter catalog versions or introduce reverse locks/triggers.                                                                                          |
| [Calendar module](../../lib/owner-hours/calendar.ts), [read boundary](../../lib/owner-hours/read-identity.ts), [package manifest](../../package.json)                                                         | Calendar helpers, identical-bearer reads and exact date-fns 4.1.0/date-fns-tz 3.2.0 pins already exist.                                                                                      | Reuse narrow unchanged helpers where semantics match. No dependency addition is needed; do not copy a read path that performs hidden cookie refresh.                                                                       |

The slice can stand alone on the accepted foundations. Product approval was
received on 2026-10-23. Isolated runtime availability is an acceptance
prerequisite, not a reason to expand into booking, billing or host maintenance.
No fixed total-record quota or production anti-abuse guarantee is proposed.

### Approved implementation mapping

Two forward migrations separate storage/constraints from restricted commands.
Preserve all thirteen prior migrations. Five tables represent the two independently
versioned resources and their immutable histories plus one actor/request receipt
namespace: `public.staff_weekly_hours`, `public.staff_time_off`,
`maw3ady_private.staff_weekly_hours_history`,
`maw3ady_private.staff_time_off_history`, and
`maw3ady_private.staff_schedule_mutations`. Same-shop/staff/version foreign keys
bind history and receipts. Two restricted roles separate read and command grants;
neither gains Auth writes, account access or role inheritance.

The exact public SQL entrypoints are:

```sql
owner_staff_weekly_hours(shop_id uuid, staff_id uuid) returns jsonb
owner_staff_time_off(shop_id uuid, staff_id uuid, from_date text,
  through_date text, filter text default 'current', cursor jsonb default null,
  page_size integer default 25) returns jsonb
owner_staff_time_off_detail(shop_id uuid, staff_id uuid, time_off_id uuid) returns jsonb
mutate_owner_staff_schedule(input jsonb) returns jsonb
```

The single mutation entrypoint accepts only the strict four-operation union below;
this centralizes replay, lock ordering and authorization without generic CRUD.
Private helpers reuse unchanged identity, trial and calendar semantics through
explicit grants. Weekly normalization translates only the approved staff states;
shop-hours payloads and behavior remain unchanged.

## SS1: Authority and entitlement

Require the existing current, provider-validated, live password-backed identity
at server boundaries and independently in SQL: non-anonymous, non-deleted,
non-banned user; confirmed email; matching live user/session/JWT; unexpired JWT
and session `not_after` when non-null; positive password AMR and no recovery AMR.
Normal AAL1 and AAL2 owners qualify. OTP-only confirmation/recovery sessions need
separate password login; this does not decide future OAuth authority or add MFA.
User/app metadata, cookie claims and UI visibility confer no authority.

Every read, command and exact receipt recovery requires accepted active owner
membership in the selected shop, an undeleted active shop and consistent immutable
approval attribution: active outcome, matching `approved_at`/receipt time and
`approved_by`/reviewer. Bind staff and time-off targets to that shop and staff
through tenant-consistent references. Missing/foreign targets are indistinguishable.
An owner of two shops cannot use one shop's staff or time-off ID in the other.
Managers, staff account roles and admin-only actors get no access; an administrator
who independently owns the shop qualifies only through that ownership.

Staff profiles remain independent of Auth users and memberships. Configuring
hours, creating time off, deactivating or archiving a profile neither creates nor
revokes an account. No self-service staff access or identity matching is implied.

Reuse the exact original-trial predicate, not a new approximation. At the fresh
post-lock point `t`, require one clean `trialing` subscription with start equal to
shop creation, end exactly 720 elapsed hours later and `start <= t < end`.
Paid-period/grace/cancellation/suspension/refund timestamps and related reasons/
actors remain null, cancellation/refund flags false, as in service S2. No trial
restart, grace extension, paid-status inference, status rewrite or repair.
An intact original trial at/after end reports `trial_expired`; missing, inconsistent,
future or unsupported entitlement reports `entitlement_unavailable`. Expose both
trial dates only when their original start/end integrity holds; otherwise null.

| Current authority and target                                                      | Stored weekly/detail reads | Date-window time-off list               | New changes                      | Exact committed replay   |
| --------------------------------------------------------------------------------- | -------------------------- | --------------------------------------- | -------------------------------- | ------------------------ |
| Qualifying owner/shop; active or inactive non-archived staff; writable trial/zone | Allow                      | Allow                                   | Allow under SS2-SS7              | Allow                    |
| Same owner/shop; expired/unavailable entitlement                                  | Allow                      | Allow                                   | Deny all, including cancellation | Allow, no writes         |
| Same owner/shop; archived staff                                                   | Allow retained facts       | Allow                                   | Deny all under SS5               | Allow, no writes         |
| Same authority; unsupported zone/conversion unavailable                           | Allow stored facts         | Fail if range boundaries cannot resolve | Deny; no UTC fallback            | Allow without conversion |
| Invalid identity or missing qualifying owner/shop/tenant target                   | Deny                       | Deny                                    | Deny                             | Deny                     |

**Consequence requiring approval:** after trial expiry an owner cannot replace a
week, add/correct time off, remove a reason or cancel even a future mistaken period.
Late shop approval may leave no write window. Explain this before saving and in
read-only views. Reads and exact replay remain because they do not mutate state.
No safety-write override is proposed. Before future booking/publication, explicitly
review this operational restriction; private configuration alone opens neither.

Alternative: design a post-trial cancellation/emergency entitlement separately,
or defer schedules until operational billing rules exist. That widens authority
and requires its own lifecycle/audit policy; it is not part of this recommendation.

## SS2: Independent whole-week schedules

Recommend **independent manual staff weeks**, initially entirely unconfigured.
Do not automatically copy shop hours at staff creation, dynamically inherit them,
or add a copy-from-shop button in this slice. Every day is an explicit staff fact.
The existing staff create/activate commands continue to create no schedule rows.

Alternatives: an explicit one-time copy could seed an editable detached draft,
requiring source-version labeling, a complete preview and ordinary staff-week save;
dynamic inheritance would change effective staff hours when shop hours change,
requiring an inheritance mode, override/version rules and different historical
explanations. Neither alternative is implicitly approved. Independent weeks take
more setup but keep ownership, retry payloads and history clear.

One logical weekly aggregate belongs to one immutable `(shop_id, staff_id)`.
A never-saved week reads as `version: 0`, seven unconfigured days and
`updated_at: null`; GET inserts nothing. First actual change saves version 1.
Persisted versions are integers 1-2147483647. Replace all seven days atomically,
with exact expected version; there is no independent day/shift patch or shift ID.

Canonical `days` is exactly seven objects in order 0 Sunday through 6 Saturday.
Each object has exactly `weekday`, `state`, `intervals`:

- `weekday` is a JSON integer 0-6; reject omitted/repeated/reordered identities.
- `state` is `unconfigured | non_working | working`. Unknown is not an assertion
  of absence. The first two require `intervals: []`; working requires 1-3 intervals.
- Each interval has exactly `start`, `end`, canonical `HH:mm`. Start is
  `00:00`-`23:59`; end `00:01`-`24:00`. End-only `24:00` means the next local date
  boundary. Require integer local minutes `0 <= start < end <= 1440`.
- Reject seconds, fractional minutes, offsets, suffixes, whitespace and coercion.
  No 15-minute grid: one-minute and full-day `[00:00,24:00)` intervals are valid.
- Accept at most three input intervals per day. Sort by `(start,end)`, reject
  duplicates/strict overlaps, then merge exact adjacency within that day. Preserve
  gaps; do not merge across days. Compare/hash the canonical result. Four adjacent
  input intervals still fail the input cap even if merging would reduce them.

An unsplit `22:00`-`02:00` interval fails. Enter Sunday `[22:00,24:00)` and Monday
`[00:00,02:00)` explicitly. Saturday-to-Sunday uses day 6 and day 0 in the same
weekly aggregate. A non-working/unconfigured day cannot receive hidden spillover.
Equal endpoints never mean 24 hours. Recommend separate day controls, without an
overnight shortcut; any later shortcut needs a complete two-day preview/confirmation.

Owners may return a previously configured day to unconfigured, with a warning
that a declared schedule is being removed. A saved week never resets its version
to zero. A normalized same-state save is a no-op error, with no receipt/history.
The committed replacement becomes current immediately; no effective-from input,
future recurring versions, seasonal templates or date-specific working overrides.
History records prior configuration, not actual attendance or a retroactive shift.

The limit, vocabulary and absence of inheritance are new product choices. Reuse
shop-hours minute/canonicalization rules with explicit typed state mapping, without
allowing staff states in existing shop-hours payloads or changing H3 behavior.

## SS3: Interaction with shop hours

Retain valid staff intervals **even outside shop hours**, while the shop week is
closed/unconfigured, or with no current eligible service assignment. Do not reject,
clip, copy, activate or rewrite them in response to shop/service changes. The
form explains that shop opening restrictions still limit future availability and
links to the existing owner shop-hours view. No intersection preview or slot query
is introduced by this slice.

For a future separately approved availability engine, interpret both weekly sets
on the requested Beirut date, intersect staff working instants with shop opening
instants, then subtract the union of shop closures and that staff's time off.
Unconfigured/non-working staff days and unconfigured/closed shop days yield no
eligible working instants. Staff/time-off records cannot open a closed shop.
Shop closures affect every staff member; time off affects only its staff UUID.
Other future eligibility, booking-duration/conflict and entitlement rules still
apply; even a nonempty intersection is not a promised slot or reservation.

All subtraction uses half-open UTC overlap:
`existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`.
For Sunday 22:00-Monday 02:00, Monday all-day time off removes only Monday's
00:00-02:00 segment; Sunday's segment remains. A shop closure on Monday removes
that segment for everyone, regardless of which UI day originally described it.
Touching endpoints do not overlap. These are semantic requirements for later
availability, not an implementation of expansion or subtraction now.

Later shop-hour narrowing/widening changes the future intersection automatically,
but not any stored staff week, version, history, time-off fact or receipt. Likewise
staff changes do not rewrite shop hours/closures or service assignments. Show the
independence clearly so widening shop hours is not mistaken for staff approval.

Alternative: reject staff intervals outside the current shop week. This makes
preparation harder and requires a policy for later shop edits that invalidate
staff hours. Automatic clipping would destroy intent and generate hidden changes;
it is not recommended. Stronger cross-aggregate scheduling rules belong to future
booking design, with explicit approvals and transactional checks.

## SS4: Future-only dated time off

Recommend stable, versioned, staff-specific subtractive periods. Time off is not
a shop closure, leave approval, payroll event, staff `on_leave` status or attendance
record. It neither changes weekly configuration nor deactivates the profile.
The bounds intentionally match shop closures to reuse verified conversion rules;
they are new staff-schedule choices requiring approval.

`fields` is a strict discriminated union. All named keys are required; optional
reason means nullable/blank, not an extra authority or a required explanation:

- All-day: `{kind: 'all_day', start_date: 'YYYY-MM-DD', end_date: 'YYYY-MM-DD', reason}`.
  Selected dates are inclusive; derive exclusive UTC end from the first instant
  of the day after `end_date`, using calendar arithmetic.
- Timed: `{kind: 'timed', start_local: 'YYYY-MM-DDTHH:mm', end_local: 'YYYY-MM-DDTHH:mm', start_offset, end_offset, reason}`.
  End is exclusive. Offsets are canonical `+HH:MM` or `-HH:MM`, within +/-14:00
  (14 requires minutes 00), independently validated against Beirut at each endpoint.
  No seconds, `Z`, offset suffix in wall strings or `24:00`; midnight uses the next
  explicit date and `00:00`. A fold requires the SS6 occurrence choice.

Dates must be real Gregorian dates in 2000-2099, without rollover. Only a derived
all-day exclusive end may be 2100-01-01. At the fresh authorization point `t`:

| Operation/bound       | Recommendation                                                                                                                                                                                      |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All-day creation      | 1-31 inclusive dates; first resolved instant strictly greater than `t`. Full-day today is unavailable once its day has begun; a valid future timed period can cover the remainder.                  |
| Timed creation        | Positive elapsed duration 1 minute-168 hours inclusive; cross-midnight/multi-day explicit dates allowed. UTC order/duration decide validity, including equal or reversed wall labels across a fold. |
| Planning horizon      | Every explicitly selected start/end local date is at most local today + 366 calendar days. Start must still be strictly future. Derived all-day next-date end may be one day beyond that horizon.   |
| Correction            | Existing uncancelled `starts_at > t` and replacement `starts_at > t`; same new-period bounds. Full union replacement may change kind/reason, preserving identity.                                   |
| Cancellation          | Existing uncancelled `starts_at > t`; explicit confirmation, versioned actor/time, terminal cancellation without deletion/restoration. No additional cancellation-reason field.                     |
| Started/past/equality | Deny new correction, cancellation, reason-only edit and truncation, including exactly at start. Retain facts; exact committed replay is still recoverable under SS1/SS7.                            |

Cancellation checks the stored start and does not reconvert the old period or
require it still falls within a new planning horizon. It still requires current
trial/zone/lifecycle eligibility. Crossing start after authorization has the SS7
limitation; no commit-time cutoff guarantee is claimed.

A period may fall beyond the trial end: entitlement is checked when authorizing
the write, not promised for the period's future dates. Do not truncate it to the
trial or imply the owner will later be able to cancel it after expiry.

Allow distinct overlapping/adjacent records; their future effect is a union.
Canceling one leaves the others in force. Reject identical UTC start/end for
another uncancelled record of the **same shop and staff**, regardless of kind or
reason. Different staff may have identical periods, as may a shop closure and
staff time off. Cancellation releases only this duplicate restriction; it never
deletes identity/history. Correction excludes its own ID from the duplicate check.
Allow periods outside current staff/shop hours or on unconfigured days; later
weekly edits must not silently discard the time-off restriction. No automatic merge.

Reason is null or plain single-line text: trim outer ASCII spaces, empty becomes
null, at most 200 Unicode code points; reject U+0000-001F/U+007F-009F. Preserve case,
internal spacing and other Unicode; no HTML/Markdown interpretation or implicit
Unicode normalization. It appears only in authorized detail and protected history,
never list, receipt, general audit values, URLs, telemetry, notifications or logs.

Alternatives: longer bounds or started-period cancellation may be useful for
operational leave management, but need explicit historical/effective-time rules.
Backdating and retroactive deletion obscure what was authorized. Defer those
capabilities; this slice records planned future exceptions only.

## SS5: Staff lifecycle and retained identity

| Staff state            | Proposed schedule/time-off behavior                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Inactive, not archived | Permit configuration and future time off under SS1/SS4. No assignment or activation prerequisite. Saving never activates staff.                                             |
| Active, not archived   | Same mutation rules. Configuration does not promise service eligibility or booking availability.                                                                            |
| Deactivated            | Retain every week/period/history/receipt unchanged; still permit trial-authorized configuration. No automatic cancellation or version bump.                                 |
| Reactivated            | Retained week and uncancelled periods apply according to their dates in a future engine. They are not reset or extended; an unconfigured week stays unconfigured.           |
| Archived               | All new week/time-off writes denied, including cancellation and reason changes. Authorized retained reads and exact committed replay remain; no restoration or hard delete. |

Archive terminally removes the profile from future eligibility, so cleanup writes
to its schedules have no operational benefit in this bounded slice. Retaining
them preserves what was planned. Existing staff archive remains a catalog event;
it does not manufacture week/time-off cancellations, versions or history events.
Recommend no changes to the accepted archive payload or its current transaction.
Use compatible locks and restrictive references instead of cross-aggregate triggers.
The later archive confirmation should explain that retained schedules/time off
become read-only; this adds disclosure, not an archive override or cascading write.

The alternative is a separately approved exception for future time-off cancellation
after archive. That would expand terminal-state powers and complicate history while
the staff remains ineligible; it is not recommended. A same-named replacement
profile has a new UUID and no inherited schedule, period, account or receipt.

## SS6: Beirut calendar and concrete instants

Keep the existing `shops.timezone = Asia/Beirut` constraint. Weekly values are
recurring wall minutes, never permanently converted to UTC or fixed +02/+03.
Their future interpretation matches shop-hours H5: nonexistent spring-gap minutes
contribute no real instants; both occurrences of included fold minutes belong to
the working set. A repeated-hour subinterval can yield separated UTC segments,
not one long interval spanning excluded minutes. A full local day covers all its
actual instants. This specifies future interpretation, not recurrence expansion.

Concrete timed time off requires each supplied offset to produce a candidate UTC
instant that round-trips to the exact submitted date/hour/minute and actual offset
in PostgreSQL's named zone. Reject gaps and wrong offsets. For a fold, show both
occurrences with offset/UTC previews and require explicit selection with no default.
Derive the sole offset for ordinary times. Validate endpoints independently and
compare actual UTC duration/order; equal wall labels can describe a positive fold
interval. Plain casts or a library's default ambiguous-time choice are insufficient;
[PostgreSQL documents their implicit gap/fold resolution](https://www.postgresql.org/docs/17/datetime-invalid-input.html).

For all-day periods use the earliest actual instant whose local date is the
selected date: first real time if midnight is skipped, first occurrence if midnight
repeats. Apply the same rule to the day after the inclusive last date. Never add
24 elapsed hours to derive the next boundary. Reject a wholly nonexistent date.
Reuse the accepted bounded Beirut calendar resolver rather than claiming a generic
worldwide algorithm. All-day spans can contain 23/25-hour dates.

Store immutable local intent, validated UTC bounds, named timezone, actual resolved
endpoint offsets and resolution version (initially 1) in current/history facts.
Timed selectors must equal validated actual offsets. UTC/actor/time/resolution
fields are database-owned, not editable command arguments. A tzdata update does
not reinterpret committed periods, rewrite receipts or repair historical facts.
Any future reinterpretation needs a separate reconciliation policy.

Use the existing date-fns/date-fns-tz pins for strict calendar arithmetic and
explicit-zone UI conversion/formatting; database round trips remain authoritative.
No host/browser-local getters, automatic UTC fallback or dependency change.
Unsupported zone or unavailable conversion denies new writes; known owned weekly/
detail stored facts and exact replay remain readable. A list whose requested
calendar boundaries cannot resolve returns `timezone_unavailable`, without widening
the range or silently changing its filter. Show stored intent/UTC if presentation
conversion fails; never override returned all-day facts with browser calculations.

Later acceptance must record actual Node/ICU/tzdb and disposable PostgreSQL image/
zone-data provenance and compare the shared vectors. Package pins do not freeze
timezone data. Historical H5 gap/fold/23/25-hour vectors remain helper/fixture tests;
genuine future-only mutations use dates valid relative to the actual database clock
and verified runtime zone data. Do not weaken the future rule to reuse old dates.
Disagreement blocks affected conversion acceptance; it does not authorize a shared
platform update. Broader ISS-006/D4 and booking-time DST choices remain open.

## SS7: Strict boundaries, consistency and protected forms

### Logical input contracts

These logical operation names do not fix RPC allocation or a new REST surface.
After approval, document the minimal restricted SQL signatures implementing the
same inputs/results, before writing migrations. Every object is strict at every
depth in server Zod and SQL; reject mixed/unknown/protected fields atomically.

All selectors/request IDs are canonical lowercase UUIDs; uppercase input may
normalize to lowercase, without whitespace or coercion. Versions are JSON integers,
weekly expected 0-2147483647 and time-off expected 1-2147483647. No supplied actor,
staff/catalog state/version, shop/timezone edit, service set, UTC timestamps,
resolution metadata, audit fields, paid-leave flags or publication/booking data.

| Logical read    | Exact input keys                                                                    |
| --------------- | ----------------------------------------------------------------------------------- |
| Weekly read     | `shop_id`, `staff_id`                                                               |
| Time-off list   | `shop_id`, `staff_id`, `from_date`, `through_date`, `filter`, `cursor`, `page_size` |
| Time-off detail | `shop_id`, `staff_id`, `time_off_id`                                                |

List requires both inclusive local dates, 1-366 calendar dates within the supported
domain, including historical ranges; the write horizon does not limit reads.
Optional filter defaults to `current`, meaning uncancelled including past periods;
other values are `cancelled | all`. Optional page size defaults to 25, integer 1-50.
Optional cursor defaults to null; otherwise exactly `{starts_at, time_off_id}`,
with a strict ISO UTC `Z` instant and UUID. Instants include seconds and at most
six fractional digits, with real date/time validation; no local or offset cursor.
Defaults apply only to omitted optional fields; other explicit nulls fail.

Tenant/staff authorization precedes selection. Match half-open overlap against
the resolved range boundaries and sort `(starts_at, time_off_id)` ascending.
Return a cursor only when another row exists. A cursor grants no authority or
cross-target lookup. Reset it when staff/shop/range/filter changes. Corrected
starts can move between pages: this is a current view, not a snapshot. No global
counts, reason search, export or all-staff calendar endpoint. UI default range is
local today through today + 30 calendar days within the supported date domain;
stored detail access does not depend on that range.

Every mutation has required common keys `operation`, `request_id`, `shop_id`,
`staff_id`, and exactly the additional keys below. No multi-staff/bulk command.

| Operation          | Additional required keys                                      |
| ------------------ | ------------------------------------------------------------- |
| `replace_week`     | `expected_version`, complete canonicalizable `days` under SS2 |
| `create_time_off`  | `fields` under SS4; server derives new identity/version       |
| `correct_time_off` | `time_off_id`, `expected_version`, full `fields` under SS4    |
| `cancel_time_off`  | `time_off_id`, `expected_version`; no `fields`                |

Normalization checks shape, calendar validity and canonical strings independently
of the current clock/tzdata. New-write conversion/horizon rules run only after the
authorized exact-replay check. Unknown top-level RPC arguments may be rejected by
PostgREST's signature error before entry; require no write, not a fabricated custom
status. Server Actions return typed state, not a promise that action transport
status equals the database RPC status.

### Exact read and receipt projections

Return only these keys; do not serialize rows with `SELECT *` or whole-row JSON.
Every read envelope contains current authorized context for the selected staff.

| Projection                          | Exact keys and meanings                                                                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context                             | `shop_id`, `shop_name`, `timezone`, `timezone_status`, `staff`, `access`                                                                           |
| Staff context                       | `staff_id`, `name`, `version`, `is_active`, `archived_at`. This version is the existing catalog version, not a schedule mutation token.            |
| Access                              | `can_write`, `reason`, `trial_started_at`, `trial_ends_at`, `evaluated_at`                                                                         |
| Weekly value                        | `version`, `days` under SS2, `updated_at` (null for virtual version 0)                                                                             |
| Weekly envelope                     | `context`, `weekly_hours`                                                                                                                          |
| Time-off list item                  | `time_off_id`, `version`, `kind`, `period`, `timezone`, `starts_at`, `ends_at`, `status`                                                           |
| Period                              | All-day: `start_date`, `end_date`; timed: `start_local`, `end_local`, `start_offset`, `end_offset`. No reason.                                     |
| List envelope                       | `context`, `items`, `next_cursor`                                                                                                                  |
| Time-off detail                     | List-item keys plus `reason`, `created_at`, `updated_at`, `cancelled_at`                                                                           |
| Detail envelope                     | `context`, `time_off`                                                                                                                              |
| Immutable mutation receipt response | `shop_id`, `staff_id`, `resource_kind` (`weekly` or `time_off`), `time_off_id` (null for weekly), `operation`, `version`, `changed_at`, `replayed` |

UUIDs are canonical strings, booleans booleans, versions bounded integers, and
instants strict UTC `Z`. Context zone is `Asia/Beirut` or null if inconsistent;
`timezone_status` is `supported | unavailable`. Stored time-off zone remains its
recorded value. Archive/cancellation timestamps and unavailable trial dates are
nullable. `status` is `scheduled | cancelled`; scheduled means not cancelled,
not necessarily future. Derive past/in-progress/future display from stored bounds
and `evaluated_at`, without a job rewriting state.

Access reason precedence is `timezone_unavailable`, then the existing trial result
(`trial_expired | entitlement_unavailable` when not writable), then `staff_archived`,
otherwise `trial_available`. `can_write` is true only for supported zone, writable
trial and non-archived staff, regardless of activity. It is base eligibility, not
permission to alter a started/cancelled period; those SS4 restrictions still apply.
Staff lifecycle is separately visible even when another reason takes precedence.
Exact receipt recovery does not depend on this new-write flag.

Exclude Auth/member/admin IDs, account contacts, assignments, billing fields,
request keys, hashes, internal receipt IDs, history/audit actors and raw provider
data. Receipt `replayed` is response metadata; never mutate a stored receipt to
mark it replayed. No history listing or public schedule/exception-existence API.

### Version boundaries, exact replay and history

Keep the accepted staff catalog/assignment aggregate version unchanged. One staff
week has its own version; each time-off identity has its own version starting at 1.
They do not bump each other or the shop week. A rename/assignment edit does not
make a schedule version stale; lifecycle is rechecked under the staff lock.
No `expected_staff_version` argument. This deliberate separation avoids conflicts
between unrelated edits without weakening archive/tenant checks. Same-week edits
on different days still conflict as complete replacements. Different time-off
records can both succeed, subject to duplicate bounds and shared serialization.

Use a separate actor/request namespace, proposed `maw3ady.staff_schedules:`, across
all schedule operations, staff and shops. Scope by database-derived actor plus
request UUID. Hash normalized operation, shop/staff/target IDs, expected version,
full local-intent payload and normalization version 1. Do not hash newly resolved
UTC, current tzdata, catalog version or present entitlement into request identity.
Retain an internal immutable receipt UUID as in the accepted staff design.

After locks and fresh current authority, authorize the requested shop/staff/target
before consulting the actor's key. Exact committed replay returns only the original
receipt and makes no writes, before new zone/conversion, entitlement, archive,
version, cancellation/start cutoff, horizon, duplicate or no-op checks. It survives
later correction/cancellation, staff archive, period start/past, trial expiry,
missing subscription and conversion unavailability. Current authority must still
hold; another actor or revoked identity cannot recover it. A changed payload with
the same actor/key returns `schedule_key_reused` without revealing the old target.
Refetch current detail/week after recovery; the receipt is not current editable state.

For a new key, check zone availability, trial entitlement, staff archive, expected
aggregate version, time-off cancellation/start cutoff where relevant, then valid
new bounds/duplicates, normalized no-op and version capacity. Creates have no
expected version. Sample one authorization time for trial/horizon/start comparisons.
At maximum version, a real change fails atomically; a no-op remains a no-op error.
No-op/stale/error requests reserve no key. New-key cancellation of a cancelled
period fails; only its original exact key can recover success. Lost transport or
timeout means unknown outcome, not proof of rollback; preserve the original request.

Every actual change atomically writes current state, one immutable receipt, one
append-only audit event and one complete before/after history event with a single
database change stamp. Weekly history includes all seven days, versions, timezone,
tenant/staff identity and derived actor; first save includes the virtual version-0
before-image. Time-off history includes local/UTC/resolution/reason/cancellation
facts; creation has a null before-image. Unique aggregate/version references and
tenant-consistent FKs protect every current/history/receipt association. No mutable
effective-until fields, destructive cascades, purge or best-effort audit. Reason-only
correction is a real historical change if permitted; replay/no-op adds no event.

Proposed audit vocabulary: `staff.hours_replaced`, `staff.time_off_created`,
`staff.time_off_corrected`, `staff.time_off_cancelled`. Retain existing
`entity_type = shop`, `entity_id = shop_id`, derived user actor and null admin actor.
Details contain exactly `{staff_id, resource_kind, time_off_id, request_id,
before_version, after_version, changed_fields}`. Weekly changed fields are `days`;
time-off creation/correction uses sorted actually changed union-field names and
`status` when applicable; cancellation uses `status`. Before-version is 0 for first
week and null for time-off creation. Never put reasons/field values into general
audit details. All old/new values belong in restricted history. Retention here
means no deletion capability, not an approved production legal retention policy.

### Locks, authorization timing and database privacy

Use READ COMMITTED only and the existing five-second lock timeout. Acquire in order:
derived actor/request transaction advisory lock, selected shop, caller membership,
subscription if present, same-shop staff, then existing weekly aggregate or target
time-off record. One request addresses one shop/staff/aggregate. Shared shop/staff
guards serialize first insertion and duplicate-period checks; do not claim a lock
on an absent row. Preserve a database uniqueness backstop for uncancelled exact
duplicate UTC periods under the same shop/staff. Do not lock foreign targets.

There is no need to lock services, assignments or shop-hour rows to validate an
independent staff schedule. Existing service/hours/staff writers take the same
shop guard first. Do not introduce a reverse staff-to-shop path, a second actor
lock after business locks or provider triggers. All future participating writers
must honor the shared protocol; same-shop throughput is intentionally serialized.
No general multi-shop transaction is introduced.

After **every lock wait**, a genuinely new SQL statement obtains current live
identity, membership, approval/shop and entitlement facts. Sample database time
once there for trial/horizon/start comparisons; do not reuse a pre-lock predicate,
transaction-start clock or retained stronger-isolation snapshot. A VOLATILE label
alone is not proof. [PostgreSQL READ COMMITTED documentation](https://www.postgresql.org/docs/17/transaction-iso.html)
explains statement snapshots; actual post-wait behavior needs observed acceptance.
Do not filter archived staff/cancelled periods out of the lock/read path required
for exact recovery; reject their new mutations after the replay check.

Earlier committed revocation denies. Later Auth revocation, JWT/session/trial
expiry or crossing a time-off start cutoff may coexist with the already-authorized
commit. Locked business-row changes serialize until commit. There is **no
commit-time cancellation guarantee**. The subsequent request applies current
rules; the change stamp is not proof of a stronger authorization point.
Application commands neither lock nor write Auth rows. No entitlement override,
production test hook or provider trigger is proposed.

Enable and force RLS on every new current/history/receipt table at creation, with
explicit revoked direct/default privileges, including ordinary service-role table
access. Restricted non-login, non-inheriting, non-bypass function owners get
only required column/lock/insert/update privileges and empty `search_path`.
Grant ordinary authenticated users only the approved callable surface; anonymous
users get none. Deny direct tables, history, receipts, helper execution and schema
creation. [Supabase API security guidance](https://supabase.com/docs/guides/api/securing-your-api)
distinguishes object grants from row policies; verify both rather than relying on
platform defaults. Reuse caller-only identity/trial and pure calendar helpers
through narrowly scoped grants, never broad Auth access or existing command-role
inheritance. Preserve all thirteen prior migrations and generate types only from
the later reconstructed disposable database.

### Errors and protected owner experience

| Logical error                                                                                 | RPC status | Meaning                                                                             |
| --------------------------------------------------------------------------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| `invalid_staff_schedule_request`                                                              | 400        | Invalid strict shape/type/date/limit, or new-period future/horizon/duration bound   |
| `invalid_local_time`                                                                          | 400        | Timed gap or offset/zone round-trip mismatch                                        |
| `not_authorized`                                                                              | 403        | Current verified live password identity absent                                      |
| `staff_schedule_unavailable`                                                                  | 404        | Missing/foreign/ineligible shop, staff or time-off target; no existence detail      |
| `trial_expired`                                                                               | 403        | New write after intact original trial ends                                          |
| `entitlement_unavailable`, `timezone_unavailable`                                             | 503        | New-write prerequisite unavailable; retained read/replay exceptions above apply     |
| `staff_archived`                                                                              | 409        | New mutation on terminal staff                                                      |
| `schedule_changed`, `schedule_key_reused`, `schedule_unchanged`, `schedule_version_exhausted` | 409        | Stale aggregate version, changed key payload, no-op, exhausted version respectively |
| `time_off_duplicate`, `time_off_cancelled`, `time_off_started`                                | 409        | Exact active duplicate, terminal cancellation, existing start reached respectively  |
| `temporarily_unavailable`                                                                     | 503        | Bounded lock timeout, unsupported isolation, internal projection/transaction fault  |

Use existing sanitized PT SQLSTATE/HTTP conventions. Do not expose SQL/provider
details, hidden target IDs or error counts. Shape validation precedes business
lookup; authority/replay precede new-write failures in the stated order.

Recommend protected routes beneath the existing staff detail:
`/dashboard/staff/[id]/hours?shop=<uuid>`, `/time-off?shop=<uuid>`,
`/time-off/new?shop=<uuid>` and `/time-off/[timeOffId]?shop=<uuid>`, with the latter
three sharing the `/dashboard/staff/[id]` prefix. Require explicit matching shop
and staff selection; reuse the authorized staff catalog, no first-item fallback.
Known archived staff have read-only pages. Inactive staff may configure during
the trial, with a clear inactive notice. Render GET without business writes.

Reuse identical provider-verified bearer reads, middleware-owned cookie refresh,
private/no-store caching, server-only clients, CSRF/Origin enforcement and strict
Server Actions. No browser Supabase client, RLS bypass or generic full dashboard
grant. Existing staff/service create/update forms keep rejecting schedules.

Forms distinguish unknown/non-working/working days; preview adjacency normalization
and complete replacements, preserve drafts on validation/version conflicts and
show the independent shop-hours limit. Time-off forms show inclusive all-day dates,
exclusive timed end, fold occurrence choice, expiry/start/archive restrictions and
private optional reason. Require terminal cancellation confirmation. Use externalized
English strings, labels, keyboard/focus/error/status behavior and 320/390/wide layout.

Freeze request UUID, normalized payload and expected version in component memory
after an unknown transport outcome. Offer exact retry even if new-write controls
become disabled, including after expiry/archive/start, subject to current authority.
Do not rotate the key, edit a frozen payload, silently merge stale drafts or display
historical receipt state as current. Warn on route, staff/shop switch, history and
reload draft/retry loss; reset state on target changes. No Web Storage, URLs,
telemetry or logs containing reasons, schedules, mutation payloads or session data.
Reload can lose the key and its deduplication guarantee; durable recovery is deferred.

## Focused acceptance after explicit approval

This section is the required implementation matrix, **not acceptance results**.
Map every implemented logical operation and every status/permission projection to
positive and negative cases. New staff-schedule behavior requires fresh evidence.

| Area                            | Required evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reconstruction/security         | Seed-free reset of all thirteen baseline migrations plus forward additions; per-migration rollback faults, applied-once tracking, generated type parity, role/column/default EXECUTE/search-path/RLS checks and advisors. Direct anonymous/authenticated/service-role access to raw schedules, reasons, history, receipts and internal helpers denied. Privileged invalid fixtures prove same-shop/staff FKs and immutable history/receipt constraints independently of RLS.                                                                                      |
| Authority/identity              | Genuine confirmed password AAL1/AAL2 owners and independent sessions; foreign owner, two-shop mixed IDs, admin-only/manager/staff/unaccepted/inactive membership, metadata spoof, unverified/banned/deleted user, OTP-only/recovery, revoked/expired session and inconsistent shop approval denials. Pending/rejected/suspended/deleted shops deny all; missing and foreign targets have identical results. Staff configuration creates no Auth user, membership, invitation or delegated access.                                                                 |
| Weekly state/validation         | No-write virtual version 0; exactly seven ordered weekdays, unknown versus non-working, 1/3/4 intervals, minute/full-day/24:00 endpoints, duplicate/overlap rejection, adjacency normalization and no-op, explicit overnight and Saturday/Sunday seam, returning to unconfigured without version reset. Strict unknown/protected/mixed fields, no primitive coercion; equivalent Unicode/reason normalization in SQL and server helpers.                                                                                                                          |
| Independence/shop interaction   | No automatic copy or inheritance; accept outside-shop, closed/unconfigured-shop and no-assignment staff hours. Shop-week/closure/service edits leave staff schedule state/history/versions/receipts byte-equivalent. Staff changes leave those aggregates and catalog version unchanged. No public computed intersection or slot surface appears. Documented future intersection examples are not called availability acceptance.                                                                                                                                 |
| Time-off semantics              | All-day inclusive versus timed exclusive endpoints; valid future dates, 1/31/32 days, 1-minute/168-hour limits, 366-day planning edge, invalid calendar dates; periods beyond trial end; equal UTC duplicate across kinds/reasons versus allowed overlap/adjacency; same bounds for different staff and shop closures allowed. Correct kind/reason, independent cancellation, exact start equality/started/past denial, no restore/delete/backdating, outside-hours retention.                                                                                    |
| Calendar/DST                    | Actual runtime zone provenance; SQL/application agreement, gaps rejected, both fold selections and forged offsets, equal/reversed wall labels with valid/invalid UTC order, earliest-real-day boundaries, 23/25-hour dates, 2100 derived-end boundary and process-TZ invariance in child processes. Historical vectors use helpers/authorized fixtures; future-only mutations use real future dates. Stored facts/replay survive conversion failure, while new writes and unresolved date-window reads fail closed.                                               |
| Lifecycle/version scopes        | Inactive configuration, deactivation/reactivation retaining dates without fictitious history, archive preserving all records and denying every new schedule/time-off operation. Archived reads/replay work. Same-named new profile inherits nothing. Separate catalog/week/time-off versions; same-week different-day conflicts; real version exhaustion, no-op before capacity, complete before/after chains including virtual first week and reason changes.                                                                                                    |
| Entitlement/recovery            | Original trial start/end, malformed/missing/unsupported entitlement and late approval. All new operations including cancel deny after expiry; authorized weekly/list/detail and exact replay remain. Matching replay after later edits/cancellation/start/archive/expiry/unavailable entitlement/zone returns original receipt with complete no-write equality. Changed payload/actor/hidden target or revoked authority denies without disclosure.                                                                                                               |
| Concurrency/rollback            | Observed same-key first-week/create races commit once; distinct-key same-version week/correct/cancel races have one valid winner; exact duplicate-period races reject one. Different aggregate writes may both serialize successfully. Staff archive/deactivate/reactivate versus week/time-off writes in both orders; shop-hours/service writes interleaving without rewrite/deadlock. Fault current state, receipt, audit and each full-history stage: preserve every aggregate and prior event atomically, including deletions/replacements.                   |
| Authorization barriers          | Independently observed waits and database times for membership/shop/trial changes, genuine session removal, non-null `not_after`, email unconfirmation, real JWT/trial expiry and time-off start crossing before/after the authorization point. Prove the documented later-Auth/time limitation and held business-row serialization, then subsequent denial/exact recovery where allowed. Lock timeout and unsupported isolation fail closed. Fixed sleeps or VOLATILE declarations are not substitute evidence.                                                  |
| Browser/forms                   | Real whole-week replace and time-off create/read/correct/cancel, explicit shop/staff isolation, inactive/archive/expiry/started views, no GET writes, field errors/normalization/fold choice, CSRF/Origin/no-store. Version-conflict draft retention, committed dropped-response frozen retry after expiry/archive/start, route/history/reload warnings, clean target switching, genuine refresh-margin read/logout/independent session. Labels, keyboard/focus/status/contrast/overflow at 320/390/wide widths; no private data in storage, URLs or diagnostics. |
| Affected regressions/exclusions | Catalog create/edit/assignment/lifecycle/replay, shared service locks and shop weekly/closure mutations, owner dashboard/selector navigation, onboarding trial/quota and review/session paths whose inputs change. Existing strict payloads/public denials remain. No availability, booking, resources, add-ons, account powers, billing, paid leave, recurring leave or attendance feature is smuggled into the slice.                                                                                                                                           |

Run applicable unit, lint, formatting, typecheck/build, SQL/API and browser checks
in the explicitly authorized implementation. Do not rerun unchanged broad legacy suites
to inflate totals. Reuse only with an explicit input/coverage map of relevant
implementation, dependencies and harness bytes; changed shared inputs require
affected reruns. Earlier staff/service/hours acceptance is never schedule acceptance.

Fixture setup is distinct from application authority. The user explicitly
authorized narrow privileged `not_after` and email-unconfirmation changes
around genuine provider-created sessions/users on owned disposable targets, with
exact restoration and unchanged-token assertions. Ordinary signup/confirmation/password
login/logout are allowed fixture operations. Application Auth writes/locks, provider
triggers and production test hooks remain prohibited. Preserve legacy Auth-write
fixtures as historical where unaffected, but never use that restriction to skip
required session/revocation assertions or mark a skipped check passed.

Before the first browser run, capture sanitized failure stage, actual route/context,
selector outcome, immediate DOM/screenshot and relevant request/token timing/equality
without token/reason values. Label later Auth/RPC probes separately from the failing
request. Set up guarded connections/fixture DDL before narrow expiry windows;
record observed waits, connection errors and relevant timeout settings. Preserve
primary failure and independent bounded cleanup outcomes. Diagnose before repeating
a run; later passes do not recover missing historical observations or establish cause.

Obtain one focused independent review after implementation: authority/trial,
same-shop/staff references, calendar, lifecycle/version separation, shared lock
order, replay/history and private projections. Correct findings and rerun affected
checks before final hashes. Later security/transaction corrections need targeted
follow-up, not another entire review. Results belong in the dedicated
[acceptance report](OWNER_STAFF_SCHEDULES.md); this matrix remains requirements.

Runtime must begin with a fresh selected-engine ownership baseline, including
stopped containers, volumes, networks and intended ports/processes. Prior 36/62/12
staff cleanup counts are historical evidence, not a current inventory. Use only
new owned disposable targets and fictional geography/users; preserve persistent
`maw3ady-local-65db96c`, ERP/MSP, image-delivery and every unrelated resource.
No shared Docker/WSL restart, maintenance, pruning, remote operation or persistent
provisioning. Finish every owned target/preview with ownership-verified cleanup
and baseline comparison. If runtime is unavailable, complete useful offline work
and report the exact missing gate without claiming verification or repairing shared
infrastructure. Retain failures, commands, hashes, reuse qualifications and final Git
inventory in a dedicated later acceptance report.

## Approval table

**All choices and detailed rules were explicitly approved on 2026-10-23** and
recorded as DEC-067–073. Approval authorizes isolated implementation/acceptance,
not staging, committing, pushing, deployment or shared infrastructure changes.

| ID  | Recommendation                                                                                                                                            | Alternative                                                                            | Consequence                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| SS1 | Current owner-only authority; original-trial new writes; retained authorized reads/replay                                                                 | Separately design post-trial/emergency rights or defer                                 | No cancellation after expiry, including mistaken future time off; no account/delegated access       |
| SS2 | Independent unconfigured whole week, explicit three states, 1-3 intervals/day at minute precision and split overnight                                     | Explicit detached copy or specified dynamic inheritance; per-shift editing             | More setup; no silent defaults/inheritance; edits on different days can conflict                    |
| SS3 | Retain outside-shop intervals; future intersection/subtraction; no destructive rewrites                                                                   | Enforce current shop bounds with separately designed invalidation behavior             | Shop changes alter future intersection, never the stored staff plan; no slots promised              |
| SS4 | Future-only all-day/timed exceptions, 31-day/168-hour/366-day bounds, overlap allowed/exact duplicates denied, private reason, terminal cancellation      | Broader bounds or explicitly designed started/past corrections                         | Cannot backdate, correct or cancel after start; overlapping identities remain independent           |
| SS5 | Configure inactive staff; retain on reactivation; archived staff reads/replay only                                                                        | Permit narrowly specified post-archive cleanup                                         | Archive blocks every new schedule/time-off write without deleting planned/history facts             |
| SS6 | Beirut wall weeks; validated timed offsets, gap rejection/fold selection and calendar-day all-day bounds                                                  | Defer DST-sensitive input or propose another explicit resolution model                 | Full days vary in elapsed duration; committed UTC facts survive tzdata change                       |
| SS7 | Separate catalog/week/period versions; atomic full history/audit/receipts; exact replay first; compatible locks/fresh authorization and memory-only retry | Shared version, durable recovery or stronger revocation protocol under separate design | Fewer unrelated conflicts; no commit-time revocation/start guarantee; reload can lose retry context |

All broader gates, including ISS-006/D4, ISS-016-020, publication/booking, real
geography and production, retain their own criteria. Preserve the reviewed hours
ISS-023 disposition: historical Run18/19 remain failures with unknown causes,
separate from the proven read-refresh defect/correction. Staff Run07/09 component
reuse and other failures keep their recorded qualifications. Approval alone closes
no runtime, security, scheduling or production gate.

## Complete implementation task after explicit approval

The user invoked the following task after explicit approval on 2026-10-23.

> Implement the explicitly approved SS1-SS7 and every detailed rule in
> `docs/development/OWNER_STAFF_SCHEDULES_CONTRACT.md` as one isolated private owner
> staff-weekly-hours/time-off milestone. Read AGENTS.md and mandatory sources.
> Reconfirm branch/HEAD/index and inherited documentation; expected design baseline
> is main at `574d4b50ae3bb8efdf216736b2d160fd10022ed8`, but do not assume it remains
> current. Preserve unexpected work and all historical evidence. Record only the
> actual approvals using the next available DEC identifiers; do not repeat proposal
> work or infer additional authority.
>
> Establish and document the minimal migration/storage/RPC mapping and exact SQL
> signatures from these invariants before implementing; no fixed object counts were
> approved by this proposal. Preserve all thirteen existing migrations. Deliver
> forward migrations with creation-time RLS/restricted grants, same-shop/staff
> constraints, generated types from a reconstructed disposable database, and
> protected owner weekly/time-off forms/actions. Implement independent whole weeks,
> explicit day states/split overnight, retained outside-shop intent, future-only
> dated time off and immutable full history/receipts/audit. Keep catalog/week/period
> version boundaries separate, staff lifecycle rules exact and no account access.
>
> Reuse existing identity/trial, identical-bearer read and Beirut calendar patterns
> without widening existing capabilities or silently changing their behavior.
> Enforce exact authorized replay before new-write timezone/entitlement/lifecycle/
> cutoff checks, compatible shop-first locks and fresh post-lock authorization with
> its explicit later-revocation/expiry/start limitation. Preserve existing dependency
> pins; no installation or upgrade is authorized. Report a concrete blocker before
> proposing any substitution or scope expansion.
>
> Complete the full focused acceptance matrix, affected quality gates and one
> independent review with corrections and targeted follow-up where needed. This
> later task authorizes newly owned disposable targets, fictional fixtures and
> narrowly scoped privileged `not_after`/email-unconfirmation setup around genuine
> sessions, exact restoration and unchanged-token assertions. Application Auth
> writes/locks, provider triggers and production hooks remain prohibited. Use actual
> current dates and verified runtime timezone data; historical DST vectors belong
> in helper/fixture tests, never weakened future-only commands.
>
> Capture useful diagnostics from the first browser run. Reuse unchanged evidence
> only through explicit matching input/coverage maps; corrections or a concrete
> diagnostic hypothesis justify affected reruns. Preserve failures/unknown causes;
> do not count skipped checks or later passes as diagnosis. Capture a fresh selected-
> engine ownership baseline, preserve all unrelated/persistent/stopped resources,
> and finish ownership-verified cleanup with no owned preview running. If runtime
> is unavailable, finish useful offline work and identify every missing acceptance
> gate without claiming verification or modifying shared infrastructure.
>
> Update the contract, necessary trackers and dedicated acceptance report; preserve
> DONE.md history. Report implementation, acceptance and cleanup progress, commands/
> results, failures/corrections, review findings, exact changed files, final source
> hashes, reuse mapping, cleanup comparison and Git state. Do not stop at code alone.
> Keep availability/slot generation, booking, resources/add-ons, delegation,
> invitations/uploads, billing, real geography, production, recurring leave, payroll,
> attendance and other contract exclusions outside scope. Do not stage, commit,
> push, deploy, install dependencies or modify shared infrastructure.
