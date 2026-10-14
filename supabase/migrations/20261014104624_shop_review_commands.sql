begin;
-- Forward correction: expiry must use the authorization-point clock after waits.
-- Ownership, parsed dependencies and existing minimal Auth privileges stay unchanged.
-- Only the migration identity temporarily inherits the existing owner for the
-- ownership check. It keeps its own schema privileges; no client grant changes.
do $$ begin execute format('grant maw3ady_admin_access to %I with inherit true, set true',current_user); end $$;
create or replace function maw3ady_private.admin_access_state() returns text
language sql stable security invoker set search_path = ''
-- SQL-standard RETURN retains parsed dependencies without the pinned CLI's
-- BEGIN ATOMIC / nested CASE END statement-splitting ambiguity.
return (case
    when auth.uid() is null
      or not exists (select 1 from public.admin_users a where a.user_id = auth.uid() and a.is_active)
      or not exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null
        and u.deleted_at is null and not coalesce(u.is_anonymous, false)
        and (u.banned_until is null or u.banned_until <= clock_timestamp()))
      or not exists (select 1 from auth.sessions s where s.user_id = auth.uid()
        and s.id::text = auth.jwt()->>'session_id' and (s.not_after is null or s.not_after > clock_timestamp()))
      -- Recovery is a separate account context, never admin authority.
      or coalesce(auth.jwt()->'amr' @> '[{"method":"recovery"}]'::jsonb, false)
      then 'denied'
    when auth.jwt()->>'aal' = 'aal2'
      and auth.jwt()->'amr' @> '[{"method":"totp"}]'::jsonb
      and exists (select 1 from auth.sessions s join auth.mfa_factors f on f.id = s.factor_id and f.user_id = s.user_id
        where s.user_id = auth.uid() and s.id::text = auth.jwt()->>'session_id'
          and s.aal = 'aal2' and f.factor_type = 'totp' and f.status = 'verified')
      then 'ready'
    when exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.factor_type = 'totp' and f.status = 'verified')
      then 'challenge'
    -- An old AAL2 token cannot restart enrollment after factor removal.
    when auth.jwt()->>'aal' = 'aal1' then 'setup'
    else 'denied'
  end);




create role maw3ady_shop_review nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_owner_result nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public, maw3ady_private to maw3ady_shop_review, maw3ady_owner_result;
-- Bind the provider caller function while parsing as the migration identity.
-- Runtime executes under the review role with only EXECUTE, no Auth schema/table access.
create function maw3ady_private.shop_review_uid() returns uuid
language sql stable security invoker set search_path = ''
return auth.uid();
revoke all on function maw3ady_private.shop_review_uid() from public,anon,authenticated,service_role;
grant execute on function auth.uid(),maw3ady_private.shop_review_uid() to maw3ady_shop_review;
grant execute on function public.admin_access_state() to maw3ady_shop_review;
do $$ begin execute format('revoke maw3ady_admin_access from %I',current_user); end $$;
grant usage on type public.admin_role, public.shop_status, public.shop_member_role, public.shop_category, public.lebanese_governorate to maw3ady_shop_review, maw3ady_owner_result;
grant select(id,user_id,role,is_active) on public.admin_users to maw3ady_shop_review;
create policy shop_review_admin_self on public.admin_users for select to maw3ady_shop_review using (user_id = (select maw3ady_private.shop_review_uid()));

create function maw3ady_private.shop_review_actor() returns uuid
language sql stable security invoker set search_path = '' as $$
  select a.id from public.admin_users a where a.user_id = maw3ady_private.shop_review_uid() and a.is_active and a.role = 'owner'
    and public.admin_access_state() = 'ready';
$$;

-- Reuse the existing verified-owner identity helper under its existing narrow
-- owner. The new projection role receives no Auth table privileges.
create function maw3ady_private.owner_application_actor() returns uuid
language sql stable security definer set search_path = ''
begin atomic
  select maw3ady_private.verified_shop_actor();
end;

grant select(id,shop_id,user_id,role,accepted_at,is_active) on public.shop_members to maw3ady_shop_review, maw3ady_owner_result;
grant update(id) on public.shop_members to maw3ady_shop_review;
create policy review_member_read on public.shop_members for select to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null);
create policy review_member_lock on public.shop_members for update to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null) with check (maw3ady_private.shop_review_actor() is not null);
create policy result_member_read on public.shop_members for select to maw3ady_owner_result using (user_id = maw3ady_private.owner_application_actor() and role = 'owner' and is_active and accepted_at is not null);

