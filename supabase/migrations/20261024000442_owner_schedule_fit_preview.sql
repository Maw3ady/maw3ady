begin;

-- Read-only capability, independent of every configuration command role.
do $$ begin execute format('grant maw3ady_service_identity,maw3ady_hours_read,maw3ady_hours_command,maw3ady_staff_schedule_command to %I with inherit true,set true',current_user); end $$;
create role maw3ady_preview_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public,maw3ady_private to maw3ady_preview_read;
grant usage on type public.shop_status,public.shop_member_role to maw3ady_preview_read;
grant execute on function maw3ady_private.service_uid(),maw3ady_private.hours_default_week(),maw3ady_private.hours_days(jsonb),maw3ady_private.staff_schedule_days(jsonb) to maw3ady_preview_read;

-- The established identity predicate, with ONE caller-statement clock. No Auth
-- locks/writes and no volatile nested SELECT that could acquire a newer snapshot.
create function maw3ady_private.preview_actor(stamp timestamptz) returns uuid
language sql stable security definer set search_path = ''
return (select u.id from auth.users u where u.id=auth.uid()
  and u.email_confirmed_at is not null and u.deleted_at is null
  and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=stamp)
  and auth.jwt()->>'aal' in ('aal1','aal2')
  and coalesce(auth.jwt()->'amr' @> '[{"method":"password"}]'::jsonb,false)
  and not coalesce(auth.jwt()->'amr' @> '[{"method":"recovery"}]'::jsonb,false)
  and case when auth.jwt()->>'exp' ~ '^[0-9]{1,12}$' then (auth.jwt()->>'exp')::numeric>extract(epoch from stamp) else false end
  and exists(select 1 from auth.sessions s where s.user_id=u.id and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>stamp)));
revoke all on function maw3ady_private.preview_actor(timestamptz) from public,anon,authenticated,service_role;
grant execute on function maw3ady_private.preview_actor(timestamptz) to maw3ady_preview_read;
grant create on schema maw3ady_private to maw3ady_service_identity;
alter function maw3ady_private.preview_actor(timestamptz) owner to maw3ady_service_identity;
revoke create on schema maw3ady_private from maw3ady_service_identity;

grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_preview_read;
create policy preview_member_read on public.shop_members for select to maw3ady_preview_read
using(user_id=maw3ady_private.service_uid() and role='owner' and is_active and accepted_at is not null);
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_preview_read;
create policy preview_approval_read on maw3ady_private.shop_application_decisions for select to maw3ady_preview_read
using(exists(select 1 from public.shop_members m where m.shop_id=shop_application_decisions.shop_id));
grant select(id,name,timezone,status,deleted_at,approved_at,approved_by) on public.shops to maw3ady_preview_read;
create policy preview_shop_read on public.shops for select to maw3ady_preview_read using(
  status='active' and deleted_at is null and exists(select 1 from public.shop_members m where m.shop_id=shops.id)
  and exists(select 1 from maw3ady_private.shop_application_decisions d where d.shop_id=shops.id and d.outcome='active' and d.decided_at=shops.approved_at and d.actor_admin_id=shops.approved_by));
grant select(id,shop_id,name,is_active,deleted_at,duration_minutes,buffer_minutes) on public.services to maw3ady_preview_read;
grant select(id,shop_id,name,display_order,is_active,archived_at) on public.staff to maw3ady_preview_read;
grant select(shop_id,staff_id,service_id) on public.staff_services to maw3ady_preview_read;
grant select(shop_id,timezone,days) on public.shop_weekly_hours to maw3ady_preview_read;
grant select(shop_id,staff_id,timezone,days) on public.staff_weekly_hours to maw3ady_preview_read;
grant select(shop_id,starts_at,ends_at,cancelled_at) on public.shop_closures to maw3ady_preview_read;
grant select(shop_id,staff_id,starts_at,ends_at,cancelled_at) on public.staff_time_off to maw3ady_preview_read;
do $$ declare relation text; begin
  foreach relation in array array['services','staff','staff_services','shop_weekly_hours','staff_weekly_hours','shop_closures','staff_time_off'] loop
    execute format('create policy preview_read on public.%I for select to maw3ady_preview_read using(exists(select 1 from public.shops s where s.id=shop_id))',relation);
  end loop;
