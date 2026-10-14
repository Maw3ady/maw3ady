begin;
create role maw3ady_service_identity nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_service_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_service_command nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public,maw3ady_private to maw3ady_service_identity,maw3ady_service_read,maw3ady_service_command;
grant usage on schema auth to maw3ady_service_identity;
grant execute on function auth.uid(),auth.jwt() to maw3ady_service_identity;
grant select(id,email_confirmed_at,deleted_at,banned_until,is_anonymous) on auth.users to maw3ady_service_identity;
grant select(id,user_id,not_after) on auth.sessions to maw3ady_service_identity;
create policy service_identity_self on auth.users for select to maw3ady_service_identity using (id=(select auth.uid()));
create policy service_session_self on auth.sessions for select to maw3ady_service_identity using (user_id=(select auth.uid()));
create function maw3ady_private.service_uid() returns uuid
language sql stable security definer set search_path = '' return auth.uid();
create function maw3ady_private.service_actor() returns uuid
language sql stable security definer set search_path = ''
return (select u.id from auth.users u
  where u.id=auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null
    and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=clock_timestamp())
    and auth.jwt()->>'aal' in ('aal1','aal2')
    -- GoTrue v2.193.0 recovery/confirmation verification issues OTP AMR.
    -- Only the existing normal password login is a service session.
    and coalesce(auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb,false)
    and not coalesce(auth.jwt()->'amr' @> '[{"method":"recovery"}]'::jsonb,false)
    and case when auth.jwt()->>'exp' ~ '^[0-9]{1,12}$' then (auth.jwt()->>'exp')::numeric > extract(epoch from clock_timestamp()) else false end
    and exists(select 1 from auth.sessions s where s.user_id=u.id and s.id::text=auth.jwt()->>'session_id'
      and (s.not_after is null or s.not_after>clock_timestamp())));
revoke all on function maw3ady_private.service_uid(),maw3ady_private.service_actor() from public,anon,authenticated,service_role;
grant execute on function maw3ady_private.service_uid(),maw3ady_private.service_actor() to maw3ady_service_read,maw3ady_service_command;
grant execute on function maw3ady_private.service_text(text,integer,integer) to maw3ady_service_read,maw3ady_service_command;
grant usage on type public.shop_category,public.shop_status,public.shop_member_role,public.subscription_status to maw3ady_service_read,maw3ady_service_command;
grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_service_read,maw3ady_service_command;
create policy service_member_read on public.shop_members for select to maw3ady_service_read,maw3ady_service_command
using (user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null);
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_service_read,maw3ady_service_command;
create policy service_approval_read on maw3ady_private.shop_application_decisions for select to maw3ady_service_read,maw3ady_service_command
using (exists(select 1 from public.shop_members m where m.shop_id=shop_application_decisions.shop_id));
grant select(id,name,status,deleted_at,created_at,approved_at,approved_by) on public.shops to maw3ady_service_read,maw3ady_service_command;
create policy service_shop_read on public.shops for select to maw3ady_service_read,maw3ady_service_command using (
  status='active' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id=shops.id)
  and exists(select 1 from maw3ady_private.shop_application_decisions d where d.shop_id=shops.id and d.outcome='active' and d.decided_at=shops.approved_at and d.actor_admin_id=shops.approved_by)
);
grant select(shop_id,category) on public.shop_categories to maw3ady_service_read,maw3ady_service_command;
create policy service_category_read on public.shop_categories for select to maw3ady_service_read,maw3ady_service_command using (exists(select 1 from public.shops s where s.id=shop_id));
grant select(id,shop_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at)
  on public.subscriptions to maw3ady_service_read,maw3ady_service_command;
