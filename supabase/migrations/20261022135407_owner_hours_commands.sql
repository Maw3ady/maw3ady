begin;
-- Migration-only ownership authority to grant the three existing narrow helpers.
-- No client or hours role inherits a service role; these temporary memberships
-- are removed before commit and are covered by the catalog rollback probe.
do $$ begin execute format('grant maw3ady_service_identity,maw3ady_service_read to %I with inherit true,set true',current_user); end $$;
create role maw3ady_hours_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_hours_command nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public,maw3ady_private to maw3ady_hours_read,maw3ady_hours_command;
grant usage on type public.shop_status,public.shop_member_role,public.subscription_status to maw3ady_hours_read,maw3ady_hours_command;
grant execute on function maw3ady_private.service_uid(),maw3ady_private.service_actor(),maw3ady_private.service_trial_access(timestamptz,timestamptz,timestamptz,text,boolean,timestamptz) to maw3ady_hours_read,maw3ady_hours_command;

grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_hours_read,maw3ady_hours_command;
create policy hours_member_read on public.shop_members for select to maw3ady_hours_read,maw3ady_hours_command
using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null);
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_hours_read,maw3ady_hours_command;
create policy hours_approval_read on maw3ady_private.shop_application_decisions for select to maw3ady_hours_read,maw3ady_hours_command
using(exists(select 1 from public.shop_members m where m.shop_id=shop_application_decisions.shop_id));
grant select(id,name,timezone,status,deleted_at,created_at,approved_at,approved_by) on public.shops to maw3ady_hours_read,maw3ady_hours_command;
create policy hours_shop_read on public.shops for select to maw3ady_hours_read,maw3ady_hours_command using(
  status='active' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id=shops.id)
  and exists(select 1 from maw3ady_private.shop_application_decisions d where d.shop_id=shops.id and d.outcome='active' and d.decided_at=shops.approved_at and d.actor_admin_id=shops.approved_by));
grant select(id,shop_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at)
on public.subscriptions to maw3ady_hours_read,maw3ady_hours_command;
create policy hours_trial_read on public.subscriptions for select to maw3ady_hours_read,maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id));
grant update(id) on public.shops,public.shop_members,public.subscriptions to maw3ady_hours_command;
create policy hours_shop_lock on public.shops for update to maw3ady_hours_command using(status='active' and deleted_at is null) with check(false);
create policy hours_member_lock on public.shop_members for update to maw3ady_hours_command using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null) with check(false);
create policy hours_trial_lock on public.subscriptions for update to maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);

