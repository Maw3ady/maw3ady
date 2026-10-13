# Shop onboarding to an owner's pending dashboard

**Date:** 2026-10-10. **Current status:** DEC-032–038 approve the bounded
onboarding mechanics, nullable neighborhoods and three committed creations per
actor per rolling 24 hours. Implementation and isolated acceptance with fictional
fixtures are authorized. Dataset, real locality mappings and nationwide
acceptance remain unapproved. Runtime evidence is recorded separately in
[SHOP_ONBOARDING.md](SHOP_ONBOARDING.md). The initial proposal began at clean `main`,
`f57d75b90e05055322ca456f2729fb6337aa6119`; this finalization preserves its seven
modified trackers/review documents and this untracked contract, with an empty index.

## Scope and sources

Deliver one local vertical slice: an already verified account submits a complete
shop application; one transaction creates its pending shop, accepted owner,
configured trial and bootstrap records; the owner can read that application's
limited pending dashboard. Existing [account authentication](ACCOUNT_AUTH.md) and
[identity permissions](IDENTITY_DATABASE.md) are the starting boundary, not proof
that any shop capability exists. Preserve the fixed persistent project
`maw3ady-local-65db96c` and immutable identity migration.

The current task governs scope, then the readiness addendum, decisions, tested
implementation and older designs. Source locations below refer to unchanged
reference files at the starting commit; their readiness labels are not evidence.

| Key    | Source and relevant locations                                                                                                                                                                     |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A      | [Readiness](../reference/00_Development_Readiness_And_Conflict_Resolution.md), §§6–10, 19, 26, 28–33, 37                                                                                          |
| D      | [Decisions](../../DECISIONS.md), DEC-009/011/012/013/022/023/024/026/027/031                                                                                                                      |
| S      | [Logical schema](../reference/Mawaedi_Schema_Complete.md), lines 80–104, 153–157, 204–295, 611–623, 995–1067, 1157–1228, 1234–1310                                                                |
| F      | [Database functions](../reference/04_Database_Functions.md), lines 368–414, 480–523, 681–770                                                                                                      |
| M      | [Migration designs](../reference/02_Migrations.md), lines 1401–1450: development-only geography example                                                                                           |
| R      | [RLS designs](../reference/03_RLS_Policies.md), lines 141–220, 1035–1138                                                                                                                          |
| H      | [Auth designs](../reference/06_Auth_Configuration.md), lines 291–303                                                                                                                              |
| V      | [Vision](../reference/Mawaedi_Vision.md), lines 18, 24–52, 76–100, 149                                                                                                                            |
| Forms  | [Forms](../reference/13_Forms_And_Validation.md), lines 42–45, 90–125, 466–544                                                                                                                    |
| API/UI | [API](../reference/07_API_Reference.md), lines 90–130; [frontend](../reference/11_Frontend_Architecture.md), lines 168–225; [design](../reference/Mawaedi_Design_Prompt.md), onboarding screen 34 |
| Tests  | [Testing designs](../reference/20_Testing_Strategy.md), lines 388–414, 469–497, 710–724; [schema/security review](SCHEMA_SECURITY_REVIEW.md), F01–F18 and D1–D6                                   |

All named local sources are available. The initial proposal did not research an
external dataset. The subsequent [geography decision study](GEOGRAPHY_DATA_DECISION.md)
compares three primary-source datasets and supplies an **unapproved** candidate
with provenance and measured gaps. No approved geography manifest exists. Its
documentation-only results below remain historical; the later mechanics task
does not import that candidate or approve individual records.

### Settled requirements and conflicts

- DEC-012/A §§8–9 already require `city`, `city_slug`, `region`, `slug` and unique
  `(city_slug, slug)`. The old `(city, slug)` constraint, global-slug helper and
  `[region]` route example are superseded. Display labels are not URL keys.
- DEC-022 fixes **30 days**, $35 monthly and $357 annually. F §13/H's creation
  sequence starts the trial **when the shop is created**, not at approval, email
  verification, account signup or first use. DEC-022 does not separately state
  the start rule; the explicit source rule applies and is not changed here.
- DEC-011 permits multiple shops per user. Exactly one initial owner means one
  accepted owner **per new shop**, not one shop per account. No customer/admin
  identity is inferred from onboarding metadata.
- A §37 puts service/staff/hours setup after shop submission/approval. V:149's
  longer wizard and API's combined Auth-signup/shop endpoint are older designs.
  This slice uses existing Auth first, then a separate complete shop submission;
  it does not atomically combine provider signup with application SQL.
- The checklist's unfinished “Shop draft creation” does not authorize partial
  database rows. S has no draft shop status; DEC-034 now settles this slice as
  component-memory drafts, with loss-of-progress messaging.

## Approved journey and completion boundary

1. Enter `/onboarding` from the existing account. Anonymous users go through
   existing login/signup/confirmation; unverified users cannot submit or read
   the pending dashboard. The server validates identity, not just middleware.
