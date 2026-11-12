begin;

-- Catalogs are private preparation. Publication and bookability are separate,
-- explicit facts; an absent configuration is never an empty requirement set.
create table public.resources (
  id uuid primary key, shop_id uuid not null references public.shops(id),
  resource_type text not null check(resource_type in ('room','station','equipment')),
  name text not null check(maw3ady_private.service_text(name,2,100)),
  description text check(maw3ady_private.service_text(description,1,1000)),
  display_order integer not null check(display_order between 0 and 9999),
  version integer not null check(version>0), is_active boolean not null default false,
  archived_at timestamptz, archived_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id), updated_by uuid not null references auth.users(id),
  created_at timestamptz not null, updated_at timestamptz not null,
  unique(id,shop_id), check((archived_at is null)=(archived_by is null)),check(archived_at is null or not is_active)
);
create index resources_shop_order on public.resources(shop_id,display_order,id);
create table public.addons (
  id uuid primary key, shop_id uuid not null references public.shops(id),
  name text not null check(maw3ady_private.service_text(name,2,100)),
  description text check(maw3ady_private.service_text(description,1,1000)),
  display_order integer not null check(display_order between 0 and 9999),
  price_usd numeric not null check(price_usd between 0 and 10000 and price_usd=trunc(price_usd,2)),
  duration_minutes integer not null check(duration_minutes between 0 and 720),
  version integer not null check(version>0), is_active boolean not null default false,
  archived_at timestamptz, archived_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id), updated_by uuid not null references auth.users(id),
  created_at timestamptz not null, updated_at timestamptz not null,
  unique(id,shop_id), check((archived_at is null)=(archived_by is null)),check(archived_at is null or not is_active)
);
create index addons_shop_order on public.addons(shop_id,display_order,id);
create table public.resource_unavailability (
  id uuid primary key,shop_id uuid not null,resource_id uuid not null,
  version integer not null check(version>0),timezone text not null check(timezone='Asia/Beirut'),
  fields jsonb not null check(fields=maw3ady_private.hours_fields(fields)),
  starts_at timestamptz not null,ends_at timestamptz not null,
  resolution_version integer not null default 1 check(resolution_version=1),
  resolved_start_offset text not null check(resolved_start_offset ~ '^[+-][0-9]{2}:[0-5][0-9]$'),
  resolved_end_offset text not null check(resolved_end_offset ~ '^[+-][0-9]{2}:[0-5][0-9]$'),
  cancelled_at timestamptz,cancelled_by uuid references auth.users(id),
  created_by uuid not null references auth.users(id),updated_by uuid not null references auth.users(id),
  created_at timestamptz not null,updated_at timestamptz not null,
  unique(id,shop_id),unique(id,shop_id,resource_id),
  foreign key(resource_id,shop_id) references public.resources(id,shop_id),
  check(starts_at<ends_at),check(date_trunc('minute',starts_at)=starts_at and date_trunc('minute',ends_at)=ends_at),
  check(fields->>'kind'<>'timed' or ends_at-starts_at between interval '1 minute' and interval '168 hours'),
  check((cancelled_at is null)=(cancelled_by is null))
);
create index resource_unavailability_overlap on public.resource_unavailability(shop_id,resource_id,starts_at,ends_at);
create unique index resource_unavailability_exact on public.resource_unavailability(resource_id,starts_at,ends_at) where cancelled_at is null;
create table public.service_booking_configuration (
  service_id uuid primary key,shop_id uuid not null,version integer not null check(version>0),
  is_bookable_online boolean not null default false,
  requirements_configured boolean not null default false,addons_configured boolean not null default false,
  requires_deposit boolean not null default false,
  deposit_amount_usd numeric check(deposit_amount_usd>0 and deposit_amount_usd<=10000 and deposit_amount_usd=trunc(deposit_amount_usd,2)),
  payment_deadline_hours integer check(payment_deadline_hours between 12 and 2160),
  payment_instructions text check(maw3ady_private.service_text(payment_instructions,1,2000)),
  deposit_applies_to_total boolean not null default true check(deposit_applies_to_total),
  deposit_refundable boolean not null default true,
  deposit_refund_deadline_hours integer not null default 24 check(deposit_refund_deadline_hours between 0 and 720),
  updated_by uuid not null references auth.users(id),updated_at timestamptz not null,
  unique(service_id,shop_id),foreign key(service_id,shop_id) references public.services(id,shop_id),
  check(requires_deposit=(deposit_amount_usd is not null)),
  check(not is_bookable_online or (requirements_configured and addons_configured))
);
create table public.service_resource_requirements (
  shop_id uuid not null,service_id uuid not null,
  resource_type text not null check(resource_type in ('room','station','equipment')),
  quantity integer not null check(quantity between 1 and 10),
  primary key(service_id,resource_type),
  foreign key(service_id,shop_id) references public.service_booking_configuration(service_id,shop_id)
);
create table public.service_addons (
  shop_id uuid not null,service_id uuid not null,addon_id uuid not null,
  primary key(service_id,addon_id),
  foreign key(service_id,shop_id) references public.service_booking_configuration(service_id,shop_id),
  foreign key(addon_id,shop_id) references public.addons(id,shop_id)
);
create index service_addons_addon on public.service_addons(addon_id,shop_id);
create table public.shop_booking_publication (
  shop_id uuid primary key references public.shops(id),version integer not null check(version>0),
  is_published boolean not null default false,
  public_description text check(maw3ady_private.service_text(public_description,1,2000)),
  updated_by uuid not null references auth.users(id),updated_at timestamptz not null
);
create table public.staff_booking_publication (
  staff_id uuid primary key,shop_id uuid not null,version integer not null check(version>0),
  is_bookable_online boolean not null default false,
  updated_by uuid not null references auth.users(id),updated_at timestamptz not null,
  unique(staff_id,shop_id),foreign key(staff_id,shop_id) references public.staff(id,shop_id)
);

