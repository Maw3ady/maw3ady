# Mawaedi — Complete Database Schema Documentation

> Phase 1 schema covering all four domains. This document supersedes the earlier `Mawaedi_Schema_Domains_1_and_2.md` and serves as the canonical schema specification.

**Document version:** 1.0 (consolidated)
**Status:** All four domains locked. Ready for migration file generation.

---

## Table of Contents

1. [Architecture & Conventions](#1-architecture--conventions)
2. [All Enums](#2-all-enums)
3. [Domain 1: Identity & Shops](#3-domain-1-identity--shops)
4. [Domain 2: Staff & Services](#4-domain-2-staff--services)
5. [Domain 2.5: Add-ons](#5-domain-25-add-ons)
6. [Domain 2.6: Resources](#6-domain-26-resources)
7. [Domain 2.7: Deposits](#7-domain-27-deposits)
8. [Domain 3: Customers](#8-domain-3-customers)
9. [Domain 3: Appointments](#9-domain-3-appointments)
10. [Domain 3: Reviews](#10-domain-3-reviews)
11. [Domain 3: Notifications](#11-domain-3-notifications)
12. [Domain 4: Subscriptions & Billing](#12-domain-4-subscriptions--billing)
13. [Domain 4: Platform & Audit](#13-domain-4-platform--audit)
14. [Domain 4: Fraud Prevention](#14-domain-4-fraud-prevention)
15. [Triggers & Functions](#15-triggers--functions)
16. [Indexes Reference](#16-indexes-reference)
17. [Implementation Notes](#17-implementation-notes)

---

## 1. Architecture & Conventions

### Core Principles

**Multi-tenant security via RLS.** Every table has Row Level Security enabled. Shop owners see only their own data. Customers see only their own appointments. Admins see everything within their permission scope. RLS policies will be designed once schema is fully stable and documented separately.

**Soft deletes** for entities needing recovery or historical analysis: `shops`, `staff`, `services`, `customers`, `addons`, `resources`. Marked with `deleted_at timestamptz` (null = active).

**Hard deletes (cascade)** for join tables and operational records.

**Historical tracking** via `*_history` tables for prices and hours. Every change creates a new row with `effective_from`/`effective_until` semantics.

**Pricing snapshots** on `appointments` and `appointment_addons` (frozen at booking time). Customer name/phone also snapshotted on appointments for historical accuracy.

**Time zones.** All timestamps stored in UTC. Display layer converts to shop timezone (default `Asia/Beirut`). DST transitions handled by application logic.

**Currency.** All monetary values in USD as `numeric(10, 2)`. LBP equivalent computed via configurable exchange rate.

**Phone numbers** normalized to E.164 format on write.

**Append-only audit log.** No updates or deletes on `audit_log` and `deposit_audit_log` tables (enforced via RLS).

### Naming Conventions

- Tables: `snake_case`, plural (`shops`, `staff_members`)
- Columns: `snake_case`
- Foreign keys: `<entity>_id` (`shop_id`, `staff_id`)
- Enums: `snake_case`, descriptive (`shop_status`, `verification_status`)
- History tables: `<entity>_history` (`service_price_history`, `shop_hours_history`)
- Snapshot fields: `<field>_snapshot` (`name_snapshot`, `customer_phone_snapshot`)

### Standard Columns

Every entity table includes:
- `id uuid primary key default gen_random_uuid()`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()` (where mutation expected)

Soft-delete entities additionally include:
- `deleted_at timestamptz`
- `deleted_by uuid references auth.users(id)`

---

## 2. All Enums

```sql
-- Geography
create type lebanese_governorate as enum (
  'akkar', 'baalbek_hermel', 'beirut', 'bekaa', 'keserwen_jbeil',
  'mount_lebanon', 'north', 'south', 'nabatieh'
);

-- Shop & Service Categories
create type shop_category as enum (
  'barber', 'hair_salon', 'nails', 'makeup', 'spa'
);

-- Shop Lifecycle
create type shop_status as enum (
  'pending', 'active', 'suspended', 'rejected'
);

create type verification_status as enum (
  'unverified', 'pending_verification', 'verified', 'verification_expired'
);

-- Roles
create type shop_member_role as enum ('owner', 'manager', 'staff');
create type admin_role as enum ('owner', 'partner', 'employee');

-- User Preferences
create type user_language as enum ('en', 'ar', 'fr');

-- Staff
create type staff_status as enum ('active', 'on_leave', 'inactive');

-- Resources
create type resource_type as enum ('room', 'station', 'equipment');

-- Deposits
create type deposit_status as enum (
  'pending', 'awaiting_review', 'confirmed', 'rejected',
  'refunded', 'forfeited', 'released', 'applied'
);

-- Appointments
create type appointment_status as enum (
  'pending_deposit', 'confirmed', 'completed', 'cancelled', 'no_show'
);

create type appointment_payment_status as enum (
  'unpaid', 'deposit_paid', 'fully_paid', 'refunded'
);

create type appointment_source as enum (
  'marketplace', 'shop_direct', 'manual'
);

create type cancelled_by_actor as enum (
  'customer', 'shop', 'system', 'admin'
);

-- Notifications
create type notification_channel as enum ('email', 'sms', 'whatsapp', 'push');

create type notification_type as enum (
  'booking_confirmation', 'booking_reminder_24h', 'booking_cancelled',
  'booking_rescheduled', 'deposit_required', 'deposit_confirmed',
  'deposit_rejected', 'deposit_deadline_warning', 'review_request',
  'account_verification', 'password_reset',
  'new_booking', 'booking_cancelled_by_customer', 'deposit_uploaded',
  'shop_approved', 'shop_suspended', 'subscription_expiring',
  'subscription_renewed', 'review_received'
);

create type notification_status as enum (
  'pending', 'sent', 'delivered', 'failed', 'bounced'
);

-- Subscriptions & Billing
create type subscription_status as enum (
  'trialing', 'active', 'past_due', 'cancelled', 'suspended', 'expired'
);

create type billing_period as enum ('monthly', 'annual');

create type invoice_status as enum (
  'draft', 'pending', 'paid', 'failed', 'refunded', 'waived', 'cancelled'
);

create type payment_method as enum (
  'whish', 'bank_transfer', 'cash', 'other'
);
```

---

## 3. Domain 1: Identity & Shops

### user_profiles

Extends `auth.users` with app-specific profile data. Created on signup via trigger.

```sql
create table user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  preferred_language user_language default 'en',
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### admin_users

Members of the Mawaedi team with platform-level access.

```sql
create table admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade unique not null,
  role admin_role not null,
  permissions jsonb default '{}'::jsonb,
  is_active boolean default true,
  created_at timestamptz default now(),
  created_by uuid references admin_users(id)
);
```

### shops

The core entity. One row per physical location.

```sql
create table shops (
  id uuid primary key default gen_random_uuid(),
  
  -- Identity
  name text not null,
  slug text not null,
  description text,
  
  -- Address
  address_line text,
  neighborhood text not null,
  city text not null,
  region lebanese_governorate not null,
  country text default 'LB',
  latitude numeric(10, 7),
  longitude numeric(10, 7),
  google_maps_url text,
  
  -- Contact & Social
  phone text,
  email text,
  website_url text,
  instagram_handle text,
  tiktok_handle text,
  facebook_handle text,
  
  -- Operations
  timezone text default 'Asia/Beirut',
  
  -- Media
  cover_photo_url text,
  logo_url text,
  
  -- Lifecycle
  status shop_status default 'pending',
  rejected_reason text,
  approved_at timestamptz,
  approved_by uuid references admin_users(id),
  
  -- Verification (annual cycle)
  verification_status verification_status default 'unverified',
  verified_at timestamptz,
  verified_by uuid references admin_users(id),
  verification_expires_at timestamptz,
  verification_notes text,
  
  -- Activity
  last_active_at timestamptz,
  
  -- Soft delete
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  unique (city, slug) -- enables /beirut/maison-dabboussi URLs
);
```

### shop_members

Many-to-many: a user can be a member of multiple shops with different roles per shop.

```sql
create table shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role shop_member_role not null,
  invited_by uuid references auth.users(id),
  invited_at timestamptz default now(),
  accepted_at timestamptz,
  is_active boolean default true,
  unique (shop_id, user_id)
);
```

### shop_categories

```sql
create table shop_categories (
  shop_id uuid references shops(id) on delete cascade,
  category shop_category not null,
  primary key (shop_id, category)
);
```

### shop_hours

Regular weekly schedule.

```sql
create table shop_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  day_of_week int not null check (day_of_week between 0 and 6),
  open_time time not null,
  close_time time not null,
  is_closed boolean default false,
  unique (shop_id, day_of_week)
);
```

### shop_hours_history

```sql
create table shop_hours_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  day_of_week int not null,
  open_time time,
  close_time time,
  is_closed boolean,
  effective_from timestamptz not null,
  effective_until timestamptz,
  changed_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

### shop_closures

One-off closures (holidays, special events, renovations).

```sql
create table shop_closures (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  check (ends_at > starts_at)
);
```

---

## 4. Domain 2: Staff & Services

### staff

Members of a shop's team. May or may not have a login account.

```sql
create table staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete set null,
  
  name text not null,
  photo_url text,
  bio text,
  specialties text[],
  years_experience int,
  
  phone text,
  email text,
  
  status staff_status default 'active',
  is_bookable boolean default true,
  display_order int default 0,
  
  last_active_at timestamptz,
  
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### staff_hours

Supports split shifts via the unique constraint on `(staff_id, day_of_week, start_time)`.

```sql
create table staff_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references staff(id) on delete cascade not null,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  unique (staff_id, day_of_week, start_time)
);
```

### staff_hours_history

```sql
create table staff_hours_history (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references staff(id) on delete cascade not null,
  day_of_week int not null,
  start_time time,
  end_time time,
  effective_from timestamptz not null,
  effective_until timestamptz,
  changed_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

### staff_time_off

```sql
create table staff_time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references staff(id) on delete cascade not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  is_paid boolean default false,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  check (ends_at > starts_at)
);
```

### services

```sql
create table services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  category shop_category not null,
  
  name text not null,
  description text,
  
  duration_minutes int not null check (duration_minutes > 0),
  buffer_minutes int default 0 check (buffer_minutes >= 0),
  
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  
  -- Deposit configuration (per service)
  requires_deposit boolean default false,
  deposit_amount_usd numeric(10, 2),
  deposit_applies_to_total boolean default true,
  deposit_refundable boolean default true,
  deposit_refund_deadline_hours int default 24,
  custom_payment_deadline_hours int 
    check (custom_payment_deadline_hours is null 
           or custom_payment_deadline_hours between 12 and 2160),
  
  is_active boolean default true,
  is_bookable_online boolean default true,
  display_order int default 0,
  photo_url text,
  
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### service_price_history

```sql
create table service_price_history (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references services(id) on delete cascade not null,
  price_usd numeric(10, 2) not null,
  duration_minutes int not null,
  effective_from timestamptz not null,
  effective_until timestamptz,
  changed_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

### staff_services

```sql
create table staff_services (
  staff_id uuid references staff(id) on delete cascade,
  service_id uuid references services(id) on delete cascade,
  custom_price_usd numeric(10, 2),
  custom_duration_minutes int,
  primary key (staff_id, service_id)
);
```

---

## 5. Domain 2.5: Add-ons

### addons

```sql
create table addons (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  
  name text not null,
  description text,
  photo_url text,
  
  duration_minutes int default 0 check (duration_minutes >= 0),
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  
  is_active boolean default true,
  display_order int default 0,
  
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### service_addons

```sql
create table service_addons (
  service_id uuid references services(id) on delete cascade,
  addon_id uuid references addons(id) on delete cascade,
  display_order int default 0,
  primary key (service_id, addon_id)
);
```

### addon_price_history

```sql
create table addon_price_history (
  id uuid primary key default gen_random_uuid(),
  addon_id uuid references addons(id) on delete cascade not null,
  price_usd numeric(10, 2) not null,
  duration_minutes int not null,
  effective_from timestamptz not null,
  effective_until timestamptz,
  changed_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

---

## 6. Domain 2.6: Resources

Resources (rooms, stations, equipment) are universal but optional. Most barbershops won't use them. Spas, nail salons, and hair salons with shared equipment will.

### resources

```sql
create table resources (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  
  name text not null,
  type resource_type not null,
  description text,
  
  is_active boolean default true,
  display_order int default 0,
  
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### service_resource_requirements

```sql
create table service_resource_requirements (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references services(id) on delete cascade not null,
  resource_type resource_type not null,
  quantity int not null default 1 check (quantity > 0),
  unique (service_id, resource_type)
);
```

### resource_unavailability

```sql
create table resource_unavailability (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid references resources(id) on delete cascade not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  check (ends_at > starts_at)
);
```

---

## 7. Domain 2.7: Deposits

### shop_deposit_settings

Per-shop default deposit configuration.

```sql
create table shop_deposit_settings (
  shop_id uuid primary key references shops(id) on delete cascade,
  default_payment_deadline_hours int not null default 48 
    check (default_payment_deadline_hours between 12 and 2160),
  payment_instructions text,
  updated_at timestamptz default now()
);
```

### deposits

```sql
create table deposits (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  reference_code text unique not null, -- 'DEP-2026-001234'
  amount_usd numeric(10, 2) not null,
  status deposit_status default 'pending',
  
  created_at timestamptz default now(),
  payment_deadline timestamptz not null,
  
  receipt_uploaded_at timestamptz,
  customer_payment_notes text,
  
  confirmed_at timestamptz,
  confirmed_by uuid references auth.users(id),
  shop_notes text,
  
  rejected_at timestamptz,
  rejected_by uuid references auth.users(id),
  rejection_reason text,
  
  refund_requested_at timestamptz,
  refund_confirmed_at timestamptz,
  refund_confirmed_by uuid references auth.users(id),
  refund_notes text,
  
  released_at timestamptz,
  release_reason text
);
```

### deposit_receipts

```sql
create table deposit_receipts (
  id uuid primary key default gen_random_uuid(),
  deposit_id uuid references deposits(id) on delete cascade not null,
  storage_path text not null,
  file_name text not null,
  file_size_bytes int not null,
  mime_type text not null check (mime_type in (
    'image/jpeg', 'image/png', 'image/webp', 'application/pdf'
  )),
  uploaded_by uuid references auth.users(id) not null,
  uploaded_at timestamptz default now(),
  deleted_at timestamptz
);
```

### deposit_audit_log

Append-only history of deposit actions.

```sql
create table deposit_audit_log (
  id uuid primary key default gen_random_uuid(),
  deposit_id uuid references deposits(id) on delete cascade not null,
  action text not null,
  performed_by uuid references auth.users(id),
  previous_status deposit_status,
  new_status deposit_status,
  notes text,
  created_at timestamptz default now()
);
```

---

## 8. Domain 3: Customers

Customers are required to register to book through the customer-facing app. Walk-in customers are still tracked (entered manually by shops) but don't have logins.

### customers

```sql
create table customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null unique,
  
  full_name text not null,
  phone text not null, -- E.164 format
  email text,
  
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  
  preferred_language user_language default 'en',
  
  marketing_consent boolean default false,
  marketing_consent_at timestamptz,
  
  is_walk_in boolean generated always as (user_id is null) stored,
  
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### shop_customers

Per-shop relationship with denormalized metrics maintained via triggers.

```sql
create table shop_customers (
  shop_id uuid references shops(id) on delete cascade,
  customer_id uuid references customers(id) on delete cascade,
  
  notes text,
  
  total_visits int default 0,
  total_spent_usd numeric(10, 2) default 0,
  no_show_count int default 0,
  cancelled_count int default 0,
  first_visit_at timestamptz,
  last_visit_at timestamptz,
  
  is_blocked boolean default false,
  blocked_reason text, -- private, never shown to customer
  blocked_at timestamptz,
  blocked_by uuid references auth.users(id),
  
  is_vip boolean default false,
  vip_notes text,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  primary key (shop_id, customer_id)
);
```

### customer_merges

Audit trail when walk-in records merge into registered accounts.

```sql
create table customer_merges (
  id uuid primary key default gen_random_uuid(),
  source_customer_id uuid references customers(id),
  target_customer_id uuid references customers(id) not null,
  merged_by uuid references auth.users(id) not null,
  reason text,
  merged_at timestamptz default now()
);
```

---

## 9. Domain 3: Appointments

The most operationally complex table. References staff, service, customer, and indirectly add-ons, resources, and deposits.

### appointments

```sql
create table appointments (
  id uuid primary key default gen_random_uuid(),
  
  shop_id uuid references shops(id) not null,
  staff_id uuid references staff(id) not null,
  service_id uuid references services(id) not null,
  customer_id uuid references customers(id) not null,
  
  -- Customer snapshot (frozen at booking time)
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  
  -- Time (ends_at includes service + addons + buffer)
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  
  -- Status
  status appointment_status not null default 'confirmed',
  payment_status appointment_payment_status not null default 'unpaid',
  source appointment_source not null,
  
  -- Pricing snapshot (frozen at booking time)
  service_price_usd numeric(10, 2) not null,
  addons_total_usd numeric(10, 2) default 0,
  total_amount_usd numeric(10, 2) not null,
  
  -- Notes
  customer_notes text,
  shop_notes text,
  
  -- Cancellation
  cancelled_at timestamptz,
  cancelled_by cancelled_by_actor,
  cancelled_by_user_id uuid references auth.users(id),
  cancellation_reason text,
  
  -- Completion
  completed_at timestamptz,
  completed_by uuid references auth.users(id),
  
  -- No-show
  marked_no_show_at timestamptz,
  marked_no_show_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  check (ends_at > starts_at),
  check (total_amount_usd >= 0)
);
```

### appointment_addons

Snapshots add-on values at booking time.

```sql
create table appointment_addons (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade not null,
  addon_id uuid references addons(id) not null,
  
  name_snapshot text not null,
  price_usd_snapshot numeric(10, 2) not null,
  duration_minutes_snapshot int not null,
  
  created_at timestamptz default now()
);
```

### appointment_resources

Records which specific resources are reserved for each booking.

```sql
create table appointment_resources (
  appointment_id uuid references appointments(id) on delete cascade,
  resource_id uuid references resources(id),
  primary key (appointment_id, resource_id)
);
```

---

## 10. Domain 3: Reviews

### reviews

One review per appointment. Aspect ratings deferred to Phase 2.

```sql
create table reviews (
  id uuid primary key default gen_random_uuid(),
  
  shop_id uuid references shops(id) not null,
  appointment_id uuid references appointments(id) on delete cascade unique not null,
  customer_id uuid references customers(id) not null,
  staff_id uuid references staff(id),
  
  rating int not null check (rating between 1 and 5),
  comment text,
  
  is_published boolean default true,
  is_flagged boolean default false,
  flagged_reason text,
  flagged_at timestamptz,
  flagged_by uuid references auth.users(id),
  
  moderated_at timestamptz,
  moderated_by uuid references admin_users(id),
  moderation_action text check (moderation_action in ('approved', 'hidden', 'deleted')),
  moderation_notes text,
  
  edited_at timestamptz,
  edit_locked_at timestamptz, -- 7 days after creation
  
  created_at timestamptz default now()
);
```

### review_responses

```sql
create table review_responses (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references reviews(id) on delete cascade unique not null,
  shop_id uuid references shops(id) not null,
  
  response text not null,
  responded_by uuid references auth.users(id) not null,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### review_reports

```sql
create table review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references reviews(id) on delete cascade not null,
  reported_by uuid references auth.users(id) not null,
  reason text not null check (reason in ('spam', 'fake', 'offensive', 'irrelevant', 'other')),
  details text,
  
  status text default 'pending' check (status in ('pending', 'resolved_kept', 'resolved_removed')),
  resolved_by uuid references admin_users(id),
  resolved_at timestamptz,
  resolution_notes text,
  
  created_at timestamptz default now()
);
```

---

## 11. Domain 3: Notifications

### notifications

Log of every notification sent. Content stored for audit/debugging.

```sql
create table notifications (
  id uuid primary key default gen_random_uuid(),
  
  recipient_user_id uuid references auth.users(id),
  recipient_email text,
  recipient_phone text,
  
  channel notification_channel not null,
  type notification_type not null,
  
  appointment_id uuid references appointments(id) on delete set null,
  shop_id uuid references shops(id) on delete set null,
  
  subject text,
  body text,
  
  status notification_status default 'pending',
  sent_at timestamptz,
  delivered_at timestamptz,
  failed_at timestamptz,
  error_message text,
  
  provider text,
  provider_message_id text,
  
  created_at timestamptz default now()
);
```

### notification_preferences

```sql
create table notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_review_requests boolean default true,
  email_marketing boolean default false,
  sms_marketing boolean default false,
  updated_at timestamptz default now()
);
```

---

## 12. Domain 4: Subscriptions & Billing

### subscriptions

One row per shop. Includes fraud prevention flag for annual refunds.

```sql
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade unique not null,
  
  billing_period billing_period not null,
  status subscription_status not null default 'trialing',
  
  -- Pricing snapshot
  price_usd numeric(10, 2) not null,
  
  -- Trial
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  
  -- Active period
  current_period_start timestamptz,
  current_period_end timestamptz,
  
  -- Cancellation
  cancel_at_period_end boolean default false,
  cancelled_at timestamptz,
  cancellation_reason text,
  
  -- Suspension
  suspended_at timestamptz,
  suspended_by uuid references admin_users(id),
  suspension_reason text,
  
  -- Grace period (7 days after payment failure)
  grace_period_ends_at timestamptz,
  
  -- Annual refund fraud prevention (one per shop, ever)
  annual_refund_used boolean default false,
  annual_refund_used_at timestamptz,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
```

### subscription_history

Lifecycle audit trail.

```sql
create table subscription_history (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references subscriptions(id) on delete cascade not null,
  shop_id uuid references shops(id) not null,
  
  event text not null check (event in (
    'created', 'trial_started', 'subscribed', 'renewed',
    'plan_changed', 'cancelled', 'reactivated', 'suspended',
    'unsuspended', 'expired', 'refunded'
  )),
  
  status_before subscription_status,
  status_after subscription_status,
  billing_period_before billing_period,
  billing_period_after billing_period,
  
  triggered_by uuid references auth.users(id),
  notes text,
  
  created_at timestamptz default now()
);
```

### invoices

Single-line invoices for Phase 1.

```sql
create table invoices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  subscription_id uuid references subscriptions(id),
  
  invoice_number text unique not null, -- 'MWD-2026-001234'
  
  period_start date not null,
  period_end date not null,
  
  subtotal_usd numeric(10, 2) not null,
  tax_amount_usd numeric(10, 2) default 0,
  total_amount_usd numeric(10, 2) not null,
  
  status invoice_status default 'pending',
  due_date date not null,
  
  paid_at timestamptz,
  payment_method payment_method,
  payment_reference text,
  
  refunded_at timestamptz,
  refunded_amount_usd numeric(10, 2),
  refund_reason text,
  
  notes text,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  check (total_amount_usd >= 0),
  check (period_end >= period_start)
);
```

### payment_attempts

```sql
create table payment_attempts (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references invoices(id) on delete cascade not null,
  
  amount_usd numeric(10, 2) not null,
  payment_method payment_method not null,
  payment_reference text,
  
  status text not null check (status in ('pending', 'succeeded', 'failed')),
  failure_reason text,
  
  initiated_at timestamptz default now(),
  completed_at timestamptz,
  
  recorded_by uuid references auth.users(id)
);
```

### billing_notifications

Tracks billing-specific notifications separately for compliance.

```sql
create table billing_notifications (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  subscription_id uuid references subscriptions(id),
  invoice_id uuid references invoices(id),
  
  type text not null check (type in (
    'trial_ending_7d', 'trial_ending_3d', 'trial_ending_1d', 'trial_ended',
    'invoice_created', 'invoice_due_soon', 'invoice_overdue',
    'payment_received', 'payment_failed',
    'subscription_renewed', 'subscription_cancelled',
    'grace_period_started', 'access_revoked'
  )),
  
  channel notification_channel not null,
  status notification_status default 'pending',
  sent_at timestamptz,
  
  created_at timestamptz default now()
);
```

---

## 13. Domain 4: Platform & Audit

### platform_settings

Single row, admin-editable.

```sql
create table platform_settings (
  id int primary key default 1,
  
  -- Pricing
  monthly_price_usd numeric(10, 2) default 35.00,
  annual_price_usd numeric(10, 2) default 357.00,
  trial_days int default 30,
  grace_period_days int default 7,
  refund_window_days int default 7,
  
  -- Currency
  lbp_exchange_rate numeric(15, 2),
  exchange_rate_updated_at timestamptz,
  exchange_rate_updated_by uuid references admin_users(id),
  
  -- Tax
  vat_rate_percentage numeric(5, 2) default 0,
  tax_id text,
  
  -- Operational
  default_deposit_deadline_hours int default 48,
  
  -- Maintenance
  maintenance_mode boolean default false,
  maintenance_message text,
  
  updated_at timestamptz default now(),
  updated_by uuid references admin_users(id),
  
  constraint single_row check (id = 1)
);

insert into platform_settings (id) values (1) on conflict do nothing;
```

### audit_log

Append-only. Captures every meaningful action by admins, shop owners, customers, and the system.

```sql
create table audit_log (
  id uuid primary key default gen_random_uuid(),
  
  actor_user_id uuid references auth.users(id),
  actor_admin_id uuid references admin_users(id),
  actor_type text check (actor_type in ('admin', 'shop_owner', 'shop_member', 'customer', 'system')),
  
  action text not null,
  entity_type text not null,
  entity_id uuid,
  
  ip_address inet,
  user_agent text,
  
  details jsonb,
  
  created_at timestamptz default now()
);
```

**RLS:** Append-only. Update and delete operations denied for all roles, including admins.

---

## 14. Domain 4: Fraud Prevention

### shop_identity_signals

Captures signals at shop registration for fraud detection. Address/location captured for context only, not used for matching.

```sql
create table shop_identity_signals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  
  -- Captured for context (not used for blocking)
  shop_address_normalized text,
  shop_latitude numeric(10, 7),
  shop_longitude numeric(10, 7),
  
  -- Used for fraud detection
  shop_phone text,
  owner_full_name text,
  owner_phone text,
  owner_national_id text, -- collected only when fraud signals trigger admin review
  owner_whish_account text, -- captured at first payment
  
  -- Device signals at signup
  signup_ip_address inet,
  signup_user_agent text,
  signup_device_fingerprint text,
  
  created_at timestamptz default now()
);
```

### fraud_review_flags

Admin review queue for soft fraud signals.

```sql
create table fraud_review_flags (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  related_shop_id uuid references shops(id),
  
  signal_type text not null check (signal_type in (
    'matching_phone', 'matching_owner_name',
    'matching_whish_account', 'matching_ip', 'matching_device',
    'rapid_resignup', 'refund_then_resignup'
  )),
  signal_strength text not null check (signal_strength in ('low', 'medium', 'high')),
  
  details jsonb,
  
  status text default 'pending' check (status in ('pending', 'cleared', 'confirmed_fraud')),
  resolved_by uuid references admin_users(id),
  resolved_at timestamptz,
  resolution_notes text,
  
  created_at timestamptz default now()
);
```

### Fraud Detection Rules (Application Logic)

**Hard blocks at signup:**
- Same `shop_phone` as an active shop → reject signup
- Same `owner_phone` as a shop with `annual_refund_used = true` → reject annual subscription (monthly still allowed)
- Same `owner_whish_account` as a shop with `annual_refund_used = true` → reject annual subscription

**Soft signals (create `fraud_review_flags` row):**
- Matching `owner_full_name` + `owner_phone` across shops
- Matching `signup_ip_address` from another recent shop signup
- Matching `signup_device_fingerprint`
- New shop signup within 7 days of another shop being cancelled with refund
- Refund-then-resignup pattern detected

**National ID collection:** Only requested when fraud_review_flags trigger and admin explicitly requests it during verification.

---

## 15. Triggers & Functions

### create_user_profile

Auto-creates a user_profiles row when auth.users gets a new entry.

```sql
create or replace function create_user_profile()
returns trigger as $$
begin
  insert into user_profiles (user_id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function create_user_profile();
```

### generate_deposit_reference

```sql
create sequence deposit_reference_seq start 1000;

create or replace function generate_deposit_reference()
returns text as $$
begin
  return 'DEP-' || extract(year from now())::text || '-' || lpad(nextval('deposit_reference_seq')::text, 6, '0');
end;
$$ language plpgsql;
```

### generate_invoice_number

```sql
create sequence invoice_number_seq start 1;

create or replace function generate_invoice_number()
returns text as $$
begin
  return 'MWD-' || extract(year from now())::text || '-' || lpad(nextval('invoice_number_seq')::text, 6, '0');
end;
$$ language plpgsql;
```

### History Triggers (to be implemented in migrations)

Pattern for all `*_history` tables:
1. On UPDATE of source row, insert into history with `effective_from = now()`
2. Set `effective_until = now()` on the previous current row
3. Capture `changed_by` from session context

Required for: `shop_hours`, `staff_hours`, `services` (price/duration), `addons` (price/duration).

### Shop Customers Aggregation Triggers

When an appointment status changes, update the corresponding `shop_customers` row:
- On `completed`: increment `total_visits`, add to `total_spent_usd`, update `last_visit_at`
- On `no_show`: increment `no_show_count`
- On `cancelled`: increment `cancelled_count`

### Subscription State Triggers

- On insert: create `subscription_history` entry with event = 'created'
- On status change: create `subscription_history` entry with the transition

---

## 16. Indexes Reference

### Domain 1
```sql
create index on shops (status) where deleted_at is null;
create index on shops (region, city) where deleted_at is null and status = 'active';
create index on shops (neighborhood) where deleted_at is null and status = 'active';
create index on shops using gist (point(longitude, latitude)) where deleted_at is null and status = 'active';
create index on shops (verification_status) where deleted_at is null;
create index on shops (last_active_at desc) where deleted_at is null and status = 'active';

create index on shop_members (user_id) where is_active = true;
create index on shop_members (shop_id) where is_active = true;

create index on shop_hours_history (shop_id, day_of_week, effective_from);
create index on shop_closures (shop_id, starts_at);
```

### Domain 2
```sql
create index on staff (shop_id, status) where deleted_at is null;
create index on staff (shop_id, is_bookable) where deleted_at is null and status = 'active';
create index on staff (user_id) where user_id is not null;

create index on staff_hours_history (staff_id, day_of_week, effective_from);
create index on staff_time_off (staff_id, starts_at);

create index on services (shop_id, category) where deleted_at is null and is_active = true;
create index on services (shop_id, is_bookable_online) where deleted_at is null and is_active = true;
create index on service_price_history (service_id, effective_from);

create index on addons (shop_id) where deleted_at is null and is_active = true;
create index on service_addons (addon_id);
create index on addon_price_history (addon_id, effective_from);

create index on resources (shop_id, type) where deleted_at is null and is_active = true;
create index on resources (shop_id) where deleted_at is null and is_active = true;
create index on service_resource_requirements (service_id);
create index on resource_unavailability (resource_id, starts_at);

create index on deposits (appointment_id);
create index on deposits (status, payment_deadline) where status = 'pending';
create index on deposits (status) where status = 'awaiting_review';
create index on deposit_receipts (deposit_id) where deleted_at is null;
create index on deposit_audit_log (deposit_id, created_at);
```

### Domain 3
```sql
create index on customers (phone);
create index on customers (user_id) where user_id is not null;
create index on customers (email) where email is not null;
create index on customers (is_walk_in);

create index on shop_customers (shop_id, last_visit_at desc);
create index on shop_customers (shop_id, is_vip) where is_vip = true;
create index on shop_customers (shop_id) where is_blocked = true;

create index on appointments (shop_id, starts_at);
create index on appointments (staff_id, starts_at);
create index on appointments (customer_id, starts_at desc);
create index on appointments (status, starts_at);
create index on appointments (shop_id, status, starts_at);
create index on appointments (source) where source = 'marketplace';

create index on appointment_addons (appointment_id);
create index on appointment_addons (addon_id);
create index on appointment_resources (resource_id);

create index on reviews (shop_id, is_published, created_at desc) where is_published = true;
create index on reviews (staff_id, is_published) where staff_id is not null and is_published = true;
create index on reviews (customer_id, created_at desc);
create index on reviews (is_flagged) where is_flagged = true;

create index on review_responses (shop_id);
create index on review_reports (status) where status = 'pending';
create index on review_reports (review_id);

create index on notifications (recipient_user_id, created_at desc);
create index on notifications (appointment_id);
create index on notifications (status, created_at) where status in ('pending', 'failed');
create index on notifications (type, sent_at);
```

### Domain 4
```sql
create index on subscriptions (shop_id);
create index on subscriptions (status, current_period_end);
create index on subscriptions (status, trial_ends_at) where status = 'trialing';
create index on subscriptions (status, grace_period_ends_at) where status = 'past_due';

create index on subscription_history (subscription_id, created_at desc);
create index on subscription_history (shop_id, created_at desc);
create index on subscription_history (event, created_at desc);

create index on invoices (shop_id, status);
create index on invoices (status, due_date);

create index on payment_attempts (invoice_id, initiated_at desc);
create index on payment_attempts (status);

create index on billing_notifications (shop_id, created_at desc);
create index on billing_notifications (subscription_id);
create index on billing_notifications (invoice_id);

create index on audit_log (entity_type, entity_id, created_at desc);
create index on audit_log (actor_user_id, created_at desc);
create index on audit_log (actor_admin_id, created_at desc) where actor_admin_id is not null;
create index on audit_log (action, created_at desc);

create index on shop_identity_signals (shop_phone);
create index on shop_identity_signals (owner_phone);
create index on shop_identity_signals (owner_national_id) where owner_national_id is not null;
create index on shop_identity_signals (owner_whish_account) where owner_whish_account is not null;

create index on fraud_review_flags (shop_id, status);
create index on fraud_review_flags (status, signal_strength) where status = 'pending';
```

---

## 17. Implementation Notes

### What's not in this document

**Row Level Security policies.** Will be designed and documented separately once development begins. The policies are critical for security and will be reviewed individually rather than as part of this schema.

**RLS policy patterns to apply:**
- `shops`, `staff`, `services`, `addons`, `resources`: shop owners and members can CRUD their own; admins can read all
- `appointments`: customers see their own; shop members see their shop's; admins see all
- `audit_log`, `deposit_audit_log`: append-only for all
- `platform_settings`: admins only
- `customers`: registered customers see their own; shops see customers via `shop_customers`

**Seed data for development.** Realistic Lebanese sample data (shops in various neighborhoods, staff with Arabic-sounding names, services across all 5 categories, sample appointments) will be created as part of the development environment setup.

**Materialized views for analytics.** The advanced analytics dashboards (a-f from the vision document) may require materialized views for performance. These will be added during the analytics implementation phase, not at initial schema setup.

### Migration ordering

When generating Supabase migration files, the order matters because of foreign key dependencies. Suggested order:

1. Enums
2. `auth.users` extensions (user_profiles trigger)
3. Domain 1 tables (shops first, then dependents)
4. Domain 2 tables (staff, services, addons, resources)
5. Domain 2.7 (deposits — note appointments FK is wired up later)
6. Domain 3 tables (customers, then appointments, then reviews and notifications)
7. Wire up the deposits → appointments FK
8. Domain 4 tables (subscriptions, invoices, settings, audit, fraud)
9. Triggers and functions
10. Indexes
11. RLS policies (separate migration)

### Performance considerations

- Partial indexes (using `where` clauses) keep indexes small and fast for common queries
- Geographic queries use PostGIS-style `point(longitude, latitude)` with GiST indexes
- Time-range queries on appointments rely on `(shop_id, starts_at)` and `(staff_id, starts_at)` composite indexes
- The denormalized counters on `shop_customers` avoid expensive aggregations for the customer list view
- Review and appointment counts could be denormalized on shops if performance becomes an issue (not done yet)

### Security considerations

- Phone numbers, national IDs, and payment references are sensitive PII
- Deposit receipts contain financial information and must use private Supabase Storage with strict RLS
- Audit logs are immutable for compliance
- The `owner_national_id` field is collected only when fraud review explicitly requires it
- All user input (especially `customer_notes`, `shop_notes`, `description` fields) must be sanitized to prevent XSS in shop-facing dashboards

---

## Schema Statistics

| Metric | Count |
|---|---|
| Total tables | 45 |
| Total enums | 16 |
| History/audit tables | 5 |
| Soft-delete entities | 6 |
| Indexes (explicit) | 50+ |
| Foreign key relationships | 70+ |
| Triggers/functions to implement | 6 |

---

## What's Next

This schema is now ready to be implemented as Supabase migration files. The recommended next steps:

1. **Set up the Supabase project** in Frankfurt region
2. **Generate migration files** from this specification, in the order described above
3. **Design RLS policies** for every table (documented separately)
4. **Create seed data** for development with realistic Lebanese examples
5. **Begin building application logic** on top of the stable schema

The schema is complete enough to support the full Phase 1 scope as defined in the Mawaedi Vision document v2.0.