2. Complete five accessible steps: basics and proposed URL; categories; location;
   contact; review. Keep back/forward values in component memory. Show a warning
   that reload/navigation loses an unsubmitted draft. No autosave, draft row,
   localStorage, sessionStorage or cookie containing wizard data.
3. Review every field, the final normalized URL, and the 30-day countdown starting
   on submission. The URL is reserved, **not published**. Submit the whole form
   once; show validation/conflict/retry states without clearing recoverable input.
4. On committed success navigate to `/dashboard?shop=<owned-uuid>`. A timed-out
   response is an unknown outcome: retry the same submission key, or inspect the
   owner's pending applications before starting another submission.
5. `/dashboard` lists only the caller's accepted, active owner memberships for
   non-deleted pending shops. One result may be selected automatically; multiple
   results require an explicit selector. Never choose the first unrelated role
   context. Changing a URL parameter or client-selected shop grants no authority.

**Pending dashboard:** read-only application summary, categories/location/contact,
submission time, “Pending review”, reserved URL as text, trial start/end and
remaining/elapsed time. Explain that approval/operational access is unavailable in
this milestone. Reload and fresh login recover committed applications. An expired
trial does not hide the pending application, restart its clock or manufacture a
paid period. Subscription expiry jobs remain later work; derive the display from
the authoritative deadline, not merely the stored `trialing` label.

**Full operational dashboard:** deliberately absent. No calendars, services,
staff, customers, booking, analytics, billing actions, activation or operational
entitlement follows from accepted ownership or a trial. Other shop states fail
closed with a bounded unavailable/not-found response; no status-based fallback
unlocks a shell. Admin approval/provisioning/MFA, team delegation, customer
membership, payments and private uploads are outside this contract. No promised
approval deadline, external email notification or legal-agreement approval is
invented.

### Approved submission subset; neighborhood requirement pending

The user approved this field subset except neighborhood requirements. The
neighborhood model below remains a recommendation; optional catalog/media/social
fields are later work. Approval is a design decision, not implementation evidence.

| Input                        | Proposed validation and stored result                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                       | Trimmed Unicode display name, 2–100 characters, no control characters; never a source of owner/role authority                                                                                                                         |
| `slug`                       | User reviews the explicit 3–50-character normalized ASCII URL segment described below                                                                                                                                                 |
| `description`                | Optional plain text, maximum 1,000 characters; no rendered HTML                                                                                                                                                                       |
| `categories`                 | 1–5 distinct canonical values: `barber`, `hair_salon`, `nails`, `makeup`, `spa`; duplicates/unknown values rejected                                                                                                                   |
| `city_id`, `neighborhood_id` | Active catalog `city_id` required; recommend nullable `neighborhood_id` (awaiting G2 approval). Any supplied neighborhood must belong to that locality. Derive region, `city_slug` and labels in SQL; never manufacture a subdivision |
| `address_line`               | Optional trimmed plain text, maximum 200 characters                                                                                                                                                                                   |
| `phone`, `email`             | Optional contact fields as in Forms: canonical E.164-shaped phone (`+` and 8–15 digits), valid email up to 254 characters. Omitted values become null; no phone ownership/verification claim                                          |
| `request_id`                 | One UUID per final submission intent; retained across retries, never an actor or shop identifier                                                                                                                                      |

The verified account supplies the contactable applicant identity; shop contact
fields are not authentication claims. No coordinates, map lookup, social/media
URLs or file payloads in this slice. Unknown, duplicated form keys and oversized
payloads fail server validation; SQL independently validates the command's exact
allowlist, types, nullability and limits. “Complete” means this whole required
application contract, not services/hours or an approval-ready operational shop.

## D1 disposition — approved structure, outstanding data decisions

### P1: controlled geography and source of reference data

**Existing answer:** the nine canonical governorate enum values and display/slug
fields are settled. DEC-032 now approves the catalog/identifier structure, but
neither it nor A approves a city/neighborhood dataset. Keep the enum spelling, including
`keserwen_jbeil`, independent of English display labels.

**Approved structure (DEC-032):** repository-owned, versioned Maw3ady geography catalog with
stable opaque IDs, English display labels, an immutable unique `city_slug`,
governorate and active flag; neighborhoods have their own stable IDs and a parent
city/locality ID. Aliases assist selection only, never create extra URL keys.
The catalog describes product discovery localities; do not claim every entry is
an official municipality or derive IDs from translated names.

Proposed authority is a reviewed `supabase/reference-data/lebanon-geography.json`
manifest, with version, per-record provenance and reviewer sign-off. M's sample
rows are **candidate input only**. Validate/add nationwide coverage, parent
relationships, labels, transliterations and licensing/provenance before importing
any external source. Required catalog records ship through an ordered migration
in every environment, not optional development seeds or a runtime network fetch.
No fixture shop, person or admin is reference data.