grant select(id,name,slug,description,city_id,catalog_version,city_slug,city,region,neighborhood_id,neighborhood,address_line,country,phone,email,timezone,status,deleted_at,submitted_by,created_at,updated_at)
  on public.shops to maw3ady_shop_review;
grant select(id,name,slug,description,city_slug,city,region,neighborhood,address_line,phone,email,status,deleted_at,created_at)
  on public.shops to maw3ady_owner_result;
grant update(status,rejected_reason,approved_at,approved_by,updated_at) on public.shops to maw3ady_shop_review;
create policy review_shop_read on public.shops for select to maw3ady_shop_review using (
  maw3ady_private.shop_review_actor() is not null and deleted_at is null and status in ('pending','active','rejected')
  and submitted_by <> maw3ady_private.shop_review_uid() and not exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.shop_review_uid())
);
create policy review_shop_decide on public.shops for update to maw3ady_shop_review using (
  deleted_at is null and status in ('pending','active','rejected') and submitted_by <> maw3ady_private.shop_review_uid()
  and not exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.shop_review_uid())
) with check (
  deleted_at is null and status in ('active','rejected') and submitted_by <> maw3ady_private.shop_review_uid()
  and not exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.shop_review_uid())
);
create policy result_shop_read on public.shops for select to maw3ady_owner_result using (
  deleted_at is null and status in ('pending','active','rejected')
  and exists(select 1 from public.shop_members m where m.shop_id = shops.id and m.user_id = maw3ady_private.owner_application_actor())
);
grant select(shop_id,category) on public.shop_categories to maw3ady_shop_review, maw3ady_owner_result;
grant select(shop_id,trial_started_at,trial_ends_at) on public.subscriptions to maw3ady_shop_review, maw3ady_owner_result;
create policy review_category_read on public.shop_categories for select to maw3ady_shop_review, maw3ady_owner_result using (exists(select 1 from public.shops s where s.id = shop_id));
create policy review_trial_read on public.subscriptions for select to maw3ady_shop_review, maw3ady_owner_result using (exists(select 1 from public.shops s where s.id = shop_id));
grant select(id,active) on public.geography_catalog_versions to maw3ady_shop_review;
grant select(id,catalog_version,display_name,governorate,city_slug,active) on public.geography_localities to maw3ady_shop_review;
grant select(id,locality_id,catalog_version,display_name,active) on public.geography_neighborhoods to maw3ady_shop_review;
create policy review_catalog_read on public.geography_catalog_versions for select to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null);
create policy review_locality_read on public.geography_localities for select to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null);
create policy review_neighborhood_read on public.geography_neighborhoods for select to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null);
grant select(actor_id), update(actor_id) on maw3ady_private.shop_submission_actors to maw3ady_shop_review;
create policy review_actor_lock on maw3ady_private.shop_submission_actors to maw3ady_shop_review using (maw3ady_private.shop_review_actor() is not null) with check (false);
grant select on maw3ady_private.shop_application_decisions to maw3ady_shop_review;
grant select(shop_id,outcome,decided_at,rejection_reason) on maw3ady_private.shop_application_decisions to maw3ady_owner_result;
grant insert on maw3ady_private.shop_application_decisions to maw3ady_shop_review;
-- Own key conflicts remain detectable when an older target is now invisible.
-- The command authorizes the requested target before this lookup; no old fields escape.
create policy review_receipt_read on maw3ady_private.shop_application_decisions for select to maw3ady_shop_review using (actor_user_id = maw3ady_private.shop_review_uid() or exists(select 1 from public.shops s where s.id = shop_id));
create policy result_receipt_read on maw3ady_private.shop_application_decisions for select to maw3ady_owner_result using (exists(select 1 from public.shops s where s.id = shop_id));
create policy review_receipt_insert on maw3ady_private.shop_application_decisions for insert to maw3ady_shop_review with check (actor_user_id = maw3ady_private.shop_review_uid() and actor_role = 'owner');
grant insert(actor_user_id,actor_admin_id,actor_type,action,entity_type,entity_id,details,created_at) on public.audit_log to maw3ady_shop_review;
create policy review_audit_insert on public.audit_log for insert to maw3ady_shop_review with check (
  actor_user_id = maw3ady_private.shop_review_uid() and actor_admin_id is not null and actor_type = 'admin'
  and action in ('shop.application_approved','shop.application_rejected') and entity_type = 'shop'
);
grant execute on function maw3ady_private.normalize_shop_application_v1(jsonb), maw3ady_private.valid_shop_slug(text) to maw3ady_shop_review;

