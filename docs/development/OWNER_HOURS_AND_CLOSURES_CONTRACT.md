# Private owner hours and closures — approved implementation contract

**Approved 2026-10-22: H1–H7 and all detailed rules below, DEC-053–059.**
The user authorized implementation, the two exact dependency additions and owned
disposable local acceptance. No staging, committing, pushing or deployment.
The 2026-10-14 proposal language below is retained as design provenance; its
recommendations are now the approved contract, not unresolved product choices.
Implementation and fresh acceptance are tracked in [OWNER_HOURS_AND_CLOSURES.md](OWNER_HOURS_AND_CLOSURES.md).
Publication, availability, booking, billing, delegation and production stay closed.

**Current execution:** the isolated private owner milestone is locally verified on fictional fixtures: two migrations, five tables, six RPCs, protected forms, exact H7 pins and source-bound SQL/API/Auth/read/browser evidence with owned cleanup. ISS-022 is resolved by genuine-session timestamp fixtures. The [ISS-023 evidence review](OWNER_HOURS_ISS023_REVIEW.md) closes that local acceptance blocker by supported disposition, preserving Run18/19 as failures with causes unknown. The separately reproduced read-refresh defect has verified correction evidence. No contract assertion or excluded capability changed. Baseline/absence/proposal passages below describe the original documentation checkpoint.

Inspected baseline: `C:/Users/USER/Desktop/Maw3ady`, clean `main`, empty index,
HEAD `0b80ef8fff7242356c431b7ea108f1a4a7ad987e`, origin
`https://github.com/Maw3ady/maw3ady.git`. All nine migrations and the generated
types remain unchanged. There are no implemented hours/closure tables, RPCs or
owner routes. No application, database, Docker, WSL or runtime suite was run for
this documentation task.

## Authority, reusable evidence and source conflicts

Read [AGENTS.md](../../AGENTS.md) and its mandatory sources in order. Distinguish:

- **Locked requirements:** DEC-009/011/013/015/017/026/028/031, the
  [readiness corrections](../reference/00_Development_Readiness_And_Conflict_Resolution.md),
  verified tenant authority, UTC instants, shop-local calendar rules, half-open
  overlap, private scheduling, migration discipline and the existing HttpOnly
  server session/CSRF system. DEC-014's 15-minute availability grid is not a
  restriction on hours or closure input precision.
- **Tested mechanics, scoped to services:** DEC-047–052 and
  [OWNER_SERVICES.md](OWNER_SERVICES.md) establish private owner access, original
  trial writes, receipt recovery, history and a fresh post-lock authorization
  point. They grant no hours capability. All 107 recorded service source hashes
  match this baseline. The report's 105/107 API reuse and two browser-only
  exceptions, 101/107 regression reuse, failed attempts and review corrections
  remain intact. No service review or runtime acceptance is repeated here.
- **New recommendations:** every H1–H7 rule below, including numerical bounds,
  split intervals, closure lifecycle, DST representation and dependency additions.
  Existing service behavior is not changed by this proposal.

