begin;
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 100 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  slug text not null check (maw3ady_private.valid_shop_slug(slug)),
  description text check (length(description) <= 1000 and description !~ '[[:cntrl:]]'),
  city_id uuid not null,
  catalog_version text not null,
  city_slug text not null,
  city text not null,
  region public.lebanese_governorate not null,
  neighborhood_id uuid,
  neighborhood text,
  address_line text check (length(address_line) <= 200 and address_line !~ '[[:cntrl:]]'),
  country text not null default 'LB' check (country = 'LB'),
  phone text check (phone ~ '^\+[0-9]{8,15}$'),
  email text check (length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  timezone text not null default 'Asia/Beirut' check (timezone = 'Asia/Beirut'),
  status public.shop_status not null default 'pending',
  rejected_reason text,
  approved_at timestamptz,
  approved_by uuid references public.admin_users(id),
  verification_status public.verification_status not null default 'unverified',
  verified_at timestamptz,
  verified_by uuid references public.admin_users(id),
  verification_expires_at timestamptz,
  verification_notes text,
  last_active_at timestamptz,
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  submitted_by uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  constraint shops_city_slug_slug_key unique(city_slug, slug),
  foreign key(city_id, catalog_version) references public.geography_localities(id, catalog_version),
  foreign key(city_id, city_slug, region) references public.geography_localities(id, city_slug, governorate),
  foreign key(neighborhood_id, city_id) references public.geography_neighborhoods(id, locality_id),
  check ((neighborhood_id is null) = (neighborhood is null))
);
create table public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id),
  user_id uuid not null references auth.users(id),
  role public.shop_member_role not null,
  invited_by uuid references auth.users(id),
  invited_at timestamptz not null default clock_timestamp(),
  accepted_at timestamptz,
  is_active boolean not null default true,
  unique(shop_id, user_id)
);
create table public.shop_categories (
  shop_id uuid not null references public.shops(id),
  category public.shop_category not null,
  primary key(shop_id, category)
);
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null unique references public.shops(id),
  status public.subscription_status not null default 'trialing',
  billing_period public.billing_period not null default 'monthly',
  price_usd numeric(10,2) not null check (price_usd > 0),
  trial_started_at timestamptz not null,
  trial_ends_at timestamptz not null,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  cancelled_at timestamptz,
  cancellation_reason text,
  suspended_at timestamptz,
  suspended_by uuid references public.admin_users(id),
  suspension_reason text,
  grace_period_ends_at timestamptz,
  annual_refund_used boolean not null default false,
  annual_refund_used_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  check (trial_ends_at = trial_started_at + interval '720 hours'),
  unique(id, shop_id)
);
create table public.shop_deposit_settings (
  shop_id uuid primary key references public.shops(id),
  default_payment_deadline_hours integer not null default 48 check (default_payment_deadline_hours between 12 and 2160),
  payment_instructions text,
  updated_at timestamptz not null default clock_timestamp()
);
create table public.subscription_history (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null,
  shop_id uuid not null,
  event_type text not null check (event_type = 'created'),
  status_before public.subscription_status,
  status_after public.subscription_status not null,
  period_before public.billing_period,
  period_after public.billing_period not null,
  triggered_by uuid not null references auth.users(id),
  notes text,
  created_at timestamptz not null default clock_timestamp(),
  foreign key(subscription_id, shop_id) references public.subscriptions(id, shop_id)
);
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  actor_type text not null check (actor_type = 'user'),
  action text not null check (action = 'shop.application_submitted'),
  entity_type text not null check (entity_type = 'shop'),
  entity_id uuid not null references public.shops(id),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default clock_timestamp()
);
create table maw3ady_private.shop_submission_actors (
  actor_id uuid primary key references auth.users(id)
);
create table maw3ady_private.shop_submissions (
  actor_id uuid not null references auth.users(id),
  request_id uuid not null,
  shop_id uuid not null unique references public.shops(id),
  normalization_version integer not null default 1 check (normalization_version = 1),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  result jsonb not null check (jsonb_typeof(result) = 'object'),
  created_at timestamptz not null,
  primary key(actor_id, request_id)
);
create index shop_submissions_actor_time on maw3ady_private.shop_submissions(actor_id, created_at);

