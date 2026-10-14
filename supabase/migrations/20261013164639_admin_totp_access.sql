begin;

-- No provisioning, directory access, business powers or Auth writes.
create role maw3ady_admin_access nologin noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication;
grant usage on schema public, auth, maw3ady_private to maw3ady_admin_access;
grant execute on function auth.uid(), auth.jwt() to maw3ady_admin_access;
grant select (user_id, is_active) on public.admin_users to maw3ady_admin_access;
grant select (id, email_confirmed_at, deleted_at, banned_until, is_anonymous) on auth.users to maw3ady_admin_access;
grant select (id, user_id, factor_id, aal, not_after) on auth.sessions to maw3ady_admin_access;
grant select (id, user_id, factor_type, status) on auth.mfa_factors to maw3ady_admin_access;
create policy admin_access_self on public.admin_users for select to maw3ady_admin_access using (user_id = (select auth.uid()));
create policy maw3ady_admin_identity_self on auth.users for select to maw3ady_admin_access using (id = (select auth.uid()));
create policy maw3ady_admin_session_self on auth.sessions for select to maw3ady_admin_access using (user_id = (select auth.uid()));
create policy maw3ady_admin_factor_self on auth.mfa_factors for select to maw3ady_admin_access using (user_id = (select auth.uid()));

create function maw3ady_private.admin_access_state() returns text
language sql stable security invoker set search_path = ''
-- SQL-standard RETURN retains parsed dependencies without the pinned CLI's
-- BEGIN ATOMIC / nested CASE END statement-splitting ambiguity.
return (case
    when auth.uid() is null
      or not exists (select 1 from public.admin_users a where a.user_id = auth.uid() and a.is_active)
      or not exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null
        and u.deleted_at is null and not coalesce(u.is_anonymous, false)
        and (u.banned_until is null or u.banned_until <= statement_timestamp()))
      or not exists (select 1 from auth.sessions s where s.user_id = auth.uid()
        and s.id::text = auth.jwt()->>'session_id' and (s.not_after is null or s.not_after > statement_timestamp()))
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

-- No arguments: clients cannot query another identity. Only a four-value state.
create function public.admin_access_state() returns text
language sql stable security definer set search_path = ''
begin atomic
  select maw3ady_private.admin_access_state();
end;

create function public.admin_landing() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if maw3ady_private.admin_access_state() <> 'ready' then
    raise sqlstate 'PT403' using message = 'not_authorized';
  end if;
  return '{"authorized":true}'::jsonb;
end;
$$;

revoke all on function maw3ady_private.admin_access_state(), public.admin_access_state(), public.admin_landing() from public, anon, authenticated, service_role;
grant execute on function maw3ady_private.admin_access_state() to maw3ady_admin_access;
grant execute on function public.admin_access_state(), public.admin_landing() to authenticated;

-- Match the established non-inheriting, temporary ownership-transfer pattern.
do $$ begin
  execute format('grant maw3ady_admin_access to %I with inherit false, set true', current_user);
end $$;
grant create on schema public, maw3ady_private to maw3ady_admin_access;
alter function maw3ady_private.admin_access_state() owner to maw3ady_admin_access;
alter function public.admin_access_state() owner to maw3ady_admin_access;
alter function public.admin_landing() owner to maw3ady_admin_access;
revoke create on schema public, maw3ady_private from maw3ady_admin_access;
do $$ begin
  execute format('revoke maw3ady_admin_access from %I', current_user);
end $$;
commit;