| Inspected source                                                                                                                                                                                                                                    | Conflict or prerequisite                                                                                                                                        | Proposed resolution                                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Actual shop/subscription migration](../../supabase/migrations/20261010000002_pending_shop_aggregate.sql), [onboarding command](../../supabase/migrations/20261010000003_onboarding_commands.sql)                                                   | `shops.timezone` is non-null and constrained to exactly `Asia/Beirut`; trial is created at shop creation, ending 720 hours later. No renewal workflow exists.   | Retain the zone and original trial; no timezone/profile editor or subscription repair.                                                                                                                                            |
| [Service command migration](../../supabase/migrations/20261014160503_owner_service_commands.sql), [service server boundary](../../lib/services/server.ts), [actions](../../lib/services/actions.ts)                                                 | `service_actor()` has live Auth/session and positive password AMR checks. `verifiedIdentity()` alone and legacy owner outcomes are weaker than this capability. | Grant only the new restricted roles access to the existing caller-only identity and pure trial predicates; leave their bodies and existing account/admin/onboarding contracts unchanged. Add separate hours RLS/context/commands. |
| [Logical hours/closures schema](../reference/Mawaedi_Schema_Complete.md#shop_hours)                                                                                                                                                                 | One row per weekday cannot represent split intervals; closed rows still demand times. Closures have neither cancellation nor versions.                          | One versioned seven-day aggregate plus stable versioned closure identities. Use the exact closed/unconfigured and lifecycle rules below.                                                                                          |
| [RLS examples](../reference/03_RLS_Policies.md#shop_hours)                                                                                                                                                                                          | Public closure rows expose reasons; broad owner/manager/admin policies exceed authority.                                                                        | Closed direct tables, narrow owner RPC projections, no public reason/history or admin/manager grants.                                                                                                                             |
| [History trigger](../reference/04_Database_Functions.md#shop-hours-history), logical cascading FKs; [F17](SCHEMA_SECURITY_REVIEW.md#f17--p2-history-examples-lose-distinct-shifts-and-billing-transitions)                                          | Updating earlier effective-until rows and cascading deletion lose historical facts.                                                                             | Immutable full before/after versions, no cascade purge; derive version order without rewriting earlier snapshots.                                                                                                                 |
| [Business logic](../reference/08_Business_Logic.md#1-availability-calculation), [testing examples](../reference/20_Testing_Strategy.md), [F15/D4](SCHEMA_SECURITY_REVIEW.md#f15--p1-interval-and-timezone-examples-contradict-the-correction-layer) | Host-local getters, implicit DST choices, broad row projections and legacy overlap snippets are unsuitable.                                                     | Explicit shop-local inputs, exact UTC round trips, half-open semantics and bounded projections. No slot algorithm copied.                                                                                                         |
| [Vision DST rule](../reference/Mawaedi_Vision.md), ISS-006                                                                                                                                                                                          | Missing times must be rejected and duplicated times resolved; overnight input remains undecided.                                                                | H3/H5 specify storage/input semantics and concrete closure conversion tests. Full availability/booking DST and D4's staff/add-on/resource issues remain open.                                                                     |
| Readiness requires `date-fns`/`date-fns-tz`; [package manifest](../../package.json) and lock                                                                                                                                                        | Neither library is declared, locked or installed. There is no installed version to reuse.                                                                       | H7 must explicitly authorize two pinned additions in the later task; do not quietly substitute host-local `Date` or waive the requirement.                                                                                        |

The last prerequisite blocks a fully compliant implementation until H7 is decided.
It does not block completing this proposal. Reference examples and historical
acceptance reports remain preserved rather than rewritten as current policy.

## H1 — Private actor and capability boundary

Recommend current provider-validated, verified, normal password-backed sessions:
live non-deleted/non-anonymous/non-banned Auth user, non-null email confirmation,
matching live Auth session, unexpired JWT and session `not_after` at database
time. Require positive provider-signed `password` AMR, reject recovery AMR and
OTP-only tokens. Both normal AAL1 and AAL2 qualify; no new owner MFA requirement.
The pinned provider issues OTP AMR for confirmation and recovery, so these users
must separately log in with their password. This limitation is already tested
for services, not evidence of hours acceptance or future OAuth authority.

Every operation also requires active, accepted `shop_members.role = owner`, an
undeleted `shops.status = active`, and its matching immutable approval receipt:
outcome active, `decided_at = approved_at`, `actor_admin_id = approved_by`.
Do not repair inconsistent attribution. A platform owner-role administrator has
no hours authority unless independently qualifying as a shop owner. No metadata,
manager/staff delegation, admin override, provisioning or ownership transfer.

| Current actor/shop state                                                                                        | Weekly read / closure list/detail                                                                  | Replace week | Create closure               | Correct / cancel closure                 | Exact committed receipt recovery |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------ | ---------------------------- | ---------------------------------------- | -------------------------------- |
| H1 owner/shop, H2 trial writable                                                                                | Allow                                                                                              | Allow        | Allow H4-valid future period | Allow H4-valid future uncancelled record | Allow                            |
| H1 owner/shop, expired/unavailable entitlement                                                                  | Allow read-only                                                                                    | Deny         | Deny                         | Deny, including cancellation             | Allow, no writes                 |
| H1 owner/shop, unsupported timezone/conversion unavailable                                                      | Weekly/detail stored facts remain readable; date-window list may be unavailable as specified in H5 | Deny         | Deny                         | Deny                                     | Allow, no conversion or writes   |
| Inactive/unaccepted/wrong-role/cross-shop membership; pending/rejected/suspended/deleted/unattributed shop      | Deny                                                                                               | Deny         | Deny                         | Deny                                     | Deny                             |
| Anonymous/unverified/banned/deleted/OTP-only/recovery/revoked or expired session; metadata/admin-only authority | Deny                                                                                               | Deny         | Deny                         | Deny                                     | Deny                             |

This would extend DEC-043's remaining operational closure only for these private
hours/closure capabilities, alongside the existing private-service exception.
DEC-047–052 do not already authorize this extension. Existing outcomes, pending
onboarding/replay policies, review conflicts and all other closed routes remain.

## H2 — Original trial writes and retained reads

Reuse the service trial predicate's exact inputs and truth table, through a new
hours context. Require one subscription, `trial_started_at = shops.created_at`,
`trial_ends_at = trial_started_at + interval '720 hours'`, start not in the future,
`status = trialing`, and database time **strictly before** end for every new write.
These are elapsed trial hours, distinct from a closure's calendar-day duration.

Require null current paid-period endpoints, null cancellation/suspension/reason/
grace/refund timestamps/actors/reasons, false `cancel_at_period_end` and false
`annual_refund_used`, exactly as `service_context()` checks. A paid-looking
status, stale expired status before the end, missing subscription or inconsistent
dates/flags cannot authorize writes. At/after end, intact trialing/expired state
reports `trial_expired`; other inconsistencies report `entitlement_unavailable`.
Do not relabel statuses, reset dates or synthesize a subscription on read/write.

H1-authorized reads survive these cases. Return original trial dates only when
their start/end agree with shop creation; otherwise return null dates and the
unavailable explanation. For H1-authorized context, a timezone failure takes
precedence in `access.reason`; otherwise use the unchanged trial predicate result.
`can_write` is true only when the zone is supported and that result is
`trial_available`. Exact committed replay also survives both expiry and
missing entitlement, because it returns a receipt and changes nothing.

Approval does not restart the trial. Late-approved shops may never configure
hours. After expiry owners cannot add, correct **or cancel** a closure. The UI
must explain this before saving a closure and in read-only states. Booking is
still unavailable, so this milestone cannot strand a live bookable calendar.
Before any later booking/publication rollout, that policy needs explicit review;
do not quietly add an emergency override now. The canonical seven-day failed/
missing-payment billing grace remains a separate billing rule, not trial rights.

## H3 — Exact recurring weekly model

Recommend one aggregate per shop, atomic replacement of all seven days, no stable
interval IDs. A missing row reads as version **0**, all seven days unconfigured,
`updated_at = null`; GET creates nothing. First changed save creates version 1.
Persisted versions are 1–2147483647; mutations require the exact expected version
(0 only for the never-saved week). No automatic default business hours.

Canonical `days` is exactly seven objects in weekday order. Each object has only
`weekday`, `state`, `intervals`:

- `weekday`: integer **0 Sunday through 6 Saturday**, consistent with the legacy
  numbering but never calculated with process-local `getDay()`.
- `state`: `unconfigured | closed | open`. Unconfigured means unknown, not an
  assertion that the shop is closed. Closed explicitly has no opening time that
  calendar day. Both require `intervals: []`. Open requires 1–3 intervals.
- Each interval has only `start` and `end`, canonical five-character `HH:mm`.
  Start is `00:00`–`23:59`; end is `00:01`–`24:00`. `24:00` is end-only and
  means next calendar day's boundary, never an actual timestamp input.
- Interpret these as integer local minutes, start 0–1439, end 1–1440. Require
  `start < end`; duration **1–1440 local minutes**. No seconds, fractional
  minutes, offsets, timezone suffixes, whitespace, coercion or 15-minute grid.
  These precision/length/count limits are **new proposed product limits**.
- Sort intervals by `(start,end)` before comparing/hashing. Reject duplicate
  weekdays, extra fields, duplicate/overlapping intervals and unsorted weekday
  identities rather than silently filling omitted days. Interval ordering itself
  is normalized. Merge exactly adjacent intervals within the same day, then
  enforce at most three canonical intervals; accept at most three input intervals
  per day as well. Adjacency has no closed gap. The normalized result is shown.

Full-day opening is exactly `[00:00,24:00)` on that day. Equal endpoints are
invalid, including `00:00` to `00:00`; they never imply 24 hours. A multi-day
24-hour schedule explicitly opens each selected day. No interval crosses midnight
in storage or the RPC payload. Overnight opening is represented by a pair, for
example Sunday `[22:00,24:00)` **and** Monday `[00:00,02:00)`.
The editor can offer an overnight input shortcut only if it previews and confirms
both changed days in the complete replacement. It must not silently turn a
closed/unconfigured next day into an open day. An unsplit `22:00–02:00` payload
fails; it is not interpreted by guessing an end day.

This also handles Saturday-to-Sunday week wraparound: day 6 ends at 24:00 and day
0 starts at 00:00. A closed day cannot receive hidden spillover, because its
segment must be present in that day's own open intervals. Overlap after splitting
is checked per day; touching midnight boundaries are adjacent, not conflicting.
Use DEC-015's strict half-open overlap. Do not merge across day boundaries and
lose the seven-day distinction. Replacing intervals with their already-normalized
equivalent is a no-op, not another version/history event.

Owners may explicitly return a day to unconfigured during a permitted replacement;
warn that this removes a declared schedule, rather than asserting closure. The
future availability engine must fail closed on unconfigured days. There is no
publication-readiness claim even when all seven days are configured.

The new version becomes current when its transaction commits; no scheduled
effective date, future recurring versions or backdated edit. Historical versions
remain intact. `changed_at` is the database authorization/change timestamp, not
an assertion of the exact physical commit instant. Version order is authoritative
when timestamps coincide. This milestone does not recalculate bookings.

## H4 — One-off closure model and lifecycle

Closures only **subtract** from whatever weekly opening exists. They never open
a closed/unconfigured day, extend hours or introduce holiday recurrence. Store a
stable UUID, shop, version, kind, exact local intent, fixed `Asia/Beirut` zone,
resolved UTC `[starts_at,ends_at)`, database actor/times and cancellation facts.
Do not store a date-only value as midnight UTC or use the server's local zone.

Strict writable `fields` is a discriminated union (all named keys required):

- All-day: `{kind: 'all_day', start_date: 'YYYY-MM-DD', end_date: 'YYYY-MM-DD', reason}`.
  Both selected dates are **inclusive**. Store them as dates; derive the exclusive
  UTC end from the first instant of the calendar day **after** `end_date`.
- Timed: `{kind: 'timed', start_local: 'YYYY-MM-DDTHH:mm', end_local: 'YYYY-MM-DDTHH:mm', start_offset: '+HH:MM' | '-HH:MM', end_offset: '+HH:MM' | '-HH:MM', reason}`.
  End is already exclusive. Each offset is mandatory, must be valid for the local
  endpoint in the shop zone, and disambiguates its actual occurrence. UI derives
  the unique offset for ordinary times and requires an explicit fold selection;
  the database independently verifies both. Date/time strings contain no seconds,
  `Z`, offset suffix or `24:00`; midnight uses the next explicit date and `00:00`.

Dates must be real Gregorian calendar dates in **2000–2099** (a proposed bounded
input domain, not nationwide or historical completeness). Parsing must reject
rollovers such as February 30. A derived exclusive all-day end may be 2100-01-01.
Use explicit calendar arithmetic, not elapsed 24-hour increments.

Proposed new-write bounds, checked again at the final authorization point:

| Case                    | Bound / behavior                                                                                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| All-day                 | 1–31 inclusive selected dates; first resolved instant strictly after database now. Full-day today is therefore unavailable once the day begins; offer a future timed period instead.                |
| Timed                   | Positive elapsed duration from 1 minute through 168 hours inclusive; cross-midnight and multi-day allowed with explicit dates. Local labels alone do not determine elapsed length across a fold.    |
| Planning horizon        | Every explicitly selected start/end local date is at most local today + 366 calendar days; no new period starts in the past. Derived all-day exclusive next date may be one day beyond the horizon. |
| Correction              | Existing uncancelled `starts_at > now` and replacement `starts_at > now`; same bounds as create. Full replacement of the union fields, including kind/reason, retains the closure ID.               |
| Cancellation            | Existing uncancelled `starts_at > now`; explicit confirmation, record cancellation actor/time and increment version. Terminal: no restore or hard delete.                                           |
| At/after existing start | New correction, cancellation and reason-only edits are denied, including equality. Retain completed/started facts. Exact committed replay remains recoverable under H1.                             |

Cancellation does not erase the planned period or make an assertion that it was
never planned. A correction appends the old and new facts; it is not delete/create.
No backdating, emergency closure override, truncation of an already-started
closure, new cancellation-reason field or historical-edit tool is included.
If the clock passes start after final authorization, the H6 timing limitation
applies; do not claim commit-time cutoff enforcement.

Allow overlapping and adjacent closures as distinct retained records; effective
closure is their union. Cancelling one leaves the others effective. Reject a
new active record or correction with exactly the same UTC start/end as another
uncancelled target-shop record, regardless of reason/kind (`closure_duplicate`).
Do not merge identities automatically. A cancelled record does not reserve its
period. Reusing the original request key is receipt recovery, not duplicate
creation. Outside-opening-hours and unconfigured-day closures are allowed:
they have no opening effect and can still apply after a later weekly edit.
No total-record quota is invented; bounded inputs/pagination are not a production
anti-abuse guarantee.

`reason`: null or plain single-line text, trim outer ASCII spaces, empty becomes
null, 1–200 Unicode code points, reject U+0000–001F/U+007F–009F. Preserve case,
internal spacing and other Unicode; no HTML/Markdown interpretation or automatic
Unicode normalization. Optional because an owner should not have to disclose
personal circumstances. Only H1 owners receive it in closure detail; omit it
from list, receipt and general audit details. Retain it in private history only.
No public disclosure, admin directory, notification, logs or analytics payload.

**Overnight precedence:** for Sunday 22:00–Monday 02:00 represented under H3,
a full-day Monday closure removes Monday 00:00–02:00, including the part originally
entered from Sunday's overnight shortcut; Sunday 22:00–24:00 remains. A Monday
00:30–01:00 timed closure removes only that intersection. Closing Sunday alone
does not remove Monday's segment. UTC half-open overlap decides intersections
after date-specific interpretation, independent of the closure's creation date
or an opening interval's original UI label. No subtraction/availability endpoint
is exposed by this slice.

## H5 — Timezone, concrete conversion and recurring interpretation

Retain `shops.timezone = Asia/Beirut`; no timezone editor, fixed-offset replacement
or loosening of the current check constraint. The database is authoritative for
concrete closure instants. Inputs preserve local intent alongside UTC results;
weekly hours remain recurring wall times and are **never permanently converted
to a UTC offset**. Store `resolution_version = 1` and actual endpoint offsets in
closure current/history rows as protected `resolved_start_offset` and
`resolved_end_offset` facts. Submitted timed offsets are disambiguation selectors
that must equal those database-validated facts, not arbitrary stored authority.
Actor/time/UTC/resolution metadata cannot be supplied as editable fields.

For timed endpoints, parse fields strictly, construct the candidate UTC instant
by subtracting the submitted numeric offset from the parsed local components,
then round-trip that instant through the shop's named zone in PostgreSQL. Require
identical date/hour/minute and the same actual offset. This rejects gap times
for every supplied offset and rejects a forged fold selection. Both endpoints
are checked separately; require actual UTC end > start and duration bounds.
The UI must present earlier/later occurrences with numeric offsets and UTC
previews, with neither choice preselected for a fold. Unambiguous times need no
extra user prompt. Treat a valid offset as data to verify, never as an authority.

Plain `local_timestamp AT TIME ZONE zone` is not sufficient validation:
[PostgreSQL 17 documents implicit gap/fold choices](https://www.postgresql.org/docs/17/datetime-invalid-input.html).
Likewise a date-fns-tz conversion's default choice cannot approve a missing or
duplicated local time. Use date-fns for strict calendar validation/arithmetic and
date-fns-tz/explicit-zone formatting for display and candidate round trips; do
not base decisions on process-local getters. Direct RPCs must remain safe if
the application preflight is bypassed.

An all-day boundary is the **earliest actual instant whose local date is that
date**, not a silently normalized midnight and not `previous_boundary + 24h`.
If midnight is skipped, use that date's first real time; if midnight repeats,
use its first occurrence. This is a disclosed calendar-day rule, not a choice
silently applied to timed inputs. End is the same boundary rule for the day
after the inclusive last date. A completely nonexistent local date fails rather
than borrowing another date. For the bounded modern Beirut domain, a deterministic
SQL resolver may inspect whole UTC minutes in `[D 00:00Z - 18h, D 00:00Z + 42h)`
and select the earliest instant mapping to date D; assert boundary round trips
and fail closed if it cannot resolve. Never apply such a search without the
bounded zone/date constraints or call it a generic worldwide calendar algorithm.

Read stored local intent and UTC facts without repair. Unsupported/missing zone
data, an inconsistent shop zone or a failed conversion returns
`timezone_unavailable` for new writes; authorized weekly/detail reads and exact
receipts remain. If closure-list calendar boundaries cannot be resolved, that
range query returns `timezone_unavailable` rather than silently changing its
filter or exposing unbounded rows. Direct detail of a known owned closure still
returns its stored facts. This exception does not affect reads after trial expiry.
Do not silently fall back to UTC, the browser zone or a fixed +02/+03 offset.
For new timed writes, server/SQL disagreement fails round-trip validation. For
all-day forms the database derives boundaries, and the UI displays the returned
local intent/instants rather than overriding them with a browser calculation.
Record Node/ICU/tzdb and disposable PostgreSQL image/zone-data provenance during
acceptance; compare conversion vectors across them. A disagreement blocks the
affected conversion's acceptance, not a reason to update the shared platform.
Future tzdata changes must not rewrite committed closure instants/history;
reinterpreting stored local intent requires separately scoped reconciliation.

Recurring interpretation is a set of shop-local wall minutes on each date.
On a spring gap, nonexistent minutes contribute no real instants; on a fold,
both occurrences of an included minute belong to the opening set. An opening
`23:15–23:45` in a repeated hour can therefore correspond to two separated UTC
segments, not one long interval spanning a closed local gap. A weekly 00:00–24:00
day covers all actual instants of that date. Closure instants subtract from that
set. This documents future interpretation only: no recurrence expansion, slot
generation, staff intersection or booking-time DST acceptance is implemented.
Future booking still requires explicit ambiguous appointment selection under
the vision/readiness rules. ISS-006 and D4 remain open.

### Verified example provenance and later acceptance vectors

Documentation inspection used pinned Node **20.20.2**, ICU **78.2**, tzdb
**2025c**, obtained with `node -p 'JSON.stringify(process.versions)'` (relevant
fields only were printed). Explicit-zone `Intl.DateTimeFormat` formatting of the
UTC values below agreed with [tzdb 2025c Lebanon rules](https://github.com/eggert/tz/blob/2025c/asia#L2612-L2642):
March last Sunday at 00:00 advances one hour; October last Sunday at 00:00
returns one hour. These are verified timezone-data examples, not predictions
of future government policy or application/database acceptance.

| Vector in Asia/Beirut                                                 | Required interpretation / later assertion                                                                                                      |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `2026-03-28T21:59:59Z` then `22:00:00Z`                               | Local Mar 28 23:59:59 +02 becomes Mar 29 01:00 +03. Timed local `2026-03-29T00:30` is nonexistent and must reject.                             |
| Full-day `2026-03-29`                                                 | UTC `[2026-03-28T22:00Z,2026-03-29T21:00Z)`: 23 elapsed hours; first local time 01:00.                                                         |
| `2026-10-24T20:30Z` and `21:30Z`                                      | Both map to **Oct 24 23:30**, respectively +03 and +02. Require explicit occurrence; do not mistakenly test Oct 25 01:30 as Beirut's fold.     |
| Timed Oct 24 23:30 +03 → Oct 24 23:30 +02                             | One elapsed hour, valid despite equal wall labels. Same occurrence at both endpoints is zero and invalid. Reverse occurrence order is invalid. |
| Full-day `2026-10-24`                                                 | UTC `[2026-10-23T21:00Z,2026-10-24T22:00Z)`: 25 elapsed hours; includes both occurrences.                                                      |
| Oct 24 23:00–23:59 repeated                                           | At `2026-10-24T21:00Z` the clock returns to local Oct 24 23:00 +02; Oct 25 00:00 occurs at 22:00Z.                                             |
| Weekly Sat 22:00–Sun 02:00                                            | Explicit day-6 22:00–24:00 plus day-0 00:00–02:00; next-day closure subtracts its segment. No weekday drift or overlap at the week seam.       |
| Same vectors with process `TZ=UTC`, `Asia/Beirut`, `America/New_York` | Identical canonical input/UTC output/projections; test by separate processes in later acceptance, not changing the host zone.                  |

For reproduction without application execution, format those explicit `Z` instants
using `Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Beirut', year:'numeric',
month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', second:'2-digit',
hourCycle:'h23', timeZoneName:'longOffset'})`. This task ran only that documentation
example inspection. March 2026 is now historical: later public create tests must
not bypass the future-only rule to accept it. Test historical conversion via
pure helper vectors and transaction-local privileged fixtures, separately from
ordinary commands; use current future transition dates for genuine mutation
acceptance after verifying them against the actual disposable tzdata.

## H6 — Exact RPC, consistency, history and authorization contract

### Six caller-scoped RPCs and strict input

Six RPCs follow the two aggregates: one weekly read/one replacement, closure
list/detail plus create/change. No generic table editor, public availability
endpoint, arbitrary-user helper, history directory or extra REST mutation layer.

1. `owner_shop_hours(shop_id)` returns context and the complete week.
2. `replace_owner_shop_hours(request_id, shop_id, expected_version, days)` replaces
   exactly the normalized H3 aggregate, never patches a day independently.
3. `owner_shop_closures(shop_id, from_date, through_date, filter, cursor, page_size)`.
   Inclusive valid local date range, 1–366 dates; both endpoints required. UI
   defaults to local today through today + 30 days. Reads may select historical
   dates in the supported domain; the write planning horizon does not restrict
   receipt/detail access. Filter `current | cancelled | all`, default current
   (uncancelled, including past records). Page size default 25, integer 1–50.
4. `owner_shop_closure_detail(shop_id, closure_id)` includes a retained cancelled
   or past record, without a date-window restriction.
5. `create_owner_shop_closure(request_id, shop_id, fields)` uses H4's exact union.
6. `change_owner_shop_closure(request_id, shop_id, closure_id, expected_version, change)`:
   exactly `{operation:'correct', fields}` or `{operation:'cancel'}`. Full correction
   fields required; no undeclared lifecycle or actor attributes.

IDs are UUIDs canonicalized lowercase; versions integer 0–2147483647 for weekly
expected version, 1–2147483647 for closure expected version. Reject unknown,
protected and mixed fields at every nested object, including actor, timestamps,
UTC instants, timezone, cancellation, history, publication and booking fields.
Top-level PostgREST unknown arguments may produce its ordinary schema-signature
error before RPC entry; require rejection/no write, not a fabricated custom status.

List authorizes/filters by tenant first, then selects overlapping periods with
`starts_at < range_end AND ends_at > range_start`, using H5 date boundaries.
Sort ascending `(starts_at,id)`, cursor exactly `{starts_at,closure_id}` with an
explicit UTC timestamp and UUID; no counts/search/export. Correcting start may
move rows between pages: this is a current view, not a snapshot. Reset cursor
when shop/range/filter changes. A cursor confers no access.

### Exact projections

| Projection              | Only these keys                                                                                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Context                 | `shop_id`, `shop_name`, `timezone` (`Asia/Beirut` or null if inconsistent), `timezone_status` (`supported` or `unavailable`), `access`                                                                         |
| Access                  | `can_write`, `reason` (`trial_available`, `trial_expired`, `entitlement_unavailable`, `timezone_unavailable`), `trial_started_at`, `trial_ends_at`, `evaluated_at`                                             |
| Week                    | `version`, `days` (H3 canonical structure), `updated_at`                                                                                                                                                       |
| Weekly read envelope    | `context`, `weekly_hours`                                                                                                                                                                                      |
| Closure list item       | `closure_id`, `version`, `kind`, `period`, `timezone`, `starts_at`, `ends_at`, `status` (`scheduled` or `cancelled`)                                                                                           |
| Period                  | All-day: `start_date`, `end_date`; timed: `start_local`, `end_local`, `start_offset`, `end_offset`. No reason here.                                                                                            |
| Closure list envelope   | `context`, `items`, `next_cursor`                                                                                                                                                                              |
| Closure detail          | List-item keys plus `reason`, `created_at`, `updated_at`, `cancelled_at`                                                                                                                                       |
| Closure detail envelope | `context`, `closure`                                                                                                                                                                                           |
| Mutation receipt        | `shop_id`, `resource_kind` (`weekly` or `closure`), `closure_id` (null for weekly), `operation` (`replace_weekly`, `create_closure`, `correct_closure`, `cancel_closure`), `version`, `changed_at`, `replayed` |

`scheduled` means retained/not cancelled, not necessarily future; the UI derives
past/in-progress/future display against `evaluated_at`. UTC instants are ISO 8601
with Z; calendar dates/wall strings remain separate. No `SELECT *`, whole-row JSON,
Auth/user/member/admin identity, approval contacts, billing data, receipt keys,
payload hashes, internal history or audit details in projections. Errors disclose
no hidden target. Private/no-store throughout; URL parameters contain only validated
shop/closure IDs and range/filter/cursor selectors, never reasons, schedule or
mutation payloads. No browser Supabase client, session material or Web Storage.

### Versions, retries, history and errors

Strict canonical normalization precedes hashing. Key scope is database-derived
actor + request UUID **across all three hours/closure mutation RPCs and shops**,
in a separate hours namespace from service/onboarding/review keys. Hash normalized
shop/target, operation, expected version and full local-intent payload, with a
normalization version. Preserve explicit fold offsets; use canonical days/order,
nulls, dates and text. Do not hash freshly resolved UTC results or current tzdata
into the input identity: old exact receipts must survive time/data changes.

Authorize the requested target before consulting its key. Same key and changed
normalized payload returns `hours_key_reused` with no previous target/receipt
disclosure, even across operations or hidden old shops. An exact committed replay
under current H1 authority returns **only the original receipt**, performs no
conversion/writes, and precedes new-write entitlement, date horizon/start cutoff,
stale version, cancelled-state and duplicate checks. Later edits/cancellation,
trial expiry, unavailable subscription or timezone do not invalidate receipt
recovery. Revoked H1 authority does. Then refetch current week/detail; never present
the historical receipt version as current editable state.

New distinct-key writes require exact current version. Every changed aggregate
increments once; concurrent same-version edits have one winner. At version limit
fail atomically. A normalized same-state replacement/correction is `hours_unchanged`,
without receipt/audit/history/version writes. A new cancellation of a cancelled
closure is `closure_cancelled`; only its original exact key recovers success.
No-op/stale/error transactions reserve no request key.

Persist current state, one immutable mutation receipt, one append-only audit
event and one immutable before/after history event in the same transaction.
Weekly history contains the entire seven-day before/after aggregate, versions,
shop/timezone, actor and timestamp. First save records the explicit virtual
unconfigured version-0 before-image. Closure history contains full before/after
local intent, UTC bounds, resolution metadata, reason and cancellation facts;
creation has null before-image. Unique `(shop_id,version)` weekly history and
`(closure_id,version)` closure history, tenant-consistent FKs, no cascading erasure.
Every real correction (including reason-only) and cancellation is historical;
replays/no-ops add nothing. No mutable effective-until field or history UI/API.
Retention is indefinite within this slice, not an approved production legal policy.

Extend the actual shop-FK audit model only for `shop.hours_replaced`,
`shop.closure_created`, `shop.closure_corrected`, `shop.closure_cancelled`:
user actor, null admin actor, `entity_type = shop`, `entity_id = shop_id`.
Details exactly `{resource_kind,closure_id,request_id,before_version,after_version,
changed_fields}`, with database-derived sorted field names and null closure ID for
week. Values/reasons belong only in protected history. Before-version is 0 for
first weekly save and null for closure creation; other mutations use the locked
prior version. Use one database stamp
for state/receipt/audit/history. Any receipt, audit **or** history failure rolls
back all current state and version/ID changes; no best-effort audit.

Fixed errors: `invalid_hours_request` (400); `invalid_local_time` (400, including
gap/wrong offset); `not_authorized` (403); `hours_unavailable` (404 hidden/missing
shop/closure); `trial_expired` (403); `entitlement_unavailable`,
`timezone_unavailable`, `temporarily_unavailable` (503); `hours_changed`,
`hours_key_reused`, `hours_unchanged`, `closure_duplicate`, `closure_started`,
`closure_cancelled` (409). Unknown/malformed inputs have no partial effects.
Use PT SQLSTATE/HTTP mapping as in services; Server Actions return typed state
rather than promising their transport HTTP status equals the RPC status.
Unauthenticated page entry redirects to login; direct API denies independently.
Sanitize database/provider errors. A lost response/timeout is unknown outcome,
not proof of rollback. Freeze key, normalized payload and expected version in
component memory, offer exact retry without rotating keys, including after expiry.
Warn that navigation/reload loses drafts/retry context; no deduplication promise
after a lost key. Confirm terminal cancellation and dirty-draft loss explicitly.

### Locking and the fresh authorization point

READ COMMITTED only, five-second lock timeout. All new commands take, in order:
actor/request transaction advisory lock (`maw3ady.hours:` namespace) → target shop
row → caller membership → subscription if present → existing weekly aggregate or
target closure. Each request addresses one shop and one aggregate. The shop lock
serializes first weekly insertion, closure duplicates and concurrent hours/service
changes; no lock on a nonexistent row is assumed. Future dependent writers must
follow shop-first order. No reverse service/review/submission lock acquisition.

After **all** waits, execute a separate genuinely fresh SQL statement to recheck
live identity, membership, approval/shop, timezone availability and trial with
current database time. Do not reuse the preliminary result, outer statement time
or a retained REPEATABLE READ snapshot. Resolve authorized replay next; require
new-write eligibility/version/lifecycle/date checks against that fresh point for
a new mutation. A VOLATILE declaration alone is not proof of snapshot freshness.

Business rows already locked serialize changes until commit. Auth rows are neither
locked nor written. Revocation committed before the final authorization snapshot
denies. Later Auth revocation, token/session/trial expiry or crossing a closure
start cutoff may coexist with the authorized commit; the next request applies
current rules. This is the existing explicit authorization-point limitation,
not commit-time cancellation. Prove both sides with independent connections,
observed wait graphs and database time; distinguish revocation that commits from
revocation blocked by held business-row locks. No fixed sleeps as evidence,
production hooks, Auth-table writes or provider triggers.

**Execution clarification, 2026-10-22:** The user explicitly distinguished
application Auth writes from authorized disposable fixture setup. Application
commands must neither lock nor write Auth rows; provider triggers and production
test hooks remain prohibited. Focused acceptance may temporarily set and exactly
restore `not_after` or `email_confirmed_at` on genuine provider-created sessions
and fictional users belonging to the newly owned disposable target. Ordinary
assertions use unchanged provider-issued tokens. Record observed waits, database
times and complete state equality; do not manufacture identities or JWTs, skip
required boundaries, or mistake fixture writes for application authority.

## H7 — Bounded dependency prerequisite

Propose adding exactly **`date-fns@4.1.0` and `date-fns-tz@3.2.0`** in the later
implementation, preserving Node 20.20.2, npm 10.9.2, Supabase CLI 2.110.0 and all
unrelated pins. The [date-fns 4.1.0 manifest](https://github.com/date-fns/date-fns/blob/v4.1.0/package.json)
and [date-fns-tz 3.2.0 manifest](https://github.com/marnusw/date-fns-tz/blob/v3.2.0/package.json)
were inspected: the latter accepts date-fns 3 or 4 and develops against 4.1.0.
This is a concrete compatibility proposal, not a claim of latest/security-cleared
packages. [date-fns-tz uses Intl zone data](https://github.com/marnusw/date-fns-tz/blob/v3.2.0/README.md),
so package pins do not freeze operating/runtime timezone data.

Only the two additions and their necessary lock entries are in the proposed
dependency scope. The later task must verify official release/security information,
lock integrity and compatibility without bulk upgrades; a concrete incompatible
or unsafe pin requires reporting before substitution. Existing ISS-016/017 remain
open. No packages were installed or changed by this documentation task. If additions
are declined, defer implementation or explicitly resolve the readiness requirement;
an unapproved Intl-only deviation is not an implementation shortcut.

## Implementation and acceptance plan after approval

Exactly **two forward migrations**, preserving all nine existing ones:

1. **Hours storage:** `public.shop_weekly_hours` (shop PK, version, timezone,
   validated canonical days, derived actor/time), `public.shop_closures` (stable ID,
   tenant, union local fields/UTC bounds/version/cancellation), and three private
   tables: `maw3ady_private.shop_hours_history`, `shop_closure_history`,
   `hours_mutations`. Five new tables total. Enforce tenant-consistent composite
   FKs, minute/range/union/day constraints, immutable receipts/history, unique
   actor/request, version-history uniqueness and partial unique active closure
   `(shop_id,starts_at,ends_at)`. Current closure status is derived from cancellation
   fields with consistent actor/time nullability. Audit action constraint extends
   only for the four events above. No default hours, seeds or existing-data rewrite.
2. **Restricted commands:** two new NOLOGIN/NOINHERIT/NOBYPASSRLS roles
   `maw3ady_hours_read` and `maw3ady_hours_command`, six RPCs, pure shape validators, zone-aware
   resolvers, hours context and the single mutation protocol. No new Auth-reader
   role is needed: narrowly grant the existing private `service_uid()`,
   `service_actor()` and pure `service_trial_access(...)` to these roles, retaining
   their restricted ownership/bodies and caller-only identity. Do not grant an
   existing service command role or expose private helpers to ordinary callers.

Enable and force RLS on all five new tables; revoke ordinary/public/service-role
direct access and default function EXECUTE. Grant authenticated only the six RPCs;
anonymous gets none. Security-definer RPC owners have explicit column privileges,
empty search_path and no general Auth/admin/service authority. Limit old aggregate
access to required identity/approval/trial/shop fields and lock-only update grants
with false write checks, following the established pattern. New reader has no
history/receipt/audit access; command can read only caller receipts, insert exact
history/audit and change permitted current columns. No UPDATE/DELETE/TRUNCATE on
immutable tables. Direct client table access stays closed even if RLS would match.
Generate types from the reconstructed disposable catalog; never hand-edit types.

UI: `/dashboard/hours?shop=...` for explicit shop selection and weekly editor;
`/dashboard/hours/closures?shop=...` for bounded listing;
`/dashboard/hours/closures/new?shop=...` and
`/dashboard/hours/closures/[id]?shop=...` for create/detail/correct/cancel.
No implicit first-shop fallback. Selector and dashboard link must use current
hours RPC authority, not legacy outcome access alone. Proposed modules under
`lib/owner-hours/`, `components/owner-hours/`, and externalized `lib/i18n/owner-hours.ts`
reuse existing auth, no-store, CSRF/Origin and responsive conventions. POST Server
Actions validate exact Zod unions; client state/middleware are not authorization.
Expose no inert staff, special-opening, booking or billing controls.

Extend the guarded runner with explicit `hours-db`, `hours-all` and focused
API/browser dispatch, exact eleven-migration inventory and source-bound evidence.
Do not invent success for skipped groups. Required later acceptance:

| Area                           | Required proof                                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reconstruction and permissions | Seed-free rebuild, independent migration fault rollback, tracking/no-pending apply, live types, effective role/function ownership/grants/RLS/default EXECUTE, immutable history and tenant/value constraints.                                                                                                                                                                                             |
| Genuine actors                 | Real signup/confirmation/password owner, onboarding and genuine TOTP reviewer approval; AAL1/AAL2 owner success. Ordinary/admin-only/manager/staff/cross-shop/unaccepted/inactive/unverified/banned/deleted/OTP-only/recovery/refreshed-recovery/revoked-session and inconsistent approval denials, persisted-state verified.                                                                             |
| Projections and fields         | Exact key sets including private reason only in authorized detail; mixed/unknown/protected/nested field denial, direct table/DML/helper denial, forged offset/UTC/timezone/actor rejection and selector isolation.                                                                                                                                                                                        |
| Weekly boundary                | Version-0 no-write read; closed versus unconfigured; 1/3/4 intervals, one-minute/full-day, 24:00 placement, equal/reversed endpoints, adjacency normalization/no-op, duplicate/overlap, split overnight and Saturday/Sunday seam.                                                                                                                                                                         |
| Closure semantics              | Inclusive all-day/exclusive timed ends, overnight/multi-day, 31-day/168-hour/366-day boundaries, invalid dates, duplicate active period, overlapping identities/independent cancellation, outside-opening periods, exact start cutoff and correction/cancel history.                                                                                                                                      |
| DST                            | Verified H5 gap/fold/midnight calendar vectors, offset round trips in SQL and application helpers, 23/25-hour dates, repeated-hour two-segment interpretation fixtures, wrong offsets and process-TZ invariance. Distinguish conversion/spec tests from deferred slot/booking acceptance.                                                                                                                 |
| Entitlement                    | Before/start/end/after trial and stale status/flags, missing/inconsistent subscription, late approval, retained reads and replay; no trial reset, paid/grace rights or closure-cancellation exception.                                                                                                                                                                                                    |
| Transactions                   | Same-key concurrency yields one aggregate/receipt/event; distinct-key first-week save/version races, correction/cancel races and duplicate-period race. Replay after edits/cancel/start/expiry/unavailable entitlement returns original receipt and writes nothing; hidden-target changed-key payload reveals nothing.                                                                                    |
| Rollback and revocation        | Independent receipt/audit/weekly-history/closure-history faults preserve current state, versions and prior snapshots. Barriers prove pre-point Auth/business revocation and expiry/cutoff during waits; post-point Auth limitation and business-lock serialization; unsupported isolation/lock timeout denial.                                                                                            |
| Browser                        | Genuine owner create/read/replace/correct/cancel, explicit shop, draft-loss/cancel confirmation, ambiguous-offset choice, missing-time error, read-only expiry/timezone states, dropped committed response/exact retry, reload/refresh/logout/session isolation, keyboard/focus/status/labels, 320/390/wide layouts, CSRF/Origin/GET no-write, no sensitive logs/URL/Web Storage.                         |
| Closure and regressions        | Anonymous public shop/hours/closures/history, publication, availability/slots and bookings remain unavailable. Keep private services working; exercise shared identity/trial predicates with genuine sessions and targeted service mutation/replay; affected onboarding trial/quota/replay and reviewer outcome/audit regressions. No unrelated broad service/MFA/geography rerun without changed inputs. |

Run affected unit, lint, formatting, typecheck/build and new SQL/API/browser checks
only in the later authorized implementation. Matching hashes justify unaffected
historical evidence, never new hours behavior. Obtain **one focused independent
review** of authorization/entitlement, calendar/DST, transactions/retry/history
and data exposure; correct findings, rerun affected checks and record final hashes.

Later runtime starts with read-only selected-engine ownership checks and a fresh
baseline of all containers (including stopped), volumes and networks. Historical
**34/60/10** service cleanup counts are reference evidence, not that baseline.
Use only new owned disposable targets; fictional geography after seed-free reset,
privileged administrator/time/fault fixtures separated from ordinary assertions.
No production hooks, persistent admin provisioning, shared maintenance/prune,
Docker/WSL restart, remote Supabase or deployment. Preserve persistent
`maw3ady-local-65db96c`, ERP/MSP, image-delivery and every unrelated resource.
Finish ownership-verified cleanup/comparison with no preview. If runtime is
unavailable, retain useful offline work and identify the exact acceptance blocker.

## Approval table — approved H1–H7 on 2026-10-22

Every recommendation below is **approved**, including the detailed constraints
and limitations above, under DEC-053–059 respectively. The alternatives and
original blocking column preserve the proposal comparison, not open decisions.

| Choice                     | Recommendation                                                                                                                                                                                                 | Alternative                                                                          | Consequence                                                                                                        | Blocks? |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------- |
| H1 — Capability            | Verified live password-backed accepted owners of consistently approved shops; separate private hours authority using narrow existing identity predicates                                                       | Defer hours or specify additional delegated authority separately                     | OTP-only sessions need password login; no admin/manager override or owner MFA                                      | Yes     |
| H2 — Entitlement           | Original trial-only new writes, retained reads and authorized receipts; no expiry cancellation override                                                                                                        | Define a separate post-trial/emergency policy or wait for billing                    | Late approval may prevent setup; after expiry closures cannot be added/corrected/cancelled; booking remains closed | Yes     |
| H3 — Weekly representation | Whole-week versions, 0=Sunday, explicit unknown/closed/open, 1–3 intervals/day, minute precision, split overnight, adjacency merge and immediate committed replacement                                         | One interval/day, stable interval editors or separately specified future versions    | Clear closed-day and week-wrap meaning; no 15-minute restriction; no future recurring versions                     | Yes     |
| H4 — Closure lifecycle     | Full-day/timed future-only subtractive periods, stated domain/horizon/duration bounds, overlap allowed/exact active duplicates denied, optional private reason, versioned correction and terminal cancellation | Allow already-started edits, reopening or broader bounds under a new explicit policy | Cannot rewrite past/start-equality facts; overlapping records retain separate effects and history                  | Yes     |
| H5 — Timezone/DST          | Fixed existing Beirut zone, explicit valid timed offsets, local-date all-day boundaries, recurring wall-minute interpretation and immutable concrete instants                                                  | Defer DST-sensitive input or choose a separately specified occurrence model          | Gaps reject; folds require choice; full-day duration varies; broader ISS-006/D4 stay open                          | Yes     |
| H6 — Consistency           | Exact versions, atomic state/receipt/audit/full history, memory-only retries and fresh post-lock authorization with its explicit limitation                                                                    | Durable drafts/key recovery or stronger commit-time revocation coordination          | Reload can lose retry context; later Auth/time changes can coexist with an authorized commit                       | Yes     |
| H7 — Missing dependencies  | Add only date-fns 4.1.0 and date-fns-tz 3.2.0 plus required lock entries in later work, after scoped compatibility/security verification                                                                       | Defer, or explicitly revise the readiness requirement before using another approach  | Required libraries currently absent; no silent substitute or unrelated upgrades                                    | Yes     |

Unchanged separate gates are not choices in this table: real geography adoption/
nationwide completeness, publication, availability/booking, billing, delegation,
admin provisioning/recovery, retention/legal and production. ISS-016–020 remain
open. Staff schedules, assignments, resources, special opening/reopening overrides,
recurring holidays, notifications and broader profile management are excluded.

## Bounded implementation task ready after approval

> Implement approved H1–H7 in this contract as one private owner hours/closures
> milestone. Verify the current Git baseline and preserve inherited documentation
> and historical acceptance. Record approvals with the next available DEC IDs,
> narrowly extending only private hours authority. Deliver the two forward
> migrations/five tables/six restricted RPCs, live generated types, H7's two
> explicit dependency additions only, and the protected owner UI/actions with
> exact calendar, trial, version, retry/history and authorization timing rules.
> Complete the full acceptance matrix with genuine owner/reviewer sessions in
> owned fictional disposable targets, affected checks, one focused independent
> review and corrections. Capture a fresh resource baseline, preserve unrelated
> workloads, clean up owned resources/previews, and record failures, commands,
> hashes, scoped evidence reuse, exact changed files and final Git state. Keep
> all excluded features and separate gates open. If runtime is unavailable,
> report the specific blocker without changing the shared engine. Do not stage,
> commit, push or deploy.

Approval alone does not claim hours implementation or scheduling acceptance.
Completed service acceptance remains **isolated service mechanics with fictional
locations**; onboarding remains **onboarding mechanics verified with fictional
locations**. The original reports and their evidence-reuse distinctions are
unchanged.
