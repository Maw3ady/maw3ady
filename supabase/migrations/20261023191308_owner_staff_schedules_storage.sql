begin;

-- Normalize only local intent. Conversion/current entitlement never participates
-- in receipt identity. Shop day states are deliberately not accepted here.
create function maw3ady_private.staff_schedule_days(value jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare translated jsonb; result jsonb;
begin
  if value is null or jsonb_typeof(value)<>'array' then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  if exists(select 1 from jsonb_array_elements(value) d where jsonb_typeof(d)<>'object' or not d ? 'state'
    or jsonb_typeof(d->'state')<>'string' or d->>'state'<>all(array['unconfigured','non_working','working'])) then
    raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  select jsonb_agg(d||jsonb_build_object('state',case d->>'state' when 'non_working' then 'closed' when 'working' then 'open' else 'unconfigured' end) order by n)
    into translated from jsonb_array_elements(value) with ordinality x(d,n);
  result:=maw3ady_private.hours_days(translated);
  return (select jsonb_agg(d||jsonb_build_object('state',case d->>'state' when 'closed' then 'non_working' when 'open' then 'working' else 'unconfigured' end) order by n)
    from jsonb_array_elements(result) with ordinality x(d,n));
exception when sqlstate 'PT400' then raise sqlstate 'PT400' using message='invalid_staff_schedule_request';
end $$;
create function maw3ady_private.staff_schedule_fields(value jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
begin return maw3ady_private.hours_fields(value);
exception when sqlstate 'PT400' then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end $$;

create table public.staff_weekly_hours (
  staff_id uuid primary key,
  shop_id uuid not null,
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  days jsonb not null check(days=maw3ady_private.staff_schedule_days(days)),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null,
  unique(staff_id,shop_id),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id)
);
create index staff_weekly_hours_shop on public.staff_weekly_hours(shop_id,staff_id);
create table public.staff_time_off (
  id uuid primary key,
  shop_id uuid not null,
  staff_id uuid not null,
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  fields jsonb not null check(fields=maw3ady_private.staff_schedule_fields(fields)),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  resolution_version integer not null default 1 check(resolution_version=1),
  resolved_start_offset text not null check(resolved_start_offset ~ '^[+-][0-9]{2}:[0-5][0-9]$'),
  resolved_end_offset text not null check(resolved_end_offset ~ '^[+-][0-9]{2}:[0-5][0-9]$'),
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  cancelled_by uuid references auth.users(id),
  cancelled_at timestamptz,
  unique(id,staff_id,shop_id),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id),
  check(starts_at<ends_at),
  check(date_trunc('minute',starts_at)=starts_at and date_trunc('minute',ends_at)=ends_at),
  check(fields->>'kind'<>'timed' or ends_at-starts_at between interval '1 minute' and interval '168 hours'),
  check((cancelled_at is null)=(cancelled_by is null))
);
create index staff_time_off_shop_staff_start on public.staff_time_off(shop_id,staff_id,starts_at,id);
create unique index staff_time_off_active_period on public.staff_time_off(shop_id,staff_id,starts_at,ends_at) where cancelled_at is null;