end $$;

-- Overlap, not start containment. Built-in range GiST needs no new extension.
create index shop_closures_preview_overlap on public.shop_closures using gist(tstzrange(starts_at,ends_at,'[)')) where cancelled_at is null;
create index staff_time_off_preview_overlap on public.staff_time_off using gist(tstzrange(starts_at,ends_at,'[)')) where cancelled_at is null;

create function maw3ady_private.preview_iso(value timestamptz) returns text
language sql immutable strict set search_path = ''
return to_char(date_trunc('milliseconds',value) at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');

-- Enumerate real minutes, then take the inverse image of BOTH local dates. This
-- retains separate fold occurrences and never bridges excluded wall minutes.
create function maw3ady_private.preview_calendar(day date)
returns table(instant timestamptz,local_day date,weekday integer,wall_minute integer,wall text)
language sql stable set search_path = '' set timezone = 'UTC' as $$
  select t,(t at time zone 'Asia/Beirut')::date,extract(dow from t at time zone 'Asia/Beirut')::integer,
    extract(hour from t at time zone 'Asia/Beirut')::integer*60+extract(minute from t at time zone 'Asia/Beirut')::integer,
    to_char(t at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI')||
    case when extract(epoch from ((t at time zone 'Asia/Beirut')-(t at time zone 'UTC')))<0 then '-' else '+' end||
    to_char(abs(extract(epoch from ((t at time zone 'Asia/Beirut')-(t at time zone 'UTC'))))/3600,'FM00')||':'||
    to_char(mod(abs(extract(epoch from ((t at time zone 'Asia/Beirut')-(t at time zone 'UTC'))))/60,60),'FM00')
  from generate_series((day::timestamp at time zone 'UTC')-interval '18 hours',
    (day::timestamp at time zone 'UTC')+interval '66 hours'-interval '1 minute',interval '1 minute') t
  where (t at time zone 'Asia/Beirut')::date between day and day+1 order by t;
$$;
create function maw3ady_private.preview_week(days jsonb,times timestamptz[],weekdays integer[],minutes integer[]) returns tstzmultirange
language sql immutable set search_path = '' as $$
  select coalesce(range_agg(tstzrange(t,t+interval '1 minute','[)')),'{}'::tstzmultirange)
  from unnest(times,weekdays,minutes) x(t,d,m)
  where exists(select 1 from jsonb_array_elements(days->d->'intervals') i
    where m >= substring(i->>'start',1,2)::integer*60+substring(i->>'start',4,2)::integer
      and m < substring(i->>'end',1,2)::integer*60+substring(i->>'end',4,2)::integer);
$$;
create function maw3ady_private.preview_exceptions(value jsonb) returns tstzmultirange
language sql stable set search_path = '' as $$
  select coalesce(range_agg(tstzrange((v->>'starts_at')::timestamptz,(v->>'ends_at')::timestamptz,'[)')),'{}'::tstzmultirange)
  from jsonb_array_elements(value) v;
$$;

-- Private pure calculation seam: no table access, ordinary-client EXECUTE denied.
-- The explicit clock permits independent mathematical fixtures, never a public
-- clock override. Production passes only its one sampled statement timestamp.
create function maw3ady_private.preview_fit(day date,stamp timestamptz,duration integer,buffer integer,
  shop_week jsonb,people jsonb,closures jsonb,calendar_proof text) returns jsonb
language plpgsql stable set search_path = '' set timezone = 'UTC' as $$
declare times timestamptz[]; weekdays integer[]; minutes integer[]; starts timestamptz[]; proof text;
  shop_set tstzmultirange; working tstzmultirange; person jsonb; candidates jsonb:='[]'; witnesses jsonb:='[]';
  staff_rows jsonb:='[]'; qualifying jsonb; stamp_start timestamptz; ends timestamptz; fits jsonb:='[]';
  candidate_count integer; exception_count integer;
begin
  if day is null or day<date '2000-01-01' or day>=date '2099-12-31' or stamp is null
    or duration is null or duration not between 5 and 720 or buffer is null or buffer not between 0 and 60 then
    raise sqlstate 'PT503' using message='preview_unavailable'; end if;
  if jsonb_typeof(people)<>'array' or jsonb_typeof(closures)<>'array' then raise sqlstate 'PT503' using message='preview_unavailable'; end if;
  if jsonb_array_length(people)>50 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  exception_count:=jsonb_array_length(closures);
  for person in select v from jsonb_array_elements(people) v loop
    exception_count:=exception_count+jsonb_array_length(person->'time_off');
  end loop;
  if exception_count>1000 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  select array_agg(instant order by instant),array_agg(weekday order by instant),array_agg(wall_minute order by instant),
    array_agg(instant order by instant) filter(where local_day=day and wall_minute%15=0),
    encode(sha256(convert_to(string_agg((extract(epoch from instant)/60)::bigint::text||':'||wall,E'\n' order by instant),'UTF8')),'hex')
    into times,weekdays,minutes,starts,proof from maw3ady_private.preview_calendar(day);
  if proof is null or proof is distinct from calendar_proof or cardinality(times) not between 2760 and 3000 then
    raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  candidate_count:=cardinality(starts);
  if candidate_count>100 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  if candidate_count is null or candidate_count<1 then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  begin
    if shop_week<>maw3ady_private.hours_days(shop_week) then raise exception 'invalid'; end if;
    for person in select v from jsonb_array_elements(people) v loop
      if person->'days'<>maw3ady_private.staff_schedule_days(person->'days') then raise exception 'invalid'; end if;
    end loop;
  exception when others then raise sqlstate 'PT503' using message='preview_unavailable'; end;
  shop_set:=maw3ady_private.preview_week(shop_week,times,weekdays,minutes)-maw3ady_private.preview_exceptions(closures);
  for person in select v from jsonb_array_elements(people) v order by (v->>'display_order')::integer,(v->>'staff_id')::uuid loop
    working:=(shop_set*maw3ady_private.preview_week(person->'days',times,weekdays,minutes))-maw3ady_private.preview_exceptions(person->'time_off');
    qualifying:='[]';
    foreach stamp_start in array starts loop
      ends:=stamp_start+make_interval(mins=>duration+buffer);
      if stamp_start>stamp and tstzrange(stamp_start,ends,'[)') <@ working then
        qualifying:=qualifying||jsonb_build_array(maw3ady_private.preview_iso(stamp_start));
      end if;
    end loop;
    if jsonb_array_length(qualifying)>0 then
      staff_rows:=staff_rows||jsonb_build_array(jsonb_build_object('staff_id',person->'staff_id','name',person->'name'));
      fits:=fits||jsonb_build_array(jsonb_build_object('staff_id',person->'staff_id','starts',qualifying));
    end if;
  end loop;
  foreach stamp_start in array starts loop
    select coalesce(jsonb_agg(p->'staff_id' order by n),'[]') into witnesses
      from jsonb_array_elements(fits) with ordinality x(p,n) where p->'starts' ? maw3ady_private.preview_iso(stamp_start);
    if jsonb_array_length(witnesses)>0 then
      candidates:=candidates||jsonb_build_array(jsonb_build_object('starts_at',maw3ady_private.preview_iso(stamp_start),
        'service_ends_at',maw3ady_private.preview_iso(stamp_start+make_interval(mins=>duration)),
        'required_ends_at',maw3ady_private.preview_iso(stamp_start+make_interval(mins=>duration+buffer)),
        'qualifying_staff_ids',witnesses));
    end if;
  end loop;
  return jsonb_build_object('staff',staff_rows,'candidates',candidates);
exception when invalid_parameter_value then raise sqlstate 'PT503' using message='timezone_unavailable';
end $$;

-- An unnamed json argument preserves the raw body's whitespace for the byte
-- limit. The timezone digest is transport metadata, never a logical policy field.
create function public.owner_schedule_fit(json) returns jsonb
language plpgsql stable security definer set search_path = '' set timezone = 'UTC'
set statement_timeout = '5s' set default_transaction_isolation = 'read committed' as $$
declare input jsonb; calendar_proof text; stamp timestamptz:=statement_timestamp(); actor uuid; target uuid; item uuid; selected uuid; day date;
  shop record; service record; ids uuid[]; person record; week jsonb; people jsonb:='[]';
  closures jsonb; time_off jsonb; shop_week jsonb; result jsonb; range_start timestamptz; range_end timestamptz;
  exception_count integer; week_zone text; remaining integer; error_state text; error_code text; error_status integer;
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='preview_unavailable'; end if;
  if octet_length($1::text)>1024 then raise sqlstate 'PT413' using message='request_too_large'; end if;
  input:=$1::jsonb;
  calendar_proof:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-maw3ady-calendar';
  if input is null then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if jsonb_typeof(input)<>'object' or not input ?& array['shop_id','service_id','staff_id','local_date']
    or (select count(*) from jsonb_object_keys(input))<>4 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if jsonb_typeof(input->'shop_id')<>'string' or jsonb_typeof(input->'service_id')<>'string'
    or jsonb_typeof(input->'staff_id') not in ('string','null') or jsonb_typeof(input->'local_date')<>'string'
    or input->>'shop_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or input->>'service_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or (input->>'staff_id' is not null and input->>'staff_id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
    or input->>'local_date' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise sqlstate 'PT400' using message='invalid_request'; end if;
  target:=(input->>'shop_id')::uuid; item:=(input->>'service_id')::uuid; selected:=(input->>'staff_id')::uuid;
  begin day:=(input->>'local_date')::date;
  exception when others then raise sqlstate 'PT400' using message='invalid_request'; end;
  actor:=maw3ady_private.preview_actor(stamp);
  if actor is null then raise sqlstate 'PT401' using message='authentication_required'; end if;
  select id,name,timezone into shop from public.shops where id=target;
  if not found then raise sqlstate 'PT403' using message='preview_denied'; end if;
  select id,name,duration_minutes,buffer_minutes into service from public.services where id=item and shop_id=target and is_active and deleted_at is null;
  if not found then raise sqlstate 'PT404' using message='selection_unavailable'; end if;
  if shop.timezone<>'Asia/Beirut' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  if calendar_proof is null or calendar_proof !~ '^[a-f0-9]{64}$' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  if day>date '2099-12-30' or day<(stamp at time zone 'Asia/Beirut')::date or day>(stamp at time zone 'Asia/Beirut')::date+30 then
    raise sqlstate 'PT400' using message='invalid_request'; end if;
  select coalesce(array_agg(id),'{}'::uuid[]) into ids from (
    select s.id from public.staff s join public.staff_services a on a.staff_id=s.id and a.shop_id=s.shop_id
    where s.shop_id=target and a.service_id=item and s.is_active and s.archived_at is null and (selected is null or s.id=selected) limit 51
  ) eligible;
  if selected is not null and cardinality(ids)=0 then raise sqlstate 'PT404' using message='selection_unavailable'; end if;
  if cardinality(ids)>50 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  select min(instant) filter(where local_day=day),min(instant) filter(where local_day=day+1)+interval '780 minutes'
    into range_start,range_end from maw3ady_private.preview_calendar(day);
  if range_start is null or range_end is null then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('starts_at',c.starts_at,'ends_at',c.ends_at)),'[]') into closures from (
    select starts_at,ends_at from public.shop_closures where cardinality(ids)>0 and shop_id=target and cancelled_at is null
      and tstzrange(starts_at,ends_at,'[)') && tstzrange(range_start,range_end,'[)') limit 1001
  ) c;
  exception_count:=jsonb_array_length(closures);
  if exception_count>1000 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  remaining:=1001-exception_count;
  select coalesce(jsonb_agg(jsonb_build_object('staff_id',t.staff_id,'starts_at',t.starts_at,'ends_at',t.ends_at)),'[]') into time_off from (
    select staff_id,starts_at,ends_at from public.staff_time_off where shop_id=target and staff_id=any(ids) and cancelled_at is null
      and tstzrange(starts_at,ends_at,'[)') && tstzrange(range_start,range_end,'[)') limit remaining
  ) t;
  if exception_count+jsonb_array_length(time_off)>1000 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  select days,timezone into shop_week,week_zone from public.shop_weekly_hours where shop_id=target;
  if not found then shop_week:=maw3ady_private.hours_default_week();
  elsif week_zone<>'Asia/Beirut' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  for person in select id,name,display_order from public.staff where shop_id=target and id=any(ids) order by display_order,id loop
    select days,timezone into week,week_zone from public.staff_weekly_hours where shop_id=target and staff_id=person.id;
    if not found then week:=maw3ady_private.hours_default_week();
    elsif week_zone<>'Asia/Beirut' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
    people:=people||jsonb_build_array(jsonb_build_object('staff_id',person.id,'name',person.name,'display_order',person.display_order,'days',week,
      'time_off',coalesce((select jsonb_agg(v-'staff_id') from jsonb_array_elements(time_off) v where v->>'staff_id'=person.id::text),'[]')));
  end loop;
  result:=maw3ady_private.preview_fit(day,stamp,service.duration_minutes,service.buffer_minutes,shop_week,people,closures,calendar_proof)
    ||jsonb_build_object('kind','schedule_fit_preview','evaluated_at',maw3ady_private.preview_iso(stamp),'timezone','Asia/Beirut',
      'shop',jsonb_build_object('shop_id',shop.id,'name',shop.name),
      'service',jsonb_build_object('service_id',service.id,'name',service.name,'duration_minutes',service.duration_minutes,'buffer_minutes',service.buffer_minutes),
      'query',jsonb_build_object('local_date',input->'local_date','staff_id',input->'staff_id'),
      'rules',jsonb_build_object('slot_interval_minutes',15,'lead_time_minutes',0,'horizon_days',30),
      'coverage',jsonb_build_object('appointments','not_evaluated','resources','not_evaluated','addons','not_supported','booking_eligibility','not_evaluated'),'complete',true);
  if octet_length(result::text)>1048576 then raise sqlstate 'PT422' using message='preview_limit_exceeded'; end if;
  return result;
exception when query_canceled or others then
  get stacked diagnostics error_state=returned_sqlstate,error_code=message_text;
  error_status:=case when error_state in ('PT400','PT401','PT403','PT404','PT413','PT422','PT503')
    and error_code in ('invalid_request','authentication_required','preview_denied','selection_unavailable','request_too_large','preview_limit_exceeded','timezone_unavailable','preview_unavailable')
    then substring(error_state,3)::integer else 503 end;
  if error_status=503 and error_code<>'timezone_unavailable' then error_code:='preview_unavailable'; end if;
  -- Cancelled calculation is finished. Only constant bounded response formatting
  -- remains; no retry, query, Auth lookup or work is restarted by this handler.
  perform set_config('response.status',error_status::text,true);
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  return jsonb_build_object('error',jsonb_build_object('code',error_code));
end $$;

do $$ declare f record; begin
  execute format('grant maw3ady_preview_read to %I with inherit false,set true',current_user);
  grant create on schema public,maw3ady_private to maw3ady_preview_read;
  for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where (n.nspname='maw3ady_private' and p.proname in ('preview_iso','preview_calendar','preview_week','preview_exceptions','preview_fit'))
      or (n.nspname='public' and p.proname='owner_schedule_fit') loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    if f.signature::text='owner_schedule_fit(json)' or f.signature::text='public.owner_schedule_fit(json)' then
      execute format('grant execute on function %s to authenticated',f.signature);
    end if;
    execute format('alter function %s owner to maw3ady_preview_read',f.signature);
  end loop;
  revoke create on schema public,maw3ady_private from maw3ady_preview_read;
  execute format('revoke maw3ady_preview_read,maw3ady_service_identity,maw3ady_hours_read,maw3ady_hours_command,maw3ady_staff_schedule_command from %I',current_user);
end $$;
notify pgrst,'reload schema';
commit;