-- Explicit projection and canonical review facts. This helper is never a client
-- RPC. RLS excludes conflicted targets before any fields are assembled.
create function maw3ady_private.shop_review_snapshot(target uuid) returns jsonb
language plpgsql stable security invoker set search_path = '' set timezone = 'UTC' as $$
declare s record; member_facts jsonb; geo jsonb; fields jsonb; blocks text[] := '{}'; token text; decision_data jsonb;
begin
  select id,name,slug,description,city_id,catalog_version,city_slug,city,region,neighborhood_id,neighborhood,address_line,country,phone,email,timezone,status,deleted_at,submitted_by,created_at,updated_at
    into s from public.shops where id = target;
  if not found then return null; end if;
  select jsonb_build_object('id',m.id,'role',m.role,'active',m.is_active,'accepted_at',m.accepted_at)
    into member_facts from public.shop_members m where m.shop_id = target and m.user_id = s.submitted_by;
  if not coalesce((member_facts->>'active')::boolean and member_facts->>'role' = 'owner' and member_facts->>'accepted_at' is not null,false) then
    blocks := array_append(blocks,'owner_unavailable');
  end if;
  select jsonb_build_object('version',v.id,'version_active',v.active,'locality',l.id,'locality_active',l.active,
    'catalog_version',l.catalog_version,'name',l.display_name,'city_slug',l.city_slug,'governorate',l.governorate,
    'neighborhood',n.id,'neighborhood_active',n.active,'parent',n.locality_id,'neighborhood_version',n.catalog_version,'neighborhood_name',n.display_name)
    into geo from public.geography_localities l join public.geography_catalog_versions v on v.id=l.catalog_version
    left join public.geography_neighborhoods n on n.id=s.neighborhood_id where l.id=s.city_id;
  if not coalesce((geo->>'version_active')::boolean and (geo->>'locality_active')::boolean
    and geo->>'catalog_version'=s.catalog_version and geo->>'city_slug'=s.city_slug and geo->>'governorate'=s.region::text
    and (s.neighborhood_id is null or ((geo->>'neighborhood_active')::boolean and (geo->>'parent')::uuid=s.city_id and geo->>'neighborhood_version'=s.catalog_version)),false) then
    blocks := array_append(blocks,'geography_unavailable');
  end if;
  select jsonb_build_object('shop_id',s.id,'name',s.name,'description',s.description,'status',s.status,'created_at',s.created_at,'updated_at',s.updated_at,
    'slug',s.slug,'city_id',s.city_id,'catalog_version',s.catalog_version,'city_slug',s.city_slug,'city',s.city,'region',s.region,
    'neighborhood_id',s.neighborhood_id,'neighborhood',s.neighborhood,'address_line',s.address_line,'country',s.country,'timezone',s.timezone,'phone',s.phone,'email',s.email,
    'categories',coalesce((select jsonb_agg(c.category order by c.category::text collate "C") from public.shop_categories c where c.shop_id=target),'[]'::jsonb),
    'trial_started_at',sub.trial_started_at,'trial_ends_at',sub.trial_ends_at)
    into fields from (values(1)) singleton(x) left join public.subscriptions sub on sub.shop_id=target;
  begin
    perform maw3ady_private.normalize_shop_application_v1(jsonb_build_object('name',s.name,'slug',s.slug,'description',s.description,
      'categories',fields->'categories','city_id',s.city_id,'neighborhood_id',s.neighborhood_id,'address_line',s.address_line,'phone',s.phone,'email',s.email));
  exception when sqlstate 'PT400' then blocks:=array_append(blocks,'invalid_application_snapshot');
  end;
  if not coalesce((fields->>'trial_started_at')::timestamptz=s.created_at and
    (fields->>'trial_ends_at')::timestamptz=(fields->>'trial_started_at')::timestamptz+interval '720 hours',false) then
    blocks:=array_append(blocks,'invalid_trial_snapshot');
  end if;
  token := 'v1:' || encode(sha256(convert_to(jsonb_build_object('version',1,'fields',fields,'submitter',s.submitted_by,
    'deleted_at',s.deleted_at,'owner',member_facts,'geography',geo)::text,'UTF8')),'hex');
  select jsonb_build_object('outcome',d.outcome,'decided_at',d.decided_at,'rejection_reason',d.rejection_reason)
    into decision_data from maw3ady_private.shop_application_decisions d where d.shop_id=target and d.outcome=s.status;
  if s.status <> 'pending' and decision_data is null then return null; end if;
  return fields || jsonb_build_object('review_token',case when s.status='pending' then token else null end,
    'approval_blockers',case when s.status='pending' then (select coalesce(jsonb_agg(b order by b collate "C"),'[]'::jsonb) from unnest(blocks) b) else '[]'::jsonb end,
    'decision',decision_data,'trial_remaining_days',case when fields->>'trial_ends_at' is null then null else greatest(0,ceil(extract(epoch from ((fields->>'trial_ends_at')::timestamptz-statement_timestamp()))/86400)::integer) end);