-- Each history row binds its typed identity through restrictive tenant FKs.
-- Association snapshots are relational, including an explicit empty-set head.
create table maw3ady_private.booking_catalog_history (
  id uuid primary key,shop_id uuid not null references public.shops(id),
  kind text not null check(kind in ('resource','addon','service','shop','staff','unavailability')),
  entity_id uuid not null,version integer not null check(version>0),snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  resource_id uuid,addon_id uuid,service_id uuid,staff_id uuid,period_id uuid,
  actor_user_id uuid not null references auth.users(id),changed_at timestamptz not null,
  unique(id,shop_id),unique(kind,entity_id,version),
  foreign key(resource_id,shop_id) references public.resources(id,shop_id),
  foreign key(addon_id,shop_id) references public.addons(id,shop_id),
  foreign key(service_id,shop_id) references public.services(id,shop_id),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id),
  foreign key(period_id,shop_id,resource_id) references public.resource_unavailability(id,shop_id,resource_id),
  check(case kind
    when 'resource' then resource_id=entity_id and addon_id is null and service_id is null and staff_id is null and period_id is null
    when 'addon' then addon_id=entity_id and resource_id is null and service_id is null and staff_id is null and period_id is null
    when 'service' then service_id=entity_id and resource_id is null and addon_id is null and staff_id is null and period_id is null
    when 'staff' then staff_id=entity_id and resource_id is null and addon_id is null and service_id is null and period_id is null
    when 'shop' then shop_id=entity_id and num_nonnulls(resource_id,addon_id,service_id,staff_id,period_id)=0
    when 'unavailability' then period_id=entity_id and resource_id is not null and addon_id is null and service_id is null and staff_id is null
    else false end is true)
);
create table maw3ady_private.booking_catalog_history_addons (
  history_id uuid not null,shop_id uuid not null,addon_id uuid not null,
  primary key(history_id,addon_id),foreign key(history_id,shop_id) references maw3ady_private.booking_catalog_history(id,shop_id),
  foreign key(addon_id,shop_id) references public.addons(id,shop_id)
);
create table maw3ady_private.booking_catalog_history_requirements (
  history_id uuid not null,shop_id uuid not null,resource_type text not null check(resource_type in ('room','station','equipment')),
  quantity integer not null check(quantity between 1 and 10),primary key(history_id,resource_type),
  foreign key(history_id,shop_id) references maw3ady_private.booking_catalog_history(id,shop_id)
);
create table maw3ady_private.booking_catalog_mutations (
  actor_user_id uuid not null references auth.users(id),request_id uuid not null,shop_id uuid not null,
  history_id uuid not null,operation text not null,normalization_version integer not null default 1 check(normalization_version=1),
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),changed_at timestamptz not null,
  primary key(actor_user_id,request_id),foreign key(history_id,shop_id) references maw3ady_private.booking_catalog_history(id,shop_id)
);
create function maw3ady_private.booking_catalog_immutable() returns trigger
language plpgsql set search_path='' as $$ begin raise sqlstate '42501' using message='immutable_booking_catalog_history'; end $$;
create function maw3ady_private.booking_resource_identity() returns trigger
language plpgsql set search_path='' as $$ begin
  if new.id<>old.id or new.shop_id<>old.shop_id or new.resource_type<>old.resource_type then
    raise sqlstate '42501' using message='immutable_resource_identity'; end if;
  return new;
end $$;

create trigger resources_identity before update on public.resources for each row execute function maw3ady_private.booking_resource_identity();

grant usage on schema public,maw3ady_private to maw3ady_booking_catalog;
grant select(id,name,timezone,status,deleted_at,created_at,approved_at,approved_by,city_id,catalog_version,neighborhood_id) on public.shops to maw3ady_booking_catalog;
create policy booking_catalog_shop_read on public.shops for select to maw3ady_booking_catalog using(maw3ady_private.booking_owner(id,statement_timestamp()));
grant select(id,shop_id,user_id,role,is_active,accepted_at),update(id) on public.shop_members to maw3ady_booking_catalog;
create policy booking_catalog_member_read on public.shop_members for select to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp()));
create policy booking_catalog_member_lock on public.shop_members for update to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp())) with check(false);
grant select,update(id) on public.subscriptions to maw3ady_booking_catalog;
create policy booking_catalog_subscription_read on public.subscriptions for select to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp()));
create policy booking_catalog_subscription_lock on public.subscriptions for update to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp())) with check(false);
grant update(id) on public.shops to maw3ady_booking_catalog;
create policy booking_catalog_shop_lock on public.shops for update to maw3ady_booking_catalog using(maw3ady_private.booking_owner(id,statement_timestamp())) with check(false);
grant select on public.services,public.staff,public.staff_services,public.shop_weekly_hours,public.staff_weekly_hours,public.shop_deposit_settings,public.shop_categories to maw3ady_booking_catalog;
do $$ declare obj text; begin
  foreach obj in array array['services','staff','staff_services','shop_weekly_hours','staff_weekly_hours','shop_deposit_settings','shop_categories'] loop
    execute format('create policy booking_catalog_parent_read on public.%I for select to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp()))',obj);
  end loop;
end $$;
-- Publication uses the reviewed catalog's current active references, never arbitrary labels.
grant select on public.geography_catalog_versions,public.geography_localities,public.geography_neighborhoods to maw3ady_booking_catalog;
create policy booking_catalog_release_read on public.geography_catalog_versions for select to maw3ady_booking_catalog using(active);
create policy booking_catalog_locality_read on public.geography_localities for select to maw3ady_booking_catalog using(active);
create policy booking_catalog_neighborhood_read on public.geography_neighborhoods for select to maw3ady_booking_catalog using(active);

do $$ declare obj text; begin
  foreach obj in array array['public.resources','public.addons','public.resource_unavailability','public.service_booking_configuration',
    'public.service_resource_requirements','public.service_addons','public.shop_booking_publication','public.staff_booking_publication',
    'maw3ady_private.booking_catalog_history','maw3ady_private.booking_catalog_history_addons','maw3ady_private.booking_catalog_history_requirements','maw3ady_private.booking_catalog_mutations'] loop
    execute format('alter table %s enable row level security',obj);
    execute format('alter table %s force row level security',obj);
    execute format('revoke all on %s from public,anon,authenticated,service_role',obj);
    execute format('grant select,insert on %s to maw3ady_booking_catalog',obj);
    execute format('create policy booking_catalog_read on %s for select to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp()))',obj);
    execute format('create policy booking_catalog_insert on %s for insert to maw3ady_booking_catalog with check(maw3ady_private.booking_owner(shop_id,statement_timestamp()))',obj);
    if obj like 'public.%' then
      execute format('grant update on %s to maw3ady_booking_catalog',obj);
      execute format('create policy booking_catalog_update on %s for update to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp())) with check(maw3ady_private.booking_owner(shop_id,statement_timestamp()))',obj);
    else
      execute format('create trigger booking_catalog_immutable before update or delete on %s for each row execute function maw3ady_private.booking_catalog_immutable()',obj);
      execute format('create trigger booking_catalog_no_truncate before truncate on %s for each statement execute function maw3ady_private.booking_catalog_immutable()',obj);
    end if;
  end loop;
  foreach obj in array array['public.service_resource_requirements','public.service_addons'] loop
    execute format('grant delete on %s to maw3ady_booking_catalog',obj);
    execute format('create policy booking_catalog_delete on %s for delete to maw3ady_booking_catalog using(maw3ady_private.booking_owner(shop_id,statement_timestamp()))',obj);
  end loop;
end $$;

-- Preserve the existing audit constraint exactly and extend only this event.
do $$ declare prior text; begin
  select pg_get_constraintdef(oid) into prior from pg_constraint where conrelid='public.audit_log'::regclass and conname='audit_log_action_actor_check';
  if prior is null then raise exception 'audit constraint missing'; end if;
  alter table public.audit_log drop constraint audit_log_action_actor_check;
  execute 'alter table public.audit_log add constraint audit_log_action_actor_check check (('||substring(prior from 7)||') or (action=''booking.catalog_changed'' and actor_type=''user'' and actor_admin_id is null))';
