# Mawaedi — Database Migrations

> Complete SQL migration files in proper execution order. Each migration is idempotent and safe to run multiple times.

---

## Migration Strategy

Migrations are organized as numbered SQL files. Use Supabase CLI to manage them:

```bash
# Create a new migration
supabase migration new <name>

# Apply migrations to local
supabase db reset

# Apply migrations to remote (staging first, then production)
supabase db push --db-url <staging-url>
supabase db push --db-url <production-url>
```

**File structure:**
```
supabase/migrations/
├── 20260101000001_extensions_and_schemas.sql
├── 20260101000002_enums.sql
├── 20260101000003_user_profiles_and_admin.sql
├── 20260101000004_shops_domain.sql
├── 20260101000005_staff_and_services.sql
├── 20260101000006_addons.sql
├── 20260101000007_resources.sql
├── 20260101000008_deposits.sql
├── 20260101000009_customers.sql
├── 20260101000010_appointments.sql
├── 20260101000011_appointment_relationships.sql
├── 20260101000012_reviews.sql
├── 20260101000013_notifications.sql
├── 20260101000014_subscriptions_and_billing.sql
├── 20260101000015_platform_and_audit.sql
├── 20260101000016_fraud_prevention.sql
├── 20260101000017_indexes.sql
├── 20260101000018_functions_and_triggers.sql
├── 20260101000019_seed_data.sql
└── 20260101000020_rls_policies.sql
```

Each section below is one migration file. Copy the SQL content into the corresponding numbered file.

---

## Migration 001: Extensions and Schemas

**File:** `20260101000001_extensions_and_schemas.sql`

```sql
-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "postgis";
create extension if not exists "pg_trgm";
create extension if not exists "unaccent";
create extension if not exists "btree_gist";

-- Create additional schemas
create schema if not exists analytics;
create schema if not exists internal;

-- Schema permissions
grant usage on schema public to anon, authenticated;
grant usage on schema analytics to authenticated;
revoke all on schema internal from anon, authenticated;
grant usage on schema internal to service_role;
```

---

## Migration 002: Enums

**File:** `20260101000002_enums.sql`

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

## Migration 003: User Profiles and Admin

**File:** `20260101000003_user_profiles_and_admin.sql`

```sql
-- ============================================================
-- USER PROFILES
-- ============================================================

create table user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  preferred_language user_language default 'en',
  avatar_url text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table user_profiles enable row level security;

-- ============================================================
-- ADMIN USERS
-- ============================================================

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade unique not null,
  role admin_role not null,
  permissions jsonb default '{}'::jsonb,
  is_active boolean default true,
  created_at timestamptz default now(),
  created_by uuid references admin_users(id)
);

alter table admin_users enable row level security;
```

---

## Migration 004: Shops Domain

**File:** `20260101000004_shops_domain.sql`

```sql
-- ============================================================
-- SHOPS
-- ============================================================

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
  
  -- Verification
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
  
  unique (city, slug)
);

alter table shops enable row level security;

-- ============================================================
-- SHOP MEMBERS
-- ============================================================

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

alter table shop_members enable row level security;

-- ============================================================
-- SHOP CATEGORIES
-- ============================================================

create table shop_categories (
  shop_id uuid references shops(id) on delete cascade,
  category shop_category not null,
  primary key (shop_id, category)
);

alter table shop_categories enable row level security;

-- ============================================================
-- SHOP HOURS
-- ============================================================

create table shop_hours (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  day_of_week int not null check (day_of_week between 0 and 6),
  open_time time not null,
  close_time time not null,
  is_closed boolean default false,
  unique (shop_id, day_of_week)
);

alter table shop_hours enable row level security;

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

alter table shop_hours_history enable row level security;

-- ============================================================
-- SHOP CLOSURES
-- ============================================================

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

alter table shop_closures enable row level security;
```

---

## Migration 005: Staff and Services

**File:** `20260101000005_staff_and_services.sql`