For example, recommend Beirut as the URL locality and Achrafieh as its neighborhood:
the shop URL uses `/beirut/<slug>`. A's `/achrafieh/<slug>` example permits a
neighborhood-level locality but does not mandate both addresses for one location.
The final manifest must explicitly resolve these cases and the legacy Metn/Baabda
groupings; the example is not an approved catalog row. Keep `shops.city` and
`shops.neighborhood` as derived display snapshots alongside IDs, and derive
`city_slug`/`region` from the selected catalog record. Label corrections must not
silently alter identities or URLs.

Retain the resolved catalog version and immutable geography/configuration snapshots
with the created aggregate/ledger. A later catalog revision may retire choices for
new submissions but must not cascade updates into existing shops or delete their
referenced version. Stable logical IDs and versioned records are separate concepts;
replay reads its original result after current authorization, not the active catalog.

**Alternatives:** free-text geography is cheaper but permits conflicting URL keys
and labels; live geocoding/provider identifiers introduce an external dependency,
cost and mapping/license obligations. A versioned import from a separately selected
authoritative dataset is viable, but still needs Maw3ady locality mapping and
neighborhood review. Recommend the curated manifest for deterministic tests and
stable URLs, accepting maintenance work.

**Remaining data gate:** approve a reviewed initial manifest with a named
maintenance owner. The candidate and source comparison in
[GEOGRAPHY_DATA_DECISION.md](GEOGRAPHY_DATA_DECISION.md) are not that approval.
No national catalog is currently
approved; the sample's limited coverage must not silently restrict the nationwide
signup requirement to pilot cities. Reject unknown IDs without inventing fallback
locations. Schema mechanics can be developed with clearly fictional fixtures
later, but complete onboarding acceptance needs the approved real catalog.

### P2: slug normalization, uniqueness and URL lifecycle

**Approved (DEC-033):** `city_slug` comes only from the catalog, unique across URL
localities, with reserved application path segments excluded. Do not regenerate
it from a display name. Reserve at least `api`, `admin`, `account`, `dashboard`,
`onboarding`, `search`, `auth`, `login`, `signup`, `verify`, `forgot-password`,
`recover`, `reset-password`, `_next` and dot-prefixed framework paths. Catalog URL
segments use the same final ASCII grammar/length below. For submitted shop slugs: trim outer ASCII spaces,
lowercase ASCII, collapse spaces/hyphen runs to one hyphen and trim edge hyphens;
reject all other input characters, then require 3–50 characters matching
`[a-z0-9]+(-[a-z0-9]+)*`. Never truncate silently. Unicode shop names remain
valid; an optional suggestion is not authoritative and a user may supply an
ASCII slug explicitly. Server and database must agree on normalization vectors.

Keep the database unique `(city_slug, slug)` constraint for pending, rejected,
suspended and soft-deleted rows too. Two cities may use the same shop slug.
Slug availability is advisory; the final unique constraint decides concurrent
collisions. Return a generic URL-unavailable conflict, without exposing another
pending shop. No global slug uniqueness or race-prone automatic suffix loop.

**Approved first-slice boundary:** no shop rename/edit, city/neighborhood move, slug
change, delete or URL reuse command. Pending applications are read-only after
submission. Alternatives are live slug editing with redirect/history machinery,
or automatic numeric suffixing; both add behavior and reduce predictability.

**Future recommendation, not approved:** display-name changes preserve existing
URL keys; moving/changing a URL requires a separately authorized atomic command,
uniqueness across canonical and historical addresses, permanent redirect history,
cycle prevention and old-address reservation. Redirect details are a later gate
because this slice cannot change or publish URLs. First-slice immutability and
normalization are approved; future redirects are not an implementation prerequisite.

### P3: incomplete wizard drafts

**Approved (DEC-034):** component-memory drafts; persist only a successful complete
submission. This matches H:295–301/Forms' completion boundary, avoids inventing a
`draft` enum or incomplete `shops` rows, and keeps trial creation unambiguous.
Reload loses unsent work; make that explicit. On timeout retain the same request
key while mounted. After reload, the owned pending list recovers committed work,
not an incomplete draft.

**Alternatives:** a private dedicated draft table enables cross-device recovery
but needs retention, field permissions, expiry and draft-to-shop conversion;
browser persistence retains contact data on shared devices and does not solve
server idempotency. Neither is authorized by the existing unchecked draft item.
Memory-only behavior is approved; no draft migration is proposed.

## Atomic creation and authorization

### Minimum dependency order

All names below are proposed. Keep canonical enum values; do not copy the other
reference migrations. Each migration transaction creates its tables, constraints,
RLS and explicit restrictions together. Inspect actual object-creating roles,
default ACLs and inherited memberships first; restrict application-owned objects
and their creation scope, not global Supabase defaults.

