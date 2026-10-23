begin;

-- A staff identity is private shop data, never an Auth user or membership.
create table public.staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id),
  name text not null check(maw3ady_private.service_text(name,2,100)),
  display_order integer not null default 0 check(display_order between 0 and 9999),
  version integer not null default 1 check(version>0),
  is_active boolean not null default false,
  archived_at timestamptz,
  archived_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  unique(id,shop_id),
  check((archived_at is null)=(archived_by is null)),
  check(archived_at is null or not is_active)
);
create index staff_shop_order on public.staff(shop_id,display_order,id);
create table public.staff_services (
  staff_id uuid not null,
  shop_id uuid not null,
  service_id uuid not null,
  primary key(staff_id,service_id),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id),
  foreign key(service_id,shop_id) references public.services(id,shop_id)
);
create index staff_services_service_shop on public.staff_services(service_id,shop_id);
create index staff_services_shop on public.staff_services(shop_id,staff_id);

-- A history head exists even when its complete assignment set is empty.
create table maw3ady_private.staff_history (
  staff_id uuid not null,
  shop_id uuid not null,
  version integer not null check(version>0),
  name text not null check(maw3ady_private.service_text(name,2,100)),
  display_order integer not null check(display_order between 0 and 9999),
  is_active boolean not null,
  archived_at timestamptz,
  archived_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  actor_user_id uuid not null references auth.users(id),
  changed_at timestamptz not null,
  primary key(staff_id,version),
  unique(staff_id,shop_id,version),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id),
  check((archived_at is null)=(archived_by is null)),
  check(archived_at is null or not is_active)
);
create index staff_history_shop on maw3ady_private.staff_history(shop_id,staff_id,version);
create table maw3ady_private.staff_history_services (
  staff_id uuid not null,
  shop_id uuid not null,
  version integer not null,
  service_id uuid not null,
  primary key(staff_id,version,service_id),
  foreign key(staff_id,shop_id,version) references maw3ady_private.staff_history(staff_id,shop_id,version),
  foreign key(service_id,shop_id) references public.services(id,shop_id)
);
create index staff_history_services_service_shop on maw3ady_private.staff_history_services(service_id,shop_id);
create table maw3ady_private.staff_mutations (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  request_id uuid not null,
  shop_id uuid not null,
  staff_id uuid not null,
  operation text not null check(operation in ('create','update','set_active','archive')),
  normalization_version integer not null default 1 check(normalization_version=1),
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
  version integer not null check(version>0),
  changed_at timestamptz not null,
  unique(actor_user_id,request_id),
  foreign key(staff_id,shop_id,version) references maw3ady_private.staff_history(staff_id,shop_id,version)
);
create index staff_mutations_staff on maw3ady_private.staff_mutations(staff_id,shop_id,version);

alter table public.audit_log drop constraint audit_log_action_actor_check;
alter table public.audit_log add constraint audit_log_action_actor_check check (
  (action in ('shop.application_submitted','service.created','service.updated','service.activated','service.deactivated','service.archived',
    'shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled',
    'staff.created','staff.updated','staff.activated','staff.deactivated','staff.archived') and actor_type='user' and actor_admin_id is null)
  or (action in ('shop.application_approved','shop.application_rejected') and actor_type='admin' and actor_admin_id is not null)
);
create function maw3ady_private.deny_staff_history_mutation() returns trigger
language plpgsql set search_path = '' as $$ begin raise sqlstate '42501' using message='immutable_staff_history'; end $$;
revoke all on function maw3ady_private.deny_staff_history_mutation() from public,anon,authenticated,service_role;
do $$ declare object_name text; begin
  foreach object_name in array array['public.staff','public.staff_services','maw3ady_private.staff_history','maw3ady_private.staff_history_services','maw3ady_private.staff_mutations'] loop
    execute format('alter table %s enable row level security',object_name);
    execute format('alter table %s force row level security',object_name);
    execute format('revoke all on %s from public,anon,authenticated,service_role',object_name);
  end loop;
  foreach object_name in array array['maw3ady_private.staff_history','maw3ady_private.staff_history_services','maw3ady_private.staff_mutations'] loop
    execute format('create trigger staff_immutable before update or delete on %s for each row execute function maw3ady_private.deny_staff_history_mutation()',object_name);
    execute format('create trigger staff_no_truncate before truncate on %s for each statement execute function maw3ady_private.deny_staff_history_mutation()',object_name);
  end loop;
end $$;
commit;