create policy service_trial_read on public.subscriptions for select to maw3ady_service_read,maw3ady_service_command using (exists(select 1 from public.shops s where s.id=shop_id));
-- SELECT FOR UPDATE privileges only; no callable existing-aggregate mutation.
grant update(id) on public.shops,public.shop_members,public.subscriptions to maw3ady_service_command;
create policy service_shop_lock on public.shops for update to maw3ady_service_command using (status='active' and deleted_at is null) with check (false);
create policy service_member_lock on public.shop_members for update to maw3ady_service_command using (user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null) with check (false);
create policy service_trial_lock on public.subscriptions for update to maw3ady_service_command using (exists(select 1 from public.shops s where s.id=shop_id)) with check (false);
grant select(id,shop_id,category,name,description,price_usd,duration_minutes,buffer_minutes,display_order,version,is_active,deleted_at,created_at,updated_at) on public.services to maw3ady_service_read,maw3ady_service_command;
grant insert(id,shop_id,category,name,description,price_usd,duration_minutes,buffer_minutes,display_order,created_by,updated_by,created_at,updated_at) on public.services to maw3ady_service_command;
grant update(category,name,description,price_usd,duration_minutes,buffer_minutes,display_order,version,is_active,deleted_at,deleted_by,updated_by,updated_at) on public.services to maw3ady_service_command;
create policy service_read on public.services for select to maw3ady_service_read,maw3ady_service_command using (exists(select 1 from public.shops s where s.id=shop_id));
create policy service_insert on public.services for insert to maw3ady_service_command with check (
  exists(select 1 from public.shops s where s.id=shop_id) and created_by=maw3ady_private.service_uid() and updated_by=maw3ady_private.service_uid()
  and version=1 and not is_active and deleted_at is null and deleted_by is null
);
create policy service_update on public.services for update to maw3ady_service_command using (exists(select 1 from public.shops s where s.id=shop_id)) with check (exists(select 1 from public.shops s where s.id=shop_id) and updated_by=maw3ady_private.service_uid());
grant insert(shop_id,service_id,version,price_usd,duration_minutes,buffer_minutes,effective_from,changed_by,created_at) on public.service_price_history to maw3ady_service_command;
grant insert(actor_user_id,request_id,shop_id,service_id,operation,payload_hash,version,changed_at) on maw3ady_private.service_mutations to maw3ady_service_command;
grant select(actor_user_id,request_id,shop_id,service_id,operation,payload_hash,version,changed_at) on maw3ady_private.service_mutations to maw3ady_service_command;
create policy service_receipt_read on maw3ady_private.service_mutations for select to maw3ady_service_command using (actor_user_id=maw3ady_private.service_uid());
create policy service_receipt_insert on maw3ady_private.service_mutations for insert to maw3ady_service_command with check (actor_user_id=maw3ady_private.service_uid() and exists(select 1 from public.services s where s.id=service_id and s.shop_id=service_mutations.shop_id));
create policy service_history_insert on public.service_price_history for insert to maw3ady_service_command with check (changed_by=maw3ady_private.service_uid() and exists(select 1 from public.services s where s.id=service_id and s.shop_id=service_price_history.shop_id));
grant insert(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_service_command;
create policy service_audit_insert on public.audit_log for insert to maw3ady_service_command with check (
  actor_user_id=maw3ady_private.service_uid() and actor_type='user' and actor_admin_id is null and entity_type='shop'
  and action in ('service.created','service.updated','service.activated','service.deactivated','service.archived')
  and exists(select 1 from public.shops s where s.id=entity_id)
);

-- Pure entitlement predicate has no public EXECUTE; time is always server-derived
-- at the callable boundary. Explicit t permits exact microsecond unit assertions.
create function maw3ady_private.service_trial_access(created timestamptz, started timestamptz, ended timestamptz, state text, clean boolean, t timestamptz) returns text
language sql immutable set search_path = '' as $$
select case when created is null or t is null or started is null or ended is null or started<>created or ended<>started+interval '720 hours' or started>t or not coalesce(clean,false) then 'entitlement_unavailable'
  when state in ('trialing','expired') and t>=ended then 'trial_expired'
  when state='trialing' and t<ended then 'trial_available' else 'entitlement_unavailable' end;
$$;
create function maw3ady_private.service_context(target uuid,t timestamptz) returns jsonb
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
  return jsonb_build_object('shop_id',s.id,'shop_name',s.name,'categories',coalesce((select jsonb_agg(category order by category::text collate "C") from public.shop_categories where shop_id=target),'[]'::jsonb),
    'access',jsonb_build_object('can_write',reason='trial_available','reason',reason,'trial_started_at',case when intact then sub.trial_started_at end,'trial_ends_at',case when intact then sub.trial_ends_at end,'evaluated_at',t));
end $$;
-- All public mutations enter this one protocol. RLS keeps tenant ownership
-- independent of the live identity statement; no client can invoke this helper.
create function maw3ady_private.mutate_service(request uuid,target uuid,item uuid,expected integer,change jsonb,creating boolean) returns jsonb
language plpgsql volatile security invoker set search_path = '' set timezone = 'UTC' set lock_timeout = '5s' as $$
declare actor uuid; actor_now uuid; context jsonb; normalized jsonb; fields jsonb; operation text; payload_hash text;
  prior record; s record; old_fields jsonb; changed_fields text[]; v integer; stamp timestamptz; audit_action text; history_needed boolean;
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  actor := maw3ady_private.service_actor();
  if actor is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if request is null or target is null or change is null or jsonb_typeof(change)<>'object' then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  operation := change->>'operation';
  if creating then
    operation := 'create'; fields := maw3ady_private.normalize_service_fields(change->'fields',true);
  else
    if item is null or expected is null or expected<1 or jsonb_typeof(change->'operation')<>'string' then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
    if operation='update' and (select count(*) from jsonb_object_keys(change))=2 and change ? 'fields' then
      fields := maw3ady_private.normalize_service_fields(change->'fields',false);
    elsif operation='set_active' and (select count(*) from jsonb_object_keys(change))=2 and jsonb_typeof(change->'is_active')='boolean' then
      fields := jsonb_build_object('is_active',change->'is_active');
    elsif operation='archive' and (select count(*) from jsonb_object_keys(change))=1 then fields := '{}'::jsonb;
    else raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  end if;
  normalized := jsonb_build_object('shop_id',target,'service_id',item,'expected_version',expected,'operation',operation,'fields',fields);
  payload_hash := encode(sha256(convert_to(normalized::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.service:'||actor::text||':'||request::text,0));
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='service_unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  if not creating then
    select id,category,name,description,price_usd,duration_minutes,buffer_minutes,display_order,is_active,deleted_at,version
      into s from public.services where id=item and shop_id=target for update;
    if not found then raise sqlstate 'PT404' using message='service_unavailable'; end if;
  end if;
  -- Separate SPI statement after ALL lock waits: new READ COMMITTED snapshot.
  select maw3ady_private.service_actor(),maw3ady_private.service_context(target,clock_timestamp()) into actor_now,context;
  if actor_now is distinct from actor then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if context is null then raise sqlstate 'PT404' using message='service_unavailable'; end if;
  select r.shop_id,r.service_id,r.operation,r.version,r.changed_at,r.payload_hash into prior
    from maw3ady_private.service_mutations r where r.actor_user_id=actor and r.request_id=request;
  if found then
    if prior.payload_hash<>payload_hash then raise sqlstate 'PT409' using message='service_key_reused'; end if;
    return jsonb_build_object('shop_id',prior.shop_id,'service_id',prior.service_id,'operation',prior.operation,'version',prior.version,'changed_at',prior.changed_at,'replayed',true);
  end if;
  if context->'access'->>'reason'='trial_expired' then raise sqlstate 'PT403' using message='trial_expired'; end if;
  if context->'access'->>'reason'<>'trial_available' then raise sqlstate 'PT503' using message='entitlement_unavailable'; end if;
  if not creating then
    if s.deleted_at is not null then raise sqlstate 'PT409' using message='service_archived'; end if;
    if s.version<>expected then raise sqlstate 'PT409' using message='service_changed'; end if;
    if s.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  end if;
  if operation in ('create','update') and not exists(select 1 from public.shop_categories c where c.shop_id=target and c.category::text=fields->>'category') then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  if creating then
    item := gen_random_uuid(); v := 1; history_needed := true; audit_action := 'service.created';
    changed_fields := array['buffer_minutes','category','description','display_order','duration_minutes','is_active','name','price_usd'];
  else
    v := s.version+1; history_needed := false;
    if operation='update' then
      old_fields := jsonb_build_object('category',s.category,'name',s.name,'description',s.description,'price_usd',to_char(s.price_usd,'FM99990.00'),
        'duration_minutes',s.duration_minutes,'buffer_minutes',s.buffer_minutes,'display_order',s.display_order);
      select array_agg(k order by k collate "C") into changed_fields from jsonb_object_keys(fields) k where fields->k is distinct from old_fields->k;
      history_needed := s.price_usd<>(fields->>'price_usd')::numeric or s.duration_minutes<>(fields->>'duration_minutes')::integer or s.buffer_minutes<>(fields->>'buffer_minutes')::integer;
      audit_action := 'service.updated';
    elsif operation='set_active' then
      if s.is_active is distinct from (fields->>'is_active')::boolean then changed_fields := array['is_active']; end if;
      audit_action := case when (fields->>'is_active')::boolean then 'service.activated' else 'service.deactivated' end;
    else
      changed_fields := case when s.is_active then array['deleted_at','deleted_by','is_active'] else array['deleted_at','deleted_by'] end;
      audit_action := 'service.archived';
    end if;
    if changed_fields is null then raise sqlstate 'PT409' using message='service_unchanged'; end if;
  end if;
  stamp := clock_timestamp();
  if creating then
    insert into public.services(id,shop_id,category,name,description,price_usd,duration_minutes,buffer_minutes,display_order,created_by,updated_by,created_at,updated_at)
    values(item,target,(fields->>'category')::public.shop_category,fields->>'name',fields->>'description',(fields->>'price_usd')::numeric,
      (fields->>'duration_minutes')::integer,(fields->>'buffer_minutes')::integer,(fields->>'display_order')::integer,actor,actor,stamp,stamp);
  elsif operation='update' then
    update public.services set category=(fields->>'category')::public.shop_category,name=fields->>'name',description=fields->>'description',price_usd=(fields->>'price_usd')::numeric,
      duration_minutes=(fields->>'duration_minutes')::integer,buffer_minutes=(fields->>'buffer_minutes')::integer,display_order=(fields->>'display_order')::integer,
      version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  elsif operation='set_active' then
    update public.services set is_active=(fields->>'is_active')::boolean,version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  else
    update public.services set is_active=false,deleted_at=stamp,deleted_by=actor,version=v,updated_by=actor,updated_at=stamp where id=item and shop_id=target;
  end if;
  if history_needed then
    insert into public.service_price_history(shop_id,service_id,version,price_usd,duration_minutes,buffer_minutes,effective_from,changed_by,created_at)
    values(target,item,v,(fields->>'price_usd')::numeric,(fields->>'duration_minutes')::integer,(fields->>'buffer_minutes')::integer,stamp,actor,stamp);
  end if;
  insert into maw3ady_private.service_mutations(actor_user_id,request_id,shop_id,service_id,operation,payload_hash,version,changed_at)
  values(actor,request,target,item,operation,payload_hash,v,stamp);
  insert into public.audit_log(actor_user_id,actor_type,action,entity_type,entity_id,details,created_at)
  values(actor,'user',audit_action,'shop',target,jsonb_build_object('service_id',item,'request_id',request,'before_version',case when creating then null else expected end,'after_version',v,'changed_fields',changed_fields),stamp);
  return jsonb_build_object('shop_id',target,'service_id',item,'operation',operation,'version',v,'changed_at',stamp,'replayed',false);
exception when sqlstate 'PT400' or sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' or sqlstate 'PT503' then raise;
  when others then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.create_owner_service(request_id uuid,shop_id uuid,fields jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin
  return maw3ady_private.mutate_service(request_id,shop_id,null,null,jsonb_build_object('fields',fields),true);
end $$;
create function public.change_owner_service(request_id uuid,shop_id uuid,service_id uuid,expected_version integer,change jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$ begin
  return maw3ady_private.mutate_service(request_id,shop_id,service_id,expected_version,change,false);
end $$;
create function maw3ady_private.service_projection(target uuid, detail boolean) returns jsonb
language sql stable security invoker set search_path = '' set timezone = 'UTC' as $$
select jsonb_build_object('service_id',id,'category',category,'name',name,'price_usd',to_char(price_usd,'FM99990.00'),'duration_minutes',duration_minutes,'buffer_minutes',buffer_minutes,
  'display_order',display_order,'is_active',is_active,'archived_at',deleted_at,'version',version)
  || case when detail then jsonb_build_object('description',description,'created_at',created_at,'updated_at',updated_at) else '{}'::jsonb end
from public.services where id=target;
$$;

create function maw3ady_private.normalize_service_fields(fields jsonb, creating boolean) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare value jsonb; n text; d text; field_name text;
begin
  if fields is null or jsonb_typeof(fields)<>'object' or exists(select 1 from jsonb_object_keys(fields) k where k<>all(array['category','name','description','price_usd','duration_minutes','buffer_minutes','display_order']))
    or not fields ?& array['category','name','price_usd','duration_minutes'] or (not creating and not fields ?& array['description','buffer_minutes','display_order']) then
    raise sqlstate 'PT400' using message='invalid_service_request';
  end if;
  value := jsonb_build_object('description',null,'buffer_minutes',0,'display_order',0)||fields;
  if jsonb_typeof(value->'name')<>'string' or jsonb_typeof(value->'category')<>'string' or value->>'category'<>all(array['barber','hair_salon','nails','makeup','spa'])
    or jsonb_typeof(value->'price_usd')<>'string' or length(value->>'price_usd')>8 or value->>'price_usd' !~ '^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$'
    or jsonb_typeof(value->'description') not in ('null','string') then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  n := btrim(value->>'name'); d := nullif(btrim(value->>'description'),'');
  if not maw3ady_private.service_text(n,2,100) or (d is not null and not maw3ady_private.service_text(d,1,1000)) or (value->>'price_usd')::numeric>10000 then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  foreach field_name in array array['duration_minutes','buffer_minutes','display_order'] loop
    if jsonb_typeof(value->field_name)<>'number' or (value->>field_name)::numeric<>trunc((value->>field_name)::numeric) or (value->>field_name)::numeric<0 or (value->>field_name)::numeric>9999 then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  end loop;
  if (value->>'duration_minutes')::numeric::integer not between 5 and 720 or (value->>'buffer_minutes')::numeric::integer>60 then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  return jsonb_build_object('category',value->>'category','name',n,'description',d,'price_usd',to_char((value->>'price_usd')::numeric,'FM99990.00'),
    'duration_minutes',(value->>'duration_minutes')::numeric::integer,'buffer_minutes',(value->>'buffer_minutes')::numeric::integer,'display_order',(value->>'display_order')::numeric::integer);
end $$;

create function public.owner_service_catalog(shop_id uuid, filter text default 'current', cursor jsonb default null, page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare context jsonb; rows jsonb; after_order integer; after_id uuid; next_cursor jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or filter is null or filter<>all(array['current','active','inactive','archived']) or page_size is null or page_size not between 1 and 50 then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  if cursor is not null then
    if jsonb_typeof(cursor)<>'object' or not cursor ?& array['display_order','service_id'] or (select count(*) from jsonb_object_keys(cursor))<>2
      or jsonb_typeof(cursor->'display_order')<>'number' or jsonb_typeof(cursor->'service_id')<>'string'
      or (cursor->>'display_order')::numeric<>trunc((cursor->>'display_order')::numeric) or (cursor->>'display_order')::numeric not between 0 and 9999 then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
    after_order := (cursor->>'display_order')::numeric::integer; after_id := (cursor->>'service_id')::uuid;
  end if;
  context := maw3ady_private.service_context(shop_id,clock_timestamp());
  if context is null then raise sqlstate 'PT404' using message='service_unavailable'; end if;
  select coalesce(jsonb_agg(maw3ady_private.service_projection(s.id,false) order by s.display_order,s.id),'[]'::jsonb) into rows from (
    select v.id,v.display_order from public.services v where v.shop_id=owner_service_catalog.shop_id
      and case filter when 'archived' then v.deleted_at is not null when 'active' then v.deleted_at is null and v.is_active when 'inactive' then v.deleted_at is null and not v.is_active else v.deleted_at is null end
      and (cursor is null or (v.display_order,v.id)>(after_order,after_id)) order by v.display_order,v.id limit page_size+1
  ) s;
  if jsonb_array_length(rows)>page_size then
    rows := rows-page_size;
    next_cursor := jsonb_build_object('display_order',rows->(page_size-1)->'display_order','service_id',rows->(page_size-1)->'service_id');
  end if;
  return jsonb_build_object('context',context,'items',rows,'next_cursor',next_cursor);
exception when invalid_text_representation or numeric_value_out_of_range then raise sqlstate 'PT400' using message='invalid_service_request';
end $$;
create function public.owner_service_detail(shop_id uuid,service_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare context jsonb; item jsonb;
begin
  if maw3ady_private.service_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null or service_id is null then raise sqlstate 'PT400' using message='invalid_service_request'; end if;
  context := maw3ady_private.service_context(shop_id,clock_timestamp());
  select maw3ady_private.service_projection(s.id,true) into item from public.services s where s.id=service_id and s.shop_id=owner_service_detail.shop_id;
  if context is null or item is null then raise sqlstate 'PT404' using message='service_unavailable'; end if;
  return jsonb_build_object('context',context,'service',item);
end $$;

-- Close defaults before assigning restricted owners; only the four public RPCs
-- are executable by authenticated callers. No role membership is delegated.
do $$ declare f record; begin
  for f in select p.oid::regprocedure signature,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and p.proname in ('service_trial_access','service_context','service_projection','normalize_service_fields','mutate_service'))
       or (n.nspname='public' and p.proname in ('owner_service_catalog','owner_service_detail','create_owner_service','change_owner_service')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    if f.proname in ('service_trial_access','service_context','service_projection') then
      execute format('grant execute on function %s to maw3ady_service_read,maw3ady_service_command',f.signature);
    elsif f.proname in ('normalize_service_fields','mutate_service') then
      execute format('grant execute on function %s to maw3ady_service_command',f.signature);
    else execute format('grant execute on function %s to authenticated',f.signature); end if;
  end loop;
end $$;
do $$ begin execute format('grant maw3ady_service_identity,maw3ady_service_read,maw3ady_service_command to %I with inherit false,set true',current_user); end $$;
grant create on schema public,maw3ady_private to maw3ady_service_identity,maw3ady_service_read,maw3ady_service_command;
alter function maw3ady_private.service_uid() owner to maw3ady_service_identity;
alter function maw3ady_private.service_actor() owner to maw3ady_service_identity;
alter function maw3ady_private.service_trial_access(timestamptz,timestamptz,timestamptz,text,boolean,timestamptz) owner to maw3ady_service_read;
alter function maw3ady_private.service_context(uuid,timestamptz) owner to maw3ady_service_read;
alter function maw3ady_private.service_projection(uuid,boolean) owner to maw3ady_service_read;
alter function maw3ady_private.normalize_service_fields(jsonb,boolean) owner to maw3ady_service_command;
alter function maw3ady_private.mutate_service(uuid,uuid,uuid,integer,jsonb,boolean) owner to maw3ady_service_command;
alter function public.owner_service_catalog(uuid,text,jsonb,integer) owner to maw3ady_service_read;
alter function public.owner_service_detail(uuid,uuid) owner to maw3ady_service_read;
alter function public.create_owner_service(uuid,uuid,jsonb) owner to maw3ady_service_command;
alter function public.change_owner_service(uuid,uuid,uuid,integer,jsonb) owner to maw3ady_service_command;
revoke create on schema public,maw3ady_private from maw3ady_service_identity,maw3ady_service_read,maw3ady_service_command;
do $$ begin execute format('revoke maw3ady_service_identity,maw3ady_service_read,maw3ady_service_command from %I',current_user); end $$;
notify pgrst,'reload schema';
commit;