| Dependency                          | Minimum content / invariants                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing identity                   | `auth.users`, existing profiles/admin table and private schema; no changes to their account permission contract                                                                                                                                                                                                                                                                                                             |
| Catalog and types                   | Controlled cities/neighborhoods, canonical `lebanese_governorate`, `shop_category`, `shop_status`, `verification_status`, `shop_member_role`, `subscription_status`, `billing_period`; no unrelated enums                                                                                                                                                                                                                   |
| `platform_settings`                 | Singleton ID 1 with server-owned trial/pricing/deposit defaults: 30 days, $35/$357, 48-hour deposit deadline; required versioned configuration, not optional seed data. Null/missing/invalid configuration fails closed                                                                                                                                                                                                     |
| `shops`                             | UUID, validated submission fields, required `city_slug`, catalog FKs, canonical lifecycle/verification/soft-delete fields and controlled timestamps; unique `(city_slug, slug)`. Retain nullable admin FKs without granting admin access                                                                                                                                                                                    |
| `shop_members`, `shop_categories`   | Unique `(shop_id, user_id)`, canonical role/accepted/active fields; category PK `(shop_id, category)`. No invitation/team commands                                                                                                                                                                                                                                                                                          |
| `subscriptions`                     | Unique non-null shop FK, canonical trial/status/period/price fields; meaningful NOT NULL/CHECK constraints, not defaults alone. Protected future paid/cancellation/suspension/refund facts null/false                                                                                                                                                                                                                       |
| `shop_deposit_settings`             | One inert bootstrap row/shop, configured 48-hour deadline within canonical 12–2160 bounds; instructions null. No deposits, payments, uploads or editable deposit settings                                                                                                                                                                                                                                                   |
| `subscription_history`, `audit_log` | One initial `created` subscription event and one `shop.application_submitted` audit event; derived actor/tenant/time; append-only, no client reads or writes. Composite `(subscription_id, shop_id)` FK prevents mismatched history                                                                                                                                                                                         |
| Private submission ledger           | `(actor_user_id, request_id)` unique, database-derived canonical-payload fingerprint and normalization version, resulting shop ID, original response snapshot and database creation time; independent shop/actor FKs, no cascade from membership removal; initial ownership is established by the command. No raw input, tokens or client access. Retain records for creation accounting and replay denial after revocation |

The inert deposit default and initial subscription history satisfy F11's bootstrap
dependencies; they do not implement billing/deposit lifecycle. Optional exchange
rates, invoices, payment attempts, fraud signals, notifications and other unused
tables are not required to create this aggregate. No all-purpose reference
initialization/history triggers are copied.

### One command and one transaction

Proposed command: `public.submit_shop_application(request_id, application)` via a
CSRF-protected Server Action and the request-scoped ordinary-user client. No
service-role application client or direct client DML is needed. Proposed result:
`shop_id`, `status`, `city_slug`, `slug`, `trial_started_at`, `trial_ends_at`,
`replayed`; no owner IDs, private settings or other applicants' facts.

1. Server calls provider `getUser()` and requires confirmed email. SQL derives
   `auth.uid()` from the authenticated request and independently verifies its
   live Auth confirmation state. Never trust `application.owner_id`, metadata,
   a selected shop ID or client-supplied verification/role claims.
2. Validate and normalize the input shape again in SQL before fingerprinting.
   Display snapshots and configuration are not client inputs to the fingerprint.
3. Serialize **all submissions for the actor**, including different/absent keys,
   with a database transaction guard before ledger lookup or allowance checks.
   Fingerprint a versioned normalized payload (sorted distinct categories,
   consistent nulls). A matching committed replay requires verified identity,
   **current active, accepted `owner` membership and a currently `pending`,
   non-deleted shop**. Re-read these facts under transaction concurrency control;
   a ledger row is never authority. A changed payload returns key-reuse conflict
   only to an otherwise authorized actor; other actors' keys expose nothing.
4. For a new request, enforce the database creation allowance described below,
   then resolve active geography and its parent/region consistency;
   validate the singleton config against the canonical 30-day/default price
   contract. Never silently fall back on missing settings. A completed authorized
   replay returns its original response snapshot even if catalog/configuration
   later changes. Use the ledger's retained normalization version; do not apply
   new-catalog eligibility or new-creation allowance to an authorized replay.
   Capture one database timestamp `t` and insert the shop with
   `pending`, `unverified`, country `LB`, timezone `Asia/Beirut`. Approval,
   verification, deletion and rejection facts are null. Derive display geography;
   enforce neighborhood/city and city/region/slug consistency with composite keys.
5. Insert exactly one owner membership: caller ID, `owner`, active, `accepted_at=t`,
   `invited_at=t`, no inviter. Insert the category set and exactly one subscription:
   `trialing`, `monthly`, configured $35 price snapshot, start `t`, end `t + 30 days`
   calculated in UTC. No paid period or invoice exists. Waiting for approval
   consumes trial time; no hidden pause, renewal or restart is allowed.
6. Insert inert defaults, initial history, audit and the completed ledger record.
   Actor is the derived caller; audit details contain IDs/result only, not tokens,
   form contact data or client-forged facts. Commit and return; redirect only after
   success. The existing Auth account/profile survive a failed shop transaction.

