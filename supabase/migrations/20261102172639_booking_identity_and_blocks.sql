begin;

-- Dedicated capabilities: never login, inherit an application role, or bypass RLS.
create role maw3ady_booking_identity nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_command nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_catalog nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_job nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
do $$ begin execute format('grant maw3ady_preview_read,maw3ady_service_identity,maw3ady_service_read,maw3ady_hours_read,maw3ady_hours_command,maw3ady_booking_identity,maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_catalog,maw3ady_booking_job to %I with inherit true,set true',current_user); end $$;
grant usage on schema public,maw3ady_private to maw3ady_booking_identity,maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_catalog,maw3ady_booking_job;
-- Managed Auth schema grants remain platform-owned. Parsed SQL bodies below
-- bind the exact relations/functions without a command-role schema grant.
grant execute on function maw3ady_private.preview_actor(timestamptz),maw3ady_private.preview_iso(timestamptz),maw3ady_private.service_trial_access(timestamptz,timestamptz,timestamptz,text,boolean,timestamptz) to maw3ady_booking_identity;
grant execute on function maw3ady_private.hours_fields(jsonb),maw3ady_private.hours_bounds(jsonb,timestamptz),maw3ady_private.hours_iso(timestamptz),maw3ady_private.service_text(text,integer,integer),maw3ady_private.hours_date(text),maw3ady_private.hours_zone(),maw3ady_private.hours_timed(text,text),maw3ady_private.hours_day_boundary(date),maw3ady_private.hours_offset(timestamptz) to maw3ady_booking_catalog;
grant usage on type public.shop_status,public.shop_member_role,public.subscription_status,public.admin_role to maw3ady_booking_identity;
grant select(id,status,deleted_at,approved_at,approved_by,created_at) on public.shops to maw3ady_booking_identity;
grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_booking_identity;
grant select(shop_id,outcome,decided_at,actor_admin_id) on maw3ady_private.shop_application_decisions to maw3ady_booking_identity;
grant select(shop_id,status,trial_started_at,trial_ends_at,current_period_start,current_period_end,cancel_at_period_end,cancelled_at,cancellation_reason,suspended_at,suspended_by,suspension_reason,grace_period_ends_at,annual_refund_used,annual_refund_used_at) on public.subscriptions to maw3ady_booking_identity;
grant select(id,user_id,role,is_active) on public.admin_users to maw3ady_booking_identity;
grant select(id,email,email_confirmed_at,deleted_at,is_anonymous,banned_until) on auth.users to maw3ady_booking_identity;
grant select(id,user_id,aal,factor_id,not_after) on auth.sessions to maw3ady_booking_identity;
grant select(id,user_id,factor_type,status) on auth.mfa_factors to maw3ady_booking_identity;
-- These policies belong only to a non-callable identity capability. Helpers expose
-- booleans or the current actor's email, never a directory or raw approval facts.
create policy booking_identity_shop on public.shops for select to maw3ady_booking_identity using(true);
create policy booking_identity_members on public.shop_members for select to maw3ady_booking_identity using(true);
create policy booking_identity_approval on maw3ady_private.shop_application_decisions for select to maw3ady_booking_identity using(true);
create policy booking_identity_trial on public.subscriptions for select to maw3ady_booking_identity using(true);
create policy booking_identity_admin on public.admin_users for select to maw3ady_booking_identity using(user_id=auth.uid());
create policy booking_identity_user on auth.users for select to maw3ady_booking_identity using(id=auth.uid() or exists(select 1 from public.admin_users a where a.user_id=auth.uid() and a.role='owner' and a.is_active));
create policy booking_identity_session on auth.sessions for select to maw3ady_booking_identity using(user_id=auth.uid());
create policy booking_identity_factor on auth.mfa_factors for select to maw3ady_booking_identity using(user_id=auth.uid());

