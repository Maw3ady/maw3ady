begin;

create function maw3ady_private.service_text(value text, minimum integer, maximum integer) returns boolean
language sql immutable strict set search_path = '' as $$
  select length(value) between minimum and maximum and value = btrim(value)
    and value !~ U&'[\0001-\001F\007F-\009F]';
$$;
revoke all on function maw3ady_private.service_text(text,integer,integer) from public,anon,authenticated,service_role;

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id),
  category public.shop_category not null,
  name text not null check (maw3ady_private.service_text(name,2,100)),
  description text check (maw3ady_private.service_text(description,1,1000)),
  price_usd numeric not null check (price_usd between 0 and 10000 and price_usd = trunc(price_usd,2)),
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  buffer_minutes integer not null default 0 check (buffer_minutes between 0 and 60),
  display_order integer not null default 0 check (display_order between 0 and 9999),
  version integer not null default 1 check (version > 0),
  is_active boolean not null default false,
  deleted_at timestamptz,
  deleted_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique(id,shop_id),
  foreign key(shop_id,category) references public.shop_categories(shop_id,category),
  check ((deleted_at is null) = (deleted_by is null)),
  check (deleted_at is null or not is_active)
);
create index services_shop_order on public.services(shop_id,display_order,id);
create table public.service_price_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  service_id uuid not null,
  version integer not null check (version > 0),
  price_usd numeric not null check (price_usd between 0 and 10000 and price_usd = trunc(price_usd,2)),
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  buffer_minutes integer not null check (buffer_minutes between 0 and 60),
  effective_from timestamptz not null,
  changed_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  unique(service_id,version),
  foreign key(service_id,shop_id) references public.services(id,shop_id)
);
create table maw3ady_private.service_mutations (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  request_id uuid not null,
  shop_id uuid not null,
  service_id uuid not null,
  operation text not null check (operation in ('create','update','set_active','archive')),
  normalization_version integer not null default 1 check (normalization_version = 1),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  version integer not null check (version > 0),
  changed_at timestamptz not null,
  unique(actor_user_id,request_id),
  foreign key(service_id,shop_id) references public.services(id,shop_id)
);
alter table public.audit_log drop constraint audit_log_action_actor_check;
alter table public.audit_log add constraint audit_log_action_actor_check check (
  (action in ('shop.application_submitted','service.created','service.updated','service.activated','service.deactivated','service.archived') and actor_type = 'user' and actor_admin_id is null)
  or (action in ('shop.application_approved','shop.application_rejected') and actor_type = 'admin' and actor_admin_id is not null)
);
do $$ declare object_name text; begin
  foreach object_name in array array['public.services','public.service_price_history','maw3ady_private.service_mutations'] loop
    execute format('alter table %s enable row level security',object_name);
    execute format('alter table %s force row level security',object_name);
    execute format('revoke all on %s from public,anon,authenticated,service_role',object_name);
  end loop;
end $$;
create function maw3ady_private.deny_service_history_mutation() returns trigger
language plpgsql set search_path = '' as $$ begin raise sqlstate '42501' using message='immutable_service_history'; end $$;
revoke all on function maw3ady_private.deny_service_history_mutation() from public,anon,authenticated,service_role;
create trigger service_history_immutable before update or delete on public.service_price_history for each row execute function maw3ady_private.deny_service_history_mutation();
create trigger service_receipt_immutable before update or delete on maw3ady_private.service_mutations for each row execute function maw3ady_private.deny_service_history_mutation();
commit;
