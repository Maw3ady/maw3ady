# Maw3ady — Development Readiness & Conflict Resolution

> Canonical decisions and corrections to apply before starting implementation.

**Document status:** Finalized development addendum  
**Purpose:** Resolve conflicts across the existing technical documentation before coding begins.  
**Applies to:** Product vision, database schema, migrations, RLS, auth, frontend architecture, API, deployment, integrations, storage, legal, monitoring, backup, and testing documents.

---

## 1. Purpose of This Document

The existing Maw3ady documentation set is strong and detailed, but several conflicts and implementation risks were identified before development. This document resolves those conflicts and becomes the source of truth for implementation.

The main areas resolved are:

- Product and technical naming
- Domain and environment naming
- Phase 1 authentication scope
- Public URL structure
- Migration execution rules
- Availability calculation correctness
- Timezone handling
- RLS exposure for scheduling data
- Development start order

This document does not replace the full technical documentation. Instead, it acts as a correction and alignment layer that must be followed during implementation.

---

## 2. Canonical Product Naming

### Final Product Name

The canonical product name is:

```txt
Maw3ady
```

The previous spelling `Mawaedi` exists in older documentation only and should not be used in new code, environment variables, domains, emails, deployment settings, or UI copy.

### Meaning

Maw3ady is the Arabic chat-alphabet transliteration of `موعدي`, meaning “my appointment.”

### Rule

All new implementation must use:

```txt
Maw3ady
```

Do not introduce new files, constants, environment variables, database seed content, or UI labels using:

```txt
Mawaedi
```

---

## 3. Canonical Technical Naming

### Production Domain

```txt
https://maw3ady.com
```

### Staging Domain

```txt
https://staging.maw3ady.com
```

### Local Development URL

```txt
http://localhost:3000
```

### Email Addresses

Use the following email structure:

```txt
noreply@maw3ady.com
support@maw3ady.com
privacy@maw3ady.com
dpo@maw3ady.com
security@maw3ady.com
```

### Supabase Projects

```txt
maw3ady-production
maw3ady-staging
```

### Vercel Project

```txt
maw3ady
```

### Brand Copy

Use:

```txt
Maw3ady — Lebanon's booking platform for personal care services.
```

---

## 4. Existing Documentation Naming Rule

Older markdown files may still contain the word `Mawaedi`. It is not necessary to manually rewrite all historical documents immediately.

However, before any file becomes implementation input, the following global replacement must be applied:

```txt
Mawaedi → Maw3ady
mawaedi → maw3ady
mawaedi.com → maw3ady.com
```

This replacement must be applied before copying content into:

- Code
- Environment variables
- Supabase settings
- Vercel settings
- Email templates
- OAuth redirect URLs
- Legal pages
- Public UI copy

---

## 5. Phase 1 Authentication Decision

There was a conflict between the product vision and auth configuration regarding phone OTP and Apple Sign-In.

### Final Phase 1 Authentication Scope

Phase 1 includes:

```txt
Email/password authentication
Google OAuth
Email verification before first booking
Supabase session handling with secure cookies
Admin MFA with TOTP
```

### Deferred Authentication Features

The following are deferred:

```txt
Phone OTP → Phase 1.5
Magic links → Phase 2
Apple Sign-In → Phase 2 or Phase 3, unless required earlier for mobile app preparation
```

### Reason

Phone OTP introduces Twilio/SMS cost, deliverability risk, and regional setup complexity. Apple Sign-In is mainly required when launching an iOS app, which is not part of Phase 1.

For the web MVP, email/password plus Google OAuth is sufficient.

---

## 6. Email Verification Rule

Customers must verify their email before creating their first booking.

Shop owners must verify their email before accessing the full shop dashboard.

Admins must verify email and enable MFA before accessing `/admin`.

---

## 7. Canonical User Types

All users authenticate through Supabase Auth.

User type is determined by related records:

```txt
customers → customer account
shop_members → shop owner, manager, or staff access
admin_users → Maw3ady admin access
```

A single Supabase Auth user may belong to more than one role context.

Examples:

```txt
A shop owner can also book as a customer.
A user can manage multiple shops through shop_members.
An admin can also have a customer profile if needed.
```

---

## 8. Public URL Structure

There was ambiguity between `/[region]/[shopSlug]` and `/[city]/[shopSlug]`.

### Final Public Shop URL

Use:

```txt
/[citySlug]/[shopSlug]
```

Examples:

```txt
/beirut/bella-beauty
/achrafieh/bella-beauty
/jounieh/shine-nails
```

### Database Requirement