end;
$$;

create function public.admin_shop_application_queue(cursor jsonb default null, page_size integer default 25) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare cursor_time timestamptz; cursor_id uuid; result jsonb; last_row jsonb;
begin
  if maw3ady_private.shop_review_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if page_size is null or page_size not between 1 and 50 then raise sqlstate 'PT400' using message='invalid_review_request'; end if;
  if cursor is not null and cursor <> 'null'::jsonb then
    if jsonb_typeof(cursor)<>'object' or not cursor ?& array['created_at','shop_id'] or
      exists(select 1 from jsonb_object_keys(cursor) k where k<>all(array['created_at','shop_id'])) or
      jsonb_typeof(cursor->'created_at')<>'string' or jsonb_typeof(cursor->'shop_id')<>'string' or
      (cursor->>'created_at') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.[0-9]+)?(Z|[+-]\d{2}:\d{2})$' or
      (cursor->>'shop_id') !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then
      raise sqlstate 'PT400' using message='invalid_review_request';
    end if;
    begin cursor_time:=(cursor->>'created_at')::timestamptz; cursor_id:=(cursor->>'shop_id')::uuid;
    exception when invalid_datetime_format or datetime_field_overflow then raise sqlstate 'PT400' using message='invalid_review_request'; end;
  end if;
  select coalesce(jsonb_agg(q.item order by q.created_at,q.id),'[]'::jsonb) into result from (
    select s.created_at,s.id,jsonb_build_object('shop_id',s.id,'name',s.name,'status',s.status,'created_at',s.created_at,'city',s.city,'region',s.region,'neighborhood',s.neighborhood,'city_slug',s.city_slug,'slug',s.slug,
      'categories',coalesce((select jsonb_agg(c.category order by c.category::text collate "C") from public.shop_categories c where c.shop_id=s.id),'[]'::jsonb)) item
    from public.shops s where s.status='pending' and (cursor_time is null or (s.created_at,s.id)>(cursor_time,cursor_id))
    order by s.created_at,s.id limit page_size+1
  ) q;
  if jsonb_array_length(result)>page_size then
    result:=result-(jsonb_array_length(result)-1); last_row:=result->(page_size-1);
  end if;
  return jsonb_build_object('items',result,'next_cursor',case when last_row is null then null else jsonb_build_object('created_at',last_row->'created_at','shop_id',last_row->'shop_id') end);
end;
$$;