grant select(shop_id,version,timezone,days,updated_at) on public.shop_weekly_hours to maw3ady_hours_read,maw3ady_hours_command;
grant select(updated_by) on public.shop_weekly_hours to maw3ady_hours_command;
grant insert(shop_id,version,timezone,days,updated_by,updated_at),update(version,days,updated_by,updated_at) on public.shop_weekly_hours to maw3ady_hours_command;
create policy hours_week_read on public.shop_weekly_hours for select to maw3ady_hours_read,maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id));
create policy hours_week_insert on public.shop_weekly_hours for insert to maw3ady_hours_command with check(exists(select 1 from public.shops s where s.id=shop_id) and updated_by=maw3ady_private.service_uid() and version=1);
create policy hours_week_update on public.shop_weekly_hours for update to maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(exists(select 1 from public.shops s where s.id=shop_id) and updated_by=maw3ady_private.service_uid());
grant select(id,shop_id,version,timezone,fields,starts_at,ends_at,created_at,updated_at,cancelled_at) on public.shop_closures to maw3ady_hours_read,maw3ady_hours_command;
grant select(resolution_version,resolved_start_offset,resolved_end_offset,created_by,updated_by,cancelled_by) on public.shop_closures to maw3ady_hours_command;
grant insert(id,shop_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at),
update(version,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,updated_by,updated_at,cancelled_by,cancelled_at) on public.shop_closures to maw3ady_hours_command;
create policy hours_closure_read on public.shop_closures for select to maw3ady_hours_read,maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id));
create policy hours_closure_insert on public.shop_closures for insert to maw3ady_hours_command with check(exists(select 1 from public.shops s where s.id=shop_id) and created_by=maw3ady_private.service_uid() and updated_by=maw3ady_private.service_uid() and version=1 and cancelled_at is null and cancelled_by is null);
create policy hours_closure_update on public.shop_closures for update to maw3ady_hours_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(exists(select 1 from public.shops s where s.id=shop_id) and updated_by=maw3ady_private.service_uid() and (cancelled_by is null or cancelled_by=maw3ady_private.service_uid()));
grant insert(shop_id,version,timezone,before_state,after_state,actor_user_id,changed_at) on maw3ady_private.shop_hours_history to maw3ady_hours_command;
create policy hours_week_history_insert on maw3ady_private.shop_hours_history for insert to maw3ady_hours_command with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.shop_weekly_hours w where w.shop_id=shop_hours_history.shop_id and w.version=shop_hours_history.version));
grant insert(shop_id,closure_id,version,before_state,after_state,actor_user_id,changed_at) on maw3ady_private.shop_closure_history to maw3ady_hours_command;
create policy hours_closure_history_insert on maw3ady_private.shop_closure_history for insert to maw3ady_hours_command with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.shop_closures c where c.id=closure_id and c.shop_id=shop_closure_history.shop_id and c.version=shop_closure_history.version));
grant select(actor_user_id,request_id,shop_id,resource_kind,closure_id,operation,payload_hash,version,changed_at),insert(actor_user_id,request_id,shop_id,resource_kind,closure_id,operation,payload_hash,version,changed_at) on maw3ady_private.hours_mutations to maw3ady_hours_command;
create policy hours_receipt_read on maw3ady_private.hours_mutations for select to maw3ady_hours_command using(actor_user_id=maw3ady_private.service_uid());
create policy hours_receipt_insert on maw3ady_private.hours_mutations for insert to maw3ady_hours_command with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.shops s where s.id=shop_id));
grant insert(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_hours_command;
create policy hours_audit_insert on public.audit_log for insert to maw3ady_hours_command with check(actor_user_id=maw3ady_private.service_uid() and actor_type='user' and actor_admin_id is null and entity_type='shop' and action in ('shop.hours_replaced','shop.closure_created','shop.closure_corrected','shop.closure_cancelled') and exists(select 1 from public.shops s where s.id=entity_id));

create function maw3ady_private.hours_iso(value timestamptz) returns text
language sql immutable strict set search_path = '' return to_char(value at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"');
create function maw3ady_private.hours_default_week() returns jsonb
language sql immutable set search_path = '' return (select jsonb_agg(jsonb_build_object('weekday',d,'state','unconfigured','intervals','[]'::jsonb) order by d) from generate_series(0,6) d);
create function maw3ady_private.hours_zone() returns boolean
language sql stable set search_path = '' return exists(select 1 from pg_timezone_names where name='Asia/Beirut');
create function maw3ady_private.hours_context(target uuid,t timestamptz) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare s record; sub record; intact boolean; reason text; zone_ok boolean;
begin
  select id,name,timezone,created_at into s from public.shops where id=target;
  if not found then return null; end if;
  select status,trial_started_at,trial_ends_at,
    current_period_start is null and current_period_end is null and not cancel_at_period_end and cancelled_at is null and cancellation_reason is null
    and suspended_at is null and suspended_by is null and suspension_reason is null and grace_period_ends_at is null and not annual_refund_used and annual_refund_used_at is null as clean
    into sub from public.subscriptions where shop_id=target;
  intact := coalesce(sub.trial_started_at=s.created_at and sub.trial_ends_at=sub.trial_started_at+interval '720 hours',false);
  zone_ok := coalesce(s.timezone='Asia/Beirut' and maw3ady_private.hours_zone(),false);
  reason := case when not zone_ok then 'timezone_unavailable' else maw3ady_private.service_trial_access(s.created_at,sub.trial_started_at,sub.trial_ends_at,sub.status::text,sub.clean,t) end;
  return jsonb_build_object('shop_id',s.id,'shop_name',s.name,'timezone',case when zone_ok then 'Asia/Beirut' end,'timezone_status',case when zone_ok then 'supported' else 'unavailable' end,
    'access',jsonb_build_object('can_write',reason='trial_available','reason',reason,'trial_started_at',case when intact then maw3ady_private.hours_iso(sub.trial_started_at) end,'trial_ends_at',case when intact then maw3ady_private.hours_iso(sub.trial_ends_at) end,'evaluated_at',maw3ady_private.hours_iso(t)));
end $$;
create function maw3ady_private.hours_offset(value timestamptz) returns text
language plpgsql stable strict set search_path = '' as $$
declare minutes integer;
begin
  minutes := extract(epoch from ((value at time zone 'Asia/Beirut')-(value at time zone 'UTC')))::integer/60;
  return case when minutes<0 then '-' else '+' end||lpad((abs(minutes)/60)::text,2,'0')||':'||lpad((abs(minutes)%60)::text,2,'0');
exception when invalid_parameter_value then raise sqlstate 'PT503' using message='timezone_unavailable';
end $$;
create function maw3ady_private.hours_timed(value text,offset_value text) returns timestamptz
language plpgsql stable set search_path = '' as $$
declare wall timestamp; candidate timestamptz; minutes integer;
begin
  if not maw3ady_private.hours_zone() then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  perform maw3ady_private.hours_date(substring(value,1,10));
  if value !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]$' or offset_value !~ '^[+-](0[0-9]|1[0-4]):[0-5][0-9]$' or value is null or offset_value is null then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  wall := make_timestamp(substring(value,1,4)::integer,substring(value,6,2)::integer,substring(value,9,2)::integer,substring(value,12,2)::integer,substring(value,15,2)::integer,0);
  minutes := (substring(offset_value,2,2)::integer*60+substring(offset_value,5,2)::integer)*case when left(offset_value,1)='-' then -1 else 1 end;
  candidate := (wall-make_interval(mins=>minutes)) at time zone 'UTC';
  if (candidate at time zone 'Asia/Beirut')<>wall or maw3ady_private.hours_offset(candidate)<>offset_value then raise sqlstate 'PT400' using message='invalid_local_time'; end if;
  return candidate;
end $$;
create function maw3ady_private.hours_day_boundary(value date) returns timestamptz
language plpgsql stable set search_path = '' as $$
declare result timestamptz;
begin
  if value is null or value<date '2000-01-01' or value>date '2100-01-01' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  if not maw3ady_private.hours_zone() then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  select min(t) into result from generate_series((value::timestamp at time zone 'UTC')-interval '18 hours',(value::timestamp at time zone 'UTC')+interval '42 hours'-interval '1 minute',interval '1 minute') t
    where (t at time zone 'Asia/Beirut')::date=value;
  if result is null or (result at time zone 'Asia/Beirut')::date<>value or ((result-interval '1 microsecond') at time zone 'Asia/Beirut')::date=value then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  return result;
end $$;
create function maw3ady_private.hours_bounds(fields jsonb,stamp timestamptz) returns jsonb
language plpgsql stable set search_path = '' as $$
declare first_day date; last_day date; today date; starts timestamptz; ends timestamptz;
begin
  today := (stamp at time zone 'Asia/Beirut')::date;
  if fields->>'kind'='all_day' then
    first_day := maw3ady_private.hours_date(fields->>'start_date'); last_day := maw3ady_private.hours_date(fields->>'end_date');
    starts := maw3ady_private.hours_day_boundary(first_day); ends := maw3ady_private.hours_day_boundary(last_day+1);
  else
    first_day := maw3ady_private.hours_date(left(fields->>'start_local',10)); last_day := maw3ady_private.hours_date(left(fields->>'end_local',10));
    starts := maw3ady_private.hours_timed(fields->>'start_local',fields->>'start_offset'); ends := maw3ady_private.hours_timed(fields->>'end_local',fields->>'end_offset');
    if ends-starts not between interval '1 minute' and interval '168 hours' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  end if;
  if starts<=stamp or ends<=starts or first_day>today+366 or last_day>today+366 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  return jsonb_build_object('starts_at',maw3ady_private.hours_iso(starts),'ends_at',maw3ady_private.hours_iso(ends),'resolved_start_offset',maw3ady_private.hours_offset(starts),'resolved_end_offset',maw3ady_private.hours_offset(ends));
end $$;
create function maw3ady_private.hours_closure_snapshot(target uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object('closure_id',id,'shop_id',shop_id,'version',version,'timezone',timezone,'fields',fields,'starts_at',maw3ady_private.hours_iso(starts_at),'ends_at',maw3ady_private.hours_iso(ends_at),
  'resolution_version',resolution_version,'resolved_start_offset',resolved_start_offset,'resolved_end_offset',resolved_end_offset,'created_by',created_by,'updated_by',updated_by,
  'created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at),'cancelled_by',cancelled_by,'cancelled_at',maw3ady_private.hours_iso(cancelled_at))
from public.shop_closures where id=target;
$$;
create function maw3ady_private.hours_closure_projection(target uuid,detail boolean) returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object('closure_id',id,'version',version,'kind',fields->>'kind','period',fields-array['kind','reason'],'timezone',timezone,'starts_at',maw3ady_private.hours_iso(starts_at),'ends_at',maw3ady_private.hours_iso(ends_at),'status',case when cancelled_at is null then 'scheduled' else 'cancelled' end)
  ||case when detail then jsonb_build_object('reason',fields->'reason','created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at),'cancelled_at',maw3ady_private.hours_iso(cancelled_at)) else '{}'::jsonb end
from public.shop_closures where id=target;
$$;

create function maw3ady_private.mutate_hours(request uuid,target uuid,item uuid,expected integer,operation text,input jsonb) returns jsonb
language plpgsql volatile security invoker set search_path = '' set timezone='UTC' set lock_timeout='5s' as $$
declare actor uuid; actor_now uuid; context jsonb; normalized_fields jsonb; payload_hash text; prior record; w record; c record;
  stamp timestamptz; v integer; before_version integer; before_state jsonb; after_state jsonb; bounds jsonb; changed_fields text[]; resource text; action text;
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  actor := maw3ady_private.service_actor();
  if actor is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if request is null or target is null or operation is null or operation<>all(array['replace_weekly','create_closure','correct_closure','cancel_closure']) then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  resource := case when operation='replace_weekly' then 'weekly' else 'closure' end;
  if operation='replace_weekly' then
    if expected is null or expected<0 or item is not null then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    normalized_fields := maw3ady_private.hours_days(input);
  elsif operation='create_closure' then
    if item is not null or expected is not null then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    normalized_fields := maw3ady_private.hours_fields(input);
  else
    if item is null or expected is null or expected<1 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    normalized_fields := case when operation='correct_closure' then maw3ady_private.hours_fields(input) else '{}'::jsonb end;
  end if;
  payload_hash := encode(sha256(convert_to(jsonb_build_object('normalization_version',1,'shop_id',target,'closure_id',item,'expected_version',expected,'operation',operation,'fields',normalized_fields)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.hours:'||actor::text||':'||request::text,0));
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  if resource='weekly' then
    select version,days,timezone,updated_by,updated_at into w from public.shop_weekly_hours where shop_id=target for update;
  elsif operation<>'create_closure' then
    select locked.version,locked.fields,locked.starts_at,locked.cancelled_at into c from public.shop_closures locked where locked.id=item and locked.shop_id=target for update;
    if not found then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  end if;
  -- This is a new SPI statement after every wait, not the outer RPC snapshot.
  -- One materialized clock value governs eligibility/cutoff and all persisted stamps.
  with point as materialized(select clock_timestamp() t)
    select point.t,maw3ady_private.service_actor(),maw3ady_private.hours_context(target,point.t) into stamp,actor_now,context from point;
  if actor_now is distinct from actor then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if context is null then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  select r.shop_id,r.resource_kind,r.closure_id,r.operation,r.version,r.changed_at,r.payload_hash into prior from maw3ady_private.hours_mutations r where r.actor_user_id=actor and r.request_id=request;
  if found then
    if prior.payload_hash<>payload_hash then raise sqlstate 'PT409' using message='hours_key_reused'; end if;
    return jsonb_build_object('shop_id',prior.shop_id,'resource_kind',prior.resource_kind,'closure_id',prior.closure_id,'operation',prior.operation,'version',prior.version,'changed_at',maw3ady_private.hours_iso(prior.changed_at),'replayed',true);
  end if;
  if context->'access'->>'reason'='trial_expired' then raise sqlstate 'PT403' using message='trial_expired'; end if;
  if context->'access'->>'reason'='timezone_unavailable' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  if context->'access'->>'reason'<>'trial_available' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if resource='weekly' then
    before_version := coalesce(w.version,0);
    if before_version<>expected then raise sqlstate 'PT409' using message='hours_changed'; end if;
    if normalized_fields=coalesce(w.days,maw3ady_private.hours_default_week()) then raise sqlstate 'PT409' using message='hours_unchanged'; end if;
    before_state := jsonb_build_object('version',before_version,'days',coalesce(w.days,maw3ady_private.hours_default_week()),'timezone','Asia/Beirut','updated_by',w.updated_by,'updated_at',maw3ady_private.hours_iso(w.updated_at));
    changed_fields := array['days']; action := 'shop.hours_replaced';
  elsif operation='create_closure' then
    before_version := null; before_state := null; item := gen_random_uuid(); action := 'shop.closure_created';
    select array_agg(k order by k collate "C") into changed_fields from jsonb_object_keys(normalized_fields) k;
  else
    before_version := c.version;
    if c.cancelled_at is not null then raise sqlstate 'PT409' using message='closure_cancelled'; end if;
    if c.starts_at<=stamp then raise sqlstate 'PT409' using message='closure_started'; end if;
    if c.version<>expected then raise sqlstate 'PT409' using message='hours_changed'; end if;
    before_state := maw3ady_private.hours_closure_snapshot(item);
    if operation='correct_closure' then
      if normalized_fields=c.fields then raise sqlstate 'PT409' using message='hours_unchanged'; end if;
      select array_agg(k order by k collate "C") into changed_fields from (select jsonb_object_keys(normalized_fields||c.fields) k) keys where normalized_fields->k is distinct from c.fields->k;
      action := 'shop.closure_corrected';
    else changed_fields := array['cancelled_at','cancelled_by']; action := 'shop.closure_cancelled'; end if;
  end if;
  if before_version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  v := coalesce(before_version,0)+1;
  if operation in ('create_closure','correct_closure') then
    bounds := maw3ady_private.hours_bounds(normalized_fields,stamp);
    if exists(select 1 from public.shop_closures x where x.shop_id=target and x.id<>item and x.cancelled_at is null and x.starts_at=(bounds->>'starts_at')::timestamptz and x.ends_at=(bounds->>'ends_at')::timestamptz) then raise sqlstate 'PT409' using message='closure_duplicate'; end if;
  end if;
  if resource='weekly' then
    if before_version=0 then
      insert into public.shop_weekly_hours(shop_id,version,timezone,days,updated_by,updated_at) values(target,v,'Asia/Beirut',normalized_fields,actor,stamp);
    else update public.shop_weekly_hours set version=v,days=normalized_fields,updated_by=actor,updated_at=stamp where shop_id=target; end if;
    after_state := jsonb_build_object('version',v,'days',normalized_fields,'timezone','Asia/Beirut','updated_by',actor,'updated_at',maw3ady_private.hours_iso(stamp));
    insert into maw3ady_private.shop_hours_history(shop_id,version,timezone,before_state,after_state,actor_user_id,changed_at) values(target,v,'Asia/Beirut',before_state,after_state,actor,stamp);
  else
    if operation='create_closure' then
      insert into public.shop_closures(id,shop_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
      values(item,target,v,'Asia/Beirut',normalized_fields,(bounds->>'starts_at')::timestamptz,(bounds->>'ends_at')::timestamptz,bounds->>'resolved_start_offset',bounds->>'resolved_end_offset',actor,actor,stamp,stamp);
    elsif operation='correct_closure' then
      update public.shop_closures set version=v,fields=normalized_fields,starts_at=(bounds->>'starts_at')::timestamptz,ends_at=(bounds->>'ends_at')::timestamptz,resolved_start_offset=bounds->>'resolved_start_offset',resolved_end_offset=bounds->>'resolved_end_offset',updated_by=actor,updated_at=stamp where id=item and shop_id=target;
    else update public.shop_closures set version=v,cancelled_by=actor,cancelled_at=stamp,updated_by=actor,updated_at=stamp where id=item and shop_id=target; end if;
    after_state := maw3ady_private.hours_closure_snapshot(item);
    insert into maw3ady_private.shop_closure_history(shop_id,closure_id,version,before_state,after_state,actor_user_id,changed_at) values(target,item,v,before_state,after_state,actor,stamp);
  end if;
  insert into maw3ady_private.hours_mutations(actor_user_id,request_id,shop_id,resource_kind,closure_id,operation,payload_hash,version,changed_at) values(actor,request,target,resource,item,operation,payload_hash,v,stamp);
  insert into public.audit_log(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) values(actor,'user',action,'shop',target,
    jsonb_build_object('resource_kind',resource,'closure_id',item,'request_id',request,'before_version',before_version,'after_version',v,'changed_fields',changed_fields),stamp);
  return jsonb_build_object('shop_id',target,'resource_kind',resource,'closure_id',item,'operation',operation,'version',v,'changed_at',maw3ady_private.hours_iso(stamp),'replayed',false);
exception when sqlstate 'PT400' or sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' or sqlstate 'PT503' then raise;
  when others then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.replace_owner_shop_hours(request_id uuid,shop_id uuid,expected_version integer,days jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin return maw3ady_private.mutate_hours(request_id,shop_id,null,expected_version,'replace_weekly',days); end $$;
create function public.create_owner_shop_closure(request_id uuid,shop_id uuid,fields jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin return maw3ady_private.mutate_hours(request_id,shop_id,null,null,'create_closure',fields); end $$;
create function public.change_owner_shop_closure(request_id uuid,shop_id uuid,closure_id uuid,expected_version integer,change jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin
  if change is null or jsonb_typeof(change)<>'object' or jsonb_typeof(change->'operation') is distinct from 'string' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  if change->>'operation'='correct' and (select count(*) from jsonb_object_keys(change))=2 and change ? 'fields' then
    return maw3ady_private.mutate_hours(request_id,shop_id,closure_id,expected_version,'correct_closure',change->'fields');
  elsif change->>'operation'='cancel' and (select count(*) from jsonb_object_keys(change))=1 then
    return maw3ady_private.mutate_hours(request_id,shop_id,closure_id,expected_version,'cancel_closure','{}');
  end if;
  raise sqlstate 'PT400' using message='invalid_hours_request';
end $$;
create function public.owner_shop_hours(shop_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare context jsonb; week jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  context := maw3ady_private.hours_context(shop_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  select jsonb_build_object('version',w.version,'days',w.days,'updated_at',maw3ady_private.hours_iso(w.updated_at)) into week from public.shop_weekly_hours w where w.shop_id=owner_shop_hours.shop_id;
  return jsonb_build_object('context',context,'weekly_hours',coalesce(week,jsonb_build_object('version',0,'days',maw3ady_private.hours_default_week(),'updated_at',null)));
end $$;
create function public.owner_shop_closure_detail(shop_id uuid,closure_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare context jsonb; item jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or closure_id is null then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  context := maw3ady_private.hours_context(shop_id,clock_timestamp());
  select maw3ady_private.hours_closure_projection(c.id,true) into item from public.shop_closures c where c.shop_id=owner_shop_closure_detail.shop_id and c.id=closure_id;
  if context is null or item is null then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  return jsonb_build_object('context',context,'closure',item);
end $$;
create function public.owner_shop_closures(shop_id uuid,from_date text,through_date text,filter text default 'current',cursor jsonb default null,page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare context jsonb; first_day date; last_day date; range_start timestamptz; range_end timestamptz; after_start timestamptz; after_id uuid; rows jsonb; next_cursor jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or filter is null or filter<>all(array['current','cancelled','all']) or page_size is null or page_size not between 1 and 50 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  first_day := maw3ady_private.hours_date(from_date); last_day := maw3ady_private.hours_date(through_date);
  if last_day-first_day not between 0 and 365 then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
  if cursor is not null then
    if jsonb_typeof(cursor)<>'object' or not cursor ?& array['starts_at','closure_id'] or (select count(*) from jsonb_object_keys(cursor))<>2
      or jsonb_typeof(cursor->'starts_at')<>'string' or jsonb_typeof(cursor->'closure_id')<>'string'
      or cursor->>'starts_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?Z$'
      or cursor->>'closure_id' !~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' then raise sqlstate 'PT400' using message='invalid_hours_request'; end if;
    after_start := (cursor->>'starts_at')::timestamptz; after_id := (cursor->>'closure_id')::uuid;
  end if;
  context := maw3ady_private.hours_context(shop_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='hours_unavailable'; end if;
  if context->>'timezone_status'<>'supported' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  range_start := maw3ady_private.hours_day_boundary(first_day); range_end := maw3ady_private.hours_day_boundary(last_day+1);
  select coalesce(jsonb_agg(maw3ady_private.hours_closure_projection(x.id,false) order by x.starts_at,x.id),'[]'::jsonb) into rows from (
    select c.id,c.starts_at from public.shop_closures c where c.shop_id=owner_shop_closures.shop_id and c.starts_at<range_end and c.ends_at>range_start
      and case filter when 'cancelled' then c.cancelled_at is not null when 'current' then c.cancelled_at is null else true end
      and (cursor is null or (c.starts_at,c.id)>(after_start,after_id)) order by c.starts_at,c.id limit page_size+1
  ) x;
  if jsonb_array_length(rows)>page_size then rows := rows-page_size; next_cursor := jsonb_build_object('starts_at',rows->(page_size-1)->'starts_at','closure_id',rows->(page_size-1)->'closure_id'); end if;
  return jsonb_build_object('context',context,'items',rows,'next_cursor',next_cursor);
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format then raise sqlstate 'PT400' using message='invalid_hours_request';
end $$;

-- Restricted function owners, no role membership for ordinary clients. Helpers
-- remain invokers; only the six public entrypoints are SECURITY DEFINER.
do $$ declare f record; owner_name text; begin
  execute format('grant maw3ady_hours_read,maw3ady_hours_command to %I with inherit false,set true',current_user);
  grant create on schema public,maw3ady_private to maw3ady_hours_read,maw3ady_hours_command;
  for f in select p.oid::regprocedure signature,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and (p.proname like 'hours\_%' escape '\' or p.proname in ('mutate_hours','deny_hours_history_mutation')))
      or (n.nspname='public' and p.proname in ('owner_shop_hours','replace_owner_shop_hours','owner_shop_closures','owner_shop_closure_detail','create_owner_shop_closure','change_owner_shop_closure')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    owner_name := case when f.proname in ('mutate_hours','hours_bounds','hours_closure_snapshot','hours_days','hours_fields','deny_hours_history_mutation','replace_owner_shop_hours','create_owner_shop_closure','change_owner_shop_closure') then 'maw3ady_hours_command' else 'maw3ady_hours_read' end;
    if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature);
    elsif f.proname not in ('mutate_hours','hours_bounds','hours_closure_snapshot','deny_hours_history_mutation') then execute format('grant execute on function %s to maw3ady_hours_read,maw3ady_hours_command',f.signature); end if;
    execute format('alter function %s owner to %I',f.signature,owner_name);
  end loop;
  revoke create on schema public,maw3ady_private from maw3ady_hours_read,maw3ady_hours_command;
  execute format('revoke maw3ady_hours_read,maw3ady_hours_command from %I',current_user);
end $$;
notify pgrst,'reload schema';
do $$ begin execute format('revoke maw3ady_service_identity,maw3ady_service_read from %I',current_user); end $$;
commit;