Use the unique city/slug constraint as the final collision arbiter across
different keys/actors. Same key + same payload under concurrent requests yields
one shop, owner, subscription, history and audit event; both callers get the
same owned result. When creation allowance remains available, different keys
with the same city/slug yield one winner and one URL-unavailable conflict, even
for the same actor. An exhausted allowance rejects first, without probing URL
availability. A deliberate different
shop/slug with a new key is permitted by multi-shop ownership, subject to bounded
creation limits. Keep committed ledger entries while their shop exists; do not
expire keys and risk duplicate creation. Current ownership is required even
when the original actor created the shop. Inactive/unaccepted/removed membership,
role downgrade, unverified identity, soft deletion, or transition to active,
suspended or rejected denies replay with `not_authorized` and no original payload.
Trial expiry alone does not deny an otherwise authorized pending-shop replay.

Use one lock order (actor guard, shop, membership) and current authorization reads
for replay; future lifecycle/revocation writers must coordinate with these row
locks. The decision is valid at its database authorization point: a revocation
committed before that point must deny; concurrent revocation must serialize, not
return a cached permission check. Never restore lifecycle/ownership, extend the
trial or rewrite catalog/configuration snapshots to make a replay succeed.

Any constraint, helper, settings, category, owner, subscription, history or audit
failure rolls back **all** new aggregate and ledger writes. Never catch an
unexpected error and return success or keep partial rows. Transport loss is not
proof of rollback. Sanitized expected conflicts must be distinguished from
timeouts/backend failures in both application feedback and tests.

Define stable errors before writing assertions: `invalid_application` (400),
`not_authorized` (401 for no identity / 403 for insufficient authority),
`shop_url_unavailable` and `submission_key_reused` (409),
`submission_limit_reached` (429, proposed policy below), and
`temporarily_unavailable` for configuration/transport failures. Server Actions
render these as typed form outcomes; direct RPC tests assert the corresponding
PostgREST status and a deliberately sanitized SQL error, never raw row details.
Unexpected backend errors remain failed tests, not an accepted conflict.

### Submission limit — recommended numbers awaiting L1 approval

Recommend **at most three committed shop creations per verified actor in a rolling
24-hour window**. Count successful ledger entries, not HTTP attempts, failed
validation, collisions, rolled-back transactions or authorized matching replays.
This permits ordinary multi-shop ownership while bounding rapid URL/trial
creation. It is a product starting policy, not a measured safe threshold or a
solution to multi-account abuse. An attempt-rate control may separately protect
infrastructure; it must not erase a committed result or make its recovery depend
on another creation allowance.

Alternatives: one creation/24 hours is tighter but obstructs legitimate multi-shop
owners; five/24 hours is less disruptive but allows more reservation spam; a
five-attempt/hour creation quota punishes typos/retries without bounding successful
creation consistently. Recommend three **committed** creations/24 hours; no number
is approved or implemented by this document.

The command boundary, not an in-memory web limiter, must enforce the allowance:

- Acquire a transaction-scoped actor guard even when no ledger/guard row exists.
  All app and direct RPC calls use this path; no bypass DML grants. Use a reviewed
  private lock row or namespaced advisory lock, with a bounded wait. A timeout is
  a retryable execution failure, never a successful denial assertion.
- Resolve an authorized matching replay **before** the new-creation quota. It
  returns the immutable original result with no new rows, allowance, audit event
  or trial. Lifecycle/owner revocation still denies, even below the quota.
- After the guard is held, obtain a database clock timestamp `t`; count retained
  committed creations with `created_at > t - 24 hours` (the exact boundary expires).
  Record a new creation at `t` in the same transaction as its aggregate. A rollback
  consumes nothing. Deletion, rejection or revocation does not refund an allowance;
  future cleanup must retain the accounting record for at least the whole window.
- With two earlier creations and two concurrent distinct-key/different-slug
  submissions by one actor, only one can commit; the other sees three after the
  first commit and receives `submission_limit_reached`. Independent actors do not
  share allowances. An initially absent guard must not permit parallel first writes.
- Return a sanitized domain result mapped to HTTP 429 for direct RPC and a typed
  form error, with database-derived `retry_after_seconds` to the oldest counted
  creation's expiry (ceil, minimum one second). No partial aggregate/ledger on
  rejection. Client clock, supplied actor, request ID and shop status cannot reset it.

The ledger's timestamp records the transaction's creation event, not an invented
PostgreSQL commit timestamp. Only committed rows enter subsequent counts. Add the
guard/accounting invariants to the proposed aggregate/command migrations; no
counter service, new auth mechanism or threshold configuration UI is needed.

### Database and field boundary

- Public tables have RLS from creation. Anonymous and unverified actors have no
  shop data/command access. Verified nonmembers may read only active geography
  projection fields and invoke submission; no pending-shop discovery.
- Accepted, active owners may SELECT only their own non-deleted pending shop's
  application projection, category list, minimal own membership and trial fields.
  Use explicit column grants/projections plus RLS. No `SELECT *`, broad table
  UPDATE, `FOR ALL`, settings/history/audit access or implicit owner/admin bypass.