The `shops` table should store both display values and slug values:

```txt
city        → human-readable city name
city_slug   → URL-safe city identifier
region      → Lebanese governorate enum
slug        → shop URL slug
```

### Final Uniqueness Rule

Use:

```sql
unique (city_slug, slug)
```

instead of relying only on:

```sql
unique (city, slug)
```

### Why

The public URL should be clean and understandable to customers. `region` remains useful for filtering by governorate, but the URL should use the city or neighborhood-level slug because that is more natural for discovery.

---

## 9. Geography Model

### Final Geography Fields

The shop location model should include:

```txt
region          → Lebanese governorate enum
city            → display city name
city_slug       → URL-safe city slug
neighborhood    → display neighborhood name
address_line    → optional street/building details
latitude        → optional map coordinate
longitude       → optional map coordinate
google_maps_url → optional
```

### Search Filters

Customer discovery should support:

```txt
category
region
city
neighborhood
search query
near me / distance search
verified only
```

### Launch Focus

The platform remains nationwide-ready from day one, but initial marketing focus is:

```txt
Beirut + Mount Lebanon
```

---

## 10. Migration Strategy Resolution

The migration documentation previously stated that every migration is idempotent and safe to run multiple times. This is not fully accurate because normal SQL migrations often include statements such as `create type`, `create table`, and `create sequence`, which can fail if rerun against the same database.

### Final Rule

Maw3ady migrations must be:

```txt
Clean-reset safe
Ordered
Tested locally
Applied once per environment
```

They do not need to be endlessly rerunnable against the same already-migrated database.

### Local Development Validation

Before remote deployment, always run:

```bash
supabase db reset
```

This must successfully rebuild the database from zero.

### Staging Deployment

Before production deployment, always push migrations to staging first:

```bash
supabase db push --db-url <staging-db-url>
```

### Production Deployment

Only after staging passes:

```bash
supabase db push --db-url <production-db-url>
```

### Recommended Wording Change

Replace:

```txt
Each migration is idempotent and safe to run multiple times.
```

with:

```txt
Each migration is ordered and clean-reset safe. Migrations are designed to rebuild a fresh local database through `supabase db reset` and are applied once per remote environment through Supabase migration tracking.
```

---

## 11. Enum Migration Rule

PostgreSQL enum creation should be handled carefully.

### Recommended Enum Pattern

Use a `DO $$` block if enum creation must be rerun-safe:

```sql
do $$
begin
  if not exists (select 1 from pg_type where typname = 'shop_status') then
    create type shop_status as enum ('pending', 'active', 'suspended', 'rejected');
  end if;
end $$;
```

### Simpler Option

For normal Supabase migrations, plain `create type` is acceptable if the migration is applied only once and verified through `supabase db reset`.

---

## 12. Availability Calculation Correction

The availability engine is the most important business logic in the platform. The original algorithm is conceptually correct, but the interval conflict logic must be corrected.

### Final Overlap Rule

Any time-based conflict must use true interval overlap logic:

```txt
existing.starts_at < requested.ends_at
AND existing.ends_at > requested.starts_at
```

This applies to:

```txt
Appointments
Shop closures
Staff time off
Resource unavailability
Resource bookings
```

### Correct SQL Pattern

Use:

```sql
where starts_at < p_requested_end
  and ends_at > p_requested_start
```

Do not use only:

```sql
starts_at >= date_from
ends_at <= date_to
```

because that misses events that partially overlap the search window.

---

## 13. Availability Window Query Rule

When loading conflicts for a search range, use:

```sql
where starts_at < date_to
  and ends_at > date_from
```

Example:

```ts
const { data: existingAppointments } = await supabase
  .from('appointments')
  .select('staff_id, starts_at, ends_at')
  .in('staff_id', candidateStaffIds)
  .in('status', ['confirmed', 'pending_deposit'])
  .lt('starts_at', date_to)
  .gt('ends_at', date_from);
```

This catches appointments that:

```txt
Start before the range and end inside it
Start inside the range and end after it
Fully contain the range
Are fully inside the range
```

---

## 14. Timezone Handling Rule

All timestamps are stored in UTC.

All business-hour calculations must be performed in the shop’s timezone.

The default shop timezone is:

```txt
Asia/Beirut
```

### Do Not Rely on Server-Local Date Methods

Avoid using plain:

```ts
date.getDay()
date.setHours()
```

for business rules unless the date has already been converted to the shop timezone.

### Required Approach

Use timezone-aware helpers based on:

```txt
date-fns
date-fns-tz
```

Availability calculation must determine:

```txt
The shop-local date
The shop-local day of week
The shop-local opening time
The shop-local closing time
The final UTC slot start/end
```

### Reason

The server timezone may not match Lebanon. Also, Lebanon has daylight-saving changes, which can affect appointment calculations.

---

## 15. Slot Generation Rule

Slots are generated in shop-local time and saved/returned in UTC.

### Default Slot Interval

```txt
15 minutes
```

### Example

If a shop is open from:

```txt
10:00 to 18:00 Asia/Beirut
```

and the service duration is:

```txt
60 minutes
```

then the final possible slot starts at:

```txt
17:00 Asia/Beirut
```

because it ends at 18:00.

The API response should return UTC timestamps, and the frontend should display them in the shop timezone.

---

## 16. Staff “Any Available” Rule

When the customer does not choose a specific staff member, `staff_id` is null in the request.

The system must:

```txt
Find all active, bookable staff who can perform the selected service
Check each staff member’s working hours
Exclude time off
Exclude conflicting appointments
Return the slot if at least one staff member is available
```

At booking confirmation time, the system must assign one actual staff member.

### Recommended Assignment Rule for Phase 1

Use the first available staff member ordered by:

```txt
display_order ASC
then fewest appointments that day
then created_at ASC
```

This can be optimized later.

---

## 17. Resource Availability Rule

Some services require resources such as:

```txt
room
station
equipment
```

A slot is available only if:

```txt
Available resource count >= required quantity
```

for the full appointment duration.

Resource conflicts must use the same interval overlap rule:

```txt
resource_booking.starts_at < requested.ends_at
AND resource_booking.ends_at > requested.starts_at
```

---

## 18. RLS Scheduling Privacy Correction

The original RLS plan allowed some public access to staff scheduling data for availability calculation.

### Final Decision

Raw scheduling data should not be publicly exposed.

The following tables should not be publicly readable:

```txt
staff_hours
staff_time_off
resource_unavailability
appointment_resources
appointments
```

### Public Users Should Only Receive

```txt
Available time slots
Available staff for a slot, if needed
Public staff profile information
Public service information
Public shop hours, if displayed on the shop profile
```

### Implementation Approach

Availability should be calculated through one of the following:

```txt
Next.js server route using server-side Supabase access
Supabase RPC security definer function
Supabase Edge Function
```

The response must expose only the final availability result, not the raw internal schedules.

---

## 19. Public Shop Data Rule

Unauthenticated users may view only public marketplace data.

### Public Data Includes

```txt
Active shops
Shop categories
Shop public profile
Shop public photos
Public services
Public add-ons
Public staff profiles
Published reviews
General shop opening hours
Available booking slots
```

### Public Data Does Not Include

```txt
Customer records
Appointment records
Staff private schedules
Staff time off
Deposit receipts
Verification documents
Internal analytics
Billing records
Audit logs
Fraud records
Admin records
```

---

## 20. Deposit Receipt Privacy Rule

Deposit receipts are private files.

They must be stored in:

```txt
deposit-receipts
```

The bucket must remain private.

Access is limited to:

```txt
The customer who uploaded the receipt
Shop owner/manager of the related shop
Admins
Service role
```

Public URLs must not be used for deposit receipts.

Use signed URLs with short expiry when displaying receipt files.

---

## 21. Verification Document Privacy Rule

Verification documents are private files.

They must be stored in:

```txt
verification-documents
```

Access is limited to:

```txt
Shop owner/manager of the related shop
Admins
Service role
```

Public URLs must never be generated for verification documents.

---

## 22. Booking Creation Rule

Booking creation must be transactional.

A booking must not be created unless all of the following are true at transaction time:

```txt
Shop is active
Service is active
Service is bookable online
Customer is authenticated
Customer email is verified
Customer is not blocked by the shop/platform
Selected staff can perform the service, if staff was selected
At least one staff member is available, if staff was not selected
Required resources are available
Requested slot does not conflict with existing appointments
Requested time is within shop hours
Requested time is within staff hours
Requested time is not during shop closure
Requested time is not during staff time off
```

### Final Implementation Rule

The availability check must be repeated during booking creation.

Do not rely only on the previously displayed slot.

---

## 23. Booking Conflict Prevention

The database must protect against double booking.

### Recommended Phase 1 Protection

At minimum:

```txt
Use a transaction or RPC for booking creation
Lock relevant appointment/staff/resource rows where possible
Recheck conflicts inside the transaction
Insert appointment only after recheck passes
```

### Future Improvement