create function maw3ady_private.booking_actor(stamp timestamptz) returns uuid
language sql stable security definer set search_path = '' return maw3ady_private.preview_actor(stamp);
create function maw3ady_private.booking_shop_active(target uuid) returns boolean
language sql stable security definer set search_path = '' return exists(
 select 1 from public.shops s join maw3ady_private.shop_application_decisions d on d.shop_id=s.id
 where s.id=target and s.status='active' and s.deleted_at is null and d.outcome='active'
 and d.decided_at=s.approved_at and d.actor_admin_id=s.approved_by);
create function maw3ady_private.booking_owner(target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path = '' return
 maw3ady_private.booking_actor(stamp) is not null and maw3ady_private.booking_shop_active(target)
 and exists(select 1 from public.shop_members m where m.shop_id=target and m.user_id=auth.uid() and m.role='owner' and m.is_active and m.accepted_at is not null);
create function maw3ady_private.booking_trial(target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path = '' return coalesce((
 select maw3ady_private.service_trial_access(s.created_at,b.trial_started_at,b.trial_ends_at,b.status::text,
 b.current_period_start is null and b.current_period_end is null and not b.cancel_at_period_end and b.cancelled_at is null and b.cancellation_reason is null
 and b.suspended_at is null and b.suspended_by is null and b.suspension_reason is null and b.grace_period_ends_at is null and not b.annual_refund_used and b.annual_refund_used_at is null,stamp)='trial_available'
 from public.shops s join public.subscriptions b on b.shop_id=s.id where s.id=target),false);
create function maw3ady_private.booking_admin(stamp timestamptz,owner_only boolean default false) returns boolean
language sql stable security definer set search_path = '' return
 maw3ady_private.booking_actor(stamp) is not null and auth.jwt()->>'aal'='aal2'
 and coalesce(auth.jwt()->'amr' @> '[{"method":"totp"}]'::jsonb,false)
 and exists(select 1 from public.admin_users a where a.user_id=auth.uid() and a.is_active and (not owner_only or a.role='owner'))
 and exists(select 1 from auth.sessions s join auth.mfa_factors f on f.id=s.factor_id and f.user_id=s.user_id
 where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>stamp)
 and s.aal='aal2' and f.factor_type='totp' and f.status='verified');
create function maw3ady_private.booking_email(target uuid) returns text
language sql stable security definer set search_path = '' return
 (select email from auth.users where id=target and id=maw3ady_private.booking_actor(statement_timestamp()));
create function maw3ady_private.booking_customer_guard(target uuid) returns void
language sql volatile set search_path = '' as $$ select pg_advisory_xact_lock(hashtextextended('maw3ady.booking.customer:'||target::text,0)); $$;

create table public.customers (
 id uuid primary key default gen_random_uuid(), user_id uuid not null unique references auth.users(id),
 full_name text not null check(char_length(full_name) between 2 and 100 and full_name=btrim(full_name,E' \t\r\n') and full_name !~ '[[:cntrl:]]'),
 phone text not null check(phone ~ '^\+[1-9][0-9]{7,14}$'), version integer not null default 1 check(version>0),
 created_at timestamptz not null, updated_at timestamptz not null, unique(id,user_id)
);
create table public.shop_customers (
 shop_id uuid not null references public.shops(id),customer_id uuid not null references public.customers(id),created_at timestamptz not null,
 primary key(shop_id,customer_id)
);
create table public.shop_customer_blocks (
 shop_id uuid not null, customer_id uuid not null, user_id uuid not null,
 version integer not null check(version>0),is_blocked boolean not null,reason text not null check(char_length(reason) between 5 and 500 and reason !~ '[[:cntrl:]]'),
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null,
 primary key(shop_id,customer_id),unique(shop_id,user_id),
 foreign key(shop_id,customer_id) references public.shop_customers(shop_id,customer_id),foreign key(customer_id,user_id) references public.customers(id,user_id)
);
create table public.platform_customer_blocks (
 user_id uuid primary key references auth.users(id),version integer not null check(version>0),is_blocked boolean not null,
 reason text not null check(char_length(reason) between 5 and 500 and reason !~ '[[:cntrl:]]'),
 updated_by uuid not null references auth.users(id),updated_at timestamptz not null
);
create table maw3ady_private.booking_identity_history (
 id uuid primary key default gen_random_uuid(),actor_user_id uuid not null references auth.users(id),user_id uuid not null references auth.users(id),
 shop_id uuid references public.shops(id),operation text not null,version integer not null, snapshot jsonb not null,created_at timestamptz not null
);
create table maw3ady_private.booking_identity_receipts (
 actor_user_id uuid not null references auth.users(id),request_id uuid not null,payload_hash text not null check(payload_hash ~ '^[a-f0-9]{64}$'),
 result jsonb not null,created_at timestamptz not null,primary key(actor_user_id,request_id)
);
create index shop_customers_customer_idx on public.shop_customers(customer_id,shop_id);
create index booking_identity_history_target_idx on maw3ady_private.booking_identity_history(user_id,shop_id,created_at,id);
do $$ declare rel text; begin
 foreach rel in array array['public.customers','public.shop_customers','public.shop_customer_blocks','public.platform_customer_blocks','maw3ady_private.booking_identity_history','maw3ady_private.booking_identity_receipts'] loop
 execute format('alter table %s enable row level security',rel);execute format('alter table %s force row level security',rel);
 execute format('revoke all on %s from public,anon,authenticated,service_role',rel);
 end loop;
end $$;

grant select(id,user_id,full_name,phone,version,created_at,updated_at) on public.customers to maw3ady_booking_identity,maw3ady_booking_read,maw3ady_booking_command;
grant select(shop_id,customer_id,created_at) on public.shop_customers to maw3ady_booking_identity,maw3ady_booking_read,maw3ady_booking_command;
grant insert(shop_id,customer_id,created_at) on public.shop_customers to maw3ady_booking_command;
grant insert(id,user_id,full_name,phone,version,created_at,updated_at),update(full_name,phone,version,updated_at) on public.customers to maw3ady_booking_identity;
grant select,insert,update on public.shop_customer_blocks,public.platform_customer_blocks to maw3ady_booking_identity;
grant select,insert on maw3ady_private.booking_identity_receipts to maw3ady_booking_identity;
grant insert on maw3ady_private.booking_identity_history to maw3ady_booking_identity;
create policy customer_identity_read on public.customers for select to maw3ady_booking_identity using(true);
create policy customer_identity_insert on public.customers for insert to maw3ady_booking_identity with check(user_id=auth.uid());
create policy customer_identity_update on public.customers for update to maw3ady_booking_identity using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy relation_identity_read on public.shop_customers for select to maw3ady_booking_identity using(true);
create policy shop_block_identity on public.shop_customer_blocks to maw3ady_booking_identity using(true) with check(updated_by=auth.uid() and maw3ady_private.booking_owner(shop_id,statement_timestamp()));
create policy platform_block_identity on public.platform_customer_blocks to maw3ady_booking_identity using(true) with check(updated_by=auth.uid() and maw3ady_private.booking_admin(statement_timestamp(),true));
create policy identity_receipt_own on maw3ady_private.booking_identity_receipts to maw3ady_booking_identity using(actor_user_id=auth.uid()) with check(actor_user_id=auth.uid());
create policy identity_history_append on maw3ady_private.booking_identity_history for insert to maw3ady_booking_identity with check(actor_user_id=auth.uid());

-- Current verified account facts are needed when an owner moves an existing
-- customer's booking; no live customer session is required for that owner action.
create policy booking_customer_identity_facts on auth.users for select to maw3ady_booking_identity using(exists(
 select 1 from public.customers c join public.shop_customers sc on sc.customer_id=c.id
 where c.user_id=auth.users.id and maw3ady_private.booking_owner(sc.shop_id,statement_timestamp())));
create function maw3ady_private.booking_customer_eligible(target uuid,shop uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path = '' return exists(
 select 1 from public.customers c join auth.users u on u.id=c.user_id where c.id=target
 and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and(u.banned_until is null or u.banned_until<=stamp)
 and not exists(select 1 from public.platform_customer_blocks b where b.user_id=c.user_id and b.is_blocked)
 and not exists(select 1 from public.shop_customer_blocks b where b.user_id=c.user_id and b.shop_id=shop and b.is_blocked));
create function maw3ady_private.booking_customer_access(target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path = '' return maw3ady_private.booking_actor(stamp) is not null and exists(
 select 1 from public.customers c where c.id=target and (c.user_id=auth.uid() or exists(select 1 from public.shop_customers sc where sc.customer_id=c.id and maw3ady_private.booking_owner(sc.shop_id,stamp))));
create policy customer_booking_read on public.customers for select to maw3ady_booking_read,maw3ady_booking_command using(maw3ady_private.booking_customer_access(id,statement_timestamp()));
create policy relation_booking_read on public.shop_customers for select to maw3ady_booking_read,maw3ady_booking_command using(maw3ady_private.booking_owner(shop_id,statement_timestamp()) or exists(select 1 from public.customers c where c.id=customer_id and c.user_id=maw3ady_private.booking_actor(statement_timestamp())));
create policy relation_booking_insert on public.shop_customers for insert to maw3ady_booking_command with check(maw3ady_private.booking_shop_active(shop_id) and exists(select 1 from public.customers c where c.id=customer_id and c.user_id=maw3ady_private.booking_actor(statement_timestamp())));

create function public.customer_booking_profile() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=maw3ady_private.booking_actor(statement_timestamp());result jsonb;
begin
 if actor is null then raise sqlstate 'PT401' using message='not_authorized'; end if;
 select jsonb_build_object('id',id,'full_name',full_name,'phone',phone,'version',version) into result from public.customers where user_id=actor;
 return jsonb_build_object('customer',result);
end $$;
create function public.customer_booking_profile_command(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' set lock_timeout='5s' as $$
declare actor uuid;request uuid;expected integer;name text;contact_phone text;stamp timestamptz;fingerprint text;prior record;c record;result jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 actor:=maw3ady_private.booking_actor(clock_timestamp());
 if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>8192 or not(input ?& array['request_id','expected_version','full_name','phone']) or (select count(*) from jsonb_object_keys(input))<>4
 or jsonb_typeof(input->'request_id')<>'string' or input->>'request_id' !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
 or jsonb_typeof(input->'full_name')<>'string' or jsonb_typeof(input->'phone')<>'string' then raise sqlstate 'PT400' using message='invalid_request';end if;
 request:=(input->>'request_id')::uuid;name:=btrim(input->>'full_name',E' \t\r\n');contact_phone:=btrim(input->>'phone',E' \t\r\n');
 if char_length(name) not between 2 and 100 or name ~ '[[:cntrl:]]' or contact_phone !~ '^\+[1-9][0-9]{7,14}$' or not(jsonb_typeof(input->'expected_version')='null' or (case when jsonb_typeof(input->'expected_version')='number' and input->>'expected_version' ~ '^[1-9][0-9]{0,9}$' then (input->>'expected_version')::numeric<=2147483647 else false end)) then raise sqlstate 'PT400' using message='invalid_request';end if;
 expected:=(input->>'expected_version')::integer;
 fingerprint:=encode(sha256(convert_to(jsonb_build_object('operation','customer_profile','full_name',name,'phone',contact_phone,'expected_version',expected)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking.identity:'||actor::text||':'||request::text,0));
 perform maw3ady_private.booking_customer_guard(actor);
 select clock_timestamp() into stamp;
 if maw3ady_private.booking_actor(stamp) is distinct from actor then raise sqlstate 'PT401' using message='not_authorized';end if;
 select * into prior from maw3ady_private.booking_identity_receipts where actor_user_id=actor and request_id=request;
 if found then
 if prior.payload_hash<>fingerprint then raise sqlstate 'PT409' using message='request_key_reused';end if;
 return prior.result||'{"replayed":true}'::jsonb;end if;
 select * into c from public.customers where user_id=actor;
 if (found and c.version is distinct from expected) or (not found and expected is not null) then raise sqlstate 'PT409' using message='version_conflict';end if;
 if c.id is null then
 insert into public.customers(user_id,full_name,phone,created_at,updated_at) values(actor,name,contact_phone,stamp,stamp) returning * into c;
 else
 if c.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 update public.customers set full_name=name,phone=contact_phone,version=version+1,updated_at=stamp where id=c.id returning * into c;
 end if;
 result:=jsonb_build_object('customer_id',c.id,'version',c.version,'changed_at',maw3ady_private.preview_iso(stamp),'replayed',false);
 insert into maw3ady_private.booking_identity_history(actor_user_id,user_id,operation,version,snapshot,created_at) values(actor,actor,'customer_profile',c.version,jsonb_build_object('full_name',name,'phone',contact_phone),stamp);
 insert into maw3ady_private.booking_identity_receipts values(actor,request,fingerprint,result,stamp);
 return result;
end $$;

-- A parsed SQL body binds the managed Auth relation without granting schema
-- creation/access to a command role. Existence remains behind owner-admin MFA.
create function maw3ady_private.booking_block_target_exists(target uuid) returns boolean
language sql stable security definer set search_path='' return
 maw3ady_private.booking_admin(statement_timestamp(),true) and exists(select 1 from auth.users where id=target);
create function public.booking_customer_restriction(input jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid:=maw3ady_private.booking_actor(statement_timestamp());target uuid;shop uuid;b record;
begin
 if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 if input is null or jsonb_typeof(input)<>'object' or (select count(*) from jsonb_object_keys(input))<>2 or not(input ?& array['shop_id','user_id'])
 or jsonb_typeof(input->'user_id')<>'string' or input->>'user_id' !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
 or not(jsonb_typeof(input->'shop_id')='null' or(jsonb_typeof(input->'shop_id')='string' and input->>'shop_id' ~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')) then raise sqlstate 'PT400' using message='invalid_request';end if;
 target:=(input->>'user_id')::uuid;shop:=(input->>'shop_id')::uuid;
 if shop is null then
 if not maw3ady_private.booking_block_target_exists(target) then raise sqlstate 'PT404' using message='unavailable';end if;
 select version,is_blocked,reason into b from public.platform_customer_blocks where user_id=target;
 else
 if not maw3ady_private.booking_owner(shop,statement_timestamp()) or not exists(select 1 from public.shop_customers sc join public.customers c on c.id=sc.customer_id where sc.shop_id=shop and c.user_id=target) then raise sqlstate 'PT404' using message='unavailable';end if;
 select version,is_blocked,reason into b from public.shop_customer_blocks where shop_id=shop and user_id=target;
 end if;
 return jsonb_build_object('user_id',target,'shop_id',shop,'version',b.version,'is_blocked',coalesce(b.is_blocked,false),'reason',b.reason);
end $$;
create function public.booking_customer_block(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' set lock_timeout='5s' as $$
declare actor uuid;request uuid;target uuid;shop uuid;operation text;reason text;expected integer;blocked boolean;fingerprint text;prior record;current_state jsonb;version integer;stamp timestamptz;result jsonb;customer uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 actor:=maw3ady_private.booking_actor(clock_timestamp());if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>8192 or (select count(*) from jsonb_object_keys(input))<>6 or not(input ?& array['request_id','operation','shop_id','user_id','expected_version','reason']) then raise sqlstate 'PT400' using message='invalid_request';end if;
 if jsonb_typeof(input->'request_id')<>'string' or input->>'request_id' !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' or jsonb_typeof(input->'reason')<>'string'
 or not(jsonb_typeof(input->'expected_version')='null' or(case when jsonb_typeof(input->'expected_version')='number' and input->>'expected_version' ~ '^[1-9][0-9]{0,9}$' then (input->>'expected_version')::numeric<=2147483647 else false end)) then raise sqlstate 'PT400' using message='invalid_request';end if;
 -- Strict target parser and current scope authorization also apply before waiting.
 current_state:=public.booking_customer_restriction(jsonb_build_object('shop_id',input->'shop_id','user_id',input->'user_id'));
 target:=(current_state->>'user_id')::uuid;shop:=(current_state->>'shop_id')::uuid;request:=(input->>'request_id')::uuid;expected:=(input->>'expected_version')::integer;
 operation:=input->>'operation';reason:=btrim(input->>'reason',E' \t\r\n');
 if operation is null or jsonb_typeof(input->'operation')<>'string' or operation not in ('shop_block','shop_unblock','platform_block','platform_unblock') or (shop is null)<>(operation like 'platform_%') or char_length(reason) not between 5 and 500 or reason ~ '[[:cntrl:]]' then raise sqlstate 'PT400' using message='invalid_request';end if;
 blocked:=operation in('shop_block','platform_block');
 fingerprint:=encode(sha256(convert_to(jsonb_build_object('operation',operation,'user_id',target,'shop_id',shop,'expected_version',expected,'reason',reason)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking.identity:'||actor::text||':'||request::text,0));
 perform maw3ady_private.booking_customer_guard(target);
 if shop is not null then
 perform 1 from public.shops where id=shop for update;
 perform 1 from public.shop_members where shop_id=shop and user_id=actor order by id for update;
 perform 1 from public.shop_customers sc join public.customers c on c.id=sc.customer_id
 where sc.shop_id=shop and c.user_id=target for update of sc;
 end if;
 select clock_timestamp() into stamp;
 if maw3ady_private.booking_actor(stamp) is distinct from actor or (shop is null and not maw3ady_private.booking_admin(stamp,true)) or(shop is not null and not maw3ady_private.booking_owner(shop,stamp)) then raise sqlstate 'PT401' using message='not_authorized';end if;
 current_state:=public.booking_customer_restriction(jsonb_build_object('shop_id',shop,'user_id',target));
 select * into prior from maw3ady_private.booking_identity_receipts where actor_user_id=actor and request_id=request;
 if found then if prior.payload_hash<>fingerprint then raise sqlstate 'PT409' using message='request_key_reused';end if;return prior.result||'{"replayed":true}'::jsonb;end if;
 if (current_state->>'version')::integer is distinct from expected then raise sqlstate 'PT409' using message='version_conflict';end if;
 if expected=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 version:=coalesce(expected,0)+1;
 if shop is null then
 insert into public.platform_customer_blocks values(target,version,blocked,reason,actor,stamp) on conflict(user_id) do update set version=excluded.version,is_blocked=excluded.is_blocked,reason=excluded.reason,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
 else
 select id into customer from public.customers where user_id=target;
 insert into public.shop_customer_blocks values(shop,customer,target,version,blocked,reason,actor,stamp) on conflict(shop_id,customer_id) do update set version=excluded.version,is_blocked=excluded.is_blocked,reason=excluded.reason,updated_by=excluded.updated_by,updated_at=excluded.updated_at;
 end if;
 result:=jsonb_build_object('user_id',target,'shop_id',shop,'version',version,'is_blocked',blocked,'changed_at',maw3ady_private.preview_iso(stamp),'replayed',false);
 insert into maw3ady_private.booking_identity_history(actor_user_id,user_id,shop_id,operation,version,snapshot,created_at) values(actor,target,shop,operation,version,jsonb_build_object('is_blocked',blocked,'reason',reason),stamp);
 insert into maw3ady_private.booking_identity_receipts values(actor,request,fingerprint,result,stamp);
 return result;
end $$;
-- A shop lock is not a shop update capability.
create function maw3ady_private.booking_identity_immutable() returns trigger
language plpgsql set search_path='' as $$ begin raise sqlstate '42501' using message='Immutable identity history';end $$;
create trigger immutable_identity_history before update or delete on maw3ady_private.booking_identity_history for each row execute function maw3ady_private.booking_identity_immutable();
create trigger immutable_identity_history_truncate before truncate on maw3ady_private.booking_identity_history for each statement execute function maw3ady_private.booking_identity_immutable();
create trigger immutable_identity_receipts before update or delete on maw3ady_private.booking_identity_receipts for each row execute function maw3ady_private.booking_identity_immutable();
create trigger immutable_identity_receipts_truncate before truncate on maw3ady_private.booking_identity_receipts for each statement execute function maw3ady_private.booking_identity_immutable();
grant update(id) on public.shops to maw3ady_booking_identity;
create policy booking_identity_shop_lock on public.shops for update to maw3ady_booking_identity using(maw3ady_private.booking_owner(id,statement_timestamp())) with check(false);
grant update(id) on public.shop_members to maw3ady_booking_identity;
create policy booking_identity_member_lock on public.shop_members for update to maw3ady_booking_identity
 using(user_id=maw3ady_private.booking_actor(statement_timestamp()) and maw3ady_private.booking_owner(shop_id,statement_timestamp())) with check(false);
grant update(shop_id) on public.shop_customers to maw3ady_booking_identity;
create policy booking_identity_relation_lock on public.shop_customers for update to maw3ady_booking_identity
 using(maw3ady_private.booking_owner(shop_id,statement_timestamp())) with check(false);

-- Revoke every new function before publishing only the intended RPCs. Ownership
-- transfers are explicit so clean resets never inherit a superuser definer.
do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='maw3ady_private' and p.proname like 'booking_%') or(n.nspname='public' and p.proname in('customer_booking_profile','customer_booking_profile_command','booking_customer_restriction','booking_customer_block')) loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 end loop;
end $$;
grant create on schema public,maw3ady_private to maw3ady_booking_identity;
do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='maw3ady_private' and p.proname like 'booking_%') or(n.nspname='public' and p.proname in('customer_booking_profile','customer_booking_profile_command','booking_customer_restriction','booking_customer_block')) loop
 execute format('alter function %s owner to maw3ady_booking_identity',f.signature);
 end loop;
end $$;
revoke create on schema public,maw3ady_private from maw3ady_booking_identity;
grant execute on function maw3ady_private.booking_actor(timestamptz),maw3ady_private.booking_owner(uuid,timestamptz),maw3ady_private.booking_shop_active(uuid),maw3ady_private.booking_trial(uuid,timestamptz),maw3ady_private.booking_customer_guard(uuid),maw3ady_private.booking_customer_eligible(uuid,uuid,timestamptz),maw3ady_private.booking_customer_access(uuid,timestamptz),maw3ady_private.booking_email(uuid) to maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_catalog,maw3ady_booking_job;
grant execute on function public.customer_booking_profile(),public.customer_booking_profile_command(jsonb),public.booking_customer_restriction(jsonb),public.booking_customer_block(jsonb) to authenticated;
alter function public.customer_booking_profile() set statement_timeout='5s';
alter function public.booking_customer_restriction(jsonb) set statement_timeout='5s';
alter function public.customer_booking_profile_command(jsonb) set statement_timeout='10s';
alter function public.booking_customer_block(jsonb) set statement_timeout='10s';
do $$ begin execute format('revoke maw3ady_preview_read,maw3ady_service_identity,maw3ady_service_read,maw3ady_hours_read,maw3ady_hours_command,maw3ady_booking_identity,maw3ady_booking_read,maw3ady_booking_command,maw3ady_booking_catalog,maw3ady_booking_job from %I',current_user);end $$;
commit;