end $$;
grant insert(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_booking_catalog;
create policy booking_catalog_audit on public.audit_log for insert to maw3ady_booking_catalog with check(actor_user_id=maw3ady_private.booking_actor(clock_timestamp()) and actor_type='user' and actor_admin_id is null and action='booking.catalog_changed' and entity_type='shop' and maw3ady_private.booking_owner(entity_id,statement_timestamp()));

create function maw3ady_private.booking_catalog_keys(value jsonb,keys text[]) returns boolean
language sql immutable set search_path='' as $$
select coalesce(jsonb_typeof(value)='object' and
  (select coalesce(array_agg(k order by k collate "C"),'{}'::text[]) from jsonb_object_keys(value) k)=
  (select coalesce(array_agg(k order by k collate "C"),'{}'::text[]) from unnest(keys) k),false)
$$;
create function maw3ady_private.booking_catalog_uuid(value jsonb) returns uuid
language plpgsql immutable set search_path='' as $$ begin
  if jsonb_typeof(value) is distinct from 'string' or value#>>'{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  return (value#>>'{}')::uuid;
end $$;
create function maw3ady_private.booking_catalog_integer(value jsonb,minimum integer,maximum integer) returns integer
language plpgsql immutable set search_path='' as $$ declare n numeric; begin
  if jsonb_typeof(value) is distinct from 'number' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  n:=(value#>>'{}')::numeric;
  if n<>trunc(n) or n<minimum or n>maximum then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  return n::integer;
end $$;
create function maw3ady_private.booking_catalog_money(value jsonb,nullable boolean default false) returns jsonb
language plpgsql immutable set search_path='' as $$ declare n numeric; begin
  if nullable and value='null'::jsonb then return 'null'::jsonb; end if;
  if jsonb_typeof(value) is distinct from 'string' or length(value#>>'{}')>8 or value#>>'{}' !~ '^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  n:=(value#>>'{}')::numeric;
  if n>10000 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  return to_jsonb(to_char(n,'FM999990.00'));
end $$;
create function maw3ady_private.booking_catalog_text(value jsonb,maximum integer,nullable boolean default false) returns jsonb
language plpgsql immutable set search_path='' as $$ declare result text; begin
  if nullable and value='null'::jsonb then return 'null'::jsonb; end if;
  if jsonb_typeof(value) is distinct from 'string' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  result:=btrim(value#>>'{}');
  if nullable and result='' then return 'null'::jsonb; end if;
  if not maw3ady_private.service_text(result,case when nullable then 1 else 2 end,maximum) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  return to_jsonb(result);
end $$;
create function maw3ady_private.booking_catalog_fields(operation text,value jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare result jsonb; item jsonb; required jsonb:='[]'; ids uuid[]:='{}'; seen text[]:='{}'; id uuid; t text; n integer; k text;
begin
  if operation in ('create_resource','update_resource','create_addon','update_addon') then
    if not maw3ady_private.booking_catalog_keys(value,array['name','description','display_order']||
      case when operation='create_resource' then array['resource_type'] when operation like '%addon' then array['price_usd','duration_minutes'] else '{}'::text[] end)
      then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    result:=jsonb_build_object('name',maw3ady_private.booking_catalog_text(value->'name',100),
      'description',maw3ady_private.booking_catalog_text(value->'description',1000,true),
      'display_order',maw3ady_private.booking_catalog_integer(value->'display_order',0,9999));
    if operation='create_resource' then
      if jsonb_typeof(value->'resource_type') is distinct from 'string' or value->>'resource_type' not in ('room','station','equipment') then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
      result:=result||jsonb_build_object('resource_type',value->'resource_type');
    elsif operation like '%addon' then
      result:=result||jsonb_build_object('price_usd',maw3ady_private.booking_catalog_money(value->'price_usd'),
        'duration_minutes',maw3ady_private.booking_catalog_integer(value->'duration_minutes',0,720));
    end if;
    return result;
  elsif operation in ('set_resource_active','set_addon_active','set_staff_online') then
    k:=case when operation='set_staff_online' then 'is_bookable_online' else 'is_active' end;
    if not maw3ady_private.booking_catalog_keys(value,array[k]) or jsonb_typeof(value->k) is distinct from 'boolean' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    return value;
  elsif operation='set_shop_publication' then
    if not maw3ady_private.booking_catalog_keys(value,array['is_published','public_description']) or jsonb_typeof(value->'is_published') is distinct from 'boolean' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    return value||jsonb_build_object('public_description',maw3ady_private.booking_catalog_text(value->'public_description',2000,true));
  elsif operation='configure_service' then
    if not maw3ady_private.booking_catalog_keys(value,array['is_bookable_online','requirements_configured','addons_configured','requirements','addon_ids','requires_deposit','deposit_amount_usd','payment_deadline_hours','payment_instructions','deposit_refundable','deposit_refund_deadline_hours']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    foreach k in array array['is_bookable_online','requirements_configured','addons_configured','requires_deposit','deposit_refundable'] loop
      if jsonb_typeof(value->k) is distinct from 'boolean' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    end loop;
    if jsonb_typeof(value->'requirements') is distinct from 'array' or jsonb_array_length(value->'requirements')>3
      or jsonb_typeof(value->'addon_ids') is distinct from 'array' or jsonb_array_length(value->'addon_ids')>100 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    for item in select a from jsonb_array_elements(value->'requirements') a order by a->>'resource_type' collate "C" loop
      if not maw3ady_private.booking_catalog_keys(item,array['resource_type','quantity']) or jsonb_typeof(item->'resource_type') is distinct from 'string' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
      t:=item->>'resource_type';n:=maw3ady_private.booking_catalog_integer(item->'quantity',1,10);
      if t not in ('room','station','equipment') or t=any(seen) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
      seen:=array_append(seen,t);required:=required||jsonb_build_array(jsonb_build_object('resource_type',t,'quantity',n));
    end loop;
    for item in select a from jsonb_array_elements(value->'addon_ids') a loop
      id:=maw3ady_private.booking_catalog_uuid(item);
      if id=any(ids) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
      ids:=array_append(ids,id);
    end loop;
    select coalesce(array_agg(a order by a),'{}'::uuid[]) into ids from unnest(ids) a;
    result:=value||jsonb_build_object('requirements',required,'addon_ids',to_jsonb(ids),
      'deposit_amount_usd',maw3ady_private.booking_catalog_money(value->'deposit_amount_usd',true),
      'payment_instructions',maw3ady_private.booking_catalog_text(value->'payment_instructions',2000,true),
      'payment_deadline_hours',case when value->'payment_deadline_hours'='null'::jsonb then null else maw3ady_private.booking_catalog_integer(value->'payment_deadline_hours',12,2160) end,
      'deposit_refund_deadline_hours',maw3ady_private.booking_catalog_integer(value->'deposit_refund_deadline_hours',0,720));
    if (not (result->>'requirements_configured')::boolean and jsonb_array_length(required)>0)
      or (not (result->>'addons_configured')::boolean and cardinality(ids)>0)
      or ((result->>'is_bookable_online')::boolean and (not (result->>'requirements_configured')::boolean or not (result->>'addons_configured')::boolean))
      or ((result->>'requires_deposit')::boolean and coalesce((result->>'deposit_amount_usd')::numeric,0)<=0)
      or (not (result->>'requires_deposit')::boolean and result->'deposit_amount_usd'<>'null'::jsonb) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    return result;
  elsif operation in ('create_unavailability','correct_unavailability') then
    return maw3ady_private.hours_fields(value);
  elsif operation in ('archive_resource','archive_addon','cancel_unavailability') then return '{}'::jsonb;
  end if;
  raise sqlstate 'PT400' using message='invalid_catalog_request';
exception when sqlstate 'PT400' then raise sqlstate 'PT400' using message='invalid_catalog_request';
  when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT400' using message='invalid_catalog_request';
end $$;

create function maw3ady_private.booking_catalog_context(target uuid,stamp timestamptz) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare shop record;sub record;intact boolean;clean boolean;reason text;
begin
  if maw3ady_private.booking_actor(stamp) is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if not maw3ady_private.booking_owner(target,stamp) then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
  select id,name,timezone,created_at into shop from public.shops where id=target;
  select * into sub from public.subscriptions where shop_id=target;
  intact:=coalesce(sub.trial_started_at=shop.created_at and sub.trial_ends_at=sub.trial_started_at+interval '720 hours',false);
  clean:=coalesce(sub.current_period_start is null and sub.current_period_end is null and not sub.cancel_at_period_end
    and sub.cancelled_at is null and sub.cancellation_reason is null and sub.suspended_at is null and sub.suspended_by is null
    and sub.suspension_reason is null and sub.grace_period_ends_at is null and not sub.annual_refund_used and sub.annual_refund_used_at is null,false);
  reason:=case when maw3ady_private.booking_trial(target,stamp) then 'trial_available'
    when intact and clean and sub.status::text in ('trialing','expired') and stamp>=sub.trial_ends_at then 'trial_expired' else 'entitlement_unavailable' end;
  return jsonb_build_object('shop_id',shop.id,'shop_name',shop.name,'timezone',shop.timezone,'access',
    jsonb_build_object('can_write',reason='trial_available','reason',reason,'trial_started_at',case when intact then maw3ady_private.hours_iso(sub.trial_started_at) end,
      'trial_ends_at',case when intact then maw3ady_private.hours_iso(sub.trial_ends_at) end,'evaluated_at',maw3ady_private.hours_iso(stamp)));
end $$;
create function maw3ady_private.booking_catalog_projection(kind text,target uuid) returns jsonb
language plpgsql stable security invoker set search_path='' as $$ declare result jsonb; begin
  if kind='resource' then
    select jsonb_build_object('entity_id',id,'name',name,'description',description,'display_order',display_order,'resource_type',resource_type,'version',version,
      'is_active',is_active,'archived_at',maw3ady_private.hours_iso(archived_at),'created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at)) into result from public.resources where id=target;
  elsif kind='addon' then
    select jsonb_build_object('entity_id',id,'name',name,'description',description,'display_order',display_order,'price_usd',to_char(price_usd,'FM999990.00'),'duration_minutes',duration_minutes,
      'version',version,'is_active',is_active,'archived_at',maw3ady_private.hours_iso(archived_at),'created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at)) into result from public.addons where id=target;
  elsif kind='service' then
    select jsonb_build_object('service_id',s.id,'version',coalesce(c.version,0),'is_bookable_online',coalesce(c.is_bookable_online,false),
      'requirements_configured',coalesce(c.requirements_configured,false),'addons_configured',coalesce(c.addons_configured,false),
      'requirements',coalesce((select jsonb_agg(jsonb_build_object('resource_type',r.resource_type,'quantity',r.quantity) order by r.resource_type collate "C") from public.service_resource_requirements r where r.service_id=s.id),'[]'::jsonb),
      'addon_ids',coalesce((select jsonb_agg(a.addon_id order by a.addon_id) from public.service_addons a where a.service_id=s.id),'[]'::jsonb),
      'requires_deposit',coalesce(c.requires_deposit,false),'deposit_amount_usd',case when c.deposit_amount_usd is not null then to_char(c.deposit_amount_usd,'FM999990.00') end,
      'payment_deadline_hours',c.payment_deadline_hours,'payment_instructions',c.payment_instructions,'deposit_refundable',coalesce(c.deposit_refundable,true),
      'deposit_refund_deadline_hours',coalesce(c.deposit_refund_deadline_hours,24)) into result
      from public.services s left join public.service_booking_configuration c on c.service_id=s.id and c.shop_id=s.shop_id where s.id=target;
  elsif kind='shop' then
    select jsonb_build_object('version',coalesce(p.version,0),'is_published',coalesce(p.is_published,false),'public_description',p.public_description) into result
      from public.shops s left join public.shop_booking_publication p on p.shop_id=s.id where s.id=target;
  elsif kind='staff' then
    select jsonb_build_object('entity_id',s.id,'name',s.name,'is_active',s.is_active,'archived_at',maw3ady_private.hours_iso(s.archived_at),
      'version',coalesce(p.version,0),'is_bookable_online',coalesce(p.is_bookable_online,false),
      'weekly_configured',exists(select 1 from public.staff_weekly_hours h where h.staff_id=s.id)) into result
      from public.staff s left join public.staff_booking_publication p on p.staff_id=s.id and p.shop_id=s.shop_id where s.id=target;
  elsif kind='unavailability' then
    select jsonb_build_object('entity_id',id,'resource_id',resource_id,'version',version,'fields',fields,'timezone',timezone,
      'starts_at',maw3ady_private.hours_iso(starts_at),'ends_at',maw3ady_private.hours_iso(ends_at),'resolution_version',resolution_version,
      'resolved_start_offset',resolved_start_offset,'resolved_end_offset',resolved_end_offset,'cancelled_at',maw3ady_private.hours_iso(cancelled_at),
      'created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at)) into result from public.resource_unavailability where id=target;
  end if;
  return result;
end $$;
create function maw3ady_private.booking_catalog_service_option(target uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
select jsonb_build_object('entity_id',id,'name',name,'is_active',is_active,'archived_at',maw3ady_private.hours_iso(deleted_at),
  'price_usd',to_char(price_usd,'FM999990.00'),'duration_minutes',duration_minutes,'buffer_minutes',buffer_minutes,
  'configuration',maw3ady_private.booking_catalog_projection('service',id)) from public.services where id=target
$$;

create function maw3ady_private.booking_catalog_service_ready(target uuid,need_staff boolean) returns boolean
language sql stable security invoker set search_path='' as $$
select coalesce((select s.is_active and s.deleted_at is null and c.is_bookable_online and c.requirements_configured and c.addons_configured
  and exists(select 1 from public.shop_categories sc where sc.shop_id=s.shop_id and sc.category=s.category)
  and (not c.requires_deposit or (c.deposit_amount_usd>0 and c.deposit_amount_usd<=s.price_usd
    and coalesce(c.payment_deadline_hours,d.default_payment_deadline_hours) between 12 and 2160
    and coalesce(c.payment_instructions,d.payment_instructions) is not null and length(coalesce(c.payment_instructions,d.payment_instructions)) between 1 and 2000))
  and not exists(select 1 from public.service_resource_requirements r where r.service_id=s.id and
    (select count(*) from public.resources u where u.shop_id=s.shop_id and u.resource_type=r.resource_type and u.is_active and u.archived_at is null)<r.quantity)
  and (not need_staff or (exists(select 1 from public.shop_weekly_hours h where h.shop_id=s.shop_id) and exists(
    select 1 from public.staff st join public.staff_services ss on ss.staff_id=st.id and ss.shop_id=st.shop_id
    join public.staff_booking_publication p on p.staff_id=st.id and p.shop_id=st.shop_id
    join public.staff_weekly_hours h on h.staff_id=st.id and h.shop_id=st.shop_id
    where ss.service_id=s.id and st.shop_id=s.shop_id and st.is_active and st.archived_at is null and p.is_bookable_online)))
  from public.services s join public.service_booking_configuration c on c.service_id=s.id and c.shop_id=s.shop_id
  left join public.shop_deposit_settings d on d.shop_id=s.shop_id where s.id=target),false)
$$;

create function public.mutate_owner_booking_catalog(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='10s' as $$
<<catalog_command>>
declare actor uuid;actor_now uuid;request uuid;target uuid;entity uuid;resource uuid;operation text;kind text;expected integer;creating boolean;
  fields jsonb;payload jsonb;digest text;context jsonb;before_state jsonb;after_state jsonb;prior record;stamp timestamptz;
  old_version integer;next_version integer;history uuid;bounds jsonb;row_data record;service record;defaults record;retained uuid[];keys text[];
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>32768 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  operation:=input->>'operation';
  if jsonb_typeof(input->'operation') is distinct from 'string' or operation not in ('create_resource','update_resource','set_resource_active','archive_resource',
    'create_addon','update_addon','set_addon_active','archive_addon','configure_service','set_shop_publication','set_staff_online',
    'create_unavailability','correct_unavailability','cancel_unavailability') then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  creating:=operation in ('create_resource','create_addon','create_unavailability');
  kind:=case when operation like '%unavailability' then 'unavailability' when operation like '%resource%' then 'resource' when operation like '%addon%' then 'addon'
    when operation='configure_service' then 'service' when operation='set_shop_publication' then 'shop' else 'staff' end;
  keys:=array['request_id','shop_id','operation'];
  if not creating then keys:=keys||array['expected_version']; end if;
  if not creating and kind<>'shop' then keys:=keys||array['target_id']; end if;
  if kind='unavailability' then keys:=keys||array['resource_id']; end if;
  if operation not in ('archive_resource','archive_addon','cancel_unavailability') then keys:=keys||array['fields']; end if;
  if not maw3ady_private.booking_catalog_keys(input,keys) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  request:=maw3ady_private.booking_catalog_uuid(input->'request_id');target:=maw3ady_private.booking_catalog_uuid(input->'shop_id');
  if not creating then expected:=maw3ady_private.booking_catalog_integer(input->'expected_version',case when kind in ('service','shop','staff') then 0 else 1 end,2147483647); end if;
  if not creating then entity:=case when kind='shop' then target else maw3ady_private.booking_catalog_uuid(input->'target_id') end; end if;
  if kind='unavailability' then resource:=maw3ady_private.booking_catalog_uuid(input->'resource_id'); end if;
  fields:=maw3ady_private.booking_catalog_fields(operation,input->'fields');
  payload:=jsonb_build_object('normalization_version',1,'operation',operation,'shop_id',target,'entity_id',entity,'resource_id',resource,'expected_version',expected,'fields',fields);
  digest:=encode(sha256(convert_to(payload::text,'UTF8')),'hex');
  actor:=maw3ady_private.booking_actor(clock_timestamp());
  if actor is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking-catalog:'||actor::text||':'||request::text,0));
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  -- Every relevant writer holds the shop guard first. Children never induce a
  -- cross-shop or reverse customer guard. Authorization follows all lock waits.
  if kind='resource' and not creating then perform 1 from public.resources where id=entity and shop_id=target for update;
  elsif kind='addon' and not creating then perform 1 from public.addons where id=entity and shop_id=target for update;
  elsif kind='service' then perform 1 from public.service_booking_configuration where service_id=entity and shop_id=target for update;
  elsif kind='shop' then perform 1 from public.shop_booking_publication where shop_id=target for update;
  elsif kind='staff' then perform 1 from public.staff_booking_publication where staff_id=entity and shop_id=target for update;
  elsif kind='unavailability' then
    perform 1 from public.resources where id=resource and shop_id=target for update;
    if not creating then perform 1 from public.resource_unavailability where id=entity and shop_id=target and resource_id=resource for update; end if;
  end if;
  with current_clock as materialized (select clock_timestamp() t)
    select t,maw3ady_private.booking_actor(t),maw3ady_private.booking_catalog_context(target,t) into stamp,actor_now,context from current_clock;
  if actor_now is distinct from actor then raise sqlstate 'PT403' using message='not_authorized'; end if;
  select m.payload_hash,m.operation,h.kind,h.entity_id,h.version,m.changed_at into prior
    from maw3ady_private.booking_catalog_mutations m join maw3ady_private.booking_catalog_history h on h.id=m.history_id and h.shop_id=m.shop_id
    where m.actor_user_id=actor and m.request_id=request;
  if found then
    if prior.payload_hash<>digest then raise sqlstate 'PT409' using message='catalog_key_reused'; end if;
    return jsonb_build_object('shop_id',target,'kind',prior.kind,'entity_id',prior.entity_id,'operation',prior.operation,'version',prior.version,'changed_at',maw3ady_private.hours_iso(prior.changed_at),'replayed',true);
  end if;
  if context->'access'->>'reason'='trial_expired' then raise sqlstate 'PT403' using message='trial_expired'; end if;
  if context->'access'->>'reason'<>'trial_available' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if not creating then
    if not (case kind
      when 'resource' then exists(select 1 from public.resources where id=entity and shop_id=target)
      when 'addon' then exists(select 1 from public.addons where id=entity and shop_id=target)
      when 'service' then exists(select 1 from public.services where id=entity and shop_id=target)
      when 'staff' then exists(select 1 from public.staff where id=entity and shop_id=target)
      when 'unavailability' then exists(select 1 from public.resource_unavailability where id=entity and shop_id=target and resource_id=resource)
      else entity=target end) then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
    before_state:=maw3ady_private.booking_catalog_projection(kind,entity);
    if before_state is null then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
    old_version:=(before_state->>'version')::integer;
    if kind in ('resource','addon','staff') and before_state->>'archived_at' is not null then raise sqlstate 'PT409' using message='catalog_archived'; end if;
    if kind='service' and not exists(select 1 from public.services s where s.id=entity and s.shop_id=target and s.deleted_at is null) then raise sqlstate 'PT409' using message='catalog_archived'; end if;
    if old_version<>expected then raise sqlstate 'PT409' using message='catalog_changed'; end if;
    if old_version=2147483647 then raise sqlstate 'PT409' using message='catalog_version_exhausted'; end if;
  else old_version:=0;entity:=gen_random_uuid(); end if;
  next_version:=old_version+1;

  if kind in ('resource','addon') then
    if creating then
      if (kind='resource' and (select count(*) from public.resources where shop_id=target and archived_at is null)>=100)
        or (kind='addon' and (select count(*) from public.addons where shop_id=target and archived_at is null)>=100) then raise sqlstate 'PT409' using message='catalog_limit_reached'; end if;
      if kind='resource' then
        insert into public.resources(id,shop_id,resource_type,name,description,display_order,version,created_by,updated_by,created_at,updated_at)
          values(entity,target,fields->>'resource_type',fields->>'name',fields->>'description',(fields->>'display_order')::integer,1,actor,actor,stamp,stamp);
      else
        insert into public.addons(id,shop_id,name,description,display_order,price_usd,duration_minutes,version,created_by,updated_by,created_at,updated_at)
          values(entity,target,fields->>'name',fields->>'description',(fields->>'display_order')::integer,(fields->>'price_usd')::numeric,(fields->>'duration_minutes')::integer,1,actor,actor,stamp,stamp);
      end if;
    else
      if operation like 'update_%' and (before_state-array['entity_id','version','is_active','archived_at','created_at','updated_at','resource_type'])=fields
        or operation like 'set_%' and before_state->'is_active'=fields->'is_active' then raise sqlstate 'PT409' using message='catalog_unchanged'; end if;
      if kind='resource' then
        update public.resources set name=case when operation='update_resource' then fields->>'name' else name end,
          description=case when operation='update_resource' then fields->>'description' else description end,
          display_order=case when operation='update_resource' then (fields->>'display_order')::integer else display_order end,
          is_active=case when operation='set_resource_active' then (fields->>'is_active')::boolean when operation='archive_resource' then false else is_active end,
          archived_at=case when operation='archive_resource' then stamp else archived_at end,archived_by=case when operation='archive_resource' then actor else archived_by end,
          version=next_version,updated_at=stamp,updated_by=actor where id=entity and shop_id=target;
      else
        update public.addons set name=case when operation='update_addon' then fields->>'name' else name end,
          description=case when operation='update_addon' then fields->>'description' else description end,
          display_order=case when operation='update_addon' then (fields->>'display_order')::integer else display_order end,
          price_usd=case when operation='update_addon' then (fields->>'price_usd')::numeric else price_usd end,
          duration_minutes=case when operation='update_addon' then (fields->>'duration_minutes')::integer else duration_minutes end,
          is_active=case when operation='set_addon_active' then (fields->>'is_active')::boolean when operation='archive_addon' then false else is_active end,
          archived_at=case when operation='archive_addon' then stamp else archived_at end,archived_by=case when operation='archive_addon' then actor else archived_by end,
          version=next_version,updated_at=stamp,updated_by=actor where id=entity and shop_id=target;
      end if;
    end if;
  elsif kind='service' then
    select id,shop_id,price_usd,is_active,deleted_at into service from public.services where id=entity and shop_id=target;
    select default_payment_deadline_hours,payment_instructions into defaults from public.shop_deposit_settings where shop_id=target;
    select coalesce(array_agg(addon_id),'{}'::uuid[]) into retained from public.service_addons where service_id=entity and shop_id=target;
    if exists(select 1 from jsonb_array_elements_text(fields->'addon_ids') a where not exists(select 1 from public.addons ad where ad.id=a::uuid and ad.shop_id=target and
      ((ad.is_active and ad.archived_at is null) or ad.id=any(retained)))) then raise sqlstate 'PT409' using message='selection_unavailable'; end if;
    if (fields->>'requires_deposit')::boolean and ((fields->>'deposit_amount_usd')::numeric>service.price_usd
      or coalesce(fields->>'payment_instructions',defaults.payment_instructions) is null
      or coalesce((fields->>'payment_deadline_hours')::integer,defaults.default_payment_deadline_hours) is null) then raise sqlstate 'PT409' using message='configuration_unavailable'; end if;
    if before_state-array['service_id','version']=fields then raise sqlstate 'PT409' using message='catalog_unchanged'; end if;
    insert into public.service_booking_configuration(service_id,shop_id,version,is_bookable_online,requirements_configured,addons_configured,requires_deposit,deposit_amount_usd,
      payment_deadline_hours,payment_instructions,deposit_refundable,deposit_refund_deadline_hours,updated_by,updated_at)
      values(entity,target,next_version,(fields->>'is_bookable_online')::boolean,(fields->>'requirements_configured')::boolean,(fields->>'addons_configured')::boolean,
        (fields->>'requires_deposit')::boolean,(fields->>'deposit_amount_usd')::numeric,(fields->>'payment_deadline_hours')::integer,fields->>'payment_instructions',
        (fields->>'deposit_refundable')::boolean,(fields->>'deposit_refund_deadline_hours')::integer,actor,stamp)
      on conflict(service_id) do update set version=excluded.version,is_bookable_online=excluded.is_bookable_online,requirements_configured=excluded.requirements_configured,
        addons_configured=excluded.addons_configured,requires_deposit=excluded.requires_deposit,deposit_amount_usd=excluded.deposit_amount_usd,payment_deadline_hours=excluded.payment_deadline_hours,
        payment_instructions=excluded.payment_instructions,deposit_refundable=excluded.deposit_refundable,deposit_refund_deadline_hours=excluded.deposit_refund_deadline_hours,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
    delete from public.service_addons where service_id=entity and shop_id=target;
    insert into public.service_addons(shop_id,service_id,addon_id) select target,entity,a::uuid from jsonb_array_elements_text(fields->'addon_ids') a;
    delete from public.service_resource_requirements where service_id=entity and shop_id=target;
    insert into public.service_resource_requirements(shop_id,service_id,resource_type,quantity) select target,entity,a->>'resource_type',(a->>'quantity')::integer from jsonb_array_elements(fields->'requirements') a;
    if (fields->>'is_bookable_online')::boolean and not maw3ady_private.booking_catalog_service_ready(entity,false) then raise sqlstate 'PT409' using message='configuration_unavailable'; end if;
  elsif kind='staff' then
    if before_state->'is_bookable_online'=fields->'is_bookable_online' then raise sqlstate 'PT409' using message='catalog_unchanged'; end if;
    if (fields->>'is_bookable_online')::boolean and (not (before_state->>'is_active')::boolean or not (before_state->>'weekly_configured')::boolean) then raise sqlstate 'PT409' using message='configuration_unavailable'; end if;
    insert into public.staff_booking_publication(staff_id,shop_id,version,is_bookable_online,updated_by,updated_at)
      values(entity,target,next_version,(fields->>'is_bookable_online')::boolean,actor,stamp)
      on conflict(staff_id) do update set version=excluded.version,is_bookable_online=excluded.is_bookable_online,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  elsif kind='shop' then
    if before_state-'version'=fields then raise sqlstate 'PT409' using message='catalog_unchanged'; end if;
    if (fields->>'is_published')::boolean and (not exists(
      select 1 from public.shops s join public.geography_localities l on l.id=s.city_id and l.catalog_version=s.catalog_version
      join public.geography_catalog_versions g on g.id=l.catalog_version
      where s.id=target and s.timezone='Asia/Beirut' and l.active and g.active
        and (s.neighborhood_id is null or exists(select 1 from public.geography_neighborhoods n where n.id=s.neighborhood_id and n.locality_id=s.city_id and n.catalog_version=s.catalog_version and n.active)))
      or not exists(select 1 from public.services s where s.shop_id=target and maw3ady_private.booking_catalog_service_ready(s.id,true))) then raise sqlstate 'PT409' using message='configuration_unavailable'; end if;
    insert into public.shop_booking_publication(shop_id,version,is_published,public_description,updated_by,updated_at)
      values(target,next_version,(fields->>'is_published')::boolean,fields->>'public_description',actor,stamp)
      on conflict(shop_id) do update set version=excluded.version,is_published=excluded.is_published,public_description=excluded.public_description,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
  elsif kind='unavailability' then
    select id,archived_at into row_data from public.resources where id=resource and shop_id=target;
    if not found then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
    if row_data.archived_at is not null then raise sqlstate 'PT409' using message='catalog_archived'; end if;
    if not creating then
      if before_state->>'resource_id'<>resource::text then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
      if before_state->>'cancelled_at' is not null then raise sqlstate 'PT409' using message='catalog_archived'; end if;
      if (before_state->>'starts_at')::timestamptz<=stamp then raise sqlstate 'PT409' using message='period_started'; end if;
      if operation='correct_unavailability' and before_state->'fields'=fields then raise sqlstate 'PT409' using message='catalog_unchanged'; end if;
    end if;
    if operation='cancel_unavailability' then
      update public.resource_unavailability set cancelled_at=stamp,cancelled_by=actor,version=next_version,updated_at=stamp,updated_by=actor where id=entity and shop_id=target;
    else
      bounds:=maw3ady_private.hours_bounds(fields,stamp);
      if exists(select 1 from public.resource_unavailability u where u.shop_id=target and u.resource_id=resource and u.id<>entity and u.cancelled_at is null
        and u.starts_at=(bounds->>'starts_at')::timestamptz and u.ends_at=(bounds->>'ends_at')::timestamptz) then raise sqlstate 'PT409' using message='period_duplicate'; end if;
      if creating then
        insert into public.resource_unavailability(id,shop_id,resource_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
          values(entity,target,resource,1,'Asia/Beirut',fields,(bounds->>'starts_at')::timestamptz,(bounds->>'ends_at')::timestamptz,bounds->>'resolved_start_offset',bounds->>'resolved_end_offset',actor,actor,stamp,stamp);
      else
        update public.resource_unavailability set fields=catalog_command.fields,starts_at=(bounds->>'starts_at')::timestamptz,ends_at=(bounds->>'ends_at')::timestamptz,
          resolved_start_offset=bounds->>'resolved_start_offset',resolved_end_offset=bounds->>'resolved_end_offset',version=next_version,updated_at=stamp,updated_by=actor where id=entity and shop_id=target;
      end if;
    end if;
  end if;
  after_state:=maw3ady_private.booking_catalog_projection(kind,entity);history:=gen_random_uuid();
  insert into maw3ady_private.booking_catalog_history(id,shop_id,kind,entity_id,version,snapshot,resource_id,addon_id,service_id,staff_id,period_id,actor_user_id,changed_at)
    values(history,target,kind,entity,next_version,after_state,case when kind='resource' then entity when kind='unavailability' then resource end,
      case when kind='addon' then entity end,case when kind='service' then entity end,case when kind='staff' then entity end,case when kind='unavailability' then entity end,actor,stamp);
  if kind='service' then
    insert into maw3ady_private.booking_catalog_history_addons(history_id,shop_id,addon_id) select history,target,addon_id from public.service_addons where service_id=entity and shop_id=target;
    insert into maw3ady_private.booking_catalog_history_requirements(history_id,shop_id,resource_type,quantity) select history,target,resource_type,quantity from public.service_resource_requirements where service_id=entity and shop_id=target;
  end if;
  insert into maw3ady_private.booking_catalog_mutations(actor_user_id,request_id,shop_id,history_id,operation,payload_hash,changed_at) values(actor,request,target,history,operation,digest,stamp);
  insert into public.audit_log(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at)
    values(actor,'user','booking.catalog_changed','shop',target,jsonb_build_object('request_id',request,'kind',kind,'entity_id',entity,'operation',operation,'before_version',old_version,'after_version',next_version),stamp);
  return jsonb_build_object('shop_id',target,'kind',kind,'entity_id',entity,'operation',operation,'version',next_version,'changed_at',maw3ady_private.hours_iso(stamp),'replayed',false);
exception when sqlstate 'PT400' then
    if sqlerrm='invalid_local_time' then raise; end if;
    raise sqlstate 'PT400' using message='invalid_catalog_request';
  when sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' or sqlstate 'PT503' then raise;
  when others then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.owner_booking_catalog(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare args jsonb;target uuid;entity uuid;kind text;filter text;page integer;cursor_order integer;cursor_id uuid;
  context jsonb;items jsonb;next_cursor jsonb;identities uuid[];orders integer[];n integer;
begin
  if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  args:=jsonb_build_object('filter','current','target_id',null,'cursor',null,'page_size',25)||input;
  if not maw3ady_private.booking_catalog_keys(args,array['shop_id','kind','filter','target_id','cursor','page_size']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  target:=maw3ady_private.booking_catalog_uuid(args->'shop_id');kind:=args->>'kind';filter:=args->>'filter';
  if kind is null or kind not in ('resource','addon') or filter is null or filter not in ('current','active','inactive','archived') then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  page:=maw3ady_private.booking_catalog_integer(args->'page_size',1,50);
  if args->'target_id'<>'null'::jsonb then entity:=maw3ady_private.booking_catalog_uuid(args->'target_id'); end if;
  if args->'cursor'<>'null'::jsonb then
    if not maw3ady_private.booking_catalog_keys(args->'cursor',array['display_order','entity_id']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    cursor_order:=maw3ady_private.booking_catalog_integer(args->'cursor'->'display_order',0,9999);cursor_id:=maw3ady_private.booking_catalog_uuid(args->'cursor'->'entity_id');
  end if;
  context:=maw3ady_private.booking_catalog_context(target,statement_timestamp());
  select array_agg(id order by display_order,id),array_agg(display_order order by display_order,id) into identities,orders from (
    select id,display_order from (
      select r.id,r.display_order,r.is_active,r.archived_at from public.resources r where r.shop_id=target and kind='resource'
      union all select a.id,a.display_order,a.is_active,a.archived_at from public.addons a where a.shop_id=target and kind='addon'
    ) source where (entity is not null and id=entity) or (entity is null and
      case filter when 'archived' then archived_at is not null when 'active' then archived_at is null and is_active when 'inactive' then archived_at is null and not is_active else archived_at is null end
      and (cursor_id is null or (display_order,id)>(cursor_order,cursor_id))) order by display_order,id limit page+1
  ) bounded;
  if entity is not null and coalesce(cardinality(identities),0)<>1 then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
  n:=least(page,coalesce(cardinality(identities),0));
  select coalesce(jsonb_agg(maw3ady_private.booking_catalog_projection(kind,id) order by ordinal),'[]'::jsonb) into items from unnest(identities[1:n]) with ordinality a(id,ordinal);
  if cardinality(identities)>page then next_cursor:=jsonb_build_object('display_order',orders[page],'entity_id',identities[page]); end if;
  return jsonb_build_object('context',context,'kind',kind,'items',items,'next_cursor',next_cursor);
end $$;

create function public.owner_booking_settings(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare args jsonb;target uuid;service uuid;section text;page integer;cursor_id uuid;cursor_order integer;context jsonb;items jsonb;chosen jsonb;defaults jsonb;configured jsonb;ids uuid[];orders integer[];next_cursor jsonb;n integer;
begin
  if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  args:=jsonb_build_object('service_id',null,'section','shop','cursor',null,'page_size',25)||input;
  if not maw3ady_private.booking_catalog_keys(args,array['shop_id','service_id','section','cursor','page_size']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  target:=maw3ady_private.booking_catalog_uuid(args->'shop_id');section:=args->>'section';page:=maw3ady_private.booking_catalog_integer(args->'page_size',1,50);
  if section is null or section not in ('shop','services','staff','addons') then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  if args->'service_id'<>'null'::jsonb then service:=maw3ady_private.booking_catalog_uuid(args->'service_id'); end if;
  if args->'cursor'<>'null'::jsonb then
    if not maw3ady_private.booking_catalog_keys(args->'cursor',array['display_order','entity_id']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    cursor_order:=maw3ady_private.booking_catalog_integer(args->'cursor'->'display_order',0,9999);cursor_id:=maw3ady_private.booking_catalog_uuid(args->'cursor'->'entity_id');
  end if;
  context:=maw3ady_private.booking_catalog_context(target,statement_timestamp());
  if service is not null then
    if not exists(select 1 from public.services s where s.id=service and s.shop_id=target) then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
    chosen:=maw3ady_private.booking_catalog_service_option(service);
  end if;
  select array_agg(id order by display_order,id),array_agg(display_order order by display_order,id) into ids,orders from (
    select id,display_order from (
      select s.id,s.display_order from public.services s where s.shop_id=target and section='services'
      union all select s.id,s.display_order from public.staff s where s.shop_id=target and section='staff'
      union all select a.id,a.display_order from public.addons a where a.shop_id=target and section='addons' and a.archived_at is null
    ) source where cursor_id is null or (display_order,id)>(cursor_order,cursor_id) order by display_order,id limit page+1
  ) bounded;
  n:=least(page,coalesce(cardinality(ids),0));
  select coalesce(jsonb_agg(case section when 'services' then maw3ady_private.booking_catalog_service_option(id)
    when 'staff' then maw3ady_private.booking_catalog_projection('staff',id) else maw3ady_private.booking_catalog_projection('addon',id) end order by ordinal),'[]'::jsonb) into items
    from unnest(ids[1:n]) with ordinality a(id,ordinal);
  if cardinality(ids)>page then next_cursor:=jsonb_build_object('display_order',orders[page],'entity_id',ids[page]); end if;
  select jsonb_build_object('payment_deadline_hours',default_payment_deadline_hours,'payment_instructions',payment_instructions) into defaults from public.shop_deposit_settings where shop_id=target;
  select coalesce(jsonb_agg(maw3ady_private.booking_catalog_projection('addon',a.addon_id) order by a.addon_id),'[]'::jsonb) into configured from public.service_addons a where a.service_id=service and a.shop_id=target;
  if jsonb_array_length(configured)>100 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  return jsonb_build_object('context',context,'publication',maw3ady_private.booking_catalog_projection('shop',target),
    'defaults',coalesce(defaults,jsonb_build_object('payment_deadline_hours',null,'payment_instructions',null)),'service',chosen,'section',section,'items',items,'next_cursor',next_cursor,'configured_addons',configured);
end $$;

create function public.owner_resource_unavailability(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare args jsonb;target uuid;resource uuid;entity uuid;filter text;page integer;cursor_start timestamptz;cursor_id uuid;
  context jsonb;items jsonb;ids uuid[];starts timestamptz[];next_cursor jsonb;n integer;
begin
  if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  args:=jsonb_build_object('filter','current','target_id',null,'cursor',null,'page_size',25)||input;
  if not maw3ady_private.booking_catalog_keys(args,array['shop_id','resource_id','filter','target_id','cursor','page_size']) then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  target:=maw3ady_private.booking_catalog_uuid(args->'shop_id');resource:=maw3ady_private.booking_catalog_uuid(args->'resource_id');filter:=args->>'filter';
  if filter is null or filter not in ('current','cancelled','all') then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
  page:=maw3ady_private.booking_catalog_integer(args->'page_size',1,50);
  if args->'target_id'<>'null'::jsonb then entity:=maw3ady_private.booking_catalog_uuid(args->'target_id'); end if;
  if args->'cursor'<>'null'::jsonb then
    if not maw3ady_private.booking_catalog_keys(args->'cursor',array['starts_at','entity_id']) or jsonb_typeof(args->'cursor'->'starts_at') is distinct from 'string'
      or args->'cursor'->>'starts_at' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9:.]+(Z|[+-][0-9]{2}:[0-9]{2})$' then raise sqlstate 'PT400' using message='invalid_catalog_request'; end if;
    cursor_start:=(args->'cursor'->>'starts_at')::timestamptz;cursor_id:=maw3ady_private.booking_catalog_uuid(args->'cursor'->'entity_id');
  end if;
  context:=maw3ady_private.booking_catalog_context(target,statement_timestamp());
  if not exists(select 1 from public.resources r where r.id=resource and r.shop_id=target) then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
  select array_agg(id order by starts_at,id),array_agg(starts_at order by starts_at,id) into ids,starts from (
    select id,starts_at from public.resource_unavailability u where u.shop_id=target and u.resource_id=resource
      and ((entity is not null and id=entity) or (entity is null and (filter='all' or (filter='current')=(cancelled_at is null))
        and (cursor_id is null or (starts_at,id)>(cursor_start,cursor_id)))) order by starts_at,id limit page+1
  ) bounded;
  if entity is not null and coalesce(cardinality(ids),0)<>1 then raise sqlstate 'PT404' using message='catalog_unavailable'; end if;
  n:=least(page,coalesce(cardinality(ids),0));
  select coalesce(jsonb_agg(maw3ady_private.booking_catalog_projection('unavailability',id) order by ordinal),'[]'::jsonb) into items from unnest(ids[1:n]) with ordinality a(id,ordinal);
  if cardinality(ids)>page then next_cursor:=jsonb_build_object('starts_at',maw3ady_private.hours_iso(starts[page]),'entity_id',ids[page]); end if;
  return jsonb_build_object('context',context,'resource',maw3ady_private.booking_catalog_projection('resource',resource),'items',items,'next_cursor',next_cursor);
exception when invalid_datetime_format or datetime_field_overflow then raise sqlstate 'PT400' using message='invalid_catalog_request';
end $$;

-- Assign all callable and internal functions to the nonlogin, no-bypass role.
-- Exposed wrappers are the only ordinary authenticated capability.
do $$ declare f record;begin
  execute format('grant maw3ady_booking_catalog to %I with inherit true,set true',current_user);
  grant create on schema public,maw3ady_private to maw3ady_booking_catalog;
  for f in select p.oid::regprocedure signature,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and (p.proname like 'booking_catalog_%' or p.proname='booking_resource_identity'))
      or (n.nspname='public' and p.proname in ('owner_booking_catalog','owner_booking_settings','owner_resource_unavailability','mutate_owner_booking_catalog')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    execute format('alter function %s owner to maw3ady_booking_catalog',f.signature);
    if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature); end if;
  end loop;
  revoke create on schema public,maw3ady_private from maw3ady_booking_catalog;
  execute format('revoke maw3ady_booking_catalog from %I',current_user);
end $$;
notify pgrst,'reload schema';
commit;
