-- Identity foundation only. Apply once through migration tracking.
-- Validation/reset belongs only to the separately verified disposable target.
begin;

create role maw3ady_profile_initializer
  nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;

create schema maw3ady_private;
revoke all on schema maw3ady_private from public, anon, authenticated, service_role;
grant usage on schema maw3ady_private to maw3ady_profile_initializer;
grant usage on schema public to maw3ady_profile_initializer;

create type public.user_language as enum ('en', 'ar', 'fr');
create type public.admin_role as enum ('owner', 'partner', 'employee');

revoke all on type public.user_language from public, anon, authenticated, service_role;
revoke all on type public.admin_role from public, anon, authenticated, service_role;
grant usage on type public.user_language to authenticated, maw3ady_profile_initializer;

create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  preferred_language public.user_language not null default 'en',
  avatar_url text,
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  updated_at timestamptz not null default pg_catalog.statement_timestamp(),
  constraint user_profiles_full_name_valid check (
    pg_catalog.char_length(full_name) between 1 and 100
    and full_name = pg_catalog.btrim(full_name)
    and full_name !~ '[[:cntrl:]]'
  )
);

alter table public.user_profiles enable row level security;
revoke all on table public.user_profiles from public, anon, authenticated, service_role;

create table public.admin_users (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role public.admin_role not null,
  permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default pg_catalog.statement_timestamp(),
  created_by uuid references public.admin_users(id),
  constraint admin_users_permissions_object check (
    pg_catalog.jsonb_typeof(permissions) = 'object'
  )
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from public, anon, authenticated, service_role;

-- No admin policy or grant is introduced, including for authenticated AAL2 users.
grant select on table public.user_profiles to authenticated;
grant update (full_name, preferred_language) on public.user_profiles to authenticated;
grant insert (user_id, full_name) on public.user_profiles to maw3ady_profile_initializer;

create policy user_profiles_select_own
  on public.user_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create policy user_profiles_update_own
  on public.user_profiles for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- This non-login role is not a table owner and cannot bypass RLS. Its only
-- application data privilege is the two-column INSERT used by the Auth trigger.
create policy user_profiles_initialize
  on public.user_profiles for insert to maw3ady_profile_initializer
  with check (true);

create function maw3ady_private.control_user_profile_timestamps()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_table_schema <> 'public' or tg_table_name <> 'user_profiles'
     or tg_level <> 'ROW' or tg_when <> 'BEFORE'
     or tg_op not in ('INSERT', 'UPDATE') then
    raise exception 'Invalid profile timestamp trigger context' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.statement_timestamp();
  else
    new.created_at := old.created_at;
  end if;
  new.updated_at := pg_catalog.statement_timestamp();
  return new;
end;
$$;

revoke all on function maw3ady_private.control_user_profile_timestamps()
  from public, anon, authenticated, service_role;

create trigger control_user_profile_timestamps
  before insert or update on public.user_profiles
  for each row execute function maw3ady_private.control_user_profile_timestamps();

create function maw3ady_private.control_admin_user_created_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_table_schema <> 'public' or tg_table_name <> 'admin_users'
     or tg_level <> 'ROW' or tg_when <> 'BEFORE'
     or tg_op not in ('INSERT', 'UPDATE') then
    raise exception 'Invalid admin timestamp trigger context' using errcode = '42501';
  end if;

  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.statement_timestamp();
  else
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

revoke all on function maw3ady_private.control_admin_user_created_at()
  from public, anon, authenticated, service_role;

create trigger control_admin_user_created_at
  before insert or update on public.admin_users
  for each row execute function maw3ady_private.control_admin_user_created_at();

create function maw3ady_private.initialize_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text := 'Maw3ady user';
  supplied_name text;
begin
  if tg_table_schema <> 'auth' or tg_table_name <> 'users'
     or tg_level <> 'ROW' or tg_when <> 'AFTER' or tg_op <> 'INSERT' then
    raise exception 'Invalid profile initializer trigger context' using errcode = '42501';
  end if;

  -- Auth metadata is untrusted. Only a bounded string name is considered.
  -- Identity, language, contact details, timestamps and authority are not copied.
  if pg_catalog.jsonb_typeof(new.raw_user_meta_data) = 'object'
     and pg_catalog.jsonb_typeof(new.raw_user_meta_data -> 'full_name') = 'string' then
    supplied_name := pg_catalog.btrim(new.raw_user_meta_data ->> 'full_name');
    if pg_catalog.char_length(supplied_name) between 1 and 100
       and supplied_name !~ '[[:cntrl:]]' then
      profile_name := supplied_name;
    end if;
  end if;

  -- NEW.id is authoritative even when no end-user JWT exists at signup.
  -- Do not swallow constraint/trigger failures: the Auth insert must roll back.
  insert into public.user_profiles (user_id, full_name)
  values (new.id, profile_name);
  return new;
end;
$$;

revoke all on function maw3ady_private.initialize_user_profile()
  from public, anon, authenticated, service_role;

-- Attach while the migration role owns the function; ordinary users receive
-- neither schema access nor direct function execution permission.
create trigger initialize_user_profile
  after insert on auth.users
  for each row execute function maw3ady_private.initialize_user_profile();

-- Supabase's migration role is not a superuser. Give that role temporary
-- non-inheriting SET authority for this ownership transfer, never to clients.
-- The initial batch using CURRENT_USER role specifications crashed the pinned
-- image's backend; the exact failing substatement was not isolated. Resolve
-- the role to a quoted identifier without changing the intended authority.
do $$
begin
  execute pg_catalog.format(
    'grant maw3ady_profile_initializer to %I with inherit false, set true',
    current_user
  );
end;
$$;

-- CREATE is needed only for ownership transfer, never for runtime use.
grant create on schema maw3ady_private to maw3ady_profile_initializer;
alter function maw3ady_private.initialize_user_profile()
  owner to maw3ady_profile_initializer;
revoke create on schema maw3ady_private from maw3ady_profile_initializer;
do $$
begin
  execute pg_catalog.format(
    'revoke maw3ady_profile_initializer from %I',
    current_user
  );
end;
$$;

commit;
