begin;
-- Migration-only ownership authority to grant the three existing narrow helpers.
-- No client or hours role inherits a service role; these temporary memberships
-- are removed before commit and are covered by the catalog rollback probe.
do $$ begin execute format('grant maw3ady_service_identity,maw3ady_service_read to %I with inherit true,set true',current_user); end $$;
create role maw3ady_staff_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_staff_command nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public,maw3ady_private to maw3ady_staff_read,maw3ady_staff_command;
grant usage on type public.shop_status,public.shop_member_role,public.subscription_status to maw3ady_staff_read,maw3ady_staff_command;
grant execute on function maw3ady_private.service_uid(),maw3ady_private.service_actor(),maw3ady_private.service_trial_access(timestamptz,timestamptz,timestamptz,text,boolean,timestamptz) to maw3ady_staff_read,maw3ady_staff_command;

grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_staff_read,maw3ady_staff_command;
create policy staff_member_read on public.shop_members for select to maw3ady_staff_read,maw3ady_staff_command
using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null);
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_staff_read,maw3ady_staff_command;
create policy staff_approval_read on maw3ady_private.shop_application_decisions for select to maw3ady_staff_read,maw3ady_staff_command
using(exists(select 1 from public.shop_members m where m.shop_id=shop_application_decisions.shop_id));
grant select(id,name,status,deleted_at,created_at,approved_at,approved_by) on public.shops to maw3ady_staff_read,maw3ady_staff_command;
create policy staff_shop_read on public.shops for select to maw3ady_staff_read,maw3ady_staff_command using(
  status='active' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id=shops.id)
  and exists(select 1 from maw3ady_private.shop_application_decisions d where d.shop_id=shops.id and d.outcome='active' and d.decided_at=shops.approved_at and d.actor_admin_id=shops.approved_by));
grant select(id,shop_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at)
on public.subscriptions to maw3ady_staff_read,maw3ady_staff_command;
create policy staff_trial_read on public.subscriptions for select to maw3ady_staff_read,maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id));
grant update(id) on public.shops,public.shop_members,public.subscriptions to maw3ady_staff_command;
create policy staff_shop_lock on public.shops for update to maw3ady_staff_command using(status='active' and deleted_at is null) with check(false);
create policy staff_member_lock on public.shop_members for update to maw3ady_staff_command using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null) with check(false);
create policy staff_trial_lock on public.subscriptions for update to maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);


create function maw3ady_private.staff_context(target uuid,t timestamptz) returns jsonb
language plpgsql stable security invoker set search_path = '' set timezone = 'UTC' as $$
declare s record; sub record; intact boolean; reason text;
begin
  select id,name,created_at into s from public.shops where id=target;
  if not found then return null; end if;
  select status,trial_started_at,trial_ends_at,
    current_period_start is null and current_period_end is null and not cancel_at_period_end and cancelled_at is null and cancellation_reason is null
    and suspended_at is null and suspended_by is null and suspension_reason is null and grace_period_ends_at is null and not annual_refund_used and annual_refund_used_at is null as clean
    into sub from public.subscriptions where shop_id=target;
  intact := coalesce(sub.trial_started_at=s.created_at and sub.trial_ends_at=sub.trial_started_at+interval '720 hours',false);
  reason := maw3ady_private.service_trial_access(s.created_at,sub.trial_started_at,sub.trial_ends_at,sub.status::text,sub.clean,t);
  return jsonb_build_object('shop_id',s.id,'shop_name',s.name,
    'access',jsonb_build_object('can_write',reason='trial_available','reason',reason,'trial_started_at',case when intact then sub.trial_started_at end,'trial_ends_at',case when intact then sub.trial_ends_at end,'evaluated_at',t));