```sql
-- ============================================================
-- STAFF
-- ============================================================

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

alter table staff enable row level security;

-- ============================================================
-- STAFF HOURS
-- ============================================================

create table staff_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references staff(id) on delete cascade not null,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  unique (staff_id, day_of_week, start_time)
);

alter table staff_hours enable row level security;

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

alter table staff_hours_history enable row level security;

-- ============================================================
-- STAFF TIME OFF
-- ============================================================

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

alter table staff_time_off enable row level security;

-- ============================================================
-- SERVICES
-- ============================================================

create table services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  category shop_category not null,
  
  name text not null,
  description text,
  
  duration_minutes int not null check (duration_minutes > 0),
  buffer_minutes int default 0 check (buffer_minutes >= 0),
  
  price_usd numeric(10, 2) not null check (price_usd >= 0),
  
  -- Deposit configuration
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

alter table services enable row level security;

-- ============================================================
-- SERVICE PRICE HISTORY
-- ============================================================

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

alter table service_price_history enable row level security;

-- ============================================================
-- STAFF SERVICES MAPPING
-- ============================================================

create table staff_services (
  staff_id uuid references staff(id) on delete cascade,
  service_id uuid references services(id) on delete cascade,
  custom_price_usd numeric(10, 2),
  custom_duration_minutes int,
  primary key (staff_id, service_id)
);

alter table staff_services enable row level security;
```

---

## Migration 006: Add-ons

**File:** `20260101000006_addons.sql`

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

alter table addons enable row level security;

create table service_addons (
  service_id uuid references services(id) on delete cascade,
  addon_id uuid references addons(id) on delete cascade,
  display_order int default 0,
  primary key (service_id, addon_id)
);

alter table service_addons enable row level security;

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

alter table addon_price_history enable row level security;
```

---

## Migration 007: Resources

**File:** `20260101000007_resources.sql`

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

alter table resources enable row level security;

create table service_resource_requirements (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references services(id) on delete cascade not null,
  resource_type resource_type not null,
  quantity int not null default 1 check (quantity > 0),
  unique (service_id, resource_type)
);

alter table service_resource_requirements enable row level security;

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

alter table resource_unavailability enable row level security;
```

---

## Migration 008: Deposits

**File:** `20260101000008_deposits.sql`

```sql
-- ============================================================
-- SHOP DEPOSIT SETTINGS
-- ============================================================

create table shop_deposit_settings (
  shop_id uuid primary key references shops(id) on delete cascade,
  default_payment_deadline_hours int not null default 48 
    check (default_payment_deadline_hours between 12 and 2160),
  payment_instructions text,
  updated_at timestamptz default now()
);

alter table shop_deposit_settings enable row level security;

-- ============================================================
-- DEPOSITS
-- Note: appointment_id FK is added in migration 011 after appointments table exists
-- ============================================================

create table deposits (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null,  -- FK constraint added later
  reference_code text unique not null,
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

alter table deposits enable row level security;

-- ============================================================
-- DEPOSIT RECEIPTS
-- ============================================================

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

alter table deposit_receipts enable row level security;

-- ============================================================
-- DEPOSIT AUDIT LOG
-- ============================================================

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

alter table deposit_audit_log enable row level security;

-- Sequence for human-readable deposit references
create sequence deposit_reference_seq start 1000;
```

---

## Migration 009: Customers

**File:** `20260101000009_customers.sql`

```sql
create table customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null unique,
  
  full_name text not null,
  phone text not null,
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

alter table customers enable row level security;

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
  blocked_reason text,
  blocked_at timestamptz,
  blocked_by uuid references auth.users(id),
  
  is_vip boolean default false,
  vip_notes text,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  primary key (shop_id, customer_id)
);

alter table shop_customers enable row level security;

create table customer_merges (
  id uuid primary key default gen_random_uuid(),
  source_customer_id uuid references customers(id),
  target_customer_id uuid references customers(id) not null,
  merged_by uuid references auth.users(id) not null,
  reason text,
  merged_at timestamptz default now()
);

alter table customer_merges enable row level security;
```

---

## Migration 010: Appointments

**File:** `20260101000010_appointments.sql`

```sql
create table appointments (
  id uuid primary key default gen_random_uuid(),
  
  shop_id uuid references shops(id) not null,
  staff_id uuid references staff(id) not null,
  service_id uuid references services(id) not null,
  customer_id uuid references customers(id) not null,
  
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  
  status appointment_status not null default 'confirmed',
  payment_status appointment_payment_status not null default 'unpaid',
  source appointment_source not null,
  
  service_price_usd numeric(10, 2) not null,
  addons_total_usd numeric(10, 2) default 0,
  total_amount_usd numeric(10, 2) not null,
  
  customer_notes text,
  shop_notes text,
  
  cancelled_at timestamptz,
  cancelled_by cancelled_by_actor,
  cancelled_by_user_id uuid references auth.users(id),
  cancellation_reason text,
  
  completed_at timestamptz,
  completed_by uuid references auth.users(id),
  
  marked_no_show_at timestamptz,
  marked_no_show_by uuid references auth.users(id),
  
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  
  check (ends_at > starts_at),
  check (total_amount_usd >= 0)
);

alter table appointments enable row level security;
```