Use PostgreSQL exclusion constraints with `tstzrange` for stronger prevention of overlapping appointments per staff/resource.

This can be added after the MVP if transaction logic becomes difficult to maintain.

---

## 24. Deposit Booking Status Rule

If a service requires a deposit, the appointment starts as:

```txt
pending_deposit
```

If no deposit is required, the appointment starts as:

```txt
confirmed
```

A deposit-required appointment holds the slot immediately after creation.

If the deposit deadline passes without confirmation, the system cancels the appointment and releases the slot.

---

## 25. Payment Scope Resolution

### Phase 1 Subscription Payments

Shop subscriptions use Whish Money payment links.

### Phase 1 Service/Deposit Payments

Customer service payments and deposits are offline only.

Examples:

```txt
Cash
Whish person-to-person
OMT
Bank transfer
Other shop-provided method
```

Maw3ady does not process customer service payments in Phase 1.

### Important Distinction

Whish integration in Phase 1 is for:

```txt
Shop subscription billing
```

not:

```txt
Customer deposit processing
```

---

## 26. Subscription Billing Rule

Phase 1 does not support automatic recurring billing.

Instead:

```txt
Monthly or annual invoice is generated
Whish payment link is created
Shop pays manually
Whish webhook confirms payment
Subscription period is updated
```

If payment fails or is not received:

```txt
7-day grace period applies
After grace period, subscription becomes past_due or suspended
```

---

## 27. Phase 1 Feature Scope Resolution

Phase 1 should remain focused on the minimum complete marketplace loop.

### Phase 1 Must Include

```txt
Customer registration and login
Shop owner registration and login
Shop onboarding
Admin approval
Shop public profile
Service management
Staff management
Shop hours
Availability calculation
Customer booking flow
Appointment management
Deposit receipt upload
Shop dashboard
Admin dashboard
Subscription billing through Whish payment links
Transactional emails
Basic analytics
Audit logging
```

### Phase 1 Should Not Include

```txt
SMS reminders
WhatsApp notifications
Arabic UI
French UI
Mobile apps
Loyalty programs
Marketing automation
Predictive analytics
Online customer deposit processing
Product sales / e-commerce
Tattoo shops
```

---

## 28. Frontend Architecture Resolution

Use one Next.js 15 application with App Router.

### Route Groups

```txt
(marketing)    → public landing pages
(auth)         → login/signup flows
(customer)     → public discovery and customer account
(dashboard)    → shop dashboard
(admin)        → platform admin
api            → route handlers, webhooks, cron
```

### Final Customer Route Structure

```txt
/
/search
/[citySlug]/[shopSlug]
/[citySlug]/[shopSlug]/book
/account
/account/bookings
```

### Final Dashboard Structure

```txt
/dashboard
/dashboard/calendar
/dashboard/appointments
/dashboard/services
/dashboard/staff
/dashboard/customers
/dashboard/reviews
/dashboard/analytics
/dashboard/settings
/dashboard/billing
/onboarding
```

### Final Admin Structure

```txt
/admin
/admin/shops
/admin/shops/[id]
/admin/subscriptions
/admin/fraud
/admin/audit
/admin/team
```

---

## 29. UI Language Rule

Phase 1 UI language is:

```txt
English only
```

However, code must remain i18n-ready.

### Rule

Do not hardcode major UI strings directly inside JSX.

Use a central English strings file or translation helper.

### CSS Rule

Use logical CSS/Tailwind properties where possible:

```txt
ms instead of ml
me instead of mr
ps instead of pl
pe instead of pr
text-start instead of text-left
text-end instead of text-right
```

This protects the future Arabic RTL implementation.

---

## 30. Design System Rule

The canonical brand colors are:

```txt
Primary:   #204a43
Secondary: #76957e
Accent:    #ba3531
Warm:      #e0ab93
```

Use:

```txt
Primary teal for brand identity and navigation
Accent red for primary calls-to-action
Sage green for secondary states and calm accents
Peach for warm backgrounds and soft highlights
```

Do not turn the product into a pink beauty app. The intended style is:

```txt
Modern editorial meets Levantine warmth
```

---

## 31. File Upload Rule

All image uploads must be validated on both client and server.

### Allowed Public Image Types

```txt
image/jpeg
image/png
image/webp
```

### Deposit Receipt Types

```txt
image/jpeg
image/png
image/webp
application/pdf
```

### Verification Document Types

```txt
image/jpeg
image/png
application/pdf
```

### File Size Limits

