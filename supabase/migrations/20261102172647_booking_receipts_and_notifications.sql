begin;
create role maw3ady_booking_receipt nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_receipt_job nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_delivery nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
create role maw3ady_booking_notification_read nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
do $$ begin execute format('grant maw3ady_preview_read,maw3ady_booking_identity,maw3ady_booking_command,maw3ady_booking_job,maw3ady_booking_receipt,maw3ady_booking_receipt_job,maw3ady_booking_delivery,maw3ady_booking_notification_read to %I with inherit true,set true',current_user);end $$;
grant usage on schema public,maw3ady_private to maw3ady_booking_receipt,maw3ady_booking_receipt_job,maw3ady_booking_delivery,maw3ady_booking_notification_read;
grant execute on function maw3ady_private.booking_actor(timestamptz),maw3ady_private.booking_owner(uuid,timestamptz),maw3ady_private.booking_shop_active(uuid),maw3ady_private.booking_customer_guard(uuid),maw3ady_private.preview_iso(timestamptz) to maw3ady_booking_receipt;
grant execute on function maw3ady_private.booking_admin(timestamptz,boolean) to maw3ady_booking_receipt;
grant execute on function maw3ady_private.booking_appointment_access(uuid,uuid,timestamptz),maw3ady_private.booking_read_scope(uuid,timestamptz) to maw3ady_booking_receipt;
create function maw3ady_private.booking_receipt_customer(item uuid,target uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return exists(
 select 1 from public.appointments a join public.customers c on c.id=a.customer_id
 where a.id=item and a.shop_id=target and c.user_id=maw3ady_private.booking_actor(stamp));
revoke all on function maw3ady_private.booking_receipt_customer(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
grant create on schema maw3ady_private to maw3ady_booking_identity;
alter function maw3ady_private.booking_receipt_customer(uuid,uuid,timestamptz) owner to maw3ady_booking_identity;
revoke create on schema maw3ady_private from maw3ady_booking_identity;
grant execute on function maw3ady_private.booking_receipt_customer(uuid,uuid,timestamptz),maw3ady_private.booking_revision_access(uuid,uuid,integer,timestamptz) to maw3ady_booking_receipt;
grant select(id,shop_id,customer_id,current_revision,version,status,created_at,updated_at) on public.appointments to maw3ady_booking_receipt,maw3ady_booking_delivery;
grant select on public.deposit_obligations,public.deposit_attempts to maw3ady_booking_receipt;
grant select(id,user_id) on public.customers to maw3ady_booking_receipt,maw3ady_booking_delivery;
grant select(id,shop_id,user_id,role,is_active,accepted_at) on public.shop_members to maw3ady_booking_delivery;
grant select(id) on public.shops to maw3ady_booking_receipt,maw3ady_booking_receipt_job;
grant update(id) on public.shops to maw3ady_booking_receipt,maw3ady_booking_receipt_job;
grant select(id,current_receipt_id) on public.deposit_attempts to maw3ady_booking_receipt_job;
grant update(version,updated_at) on public.appointments to maw3ady_booking_receipt;
grant update(version,current_receipt_id,review_state,updated_at) on public.deposit_attempts to maw3ady_booking_receipt;
grant insert on public.appointment_history to maw3ady_booking_receipt;
do $$ declare rel text;begin
 foreach rel in array array['public.deposit_obligations','public.deposit_attempts'] loop
 execute format('create policy booking_receipt_read on %s for select to maw3ady_booking_receipt using(maw3ady_private.booking_receipt_customer(appointment_id,shop_id,statement_timestamp()))',rel);end loop;
 foreach rel in array array['public.appointments','public.customers','public.shop_members'] loop
 execute format('create policy booking_delivery_read on %s for select to maw3ady_booking_delivery using(true)',rel);end loop;
end $$;
create policy booking_receipt_customer_read on public.customers for select to maw3ady_booking_receipt using(user_id=maw3ady_private.booking_actor(statement_timestamp()));
create policy booking_receipt_head_read on public.appointments for select to maw3ady_booking_receipt using(maw3ady_private.booking_receipt_customer(id,shop_id,statement_timestamp()));
create policy booking_receipt_shop_read on public.shops for select to maw3ady_booking_receipt using(maw3ady_private.booking_read_scope(id,statement_timestamp()));
create policy booking_receipt_shop_lock on public.shops for update to maw3ady_booking_receipt using(maw3ady_private.booking_read_scope(id,statement_timestamp())) with check(false);
create policy booking_receipt_job_shop_read on public.shops for select to maw3ady_booking_receipt_job using(true);
create policy booking_receipt_job_shop_lock on public.shops for update to maw3ady_booking_receipt_job using(true) with check(false);
create policy booking_receipt_job_reference on public.deposit_attempts for select to maw3ady_booking_receipt_job using(true);
create policy booking_receipt_appointment on public.appointments for update to maw3ady_booking_receipt using(exists(select 1 from public.customers c where c.id=customer_id and c.user_id=maw3ady_private.booking_actor(statement_timestamp()))) with check(exists(select 1 from public.customers c where c.id=customer_id and c.user_id=maw3ady_private.booking_actor(statement_timestamp())));
create policy booking_receipt_attempt on public.deposit_attempts for update to maw3ady_booking_receipt using(maw3ady_private.booking_receipt_customer(appointment_id,shop_id,statement_timestamp())) with check(maw3ady_private.booking_receipt_customer(appointment_id,shop_id,statement_timestamp()));
create policy booking_receipt_history on public.appointment_history for insert to maw3ady_booking_receipt with check(actor_user_id=maw3ady_private.booking_actor(statement_timestamp()) and operation='receipt_uploaded' and maw3ady_private.booking_receipt_customer(appointment_id,shop_id,statement_timestamp()) and maw3ady_private.booking_revision_access(appointment_id,shop_id,revision,statement_timestamp()) and version=(select a.version from public.appointments a where a.id=appointment_id));

create table maw3ady_private.booking_receipt_assets (
 id uuid primary key default gen_random_uuid(),shop_id uuid not null,appointment_id uuid not null,deposit_id uuid not null,attempt_id uuid not null,
 uploader_user_id uuid not null references auth.users(id),request_id uuid not null,payload_hash text not null,
 expected_appointment_version integer not null,expected_attempt_version integer not null,
 object_key text not null unique,byte_size integer not null check(byte_size between 1 and 5242880),
 mime text not null check(mime in('image/jpeg','image/png','image/webp','application/pdf')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),state text not null check(state in('reserved','finalized','abandoned')),
 reserved_at timestamptz not null,expires_at timestamptz not null,ended_at timestamptz,finalized_at timestamptz,
 final_result jsonb,cleanup_state text not null default 'retained' check(cleanup_state in('retained','removing','removed')),cleanup_attempts integer not null default 0,
 unique(uploader_user_id,request_id),unique(id,shop_id,appointment_id),unique(id,attempt_id),
 foreign key(attempt_id,shop_id,appointment_id) references public.deposit_attempts(id,shop_id,appointment_id),
 foreign key(deposit_id,shop_id,appointment_id) references public.deposit_obligations(id,shop_id,appointment_id),
 check(expires_at>reserved_at and expires_at<=reserved_at+interval '15 minutes'),
 check((state='finalized')=(finalized_at is not null)),check((state='finalized')=(final_result is not null))
);
create unique index booking_one_active_upload on maw3ady_private.booking_receipt_assets(deposit_id) where state='reserved';
create index booking_upload_quota on maw3ady_private.booking_receipt_assets(uploader_user_id,reserved_at);
create index booking_upload_cleanup on maw3ady_private.booking_receipt_assets(ended_at) where state='abandoned' and cleanup_state<>'removed';
alter table public.deposit_attempts add constraint deposit_receipt_asset_fk foreign key(current_receipt_id,shop_id,appointment_id) references maw3ady_private.booking_receipt_assets(id,shop_id,appointment_id);
alter table public.deposit_attempts add constraint deposit_receipt_attempt_fk foreign key(current_receipt_id,id) references maw3ady_private.booking_receipt_assets(id,attempt_id);
alter table maw3ady_private.booking_receipt_assets enable row level security;
alter table maw3ady_private.booking_receipt_assets force row level security;
revoke all on maw3ady_private.booking_receipt_assets from public,anon,authenticated,service_role;
grant select,insert on maw3ady_private.booking_receipt_assets to maw3ady_booking_receipt;
grant update(state,ended_at,finalized_at,final_result) on maw3ady_private.booking_receipt_assets to maw3ady_booking_receipt;
grant select on maw3ady_private.booking_receipt_assets to maw3ady_booking_receipt_job;
grant update(state,ended_at,cleanup_state,cleanup_attempts) on maw3ady_private.booking_receipt_assets to maw3ady_booking_receipt_job;
create policy receipt_reserve on maw3ady_private.booking_receipt_assets for insert to maw3ady_booking_receipt with check(state='reserved' and expected_appointment_version>0 and expected_attempt_version>0 and uploader_user_id=maw3ady_private.booking_actor(statement_timestamp()) and maw3ady_private.booking_receipt_customer(appointment_id,shop_id,statement_timestamp()));
create policy receipt_change on maw3ady_private.booking_receipt_assets for update to maw3ady_booking_receipt using(uploader_user_id=maw3ady_private.booking_actor(statement_timestamp())) with check(uploader_user_id=maw3ady_private.booking_actor(statement_timestamp()));
create policy receipt_job_read on maw3ady_private.booking_receipt_assets for select to maw3ady_booking_receipt_job using(true);
create policy receipt_job_change on maw3ady_private.booking_receipt_assets for update to maw3ady_booking_receipt_job using(state<>'finalized') with check(state<>'finalized');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('deposit-receipts','deposit-receipts',false,5242880,array['image/jpeg','image/png','image/webp','application/pdf']);
-- No ordinary storage.objects policy is introduced. Upload, replacement, upsert
-- and delete remain inaccessible to anon/authenticated; only trusted server writes.

create function maw3ady_private.booking_receipt_access(shop uuid,uploader uuid,stamp timestamptz) returns boolean
language sql stable security definer set search_path='' return
 maw3ady_private.booking_actor(stamp) is not null and (uploader=maw3ady_private.booking_actor(stamp)
 or maw3ady_private.booking_admin(stamp,false)
 or(maw3ady_private.booking_shop_active(shop) and exists(select 1 from public.shop_members m where m.shop_id=shop and m.user_id=maw3ady_private.booking_actor(stamp) and m.role in('owner','manager') and m.is_active and m.accepted_at is not null)));
revoke all on function maw3ady_private.booking_receipt_access(uuid,uuid,timestamptz) from public,anon,authenticated,service_role;
grant create on schema maw3ady_private to maw3ady_booking_identity;
alter function maw3ady_private.booking_receipt_access(uuid,uuid,timestamptz) owner to maw3ady_booking_identity;
revoke create on schema maw3ady_private from maw3ady_booking_identity;
grant execute on function maw3ady_private.booking_receipt_access(uuid,uuid,timestamptz) to maw3ady_booking_receipt;
create policy receipt_read on maw3ady_private.booking_receipt_assets for select to maw3ady_booking_receipt using(uploader_user_id=maw3ady_private.booking_actor(statement_timestamp()) or(state='finalized' and maw3ady_private.booking_receipt_access(shop_id,uploader_user_id,statement_timestamp())));

create function public.booking_receipt_reserve(input jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare actor uuid;request uuid;appointment uuid;attempt uuid;expected integer;expected_attempt integer;stamp timestamptz;mime_type text;bytes integer;digest_value text;fingerprint text;asset maw3ady_private.booking_receipt_assets%rowtype;a record;t record;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 actor:=maw3ady_private.booking_actor(clock_timestamp());if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>8192 or (select count(*) from jsonb_object_keys(input))<>8 or not(input ?& array['request_id','appointment_id','attempt_id','expected_version','expected_attempt_version','mime','byte_size','digest']) then raise sqlstate 'PT400' using message='invalid_request';end if;
 if exists(select 1 from jsonb_each(input) v where(v.key in('request_id','appointment_id','attempt_id','mime','digest') and jsonb_typeof(v.value)<>'string') or(v.key in('expected_version','expected_attempt_version','byte_size') and(jsonb_typeof(v.value)<>'number' or v.value::text !~ '^[1-9][0-9]{0,9}$'))) then raise sqlstate 'PT400' using message='invalid_request';end if;
 begin request:=(input->>'request_id')::uuid;appointment:=(input->>'appointment_id')::uuid;attempt:=(input->>'attempt_id')::uuid;
 expected:=(input->>'expected_version')::integer;expected_attempt:=(input->>'expected_attempt_version')::integer;bytes:=(input->>'byte_size')::integer;
 exception when others then raise sqlstate 'PT400' using message='invalid_request';end;
 mime_type:=input->>'mime';digest_value:=input->>'digest';
 if request is null or appointment is null or attempt is null or expected is null or expected<1 or expected_attempt is null or expected_attempt<1 or bytes is null or bytes not between 1 and 5242880 or mime_type is null or mime_type not in('image/png','image/jpeg','image/webp','application/pdf') or digest_value is null or digest_value !~ '^[a-f0-9]{64}$' then raise sqlstate 'PT400' using message='invalid_request';end if;
 fingerprint:=encode(sha256(convert_to(jsonb_build_object('appointment_id',appointment,'attempt_id',attempt,'expected_version',expected,'expected_attempt_version',expected_attempt,'byte_size',bytes,'mime',mime_type,'digest',digest_value)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking.receipt:'||actor::text||':'||request::text,0));
 perform maw3ady_private.booking_customer_guard(actor);
 select ap.id,ap.shop_id,c.user_id into a from public.appointments ap join public.customers c on c.id=ap.customer_id where ap.id=appointment;
 if a.id is null or a.user_id<>actor then raise sqlstate 'PT404' using message='unavailable';end if;
 perform 1 from public.shops where id=a.shop_id for update;
 select clock_timestamp() into stamp;
 if maw3ady_private.booking_actor(stamp) is distinct from actor then raise sqlstate 'PT401' using message='not_authorized';end if;
 select * into asset from maw3ady_private.booking_receipt_assets where uploader_user_id=actor and request_id=request;
 if found then
 if asset.payload_hash<>fingerprint then raise sqlstate 'PT409' using message='request_key_reused';end if;
 return jsonb_build_object('asset_id',asset.id,'object_key',asset.object_key,'state',asset.state,'expires_at',asset.expires_at,'result',asset.final_result,'replayed',true);end if;
 select id,shop_id,current_revision,version,status into a from public.appointments where id=appointment;
 select da.* into t from public.deposit_attempts da join public.deposit_obligations d on d.current_attempt_id=da.id where da.id=attempt and da.appointment_id=appointment;
 if t.id is null or not maw3ady_private.booking_shop_active(a.shop_id) or a.status<>'pending_deposit' or t.review_state not in('pending','awaiting_review','rejected') or t.payment_deadline<=stamp then raise sqlstate 'PT409' using message='invalid_transition';end if;
 if a.version<>expected or t.version<>expected_attempt then raise sqlstate 'PT409' using message='version_conflict';end if;
 update maw3ady_private.booking_receipt_assets set state='abandoned',ended_at=least(expires_at,stamp) where deposit_id=t.deposit_id and state='reserved' and expires_at<=stamp;
 if exists(select 1 from maw3ady_private.booking_receipt_assets where deposit_id=t.deposit_id and state='reserved') then raise sqlstate 'PT409' using message='upload_in_progress';end if;
 if (select count(*) from maw3ady_private.booking_receipt_assets where uploader_user_id=actor and reserved_at>stamp-interval '1 hour')>=5 then raise sqlstate 'PT429' using message='rate_limited';end if;
 asset.id:=gen_random_uuid();
 insert into maw3ady_private.booking_receipt_assets(id,shop_id,appointment_id,deposit_id,attempt_id,uploader_user_id,request_id,payload_hash,expected_appointment_version,expected_attempt_version,object_key,byte_size,mime,digest,state,reserved_at,expires_at)
 values(asset.id,a.shop_id,appointment,t.deposit_id,t.id,actor,request,fingerprint,expected,expected_attempt,
 a.shop_id::text||'/'||appointment::text||'/'||t.id::text||'/'||asset.id::text||case mime_type when 'image/png' then '.png' when 'image/jpeg' then '.jpg' when 'image/webp' then '.webp' else '.pdf' end,
 bytes,mime_type,digest_value,'reserved',stamp,least(stamp+interval '15 minutes',t.payment_deadline)) returning * into asset;
 return jsonb_build_object('asset_id',asset.id,'object_key',asset.object_key,'state',asset.state,'expires_at',asset.expires_at,'result',null,'replayed',false);
exception when lock_not_available or deadlock_detected or query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

-- Only the trusted byte-validating server can attest a finalized object. The
-- provider-verified token's claims are passed by that server, never by a browser.
create function public.booking_receipt_finalize(input jsonb,verified_claims jsonb) returns jsonb
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare prior_claims text;actor uuid;asset maw3ady_private.booking_receipt_assets%rowtype;a record;t public.deposit_attempts%rowtype;stamp timestamptz;result jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 if input is null or jsonb_typeof(input)<>'object' or (select count(*) from jsonb_object_keys(input))<>4 or not(input ?& array['asset_id','digest','byte_size','mime']) or verified_claims is null or jsonb_typeof(verified_claims)<>'object' then raise sqlstate 'PT400' using message='invalid_request';end if;
 prior_claims:=current_setting('request.jwt.claims',true);
 perform set_config('request.jwt.claims',verified_claims::text,true);
 actor:=maw3ady_private.booking_actor(clock_timestamp());if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 select * into asset from maw3ady_private.booking_receipt_assets where id=(input->>'asset_id')::uuid and uploader_user_id=actor;
 if not found then raise sqlstate 'PT404' using message='unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended('maw3ady.booking.receipt:'||actor::text||':'||asset.request_id::text,0));
 perform maw3ady_private.booking_customer_guard(actor);
 perform 1 from public.shops where id=asset.shop_id for update;
 select clock_timestamp() into stamp;
 if maw3ady_private.booking_actor(stamp) is distinct from actor then raise sqlstate 'PT401' using message='not_authorized';end if;
 select * into asset from maw3ady_private.booking_receipt_assets where id=asset.id;
 if input->>'digest' is distinct from asset.digest or (input->>'byte_size')::integer is distinct from asset.byte_size or input->>'mime' is distinct from asset.mime then raise sqlstate 'PT409' using message='request_key_reused';end if;
 if asset.state='finalized' then result:=asset.final_result||'{"replayed":true}'::jsonb;
 else
 select id,shop_id,current_revision,version,status into a from public.appointments where id=asset.appointment_id;
 select da.* into t from public.deposit_attempts da join public.deposit_obligations d on d.current_attempt_id=da.id where da.id=asset.attempt_id;
 if asset.state<>'reserved' or asset.expires_at<=stamp or t.id is null or not maw3ady_private.booking_shop_active(asset.shop_id) or a.status<>'pending_deposit' or t.review_state not in('pending','awaiting_review','rejected') or t.payment_deadline<=stamp then raise sqlstate 'PT409' using message='invalid_transition';end if;
 if a.version<>asset.expected_appointment_version or t.version<>asset.expected_attempt_version then raise sqlstate 'PT409' using message='version_conflict';end if;
 if a.version=2147483647 or t.version=2147483647 then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 update public.deposit_attempts set current_receipt_id=asset.id,review_state='awaiting_review',version=version+1,updated_at=stamp where id=t.id;
 update public.appointments set version=version+1,updated_at=stamp where id=a.id returning id,shop_id,current_revision,version,status into a;
 result:=jsonb_build_object('asset_id',asset.id,'appointment_id',a.id,'version',a.version,'changed_at',maw3ady_private.preview_iso(stamp),'replayed',false);
 update maw3ady_private.booking_receipt_assets set state='finalized',finalized_at=stamp,ended_at=stamp,final_result=result where id=asset.id;
 insert into public.appointment_history(shop_id,appointment_id,actor_user_id,operation,revision,version,details,created_at) values(a.shop_id,a.id,actor,'receipt_uploaded',a.current_revision,a.version,jsonb_build_object('attempt_id',t.id,'asset_id',asset.id),stamp);
 end if;
 perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
 return result;
exception when lock_not_available or deadlock_detected or query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.booking_receipt_abandon(asset_id uuid) returns jsonb
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare actor uuid;asset maw3ady_private.booking_receipt_assets%rowtype;stamp timestamptz;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 actor:=maw3ady_private.booking_actor(clock_timestamp());if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 select * into asset from maw3ady_private.booking_receipt_assets where id=asset_id and uploader_user_id=actor;
 if not found then raise sqlstate 'PT404' using message='unavailable';end if;
 perform maw3ady_private.booking_customer_guard(actor);perform 1 from public.shops where id=asset.shop_id for update;
 select clock_timestamp() into stamp;if maw3ady_private.booking_actor(stamp) is distinct from actor then raise sqlstate 'PT401' using message='not_authorized';end if;
 update maw3ady_private.booking_receipt_assets set state='abandoned',ended_at=least(expires_at,stamp) where id=asset_id and state='reserved';
 return jsonb_build_object('asset_id',asset_id,'abandoned',exists(select 1 from maw3ady_private.booking_receipt_assets where id=asset_id and state='abandoned'));
exception when lock_not_available or deadlock_detected or query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.booking_receipt_download(asset_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare asset maw3ady_private.booking_receipt_assets%rowtype;
begin
 select * into asset from maw3ady_private.booking_receipt_assets where id=asset_id and state='finalized';
 if not found or not maw3ady_private.booking_receipt_access(asset.shop_id,asset.uploader_user_id,statement_timestamp()) then raise sqlstate 'PT404' using message='unavailable';end if;
 return jsonb_build_object('asset_id',asset.id,'object_key',asset.object_key,'mime',asset.mime,'byte_size',asset.byte_size);
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function public.booking_receipt_pending(appointment_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare target uuid;result jsonb;
begin
 if maw3ady_private.booking_actor(statement_timestamp()) is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 select a.shop_id into target from public.appointments a where a.id=booking_receipt_pending.appointment_id
 and maw3ady_private.booking_receipt_customer(a.id,a.shop_id,statement_timestamp());
 if not found then raise sqlstate 'PT404' using message='unavailable';end if;
 select jsonb_build_object('asset_id',r.id,'expires_at',maw3ady_private.preview_iso(r.expires_at)) into result
 from maw3ady_private.booking_receipt_assets r where r.appointment_id=booking_receipt_pending.appointment_id
 and r.uploader_user_id=maw3ady_private.booking_actor(statement_timestamp()) and r.state='reserved' and r.expires_at>statement_timestamp();
 return result;
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;
create function maw3ady_private.booking_end_uploads() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='deposit_attempts' then
 if new.review_state in('released','confirmed') then update maw3ady_private.booking_receipt_assets set state='abandoned',ended_at=clock_timestamp() where attempt_id=new.id and state='reserved';end if;
 elsif tg_table_name='deposit_obligations' and new.current_attempt_id is distinct from old.current_attempt_id then
 update maw3ady_private.booking_receipt_assets set state='abandoned',ended_at=clock_timestamp() where deposit_id=new.id and state='reserved';
 end if;return new;
end $$;
create trigger end_upload_on_attempt after update on public.deposit_attempts for each row execute function maw3ady_private.booking_end_uploads();
create trigger end_upload_on_obligation after update on public.deposit_obligations for each row execute function maw3ady_private.booking_end_uploads();

create function public.booking_receipt_orphans(batch_size integer default 25) returns jsonb
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare target uuid;asset record;stamp timestamptz;result jsonb:='[]';remaining integer:=batch_size;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 if batch_size is null or batch_size not between 1 and 25 then raise sqlstate 'PT400' using message='invalid_request';end if;
 -- Ordered shop guards, before any asset row lock. Only recorded objects are
 -- eligible; an unrecognized bucket object can never be adopted by this worker.
 for target in select distinct shop_id from maw3ady_private.booking_receipt_assets
 where state='abandoned' and cleanup_state<>'removed' and ended_at<=clock_timestamp()-interval '24 hours' order by shop_id limit batch_size loop
 perform 1 from public.shops where id=target for update;
 stamp:=clock_timestamp();
 -- Reservation expiry belongs to the separately bounded expiry worker. This
 -- deletion claim must never mutate an unbounded shop's expired reservations.
 for asset in select a.id,a.object_key from maw3ady_private.booking_receipt_assets a where a.shop_id=target and a.state='abandoned' and a.ended_at<=stamp-interval '24 hours' and a.cleanup_state<>'removed'
 and not exists(select 1 from public.deposit_attempts d where d.current_receipt_id=a.id) order by a.ended_at,a.id limit remaining for update loop
 -- Failed object deletion remains retryable in a later bounded batch. Duplicate
 -- workers may only repeat the idempotent deletion of this immutable exact key.
 update maw3ady_private.booking_receipt_assets set cleanup_state='removing',cleanup_attempts=least(cleanup_attempts::bigint+1,2147483647)::integer where id=asset.id;
 result:=result||jsonb_build_array(jsonb_build_object('asset_id',asset.id,'object_key',asset.object_key));remaining:=remaining-1;
 end loop;
 exit when remaining<=0;
 end loop;return result;
end $$;
create function public.booking_receipt_removed(asset_id uuid) returns boolean
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare asset maw3ady_private.booking_receipt_assets%rowtype;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 select * into asset from maw3ady_private.booking_receipt_assets where id=asset_id;
 if not found then return false;end if;
 perform 1 from public.shops where id=asset.shop_id for update;
 update maw3ady_private.booking_receipt_assets set cleanup_state='removed' where id=asset_id and state='abandoned' and cleanup_state='removing'
 and not exists(select 1 from public.deposit_attempts d where d.current_receipt_id=asset_id);
 return found;
end $$;

-- Notification intent and delivery are different facts. Neither implies an email
-- was sent, and the only implemented delivery channel is this local in-app sink.
create table maw3ady_private.booking_notification_intents (
 id uuid primary key default gen_random_uuid(),event_id uuid not null,shop_id uuid not null,appointment_id uuid not null,
 recipient_user_id uuid not null references auth.users(id),recipient_kind text not null check(recipient_kind in('customer','owner')),
 channel text not null default 'in_app' check(channel='in_app'),operation text not null,revision integer not null,details jsonb not null,created_at timestamptz not null,
 unique(event_id,recipient_user_id,channel),foreign key(event_id,shop_id,appointment_id) references public.appointment_history(id,shop_id,appointment_id)
);
create table maw3ady_private.booking_notification_delivery (
 intent_id uuid primary key references maw3ady_private.booking_notification_intents(id),
 state text not null default 'pending' check(state in('pending','leased','delivered','suppressed','failed')),
 attempts integer not null default 0 check(attempts between 0 and 5),lease_id uuid,lease_until timestamptz,
 updated_at timestamptz not null,reason text
);
create table public.booking_notifications (
 intent_id uuid primary key references maw3ady_private.booking_notification_intents(id),recipient_user_id uuid not null references auth.users(id),
 appointment_id uuid not null references public.appointments(id),operation text not null,created_at timestamptz not null
);
do $$ declare rel text;begin
 foreach rel in array array['maw3ady_private.booking_notification_intents','maw3ady_private.booking_notification_delivery','public.booking_notifications'] loop
 execute format('alter table %s enable row level security',rel);execute format('alter table %s force row level security',rel);
 execute format('revoke all on %s from public,anon,authenticated,service_role',rel);
 execute format('grant select,insert on %s to maw3ady_booking_delivery',rel);
 execute format('create policy delivery_capability on %s to maw3ady_booking_delivery using(true) with check(true)',rel);
 end loop;
end $$;
grant update on maw3ady_private.booking_notification_delivery to maw3ady_booking_delivery;
create index notification_delivery_work on maw3ady_private.booking_notification_delivery(state,lease_until,updated_at);
create index booking_notifications_recipient on public.booking_notifications(recipient_user_id,created_at,intent_id);
create function maw3ady_private.booking_notification_immutable() returns trigger
language plpgsql set search_path='' as $$ begin raise sqlstate '42501' using message='Immutable notification evidence';end $$;
create trigger immutable_booking_notification_intents before update or delete on maw3ady_private.booking_notification_intents for each row execute function maw3ady_private.booking_notification_immutable();
create trigger immutable_booking_notification_intents_truncate before truncate on maw3ady_private.booking_notification_intents for each statement execute function maw3ady_private.booking_notification_immutable();
create trigger immutable_booking_notifications before update or delete on public.booking_notifications for each row execute function maw3ady_private.booking_notification_immutable();
create trigger immutable_booking_notifications_truncate before truncate on public.booking_notifications for each statement execute function maw3ady_private.booking_notification_immutable();
create function maw3ady_private.booking_notification_intent() returns trigger
language plpgsql security definer set search_path='' as $$
declare recipient record;intent uuid;
begin
 for recipient in select distinct on(user_id) user_id,kind from(
 select c.user_id,'customer'::text kind from public.appointments a join public.customers c on c.id=a.customer_id where a.id=new.appointment_id
 union all select m.user_id,'owner'::text from public.shop_members m where m.shop_id=new.shop_id and m.role='owner' and m.is_active and m.accepted_at is not null) r order by user_id,kind loop
 insert into maw3ady_private.booking_notification_intents(event_id,shop_id,appointment_id,recipient_user_id,recipient_kind,operation,revision,details,created_at)
 values(new.id,new.shop_id,new.appointment_id,recipient.user_id,recipient.kind,new.operation,new.revision,new.details,new.created_at)
 on conflict(event_id,recipient_user_id,channel) do nothing returning id into intent;
 if intent is not null then insert into maw3ady_private.booking_notification_delivery(intent_id,updated_at) values(intent,new.created_at);end if;
 end loop;return new;
end $$;
create trigger booking_notification_intent after insert on public.appointment_history for each row execute function maw3ady_private.booking_notification_intent();

grant select(id,email_confirmed_at,deleted_at,banned_until,is_anonymous) on auth.users to maw3ady_booking_identity;
create policy booking_recipient_identity on auth.users for select to maw3ady_booking_identity using(true);
create function maw3ady_private.booking_recipient_active(target uuid,shop uuid,kind text) returns boolean
language sql stable security definer set search_path='' return
 exists(select 1 from auth.users u where u.id=target and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and(u.banned_until is null or u.banned_until<=statement_timestamp()))
 and(kind='customer' or(kind='owner' and maw3ady_private.booking_shop_active(shop) and exists(select 1 from public.shop_members m where m.shop_id=shop and m.user_id=target and m.role='owner' and m.is_active and m.accepted_at is not null)));
revoke all on function maw3ady_private.booking_recipient_active(uuid,uuid,text) from public,anon,authenticated,service_role;
grant create on schema maw3ady_private to maw3ady_booking_identity;
alter function maw3ady_private.booking_recipient_active(uuid,uuid,text) owner to maw3ady_booking_identity;
revoke create on schema maw3ady_private from maw3ady_booking_identity;
grant execute on function maw3ady_private.booking_recipient_active(uuid,uuid,text),maw3ady_private.booking_actor(timestamptz),maw3ady_private.preview_iso(timestamptz) to maw3ady_booking_delivery,maw3ady_booking_notification_read;
grant select on public.booking_notifications to maw3ady_booking_notification_read;
grant select(id,shop_id,recipient_user_id,recipient_kind) on maw3ady_private.booking_notification_intents to maw3ady_booking_notification_read;
create policy notification_read_own on public.booking_notifications for select to maw3ady_booking_notification_read using(recipient_user_id=maw3ady_private.booking_actor(statement_timestamp()));
create policy notification_intent_read_own on maw3ady_private.booking_notification_intents for select to maw3ady_booking_notification_read using(recipient_user_id=maw3ady_private.booking_actor(statement_timestamp()));
create function public.booking_notification_claim(batch_size integer default 25) returns jsonb
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare item record;stamp timestamptz:=clock_timestamp();lease uuid;result jsonb:='[]';
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 if batch_size is null or batch_size not between 1 and 25 then raise sqlstate 'PT400' using message='invalid_request';end if;
 for item in select d.intent_id,d.attempts,i.recipient_user_id,i.shop_id,i.recipient_kind from maw3ady_private.booking_notification_delivery d join maw3ady_private.booking_notification_intents i on i.id=d.intent_id
 where d.state='pending' or(d.state='leased' and d.lease_until<=stamp) order by d.updated_at,d.intent_id limit batch_size for update of d skip locked loop
 if not maw3ady_private.booking_recipient_active(item.recipient_user_id,item.shop_id,item.recipient_kind) then update maw3ady_private.booking_notification_delivery set state='suppressed',lease_id=null,lease_until=null,reason='recipient_unavailable',updated_at=stamp where intent_id=item.intent_id;
 elsif item.attempts>=5 then update maw3ady_private.booking_notification_delivery set state='failed',lease_id=null,lease_until=null,reason='retry_limit',updated_at=stamp where intent_id=item.intent_id;
 else lease:=gen_random_uuid();update maw3ady_private.booking_notification_delivery set state='leased',attempts=attempts+1,lease_id=lease,lease_until=stamp+interval '60 seconds',updated_at=stamp where intent_id=item.intent_id;
 result:=result||jsonb_build_array(jsonb_build_object('intent_id',item.intent_id,'lease_id',lease));end if;
 end loop;return result;
end $$;
create function public.booking_notification_deliver(intent_id uuid,lease_id uuid) returns boolean
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare item record;stamp timestamptz:=clock_timestamp();
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 select d.*,i.recipient_user_id,i.shop_id,i.recipient_kind,i.appointment_id,i.operation,i.created_at into item from maw3ady_private.booking_notification_delivery d join maw3ady_private.booking_notification_intents i on i.id=d.intent_id where d.intent_id=booking_notification_deliver.intent_id for update of d;
 stamp:=clock_timestamp();
 if not found then return false;end if;
 if item.state='delivered' then return true;end if;
 if item.state<>'leased' or item.lease_id is distinct from booking_notification_deliver.lease_id or item.lease_until<=stamp then return false;end if;
 if not maw3ady_private.booking_recipient_active(item.recipient_user_id,item.shop_id,item.recipient_kind) then update maw3ady_private.booking_notification_delivery d set state='suppressed',reason='recipient_unavailable',lease_id=null,lease_until=null,updated_at=stamp where d.intent_id=booking_notification_deliver.intent_id;return false;end if;
 insert into public.booking_notifications values(item.intent_id,item.recipient_user_id,item.appointment_id,item.operation,item.created_at) on conflict do nothing;
 update maw3ady_private.booking_notification_delivery d set state='delivered',lease_id=null,lease_until=null,updated_at=stamp where d.intent_id=booking_notification_deliver.intent_id;
 return true;
end $$;
create function public.customer_booking_notifications(input jsonb default '{"limit":25,"cursor":null}') returns jsonb
language plpgsql stable security definer set search_path='' set statement_timeout='5s' as $$
declare actor uuid:=maw3ady_private.booking_actor(statement_timestamp());items jsonb;cursor_stamp timestamptz;cursor_id uuid;n integer;next_cursor jsonb;
begin
 if actor is null then raise sqlstate 'PT401' using message='not_authorized';end if;
 if input is null or jsonb_typeof(input)<>'object' or octet_length(input::text)>4096 or not(input ?& array['limit','cursor']) or (select count(*) from jsonb_object_keys(input))<>2 then raise sqlstate 'PT400' using message='invalid_request';end if;
 if jsonb_typeof(input->'limit')<>'number' or input->>'limit' !~ '^[1-9][0-9]?$' then raise sqlstate 'PT400' using message='invalid_request';end if;
 n:=(input->>'limit')::integer;if n>50 then raise sqlstate 'PT400' using message='invalid_request';end if;
 if input->'cursor'<>'null'::jsonb then
 if jsonb_typeof(input->'cursor')<>'object' then raise sqlstate 'PT400' using message='invalid_request';end if;
 if (select count(*) from jsonb_object_keys(input->'cursor'))<>2 or not((input->'cursor') ?& array['created_at','intent_id'])
 or jsonb_typeof(input->'cursor'->'created_at')<>'string' or jsonb_typeof(input->'cursor'->'intent_id')<>'string'
 or input->'cursor'->>'created_at' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[.][0-9]{6}Z$'
 or input->'cursor'->>'intent_id' !~* '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' then raise sqlstate 'PT400' using message='invalid_request';end if;
 begin cursor_stamp:=(input->'cursor'->>'created_at')::timestamptz;cursor_id:=(input->'cursor'->>'intent_id')::uuid;
 exception when others then raise sqlstate 'PT400' using message='invalid_request';end;
 if to_char(cursor_stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')<>input->'cursor'->>'created_at' then raise sqlstate 'PT400' using message='invalid_request';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(event) order by event.created_at desc,event.intent_id desc),'[]') into items from(
 select b.intent_id,b.appointment_id,i.shop_id,i.recipient_kind,b.operation,to_char(b.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') created_at from public.booking_notifications b join maw3ady_private.booking_notification_intents i on i.id=b.intent_id
 where b.recipient_user_id=actor and maw3ady_private.booking_recipient_active(actor,i.shop_id,i.recipient_kind)
 and(cursor_stamp is null or (b.created_at,b.intent_id)<(cursor_stamp,cursor_id))
 order by b.created_at desc,b.intent_id desc limit n+1) event;
 if jsonb_array_length(items)>n then
 items:=items-n;
 next_cursor:=jsonb_build_object('created_at',items->(n-1)->'created_at','intent_id',items->(n-1)->'intent_id');
 end if;
 return jsonb_build_object('items',items,'next_cursor',next_cursor);
exception when query_canceled then raise sqlstate 'PT503' using message='temporarily_unavailable';
end $$;

-- Final ownership/grants: service-role is a capability only for validated bytes,
-- orphan cleanup and local delivery. Human read/reserve uses the ordinary token.
do $$ declare f record;recipient text;begin
 for f in select p.oid::regprocedure signature,p.proname,n.nspname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where
 (n.nspname='public' and p.proname in('booking_receipt_reserve','booking_receipt_finalize','booking_receipt_abandon','booking_receipt_download','booking_receipt_pending','booking_receipt_orphans','booking_receipt_removed','booking_notification_claim','booking_notification_deliver','customer_booking_notifications'))
 or(n.nspname='maw3ady_private' and p.proname in('booking_end_uploads','booking_notification_intent','booking_notification_immutable')) loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 recipient:=case when f.proname='customer_booking_notifications' then 'maw3ady_booking_notification_read' when f.proname like 'booking_notification_%' then 'maw3ady_booking_delivery' when f.proname in('booking_end_uploads','booking_receipt_orphans','booking_receipt_removed') then 'maw3ady_booking_receipt_job' else 'maw3ady_booking_receipt' end;
 execute format('grant create on schema public,maw3ady_private to %I',recipient);execute format('alter function %s owner to %I',f.signature,recipient);execute format('revoke create on schema public,maw3ady_private from %I',recipient);
 end loop;
end $$;
grant execute on function public.booking_receipt_reserve(jsonb),public.booking_receipt_abandon(uuid),public.booking_receipt_download(uuid),public.booking_receipt_pending(uuid),public.customer_booking_notifications(jsonb) to authenticated;
grant execute on function public.booking_receipt_finalize(jsonb,jsonb),public.booking_receipt_orphans(integer),public.booking_receipt_removed(uuid),public.booking_notification_claim(integer),public.booking_notification_deliver(uuid,uuid) to service_role;

-- The pinned platform already ships and preloads pg_cron 1.6.4. Enable its SQL
-- objects on this database only; no package installation or global setting change.
create extension if not exists pg_cron with schema pg_catalog;
create function maw3ady_private.booking_expire_uploads(batch_size integer default 25) returns integer
language plpgsql volatile security definer set search_path='' set lock_timeout='5s' set statement_timeout='10s' as $$
declare target uuid;count_changed integer;total integer:=0;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 if batch_size is null or batch_size not between 1 and 25 then raise sqlstate 'PT400' using message='invalid_request';end if;
 for target in select distinct shop_id from maw3ady_private.booking_receipt_assets where state='reserved' and expires_at<=clock_timestamp() order by shop_id limit batch_size loop
 perform 1 from public.shops where id=target for update;
 update maw3ady_private.booking_receipt_assets set state='abandoned',ended_at=expires_at where id in(
 select id from maw3ady_private.booking_receipt_assets where shop_id=target and state='reserved' and expires_at<=clock_timestamp() order by expires_at,id limit batch_size-total);
 get diagnostics count_changed=row_count;total:=total+count_changed;exit when total>=batch_size;
 end loop;return total;
end $$;
revoke all on function maw3ady_private.booking_expire_uploads(integer) from public,anon,authenticated,service_role;
grant create on schema maw3ady_private to maw3ady_booking_receipt_job;
alter function maw3ady_private.booking_expire_uploads(integer) owner to maw3ady_booking_receipt_job;
revoke create on schema maw3ady_private from maw3ady_booking_receipt_job;
create function maw3ady_private.booking_deliver_notifications() returns integer
language plpgsql volatile security definer set search_path='' set statement_timeout='10s' as $$
declare item jsonb;delivered integer:=0;
begin
 if current_setting('transaction_isolation')<>'read committed' then raise sqlstate 'PT503' using message='temporarily_unavailable';end if;
 for item in select value from jsonb_array_elements(public.booking_notification_claim(25)) loop
 begin
 if public.booking_notification_deliver((item->>'intent_id')::uuid,(item->>'lease_id')::uuid) then delivered:=delivered+1;end if;
 exception when query_canceled then
 -- A statement deadline is deliberately caught only around this delivery.
 -- Its subtransaction rolls back the sink, while the prior bounded claim and
 -- completed deliveries remain committed. Stop this batch immediately.
 update maw3ady_private.booking_notification_delivery set reason='delivery_timeout' where intent_id=(item->>'intent_id')::uuid and lease_id=(item->>'lease_id')::uuid and state='leased';
 return delivered;
 when others then
 -- Keep the committed claim/attempt so a transient sink error cannot reset
 -- retries forever. The lease supplies a bounded 60-second retry delay.
 update maw3ady_private.booking_notification_delivery set reason='delivery_failed' where intent_id=(item->>'intent_id')::uuid and lease_id=(item->>'lease_id')::uuid and state='leased';
 end;
 end loop;return delivered;
end $$;
revoke all on function maw3ady_private.booking_deliver_notifications() from public,anon,authenticated,service_role;
grant create on schema maw3ady_private to maw3ady_booking_delivery;
alter function maw3ady_private.booking_deliver_notifications() owner to maw3ady_booking_delivery;
revoke create on schema maw3ady_private from maw3ady_booking_delivery;
do $$ begin
 -- Do not replace/adopt a job that was created outside this forward migration.
 if exists(select 1 from cron.job where jobname in('maw3ady.booking.expiry.v1','maw3ady.booking.upload_expiry.v1','maw3ady.booking.inapp.v1')) then raise exception 'Booking scheduler name collision';end if;
 execute format('grant execute on function maw3ady_private.booking_expire(integer),maw3ady_private.booking_expire_uploads(integer),maw3ady_private.booking_deliver_notifications() to %I',current_user);
 -- Each worker needs a separate transaction. Composing the two expiry loops
 -- could retain high-shop locks before restarting at a lower shop UUID.
 perform cron.schedule('maw3ady.booking.expiry.v1','30 seconds','set statement_timeout=''10s''; select maw3ady_private.booking_expire(50)');
 perform cron.schedule('maw3ady.booking.upload_expiry.v1','30 seconds','set statement_timeout=''10s''; select maw3ady_private.booking_expire_uploads(25)');
 perform cron.schedule('maw3ady.booking.inapp.v1','30 seconds','set statement_timeout=''10s''; select maw3ady_private.booking_deliver_notifications()');
end $$;
do $$ begin execute format('revoke maw3ady_preview_read,maw3ady_booking_identity,maw3ady_booking_command,maw3ady_booking_job,maw3ady_booking_receipt,maw3ady_booking_receipt_job,maw3ady_booking_delivery,maw3ady_booking_notification_read from %I',current_user);end $$;
notify pgrst,'reload schema';
commit;
