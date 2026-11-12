begin;

-- Existing helper owners are inherited only while delegating their explicit
-- EXECUTE capabilities; the migration revokes this temporary membership below.
do $$ begin execute format('grant maw3ady_preview_read,maw3ady_hours_read,maw3ady_hours_command,maw3ady_staff_schedule_command,maw3ady_booking_identity to %I with inherit true,set true',current_user); end $$;

-- Booking state is reachable only through the purpose-specific entrypoints below.
-- Every allocation belongs to an immutable revision; changing the head releases
-- the previous revision without destroying any of its historical facts.
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id),
  customer_id uuid not null references public.customers(id),
  current_revision integer not null check(current_revision>0),
  version integer not null check(version>0),
  status text not null check(status in ('pending_deposit','confirmed','cancelled','completed','no_show')),
  cancellation_reason text,
  cancellation_reason_code text check(cancellation_reason_code in ('customer','shop','deposit_expiry')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  updated_at timestamptz not null,
  unique(id,shop_id),
  check((status='cancelled')=(cancellation_reason_code is not null)),
  foreign key(shop_id,customer_id) references public.shop_customers(shop_id,customer_id) deferrable initially deferred
);
create table public.appointment_revisions (
  appointment_id uuid not null,
  shop_id uuid not null,
  revision integer not null check(revision>0),
  service_id uuid not null,
  staff_id uuid not null,
  requested_staff_id uuid,
  starts_at timestamptz not null,
  treatment_ends_at timestamptz not null,
  occupied_ends_at timestamptz not null,
  total_amount_usd numeric not null check(total_amount_usd between 0 and 10000 and total_amount_usd=trunc(total_amount_usd,2)),
  snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  customer_notes text check(customer_notes is null or maw3ady_private.service_text(customer_notes,1,1000)),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null,
  primary key(appointment_id,revision), unique(appointment_id,shop_id,revision),
  foreign key(appointment_id,shop_id) references public.appointments(id,shop_id),
  foreign key(service_id,shop_id) references public.services(id,shop_id),
  foreign key(staff_id,shop_id) references public.staff(id,shop_id),
  foreign key(requested_staff_id,shop_id) references public.staff(id,shop_id),
  check(starts_at<treatment_ends_at and treatment_ends_at<=occupied_ends_at),
  check(occupied_ends_at<=starts_at+interval '780 minutes')
);
alter table public.appointments add constraint appointments_current_revision_fk foreign key(id,current_revision)
  references public.appointment_revisions(appointment_id,revision) deferrable initially deferred;
create index appointments_customer on public.appointments(customer_id,id);
create index appointments_shop_status on public.appointments(shop_id,status,id);
create index appointment_revisions_staff_interval on public.appointment_revisions(shop_id,staff_id,starts_at,occupied_ends_at);
create index appointment_revisions_start on public.appointment_revisions(starts_at,appointment_id,revision);
create table public.appointment_addons (
  appointment_id uuid not null, shop_id uuid not null, revision integer not null,
  addon_id uuid not null, snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
  primary key(appointment_id,revision,addon_id),
  foreign key(appointment_id,shop_id,revision) references public.appointment_revisions(appointment_id,shop_id,revision),
  foreign key(addon_id,shop_id) references public.addons(id,shop_id)
);
create table public.appointment_resources (
  appointment_id uuid not null, shop_id uuid not null, revision integer not null,
  resource_id uuid not null, resource_type text not null check(resource_type in ('room','station','equipment')),
  name_snapshot text not null, resource_version integer not null check(resource_version>0),
  primary key(appointment_id,revision,resource_id),
  foreign key(appointment_id,shop_id,revision) references public.appointment_revisions(appointment_id,shop_id,revision),
  foreign key(resource_id,shop_id) references public.resources(id,shop_id)
);
create index appointment_resources_resource on public.appointment_resources(shop_id,resource_id,appointment_id,revision);
create table public.deposit_obligations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null, appointment_id uuid not null unique,
  reference text not null unique,
  current_attempt_id uuid,
  created_at timestamptz not null,
  unique(id,shop_id,appointment_id),
  foreign key(appointment_id,shop_id) references public.appointments(id,shop_id)
);
create table public.deposit_attempts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null, appointment_id uuid not null, deposit_id uuid not null,
  revision integer not null, version integer not null default 1 check(version>0),
  amount_usd numeric not null check(amount_usd>0 and amount_usd<=10000 and amount_usd=trunc(amount_usd,2)),
  payment_deadline timestamptz not null,
  payment_instructions text not null check(maw3ady_private.service_text(payment_instructions,1,2000)),
  refundable boolean not null,
  refund_cutoff_hours integer not null check(refund_cutoff_hours between 0 and 720),
  review_state text not null check(review_state in ('pending','awaiting_review','rejected','confirmed','released')),
  settlement text not null default 'none' check(settlement in ('none','held','applied','forfeited','refund_due','refunded')),
  received_amount_usd numeric not null default 0,
  current_receipt_id uuid,
  created_at timestamptz not null, updated_at timestamptz not null,
  unique(id,shop_id,appointment_id),
  foreign key(deposit_id,shop_id,appointment_id) references public.deposit_obligations(id,shop_id,appointment_id),
  foreign key(appointment_id,shop_id,revision) references public.appointment_revisions(appointment_id,shop_id,revision),
  check(received_amount_usd=0 or received_amount_usd=amount_usd),
  check((received_amount_usd=0 and settlement='none') or (received_amount_usd=amount_usd and settlement<>'none')),
  check(review_state<>'confirmed' or received_amount_usd=amount_usd)
);
alter table public.deposit_obligations add constraint deposit_current_attempt_fk
  foreign key(current_attempt_id,shop_id,appointment_id) references public.deposit_attempts(id,shop_id,appointment_id);
create index deposit_attempts_deadline on public.deposit_attempts(payment_deadline) where review_state in ('pending','awaiting_review','rejected');
create index deposit_attempts_page on public.deposit_attempts(appointment_id,revision desc,id desc);
create index deposit_attempts_unpaid_deadline on public.deposit_attempts(appointment_id,payment_deadline) where received_amount_usd=0;
create table public.appointment_history (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null, appointment_id uuid not null,
  actor_user_id uuid references auth.users(id), operation text not null,
  revision integer not null, version integer not null,
  details jsonb not null check(jsonb_typeof(details)='object'), created_at timestamptz not null,
  unique(appointment_id,version), unique(id,shop_id,appointment_id),
  foreign key(appointment_id,shop_id,revision) references public.appointment_revisions(appointment_id,shop_id,revision),
  check((actor_user_id is null)=(operation='deposit_expired'))
);
create table maw3ady_private.booking_command_receipts (
  actor_user_id uuid not null references auth.users(id), request_id uuid not null,
  shop_id uuid not null, appointment_id uuid not null,
  payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
  payload jsonb not null, result jsonb not null, created_at timestamptz not null,
  primary key(actor_user_id,request_id),
  foreign key(appointment_id,shop_id) references public.appointments(id,shop_id)
);
create table maw3ady_private.booking_audit (
  event_id uuid primary key, shop_id uuid not null, appointment_id uuid not null,
  actor_user_id uuid references auth.users(id), operation text not null, created_at timestamptz not null,
  foreign key(event_id,shop_id,appointment_id) references public.appointment_history(id,shop_id,appointment_id)
);