-- Every newly exposed object is closed atomically, including inherited default
-- TRIGGER/TRUNCATE/REFERENCES/MAINTAIN grants. Global defaults are not rewritten.
do $$
declare object_name text;
begin
  foreach object_name in array array['public.shops','public.shop_members','public.shop_categories','public.subscriptions','public.shop_deposit_settings','public.subscription_history','public.audit_log','maw3ady_private.shop_submission_actors','maw3ady_private.shop_submissions'] loop
    execute format('alter table %s enable row level security', object_name);
    execute format('alter table %s force row level security', object_name);
    execute format('revoke all on %s from public, anon, authenticated, service_role', object_name);
  end loop;
end;
$$;
grant select, insert on public.shops, public.shop_members, public.shop_categories, public.subscriptions, public.shop_deposit_settings, maw3ady_private.shop_submissions to maw3ady_shop_command;
grant insert on public.subscription_history, public.audit_log to maw3ady_shop_command;
grant select, insert on maw3ady_private.shop_submission_actors to maw3ady_shop_command;
-- Column-limited UPDATE is needed by SELECT FOR UPDATE; no update command is exposed.
grant update(actor_id) on maw3ady_private.shop_submission_actors to maw3ady_shop_command;
grant update(id) on public.shops, public.shop_members to maw3ady_shop_command;
create policy actor_guard on maw3ady_private.shop_submission_actors to maw3ady_shop_command using (actor_id = maw3ady_private.verified_shop_actor()) with check (actor_id = maw3ady_private.verified_shop_actor());
create policy submission_read on maw3ady_private.shop_submissions for select to maw3ady_shop_command using (actor_id = maw3ady_private.verified_shop_actor());
create policy submission_insert on maw3ady_private.shop_submissions for insert to maw3ady_shop_command with check (actor_id = maw3ady_private.verified_shop_actor());
create policy member_read on public.shop_members for select to maw3ady_shop_command using (user_id = maw3ady_private.verified_shop_actor());
create policy member_lock on public.shop_members for update to maw3ady_shop_command using (user_id = maw3ady_private.verified_shop_actor()) with check (user_id = maw3ady_private.verified_shop_actor());
create policy member_insert on public.shop_members for insert to maw3ady_shop_command with check (user_id = maw3ady_private.verified_shop_actor() and role = 'owner' and is_active and accepted_at is not null and invited_by is null);
create policy shop_read on public.shops for select to maw3ady_shop_command using (status = 'pending' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.verified_shop_actor() and m.role = 'owner' and m.is_active and m.accepted_at is not null));
create policy shop_lock on public.shops for update to maw3ady_shop_command using (status = 'pending' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.verified_shop_actor() and m.role = 'owner' and m.is_active and m.accepted_at is not null));
create policy shop_insert on public.shops for insert to maw3ady_shop_command with check (submitted_by = maw3ady_private.verified_shop_actor() and status = 'pending' and deleted_at is null and approved_at is null and approved_by is null and verification_status = 'unverified');
create policy category_read on public.shop_categories for select to maw3ady_shop_command using (exists(select 1 from public.shops s where s.id = shop_id));
create policy category_insert on public.shop_categories for insert to maw3ady_shop_command with check (exists(select 1 from public.shops s where s.id = shop_id));
create policy subscription_read on public.subscriptions for select to maw3ady_shop_command using (exists(select 1 from public.shops s where s.id = shop_id));
create policy subscription_insert on public.subscriptions for insert to maw3ady_shop_command with check (status = 'trialing' and exists(select 1 from public.shops s where s.id = shop_id));
create policy deposit_read on public.shop_deposit_settings for select to maw3ady_shop_command using (exists(select 1 from public.shops s where s.id = shop_id));
create policy deposit_insert on public.shop_deposit_settings for insert to maw3ady_shop_command with check (exists(select 1 from public.shops s where s.id = shop_id));
create policy history_insert on public.subscription_history for insert to maw3ady_shop_command with check (triggered_by = maw3ady_private.verified_shop_actor() and exists(select 1 from public.shops s where s.id = shop_id));
create policy audit_insert on public.audit_log for insert to maw3ady_shop_command with check (actor_user_id = maw3ady_private.verified_shop_actor() and exists(select 1 from public.shops s where s.id = entity_id));
commit;