create table maw3ady_private.staff_weekly_hours_history (
  staff_id uuid not null,
  shop_id uuid not null,
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  before_state jsonb not null,
  after_state jsonb not null,
  actor_user_id uuid not null references auth.users(id),
  changed_at timestamptz not null,
  primary key(staff_id,version),
  unique(staff_id,shop_id,version),
  foreign key(staff_id,shop_id) references public.staff_weekly_hours(staff_id,shop_id),
  check(before_state ?& array['shop_id','staff_id','version','days','timezone','updated_by','updated_at']),
  check(after_state ?& array['shop_id','staff_id','version','days','timezone','updated_by','updated_at']),
  check((before_state->>'version')::integer=version-1 and (after_state->>'version')::integer=version),
  check((before_state->>'staff_id')::uuid=staff_id and (after_state->>'staff_id')::uuid=staff_id),
  check((before_state->>'shop_id')::uuid=shop_id and (after_state->>'shop_id')::uuid=shop_id),
  check(before_state->'days'=maw3ady_private.staff_schedule_days(before_state->'days')),
  check(after_state->'days'=maw3ady_private.staff_schedule_days(after_state->'days'))
);
create index staff_weekly_hours_history_shop on maw3ady_private.staff_weekly_hours_history(shop_id,staff_id,version);
create table maw3ady_private.staff_time_off_history (
  time_off_id uuid not null,
  staff_id uuid not null,
  shop_id uuid not null,
  version integer not null check(version>0),
  before_state jsonb,
  after_state jsonb not null,
  actor_user_id uuid not null references auth.users(id),
  changed_at timestamptz not null,
  primary key(time_off_id,version),
  unique(time_off_id,staff_id,shop_id,version),
  foreign key(time_off_id,staff_id,shop_id) references public.staff_time_off(id,staff_id,shop_id),
  check((version=1 and before_state is null) or (version>1 and before_state is not null and (before_state->>'version')::integer=version-1)),
  check(after_state ?& array['time_off_id','staff_id','shop_id','version','fields','timezone','starts_at','ends_at','resolution_version','resolved_start_offset','resolved_end_offset','created_by','updated_by','created_at','updated_at','cancelled_by','cancelled_at']),
  check((after_state->>'version')::integer=version and (after_state->>'time_off_id')::uuid=time_off_id
    and (after_state->>'staff_id')::uuid=staff_id and (after_state->>'shop_id')::uuid=shop_id)
);
create index staff_time_off_history_shop on maw3ady_private.staff_time_off_history(shop_id,staff_id,time_off_id,version);
create table maw3ady_private.staff_schedule_mutations (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  request_id uuid not null,
  shop_id uuid not null,
  staff_id uuid not null,
  resource_kind text not null check(resource_kind in ('weekly','time_off')),
  time_off_id uuid,
  operation text not null check(operation in ('replace_week','create_time_off','correct_time_off','cancel_time_off')),
  normalization_version integer not null default 1 check(normalization_version=1),
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
  version integer not null check(version>0),
  weekly_version integer,
  time_off_version integer,
  changed_at timestamptz not null,
  unique(actor_user_id,request_id),
  foreign key(staff_id,shop_id,weekly_version) references maw3ady_private.staff_weekly_hours_history(staff_id,shop_id,version),
  foreign key(time_off_id,staff_id,shop_id,time_off_version) references maw3ady_private.staff_time_off_history(time_off_id,staff_id,shop_id,version),
  check((resource_kind='weekly' and time_off_id is null and operation='replace_week' and weekly_version is not null and weekly_version=version and time_off_version is null) or
    (resource_kind='time_off' and time_off_id is not null and operation in ('create_time_off','correct_time_off','cancel_time_off') and time_off_version is not null and time_off_version=version and weekly_version is null))
);
create index staff_schedule_mutations_staff on maw3ady_private.staff_schedule_mutations(shop_id,staff_id);

alter table public.audit_log drop constraint audit_log_action_actor_check;
alter table public.audit_log add constraint audit_log_action_actor_check check (
  (action in ('shop.application_submitted','service.created','service.updated','service.activated','service.deactivated','service.archived',
    'shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled',
    'staff.created','staff.updated','staff.activated','staff.deactivated','staff.archived',
    'staff.hours_replaced','staff.time_off_created','staff.time_off_corrected','staff.time_off_cancelled') and actor_type='user' and actor_admin_id is null)
  or (action in ('shop.application_approved','shop.application_rejected') and actor_type='admin' and actor_admin_id is not null)
);
create function maw3ady_private.deny_staff_schedule_history_mutation() returns trigger
language plpgsql set search_path = '' as $$ begin raise sqlstate '42501' using message='immutable_staff_schedule_history'; end $$;
do $$ declare object_name text; begin
  foreach object_name in array array['public.staff_weekly_hours','public.staff_time_off','maw3ady_private.staff_weekly_hours_history','maw3ady_private.staff_time_off_history','maw3ady_private.staff_schedule_mutations'] loop
    execute format('alter table %s enable row level security',object_name);
    execute format('alter table %s force row level security',object_name);
    execute format('revoke all on %s from public,anon,authenticated,service_role',object_name);
  end loop;
  foreach object_name in array array['maw3ady_private.staff_weekly_hours_history','maw3ady_private.staff_time_off_history','maw3ady_private.staff_schedule_mutations'] loop
    execute format('create trigger staff_schedule_immutable before update or delete on %s for each row execute function maw3ady_private.deny_staff_schedule_history_mutation()',object_name);
    execute format('create trigger staff_schedule_no_truncate before truncate on %s for each statement execute function maw3ady_private.deny_staff_schedule_history_mutation()',object_name);
  end loop;
end $$;
revoke all on function maw3ady_private.staff_schedule_days(jsonb),maw3ady_private.staff_schedule_fields(jsonb),maw3ady_private.deny_staff_schedule_history_mutation() from public,anon,authenticated,service_role;
commit;