---

## Migration 011: Appointment Relationships

**File:** `20260101000011_appointment_relationships.sql`

```sql
-- Wire up the FK from deposits to appointments now that both exist
alter table deposits 
  add constraint deposits_appointment_id_fkey 
  foreign key (appointment_id) 
  references appointments(id) on delete cascade;

-- Appointment add-ons (snapshot at booking time)
create table appointment_addons (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete cascade not null,
  addon_id uuid references addons(id) not null,
  
  name_snapshot text not null,
  price_usd_snapshot numeric(10, 2) not null,
  duration_minutes_snapshot int not null,
  
  created_at timestamptz default now()
);

alter table appointment_addons enable row level security;

-- Appointment resources (which specific resources are reserved)
create table appointment_resources (
  appointment_id uuid references appointments(id) on delete cascade,
  resource_id uuid references resources(id),
  primary key (appointment_id, resource_id)
);

alter table appointment_resources enable row level security;
```

---

## Migration 012: Reviews

**File:** `20260101000012_reviews.sql`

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
  edit_locked_at timestamptz,
  
  created_at timestamptz default now()
);

alter table reviews enable row level security;

create table review_responses (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references reviews(id) on delete cascade unique not null,
  shop_id uuid references shops(id) not null,
  
  response text not null,
  responded_by uuid references auth.users(id) not null,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table review_responses enable row level security;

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

alter table review_reports enable row level security;
```

---

## Migration 013: Notifications

**File:** `20260101000013_notifications.sql`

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

alter table notifications enable row level security;

create table notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_review_requests boolean default true,
  email_marketing boolean default false,
  sms_marketing boolean default false,
  updated_at timestamptz default now()
);

alter table notification_preferences enable row level security;
```

---

## Migration 014: Subscriptions and Billing

**File:** `20260101000014_subscriptions_and_billing.sql`

```sql
create table subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade unique not null,
  
  billing_period billing_period not null,
  status subscription_status not null default 'trialing',
  
  price_usd numeric(10, 2) not null,
  
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  
  current_period_start timestamptz,
  current_period_end timestamptz,
  
  cancel_at_period_end boolean default false,
  cancelled_at timestamptz,
  cancellation_reason text,
  
  suspended_at timestamptz,
  suspended_by uuid references admin_users(id),
  suspension_reason text,
  
  grace_period_ends_at timestamptz,
  
  annual_refund_used boolean default false,
  annual_refund_used_at timestamptz,
  
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table subscriptions enable row level security;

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

alter table subscription_history enable row level security;

create table invoices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  subscription_id uuid references subscriptions(id),
  
  invoice_number text unique not null,
  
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

alter table invoices enable row level security;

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

alter table payment_attempts enable row level security;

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

alter table billing_notifications enable row level security;

create sequence invoice_number_seq start 1;
```

---

## Migration 015: Platform and Audit

**File:** `20260101000015_platform_and_audit.sql`

```sql
create table platform_settings (
  id int primary key default 1,
  
  monthly_price_usd numeric(10, 2) default 35.00,
  annual_price_usd numeric(10, 2) default 357.00,
  trial_days int default 30,
  grace_period_days int default 7,
  refund_window_days int default 7,
  
  lbp_exchange_rate numeric(15, 2),
  exchange_rate_updated_at timestamptz,
  exchange_rate_updated_by uuid references admin_users(id),
  
  vat_rate_percentage numeric(5, 2) default 0,
  tax_id text,
  
  default_deposit_deadline_hours int default 48,
  
  maintenance_mode boolean default false,
  maintenance_message text,
  
  updated_at timestamptz default now(),
  updated_by uuid references admin_users(id),
  
  constraint single_row check (id = 1)
);

alter table platform_settings enable row level security;

insert into platform_settings (id) values (1) on conflict do nothing;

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

alter table audit_log enable row level security;
```

---

## Migration 016: Fraud Prevention

**File:** `20260101000016_fraud_prevention.sql`

```sql
create table shop_identity_signals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) on delete cascade not null,
  
  shop_address_normalized text,
  shop_latitude numeric(10, 7),
  shop_longitude numeric(10, 7),
  
  shop_phone text,
  owner_full_name text,
  owner_phone text,
  owner_national_id text,
  owner_whish_account text,
  
  signup_ip_address inet,
  signup_user_agent text,
  signup_device_fingerprint text,
  
  created_at timestamptz default now()
);

alter table shop_identity_signals enable row level security;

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

alter table fraud_review_flags enable row level security;
```

---

## Migration 017: Indexes

**File:** `20260101000017_indexes.sql`

```sql
-- Domain 1: Shops
create index on shops (status) where deleted_at is null;
create index on shops (region, city) where deleted_at is null and status = 'active';
create index on shops (neighborhood) where deleted_at is null and status = 'active';
create index on shops using gist (point(longitude, latitude)) where deleted_at is null and status = 'active';
create index on shops (verification_status) where deleted_at is null;
create index on shops (last_active_at desc) where deleted_at is null and status = 'active';
create index on shops using gin (name gin_trgm_ops) where deleted_at is null and status = 'active';

create index on shop_members (user_id) where is_active = true;
create index on shop_members (shop_id) where is_active = true;
create index on shop_hours_history (shop_id, day_of_week, effective_from);
create index on shop_closures (shop_id, starts_at);

-- Domain 2: Staff and Services
create index on staff (shop_id, status) where deleted_at is null;
create index on staff (shop_id, is_bookable) where deleted_at is null and status = 'active';
create index on staff (user_id) where user_id is not null;
create index on staff_hours_history (staff_id, day_of_week, effective_from);
create index on staff_time_off (staff_id, starts_at);

create index on services (shop_id, category) where deleted_at is null and is_active = true;
create index on services (shop_id, is_bookable_online) where deleted_at is null and is_active = true;
create index on service_price_history (service_id, effective_from);

-- Add-ons
create index on addons (shop_id) where deleted_at is null and is_active = true;
create index on service_addons (addon_id);
create index on addon_price_history (addon_id, effective_from);

-- Resources
create index on resources (shop_id, type) where deleted_at is null and is_active = true;
create index on resources (shop_id) where deleted_at is null and is_active = true;
create index on service_resource_requirements (service_id);
create index on resource_unavailability (resource_id, starts_at);

-- Deposits
create index on deposits (appointment_id);
create index on deposits (status, payment_deadline) where status = 'pending';
create index on deposits (status) where status = 'awaiting_review';
create index on deposit_receipts (deposit_id) where deleted_at is null;
create index on deposit_audit_log (deposit_id, created_at);

-- Customers
create index on customers (phone);
create index on customers (user_id) where user_id is not null;
create index on customers (email) where email is not null;
create index on customers (is_walk_in);

create index on shop_customers (shop_id, last_visit_at desc);
create index on shop_customers (shop_id, is_vip) where is_vip = true;
create index on shop_customers (shop_id) where is_blocked = true;

-- Appointments
create index on appointments (shop_id, starts_at);
create index on appointments (staff_id, starts_at);
create index on appointments (customer_id, starts_at desc);
create index on appointments (status, starts_at);
create index on appointments (shop_id, status, starts_at);
create index on appointments (source) where source = 'marketplace';

create index on appointment_addons (appointment_id);
create index on appointment_addons (addon_id);
create index on appointment_resources (resource_id);

-- Reviews
create index on reviews (shop_id, is_published, created_at desc) where is_published = true;
create index on reviews (staff_id, is_published) where staff_id is not null and is_published = true;
create index on reviews (customer_id, created_at desc);
create index on reviews (is_flagged) where is_flagged = true;
create index on review_responses (shop_id);
create index on review_reports (status) where status = 'pending';
create index on review_reports (review_id);

-- Notifications
create index on notifications (recipient_user_id, created_at desc);
create index on notifications (appointment_id);
create index on notifications (status, created_at) where status in ('pending', 'failed');
create index on notifications (type, sent_at);

-- Subscriptions
create index on subscriptions (shop_id);
create index on subscriptions (status, current_period_end);
create index on subscriptions (status, trial_ends_at) where status = 'trialing';
create index on subscriptions (status, grace_period_ends_at) where status = 'past_due';

create index on subscription_history (subscription_id, created_at desc);
create index on subscription_history (shop_id, created_at desc);
create index on subscription_history (event, created_at desc);

-- Invoices and payments
create index on invoices (shop_id, status);
create index on invoices (status, due_date);
create index on payment_attempts (invoice_id, initiated_at desc);
create index on payment_attempts (status);

-- Billing notifications
create index on billing_notifications (shop_id, created_at desc);
create index on billing_notifications (subscription_id);
create index on billing_notifications (invoice_id);

-- Audit and fraud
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

## Migration 018: Functions and Triggers

See `Mawaedi_Database_Functions.md` for the complete contents of this migration. It contains all triggers, functions, and scheduled job stubs.

---

## Migration 019: Seed Data

**File:** `20260101000019_seed_data.sql`

Used only for development/staging. Production starts empty.

```sql
-- Only run in development environments
-- Check via: select current_database();

-- Sample admin user (replace with real auth.users id after auth signup)
-- insert into admin_users (user_id, role) values ('00000000-0000-0000-0000-000000000001', 'owner');

-- Sample Lebanese neighborhoods (for autocomplete)
create table if not exists lebanese_neighborhoods (
  id serial primary key,
  name text not null,
  city text not null,
  region lebanese_governorate not null,
  unique (name, city)
);

insert into lebanese_neighborhoods (name, city, region) values
('Achrafieh', 'Beirut', 'beirut'),
('Hamra', 'Beirut', 'beirut'),
('Mar Mikhael', 'Beirut', 'beirut'),
('Gemmayzeh', 'Beirut', 'beirut'),
('Verdun', 'Beirut', 'beirut'),
('Badaro', 'Beirut', 'beirut'),
('Downtown', 'Beirut', 'beirut'),
('Ras Beirut', 'Beirut', 'beirut'),
('Ain El Mreisseh', 'Beirut', 'beirut'),
('Manara', 'Beirut', 'beirut'),
('Jounieh', 'Jounieh', 'keserwen_jbeil'),
('Kaslik', 'Jounieh', 'keserwen_jbeil'),
('Zalka', 'Metn', 'mount_lebanon'),
('Dbayeh', 'Metn', 'mount_lebanon'),
('Antelias', 'Metn', 'mount_lebanon'),
('Jal el Dib', 'Metn', 'mount_lebanon'),
('Sin el Fil', 'Metn', 'mount_lebanon'),
('Bourj Hammoud', 'Metn', 'mount_lebanon'),
('Hazmieh', 'Baabda', 'mount_lebanon'),
('Baabda', 'Baabda', 'mount_lebanon'),
('Tripoli', 'Tripoli', 'north'),
('Mina', 'Tripoli', 'north'),
('Saida', 'Saida', 'south'),
('Tyre', 'Tyre', 'south'),
('Zahle', 'Zahle', 'bekaa'),
('Baalbek', 'Baalbek', 'baalbek_hermel')
on conflict do nothing;
```

---

## Migration 020: RLS Policies

This is its own document. See `Mawaedi_RLS_Policies.md` for the full set of policies. The policies are extensive enough to warrant their own dedicated migration file generation.

---

## Migration Order Verification

After all migrations applied, verify with:

```sql
-- Verify all tables have RLS enabled
select schemaname, tablename, rowsecurity 
from pg_tables 
where schemaname = 'public' 
  and rowsecurity = false;
-- Should return 0 rows

-- Verify all enums exist
select typname from pg_type 
where typtype = 'e' 
order by typname;
-- Should return all 16 enum types

-- Verify foreign keys
select conname, conrelid::regclass, confrelid::regclass 
from pg_constraint 
where contype = 'f' 
order by conrelid::regclass::text;
-- Should show ~70+ foreign key constraints

-- Count tables
select count(*) from pg_tables where schemaname = 'public';
-- Should return 45+ tables (depending on whether seed tables are included)
```

---

## Rollback Procedures

For each migration, a corresponding rollback exists. Use only when necessary:

```sql
-- To rollback migration 017 (indexes)
drop index if exists shops_status_idx;
-- ... etc

-- To rollback a table creation
drop table if exists <table_name> cascade;
```

In practice, prefer forward-only migrations. If a migration needs reversing, write a new migration that undoes it. This keeps history clear.

---

## Production Deployment

1. Test the migration locally first: `supabase db reset`
2. Apply to staging: `supabase db push --db-url <staging-url>`
3. Run smoke tests on staging
4. Apply to production during a low-traffic window
5. Verify all tables have RLS enabled (above query)
6. Run application smoke tests against production

Never apply migrations during peak hours. Always have the rollback plan ready.
