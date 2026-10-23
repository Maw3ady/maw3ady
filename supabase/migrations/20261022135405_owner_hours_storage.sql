begin;

-- Pure validators deliberately do not resolve timezones or inspect current time:
-- canonical local intent remains a stable receipt identity after tzdata changes.
create function maw3ady_private.hours_date(value text) returns date
language plpgsql immutable set search_path = '' as $$
declare result date;
begin
  if value is null or value !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then
    raise sqlstate 'PT400' using message='invalid_hours_request';
  end if;
  result := make_date(substring(value,1,4)::integer,substring(value,6,2)::integer,substring(value,9,2)::integer);
  return result;
exception when datetime_field_overflow then raise sqlstate 'PT400' using message='invalid_hours_request';
end $$;

create function maw3ady_private.hours_days(value jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare day jsonb; item jsonb; output jsonb := '[]'; intervals jsonb; a integer; b integer;
  previous_start text; previous_end text; day_number integer := 0;
begin
  if value is null or jsonb_typeof(value)<>'array' or jsonb_array_length(value)<>7 then
    raise sqlstate 'PT400' using message='invalid_hours_request';
  end if;
  for day in select v from jsonb_array_elements(value) v loop
    if jsonb_typeof(day)<>'object' or not day ?& array['weekday','state','intervals']
      or (select count(*) from jsonb_object_keys(day))<>3
      or jsonb_typeof(day->'weekday')<>'number' or (day->>'weekday')::numeric<>day_number
      or jsonb_typeof(day->'state')<>'string' or day->>'state'<>all(array['unconfigured','closed','open'])
      or jsonb_typeof(day->'intervals')<>'array' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    if (day->>'state'='open' and jsonb_array_length(day->'intervals') not between 1 and 3)
      or (day->>'state'<>'open' and jsonb_array_length(day->'intervals')<>0) then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    intervals := '[]'; previous_start := null; previous_end := null;
    for item in select v from jsonb_array_elements(day->'intervals') v order by v->>'start',v->>'end' loop
      if jsonb_typeof(item)<>'object' or not item ?& array['start','end'] or (select count(*) from jsonb_object_keys(item))<>2
        or jsonb_typeof(item->'start')<>'string' or jsonb_typeof(item->'end')<>'string'
        or item->>'start' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        or item->>'end' !~ '^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
      a := substring(item->>'start',1,2)::integer*60+substring(item->>'start',4,2)::integer;
      b := substring(item->>'end',1,2)::integer*60+substring(item->>'end',4,2)::integer;
      if a>=b or (previous_end is not null and item->>'start'<previous_end) then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
      if item->>'start'=previous_end then previous_end := item->>'end';
      else
        if previous_end is not null then intervals := intervals||jsonb_build_array(jsonb_build_object('start',previous_start,'end',previous_end)); end if;
        previous_start := item->>'start'; previous_end := item->>'end';
      end if;
    end loop;
    if previous_end is not null then intervals := intervals||jsonb_build_array(jsonb_build_object('start',previous_start,'end',previous_end)); end if;
    output := output||jsonb_build_array(jsonb_build_object('weekday',day_number,'state',day->>'state','intervals',intervals));
    day_number := day_number+1;
  end loop;
  return output;
exception when invalid_parameter_value or invalid_text_representation or numeric_value_out_of_range then
  raise sqlstate 'PT400' using message='invalid_hours_request';
end $$;

create function maw3ady_private.hours_fields(value jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare reason text; first_day date; last_day date; k text;
begin
  if value is null or jsonb_typeof(value)<>'object' or not value ?& array['kind','reason']
    or jsonb_typeof(value->'kind')<>'string' or jsonb_typeof(value->'reason') not in ('null','string') then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  reason := nullif(btrim(value->>'reason'),'');
  if reason is not null and (length(reason)>200 or reason ~ U&'[\0001-\001F\007F-\009F]') then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  if value->>'kind'='all_day' then
    if not value ?& array['start_date','end_date'] or (select count(*) from jsonb_object_keys(value))<>4
      or jsonb_typeof(value->'start_date')<>'string' or jsonb_typeof(value->'end_date')<>'string' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    first_day := maw3ady_private.hours_date(value->>'start_date'); last_day := maw3ady_private.hours_date(value->>'end_date');
    if last_day-first_day not between 0 and 30 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  elsif value->>'kind'='timed' then
    if not value ?& array['start_local','end_local','start_offset','end_offset'] or (select count(*) from jsonb_object_keys(value))<>6 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    foreach k in array array['start_local','end_local'] loop
      if jsonb_typeof(value->k)<>'string' or value->>k !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]$' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
      perform maw3ady_private.hours_date(substring(value->>k,1,10));
    end loop;
    foreach k in array array['start_offset','end_offset'] loop
      if jsonb_typeof(value->k)<>'string' or value->>k !~ '^[+-](0[0-9]|1[0-4]):[0-5][0-9]$'
        or (substring(value->>k,2,2)='14' and substring(value->>k,5,2)<>'00') then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    end loop;
  else raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  return value||jsonb_build_object('reason',reason);
end $$;

create table public.shop_weekly_hours (
  shop_id uuid primary key references public.shops(id),
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  days jsonb not null check(days=maw3ady_private.hours_days(days)),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null
);
create table public.shop_closures (
  id uuid primary key,
  shop_id uuid not null references public.shops(id),
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  fields jsonb not null check(fields=maw3ady_private.hours_fields(fields)),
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
  unique(id,shop_id),
  check(starts_at<ends_at),
  check(date_trunc('minute',starts_at)=starts_at and date_trunc('minute',ends_at)=ends_at),
  check(fields->>'kind'<>'timed' or ends_at-starts_at between interval '1 minute' and interval '168 hours'),
  check((cancelled_at is null)=(cancelled_by is null))
);
create index shop_closures_shop_start on public.shop_closures(shop_id,starts_at,id);
create unique index shop_closures_active_period on public.shop_closures(shop_id,starts_at,ends_at) where cancelled_at is null;

create table maw3ady_private.shop_hours_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shop_weekly_hours(shop_id),
  version integer not null check(version>0),
  timezone text not null check(timezone='Asia/Beirut'),
  before_state jsonb not null,
  after_state jsonb not null,
  actor_user_id uuid not null references auth.users(id),
  changed_at timestamptz not null,
  unique(shop_id,version),
  check((before_state->>'version')::integer=version-1 and (after_state->>'version')::integer=version),
  check(before_state->'days'=maw3ady_private.hours_days(before_state->'days')),
  check(after_state->'days'=maw3ady_private.hours_days(after_state->'days'))
);
create table maw3ady_private.shop_closure_history (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  closure_id uuid not null,
  version integer not null check(version>0),
  before_state jsonb,
  after_state jsonb not null,
  actor_user_id uuid not null references auth.users(id),
  changed_at timestamptz not null,
  unique(closure_id,version),
  foreign key(closure_id,shop_id) references public.shop_closures(id,shop_id),
  check((version=1 and before_state is null) or (version>1 and before_state is not null and (before_state->>'version')::integer=version-1)),
  check((after_state->>'version')::integer=version)
);
create table maw3ady_private.hours_mutations (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null references auth.users(id),
  request_id uuid not null,
  shop_id uuid not null references public.shops(id),
  resource_kind text not null check(resource_kind in ('weekly','closure')),
  closure_id uuid,
  operation text not null check(operation in ('replace_weekly','create_closure','correct_closure','cancel_closure')),
  normalization_version integer not null default 1 check(normalization_version=1),
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
  version integer not null check(version>0),
  changed_at timestamptz not null,
  unique(actor_user_id,request_id),
  foreign key(closure_id,shop_id) references public.shop_closures(id,shop_id),
  check((resource_kind='weekly' and closure_id is null and operation='replace_weekly') or
    (resource_kind='closure' and closure_id is not null and operation in ('create_closure','correct_closure','cancel_closure')))
);
alter table public.audit_log drop constraint audit_log_action_actor_check;
alter table public.audit_log add constraint audit_log_action_actor_check check (
  (action in ('shop.application_submitted','service.created','service.updated','service.activated','service.deactivated','service.archived',
    'shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled') and actor_type='user' and actor_admin_id is null)
  or (action in ('shop.application_approved','shop.application_rejected') and actor_type='admin' and actor_admin_id is not null)
);
create function maw3ady_private.deny_hours_history_mutation() returns trigger
language plpgsql set search_path = '' as $$ begin raise sqlstate '42501' using message='immutable_hours_history'; end $$;
do $$ declare object_name text; begin
  foreach object_name in array array['public.shop_weekly_hours','public.shop_closures','maw3ady_private.shop_hours_history','maw3ady_private.shop_closure_history','maw3ady_private.hours_mutations'] loop
    execute format('alter table %s enable row level security',object_name);
    execute format('alter table %s force row level security',object_name);
    execute format('revoke all on %s from public,anon,authenticated,service_role',object_name);
  end loop;
  foreach object_name in array array['maw3ady_private.shop_hours_history','maw3ady_private.shop_closure_history','maw3ady_private.hours_mutations'] loop
    execute format('create trigger hours_immutable before update or delete on %s for each row execute function maw3ady_private.deny_hours_history_mutation()',object_name);
    execute format('create trigger hours_no_truncate before truncate on %s for each statement execute function maw3ady_private.deny_hours_history_mutation()',object_name);
  end loop;
end $$;
revoke all on function maw3ady_private.hours_date(text),maw3ady_private.hours_days(jsonb),maw3ady_private.hours_fields(jsonb),maw3ady_private.deny_hours_history_mutation() from public,anon,authenticated,service_role;
commit;
