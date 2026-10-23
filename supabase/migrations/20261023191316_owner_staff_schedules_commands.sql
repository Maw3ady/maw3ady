begin;
-- Migration-only ownership authority to grant the three existing narrow helpers.
-- No client or hours role inherits a service role; these temporary memberships
-- are removed before commit and are covered by the catalog rollback probe.
do $$ begin execute format('grant maw3ady_service_identity,maw3ady_service_read,maw3ady_hours_read,maw3ady_hours_command to %I with inherit true,set true',current_user); end $$;
create role maw3ady_staff_schedule_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_staff_schedule_command nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public,maw3ady_private to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
grant usage on type public.shop_status,public.shop_member_role,public.subscription_status to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
grant execute on function maw3ady_private.service_uid(),maw3ady_private.service_actor(),maw3ady_private.service_trial_access(timestamptz,timestamptz,timestamptz,text,boolean,timestamptz) to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;

grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
create policy staff_schedule_member_read on public.shop_members for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command
using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null);
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
create policy staff_schedule_approval_read on maw3ady_private.shop_application_decisions for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command
using(exists(select 1 from public.shop_members m where m.shop_id=shop_application_decisions.shop_id));
grant select(id,name,timezone,status,deleted_at,created_at,approved_at,approved_by) on public.shops to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
create policy staff_schedule_shop_read on public.shops for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command using(
  status='active' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id=shops.id)
  and exists(select 1 from maw3ady_private.shop_application_decisions d where d.shop_id=shops.id and d.outcome='active' and d.decided_at=shops.approved_at and d.actor_admin_id=shops.approved_by));
grant select(id,shop_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at)
on public.subscriptions to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
create policy staff_schedule_trial_read on public.subscriptions for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command using(exists(select 1 from public.shops s where s.id=shop_id));
grant update(id) on public.shops,public.shop_members,public.subscriptions to maw3ady_staff_schedule_command;
create policy staff_schedule_shop_lock on public.shops for update to maw3ady_staff_schedule_command using(status='active' and deleted_at is null) with check(false);
create policy staff_schedule_member_lock on public.shop_members for update to maw3ady_staff_schedule_command using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null) with check(false);
create policy staff_schedule_trial_lock on public.subscriptions for update to maw3ady_staff_schedule_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);

grant execute on function maw3ady_private.hours_iso(timestamptz),maw3ady_private.hours_default_week(),maw3ady_private.hours_zone(),
  maw3ady_private.hours_context(uuid,timestamptz),maw3ady_private.hours_date(text),maw3ady_private.hours_day_boundary(date)
to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
grant execute on function maw3ady_private.hours_days(jsonb),maw3ady_private.hours_fields(jsonb),maw3ady_private.hours_bounds(jsonb,timestamptz),
  maw3ady_private.hours_timed(text,text),maw3ady_private.hours_offset(timestamptz) to maw3ady_staff_schedule_command;

grant select(id,shop_id,name,version,is_active,archived_at) on public.staff to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
create policy staff_schedule_staff_read on public.staff for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command
using(exists(select 1 from public.shops s where s.id=shop_id));
grant update(id) on public.staff to maw3ady_staff_schedule_command;
create policy staff_schedule_staff_lock on public.staff for update to maw3ady_staff_schedule_command
using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);

grant select(shop_id,staff_id,version,timezone,days,updated_at) on public.staff_weekly_hours to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
grant select(updated_by),insert,update(version,days,updated_by,updated_at) on public.staff_weekly_hours to maw3ady_staff_schedule_command;
create policy staff_schedule_week_read on public.staff_weekly_hours for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command
using(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_weekly_hours.shop_id));
create policy staff_schedule_week_insert on public.staff_weekly_hours for insert to maw3ady_staff_schedule_command
with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_weekly_hours.shop_id and s.archived_at is null) and updated_by=maw3ady_private.service_uid() and version=1);
create policy staff_schedule_week_update on public.staff_weekly_hours for update to maw3ady_staff_schedule_command
using(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_weekly_hours.shop_id))
with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_weekly_hours.shop_id and s.archived_at is null) and updated_by=maw3ady_private.service_uid());

grant select(id,shop_id,staff_id,version,timezone,fields,starts_at,ends_at,created_at,updated_at,cancelled_at) on public.staff_time_off to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
grant select(resolution_version,resolved_start_offset,resolved_end_offset,created_by,updated_by,cancelled_by),insert,
  update(version,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,updated_by,updated_at,cancelled_by,cancelled_at) on public.staff_time_off to maw3ady_staff_schedule_command;
