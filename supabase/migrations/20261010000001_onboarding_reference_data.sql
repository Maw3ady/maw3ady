begin;

-- No geographic records belong in this migration. Dataset approval is separate.
create role maw3ady_shop_command nologin noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant usage on schema public, maw3ady_private to maw3ady_shop_command;

create type public.lebanese_governorate as enum ('akkar','baalbek_hermel','beirut','bekaa','keserwen_jbeil','mount_lebanon','north','south','nabatieh');
create type public.shop_category as enum ('barber','hair_salon','nails','makeup','spa');
create type public.shop_status as enum ('pending','active','suspended','rejected');
create type public.verification_status as enum ('unverified','pending_verification','verified','verification_expired');
create type public.shop_member_role as enum ('owner','manager','staff');
create type public.subscription_status as enum ('trialing','active','past_due','cancelled','suspended','expired');
create type public.billing_period as enum ('monthly','annual');
revoke all on type public.lebanese_governorate, public.shop_category, public.shop_status, public.verification_status, public.shop_member_role, public.subscription_status, public.billing_period from public, anon, authenticated, service_role;
grant usage on type public.lebanese_governorate, public.shop_category, public.shop_status, public.verification_status, public.shop_member_role, public.subscription_status, public.billing_period to maw3ady_shop_command;

create function maw3ady_private.valid_shop_slug(value text) returns boolean
language sql immutable strict set search_path = '' as $$
  select length(value) between 3 and 50
    and value ~ '^[a-z0-9]+(-[a-z0-9]+)*$';
$$;
revoke all on function maw3ady_private.valid_shop_slug(text) from public, anon, authenticated, service_role;
grant execute on function maw3ady_private.valid_shop_slug(text) to maw3ady_shop_command;

create table public.geography_catalog_versions (
  id text primary key check (length(id) between 1 and 80),
  source_description text not null,
  active boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create table public.geography_localities (
  id uuid primary key,
  catalog_version text not null references public.geography_catalog_versions(id),
  display_name text not null check (length(display_name) between 1 and 150),
  governorate public.lebanese_governorate not null,
  city_slug text not null unique check (maw3ady_private.valid_shop_slug(city_slug) and city_slug <> all(array['api','admin','account','dashboard','onboarding','search','auth','login','signup','verify','forgot-password','recover','reset-password'])),
  active boolean not null default false,
  unique(id, catalog_version),
  unique(id, city_slug, governorate)
);
create table public.geography_neighborhoods (
  id uuid primary key,
  locality_id uuid not null,
  catalog_version text not null,
  display_name text not null check (length(display_name) between 1 and 150),
  active boolean not null default false,
  foreign key(locality_id, catalog_version) references public.geography_localities(id, catalog_version),
  unique(id, locality_id),
  unique(locality_id, display_name)
);
create table public.platform_settings (
  id integer primary key default 1 check (id = 1),
  trial_days integer not null default 30 check (trial_days = 30),
  monthly_price_usd numeric(10,2) not null default 35 check (monthly_price_usd > 0),
  annual_price_usd numeric(10,2) not null default 357 check (annual_price_usd > 0),
  default_deposit_deadline_hours integer not null default 48 check (default_deposit_deadline_hours between 12 and 2160)
);
insert into public.platform_settings(id) values(1);

alter table public.geography_catalog_versions enable row level security;
alter table public.geography_catalog_versions force row level security;
alter table public.geography_localities enable row level security;
alter table public.geography_localities force row level security;
alter table public.geography_neighborhoods enable row level security;
alter table public.geography_neighborhoods force row level security;
alter table public.platform_settings enable row level security;
alter table public.platform_settings force row level security;
revoke all on public.geography_catalog_versions, public.geography_localities, public.geography_neighborhoods, public.platform_settings from public, anon, authenticated, service_role;
grant select on public.geography_catalog_versions, public.geography_localities, public.geography_neighborhoods, public.platform_settings to maw3ady_shop_command;
create policy command_catalog_read on public.geography_catalog_versions for select to maw3ady_shop_command using (true);
create policy command_locality_read on public.geography_localities for select to maw3ady_shop_command using (true);
create policy command_neighborhood_read on public.geography_neighborhoods for select to maw3ady_shop_command using (true);
create policy command_configuration_read on public.platform_settings for select to maw3ady_shop_command using (true);

-- Live provider identity, not a client-controlled metadata or confirmation claim.
-- The platform's auth.users RLS is left as found; this policy is scoped to this
-- non-login role if RLS is enabled now or in a future platform release.
grant select(id, email_confirmed_at) on auth.users to maw3ady_shop_command;
create policy maw3ady_shop_identity_read on auth.users for select to maw3ady_shop_command using (id = auth.uid());
-- Bind Auth objects at migration time: postgres cannot delegate USAGE on the
-- platform-owned auth schema. This invoker body still checks column privileges
-- and RLS as the restricted command role; it is not a definer/bypass helper.
create function maw3ady_private.verified_shop_actor() returns uuid
language sql stable security invoker set search_path = ''
begin atomic
  select u.id from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;
end;
revoke all on function maw3ady_private.verified_shop_actor() from public, anon, authenticated, service_role;
grant execute on function maw3ady_private.verified_shop_actor() to maw3ady_shop_command;
commit;