create function public.admin_shop_application_detail(shop_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
declare result jsonb;
begin
  if maw3ady_private.shop_review_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if shop_id is null then raise sqlstate 'PT400' using message='invalid_review_request'; end if;
  result:=maw3ady_private.shop_review_snapshot(shop_id);
  if result is null then raise sqlstate 'PT404' using message='application_unavailable'; end if;
  return result;
end;
$$;

create function public.decide_shop_application(request_id uuid, shop_id uuid, expected_review_token text, decision text, rejection_reason text) returns jsonb
language plpgsql volatile security definer set search_path = '' set timezone = 'UTC' set lock_timeout = '5s' as $$
declare actor uuid:=maw3ady_private.shop_review_uid(); admin_id uuid; submitter uuid; snapshot jsonb; old_receipt record; fingerprint text;
  outcome public.shop_status; decided timestamptz; receipt_id uuid:=gen_random_uuid(); reason text; affected integer;
begin
  if maw3ady_private.shop_review_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  if request_id is null or shop_id is null or expected_review_token is null or expected_review_token !~ '^v1:[a-f0-9]{64}$'
    or decision is null or decision not in ('approve','reject') then raise sqlstate 'PT400' using message='invalid_review_request'; end if;
  reason:=btrim(rejection_reason);
  if (decision='approve' and rejection_reason is not null) or (decision='reject' and
    (reason is null or length(reason) not between 10 and 500 or reason ~ '[[:cntrl:]]')) then raise sqlstate 'PT400' using message='invalid_review_request'; end if;
  fingerprint:=encode(sha256(convert_to(jsonb_build_object('shop_id',shop_id,'expected_review_token',expected_review_token,'decision',decision,'rejection_reason',reason)::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady:shop-review:'||actor::text||':'||request_id::text,0));
  select s.submitted_by into submitter from public.shops s where s.id=shop_id;
  if not found then raise sqlstate 'PT404' using message='application_unavailable'; end if;
  perform 1 from maw3ady_private.shop_submission_actors a where a.actor_id=submitter for update;
  if not found then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  perform 1 from public.shops s where s.id=shop_id for update;
  -- Do not trust FOUND after a wait: revocation may have changed the RLS result.
  perform m.id from public.shop_members m where m.shop_id=decide_shop_application.shop_id order by m.id for update;

  -- Authorization point: a NEW SPI SELECT after every lock wait, under READ
  -- COMMITTED. Both helper and projection share this statement's fresh snapshot.
  select maw3ady_private.shop_review_actor(), maw3ady_private.shop_review_snapshot(shop_id) into admin_id,snapshot;
  if admin_id is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  if snapshot is null then raise sqlstate 'PT404' using message='application_unavailable'; end if;
  select d.shop_id,d.payload_hash,d.outcome,d.decided_at,d.rejection_reason into old_receipt
    from maw3ady_private.shop_application_decisions d where d.actor_user_id=actor and d.request_id=decide_shop_application.request_id;
  if found then
    if old_receipt.payload_hash<>fingerprint then raise sqlstate 'PT409' using message='decision_key_reused'; end if;
    if snapshot->>'status'<>old_receipt.outcome::text then raise sqlstate 'PT404' using message='application_unavailable'; end if;
    return jsonb_build_object('shop_id',old_receipt.shop_id,'status',old_receipt.outcome,'decided_at',old_receipt.decided_at,'rejection_reason',old_receipt.rejection_reason,'replayed',true);
  end if;
  if snapshot->>'status'<>'pending' then raise sqlstate 'PT409' using message='application_already_decided'; end if;
  if snapshot->>'review_token'<>expected_review_token then raise sqlstate 'PT409' using message='application_changed'; end if;
  if decision='approve' and jsonb_array_length(snapshot->'approval_blockers')<>0 then raise sqlstate 'PT409' using message='application_not_eligible'; end if;
  outcome:=case when decision='approve' then 'active'::public.shop_status else 'rejected'::public.shop_status end;
  decided:=clock_timestamp();
  update public.shops s set status=outcome,rejected_reason=reason,approved_at=case when outcome='active' then decided else null end,
    approved_by=case when outcome='active' then admin_id else null end,updated_at=decided where s.id=shop_id and s.status='pending';
  get diagnostics affected=row_count;
  if affected<>1 then raise sqlstate 'PT403' using message='not_authorized'; end if;
  insert into maw3ady_private.shop_application_decisions(id,shop_id,actor_user_id,actor_admin_id,actor_role,request_id,payload_hash,review_token,outcome,rejection_reason,decided_at)
    values(receipt_id,shop_id,actor,admin_id,'owner',request_id,fingerprint,expected_review_token,outcome,reason,decided);
  insert into public.audit_log(actor_user_id,actor_admin_id,actor_type,action,entity_type,entity_id,details,created_at)
    values(actor,admin_id,'admin',case when outcome='active' then 'shop.application_approved' else 'shop.application_rejected' end,'shop',shop_id,
      jsonb_build_object('decision_id',receipt_id,'request_id',request_id,'status_before','pending','status_after',outcome,'review_token',expected_review_token),decided);
  return jsonb_build_object('shop_id',shop_id,'status',outcome,'decided_at',decided,'rejection_reason',reason,'replayed',false);
exception when sqlstate 'PT400' or sqlstate 'PT403' or sqlstate 'PT404' or sqlstate 'PT409' then raise;
  when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
  when others then
  raise sqlstate 'PT503' using message='temporarily_unavailable';
end;
$$;

create function public.owner_shop_applications() returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC' as $$
begin
  if maw3ady_private.owner_application_actor() is null then raise sqlstate 'PT403' using message='not_authorized'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('shop_id',s.id,'name',s.name,'slug',s.slug,'city_slug',s.city_slug,
    'description',s.description,'city',s.city,'region',s.region,'neighborhood',s.neighborhood,'address_line',s.address_line,'phone',s.phone,'email',s.email,
    'status',s.status,'created_at',s.created_at,'categories',coalesce((select jsonb_agg(c.category order by c.category::text collate "C") from public.shop_categories c where c.shop_id=s.id),'[]'::jsonb),
    'trial_started_at',sub.trial_started_at,'trial_ends_at',sub.trial_ends_at,'trial_remaining_days',case when sub.trial_ends_at is null then null else greatest(0,ceil(extract(epoch from (sub.trial_ends_at-statement_timestamp()))/86400)::integer) end,
    'decision',case when s.status='pending' then null else jsonb_build_object('outcome',d.outcome,'decided_at',d.decided_at,'rejection_reason',d.rejection_reason) end)
    order by s.created_at desc,s.id) from public.shops s left join public.subscriptions sub on sub.shop_id=s.id
    left join maw3ady_private.shop_application_decisions d on d.shop_id=s.id and d.outcome=s.status
    where s.status='pending' or d.shop_id is not null),'[]'::jsonb);
end;
$$;

revoke all on function maw3ady_private.shop_review_actor(), maw3ady_private.shop_review_snapshot(uuid), maw3ady_private.owner_application_actor(),
  public.admin_shop_application_queue(jsonb,integer), public.admin_shop_application_detail(uuid), public.decide_shop_application(uuid,uuid,text,text,text), public.owner_shop_applications()
  from public, anon, authenticated, service_role;
grant execute on function maw3ady_private.shop_review_actor(), maw3ady_private.shop_review_snapshot(uuid) to maw3ady_shop_review;
grant execute on function maw3ady_private.owner_application_actor() to maw3ady_owner_result;
grant execute on function public.admin_shop_application_queue(jsonb,integer), public.admin_shop_application_detail(uuid), public.decide_shop_application(uuid,uuid,text,text,text), public.owner_shop_applications() to authenticated;

-- Temporary explicit-role ownership transfer, preserving the ISS-020 workaround.
do $$ begin
  execute format('grant maw3ady_shop_review, maw3ady_owner_result, maw3ady_shop_command to %I with inherit false, set true',current_user);
end $$;
grant create on schema public,maw3ady_private to maw3ady_shop_review,maw3ady_owner_result,maw3ady_shop_command;
alter function maw3ady_private.shop_review_uid() owner to maw3ady_shop_review;
alter function maw3ady_private.shop_review_actor() owner to maw3ady_shop_review;
alter function maw3ady_private.shop_review_snapshot(uuid) owner to maw3ady_shop_review;
alter function public.admin_shop_application_queue(jsonb,integer) owner to maw3ady_shop_review;
alter function public.admin_shop_application_detail(uuid) owner to maw3ady_shop_review;
alter function public.decide_shop_application(uuid,uuid,text,text,text) owner to maw3ady_shop_review;
alter function maw3ady_private.owner_application_actor() owner to maw3ady_shop_command;
alter function public.owner_shop_applications() owner to maw3ady_owner_result;
revoke create on schema public,maw3ady_private from maw3ady_shop_review,maw3ady_owner_result,maw3ady_shop_command;
do $$ begin execute format('revoke maw3ady_shop_review, maw3ady_owner_result, maw3ady_shop_command from %I',current_user); end $$;
notify pgrst, 'reload schema';
commit;
