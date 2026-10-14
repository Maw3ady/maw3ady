begin;

-- No provisioning, catalog fixtures, entitlement or subscription changes.
create table maw3ady_private.shop_application_decisions (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null unique references public.shops(id),
  actor_user_id uuid not null references auth.users(id),
  actor_admin_id uuid not null,
  actor_role public.admin_role not null check (actor_role = 'owner'),
  request_id uuid not null,
  normalization_version integer not null default 1 check (normalization_version = 1),
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  review_token text not null check (review_token ~ '^v1:[a-f0-9]{64}$'),
  outcome public.shop_status not null check (outcome in ('active','rejected')),
  rejection_reason text,
  decided_at timestamptz not null,
  unique(actor_user_id, request_id),
  check ((outcome = 'active' and rejection_reason is null) or
    (outcome = 'rejected' and rejection_reason is not null
      and length(rejection_reason) between 10 and 500
      and rejection_reason = btrim(rejection_reason)
      and rejection_reason !~ '[[:cntrl:]]'))
);
alter table maw3ady_private.shop_application_decisions enable row level security;
alter table maw3ady_private.shop_application_decisions force row level security;
revoke all on maw3ady_private.shop_application_decisions from public, anon, authenticated, service_role;

-- Preserve existing submission events. Actor IDs are durable attribution; the
-- existing shops.approved_by FK still governs deletion of an approving admin.
alter table public.audit_log add column actor_admin_id uuid;
alter table public.audit_log drop constraint audit_log_actor_type_check;
alter table public.audit_log drop constraint audit_log_action_check;
alter table public.audit_log add constraint audit_log_action_actor_check check (
  (action = 'shop.application_submitted' and actor_type = 'user' and actor_admin_id is null)
  or (action in ('shop.application_approved','shop.application_rejected')
    and actor_type = 'admin' and actor_admin_id is not null)
);

-- Append-only even for future accidental UPDATE/DELETE grants. Fixture faults
-- are installed separately in owned disposable tests, never as production hooks.
create function maw3ady_private.deny_shop_decision_mutation() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise sqlstate '42501' using message = 'immutable_decision';
end;
$$;
revoke all on function maw3ady_private.deny_shop_decision_mutation() from public, anon, authenticated, service_role;
create trigger shop_decisions_immutable before update or delete on maw3ady_private.shop_application_decisions
for each row execute function maw3ady_private.deny_shop_decision_mutation();
commit;