- Submission is the only business mutation. Direct INSERT/UPDATE/DELETE,
  protected or mixed-field edits, membership changes, self-approval/verification,
  trial extension/paid-status/price/refund edits, deletes and spoofed audit facts
  all remain denied. Manager/staff/admin-row fixtures confer no powers here.
- Private helpers derive the caller internally; no arbitrary user-ID membership
  oracle. Keep membership policy dependencies acyclic: own membership predicate
  first, shop access based on that predicate, dependent rows based on the shop.
  `shop_id` alone never proves tenant access. Recheck membership on every server
  read and in SQL, including replay, after acceptance/activity revocation.
- Necessary definer functions use a dedicated non-login, non-superuser,
  non-BYPASSRLS owner, fixed empty `search_path`, qualified names and explicit
  narrow grants/RLS policies. It must not own the data tables or inherit a broad
  platform role. Revoke default PUBLIC/client execution atomically; grant only
  the submission signature to `authenticated`, with body authorization intact.
- Live email verification needs a narrowly reviewed helper reading only the
  caller's `auth.users.id/email_confirmed_at`. Inspect actual Auth RLS/grants on
  the future disposable target; any required SELECT/policy must target only that
  private helper role and caller row. Do not disable Auth RLS, grant client Auth
  access or trust editable metadata to avoid this check. If the platform cannot
  support this narrow contract, stop that implementation gate for review.
- Extend the existing HttpOnly/session, exact Origin/CSRF, private cache and
  sanitized-error boundary to both new routes/actions. Add only explicit
  `/onboarding` and `/dashboard` return destinations; validate dashboard selection
  separately. Apply bounded per-actor submission abuse controls; an in-process
  limiter alone is not a production control or the transaction's idempotency guard.

## Proposed implementation and acceptance plan

### Files and commands — future work only

1. After decisions/catalog approval, add ordered forward migrations after
   `20261009000001_identity_foundation.sql`: proposed suffixes
   `onboarding_reference_data`, `pending_shop_aggregate`,
   `pending_shop_submission_and_access`. Use fresh monotonically ordered timestamps.
   First installs controlled types/catalog/configuration denied by default; second
   creates the closed aggregate/ledger and constraints; third installs narrowly
   authorized functions and grants. Each migration is atomic/applied once.
2. Add `lib/shops/{validation,server,actions}.ts`, centralized
   `lib/i18n/onboarding.ts`, wizard/pending components,
   `app/(dashboard)/onboarding/page.tsx` and `app/(dashboard)/dashboard/page.tsx`.
   Extend middleware's matcher and exact return-path tests; do not create a
   second Auth/session implementation or legacy `/api/auth/signup-shop` endpoint.
3. Extend the existing harness through a reviewed **onboarding mode**, keeping its
   current identity-only modes intact. It currently allowlists one migration and
   an exact identity catalog; merely dropping extra SQL into its workdir is not a
   valid extension. Add `tests/database/onboarding-permissions.mjs`,
   `tests/api/onboarding.mjs`, `tests/e2e/onboarding.mjs` and focused validation tests.
4. On a newly authorized disposable target, reconstruct with seeds disabled,
   verify migration tracking and no-pending apply, and regenerate
   `types/database.types.ts` from that verified catalog. Preserve identity types
   and permissions; expand source manifests to cover every new input.

Proposed top-level commands, **not implemented or run by this documentation task**:

```powershell
node scripts/test-identity-db.mjs onboarding-selftest
node scripts/test-identity-db.mjs onboarding-all
npm.cmd run format:check
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test
npm.cmd run build
node scripts/test-identity-db.mjs onboarding-app-all
git diff --check
```

Build before the proposed application harness mode. The harness must invoke the
pinned project-local CLI with its owned workdir for `db reset --local --no-seed
--yes`, `migration up --local`, and scoped type generation; inspect CLI help before
finalizing invocation. Do not run these at repository root against the persistent
project. Keep Node 20.20.2/npm 10.9.2/CLI 2.110.0, sanitized subprocess environments,
free loopback bindings, ownership manifests, timeouts, uncertain-process guards,
before/after unrelated-resource inventories and scoped cleanup. No public reset
RPC, remote operations or shared-engine maintenance. Re-run affected identity,
Auth/API and account-browser regressions in that later task; today's account
evidence is a baseline, not proof of the new tenant boundary.

### Required acceptance matrix