end $$;
-- Staff roles borrow only caller-bound identity and the pure trial predicate.
-- They cannot execute service commands or write any provider identity data.
grant execute on function maw3ady_private.service_text(text,integer,integer) to maw3ady_staff_read,maw3ady_staff_command;
grant select(id,shop_id,name,display_order,is_active,version,deleted_at) on public.services to maw3ady_staff_read,maw3ady_staff_command;
create policy staff_service_read on public.services for select to maw3ady_staff_read,maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id));
grant update(id) on public.services to maw3ady_staff_command;
create policy staff_service_lock on public.services for update to maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);
grant select(id,shop_id,name,display_order,version,is_active,archived_at,created_at,updated_at) on public.staff to maw3ady_staff_read,maw3ady_staff_command;
grant select(archived_by,created_by,updated_by) on public.staff to maw3ady_staff_command;
grant select(staff_id,shop_id,service_id) on public.staff_services to maw3ady_staff_read,maw3ady_staff_command;
grant insert(id,shop_id,name,display_order,created_by,updated_by,created_at,updated_at),
  update(name,display_order,version,is_active,archived_at,archived_by,updated_by,updated_at) on public.staff to maw3ady_staff_command;
create policy staff_read on public.staff for select to maw3ady_staff_read,maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id));
create policy staff_insert on public.staff for insert to maw3ady_staff_command with check(exists(select 1 from public.shops s where s.id=shop_id) and created_by=maw3ady_private.service_uid() and updated_by=maw3ady_private.service_uid() and version=1 and not is_active and archived_at is null and archived_by is null);
create policy staff_update on public.staff for update to maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(exists(select 1 from public.shops s where s.id=shop_id) and updated_by=maw3ady_private.service_uid());
grant insert(staff_id,shop_id,service_id),delete,update(staff_id) on public.staff_services to maw3ady_staff_command;
create policy staff_links_read on public.staff_services for select to maw3ady_staff_read,maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id));
create policy staff_links_insert on public.staff_services for insert to maw3ady_staff_command with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_services.shop_id));
create policy staff_links_delete on public.staff_services for delete to maw3ady_staff_command using(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_services.shop_id));
create policy staff_links_lock on public.staff_services for update to maw3ady_staff_command using(exists(select 1 from public.shops s where s.id=shop_id)) with check(false);
grant insert on maw3ady_private.staff_history,maw3ady_private.staff_history_services to maw3ady_staff_command;
create policy staff_history_insert on maw3ady_private.staff_history for insert to maw3ady_staff_command with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_history.shop_id and s.version=staff_history.version));
create policy staff_history_links_insert on maw3ady_private.staff_history_services for insert to maw3ady_staff_command with check(exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_history_services.shop_id and s.version=staff_history_services.version));
grant select,insert on maw3ady_private.staff_mutations to maw3ady_staff_command;
create policy staff_receipt_read on maw3ady_private.staff_mutations for select to maw3ady_staff_command using(actor_user_id=maw3ady_private.service_uid());
create policy staff_receipt_insert on maw3ady_private.staff_mutations for insert to maw3ady_staff_command with check(actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.staff s where s.id=staff_id and s.shop_id=staff_mutations.shop_id));
grant insert(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_staff_command;
create policy staff_audit_insert on public.audit_log for insert to maw3ady_staff_command with check(actor_user_id=maw3ady_private.service_uid() and actor_type='user' and actor_admin_id is null and entity_type='shop' and action in ('staff.created','staff.updated','staff.activated','staff.deactivated','staff.archived') and exists(select 1 from public.shops s where s.id=entity_id));

create function maw3ady_private.staff_fields(fields jsonb,creating boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare value jsonb; n text;
begin
  if fields is null or jsonb_typeof(fields)<>'object' or not fields ? 'name'
    or exists(select 1 from jsonb_object_keys(fields) k where k<>all(array['name','display_order']))
    or (not creating and not fields ? 'display_order') then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  value:=jsonb_build_object('display_order',0)||fields;
  if jsonb_typeof(value->'name')<>'string' or jsonb_typeof(value->'display_order')<>'number' then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  n:=btrim(value->>'name');
  if not maw3ady_private.service_text(n,2,100) or (value->>'display_order')::numeric<>trunc((value->>'display_order')::numeric) or (value->>'display_order')::numeric not between 0 and 9999 then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  return jsonb_build_object('name',n,'display_order',(value->>'display_order')::numeric::integer);
end $$;
create function maw3ady_private.staff_ids(value jsonb) returns uuid[]
language plpgsql immutable set search_path = '' as $$
declare ids uuid[];
begin
  if value is null or jsonb_typeof(value)<>'array' or jsonb_array_length(value)>100 then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  if exists(select 1 from jsonb_array_elements(value) x where jsonb_typeof(x)<>'string' or x#>>'{}' !~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  select coalesce(array_agg(x::uuid order by x::uuid),'{}'::uuid[]) into ids from jsonb_array_elements_text(value) x;
  if cardinality(ids)<>(select count(distinct x) from unnest(ids) x) then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  return ids;
end $$;

create function maw3ady_private.mutate_staff(request uuid,target uuid,item uuid,expected integer,change jsonb,creating boolean) returns jsonb
language plpgsql volatile security invoker set search_path = '' set timezone = 'UTC' set lock_timeout = '5s' as $$
declare actor uuid; actor_now uuid; context jsonb; fields jsonb; operation text; payload_hash text;
  requested uuid[]; retained uuid[]; prior record; s public.staff; changed_fields text[]; v integer; stamp timestamptz; audit_action text;
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  if request is null or target is null or change is null or jsonb_typeof(change)<>'object' then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  if creating then
    operation:='create'; fields:=maw3ady_private.staff_fields(change->'fields',true); requested:=maw3ady_private.staff_ids(change->'service_ids');
  else
    operation:=change->>'operation';
    if item is null or expected is null or expected<1 or jsonb_typeof(change->'operation')<>'string' then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
    if operation='update' and (select count(*) from jsonb_object_keys(change))=3 and change ?& array['fields','service_ids'] then
      fields:=maw3ady_private.staff_fields(change->'fields',false); requested:=maw3ady_private.staff_ids(change->'service_ids');
    elsif operation='set_active' and (select count(*) from jsonb_object_keys(change))=2 and jsonb_typeof(change->'is_active')='boolean' then fields:=jsonb_build_object('is_active',change->'is_active');
    elsif operation='archive' and (select count(*) from jsonb_object_keys(change))=1 then fields:='{}'::jsonb;
    else raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  end if;
  actor:=maw3ady_private.service_actor();
  if actor is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  payload_hash:=encode(sha256(convert_to(jsonb_build_object('normalization_version',1,'shop_id',target,'staff_id',item,'expected_version',expected,'operation',operation,'fields',fields,'service_ids',requested)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.staff:'||actor::text||':'||request::text,0));
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  if not creating then
    select id,shop_id,name,display_order,version,is_active,archived_at,archived_by,created_by,updated_by,created_at,updated_at into s from public.staff where id=item and shop_id=target for update;
    if not found then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  end if;
  select coalesce(array_agg(service_id order by service_id),'{}'::uuid[]) into retained from public.staff_services where staff_id=item and shop_id=target;
  -- Shared shop lock serializes service commands. Never lock a foreign service.
  perform 1 from public.services where shop_id=target and (id=any(retained) or id=any(requested)) order by id for update;
  perform 1 from public.staff_services where staff_id=item and shop_id=target order by service_id for update;
  -- A new SPI statement AFTER every lock wait obtains the authorization snapshot.
  select maw3ady_private.service_actor(),maw3ady_private.staff_context(target,clock_timestamp()) into actor_now,context;
  if actor_now is distinct from actor then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if context is null then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  select r.shop_id,r.staff_id,r.operation,r.version,r.changed_at,r.payload_hash into prior from maw3ady_private.staff_mutations r where r.actor_user_id=actor and r.request_id=request;
  if found then
    if prior.payload_hash<>payload_hash then raise sqlstate 'PT409' using message='staff_key_reused'; end if;
    return jsonb_build_object('shop_id',prior.shop_id,'staff_id',prior.staff_id,'operation',prior.operation,'version',prior.version,'changed_at',prior.changed_at,'replayed',true);
  end if;
  if context->'access'->>'reason'='trial_expired' then raise sqlstate 'PT403' using message='trial_expired'; end if;
  if context->'access'->>'reason'<>'trial_available' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if not creating then
    if s.archived_at is not null then raise sqlstate 'PT409' using message='staff_archived'; end if;
    if s.version<>expected then raise sqlstate 'PT409' using message='staff_changed'; end if;
  end if;
  if operation in ('create','update') and exists(select 1 from unnest(requested) wanted(id) where not exists(select 1 from public.services svc where svc.id=wanted.id and svc.shop_id=target and (svc.deleted_at is null or svc.id=any(retained)))) then raise sqlstate 'PT409' using message='assignment_unavailable'; end if;
  if creating then
    item:=gen_random_uuid(); v:=1; audit_action:='staff.created';
    changed_fields:=array['display_order','is_active','name','service_ids'];
  else
    if operation='update' then
      select array_agg(k order by k collate "C") into changed_fields from jsonb_object_keys(fields||jsonb_build_object('service_ids',requested)) k
        where (fields||jsonb_build_object('service_ids',requested))->k is distinct from jsonb_build_object('name',s.name,'display_order',s.display_order,'service_ids',retained)->k;
      audit_action:='staff.updated';
    elsif operation='set_active' then
      if s.is_active is distinct from (fields->>'is_active')::boolean then changed_fields:=array['is_active']; end if;
      audit_action:=case when (fields->>'is_active')::boolean then 'staff.activated' else 'staff.deactivated' end;
    else
      changed_fields:=case when s.is_active then array['archived_at','archived_by','is_active'] else array['archived_at','archived_by'] end; audit_action:='staff.archived';
    end if;
    if changed_fields is null then raise sqlstate 'PT409' using message='staff_unchanged'; end if;
    if s.version=2147483647 then raise sqlstate 'PT409' using message='staff_version_exhausted'; end if;
    v:=s.version+1;
  end if;
  stamp:=clock_timestamp();
  if creating then
    insert into public.staff(id,shop_id,name,display_order,created_by,updated_by,created_at,updated_at) values(item,target,fields->>'name',(fields->>'display_order')::integer,actor,actor,stamp,stamp);
  elsif operation='update' then
    update public.staff set name=fields->>'name',display_order=(fields->>'display_order')::integer,version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  elsif operation='set_active' then
    update public.staff set is_active=(fields->>'is_active')::boolean,version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  else
    update public.staff set is_active=false,archived_at=stamp,archived_by=actor,version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  end if;
  if operation in ('create','update') then
    delete from public.staff_services where staff_id=item and shop_id=target and not service_id=any(requested);
    insert into public.staff_services(staff_id,shop_id,service_id) select item,target,id from unnest(requested) id where not id=any(retained);
  end if;
  insert into maw3ady_private.staff_history(staff_id,shop_id,version,name,display_order,is_active,archived_at,archived_by,created_by,created_at,actor_user_id,changed_at)
    select id,shop_id,version,name,display_order,is_active,archived_at,archived_by,created_by,created_at,actor,stamp from public.staff where id=item and shop_id=target;
  insert into maw3ady_private.staff_history_services(staff_id,shop_id,version,service_id) select item,target,v,service_id from public.staff_services where staff_id=item and shop_id=target;
  insert into maw3ady_private.staff_mutations(actor_user_id,request_id,shop_id,staff_id,operation,payload_hash,version,changed_at) values(actor,request,target,item,operation,payload_hash,v,stamp);
  insert into public.audit_log(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) values(actor,'user',audit_action,'shop',target,jsonb_build_object('staff_id',item,'request_id',request,'before_version',case when creating then null else expected end,'after_version',v,'changed_fields',changed_fields),stamp);
  return jsonb_build_object('shop_id',target,'staff_id',item,'operation',operation,'version',v,'changed_at',stamp,'replayed',false);
exception when sqlstate 'PT400' or sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' or sqlstate 'PT503' then raise;
  when others then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.create_owner_staff(request_id uuid,shop_id uuid,fields jsonb,service_ids jsonb default '[]'::jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin return maw3ady_private.mutate_staff(request_id,shop_id,null,null,jsonb_build_object('fields',fields,'service_ids',service_ids),true); end $$;
create function public.change_owner_staff(request_id uuid,shop_id uuid,staff_id uuid,expected_version integer,change jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin return maw3ady_private.mutate_staff(request_id,shop_id,staff_id,expected_version,change,false); end $$;

create function maw3ady_private.staff_projection(target uuid,detail boolean) returns jsonb
language plpgsql stable security invoker set search_path = '' set timezone = 'UTC' as $$
declare s record; assignments jsonb;
begin
  select id,shop_id,name,display_order,is_active,archived_at,version,created_at,updated_at into s from public.staff where id=target;
  if not found then return null; end if;
  if detail then
    if (select count(*) from public.staff_services where staff_id=target)>100 or exists(select 1 from public.staff_services l where l.staff_id=target and not exists(select 1 from public.services v where v.id=l.service_id and v.shop_id=l.shop_id)) then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('service_id',v.id,'service_name',v.name,'service_version',v.version,'service_is_active',v.is_active,'service_archived_at',v.deleted_at,'catalog_eligible',s.archived_at is null and s.is_active and v.deleted_at is null and v.is_active) order by v.id),'[]'::jsonb) into assignments from public.staff_services l join public.services v on v.id=l.service_id and v.shop_id=l.shop_id where l.staff_id=target and l.shop_id=s.shop_id;
  end if;
  return jsonb_build_object('staff_id',s.id,'name',s.name,'display_order',s.display_order,'is_active',s.is_active,'archived_at',s.archived_at,'version',s.version)
    || case when detail then jsonb_build_object('created_at',s.created_at,'updated_at',s.updated_at,'assignments',assignments) else '{}'::jsonb end;
end $$;
create function maw3ady_private.staff_cursor(cursor jsonb,key_name text) returns boolean
language plpgsql immutable set search_path = '' as $$ begin
  if cursor is null then return true; end if;
  if jsonb_typeof(cursor)<>'object' or (select count(*) from jsonb_object_keys(cursor))<>2 or not cursor ?& array['display_order',key_name]
    or jsonb_typeof(cursor->'display_order')<>'number' or jsonb_typeof(cursor->key_name)<>'string' then return false; end if;
  return (cursor->>'display_order')::numeric=trunc((cursor->>'display_order')::numeric) and (cursor->>'display_order')::numeric between 0 and 9999
    and cursor->>key_name ~* '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$';
end $$;
create function public.owner_staff_catalog(shop_id uuid,filter text default 'current',cursor jsonb default null,page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare context jsonb; rows jsonb; next_cursor jsonb;
begin
  if shop_id is null or filter is null or filter<>all(array['current','active','inactive','archived']) or page_size is null or page_size not between 1 and 50 or not maw3ady_private.staff_cursor(cursor,'staff_id') then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  context:=maw3ady_private.staff_context(shop_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  select coalesce(jsonb_agg(maw3ady_private.staff_projection(s.id,false) order by s.display_order,s.id),'[]'::jsonb) into rows from (
    select v.id,v.display_order from public.staff v where v.shop_id=owner_staff_catalog.shop_id
      and case filter when 'archived' then v.archived_at is not null when 'active' then v.archived_at is null and v.is_active when 'inactive' then v.archived_at is null and not v.is_active else v.archived_at is null end
      and (cursor is null or (v.display_order,v.id)>((cursor->>'display_order')::numeric::integer,(cursor->>'staff_id')::uuid)) order by v.display_order,v.id limit page_size+1
  ) s;
  if jsonb_array_length(rows)>page_size then rows:=rows-page_size; next_cursor:=jsonb_build_object('display_order',rows->(page_size-1)->'display_order','staff_id',rows->(page_size-1)->'staff_id'); end if;
  return jsonb_build_object('context',context,'items',rows,'next_cursor',next_cursor);
end $$;
create function public.owner_staff_detail(shop_id uuid,staff_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare context jsonb; item jsonb;
begin
  if shop_id is null or staff_id is null then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  context:=maw3ady_private.staff_context(shop_id,clock_timestamp());
  select maw3ady_private.staff_projection(s.id,true) into item from public.staff s where s.id=staff_id and s.shop_id=owner_staff_detail.shop_id;
  if context is null or item is null then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  return jsonb_build_object('context',context,'staff',item);
end $$;
create function public.owner_staff_service_options(shop_id uuid,cursor jsonb default null,page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare context jsonb; rows jsonb; next_cursor jsonb;
begin
  if shop_id is null or page_size is null or page_size not between 1 and 50 or not maw3ady_private.staff_cursor(cursor,'service_id') then raise sqlstate 'PT400' using message='invalid_staff_request'; end if;
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  context:=maw3ady_private.staff_context(shop_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='staff_unavailable'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('service_id',s.id,'name',s.name,'display_order',s.display_order,'is_active',s.is_active,'version',s.version) order by s.display_order,s.id),'[]'::jsonb) into rows from (
    select v.id,v.name,v.display_order,v.is_active,v.version from public.services v where v.shop_id=owner_staff_service_options.shop_id and v.deleted_at is null
      and (cursor is null or (v.display_order,v.id)>((cursor->>'display_order')::numeric::integer,(cursor->>'service_id')::uuid)) order by v.display_order,v.id limit page_size+1
  ) s;
  if jsonb_array_length(rows)>page_size then rows:=rows-page_size; next_cursor:=jsonb_build_object('display_order',rows->(page_size-1)->'display_order','service_id',rows->(page_size-1)->'service_id'); end if;
  return jsonb_build_object('context',context,'items',rows,'next_cursor',next_cursor);
end $$;

do $$ declare f record; owner_name text; begin
  execute format('grant maw3ady_staff_read,maw3ady_staff_command to %I with inherit false,set true',current_user);
  grant create on schema public,maw3ady_private to maw3ady_staff_read,maw3ady_staff_command;
  for f in select p.oid::regprocedure signature,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and (p.proname like 'staff\_%' escape '\' or p.proname in ('mutate_staff','deny_staff_history_mutation')))
      or (n.nspname='public' and p.proname in ('owner_staff_catalog','owner_staff_detail','owner_staff_service_options','create_owner_staff','change_owner_staff')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    owner_name:=case when f.proname in ('staff_fields','staff_ids','mutate_staff','deny_staff_history_mutation','create_owner_staff','change_owner_staff') then 'maw3ady_staff_command' else 'maw3ady_staff_read' end;
    if f.nspname='public' then execute format('grant execute on function %s to authenticated',f.signature);
    elsif f.proname in ('staff_context','staff_projection','staff_cursor') then execute format('grant execute on function %s to maw3ady_staff_read,maw3ady_staff_command',f.signature); end if;
    execute format('alter function %s owner to %I',f.signature,owner_name);
  end loop;
  revoke create on schema public,maw3ady_private from maw3ady_staff_read,maw3ady_staff_command;
  execute format('revoke maw3ady_staff_read,maw3ady_staff_command from %I',current_user);
end $$;
do $$ begin execute format('revoke maw3ady_service_identity,maw3ady_service_read from %I',current_user); end $$;
notify pgrst,'reload schema';
commit;
