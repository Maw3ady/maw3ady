begin;
-- Private deterministic normalizer. Version 1 is retained for durable replays.
create function maw3ady_private.normalize_shop_application_v1(application jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare normalized jsonb; field text; value text; categories jsonb; slug text;
begin
  if application is null or jsonb_typeof(application) <> 'object' or octet_length(application::text) > 12000
     or exists(select 1 from jsonb_object_keys(application) k where k <> all(array['name','slug','description','categories','city_id','neighborhood_id','address_line','phone','email']))
     or not application ?& array['name','slug','categories','city_id'] then
    raise sqlstate 'PT400' using message = 'invalid_application';
  end if;
  foreach field in array array['name','slug','city_id'] loop
    if jsonb_typeof(application -> field) <> 'string' then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  end loop;
  foreach field in array array['description','neighborhood_id','address_line','phone','email'] loop
    if application ? field and jsonb_typeof(application -> field) not in ('string','null') then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  end loop;
  if (application ->> 'name') ~ '[[:cntrl:]]' or length(btrim(application ->> 'name')) not between 2 and 100
     or (application ->> 'slug') !~ '^[A-Za-z0-9 -]+$' then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  slug := btrim(regexp_replace(lower(application ->> 'slug' collate "C"), '[ -]+', '-', 'g'), '-');
  if not maw3ady_private.valid_shop_slug(slug) then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  if jsonb_typeof(application -> 'categories') <> 'array' then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  if jsonb_array_length(application -> 'categories') not between 1 and 5 or exists(
    select 1 from jsonb_array_elements(application -> 'categories') c where jsonb_typeof(c) <> 'string' or c #>> '{}' <> all(array['barber','hair_salon','nails','makeup','spa'])
  ) then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  select jsonb_agg(c order by c) into categories from (select distinct c from jsonb_array_elements(application -> 'categories') c) items;
  if jsonb_array_length(categories) <> jsonb_array_length(application -> 'categories') then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  if (application ->> 'city_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or ((application ->> 'neighborhood_id') is not null and (application ->> 'neighborhood_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  foreach field in array array['description','address_line','phone','email'] loop
    value := nullif(btrim(application ->> field), '');
    if value ~ '[[:cntrl:]]'
      or (field = 'description' and length(value) > 1000)
      or (field = 'address_line' and length(value) > 200)
      or (field = 'phone' and value !~ '^\+[0-9]{8,15}$')
      or (field = 'email' and (length(value) > 254 or value !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')) then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  end loop;
  normalized := jsonb_build_object('name', btrim(application ->> 'name'), 'slug', slug, 'categories', categories,
    'city_id', lower(application ->> 'city_id'), 'neighborhood_id', lower(application ->> 'neighborhood_id'),
    'description', nullif(btrim(application ->> 'description'), ''), 'address_line', nullif(btrim(application ->> 'address_line'), ''),
    'phone', nullif(btrim(application ->> 'phone'), ''), 'email', lower(nullif(btrim(application ->> 'email'), '')));
  return normalized;
end;
$$;

-- Only the command supplies t, read from clock_timestamp AFTER actor locking.
-- A private helper makes the exact rolling-window boundary independently testable.
create function maw3ady_private.shop_creation_window(actor uuid, t timestamptz)
returns table(creations bigint, first_created_at timestamptz)
language sql stable set search_path = '' as $$
  select count(*), min(created_at) from maw3ady_private.shop_submissions
  where actor_id = actor and created_at > t - interval '24 hours';
$$;

create function public.onboarding_catalog() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if maw3ady_private.verified_shop_actor() is null then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.display_name, 'city_slug', l.city_slug, 'governorate', l.governorate,
    'neighborhoods', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'name', n.display_name) order by n.display_name, n.id) from public.geography_neighborhoods n where n.locality_id = l.id and n.active), '[]'::jsonb)) order by l.display_name, l.id)
    from public.geography_localities l join public.geography_catalog_versions v on v.id = l.catalog_version where l.active and v.active), '[]'::jsonb);
end;
$$;