```txt
Shop photos:              5 MB
Staff photos:             5 MB
Service photos:           5 MB
Add-on photos:            5 MB
Customer avatars:         2 MB
Deposit receipts:         5 MB
Verification documents:   10 MB
```

---

## 32. Security Baseline

Phase 1 must include:

```txt
Supabase RLS on every table
Server-side validation with Zod
CSRF protection for mutations
Webhook signature verification
Admin MFA
Private buckets for sensitive files
Rate limiting on auth and sensitive endpoints
Cloudflare Turnstile on high-risk forms
Sentry for error monitoring
Audit logging for sensitive admin/shop actions
```

No frontend code may use:

```txt
SUPABASE_SERVICE_ROLE_KEY
```

The service role key must only exist in trusted server-side environments.

---

## 33. Testing Priority

Testing should focus on high-risk areas.

### Must-Test Areas

```txt
Availability calculation
Booking creation
Deposit deadline cancellation
Subscription lifecycle
Timezone conversion
Price/deposit calculations
RLS policies
Auth redirects
Admin access control
File upload validation
Whish webhook idempotency
```

### E2E Critical Flows

```txt
Customer signs up and books appointment
Shop owner signs up and creates shop
Admin approves shop
Shop owner adds service/staff/hours
Customer uploads deposit receipt
Shop confirms deposit
Shop subscription payment succeeds through webhook simulation
```

---

## 34. Monitoring Baseline

Before production launch, configure:

```txt
Sentry
PostHog
Vercel Analytics
Supabase database monitoring
External uptime check
Basic alerting by email or Slack
```

Do not wait until after launch to add monitoring.

---

## 35. Backup Baseline

Before production launch:

```txt
Upgrade Supabase to Pro
Enable daily backups
Confirm PITR availability
Create off-site database backup process
Back up private storage buckets
Store secrets in a password manager
Document restore process
Test restore at least once before launch
```

Untested backups should be treated as unreliable.

---

## 36. Legal Baseline

Before public launch, prepare and review:

```txt
Privacy Policy
Terms of Service for customers
Shop Owner Agreement
Acceptable Use Policy
Cookie Policy
Refund Policy
Data Processing Addendum
```

Because data is hosted in Frankfurt and users are in Lebanon, final legal documents should be reviewed by a qualified lawyer familiar with Lebanese law and GDPR considerations.

---

## 37. Development Start Order

Do not start by building all features horizontally.

Start with one complete vertical slice.

### Sprint 0 — Technical Foundation

```txt
Create Next.js 15 project
Install Tailwind and shadcn/ui
Configure Supabase local development
Create migration files from schema docs
Run supabase db reset successfully
Generate Supabase TypeScript types
Configure auth helpers
Create base layouts
Create health check endpoint
Set up linting, formatting, and tests
```

### Sprint 1 — Shop Signup and Admin Approval

```txt
Shop owner signup
Email verification
Shop creation
Shop owner membership creation
Trial subscription creation
Basic dashboard shell
Admin login
Admin shop approval queue
Approve/reject shop
```

### Sprint 2 — Shop Setup

```txt
Shop profile editing
Categories
Services
Staff
Shop hours
Photos
Public shop profile page
```

### Sprint 3 — Availability and Booking

```txt
Availability calculation
Customer signup/login
Booking flow
Appointment transaction
Conflict prevention
Booking confirmation email
Shop appointment dashboard
```

### Sprint 4 — Deposits and Billing

```txt
Deposit requirement flow
Receipt upload
Shop deposit review
Deposit deadline job
Whish subscription payment link
Whish webhook
Invoice/subscription update
```

### Sprint 5 — Hardening

```txt
RLS testing
E2E tests
Monitoring
Security headers
Rate limits
Legal pages
Backup verification
Production deployment checklist
```

---

## 38. Definition of Development-Ready

The project is considered development-ready only when:

```txt
The canonical name Maw3ady is used in all implementation settings
Supabase local runs successfully
All migrations apply through supabase db reset
Auth scope is finalized
Public URL structure is finalized
Availability overlap logic is corrected
Scheduling data exposure through RLS is corrected
The first vertical slice is planned
Environment variables are listed
Secrets storage is prepared
```

---

## 39. Final Implementation Principle

The first real milestone is not:

```txt
Finish the backend
Finish the frontend
Finish the database
```

The first real milestone is:

```txt
A shop can onboard, an admin can approve it, a customer can book an appointment, and the shop can see that appointment.
```

Everything else should be built around that core loop.

---

## 40. Final Source of Truth Statement

If another document conflicts with this one, this document wins for implementation decisions.

After the conflicting file is updated, the conflict is considered resolved.