create policy staff_schedule_time_off_read on public.staff_time_off for select to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command
using(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_time_off.shop_id));
create policy staff_schedule_time_off_insert on public.staff_time_off for insert to maw3ady_staff_schedule_command
with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_time_off.shop_id and s.archived_at is null)
  and created_by=maw3ady_private.service_uid() and updated_by=maw3ady_private.service_uid() and version=1 and cancelled_at is null and cancelled_by is null);
create policy staff_schedule_time_off_update on public.staff_time_off for update to maw3ady_staff_schedule_command
using(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_time_off.shop_id))
with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_time_off.shop_id and s.archived_at is null)
  and updated_by=maw3ady_private.service_uid() and (cancelled_by is null or cancelled_by=maw3ady_private.service_uid()));

grant insert on maw3ady_private.staff_weekly_hours_history,maw3ady_private.staff_time_off_history to maw3ady_staff_schedule_command;
create policy staff_schedule_week_history_insert on maw3ady_private.staff_weekly_hours_history for insert to maw3ady_staff_schedule_command
with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.staff_weekly_hours w where w.staff_id=staff_weekly_hours_history.staff_id and w.shop_id=staff_weekly_hours_history.shop_id and w.version=staff_weekly_hours_history.version));
create policy staff_schedule_time_off_history_insert on maw3ady_private.staff_time_off_history for insert to maw3ady_staff_schedule_command
with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.staff_time_off t where t.id=time_off_id and t.staff_id=staff_time_off_history.staff_id and t.shop_id=staff_time_off_history.shop_id and t.version=staff_time_off_history.version));
grant select,insert on maw3ady_private.staff_schedule_mutations to maw3ady_staff_schedule_command;
create policy staff_schedule_receipt_read on maw3ady_private.staff_schedule_mutations for select to maw3ady_staff_schedule_command using(actor_user_id=maw3ady_private.service_uid());
create policy staff_schedule_receipt_insert on maw3ady_private.staff_schedule_mutations for insert to maw3ady_staff_schedule_command
with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_schedule_mutations.shop_id));
grant insert(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_staff_schedule_command;
create policy staff_schedule_audit_insert on public.audit_log for insert to maw3ady_staff_schedule_command
with check(actor_user_id=maw3ady_private.service_uid() and actor_type='user' and actor_admin_id is null and entity_type='shop'
  and action in ('staff.hours_replaced','staff.time_off_created','staff.time_off_corrected','staff.time_off_cancelled') and exists(select 1 from public.shops s where s.id=entity_id));

create function maw3ady_private.staff_schedule_context(target uuid,person uuid,t timestamptz) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare context jsonb; s record;
begin
  context:=maw3ady_private.hours_context(target,t);
  select id,name,version,is_active,archived_at into s from public.staff where id=person and shop_id=target;
  if context is null or not found then return null; end if;
  if context->'access'->>'reason'='trial_available' and s.archived_at is not null then
    context:=jsonb_set(context,'{access,can_write}','false'); context:=jsonb_set(context,'{access,reason}','"staff_archived"'); end if;
  return context||jsonb_build_object('staff',jsonb_build_object('staff_id',s.id,'name',s.name,'version',s.version,'is_active',s.is_active,'archived_at',maw3ady_private.hours_iso(s.archived_at)));
end $$;
create function maw3ady_private.staff_schedule_time_off_snapshot(target uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object('time_off_id',id,'shop_id',shop_id,'staff_id',staff_id,'version',version,'timezone',timezone,'fields',fields,
  'starts_at',maw3ady_private.hours_iso(starts_at),'ends_at',maw3ady_private.hours_iso(ends_at),'resolution_version',resolution_version,
  'resolved_start_offset',resolved_start_offset,'resolved_end_offset',resolved_end_offset,'created_by',created_by,'updated_by',updated_by,
  'created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at),'cancelled_by',cancelled_by,'cancelled_at',maw3ady_private.hours_iso(cancelled_at))
from public.staff_time_off where id=target;
$$;
create function maw3ady_private.staff_schedule_time_off_projection(target uuid,detail boolean) returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object('time_off_id',id,'version',version,'kind',fields->>'kind','period',fields-array['kind','reason'],'timezone',timezone,
  'starts_at',maw3ady_private.hours_iso(starts_at),'ends_at',maw3ady_private.hours_iso(ends_at),'status',case when cancelled_at is null then 'scheduled' else 'cancelled' end)
  ||case when detail then jsonb_build_object('reason',fields->'reason','created_at',maw3ady_private.hours_iso(created_at),'updated_at',maw3ady_private.hours_iso(updated_at),'cancelled_at',maw3ady_private.hours_iso(cancelled_at)) else '{}'::jsonb end
from public.staff_time_off where id=target;
$$;

-- Canonical lowercase UUIDs, including nil/max UUID, agree with the application
-- validator. No cast-based trimming or uppercase coercion enters request identity.
create function maw3ady_private.staff_schedule_uuid(value jsonb) returns boolean
language sql immutable set search_path = '' return coalesce(jsonb_typeof(value)='string' and value#>>'{}' ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$',false);

create function public.mutate_owner_staff_schedule(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' set timezone='UTC' set lock_timeout='5s' as $$
declare actor uuid; actor_now uuid; context jsonb; normalized_fields jsonb; payload_hash text; prior record; w public.staff_weekly_hours; c public.staff_time_off;
  request uuid; target uuid; person uuid; item uuid; expected integer; operation text; required text[];
  stamp timestamptz; v integer; before_version integer; before_state jsonb; after_state jsonb; bounds jsonb; changed_fields text[]; resource text; audit_action text;
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  actor:=maw3ady_private.service_actor();
  if actor is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if input is null or jsonb_typeof(input)<>'object' or jsonb_typeof(input->'operation') is distinct from 'string' then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  operation:=input->>'operation';
  if operation<>all(array['replace_week','create_time_off','correct_time_off','cancel_time_off']) then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  required:=array['operation','request_id','shop_id','staff_id']||case operation
    when 'replace_week' then array['expected_version','days'] when 'create_time_off' then array['fields']
    when 'correct_time_off' then array['time_off_id','expected_version','fields'] when 'cancel_time_off' then array['time_off_id','expected_version'] else null end;
  if required is null or not input ?& required or (select count(*) from jsonb_object_keys(input))<>cardinality(required)
    or not maw3ady_private.staff_schedule_uuid(input->'request_id') or not maw3ady_private.staff_schedule_uuid(input->'shop_id') or not maw3ady_private.staff_schedule_uuid(input->'staff_id') then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  request:=(input->>'request_id')::uuid; target:=(input->>'shop_id')::uuid; person:=(input->>'staff_id')::uuid;
  if operation<>'create_time_off' then
    if jsonb_typeof(input->'expected_version')<>'number' or (input->>'expected_version')::numeric<>trunc((input->>'expected_version')::numeric)
      or (input->>'expected_version')::numeric not between (case when operation='replace_week' then 0 else 1 end) and 2147483647 then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
    expected:=(input->>'expected_version')::numeric::integer;
  end if;
  if operation in ('correct_time_off','cancel_time_off') then
    if not maw3ady_private.staff_schedule_uuid(input->'time_off_id') then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
    item:=(input->>'time_off_id')::uuid;
  end if;
  normalized_fields:=case operation when 'replace_week' then maw3ady_private.staff_schedule_days(input->'days')
    when 'cancel_time_off' then '{}'::jsonb else maw3ady_private.staff_schedule_fields(input->'fields') end;
  resource:=case when operation='replace_week' then 'weekly' else 'time_off' end;
  payload_hash:=encode(sha256(convert_to(jsonb_build_object('normalization_version',1,'shop_id',target,'staff_id',person,'time_off_id',item,'expected_version',expected,'operation',operation,'fields',normalized_fields)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.staff_schedules:'||actor::text||':'||request::text,0));
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  perform 1 from public.staff where id=person and shop_id=target for update;
  if not found then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  if resource='weekly' then
    select locked.* into w from public.staff_weekly_hours locked where locked.staff_id=person and locked.shop_id=target for update;
  elsif operation<>'create_time_off' then
    select locked.* into c from public.staff_time_off locked where locked.id=item and locked.staff_id=person and locked.shop_id=target for update;
    if not found then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  end if;
  -- Fresh SPI snapshot after all waits. Later provider/time changes cannot undo
  -- this authorization point; this is intentionally not a commit-time guarantee.
  with point as materialized(select clock_timestamp() t)
    select point.t,maw3ady_private.service_actor(),maw3ady_private.staff_schedule_context(target,person,point.t) into stamp,actor_now,context from point;
  if actor_now is distinct from actor then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if context is null then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  select r.* into prior from maw3ady_private.staff_schedule_mutations r where r.actor_user_id=actor and r.request_id=request;
  if found then
    if prior.payload_hash<>payload_hash then raise sqlstate 'PT409' using message='schedule_key_reused'; end if;
    return jsonb_build_object('shop_id',prior.shop_id,'staff_id',prior.staff_id,'resource_kind',prior.resource_kind,'time_off_id',prior.time_off_id,'operation',prior.operation,'version',prior.version,'changed_at',maw3ady_private.hours_iso(prior.changed_at),'replayed',true);
  end if;
  if context->'access'->>'reason'='timezone_unavailable' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  if context->'access'->>'reason'='trial_expired' then raise sqlstate 'PT403' using message='trial_expired'; end if;
  if context->'access'->>'reason'='entitlement_unavailable' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if context->'staff'->>'archived_at' is not null then raise sqlstate 'PT409' using message='staff_archived'; end if;
  if context->'access'->>'reason'<>'trial_available' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if resource='weekly' then
    before_version:=coalesce(w.version,0);
    if before_version<>expected then raise sqlstate 'PT409' using message='schedule_changed'; end if;
    before_state:=jsonb_build_object('shop_id',target,'staff_id',person,'version',before_version,'days',coalesce(w.days,maw3ady_private.hours_default_week()),'timezone','Asia/Beirut','updated_by',w.updated_by,'updated_at',maw3ady_private.hours_iso(w.updated_at));
    changed_fields:=array['days']; audit_action:='staff.hours_replaced';
  elsif operation='create_time_off' then
    before_version:=null; before_state:=null; item:=gen_random_uuid(); audit_action:='staff.time_off_created';
    select array_agg(k order by k collate "C") into changed_fields from jsonb_object_keys(normalized_fields) k;
  else
    before_version:=c.version;
    if c.version<>expected then raise sqlstate 'PT409' using message='schedule_changed'; end if;
    if c.cancelled_at is not null then raise sqlstate 'PT409' using message='time_off_cancelled'; end if;
    if c.starts_at<=stamp then raise sqlstate 'PT409' using message='time_off_started'; end if;
    before_state:=maw3ady_private.staff_schedule_time_off_snapshot(item);
    if operation='correct_time_off' then
      select array_agg(k order by k collate "C") into changed_fields from (select jsonb_object_keys(normalized_fields||c.fields) k) keys where normalized_fields->k is distinct from c.fields->k;
      audit_action:='staff.time_off_corrected';
    else changed_fields:=array['status']; audit_action:='staff.time_off_cancelled'; end if;
  end if;
  if operation in ('create_time_off','correct_time_off') then
    begin bounds:=maw3ady_private.hours_bounds(normalized_fields,stamp);
    exception when sqlstate 'PT400' then
      if sqlerrm='invalid_local_time' then raise; end if;
      raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end;
    if exists(select 1 from public.staff_time_off x where x.shop_id=target and x.staff_id=person and x.id<>item and x.cancelled_at is null and x.starts_at=(bounds->>'starts_at')::timestamptz and x.ends_at=(bounds->>'ends_at')::timestamptz) then raise sqlstate 'PT409' using message='time_off_duplicate'; end if;
  end if;
  if (resource='weekly' and normalized_fields=before_state->'days') or (operation='correct_time_off' and normalized_fields=c.fields) then raise sqlstate 'PT409' using message='schedule_unchanged'; end if;
  if before_version=2147483647 then raise sqlstate 'PT409' using message='schedule_version_exhausted'; end if;
  v:=coalesce(before_version,0)+1;
  if resource='weekly' then
    if before_version=0 then insert into public.staff_weekly_hours(staff_id,shop_id,version,timezone,days,updated_by,updated_at) values(person,target,v,'Asia/Beirut',normalized_fields,actor,stamp);
    else update public.staff_weekly_hours set version=v,days=normalized_fields,updated_by=actor,updated_at=stamp where staff_id=person and shop_id=target; end if;
    after_state:=jsonb_build_object('shop_id',target,'staff_id',person,'version',v,'days',normalized_fields,'timezone','Asia/Beirut','updated_by',actor,'updated_at',maw3ady_private.hours_iso(stamp));
    insert into maw3ady_private.staff_weekly_hours_history(staff_id,shop_id,version,timezone,before_state,after_state,actor_user_id,changed_at) values(person,target,v,'Asia/Beirut',before_state,after_state,actor,stamp);
  else
    if operation='create_time_off' then
      insert into public.staff_time_off(id,staff_id,shop_id,version,timezone,fields,starts_at,ends_at,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
      values(item,person,target,v,'Asia/Beirut',normalized_fields,(bounds->>'starts_at')::timestamptz,(bounds->>'ends_at')::timestamptz,bounds->>'resolved_start_offset',bounds->>'resolved_end_offset',actor,actor,stamp,stamp);
    elsif operation='correct_time_off' then
      update public.staff_time_off set version=v,fields=normalized_fields,starts_at=(bounds->>'starts_at')::timestamptz,ends_at=(bounds->>'ends_at')::timestamptz,resolved_start_offset=bounds->>'resolved_start_offset',resolved_end_offset=bounds->>'resolved_end_offset',updated_by=actor,updated_at=stamp where id=item and staff_id=person and shop_id=target;
    else update public.staff_time_off set version=v,cancelled_by=actor,cancelled_at=stamp,updated_by=actor,updated_at=stamp where id=item and staff_id=person and shop_id=target; end if;
    after_state:=maw3ady_private.staff_schedule_time_off_snapshot(item);
    insert into maw3ady_private.staff_time_off_history(time_off_id,staff_id,shop_id,version,before_state,after_state,actor_user_id,changed_at) values(item,person,target,v,before_state,after_state,actor,stamp);
  end if;
  insert into maw3ady_private.staff_schedule_mutations(actor_user_id,request_id,shop_id,staff_id,resource_kind,time_off_id,operation,payload_hash,version,weekly_version,time_off_version,changed_at)
    values(actor,request,target,person,resource,item,operation,payload_hash,v,case when resource='weekly' then v end,case when resource='time_off' then v end,stamp);
  insert into public.audit_log(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) values(actor,'user',audit_action,'shop',target,
    jsonb_build_object('staff_id',person,'resource_kind',resource,'time_off_id',item,'request_id',request,'before_version',before_version,'after_version',v,'changed_fields',changed_fields),stamp);
  return jsonb_build_object('shop_id',target,'staff_id',person,'resource_kind',resource,'time_off_id',item,'operation',operation,'version',v,'changed_at',maw3ady_private.hours_iso(stamp),'replayed',false);
exception when sqlstate 'PT400' or sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' or sqlstate 'PT503' then raise;
  when others then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.owner_staff_weekly_hours(shop_id uuid,staff_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone='UTC' as $$
declare context jsonb; week jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or staff_id is null then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  context:=maw3ady_private.staff_schedule_context(shop_id,staff_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  select jsonb_build_object('version',w.version,'days',w.days,'updated_at',maw3ady_private.hours_iso(w.updated_at)) into week from public.staff_weekly_hours w where w.staff_id=owner_staff_weekly_hours.staff_id and w.shop_id=owner_staff_weekly_hours.shop_id;
  return jsonb_build_object('context',context,'weekly_hours',coalesce(week,jsonb_build_object('version',0,'days',maw3ady_private.hours_default_week(),'updated_at',null)));
end $$;
create function public.owner_staff_time_off_detail(shop_id uuid,staff_id uuid,time_off_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone='UTC' as $$
declare context jsonb; item jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or staff_id is null or time_off_id is null then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  context:=maw3ady_private.staff_schedule_context(shop_id,staff_id,clock_timestamp());
  select maw3ady_private.staff_schedule_time_off_projection(t.id,true) into item from public.staff_time_off t where t.shop_id=owner_staff_time_off_detail.shop_id and t.staff_id=owner_staff_time_off_detail.staff_id and t.id=time_off_id;
  if context is null or item is null then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  return jsonb_build_object('context',context,'time_off',item);
end $$;
create function public.owner_staff_time_off(shop_id uuid,staff_id uuid,from_date text,through_date text,filter text default 'current',cursor jsonb default null,page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone='UTC' as $$
declare context jsonb; first_day date; last_day date; range_start timestamptz; range_end timestamptz; after_start timestamptz; after_id uuid; rows jsonb; next_cursor jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or staff_id is null or filter is null or filter<>all(array['current','cancelled','all']) or page_size is null or page_size not between 1 and 50 then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  first_day:=maw3ady_private.hours_date(from_date); last_day:=maw3ady_private.hours_date(through_date);
  if last_day-first_day not between 0 and 365 then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
  if cursor is not null then
    if jsonb_typeof(cursor)<>'object' or not cursor ?& array['starts_at','time_off_id'] or (select count(*) from jsonb_object_keys(cursor))<>2
      or jsonb_typeof(cursor->'starts_at')<>'string' or not maw3ady_private.staff_schedule_uuid(cursor->'time_off_id')
      or cursor->>'starts_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?Z$' then raise sqlstate 'PT400' using message='invalid_staff_schedule_request'; end if;
    -- make_date rejects rollover dates; regex rejects PostgreSQL's 24:00/leap-second coercions.
    perform make_date(substring(cursor->>'starts_at',1,4)::integer,substring(cursor->>'starts_at',6,2)::integer,substring(cursor->>'starts_at',9,2)::integer);
    after_start:=(cursor->>'starts_at')::timestamptz; after_id:=(cursor->>'time_off_id')::uuid;
  end if;
  context:=maw3ady_private.staff_schedule_context(shop_id,staff_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='staff_schedule_unavailable'; end if;
  if context->>'timezone_status'<>'supported' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  range_start:=maw3ady_private.hours_day_boundary(first_day); range_end:=maw3ady_private.hours_day_boundary(last_day+1);
  select coalesce(jsonb_agg(maw3ady_private.staff_schedule_time_off_projection(x.id,false) order by x.starts_at,x.id),'[]'::jsonb) into rows from (
    select t.id,t.starts_at from public.staff_time_off t where t.shop_id=owner_staff_time_off.shop_id and t.staff_id=owner_staff_time_off.staff_id and t.starts_at<range_end and t.ends_at>range_start
      and case filter when 'cancelled' then t.cancelled_at is not null when 'current' then t.cancelled_at is null else true end
      and (cursor is null or (t.starts_at,t.id)>(after_start,after_id)) order by t.starts_at,t.id limit page_size+1
  ) x;
  if jsonb_array_length(rows)>page_size then rows:=rows-page_size; next_cursor:=jsonb_build_object('starts_at',rows->(page_size-1)->'starts_at','time_off_id',rows->(page_size-1)->'time_off_id'); end if;
  return jsonb_build_object('context',context,'items',rows,'next_cursor',next_cursor);
exception when sqlstate 'PT400' or invalid_text_representation or datetime_field_overflow or invalid_datetime_format then raise sqlstate 'PT400' using message='invalid_staff_schedule_request';
end $$;

do $$ declare f record; owner_name text; begin
  execute format('grant maw3ady_staff_schedule_read,maw3ady_staff_schedule_command to %I with inherit false,set true',current_user);
  grant create on schema public,maw3ady_private to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
  for f in select p.oid::regprocedure signature,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and (p.proname like 'staff_schedule\_%' escape '\' or p.proname='deny_staff_schedule_history_mutation'))
      or (n.nspname='public' and p.proname in ('owner_staff_weekly_hours','owner_staff_time_off','owner_staff_time_off_detail','mutate_owner_staff_schedule')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    owner_name:=case when f.proname in ('staff_schedule_days','staff_schedule_fields','staff_schedule_time_off_snapshot','deny_staff_schedule_history_mutation','mutate_owner_staff_schedule') then 'maw3ady_staff_schedule_command' else 'maw3ady_staff_schedule_read' end;
    if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature);
    elsif f.proname in ('staff_schedule_context','staff_schedule_time_off_projection','staff_schedule_uuid') then execute format('grant execute on function %s to maw3ady_staff_schedule_read,maw3ady_staff_schedule_command',f.signature); end if;
    execute format('alter function %s owner to %I',f.signature,owner_name);
  end loop;
  revoke create on schema public,maw3ady_private from maw3ady_staff_schedule_read,maw3ady_staff_schedule_command;
  execute format('revoke maw3ady_staff_schedule_read,maw3ady_staff_schedule_command from %I',current_user);
end $$;
do $$ begin execute format('revoke maw3ady_service_identity,maw3ady_service_read,maw3ady_hours_read,maw3ady_hours_command from %I',current_user); end $$;
notify pgrst,'reload schema';
commit;