create function public.pending_shop_applications() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if maw3ady_private.verified_shop_actor() is null then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
  -- RLS supplies the live pending/non-deleted/active accepted ownership boundary.
  return coalesce((select jsonb_agg(jsonb_build_object('shop_id', s.id, 'name', s.name, 'slug', s.slug, 'city_slug', s.city_slug,
    'description', s.description, 'city', s.city, 'region', s.region, 'neighborhood', s.neighborhood, 'address_line', s.address_line,
    'phone', s.phone, 'email', s.email, 'status', s.status, 'created_at', s.created_at,
    'categories', (select jsonb_agg(c.category order by c.category) from public.shop_categories c where c.shop_id = s.id),
    'trial_started_at', sub.trial_started_at, 'trial_ends_at', sub.trial_ends_at,
    'trial_remaining_days', greatest(0, ceil(extract(epoch from (sub.trial_ends_at - statement_timestamp())) / 86400)::integer)) order by s.created_at desc, s.id)
    from public.shops s join public.subscriptions sub on sub.shop_id = s.id), '[]'::jsonb);
end;
$$;

create function public.submit_shop_application(request_id uuid, application jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid; payload jsonb; fingerprint text; previous maw3ady_private.shop_submissions%rowtype;
  locality public.geography_localities%rowtype; neighborhood public.geography_neighborhoods%rowtype;
  settings public.platform_settings%rowtype; shop uuid := gen_random_uuid(); subscription uuid := gen_random_uuid();
  t timestamptz; allowance record; result jsonb; constraint_name text;
begin
  actor := maw3ady_private.verified_shop_actor();
  if actor is null then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
  if request_id is null then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  -- The upsert also serializes the first two requests for a previously unseen actor.
  insert into maw3ady_private.shop_submission_actors(actor_id) values(actor) on conflict do nothing;
  perform 1 from maw3ady_private.shop_submission_actors where actor_id = actor for update;
  -- Never rely on identity checked before a blocked lock acquisition.
  if maw3ady_private.verified_shop_actor() is distinct from actor then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
  t := clock_timestamp();
  select * into previous from maw3ady_private.shop_submissions l where l.actor_id = actor and l.request_id = submit_shop_application.request_id;
  if found then
    -- These row locks conflict with lifecycle/membership changes. Future commands
    -- must lock actor -> shop -> membership in this order as well.
    perform 1 from public.shops s where s.id = previous.shop_id and s.status = 'pending' and s.deleted_at is null for update;
    if not found then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
    perform 1 from public.shop_members m where m.shop_id = previous.shop_id and m.user_id = actor and m.role = 'owner' and m.is_active and m.accepted_at is not null for update;
    if not found then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
    -- The row-lock wait may outlast the earlier identity snapshot. Check again
    -- after acquiring both locks; neither a stale JWT nor metadata is authority.
    if maw3ady_private.verified_shop_actor() is distinct from actor then raise sqlstate 'PT403' using message = 'not_authorized'; end if;
    payload := maw3ady_private.normalize_shop_application_v1(application);
    fingerprint := encode(sha256(convert_to(payload::text, 'UTF8')), 'hex');
    if previous.payload_hash <> fingerprint then raise sqlstate 'PT409' using message = 'submission_key_reused'; end if;
    return previous.result || jsonb_build_object('replayed', true);
  end if;
  payload := maw3ady_private.normalize_shop_application_v1(application);
  fingerprint := encode(sha256(convert_to(payload::text, 'UTF8')), 'hex');
  select * into allowance from maw3ady_private.shop_creation_window(actor, t);
  if allowance.creations >= 3 then
    raise sqlstate 'PGRST' using
      message = '{"code":"PT429","message":"submission_limit_reached"}',
      detail = jsonb_build_object('status', 429, 'headers', jsonb_build_object('Retry-After', greatest(1, ceil(extract(epoch from (allowance.first_created_at + interval '24 hours' - t)))::integer)::text))::text;
  end if;
  select l.* into locality from public.geography_localities l join public.geography_catalog_versions v on v.id = l.catalog_version where l.id = (payload ->> 'city_id')::uuid and l.active and v.active;
  if not found then
    if not exists(select 1 from public.geography_localities l join public.geography_catalog_versions v on v.id = l.catalog_version where l.active and v.active) then raise sqlstate 'PT503' using message = 'temporarily_unavailable'; end if;
    raise sqlstate 'PT400' using message = 'invalid_application';
  end if;
  if payload ->> 'neighborhood_id' is not null then
    select * into neighborhood from public.geography_neighborhoods n where n.id = (payload ->> 'neighborhood_id')::uuid and n.locality_id = locality.id and n.active;
    if not found then raise sqlstate 'PT400' using message = 'invalid_application'; end if;
  end if;
  select * into settings from public.platform_settings where id = 1;
  if not found or settings.trial_days <> 30 or settings.monthly_price_usd <> 35 or settings.annual_price_usd <> 357 or settings.default_deposit_deadline_hours <> 48 then raise sqlstate 'PT503' using message = 'temporarily_unavailable'; end if;
  insert into public.shops(id, name, slug, description, city_id, catalog_version, city_slug, city, region, neighborhood_id, neighborhood, address_line, phone, email, submitted_by, created_at, updated_at)
  values(shop, payload ->> 'name', payload ->> 'slug', payload ->> 'description', locality.id, locality.catalog_version, locality.city_slug, locality.display_name, locality.governorate, neighborhood.id, neighborhood.display_name, payload ->> 'address_line', payload ->> 'phone', payload ->> 'email', actor, t, t);
  insert into public.shop_members(shop_id, user_id, role, invited_at, accepted_at) values(shop, actor, 'owner', t, t);
  insert into public.shop_categories(shop_id, category) select shop, c::public.shop_category from jsonb_array_elements_text(payload -> 'categories') c;
  insert into public.subscriptions(id, shop_id, price_usd, trial_started_at, trial_ends_at, created_at, updated_at) values(subscription, shop, settings.monthly_price_usd, t, t + interval '720 hours', t, t);
  insert into public.shop_deposit_settings(shop_id, default_payment_deadline_hours, updated_at) values(shop, settings.default_deposit_deadline_hours, t);
  insert into public.subscription_history(subscription_id, shop_id, event_type, status_after, period_after, triggered_by, created_at) values(subscription, shop, 'created', 'trialing', 'monthly', actor, t);
  insert into public.audit_log(actor_user_id, actor_type, action, entity_type, entity_id, created_at) values(actor, 'user', 'shop.application_submitted', 'shop', shop, t);
  result := jsonb_build_object('shop_id', shop, 'status', 'pending', 'city_slug', locality.city_slug, 'slug', payload ->> 'slug', 'trial_started_at', t, 'trial_ends_at', t + interval '720 hours', 'replayed', false);
  insert into maw3ady_private.shop_submissions(actor_id, request_id, shop_id, payload_hash, result, created_at) values(actor, request_id, shop, fingerprint, result, t);
  return result;
exception when unique_violation then
  get stacked diagnostics constraint_name = constraint_name;
  if constraint_name = 'shops_city_slug_slug_key' then raise sqlstate 'PT409' using message = 'shop_url_unavailable'; end if;
  raise;
end;
$$;

revoke all on function maw3ady_private.normalize_shop_application_v1(jsonb), maw3ady_private.shop_creation_window(uuid,timestamptz), public.onboarding_catalog(), public.pending_shop_applications(), public.submit_shop_application(uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function maw3ady_private.normalize_shop_application_v1(jsonb), maw3ady_private.shop_creation_window(uuid,timestamptz) to maw3ady_shop_command;
grant execute on function public.onboarding_catalog(), public.pending_shop_applications(), public.submit_shop_application(uuid,jsonb) to authenticated;
-- Scoped temporary ownership transfer; see ISS-020. Never grant persistent SET.
grant create on schema public to maw3ady_shop_command;
do $$ begin execute format('grant maw3ady_shop_command to %I with inherit false, set true', current_user); end $$;
alter function public.onboarding_catalog() owner to maw3ady_shop_command;
alter function public.pending_shop_applications() owner to maw3ady_shop_command;
alter function public.submit_shop_application(uuid,jsonb) owner to maw3ady_shop_command;
do $$ begin execute format('revoke maw3ady_shop_command from %I', current_user); end $$;
revoke create on schema public from maw3ady_shop_command;
notify pgrst, 'reload schema';
commit;