-- Scope predicates are isolated from the policies they evaluate. The identity
-- capability sees only the columns needed to bind a head to its real customer;
-- callers cannot execute these helpers or assume the identity role.
grant select(id,shop_id,customer_id,current_revision) on public.appointments to maw3ady_booking_identity;
grant select(shop_id,is_published) on public.shop_booking_publication to maw3ady_booking_identity;
create policy booking_scope_identity_head on public.appointments for select to maw3ady_booking_identity using(true);
create policy booking_scope_identity_publication on public.shop_booking_publication for select to maw3ady_booking_identity using(true);
create function maw3ady_private.booking_read_scope(target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return
  case when maw3ady_private.booking_shop_active(target) and maw3ady_private.booking_trial(target,stamp)
    and exists(select 1 from public.shop_booking_publication p where p.shop_id=target and p.is_published) then true
  when maw3ady_private.booking_owner(target,stamp) then true
  else exists(select 1 from public.shop_customers s join public.customers c on c.id=s.customer_id
    where s.shop_id=target and c.user_id=maw3ady_private.booking_actor(stamp)) end;
-- The calculator supplies an untrusted target hint, never a cached authority
-- result. A statement-constant RLS initplan independently validates that exact
-- shop under the same real-time predicate as the ordinary row policy. Malformed
-- or unauthorized hints deny; they cannot fall back to another tenant's scope.
create function maw3ady_private.booking_authorized_read_shop() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare hint text:=current_setting('maw3ady.booking_read_shop',true);target uuid;
begin
  if hint is null or hint !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then return null;end if;
  target:=hint::uuid;
  if maw3ady_private.booking_read_scope(target,statement_timestamp()) then return target;end if;
  return null;
end $$;
create function maw3ady_private.booking_appointment_access(item uuid,target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return exists(
  select 1 from public.appointments a join public.customers c on c.id=a.customer_id where a.id=item and a.shop_id=target
    and (c.user_id=maw3ady_private.booking_actor(stamp) or maw3ady_private.booking_owner(target,stamp)));
create function maw3ady_private.booking_revision_access(item uuid,target uuid,revision integer,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return
  maw3ady_private.booking_appointment_access(item,target,stamp) and exists(
    select 1 from public.appointments a where a.id=item and a.shop_id=target and a.current_revision=revision);
create function maw3ady_private.booking_new_customer(target uuid,customer uuid,actor uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return actor=maw3ady_private.booking_actor(stamp)
  and exists(select 1 from public.customers c where c.id=customer and c.user_id=actor)
  and maw3ady_private.booking_shop_active(target) and maw3ady_private.booking_trial(target,stamp)
  and exists(select 1 from public.shop_booking_publication p where p.shop_id=target and p.is_published)
  and maw3ady_private.booking_customer_eligible(customer,target,stamp);

do $$ declare rel text; predicate text; begin
  foreach rel in array array['public.appointments','public.appointment_revisions','public.appointment_addons','public.appointment_resources',
    'public.deposit_obligations','public.deposit_attempts','public.appointment_history','maw3ady_private.booking_command_receipts','maw3ady_private.booking_audit'] loop
    execute format('alter table %s enable row level security',rel);
    execute format('alter table %s force row level security',rel);
    execute format('revoke all on %s from public,anon,authenticated,service_role',rel);
    execute format('grant select on %s to maw3ady_booking_read,maw3ady_booking_command',rel);
    predicate:=case when rel='maw3ady_private.booking_command_receipts' then 'actor_user_id=maw3ady_private.booking_actor(statement_timestamp()) and maw3ady_private.booking_appointment_access(appointment_id,shop_id,statement_timestamp())'
      when rel in ('public.appointment_history','maw3ady_private.booking_audit') then 'maw3ady_private.booking_appointment_access(appointment_id,shop_id,statement_timestamp())'
      else 'case when (select nullif(current_setting(''maw3ady.booking_read_shop'',true),'''')) is null then maw3ady_private.booking_read_scope(shop_id,statement_timestamp()) else shop_id=(select maw3ady_private.booking_authorized_read_shop()) end' end;
    execute format('create policy booking_internal_read on %s for select to maw3ady_booking_read,maw3ady_booking_command using(%s)',rel,predicate);
    execute format('grant insert on %s to maw3ady_booking_command',rel);
    predicate:=case
      when rel='public.appointments' then 'maw3ady_private.booking_new_customer(shop_id,customer_id,created_by,clock_timestamp()) and version=1 and current_revision=1 and status in (''pending_deposit'',''confirmed'')'
      when rel='public.appointment_revisions' then 'created_by=maw3ady_private.booking_actor(clock_timestamp()) and maw3ady_private.booking_revision_access(appointment_id,shop_id,revision,clock_timestamp())'
      when rel in ('public.appointment_addons','public.appointment_resources') then 'maw3ady_private.booking_revision_access(appointment_id,shop_id,revision,clock_timestamp())'
      when rel='public.deposit_attempts' then 'maw3ady_private.booking_revision_access(appointment_id,shop_id,revision,clock_timestamp()) and version=1 and review_state=''pending'' and settlement=''none'' and received_amount_usd=0 and current_receipt_id is null'
      when rel='public.appointment_history' then 'actor_user_id=maw3ady_private.booking_actor(clock_timestamp()) and maw3ady_private.booking_revision_access(appointment_id,shop_id,revision,clock_timestamp())'
      when rel='maw3ady_private.booking_command_receipts' then 'actor_user_id=maw3ady_private.booking_actor(clock_timestamp()) and maw3ady_private.booking_appointment_access(appointment_id,shop_id,clock_timestamp())'
      when rel='maw3ady_private.booking_audit' then '(actor_user_id=maw3ady_private.booking_actor(clock_timestamp()) and maw3ady_private.booking_appointment_access(appointment_id,shop_id,clock_timestamp())) or (actor_user_id is null and operation=''deposit_expired'')'
      else 'maw3ady_private.booking_appointment_access(appointment_id,shop_id,clock_timestamp())' end;
    execute format('create policy booking_internal_insert on %s for insert to maw3ady_booking_command with check(%s)',rel,predicate);
  end loop;
  foreach rel in array array['public.appointments','public.deposit_obligations','public.deposit_attempts'] loop
    execute format('grant update on %s to maw3ady_booking_command',rel);
    predicate:=format('maw3ady_private.booking_appointment_access(%s,shop_id,clock_timestamp())',case when rel='public.appointments' then 'id' else 'appointment_id' end);
    execute format('create policy booking_internal_update on %s for update to maw3ady_booking_command using(%s) with check(%s)',rel,predicate,predicate);
  end loop;
  foreach rel in array array['public.appointments','public.appointment_revisions','public.deposit_obligations','public.deposit_attempts'] loop
    execute format('grant select on %s to maw3ady_booking_job',rel);
    execute format('create policy booking_job_read on %s for select to maw3ady_booking_job using(true)',rel);
  end loop;
end $$;
grant update(status,cancellation_reason,cancellation_reason_code,version,updated_at) on public.appointments to maw3ady_booking_job;
grant update(review_state,version,updated_at) on public.deposit_attempts to maw3ady_booking_job;
grant insert on public.appointment_history to maw3ady_booking_job;
create policy booking_job_expire_head on public.appointments for update to maw3ady_booking_job using(status='pending_deposit') with check(status='cancelled' and cancellation_reason_code='deposit_expiry');
create policy booking_job_expire_attempt on public.deposit_attempts for update to maw3ady_booking_job using(received_amount_usd=0 and review_state in ('pending','awaiting_review','rejected')) with check(received_amount_usd=0 and review_state='released' and settlement='none');
create policy booking_job_history on public.appointment_history for insert to maw3ady_booking_job with check(actor_user_id is null and operation='deposit_expired');

-- A coherent STABLE read uses one outer-statement snapshot. During a command it
-- runs only after the shop/customer guards and fresh authorization statement.
create function maw3ady_private.booking_calculate(target uuid,item uuid,extras uuid[],selected uuid,day date,stamp timestamptz,
  retained boolean,excluding uuid,calendar_proof text) returns jsonb
language plpgsql stable set search_path='' set timezone='UTC' as $$
declare offering jsonb; quote jsonb; ids uuid[]; person record; week jsonb; zone text; shop_week jsonb; people jsonb:='[]';
  closures jsonb; time_off jsonb; outages_count integer; overlap_count integer; range_start timestamptz; range_end timestamptz;
  fit jsonb; candidate jsonb; start_at timestamptz; end_at timestamptz; staff_choice uuid; allocations uuid[];
  requirement jsonb; chosen uuid[]; slots jsonb:='[]'; dep public.deposit_attempts%rowtype; prior record; payment_end timestamptz; old_deadline timestamptz;
  resource_catalog jsonb;staff_order jsonb:='[]';staff_busy jsonb;resource_busy jsonb;resource_outages jsonb;workloads jsonb;occupied tstzrange;
  prior_read_shop text:=current_setting('maw3ady.booking_read_shop',true);
begin
  -- PostgreSQL disallows persisting unknown custom GUCs in a non-superuser
  -- function SET clause. Save and restore this untrusted hint explicitly instead;
  -- no parameter ACL or role grant is added. Only this calculation uses it.
  perform set_config('maw3ady.booking_read_shop',target::text,true);
  if day is null or day<date '2000-01-01' or day>=date '2099-12-31' or day<(stamp at time zone 'Asia/Beirut')::date
    or day>(stamp at time zone 'Asia/Beirut')::date+30 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if calendar_proof is null or calendar_proof !~ '^[a-f0-9]{64}$' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  offering:=maw3ady_private.booking_offering(target,item,extras,retained,stamp); quote:=offering->'quote';
  if retained then
    select a.*,r.snapshot,r.service_id,r.starts_at into prior from public.appointments a join public.appointment_revisions r
      on r.appointment_id=a.id and r.revision=a.current_revision where a.id=excluding and a.shop_id=target;
    if not found or prior.status not in ('confirmed','pending_deposit') or prior.starts_at<=stamp or not maw3ady_private.booking_holds(excluding,stamp)
      then raise sqlstate 'PT409' using message='invalid_transition'; end if;
    if not maw3ady_private.booking_trial(target,stamp) and (item<>prior.service_id or extras<>(select coalesce(array_agg(addon_id order by addon_id),'{}')
      from public.appointment_addons where appointment_id=excluding and revision=prior.current_revision)
      or (quote->>'total_amount_usd')::numeric>(prior.snapshot->'quote'->>'total_amount_usd')::numeric
      or coalesce((quote->'deposit'->>'amount_usd')::numeric,0)>coalesce((prior.snapshot->'quote'->'deposit'->>'amount_usd')::numeric,0)) then
      raise sqlstate 'PT403' using message='entitlement_unavailable'; end if;
    select t.* into dep from public.deposit_obligations d join public.deposit_attempts t on t.id=d.current_attempt_id where d.appointment_id=excluding;
    if dep.received_amount_usd>0 and dep.settlement='held' then
      if (quote->>'total_amount_usd')::numeric<dep.received_amount_usd or coalesce((quote->'deposit'->>'amount_usd')::numeric,0)>dep.received_amount_usd then
        raise sqlstate 'PT409' using message='deposit_adjustment_required'; end if;
    elsif (quote->'deposit'->>'required')::boolean then
      select min(payment_deadline) into old_deadline from public.deposit_attempts where appointment_id=excluding and received_amount_usd=0;
      if old_deadline<=stamp then raise sqlstate 'PT409' using message='deadline_window_unavailable'; end if;
    end if;
  end if;
  if (quote->'deposit'->>'required')::boolean and coalesce(dep.received_amount_usd,0)=0 then
    payment_end:=least(stamp+make_interval(hours=>(quote->'deposit'->>'payment_window_hours')::integer),old_deadline);
  end if;
  select coalesce(array_agg(id),'{}') into ids from (
    select p.id from public.staff p join public.staff_services a on a.staff_id=p.id and a.shop_id=p.shop_id
    where p.shop_id=target and a.service_id=item and p.is_active and p.archived_at is null and (selected is null or p.id=selected)
      and (retained or exists(select 1 from public.staff_booking_publication o where o.staff_id=p.id and o.shop_id=target and o.is_bookable_online)) limit 51
  ) s;
  if selected is not null and cardinality(ids)=0 then raise sqlstate 'PT404' using message='unavailable'; end if;
  if cardinality(ids)>50 then raise sqlstate 'PT422' using message='calculation_limit_exceeded'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'resource_type',r.resource_type,'display_order',r.display_order,'created_at',r.created_at)),'[]')
    into resource_catalog from (select id,resource_type,display_order,created_at from public.resources where shop_id=target and is_active and archived_at is null limit 101) r;
  if jsonb_array_length(resource_catalog)>100 then raise sqlstate 'PT422' using message='calculation_limit_exceeded';end if;
  select min(instant) filter(where local_day=day),min(instant) filter(where local_day=day+1)+interval '780 minutes'
    into range_start,range_end from maw3ady_private.preview_calendar(day);
  select coalesce(jsonb_agg(jsonb_build_object('starts_at',c.starts_at,'ends_at',c.ends_at)),'[]') into closures
    from (select starts_at,ends_at from public.shop_closures where shop_id=target and cancelled_at is null and starts_at<range_end and ends_at>range_start limit 1001) c;
  select coalesce(jsonb_agg(jsonb_build_object('staff_id',t.staff_id,'starts_at',t.starts_at,'ends_at',t.ends_at)),'[]') into time_off
    from (select staff_id,starts_at,ends_at from public.staff_time_off where shop_id=target and staff_id=any(ids) and cancelled_at is null
      and starts_at<range_end and ends_at>range_start limit 1001) t;
  with outages as materialized (
    select u.resource_id,u.starts_at,u.ends_at from public.resource_unavailability u where u.shop_id=target and u.cancelled_at is null
      and u.starts_at<range_end and u.ends_at>range_start and u.resource_id in (select (r->>'id')::uuid from jsonb_array_elements(resource_catalog) r
        where exists(select 1 from jsonb_array_elements(offering->'requirements') q where q->>'resource_type'=r->>'resource_type')) limit 1001
  ) select coalesce(sum(n),0)::integer,coalesce(jsonb_object_agg(resource_id,busy::text),'{}') into outages_count,resource_outages
    from (select resource_id,count(*) n,range_agg(tstzrange(starts_at,ends_at,'[)')) busy from outages group by resource_id) grouped;
  if jsonb_array_length(closures)+jsonb_array_length(time_off)+outages_count>1000 then raise sqlstate 'PT422' using message='calculation_limit_exceeded'; end if;
  -- Load each protected row once. The candidate loop operates on bounded range
  -- aggregates, never on repeated appointment/deposit/RLS queries per resource.
  with live as materialized (
    select a.id,a.current_revision,r.staff_id,r.starts_at,r.occupied_ends_at from public.appointments a
      join public.appointment_revisions r on r.appointment_id=a.id and r.revision=a.current_revision and r.shop_id=target
      left join public.deposit_obligations d on d.appointment_id=a.id and d.shop_id=target
      left join public.deposit_attempts t on t.id=d.current_attempt_id and t.shop_id=target
    where a.shop_id=target and (excluding is null or a.id<>excluding) and r.starts_at<range_end and r.occupied_ends_at>range_start
      and maw3ady_private.booking_occupies(a.status,t.review_state,t.payment_deadline,stamp) limit 10001
  ), allocations as materialized (
    select l.*,ar.resource_id from live l left join public.appointment_resources ar
      on ar.appointment_id=l.id and ar.revision=l.current_revision and ar.shop_id=target limit 10001
  ), staff_ranges as (
    select staff_id,range_agg(tstzrange(starts_at,occupied_ends_at,'[)')) busy from live group by staff_id
  ), resource_ranges as (
    select resource_id,range_agg(tstzrange(starts_at,occupied_ends_at,'[)')) busy from allocations where resource_id is not null group by resource_id
  ), day_load as (
    select staff_id,count(*) n from (
      select staff_id from live where starts_at>=range_start and starts_at<range_end-interval '780 minutes'
      union all
      select r.staff_id from public.appointments a join public.appointment_revisions r
        on r.appointment_id=a.id and r.revision=a.current_revision and r.shop_id=target
      where a.shop_id=target and a.status='completed' and (excluding is null or a.id<>excluding)
        and r.starts_at>=range_start and r.starts_at<range_end-interval '780 minutes'
    ) work group by staff_id
  ) select (select count(*) from allocations),
    coalesce((select jsonb_object_agg(staff_id,busy::text) from staff_ranges),'{}'),
    coalesce((select jsonb_object_agg(resource_id,busy::text) from resource_ranges),'{}'),
    coalesce((select jsonb_object_agg(staff_id,n) from day_load),'{}') into overlap_count,staff_busy,resource_busy,workloads;
  if overlap_count>10000 then raise sqlstate 'PT422' using message='calculation_limit_exceeded'; end if;
  select days,timezone into shop_week,zone from public.shop_weekly_hours where shop_id=target;
  if not found then shop_week:=maw3ady_private.hours_default_week(); elsif zone<>'Asia/Beirut' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
  for person in select p.id,p.name,p.display_order,p.created_at,w.days,w.timezone from public.staff p
    left join public.staff_weekly_hours w on w.staff_id=p.id and w.shop_id=p.shop_id where p.id=any(ids) and p.shop_id=target order by p.display_order,p.id loop
    week:=coalesce(person.days,maw3ady_private.hours_default_week());
    if person.timezone is not null and person.timezone<>'Asia/Beirut' then raise sqlstate 'PT503' using message='timezone_unavailable'; end if;
    staff_order:=staff_order||jsonb_build_array(jsonb_build_object('id',person.id,'display_order',person.display_order,'created_at',person.created_at));
    people:=people||jsonb_build_array(jsonb_build_object('staff_id',person.id,'name',person.name,'display_order',person.display_order,'days',week,
      'time_off',coalesce((select jsonb_agg(x-'staff_id') from jsonb_array_elements(time_off) x where x->>'staff_id'=person.id::text),'[]')));
  end loop;
  fit:=maw3ady_private.preview_fit(day,stamp,(quote->>'treatment_duration_minutes')::integer,(quote->>'buffer_minutes')::integer,shop_week,people,closures,calendar_proof);
  for candidate in select x from jsonb_array_elements(fit->'candidates') x loop
    start_at:=(candidate->>'starts_at')::timestamptz; end_at:=(candidate->>'required_ends_at')::timestamptz;
    if start_at<stamp+interval '60 minutes' or (payment_end is not null and payment_end>=start_at) then continue; end if;
    occupied:=tstzrange(start_at,end_at,'[)');
    select (p->>'id')::uuid into staff_choice from jsonb_array_elements(staff_order) p
      where candidate->'qualifying_staff_ids' ? (p->>'id')
        and not (coalesce((staff_busy->>(p->>'id'))::tstzmultirange,'{}'::tstzmultirange) && occupied)
      order by (p->>'display_order')::integer,coalesce((workloads->>(p->>'id'))::integer,0),(p->>'created_at')::timestamptz,(p->>'id')::uuid limit 1;
    if staff_choice is null then continue; end if;
    allocations:='{}';
    for requirement in select x from jsonb_array_elements(offering->'requirements') x loop
      select coalesce(array_agg(id order by display_order,created_at,id),'{}') into chosen from (
        select (r->>'id')::uuid id,(r->>'display_order')::integer display_order,(r->>'created_at')::timestamptz created_at
          from jsonb_array_elements(resource_catalog) r where r->>'resource_type'=requirement->>'resource_type'
          and not (coalesce((resource_outages->>(r->>'id'))::tstzmultirange,'{}'::tstzmultirange) && occupied)
          and not (coalesce((resource_busy->>(r->>'id'))::tstzmultirange,'{}'::tstzmultirange) && occupied)
        order by display_order,created_at,id limit (requirement->>'quantity')::integer
      ) free;
      if cardinality(chosen)<>(requirement->>'quantity')::integer then allocations:=null; exit; end if;
      allocations:=allocations||chosen;
    end loop;
    if allocations is null then continue; end if;
    slots:=slots||jsonb_build_array(jsonb_build_object('starts_at',candidate->'starts_at','treatment_ends_at',candidate->'service_ends_at',
      'occupied_ends_at',candidate->'required_ends_at','staff_id',staff_choice,'resource_ids',to_jsonb(allocations)));
  end loop;
  perform set_config('maw3ady.booking_read_shop',coalesce(prior_read_shop,''),true);
  return offering||jsonb_build_object('slots',slots,'payment_deadline',payment_end);
exception when query_canceled then
  perform set_config('maw3ady.booking_read_shop',coalesce(prior_read_shop,''),true);
  raise;
when others then
  perform set_config('maw3ady.booking_read_shop',coalesce(prior_read_shop,''),true);
  raise;
end $$;

-- Scope existing data grants to the internal capability only, preserving every
-- ordinary-role table denial and the established private preview's role.
-- Calculation inputs use the same independently validated target initplan as
-- occupancy rows. Without a hint, retain the original per-row scope predicate.
do $$ declare rel text; scope_column text; begin
  foreach rel in array array['shops','shop_categories','shop_members','subscriptions','services','staff','staff_services',
    'shop_weekly_hours','staff_weekly_hours','shop_closures','staff_time_off','resources','addons','resource_unavailability',
    'service_booking_configuration','service_resource_requirements','service_addons','shop_booking_publication',
    'staff_booking_publication','shop_deposit_settings'] loop
    scope_column:=case when rel='shops' then 'id' else 'shop_id' end;
    execute format('grant select on public.%I to maw3ady_booking_read,maw3ady_booking_command',rel);
    execute format('create policy booking_internal_read on public.%1$I for select to maw3ady_booking_read,maw3ady_booking_command using(case when (select nullif(current_setting(''maw3ady.booking_read_shop'',true),'''')) is null then maw3ady_private.booking_read_scope(%2$I,statement_timestamp()) else %2$I=(select maw3ady_private.booking_authorized_read_shop()) end)',rel,scope_column);
  end loop;
end $$;
grant update(id) on public.shops to maw3ady_booking_command,maw3ady_booking_job;
grant select(id) on public.shops to maw3ady_booking_job;
create policy booking_job_shop_read on public.shops for select to maw3ady_booking_job using(true);
create policy booking_job_shop_lock on public.shops for update to maw3ady_booking_job using(true) with check(false);
create policy booking_shop_lock on public.shops for update to maw3ady_booking_command using(maw3ady_private.booking_read_scope(id,statement_timestamp())) with check(false);
grant update(id) on public.shop_members,public.subscriptions to maw3ady_booking_command;
create policy booking_member_lock on public.shop_members for update to maw3ady_booking_command using(user_id=maw3ady_private.booking_actor(clock_timestamp()) and maw3ady_private.booking_read_scope(shop_id,statement_timestamp())) with check(false);
create policy booking_subscription_lock on public.subscriptions for update to maw3ady_booking_command using(maw3ady_private.booking_read_scope(shop_id,statement_timestamp())) with check(false);
grant execute on function maw3ady_private.preview_iso(timestamptz),maw3ady_private.preview_calendar(date),
  maw3ady_private.preview_week(jsonb,timestamptz[],integer[],integer[]),maw3ady_private.preview_exceptions(jsonb),
  maw3ady_private.preview_fit(date,timestamptz,integer,integer,jsonb,jsonb,jsonb,text),
  maw3ady_private.hours_default_week(),maw3ady_private.hours_days(jsonb),maw3ady_private.staff_schedule_days(jsonb),
  maw3ady_private.hours_offset(timestamptz),maw3ady_private.service_text(text,integer,integer)
  to maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job;
grant select(id,catalog_version,active) on public.geography_localities to maw3ady_booking_read,maw3ady_booking_command;
grant select(id,active) on public.geography_catalog_versions to maw3ady_booking_read,maw3ady_booking_command;
grant select(id,locality_id,catalog_version,active) on public.geography_neighborhoods to maw3ady_booking_read,maw3ady_booking_command;
create policy booking_locality_read on public.geography_localities for select to maw3ady_booking_read,maw3ady_booking_command using(active);
create policy booking_geography_version_read on public.geography_catalog_versions for select to maw3ady_booking_read,maw3ady_booking_command using(active);
create policy booking_neighborhood_read on public.geography_neighborhoods for select to maw3ady_booking_read,maw3ady_booking_command using(active);

create function maw3ady_private.booking_immutable() returns trigger
language plpgsql set search_path='' as $$ begin raise sqlstate '42501' using message='immutable_booking_history'; end $$;
do $$ declare rel text; begin
  foreach rel in array array['public.appointment_revisions','public.appointment_addons','public.appointment_resources','public.appointment_history',
    'maw3ady_private.booking_command_receipts','maw3ady_private.booking_audit'] loop
    execute format('create trigger booking_immutable before update or delete on %s for each row execute function maw3ady_private.booking_immutable()',rel);
    execute format('create trigger booking_no_truncate before truncate on %s for each statement execute function maw3ady_private.booking_immutable()',rel);
  end loop;
end $$;
create function maw3ady_private.booking_attempt_terms() returns trigger
language plpgsql set search_path='' as $$ begin
  if (to_jsonb(new)-array['version','review_state','settlement','received_amount_usd','current_receipt_id','updated_at'])
    is distinct from (to_jsonb(old)-array['version','review_state','settlement','received_amount_usd','current_receipt_id','updated_at'])
    then raise sqlstate '42501' using message='immutable_deposit_terms'; end if;
  if (new.received_amount_usd is distinct from old.received_amount_usd
    or (new.review_state='confirmed' and old.review_state<>'confirmed')
    or (new.settlement in ('refunded','applied') and new.settlement is distinct from old.settlement))
    and not maw3ady_private.booking_owner(new.shop_id,clock_timestamp()) then raise sqlstate '42501' using message='deposit_owner_required'; end if;
  return new;
end $$;
create function maw3ady_private.booking_head_identity() returns trigger
language plpgsql set search_path='' as $$ begin
  if row(new.id,new.shop_id,new.customer_id,new.created_by,new.created_at) is distinct from row(old.id,old.shop_id,old.customer_id,old.created_by,old.created_at) then
    raise sqlstate '42501' using message='immutable_appointment_identity'; end if; return new;
end $$;
create trigger booking_head_identity before update on public.appointments for each row execute function maw3ady_private.booking_head_identity();
create trigger booking_attempt_terms before update on public.deposit_attempts for each row execute function maw3ady_private.booking_attempt_terms();
create trigger booking_attempt_no_delete before delete on public.deposit_attempts for each row execute function maw3ady_private.booking_immutable();
create trigger booking_attempt_no_truncate before truncate on public.deposit_attempts for each statement execute function maw3ady_private.booking_immutable();
create function maw3ady_private.booking_obligation_terms() returns trigger
language plpgsql set search_path='' as $$ begin
  if (to_jsonb(new)-'current_attempt_id') is distinct from (to_jsonb(old)-'current_attempt_id') then
    raise sqlstate '42501' using message='immutable_deposit_terms'; end if; return new;
end $$;
create trigger booking_obligation_terms before update on public.deposit_obligations for each row execute function maw3ady_private.booking_obligation_terms();
create trigger booking_obligation_no_delete before delete on public.deposit_obligations for each row execute function maw3ady_private.booking_immutable();
create trigger booking_obligation_no_truncate before truncate on public.deposit_obligations for each statement execute function maw3ady_private.booking_immutable();
create function maw3ady_private.booking_event_audit() returns trigger
language plpgsql security definer set search_path='' as $$ begin
  insert into maw3ady_private.booking_audit(event_id,shop_id,appointment_id,actor_user_id,operation,created_at)
  values(new.id,new.shop_id,new.appointment_id,new.actor_user_id,new.operation,new.created_at);
  return new;
end $$;
create trigger booking_event_audit after insert on public.appointment_history for each row execute function maw3ady_private.booking_event_audit();

create function maw3ady_private.booking_uuid(value jsonb) returns uuid
language plpgsql immutable set search_path='' as $$ begin
  if value is null or jsonb_typeof(value)<>'string' or value#>>'{}' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise sqlstate 'PT400' using message='invalid_request'; end if;
  return (value#>>'{}')::uuid;
end $$;
create function maw3ady_private.booking_ids(value jsonb) returns uuid[]
language plpgsql immutable set search_path='' as $$ declare ids uuid[]; begin
  if value is null or jsonb_typeof(value)<>'array' or jsonb_array_length(value)>10 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  select coalesce(array_agg(maw3ady_private.booking_uuid(v) order by maw3ady_private.booking_uuid(v)),'{}') into ids from jsonb_array_elements(value) v;
  if cardinality(ids)<>(select count(distinct v) from unnest(ids) v) then raise sqlstate 'PT400' using message='invalid_request'; end if;
  return ids;
end $$;
create function maw3ady_private.booking_shape(value jsonb,keys text[]) returns void
language plpgsql immutable set search_path='' as $$ begin
  if value is null or jsonb_typeof(value)<>'object' or not value ?& keys or (select count(*) from jsonb_object_keys(value))<>cardinality(keys)
    then raise sqlstate 'PT400' using message='invalid_request'; end if;
end $$;
create function maw3ady_private.booking_money(value numeric) returns text language sql immutable strict set search_path=''
return to_char(value,'FM99990.00');
create function maw3ady_private.booking_occupies(status text,review_state text,deadline timestamptz,stamp timestamptz) returns boolean
language sql immutable set search_path='' return coalesce(status='confirmed' or (status='pending_deposit'
  and review_state in ('pending','awaiting_review','rejected') and deadline>stamp),false);
create function maw3ady_private.booking_customer_refundable(refundable boolean,cutoff_hours integer,starts timestamptz,stamp timestamptz) returns boolean
language sql immutable set search_path='' return coalesce(refundable and starts-stamp>=make_interval(hours=>cutoff_hours),false);
create function maw3ady_private.booking_holds(item uuid,stamp timestamptz) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from public.appointments a left join public.deposit_obligations d on d.appointment_id=a.id
    left join public.deposit_attempts t on t.id=d.current_attempt_id where a.id=item and maw3ady_private.booking_occupies(a.status,t.review_state,t.payment_deadline,stamp));
$$;
create function maw3ady_private.booking_locality(target uuid) returns boolean
language sql stable set search_path='' return exists(
  select 1 from public.shops s join public.geography_localities l on l.id=s.city_id and l.catalog_version=s.catalog_version
    join public.geography_catalog_versions v on v.id=s.catalog_version
  where s.id=target and s.timezone='Asia/Beirut' and l.active and v.active and (s.neighborhood_id is null or exists(
    select 1 from public.geography_neighborhoods n where n.id=s.neighborhood_id and n.locality_id=s.city_id and n.catalog_version=s.catalog_version and n.active)));

-- Commercial facts are derived once, then used for both the accepted quote and
-- immutable booking snapshot. This helper never trusts a client monetary value.
create function maw3ady_private.booking_offering(target uuid,item uuid,extras uuid[],retained boolean,stamp timestamptz) returns jsonb
language plpgsql stable set search_path='' as $$
declare s record; cfg record; shop record; addon_rows jsonb; addon_versions jsonb; req jsonb; amount numeric; minutes integer; dep jsonb; quote jsonb; material jsonb;
begin
  if not maw3ady_private.booking_shop_active(target) or not maw3ady_private.booking_locality(target) then raise sqlstate 'PT404' using message='unavailable'; end if;
  select * into s from public.services where id=item and shop_id=target and is_active and deleted_at is null;
  if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
  if not exists(select 1 from public.shop_categories where shop_id=target and category=s.category) then raise sqlstate 'PT404' using message='unavailable'; end if;
  select c.*,coalesce(c.payment_deadline_hours,d.default_payment_deadline_hours) window_hours,
    coalesce(c.payment_instructions,d.payment_instructions) instructions into cfg
    from public.service_booking_configuration c join public.shop_deposit_settings d on d.shop_id=c.shop_id
    where c.service_id=item and c.shop_id=target and c.requirements_configured and c.addons_configured;
  if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
  if not retained and (not cfg.is_bookable_online or not maw3ady_private.booking_trial(target,stamp)
    or not exists(select 1 from public.shop_booking_publication where shop_id=target and is_published)) then raise sqlstate 'PT404' using message='unavailable'; end if;
  if cardinality(extras)>10 or cardinality(extras)<>(select count(distinct x) from unnest(extras) x) then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if cardinality(extras)<>(select count(*) from public.addons a join public.service_addons c on c.addon_id=a.id and c.shop_id=a.shop_id
    where c.service_id=item and c.shop_id=target and a.id=any(extras) and a.is_active and a.archived_at is null) then raise sqlstate 'PT400' using message='invalid_request'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('addon_id',a.id,'name',a.name,'description',a.description,
    'price_usd',maw3ady_private.booking_money(a.price_usd),'duration_minutes',a.duration_minutes) order by a.id),'[]'),
    coalesce(jsonb_object_agg(a.id::text,a.version),'{}'),s.price_usd+coalesce(sum(a.price_usd),0),s.duration_minutes+coalesce(sum(a.duration_minutes),0)
    into addon_rows,addon_versions,amount,minutes from public.addons a where a.id=any(extras) and a.shop_id=target;
  if amount>10000 or minutes>720 then raise sqlstate 'PT422' using message='selection_limit_exceeded'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('resource_type',resource_type,'quantity',quantity) order by resource_type),'[]') into req
    from public.service_resource_requirements where shop_id=target and service_id=item;
  if jsonb_array_length(req)>3 or exists(select 1 from jsonb_array_elements(req) r where (r->>'quantity')::integer not between 1 and 10) then
    raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  if cfg.window_hours not between 12 and 2160 or (cfg.requires_deposit and (cfg.deposit_amount_usd is null or cfg.deposit_amount_usd<=0 or cfg.deposit_amount_usd>s.price_usd
    or not coalesce(maw3ady_private.service_text(cfg.instructions,1,2000),false))) then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  dep:=jsonb_build_object('required',cfg.requires_deposit,'amount_usd',case when cfg.requires_deposit then maw3ady_private.booking_money(cfg.deposit_amount_usd) end,
    'payment_window_hours',cfg.window_hours,'instructions',case when cfg.requires_deposit then cfg.instructions end,
    'applies_to_total',true,'refundable',cfg.deposit_refundable,'refund_cutoff_hours',cfg.deposit_refund_deadline_hours);
  quote:=jsonb_build_object('currency','USD','service',jsonb_build_object('service_id',s.id,'name',s.name,'description',s.description,'category',s.category,
    'price_usd',maw3ady_private.booking_money(s.price_usd),'duration_minutes',s.duration_minutes,'buffer_minutes',s.buffer_minutes),
    'addons',addon_rows,'total_amount_usd',maw3ady_private.booking_money(amount),'treatment_duration_minutes',minutes,'buffer_minutes',s.buffer_minutes,
    'deposit',dep,'cancellation_policy','before_start_v1');
  material:=jsonb_build_object('contract_version',1,'currency','USD','shop_id',target,'service',(quote->'service')-array['description','category'],
    'addons',(select coalesce(jsonb_agg(x-array['description'] order by x->>'addon_id'),'[]') from jsonb_array_elements(addon_rows) x),
    'deposit',dep,'cancellation_policy','before_start_v1');
  quote:=quote||jsonb_build_object('fingerprint',encode(sha256(convert_to(material::text,'UTF8')),'hex'));
  return jsonb_build_object('quote',quote,'requirements',req,'service_version',s.version,'configuration_version',cfg.version,'addon_versions',addon_versions);