| Check                       | Meaningful evidence and mapped review findings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A1 — migration/catalog      | Seed-free fresh reconstruction; all reference/config rows present; exact added tables/enums, constraints, RLS/default ACLs, function owner/memberships/EXECUTE/search paths; deny access after each migration; migration fault rollback and subsequent no-pending apply; generated types match. F03/F09/F11/F16                                                                                                                                                                                                                                                    |
| A2 — genuine owner journeys | Two unrelated users sign up, confirm via local mail and password-login through real Auth. Browser submission creates each user's own pending shop, exactly one accepted owner, category set, trial/default/history/audit/ledger; no customer/admin row. Reload/login recovers correct application. F04/F11/F16                                                                                                                                                                                                                                                     |
| A3 — tenant/field denials   | Genuine tokens through PostgREST and app actions: anonymous, nonmember, wrong shop, inactive/unaccepted/manager/staff fixtures denied; protected/mixed fields, direct DML, approval/trial/payment/owner/audit forgeries denied with unchanged state. Cross-shop subscription-history and geography FKs reject privileged invalid fixtures too. F01/F02/F04/F05/F16                                                                                                                                                                                                 |
| A4 — verified identity      | Unconfirmed signup cannot enter; existing genuine session whose confirmation is removed by isolated privileged fixture cannot call shop RPC/read policies. Label this state-manipulation fixture separately from real signup. Forged metadata never restores authority. Existing minimal self-profile permissions remain unchanged. F03/F04                                                                                                                                                                                                                        |
| A5 — URL/catalog            | Identical slugs in different cities succeed; normalization vectors, forbidden/reserved identifiers, unknown/inactive or mismatched geography fail. Simultaneous independent connections with distinct keys and same initially absent city/slug produce one aggregate and one specific conflict. No global suffix loop or leaked rival application. F02/F10/F16                                                                                                                                                                                                     |
| A6 — retries/lifecycle      | Concurrent matching retries create once; changed payload conflicts; actor keys are isolated; lost-response replay returns the original result. Separately revoke email confirmation, ownership activity/acceptance/role/membership, or change shop to active/suspended/rejected/soft-deleted: each replay denies without data or writes. Coordinate lifecycle/replay races. Catalog deactivation/label changes and config changes do not change an otherwise authorized original response; expired trial alone still replays without extending it. F01/F03/F11/F16 |
| A7 — rollback/defaults      | Scoped fault at owner, subscription, defaults and audit insertion leaves no aggregate/ledger; missing/invalid settings and invalid categories roll back. Preserve pre-existing Auth/profile and other owner's aggregate. Start equals creation time, deadline is exactly canonical 30 UTC days; retry never resets it. No paid period or hidden approval extension. F09/F11/F17/F18                                                                                                                                                                                |
| A8 — application/security   | Exact CSRF/Origin/redirect/extra-field denials, session isolation and private cache; no tokens/contacts in logs or shared rendered data. Keyboard/back/forward, narrow/wide views, focused errors, double-clicks, unknown-outcome retry, lost draft on reload and expired-trial pending view tested. F01/F04/F05/F16                                                                                                                                                                                                                                               |
| A9 — preservation           | Existing identity/SQL/API/account regressions still pass; source hashes, clean shutdown and owned cleanup recorded; persistent project and unrelated resource comparison preserved. F09/F16, ISS-020 supported-path evidence                                                                                                                                                                                                                                                                                                                                       |
| A10 — creation allowance    | With approved L1 numbers, test limit minus one, limit, exact 24-hour boundary, initially absent guard and synchronized distinct-key requests. Only available allowances commit; matching replay still succeeds at limit, revoked-owner replay still denies, and failures/collisions consume none. Changing shop status does not refund; another actor has its own quota. Assert exact 429/domain/retry outcome and unchanged state for app and direct RPC. F03/F11/F16                                                                                             |

A1/A5 must also cover nullable-neighborhood behavior if G2 is approved, invalid
supplied parents, duplicate locality slugs, reserved paths, source-version
provenance and documented national coverage gaps. Candidate-data validation is
not acceptance of the future catalog or database implementation.

Use synchronized independent requests/connections, not sequential calls labeled
concurrent. Privileged fixture setup/inspection is separate from ordinary
assertions. Check effective actor and exact expected SQLSTATE/HTTP/domain result;
an RLS-filtered empty read is not a successful write. A timeout, missing object,
malformed fixture, backend crash or connection loss fails acceptance. Do not
install a production failure-injection switch to test rollback.

## Remaining approval table

**Current approval update:** G2's nullable-neighborhood semantics are approved
by DEC-036, without approval of any Beirut/Achrafieh or other real mapping.
L1 is approved by DEC-037. I1 is approved by DEC-038 only for mechanics using
clearly fictional fixtures on owned disposable targets. The table below records
the previous proposal; **G1 alone remains an unapproved data gate for this slice**.
The original wider runtime scope is not a production or geography approval.

**Historical proposal:** P1's structure, P2's stated normalization/uniqueness/no-change policy, P3's
memory-only drafts and the pending-only dashboard/field subset (except neighborhood
requirements) are approved in DEC-032–035. They do not need reapproval. Only the
following decisions remain for this slice:

| Gate                              | Concrete recommendation awaiting approval                                                                                                                                                                                                                                                                                              | Consequence / implementation gate                                                                                                                                                     |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1 — source and actual catalog    | Curate GeoNames populated-place candidates with CDR/OCHA administrative cross-checks; approve a pinned, reviewed nationwide manifest, individual locality/parent/enum/label/URL mappings and a named maintenance owner. Do not adopt the raw candidate. See the [data study](GEOGRAPHY_DATA_DECISION.md).                              | Missing/ambiguous parents, duplicate names/URL keys and coverage must be reconciled before real onboarding acceptance; nine governorate labels alone are insufficient.                |
| G2 — neighborhood semantics       | Allow nullable neighborhood ID/display; offer only reviewed subdivisions. Use null when none applies/is known; no synthetic “Other”, “Central” or locality-as-neighborhood record. Recommend Beirut URL locality with Achrafieh subdivision; distinguish Metn district and Baabda town/district. Each mapping still needs G1 approval. | Explicitly reconcile S's legacy NOT NULL neighborhood example; supplied IDs must match their locality. Do not treat unknown subdivision coverage as proof that no subdivisions exist. |
| L1 — creation policy              | Three committed creations per actor per rolling 24 hours, enforced at the database command boundary; authorized matching replays exempt.                                                                                                                                                                                               | Numeric threshold remains unapproved; implement and test A10 only after selection.                                                                                                    |
| I1 — implementation/runtime scope | Implement only the ordered reference/aggregate/command migrations and verified-owner wizard/read-only pending page, with the acceptance matrix on a new isolated target.                                                                                                                                                               | Requires separate implementation authorization; this task writes documentation/candidate data only.                                                                                   |

## Other implementation gates and remaining limitations

- **Technical gates during implementation:** understood verified-email helper,
  effective grants/RLS, atomic bootstrap/idempotency and real acceptance above.
  Existing account tests do not resolve these in advance.
- **Later milestones:** D2 delegation/admin/ownership transfer, D3 platform
  blocking, D4 scheduling, D5 booking/deposit transitions, D6 private assets;
  future URL changes/redirects, persisted drafts and full subscription lifecycle.
  F06–F08/F12–F15/F17–F18 remain open beyond the narrow initial-event/value checks.
- Legacy fraud designs (S's signup phone checks/signals and identity collection)
  need a separately reconciled anti-abuse/activation contract before broader
  rollout. This minimal pending-only proposal does not claim fraud clearance,
  adopt those examples automatically or enable approval of incomplete operational
  shops. No national ID/device fingerprint collection is proposed.
- ISS-016/017/018/020 retain dependency, host and platform resolution criteria;
  ISS-019 remains open. Their historical findings are not waived by this document.
  Production, legal, external email, payment, maps, remote delivery and wider
  security gates are unchanged. Licensed candidate availability is not catalog
  approval, complete locality coverage or runtime acceptance.

## Documentation-only evidence

**Initial proposal evidence (historical):** the author inspected the current implementation, relevant references and existing
review; no application, dependency, migration, configuration or reference source
was edited. Existing account/runtime evidence is reused solely as historical
baseline. No Docker/database/WSL operation, installation, application test,
staging, commit or push is part of this task. Validation passed: new-contract
Prettier check, `git diff --check`, new-file whitespace, 64 local links including
five anchors, 26 cited source ranges and six secret/runtime ignore probes. The
scoped credential-pattern scan found zero matches in the eight documentation
deliverables. No shop implementation checkbox is completed; the index is empty.

**Finalization evidence (2026-10-10):** preserved the inherited eight-document
work; added only DEC-032–035, geography research and an explicitly unapproved
candidate/provenance pair. Fresh checks: Prettier 3.9.6 on this contract, the
geography study and metadata; Markdown links/anchors, new-file and Git whitespace,
scoped credential/runtime exclusions, and candidate/source/hash/parent/slug checks
using Node 20.20.2. All 3,722 candidate records match their pinned source; data
defects remain explicit adoption blockers in the study, not suppressed failures.
No authentication/application/runtime suites were repeated. Application files,
dependencies, migrations, persistent configuration and historical reference
documents remain unchanged; no Docker/WSL/database operation, stage, commit or push.

One local documentation-check attempt incorrectly required an explicit `Status`
line on every issue; legacy ISS-018 has none. The corrected check verifies its
unchanged text and placement under `Open issues`. No issue was reclassified to
satisfy the checker; the final scope/link/whitespace/exclusion checks passed.


## Subsequent authorized implementation — 2026-10-10

DEC-036–038 authorize nullable reviewed neighborhoods, the three-creation rolling
allowance and fictional-only isolated mechanics. The proposed command names above
are historical design sketches; actual commands and acceptance status live in
[SHOP_ONBOARDING.md](SHOP_ONBOARDING.md). `/dashboard` is a read-only view of the
caller's pending applications, with an explicit selector for multiple results.
A validated `shop` hint selects only from the current authorized projection;
foreign, malformed and duplicate hints fail closed without fallback details.

The first catalog schema stores stable IDs and version provenance, but does not
yet model multiple immutable publications for one locality. Real-catalog adoption
and later revisions require a forward publication design and reviewed mappings;
this is not permission to overwrite historical records. G1 remains open.