end $$;

create function maw3ady_private.booking_request(value jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare op text; keys text[]; normalized jsonb:=value; ignored uuid; extras uuid[]; t timestamptz; key text;
begin
  if octet_length(value::text)>8192 then raise sqlstate 'PT413' using message='request_too_large'; end if;
  if value is null or jsonb_typeof(value)<>'object' then raise sqlstate 'PT400' using message='invalid_request'; end if;
  op:=value->>'operation';
  keys:=case op
    when 'create' then array['operation','request_id','shop_id','service_id','addon_ids','staff_id','starts_at','quote_fingerprint','customer_notes']
    when 'reschedule' then array['operation','request_id','appointment_id','expected_version','service_id','addon_ids','staff_id','starts_at','quote_fingerprint','owner_attested','acting_as']
    when 'cancel' then array['operation','request_id','appointment_id','expected_version','reason','acting_as']
    when 'complete' then array['operation','request_id','appointment_id','expected_version']
    when 'no_show' then array['operation','request_id','appointment_id','expected_version']
    when 'confirm_deposit' then array['operation','request_id','appointment_id','expected_version','attempt_id','received_attested']
    when 'reject_receipt' then array['operation','request_id','appointment_id','expected_version','attempt_id','reason']
    when 'acknowledge_late_funds' then array['operation','request_id','appointment_id','expected_version','attempt_id','reason','received_attested']
    when 'record_refund' then array['operation','request_id','appointment_id','expected_version','attempt_id','reason','refunded_attested']
    else null end;
  if keys is null then raise sqlstate 'PT400' using message='invalid_request'; end if;
  perform maw3ady_private.booking_shape(value,keys); ignored:=maw3ady_private.booking_uuid(value->'request_id');
  if op='create' then ignored:=maw3ady_private.booking_uuid(value->'shop_id');
  else
    ignored:=maw3ady_private.booking_uuid(value->'appointment_id');
    if jsonb_typeof(value->'expected_version')<>'number' or value->>'expected_version' !~ '^[1-9][0-9]{0,9}$'
      or (value->>'expected_version')::numeric>2147483647 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  end if;
  if op in ('create','reschedule') then
    ignored:=maw3ady_private.booking_uuid(value->'service_id');
    if value->'staff_id'<>'null'::jsonb then ignored:=maw3ady_private.booking_uuid(value->'staff_id'); end if;
    extras:=maw3ady_private.booking_ids(value->'addon_ids'); normalized:=jsonb_set(normalized,'{addon_ids}',to_jsonb(extras));
    if jsonb_typeof(value->'quote_fingerprint')<>'string' or value->>'quote_fingerprint' !~ '^[a-f0-9]{64}$'
      or jsonb_typeof(value->'starts_at')<>'string' or value->>'starts_at' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:00(\.000)?Z$' then raise sqlstate 'PT400' using message='invalid_request'; end if;
    begin t:=(value->>'starts_at')::timestamptz; exception when others then raise sqlstate 'PT400' using message='invalid_request'; end;
    normalized:=jsonb_set(normalized,'{starts_at}',to_jsonb(maw3ady_private.preview_iso(t)));
  end if;
  if op='create' and value->'customer_notes'<>'null'::jsonb and (jsonb_typeof(value->'customer_notes')<>'string'
    or not coalesce(maw3ady_private.service_text(value->>'customer_notes',1,1000),false)) then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if op='reschedule' and jsonb_typeof(value->'owner_attested')<>'boolean' then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if op in ('reschedule','cancel') and (jsonb_typeof(value->'acting_as')<>'string' or value->>'acting_as' not in ('customer','owner')) then
    raise sqlstate 'PT400' using message='invalid_request'; end if;
  if value ? 'attempt_id' then ignored:=maw3ady_private.booking_uuid(value->'attempt_id'); end if;
  if value ? 'reason' and (value->'reason'<>'null'::jsonb or op<>'cancel') and (jsonb_typeof(value->'reason')<>'string'
    or not coalesce(maw3ady_private.service_text(value->>'reason',5,500),false)) then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if (value ? 'received_attested' and value->'received_attested'<>'true'::jsonb) or (value ? 'refunded_attested' and value->'refunded_attested'<>'true'::jsonb) then
    raise sqlstate 'PT400' using message='invalid_request'; end if;
  foreach key in array array['request_id','shop_id','appointment_id','service_id','staff_id','attempt_id'] loop
    if normalized ? key and normalized->key<>'null'::jsonb then normalized:=jsonb_set(normalized,array[key],to_jsonb(maw3ady_private.booking_uuid(normalized->key))); end if;
  end loop;
  return normalized;
end $$;

create function public.booking_command(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='10s' as $$
declare value jsonb; op text; actor uuid; fresh_actor uuid; request uuid; target uuid; item uuid; who uuid; customer_user uuid;
  owner_mode boolean; stamp timestamptz; expected integer; a public.appointments%rowtype; prior_revision public.appointment_revisions%rowtype;
  receipt maw3ady_private.booking_command_receipts%rowtype; payload_hash text; result jsonb; calculation jsonb; quote jsonb; slot jsonb;
  service_id uuid; extras uuid[]; staff_id uuid; starts timestamptz; day date; proof text; next_revision integer; next_version integer;
  snapshot jsonb; customer public.customers%rowtype; deposit public.deposit_obligations%rowtype; attempt public.deposit_attempts%rowtype;
  current_attempt public.deposit_attempts%rowtype; new_attempt uuid; new_status text; deadline timestamptz; notes text; event_details jsonb; r record;
begin
  if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  value:=maw3ady_private.booking_request(input); op:=value->>'operation'; request:=(value->>'request_id')::uuid;
  actor:=maw3ady_private.booking_actor(clock_timestamp()); if actor is null then raise sqlstate 'PT401' using message='not_authorized'; end if;
  payload_hash:=encode(sha256(convert_to(value::text,'UTF8')),'hex');
  perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking:'||actor::text||':'||request::text,0));
  if op='create' then
    target:=(value->>'shop_id')::uuid; customer_user:=actor;
    perform maw3ady_private.booking_customer_guard(customer_user);
    select * into customer from public.customers where user_id=actor;
    if not found then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    who:=customer.id;
  else
    item:=(value->>'appointment_id')::uuid; expected:=(value->>'expected_version')::integer;
    select h.*,c.user_id into r from public.appointments h join public.customers c on c.id=h.customer_id where h.id=item;
    if not found or (r.user_id<>actor and not maw3ady_private.booking_owner(r.shop_id,clock_timestamp())) then raise sqlstate 'PT404' using message='unavailable'; end if;
    target:=r.shop_id; who:=r.customer_id; customer_user:=r.user_id;
    if op='reschedule' then perform maw3ady_private.booking_customer_guard(customer_user); end if;
  end if;
  perform 1 from public.shops where id=target for update;
  if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
  perform 1 from public.shop_members where shop_id=target and user_id=actor order by id for update;
  perform 1 from public.subscriptions where shop_id=target for update;
  if op<>'create' then
    select * into a from public.appointments where id=item and shop_id=target for update;
    select * into deposit from public.deposit_obligations where appointment_id=item for update;
    if found then
      perform 1 from public.deposit_attempts where deposit_id=deposit.id order by id for update;
      select * into current_attempt from public.deposit_attempts where id=deposit.current_attempt_id;
    end if;
  end if;
  -- The lock statements are finished. This fresh statement is the documented
  -- authorization point; a transaction-start or pre-wait clock is never reused.
  with point as materialized(select clock_timestamp() t)
  select t,maw3ady_private.booking_actor(t),maw3ady_private.booking_owner(target,t) into stamp,fresh_actor,owner_mode from point;
  if fresh_actor is distinct from actor then raise sqlstate 'PT401' using message='not_authorized'; end if;
  if op<>'create' and (a.customer_id<>who or (customer_user<>actor and not owner_mode)) then raise sqlstate 'PT404' using message='unavailable'; end if;
  if op in ('reschedule','cancel') then
    if value->>'acting_as'='customer' then
      if customer_user<>actor then raise sqlstate 'PT404' using message='unavailable'; end if;
      owner_mode:=false;
    elsif not owner_mode then raise sqlstate 'PT401' using message='not_authorized'; end if;
  end if;
  if op not in ('create','reschedule','cancel') and not owner_mode then raise sqlstate 'PT401' using message='not_authorized'; end if;
  select * into receipt from maw3ady_private.booking_command_receipts where actor_user_id=actor and request_id=request;
  if found then
    if receipt.payload_hash<>payload_hash then raise sqlstate 'PT409' using message='request_key_reused'; end if;
    return receipt.result||jsonb_build_object('replayed',true);
  end if;
  if op<>'create' then
    if a.version<>expected then raise sqlstate 'PT409' using message='version_conflict'; end if;
    if a.version=2147483647 or a.current_revision=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
    select * into prior_revision from public.appointment_revisions where appointment_id=item and revision=a.current_revision;
  end if;
  if op in ('create','reschedule') then
    if not maw3ady_private.booking_customer_eligible(who,target,stamp) then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    if op='create' then
      if not maw3ady_private.booking_trial(target,stamp) then raise sqlstate 'PT403' using message='entitlement_unavailable'; end if;
      if (select count(*) from public.appointments where created_by=actor and created_at>stamp-interval '1 hour')>=10 then raise sqlstate 'PT429' using message='rate_limited'; end if;
    elsif owner_mode and value->'owner_attested'<>'true'::jsonb then raise sqlstate 'PT400' using message='invalid_request'; end if;
    service_id:=(value->>'service_id')::uuid; extras:=maw3ady_private.booking_ids(value->'addon_ids'); staff_id:=(value->>'staff_id')::uuid;
    starts:=(value->>'starts_at')::timestamptz; day:=(starts at time zone 'Asia/Beirut')::date;
    proof:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-maw3ady-calendar';
    calculation:=maw3ady_private.booking_calculate(target,service_id,extras,staff_id,day,stamp,op='reschedule',item,proof);
    quote:=calculation->'quote';
    if quote->>'fingerprint'<>value->>'quote_fingerprint' then raise sqlstate 'PT409' using message='quote_changed'; end if;
    select x into slot from jsonb_array_elements(calculation->'slots') x where (x->>'starts_at')::timestamptz=starts;
    if slot is null then raise sqlstate 'PT409' using message='slot_unavailable'; end if;
    select * into customer from public.customers where id=who and user_id=customer_user;
    if not found then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    snapshot:=jsonb_build_object('quote',quote,'requirements',calculation->'requirements','service_version',calculation->'service_version',
      'configuration_version',calculation->'configuration_version','addon_versions',calculation->'addon_versions',
      'customer',case when op='reschedule' then prior_revision.snapshot->'customer' else
        jsonb_build_object('user_id',customer.user_id,'name',customer.full_name,'phone',customer.phone,'email',maw3ady_private.booking_email(customer.user_id)) end,
      'shop',(select jsonb_build_object('shop_id',id,'name',name,'city_slug',city_slug,'slug',slug,'timezone',timezone) from public.shops where id=target),
      'staff',(select jsonb_build_object('staff_id',id,'name',name,'version',version) from public.staff where id=(slot->>'staff_id')::uuid),
      'starts_local',to_char(starts at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI'),
      'start_offset',maw3ady_private.hours_offset(starts));
    if snapshot->'customer'->>'email' is null then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    next_revision:=case when op='create' then 1 else a.current_revision+1 end; next_version:=case when op='create' then 1 else a.version+1 end;
    new_status:=case when coalesce(current_attempt.received_amount_usd,0)>0 and current_attempt.settlement='held' then 'confirmed'
      when (quote->'deposit'->>'required')::boolean then 'pending_deposit' else 'confirmed' end;
    if op='create' then
      item:=gen_random_uuid(); notes:=value->>'customer_notes';
      insert into public.appointments(id,shop_id,customer_id,current_revision,version,status,created_by,created_at,updated_at)
        values(item,target,who,1,1,new_status,actor,stamp,stamp);
      insert into public.shop_customers(shop_id,customer_id,created_at) values(target,who,stamp) on conflict do nothing;
    else
      notes:=prior_revision.customer_notes;
      update public.appointments set current_revision=next_revision,version=next_version,status=new_status,updated_at=stamp where id=item;
    end if;
    insert into public.appointment_revisions(appointment_id,shop_id,revision,service_id,staff_id,requested_staff_id,starts_at,treatment_ends_at,occupied_ends_at,
      total_amount_usd,snapshot,customer_notes,created_by,created_at)
    values(item,target,next_revision,service_id,(slot->>'staff_id')::uuid,staff_id,starts,(slot->>'treatment_ends_at')::timestamptz,(slot->>'occupied_ends_at')::timestamptz,
      (quote->>'total_amount_usd')::numeric,snapshot,notes,actor,stamp);
    insert into public.appointment_addons(appointment_id,shop_id,revision,addon_id,snapshot)
      select item,target,next_revision,(x->>'addon_id')::uuid,x||jsonb_build_object('version',calculation->'addon_versions'->(x->>'addon_id')) from jsonb_array_elements(quote->'addons') x;
    insert into public.appointment_resources(appointment_id,shop_id,revision,resource_id,resource_type,name_snapshot,resource_version)
      select item,target,next_revision,unit.id,unit.resource_type,unit.name,unit.version from public.resources unit
      where unit.shop_id=target and slot->'resource_ids' ? unit.id::text;
    if current_attempt.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
    if coalesce(current_attempt.received_amount_usd,0)=0 then
      if current_attempt.id is not null and current_attempt.review_state in ('pending','awaiting_review','rejected') then
        update public.deposit_attempts set review_state='released',version=version+1,updated_at=stamp where id=current_attempt.id;
      end if;
      if new_status='pending_deposit' then
        if deposit.id is null then
          insert into public.deposit_obligations(shop_id,appointment_id,reference,created_at)
            values(target,item,'DEP-'||upper(replace(item::text,'-','')),stamp) returning * into deposit;
        end if;
        new_attempt:=gen_random_uuid(); deadline:=(calculation->>'payment_deadline')::timestamptz;
        if deadline is null or deadline<=stamp or deadline>=starts then raise sqlstate 'PT409' using message='deadline_window_unavailable'; end if;
        insert into public.deposit_attempts(id,shop_id,appointment_id,deposit_id,revision,amount_usd,payment_deadline,payment_instructions,refundable,
          refund_cutoff_hours,review_state,created_at,updated_at)
        values(new_attempt,target,item,deposit.id,next_revision,(quote->'deposit'->>'amount_usd')::numeric,deadline,quote->'deposit'->>'instructions',
          (quote->'deposit'->>'refundable')::boolean,(quote->'deposit'->>'refund_cutoff_hours')::integer,'pending',stamp,stamp);
        update public.deposit_obligations set current_attempt_id=new_attempt where id=deposit.id;
      elsif deposit.id is not null then update public.deposit_obligations set current_attempt_id=null where id=deposit.id; end if;
    end if;
    event_details:=jsonb_build_object('status',new_status,'prior_revision',case when op='reschedule' then a.current_revision end,
      'owner_attested',case when op='reschedule' then (value->>'owner_attested')::boolean end,'acting_as',case when op='reschedule' then value->>'acting_as' else 'customer' end,'attempt_id',new_attempt);
  else
    next_revision:=a.current_revision; next_version:=a.version+1; new_status:=a.status;
    if op in ('cancel','complete','no_show') then
      if a.status not in ('confirmed','pending_deposit') then raise sqlstate 'PT409' using message='invalid_transition'; end if;
      if current_attempt.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
      if op='cancel' then
        if not owner_mode and prior_revision.starts_at<=stamp then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        if owner_mode and not coalesce(maw3ady_private.service_text(value->>'reason',5,500),false) then raise sqlstate 'PT400' using message='invalid_request'; end if;
        new_status:='cancelled';
        if current_attempt.id is not null and current_attempt.received_amount_usd>0 then
          update public.deposit_attempts set settlement=case when owner_mode or maw3ady_private.booking_customer_refundable(
              current_attempt.refundable,current_attempt.refund_cutoff_hours,prior_revision.starts_at,stamp) then 'refund_due' else 'forfeited' end,
            version=version+1,updated_at=stamp where id=current_attempt.id;
        elsif current_attempt.id is not null then update public.deposit_attempts set review_state='released',version=version+1,updated_at=stamp where id=current_attempt.id; end if;
      elsif op='complete' then
        if a.status<>'confirmed' or stamp<prior_revision.occupied_ends_at then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        new_status:='completed'; update public.deposit_attempts set settlement='applied',version=version+1,updated_at=stamp where id=current_attempt.id and settlement='held';
      else
        if a.status<>'confirmed' or stamp<prior_revision.starts_at then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        new_status:='no_show'; update public.deposit_attempts set settlement='forfeited',version=version+1,updated_at=stamp where id=current_attempt.id and settlement='held';
      end if;
    else
      select * into attempt from public.deposit_attempts where id=(value->>'attempt_id')::uuid and appointment_id=item and shop_id=target;
      if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
      if attempt.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
      if op in ('confirm_deposit','reject_receipt') then
        if a.status<>'pending_deposit' or attempt.id is distinct from deposit.current_attempt_id or stamp>=attempt.payment_deadline
          or attempt.review_state not in ('pending','awaiting_review','rejected') then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        if op='confirm_deposit' then
          update public.deposit_attempts set review_state='confirmed',settlement='held',received_amount_usd=amount_usd,version=version+1,updated_at=stamp where id=attempt.id;
          new_status:='confirmed';
        else
          if attempt.review_state<>'awaiting_review' then raise sqlstate 'PT409' using message='invalid_transition'; end if;
          update public.deposit_attempts set review_state='rejected',version=version+1,updated_at=stamp where id=attempt.id;
        end if;
      elsif op='acknowledge_late_funds' then
        if attempt.review_state<>'released' or attempt.received_amount_usd<>0 or attempt.settlement<>'none' then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        update public.deposit_attempts set received_amount_usd=amount_usd,settlement='refund_due',version=version+1,updated_at=stamp where id=attempt.id;
      elsif op='record_refund' then
        if attempt.settlement<>'refund_due' or attempt.received_amount_usd<>attempt.amount_usd then raise sqlstate 'PT409' using message='invalid_transition'; end if;
        update public.deposit_attempts set settlement='refunded',version=version+1,updated_at=stamp where id=attempt.id;
      end if;
    end if;
    update public.appointments set status=new_status,version=next_version,updated_at=stamp,
      cancellation_reason=case when op='cancel' then coalesce(value->>'reason','Cancelled by customer') else cancellation_reason end,
      cancellation_reason_code=case when op='cancel' then case when owner_mode then 'shop' else 'customer' end else cancellation_reason_code end where id=item;
    event_details:=jsonb_build_object('before_status',a.status,'status',new_status,'reason',value->>'reason','attempt_id',value->'attempt_id',
      'acting_as',case when op='cancel' then value->>'acting_as' else 'owner' end,'cancellation_reason_code',case when op='cancel' then case when owner_mode then 'shop' else 'customer' end end);
  end if;
  insert into public.appointment_history(shop_id,appointment_id,actor_user_id,operation,revision,version,details,created_at)
    values(target,item,actor,op,next_revision,next_version,event_details,stamp);
  result:=jsonb_build_object('appointment_id',item,'shop_id',target,'operation',op,'version',next_version,'status',new_status,'changed_at',maw3ady_private.preview_iso(stamp),'replayed',false);
  insert into maw3ady_private.booking_command_receipts(actor_user_id,request_id,shop_id,appointment_id,payload_hash,payload,result,created_at)
    values(actor,request,target,item,payload_hash,value,result,stamp);
  return result;
exception when lock_not_available or deadlock_detected or serialization_failure or query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function maw3ady_private.booking_expire(batch_size integer default 50) returns integer
language plpgsql volatile security definer set search_path='' set timezone='UTC' set lock_timeout='5s' set statement_timeout='10s' as $$
declare candidate record; a public.appointments%rowtype; t public.deposit_attempts%rowtype; stamp timestamptz; changed integer:=0;
begin
  if current_setting('transaction_isolation')<>'read committed' then
    raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
  if batch_size is null or batch_size not between 1 and 100 then
    raise sqlstate 'PT400' using message='invalid_request'; end if;
  for candidate in select h.id,h.shop_id from public.appointments h join public.deposit_obligations d on d.appointment_id=h.id
    join public.deposit_attempts p on p.id=d.current_attempt_id where h.status='pending_deposit' and p.payment_deadline<=clock_timestamp()
      and p.review_state in ('pending','awaiting_review','rejected') order by h.shop_id,h.id limit batch_size loop
    perform 1 from public.shops where id=candidate.shop_id for update;
    select * into a from public.appointments where id=candidate.id for update;
    select p.* into t from public.deposit_obligations d join public.deposit_attempts p on p.id=d.current_attempt_id where d.appointment_id=a.id for update of p;
    stamp:=clock_timestamp();
    if a.status<>'pending_deposit' or t.id is null or t.review_state not in ('pending','awaiting_review','rejected') or t.payment_deadline>stamp then continue; end if;
    if a.version=2147483647 or t.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable'; end if;
    update public.appointments set status='cancelled',cancellation_reason='Deposit deadline expired',cancellation_reason_code='deposit_expiry',version=version+1,updated_at=stamp where id=a.id;
    update public.deposit_attempts set review_state='released',version=version+1,updated_at=stamp where id=t.id;
    insert into public.appointment_history(shop_id,appointment_id,actor_user_id,operation,revision,version,details,created_at)
      values(a.shop_id,a.id,null,'deposit_expired',a.current_revision,a.version+1,jsonb_build_object('before_status','pending_deposit','status','cancelled','attempt_id',t.id,'deadline',t.payment_deadline,'cancellation_reason_code','deposit_expiry'),stamp);
    changed:=changed+1;
  end loop;
  return changed;
end $$;

-- No acquisition of the shop guard inside a row trigger: established owner
-- writers already hold it before modifying a schedule child. The check is a
-- restriction on proposed configuration, never a rewrite of retained UTC facts.
create function maw3ady_private.booking_protect_schedule() returns trigger
language plpgsql volatile security definer set search_path='' set timezone='UTC' as $$
declare stamp timestamptz:=clock_timestamp(); row_json jsonb:=to_jsonb(new); a record;
  times timestamptz[]; weekdays integer[]; minutes integer[]; available tstzmultirange; protected tstzrange;
begin
  if tg_table_name in ('shop_weekly_hours','staff_weekly_hours') then
    if tg_op='UPDATE' and new.days=old.days then return new; end if;
    for a in with candidates as materialized (
      select h.id,r.starts_at,r.occupied_ends_at from public.appointments h join public.appointment_revisions r
        on r.appointment_id=h.id and r.revision=h.current_revision where h.shop_id=new.shop_id and r.occupied_ends_at>stamp
        and (tg_table_name='shop_weekly_hours' or r.staff_id=(row_json->>'staff_id')::uuid)
      ) select c.* from candidates c where maw3ady_private.booking_holds(c.id,stamp) loop
      select array_agg(instant order by instant),array_agg(weekday order by instant),array_agg(wall_minute order by instant)
        into times,weekdays,minutes from maw3ady_private.preview_calendar((a.starts_at at time zone 'Asia/Beirut')::date);
      available:=maw3ady_private.preview_week(new.days,times,weekdays,minutes);
      protected:=tstzrange(greatest(a.starts_at,stamp),a.occupied_ends_at,'[)');
      if not protected <@ available then raise sqlstate 'PT409' using message='appointment_conflict'; end if;
    end loop;
  elsif row_json->>'cancelled_at' is null and new.ends_at>stamp then
    -- Ended exceptions cannot overlap a remaining live commitment. Narrow by
    -- immutable interval/resource facts before the more expensive hold predicate.
    if exists(with candidates as materialized (
      select h.id from public.appointments h join public.appointment_revisions r on r.appointment_id=h.id and r.revision=h.current_revision
      where h.shop_id=new.shop_id and r.occupied_ends_at>stamp
        and new.starts_at<r.occupied_ends_at and new.ends_at>greatest(r.starts_at,stamp)
        and (tg_table_name='shop_closures' or (tg_table_name='staff_time_off' and r.staff_id=(row_json->>'staff_id')::uuid)
          or (tg_table_name='resource_unavailability' and exists(select 1 from public.appointment_resources ar where ar.appointment_id=h.id
            and ar.revision=h.current_revision and ar.resource_id=(row_json->>'resource_id')::uuid)))
      ) select 1 from candidates c where maw3ady_private.booking_holds(c.id,stamp)) then
      raise sqlstate 'PT409' using message='appointment_conflict'; end if;
  end if;
  return new;
end $$;
create trigger booking_protect_shop_week before insert or update on public.shop_weekly_hours for each row execute function maw3ady_private.booking_protect_schedule();
create trigger booking_protect_staff_week before insert or update on public.staff_weekly_hours for each row execute function maw3ady_private.booking_protect_schedule();
create trigger booking_protect_shop_closure before insert or update on public.shop_closures for each row execute function maw3ady_private.booking_protect_schedule();
create trigger booking_protect_staff_time_off before insert or update on public.staff_time_off for each row execute function maw3ady_private.booking_protect_schedule();
create trigger booking_protect_resource_unavailability before insert or update on public.resource_unavailability for each row execute function maw3ady_private.booking_protect_schedule();

-- Filter public candidates before deriving any cursor. A scan boundary must not
-- reveal a private/unpublished/ineligible service merely because it was skipped.
create function maw3ady_private.booking_menu_service(target uuid,item uuid,retained boolean,stamp timestamptz) returns jsonb
language plpgsql stable set search_path='' as $$ begin
    return maw3ady_private.booking_menu(target,retained,stamp,null,1,item)->'services'->0;
end $$;
create function maw3ady_private.booking_menu(target uuid,retained boolean,stamp timestamptz,cursor jsonb default null,page_size integer default 25,selected uuid default null) returns jsonb
language plpgsql stable set search_path='' as $$ declare result jsonb:='[]';s record;menu_item jsonb;last_cursor jsonb;more boolean:=false;
  cursor_order integer;cursor_id uuid;scanned integer:=0;settings public.shop_deposit_settings%rowtype;categories text[];
  resource_counts jsonb;has_shop_week boolean;extras jsonb;people jsonb;deposit jsonb;result_bytes integer:=2;item_bytes integer;
  addon_cache jsonb:='{}';addon_ids uuid[];missing_ids uuid[];addon_bytes integer;
begin
  if page_size is null or page_size not between 1 and 50 then raise sqlstate 'PT400' using message='invalid_request';end if;
  if cursor is not null and cursor<>'null'::jsonb then
    perform maw3ady_private.booking_shape(cursor,array['display_order','service_id']);
    if jsonb_typeof(cursor->'display_order')<>'number' or cursor->>'display_order' !~ '^(0|[1-9][0-9]{0,3})$' then raise sqlstate 'PT400' using message='invalid_request';end if;
    cursor_order:=(cursor->>'display_order')::integer;cursor_id:=maw3ady_private.booking_uuid(cursor->'service_id');
  end if;
  if not maw3ady_private.booking_shop_active(target) or not maw3ady_private.booking_locality(target)
    or (not retained and (not maw3ady_private.booking_trial(target,stamp) or not exists(select 1 from public.shop_booking_publication where shop_id=target and is_published))) then
    return jsonb_build_object('services','[]'::jsonb,'next_cursor',null);end if;
  select * into settings from public.shop_deposit_settings where shop_id=target;
  if not found then return jsonb_build_object('services','[]'::jsonb,'next_cursor',null);end if;
  select coalesce(array_agg(category::text),'{}') into categories from public.shop_categories where shop_id=target;
  select exists(select 1 from public.shop_weekly_hours where shop_id=target) into has_shop_week;
  select coalesce(jsonb_object_agg(resource_type,quantity),'{}') into resource_counts from (
    select resource_type,count(*) quantity from public.resources where shop_id=target and is_active and archived_at is null group by resource_type
  ) r;
  -- Shop-wide facts are read once. Filtering and projection share this one
  -- bounded source query instead of re-running nested eligibility/quote RPC
  -- helpers for every service. RLS still applies to every underlying relation.
  for s in select p.id,p.name,p.description,p.category,p.price_usd,p.duration_minutes,p.buffer_minutes,p.display_order,
      c.requires_deposit,c.deposit_amount_usd,c.deposit_refundable,c.deposit_refund_deadline_hours,
      coalesce(c.payment_deadline_hours,settings.default_payment_deadline_hours) window_hours,
      coalesce(c.payment_instructions,settings.payment_instructions) instructions
    from public.services p join public.service_booking_configuration c on c.service_id=p.id and c.shop_id=p.shop_id
    where p.shop_id=target and (selected is null or p.id=selected) and p.is_active and p.deleted_at is null
    and p.category::text=any(categories) and c.requirements_configured and c.addons_configured and (retained or c.is_bookable_online)
    and (cursor_id is null or (p.display_order,p.id)>(cursor_order,cursor_id))
    and coalesce(c.payment_deadline_hours,settings.default_payment_deadline_hours) between 12 and 2160
    and (not c.requires_deposit or (c.deposit_amount_usd>0 and c.deposit_amount_usd<=p.price_usd
      and coalesce(maw3ady_private.service_text(coalesce(c.payment_instructions,settings.payment_instructions),1,2000),false)))
    and (retained or (has_shop_week and exists(
      select 1 from public.staff person join public.staff_services l on l.staff_id=person.id and l.shop_id=person.shop_id
        join public.staff_booking_publication b on b.staff_id=person.id and b.shop_id=person.shop_id and b.is_bookable_online
        join public.staff_weekly_hours w on w.staff_id=person.id and w.shop_id=person.shop_id
      where l.service_id=p.id and person.shop_id=target and person.is_active and person.archived_at is null)
      and not exists(select 1 from public.service_resource_requirements q where q.service_id=p.id and q.shop_id=target
        and q.quantity>coalesce((resource_counts->>q.resource_type)::numeric,0))))
    order by p.display_order,p.id limit 51 loop
    if scanned=50 or jsonb_array_length(result)=page_size then more:=true;exit;end if;
    select coalesce(array_agg(addon_id),'{}') into addon_ids from (
      select addon_id from public.service_addons where shop_id=target and service_id=s.id order by addon_id limit 101
    ) links;
    if cardinality(addon_ids)>100 then raise sqlstate 'PT422' using message='calculation_limit_exceeded';end if;
    select coalesce(array_agg(id),'{}') into missing_ids from unnest(addon_ids) id where not addon_cache ? id::text;
    -- The same compatible addon commonly appears on several services. Cache its
    -- scoped projection only inside this coherent read, including an explicit
    -- null for retired entries, rather than rerunning its RLS join per service.
    if cardinality(missing_ids)>0 then
      addon_cache:=addon_cache||(select jsonb_object_agg(id::text,'null'::jsonb) from unnest(missing_ids) id);
      with additions as materialized (
        select a.id,a.display_order,jsonb_build_object('addon_id',a.id,'name',a.name,'description',a.description,
          'price_usd',maw3ady_private.booking_money(a.price_usd),'duration_minutes',a.duration_minutes) value
        from public.addons a where a.shop_id=target and a.id=any(missing_ids) and a.is_active and a.archived_at is null
      ) select addon_cache||coalesce(jsonb_object_agg(id::text,jsonb_build_object('value',value,'bytes',octet_length(value::text),'display_order',display_order)),'{}')
        into addon_cache from additions;
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('staff_id',p.id,'name',p.name) order by p.display_order,p.id),'[]') into people from (
      select p.id,p.name,p.display_order from public.staff p join public.staff_services l on l.staff_id=p.id and l.shop_id=p.shop_id
      where l.shop_id=target and l.service_id=s.id and p.is_active and p.archived_at is null
        and (retained or (exists(select 1 from public.staff_booking_publication b where b.staff_id=p.id and b.shop_id=target and b.is_bookable_online)
          and exists(select 1 from public.staff_weekly_hours w where w.staff_id=p.id and w.shop_id=target))) order by p.display_order,p.id limit 51
    ) p;
    if jsonb_array_length(people)>50 then raise sqlstate 'PT422' using message='calculation_limit_exceeded';end if;
    deposit:=jsonb_build_object('required',s.requires_deposit,'amount_usd',case when s.requires_deposit then maw3ady_private.booking_money(s.deposit_amount_usd) end,
      'payment_window_hours',s.window_hours,'instructions',case when s.requires_deposit then s.instructions end,'applies_to_total',true,
      'refundable',s.deposit_refundable,'refund_cutoff_hours',s.deposit_refund_deadline_hours);
    menu_item:=jsonb_build_object('service_id',s.id,'name',s.name,'description',s.description,'category',s.category,
      'price_usd',maw3ady_private.booking_money(s.price_usd),'duration_minutes',s.duration_minutes,'buffer_minutes',s.buffer_minutes,
      'addons','[]'::jsonb,'staff',people,'deposit',deposit,'cancellation_policy','before_start_v1');
    select coalesce(sum((addon_cache->id::text->>'bytes')::integer),0)::integer+greatest(count(*)::integer-1,0)*2 into addon_bytes
      from unnest(addon_ids) id where addon_cache->id::text<>'null'::jsonb;
    -- JSONB uses comma-space between array values. This exact byte sum detects
    -- a known-overflow next item before copying/serializing its large texts.
    item_bytes:=octet_length(menu_item::text)+addon_bytes+case when scanned=0 then 0 else 2 end;
    if result_bytes+item_bytes>786432 then
      if jsonb_array_length(result)=0 then raise sqlstate 'PT422' using message='calculation_limit_exceeded';end if;
      more:=true;exit;
    end if;
    select coalesce(jsonb_agg(addon_cache->id::text->'value' order by (addon_cache->id::text->>'display_order')::integer,id),'[]') into extras
      from unnest(addon_ids) id where addon_cache->id::text<>'null'::jsonb;
    menu_item:=jsonb_set(menu_item,'{addons}',extras);
    result:=result||jsonb_build_array(menu_item);scanned:=scanned+1;result_bytes:=result_bytes+item_bytes;
    last_cursor:=jsonb_build_object('display_order',s.display_order,'service_id',s.id);
  end loop;
  return jsonb_build_object('services',result,'next_cursor',case when more then last_cursor else null end);
end $$;

create function public.public_shop_booking_profile(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare target uuid; stamp timestamptz:=statement_timestamp(); result jsonb;menu jsonb;begin
  perform maw3ady_private.booking_shape(input,array['city_slug','shop_slug']);
  if octet_length(input::text)>1024 or jsonb_typeof(input->'city_slug')<>'string' or jsonb_typeof(input->'shop_slug')<>'string'
    or length(input->>'city_slug') not between 1 and 100 or length(input->>'shop_slug') not between 3 and 50 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  select s.id into target from public.shops s join public.shop_booking_publication p on p.shop_id=s.id and p.is_published
    where s.city_slug=input->>'city_slug' and s.slug=input->>'shop_slug' and maw3ady_private.booking_shop_active(s.id) and maw3ady_private.booking_trial(s.id,stamp)
      and maw3ady_private.booking_locality(s.id);
  if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
  menu:=maw3ady_private.booking_menu(target,false,stamp);
  select jsonb_build_object('shop',jsonb_build_object('shop_id',s.id,'name',s.name,'city',s.city,'city_slug',s.city_slug,'slug',s.slug,'region',s.region,
    'neighborhood',s.neighborhood,'timezone',s.timezone,'categories',(select coalesce(jsonb_agg(category order by category::text),'[]') from public.shop_categories where shop_id=s.id),
    'public_description',p.public_description),'services',menu->'services','services_next_cursor',menu->'next_cursor') into result
    from public.shops s join public.shop_booking_publication p on p.shop_id=s.id where s.id=target;
  if octet_length(result::text)>1048576 then raise sqlstate 'PT422' using message='calculation_limit_exceeded'; end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return result;
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.public_booking_services(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare target uuid;stamp timestamptz:=statement_timestamp();page_size integer;begin
  perform maw3ady_private.booking_shape(input,array['shop_id','cursor','page_size']);target:=maw3ady_private.booking_uuid(input->'shop_id');
  if jsonb_typeof(input->'page_size')<>'number' or input->>'page_size' !~ '^[1-9][0-9]?$' or (input->>'page_size')::integer>50 then raise sqlstate 'PT400' using message='invalid_request';end if;
  page_size:=(input->>'page_size')::integer;
  if not maw3ady_private.booking_shop_active(target) or not maw3ady_private.booking_trial(target,stamp) or not maw3ady_private.booking_locality(target)
    or not exists(select 1 from public.shop_booking_publication where shop_id=target and is_published) then raise sqlstate 'PT404' using message='unavailable';end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return jsonb_build_object('shop_id',target)||maw3ady_private.booking_menu(target,false,stamp,input->'cursor',page_size);
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.appointment_booking_services(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare actor uuid;stamp timestamptz:=statement_timestamp();item uuid;target uuid;a public.appointments%rowtype;customer_user uuid;owner_mode boolean;page_size integer;begin
  perform maw3ady_private.booking_shape(input,array['appointment_id','shop_id','cursor','page_size']);item:=maw3ady_private.booking_uuid(input->'appointment_id');
  if input->'shop_id'<>'null'::jsonb then target:=maw3ady_private.booking_uuid(input->'shop_id');end if;
  if jsonb_typeof(input->'page_size')<>'number' or input->>'page_size' !~ '^[1-9][0-9]?$' or (input->>'page_size')::integer>50 then raise sqlstate 'PT400' using message='invalid_request';end if;
  page_size:=(input->>'page_size')::integer;actor:=maw3ady_private.booking_actor(stamp);if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
  select * into a from public.appointments where id=item and (target is null or shop_id=target);if not found then raise sqlstate 'PT404' using message='unavailable';end if;
  owner_mode:=target is not null and maw3ady_private.booking_owner(a.shop_id,stamp);select user_id into customer_user from public.customers where id=a.customer_id;
  if customer_user is null or (not owner_mode and (target is not null or customer_user<>actor)) then raise sqlstate 'PT404' using message='unavailable';end if;
  if a.status not in ('confirmed','pending_deposit') or not maw3ady_private.booking_holds(item,stamp)
    or not exists(select 1 from public.appointment_revisions where appointment_id=item and revision=a.current_revision and starts_at>stamp)
    then raise sqlstate 'PT409' using message='invalid_transition';end if;
  if not maw3ady_private.booking_shop_active(a.shop_id) or not maw3ady_private.booking_locality(a.shop_id) then raise sqlstate 'PT404' using message='unavailable';end if;
  if not maw3ady_private.booking_customer_eligible(a.customer_id,a.shop_id,stamp) then raise sqlstate 'PT403' using message='booking_not_allowed';end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return jsonb_build_object('mode',case when owner_mode then 'owner' else 'customer' end,'appointment_id',item)
    ||maw3ady_private.booking_menu(a.shop_id,true,stamp,input->'cursor',page_size);
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function maw3ady_private.booking_read_availability(input jsonb,retained boolean) returns jsonb
language plpgsql stable set search_path='' set timezone='UTC' as $$
declare actor uuid; stamp timestamptz:=statement_timestamp(); target uuid; service_id uuid; extras uuid[]; staff_id uuid; day date; excluding uuid;
  row_data record; expected integer; calculated jsonb; slots jsonb; proof text; evaluated boolean:=false;
begin
  if octet_length(input::text)>4096 then raise sqlstate 'PT413' using message='request_too_large'; end if;
  if retained then
    perform maw3ady_private.booking_shape(input,array['appointment_id','expected_version','service_id','addon_ids','staff_id','local_date']);
    excluding:=maw3ady_private.booking_uuid(input->'appointment_id');
    if jsonb_typeof(input->'expected_version')<>'number' or input->>'expected_version' !~ '^[1-9][0-9]{0,9}$'
      or (input->>'expected_version')::numeric>2147483647 then raise sqlstate 'PT400' using message='invalid_request'; end if;
    expected:=(input->>'expected_version')::integer;
  else perform maw3ady_private.booking_shape(input,array['shop_id','service_id','addon_ids','staff_id','local_date']); target:=maw3ady_private.booking_uuid(input->'shop_id'); end if;
  service_id:=maw3ady_private.booking_uuid(input->'service_id'); extras:=maw3ady_private.booking_ids(input->'addon_ids');
  if input->'staff_id'<>'null'::jsonb then staff_id:=maw3ady_private.booking_uuid(input->'staff_id'); end if;
  if jsonb_typeof(input->'local_date')<>'string' or input->>'local_date' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then raise sqlstate 'PT400' using message='invalid_request'; end if;
  begin day:=(input->>'local_date')::date; exception when others then raise sqlstate 'PT400' using message='invalid_request'; end;
  actor:=maw3ady_private.booking_actor(stamp);
  if retained then
    if actor is null then raise sqlstate 'PT401' using message='not_authorized'; end if;
    select a.shop_id,a.customer_id,a.version,c.user_id into row_data from public.appointments a join public.customers c on c.id=a.customer_id where a.id=excluding;
    if not found or (row_data.user_id<>actor and not maw3ady_private.booking_owner(row_data.shop_id,stamp)) then raise sqlstate 'PT404' using message='unavailable'; end if;
    if row_data.version<>expected then raise sqlstate 'PT409' using message='version_conflict'; end if;
    target:=row_data.shop_id;
    if not maw3ady_private.booking_customer_eligible(row_data.customer_id,target,stamp) then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    evaluated:=true;
  elsif actor is not null then
    select id into excluding from public.customers where user_id=actor;
    if excluding is null or not maw3ady_private.booking_customer_eligible(excluding,target,stamp) then raise sqlstate 'PT403' using message='booking_not_allowed'; end if;
    excluding:=null; evaluated:=true;
  end if;
  proof:=nullif(current_setting('request.headers',true),'')::jsonb->>'x-maw3ady-calendar';
  calculated:=maw3ady_private.booking_calculate(target,service_id,extras,staff_id,day,stamp,retained,excluding,proof);
  select coalesce(jsonb_agg(x-array['staff_id','resource_ids'] order by x->>'starts_at'),'[]') into slots from jsonb_array_elements(calculated->'slots') x;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return jsonb_build_object('scope','bookable_slots','evaluated_at',maw3ady_private.preview_iso(stamp),'timezone','Asia/Beirut','local_date',input->'local_date',
    'quote',calculated->'quote','slots',slots,'reservation',false,'customer_eligibility',case when evaluated then 'evaluated' else 'not_evaluated' end);
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.bookable_availability(input jsonb) returns jsonb
language sql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s'
return maw3ady_private.booking_read_availability(input,false);
create function public.appointment_reschedule_availability(input jsonb) returns jsonb
language sql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s'
return maw3ady_private.booking_read_availability(input,true);

create function maw3ady_private.booking_attempt_projection(value public.deposit_attempts,expired boolean) returns jsonb
language sql immutable set search_path='' return jsonb_build_object(
  'attempt_id',value.id,'revision',value.revision,'version',value.version,'amount_usd',maw3ady_private.booking_money(value.amount_usd),
  'payment_deadline',maw3ady_private.preview_iso(value.payment_deadline),'review_state',case when expired then 'released' else value.review_state end,
  'settlement',value.settlement,'received_amount_usd',maw3ady_private.booking_money(value.received_amount_usd),'refundable',value.refundable,
  'refund_cutoff_hours',value.refund_cutoff_hours,'payment_instructions',value.payment_instructions,'current_receipt_id',value.current_receipt_id);
create function maw3ady_private.booking_page(input jsonb,kind text) returns jsonb
language plpgsql stable set search_path='' set timezone='UTC' as $$
declare actor uuid;stamp timestamptz:=statement_timestamp();item uuid;target uuid;a public.appointments%rowtype;customer_user uuid;
  owner_mode boolean;page_size integer;cursor_version integer;cursor_id uuid;rows jsonb;next_cursor jsonb;current_attempt uuid;expired boolean;
begin
  perform maw3ady_private.booking_shape(input,array['appointment_id','shop_id','cursor','page_size']);
  item:=maw3ady_private.booking_uuid(input->'appointment_id');
  if input->'shop_id'<>'null'::jsonb then target:=maw3ady_private.booking_uuid(input->'shop_id'); end if;
  if jsonb_typeof(input->'page_size')<>'number' or input->>'page_size' !~ '^[1-9][0-9]?$' or (input->>'page_size')::integer>50
    then raise sqlstate 'PT400' using message='invalid_request'; end if;
  page_size:=(input->>'page_size')::integer;
  if kind not in ('history','attempts') then raise sqlstate 'PT400' using message='invalid_request'; end if;
  if input->'cursor'<>'null'::jsonb then
    if kind='history' then
      if jsonb_typeof(input->'cursor')<>'number' or input->>'cursor' !~ '^[1-9][0-9]{0,9}$' or (input->>'cursor')::numeric>2147483647
        then raise sqlstate 'PT400' using message='invalid_request'; end if;
      cursor_version:=(input->>'cursor')::integer;
    else
      perform maw3ady_private.booking_shape(input->'cursor',array['revision','attempt_id']);
      if jsonb_typeof(input->'cursor'->'revision')<>'number' or input->'cursor'->>'revision' !~ '^[1-9][0-9]{0,9}$'
        or (input->'cursor'->>'revision')::numeric>2147483647 then raise sqlstate 'PT400' using message='invalid_request'; end if;
      cursor_version:=(input->'cursor'->>'revision')::integer;
      cursor_id:=maw3ady_private.booking_uuid(input->'cursor'->'attempt_id');
    end if;
  end if;
  actor:=maw3ady_private.booking_actor(stamp);if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
  select * into a from public.appointments where id=item and (target is null or shop_id=target);
  if not found then raise sqlstate 'PT404' using message='unavailable';end if;
  owner_mode:=target is not null and maw3ady_private.booking_owner(a.shop_id,stamp);
  select user_id into customer_user from public.customers where id=a.customer_id;
  if customer_user is null or (not owner_mode and (target is not null or customer_user<>actor)) then raise sqlstate 'PT404' using message='unavailable';end if;
  if kind='history' then
    select coalesce(jsonb_agg(jsonb_build_object('operation',p.operation,'revision',p.revision,'version',p.version,'changed_at',maw3ady_private.preview_iso(p.created_at),
      'reason',p.details->>'reason') order by p.version desc),'[]') into rows from
      (select operation,revision,version,created_at,details from public.appointment_history where appointment_id=item
        and (cursor_version is null or version<cursor_version) order by version desc limit page_size+1) p;
    if jsonb_array_length(rows)>page_size then rows:=rows-page_size;next_cursor:=rows->(page_size-1)->'version';end if;
  else
    select current_attempt_id into current_attempt from public.deposit_obligations where appointment_id=item;
    expired:=a.status='pending_deposit' and not maw3ady_private.booking_holds(item,stamp);
    select coalesce(jsonb_agg(maw3ady_private.booking_attempt_projection(p::public.deposit_attempts,expired and p.id=current_attempt) order by p.revision desc,p.id desc),'[]')
      into rows from (select p.* from public.deposit_attempts p where p.appointment_id=item
        and (cursor_id is null or (p.revision,p.id)<(cursor_version,cursor_id)) order by p.revision desc,p.id desc limit page_size+1) p;
    if jsonb_array_length(rows)>page_size then rows:=rows-page_size;next_cursor:=jsonb_build_object(
      'revision',rows->(page_size-1)->'revision','attempt_id',rows->(page_size-1)->'attempt_id');end if;
  end if;
  return jsonb_build_object('mode',case when owner_mode then 'owner' else 'customer' end,'appointment_id',item,'items',rows,'next_cursor',next_cursor);
end $$;
create function public.booking_appointment_history(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$ begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);return maw3ady_private.booking_page(input,'history');
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.booking_deposit_attempts(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$ begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);return maw3ady_private.booking_page(input,'attempts');
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

-- Read exactly one retained revision. Its immutable commercial and allocation
-- facts never grant current action eligibility or replace the operative head.
create function public.booking_appointment_revision(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare actor uuid;stamp timestamptz:=statement_timestamp();item uuid;target uuid;requested_revision integer;
  a public.appointments%rowtype;v public.appointment_revisions%rowtype;customer_user uuid;owner_mode boolean;result jsonb;
begin
  if octet_length(input::text)>4096 then raise sqlstate 'PT413' using message='request_too_large';end if;
  perform maw3ady_private.booking_shape(input,array['appointment_id','shop_id','revision']);
  item:=maw3ady_private.booking_uuid(input->'appointment_id');
  if input->'shop_id'<>'null'::jsonb then target:=maw3ady_private.booking_uuid(input->'shop_id');end if;
  if jsonb_typeof(input->'revision')<>'number' or input->>'revision' !~ '^[1-9][0-9]{0,9}$'
    or (input->>'revision')::numeric>2147483647 then raise sqlstate 'PT400' using message='invalid_request';end if;
  requested_revision:=(input->>'revision')::integer;
  actor:=maw3ady_private.booking_actor(stamp);if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
  select * into a from public.appointments where id=item and (target is null or shop_id=target);
  if not found then raise sqlstate 'PT404' using message='unavailable';end if;
  owner_mode:=target is not null and maw3ady_private.booking_owner(a.shop_id,stamp);
  select user_id into customer_user from public.customers where id=a.customer_id;
  if customer_user is null or (not owner_mode and (target is not null or customer_user<>actor)) then
    raise sqlstate 'PT404' using message='unavailable';end if;
  select * into v from public.appointment_revisions where appointment_id=item and shop_id=a.shop_id and revision=requested_revision;
  if not found then raise sqlstate 'PT404' using message='unavailable';end if;
  result:=jsonb_build_object('mode',case when owner_mode then 'owner' else 'customer' end,'appointment_id',item,'shop_id',a.shop_id,
    'revision',v.revision,'created_at',maw3ady_private.preview_iso(v.created_at),'shop',v.snapshot->'shop',
    'service',v.snapshot->'quote'->'service','addons',v.snapshot->'quote'->'addons','staff',(v.snapshot->'staff')-'version',
    'requested_staff_id',v.requested_staff_id,'starts_at',maw3ady_private.preview_iso(v.starts_at),
    'treatment_ends_at',maw3ady_private.preview_iso(v.treatment_ends_at),'occupied_ends_at',maw3ady_private.preview_iso(v.occupied_ends_at),
    'total_amount_usd',maw3ady_private.booking_money(v.total_amount_usd),'customer_notes',v.customer_notes,
    'deposit_terms',v.snapshot->'quote'->'deposit','cancellation_policy',v.snapshot->'quote'->>'cancellation_policy');
  if owner_mode then
    result:=result||jsonb_build_object('customer',v.snapshot->'customer','resources',coalesce((select jsonb_agg(
      jsonb_build_object('resource_id',r.resource_id,'name',r.name_snapshot,'resource_type',r.resource_type) order by r.resource_type,r.resource_id)
      from public.appointment_resources r where r.appointment_id=item and r.shop_id=a.shop_id and r.revision=v.revision),'[]'));
  end if;
  if octet_length(result::text)>1048576 then raise sqlstate 'PT422' using message='calculation_limit_exceeded';end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);return result;
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.booking_appointment_detail(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare actor uuid; stamp timestamptz:=statement_timestamp(); item uuid; target uuid; a public.appointments%rowtype;
  v public.appointment_revisions%rowtype; c public.customers%rowtype; d public.deposit_obligations%rowtype; t public.deposit_attempts%rowtype;
  owner_mode boolean; live boolean; expired boolean; actions text[]:='{}'; selected_service jsonb;menu_unavailable text;
  result jsonb; deposit jsonb; history jsonb; attempts jsonb;
begin
  perform maw3ady_private.booking_shape(input,array['appointment_id','shop_id']);
  item:=maw3ady_private.booking_uuid(input->'appointment_id');
  if input->'shop_id'<>'null'::jsonb then target:=maw3ady_private.booking_uuid(input->'shop_id'); end if;
  actor:=maw3ady_private.booking_actor(stamp); if actor is null then raise sqlstate 'PT401' using message='not_authorized'; end if;
  select * into a from public.appointments where id=item and (target is null or shop_id=target);
  if not found then raise sqlstate 'PT404' using message='unavailable'; end if;
  owner_mode:=target is not null and maw3ady_private.booking_owner(a.shop_id,stamp);
  select * into c from public.customers where id=a.customer_id;
  if not found or (not owner_mode and (target is not null or c.user_id<>actor)) then raise sqlstate 'PT404' using message='unavailable'; end if;
  select * into v from public.appointment_revisions where appointment_id=item and revision=a.current_revision;
  select * into d from public.deposit_obligations where appointment_id=item;
  select * into t from public.deposit_attempts where id=d.current_attempt_id;
  live:=maw3ady_private.booking_holds(item,stamp); expired:=a.status='pending_deposit' and not live;
  if a.status in ('confirmed','pending_deposit') and not expired then
    if owner_mode or v.starts_at>stamp then actions:=array_append(actions,'cancel'); end if;
    if v.starts_at>stamp and maw3ady_private.booking_shop_active(a.shop_id) and maw3ady_private.booking_locality(a.shop_id)
      and maw3ady_private.booking_customer_eligible(a.customer_id,a.shop_id,stamp) then
      begin selected_service:=maw3ady_private.booking_menu_service(a.shop_id,v.service_id,true,stamp);
      exception when sqlstate 'PT422' then menu_unavailable:='calculation_limit_exceeded';end;
      actions:=array_append(actions,'reschedule');
    end if;
    if owner_mode and a.status='confirmed' and stamp>=v.starts_at then actions:=array_append(actions,'no_show'); end if;
    if owner_mode and a.status='confirmed' and stamp>=v.occupied_ends_at then actions:=array_append(actions,'complete'); end if;
    if a.status='pending_deposit' and t.review_state in ('pending','awaiting_review','rejected') and stamp<t.payment_deadline then
      if c.user_id=actor then actions:=array_append(actions,'upload_receipt'); end if;
      if owner_mode then
        actions:=array_append(actions,'confirm_deposit');
        if t.review_state='awaiting_review' then actions:=array_append(actions,'reject_receipt'); end if;
      end if;
    end if;
  end if;
  if owner_mode then
    if exists(select 1 from public.deposit_attempts p where p.appointment_id=item and p.review_state='released' and p.received_amount_usd=0 and p.settlement='none') then
      actions:=array_append(actions,'acknowledge_late_funds'); end if;
    if exists(select 1 from public.deposit_attempts p where p.appointment_id=item and p.settlement='refund_due') then actions:=array_append(actions,'record_refund'); end if;
  end if;
  if d.id is not null then
    attempts:=maw3ady_private.booking_page(input||jsonb_build_object('cursor',null,'page_size',25),'attempts');
    deposit:=jsonb_build_object('reference',d.reference,'current_attempt_id',d.current_attempt_id,
      'current_attempt',case when t.id is not null then maw3ady_private.booking_attempt_projection(t,expired) else null end,
      'earliest_unpaid_deadline',maw3ady_private.preview_iso((select min(payment_deadline) from public.deposit_attempts where appointment_id=item and received_amount_usd=0)),
      'attempts',attempts->'items','attempts_next_cursor',attempts->'next_cursor');
  end if;
  history:=maw3ady_private.booking_page(input||jsonb_build_object('cursor',null,'page_size',25),'history');
  result:=jsonb_build_object('mode',case when owner_mode then 'owner' else 'customer' end,'appointment_id',item,'shop_id',a.shop_id,'version',a.version,
    'status',case when expired then 'cancelled' else a.status end,'expiry_pending',expired,'created_at',maw3ady_private.preview_iso(a.created_at),'updated_at',maw3ady_private.preview_iso(a.updated_at),
    'shop',v.snapshot->'shop','service',v.snapshot->'quote'->'service','addons',v.snapshot->'quote'->'addons','staff',(v.snapshot->'staff')-'version',
    'requested_staff_id',v.requested_staff_id,'starts_at',maw3ady_private.preview_iso(v.starts_at),'treatment_ends_at',maw3ady_private.preview_iso(v.treatment_ends_at),
    'occupied_ends_at',maw3ady_private.preview_iso(v.occupied_ends_at),'total_amount_usd',maw3ady_private.booking_money(v.total_amount_usd),
    'customer_notes',v.customer_notes,'cancellation_reason',case when expired then 'Deposit deadline expired' else a.cancellation_reason end,
    'deposit',deposit,'actions',to_jsonb(actions),'offering_options',jsonb_build_object('services','[]'::jsonb,'next_cursor',null,'page_loaded',false,
      'selected_service',selected_service,'unavailable_reason',menu_unavailable),'history',history->'items','history_next_cursor',history->'next_cursor');
  if owner_mode then result:=result||jsonb_build_object('customer',v.snapshot->'customer','resources',coalesce((select jsonb_agg(
    jsonb_build_object('resource_id',r.resource_id,'name',r.name_snapshot,'resource_type',r.resource_type) order by r.resource_type,r.resource_id)
    from public.appointment_resources r where r.appointment_id=item and r.revision=a.current_revision),'[]')); end if;
  if octet_length(result::text)>1048576 then raise sqlstate 'PT422' using message='calculation_limit_exceeded'; end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return result;
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

create function public.booking_appointments(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' set timezone='UTC' set statement_timeout='5s' as $$
declare actor uuid; stamp timestamptz:=statement_timestamp(); target uuid; cursor_time timestamptz; cursor_id uuid; page_size integer;
  rows jsonb; next_cursor jsonb; result jsonb;
begin
  perform maw3ady_private.booking_shape(input,array['shop_id','cursor','page_size']);
  actor:=maw3ady_private.booking_actor(stamp); if actor is null then raise sqlstate 'PT401' using message='not_authorized'; end if;
  if input->'shop_id'<>'null'::jsonb then
    target:=maw3ady_private.booking_uuid(input->'shop_id');
    if not maw3ady_private.booking_owner(target,stamp) then raise sqlstate 'PT404' using message='unavailable'; end if;
  end if;
  if jsonb_typeof(input->'page_size')<>'number' or input->>'page_size' !~ '^[1-9][0-9]?$' or (input->>'page_size')::integer>50 then raise sqlstate 'PT400' using message='invalid_request'; end if;
  page_size:=(input->>'page_size')::integer;
  if input->'cursor'<>'null'::jsonb then
    perform maw3ady_private.booking_shape(input->'cursor',array['starts_at','appointment_id']);
    cursor_id:=maw3ady_private.booking_uuid(input->'cursor'->'appointment_id');
    if jsonb_typeof(input->'cursor'->'starts_at')<>'string' or input->'cursor'->>'starts_at' !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?Z$' then raise sqlstate 'PT400' using message='invalid_request'; end if;
    begin cursor_time:=(input->'cursor'->>'starts_at')::timestamptz; exception when others then raise sqlstate 'PT400' using message='invalid_request'; end;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('appointment_id',x.id,'version',x.version,'status',x.status,'starts_at',maw3ady_private.preview_iso(x.starts_at),
    'occupied_ends_at',maw3ady_private.preview_iso(x.occupied_ends_at),'shop_name',x.snapshot->'shop'->>'name','service_name',x.snapshot->'quote'->'service'->>'name',
    'staff_name',x.snapshot->'staff'->>'name','total_amount_usd',maw3ady_private.booking_money(x.total_amount_usd)) order by x.starts_at,x.id),'[]') into rows
    from (select a.id,a.version,case when a.status='pending_deposit' and not maw3ady_private.booking_holds(a.id,stamp) then 'cancelled' else a.status end status,
      v.starts_at,v.occupied_ends_at,v.snapshot,v.total_amount_usd from public.appointments a join public.appointment_revisions v on v.appointment_id=a.id and v.revision=a.current_revision
      join public.customers c on c.id=a.customer_id where ((target is not null and a.shop_id=target) or(target is null and c.user_id=actor))
      and (cursor_id is null or (v.starts_at,a.id)>(cursor_time,cursor_id)) order by v.starts_at,a.id limit page_size+1) x;
  if jsonb_array_length(rows)>page_size then
    rows:=rows-(jsonb_array_length(rows)-1); next_cursor:=jsonb_build_object('starts_at',rows->(page_size-1)->'starts_at','appointment_id',rows->(page_size-1)->'appointment_id');
  end if;
  result:=jsonb_build_object('mode',case when target is null then 'customer' else 'owner' end,'shop_id',target,'appointments',rows,'next_cursor',next_cursor);
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true); return result;
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

-- All callable code is owned by a deliberately narrow capability. Private
-- helpers are invoked only inside a checked definer boundary, never by clients.
do $$ begin execute format('grant maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job to %I with inherit true,set true',current_user); end $$;
grant create on schema public,maw3ady_private to maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job,maw3ady_booking_identity;
do $$ declare f record; recipient text; begin
  for f in select p.oid::regprocedure signature,n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where
    (n.nspname='public' and p.proname in ('public_shop_booking_profile','public_booking_services','appointment_booking_services','bookable_availability','appointment_reschedule_availability','booking_command','booking_appointments','booking_appointment_detail','booking_appointment_history','booking_appointment_revision','booking_deposit_attempts'))
    or (n.nspname='maw3ady_private' and p.proname in ('booking_read_scope','booking_authorized_read_shop','booking_appointment_access','booking_revision_access','booking_new_customer','booking_calculate','booking_immutable','booking_attempt_terms','booking_obligation_terms','booking_head_identity','booking_event_audit','booking_uuid','booking_ids','booking_shape',
      'booking_money','booking_occupies','booking_customer_refundable','booking_holds','booking_locality','booking_offering','booking_request','booking_expire','booking_protect_schedule','booking_menu','booking_menu_service','booking_read_availability','booking_attempt_projection','booking_page')) loop
    execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
    recipient:=case when f.proname in ('booking_read_scope','booking_authorized_read_shop','booking_appointment_access','booking_revision_access','booking_new_customer') then 'maw3ady_booking_identity'
      when f.proname in ('booking_command','booking_event_audit') then 'maw3ady_booking_command' when f.proname='booking_expire' then 'maw3ady_booking_job' else 'maw3ady_booking_read' end;
    execute format('alter function %s owner to %I',f.signature,recipient);
    if f.nspname='maw3ady_private' and f.proname not in ('booking_event_audit','booking_expire','booking_protect_schedule','booking_immutable','booking_attempt_terms','booking_obligation_terms','booking_head_identity') then
      if f.proname='booking_authorized_read_shop' then
        execute format('grant execute on function %s to maw3ady_booking_read,maw3ady_booking_command',f.signature);
      else execute format('grant execute on function %s to maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job',f.signature);end if;
    end if;
  end loop;
end $$;
revoke create on schema public,maw3ady_private from maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job,maw3ady_booking_identity;
grant execute on function public.public_shop_booking_profile(jsonb),public.public_booking_services(jsonb),public.bookable_availability(jsonb) to anon,authenticated;
grant execute on function public.appointment_reschedule_availability(jsonb),public.appointment_booking_services(jsonb),public.booking_command(jsonb),public.booking_appointments(jsonb),public.booking_appointment_detail(jsonb),public.booking_appointment_history(jsonb),public.booking_appointment_revision(jsonb),public.booking_deposit_attempts(jsonb) to authenticated;
do $$ begin execute format('revoke maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_job,maw3ady_preview_read,maw3ady_hours_read,maw3ady_hours_command,maw3ady_staff_schedule_command,maw3ady_booking_identity from %I',current_user); end $$;
notify pgrst,'reload schema';
commit;
