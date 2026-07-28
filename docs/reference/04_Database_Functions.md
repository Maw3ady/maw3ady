# Mawaedi — Database Functions and Triggers

> All triggers, functions, sequences, and stored procedures.

---

## Overview

Mawaedi uses Postgres functions and triggers for:
- Auto-creating user profiles on signup
- Generating human-readable reference codes (deposits, invoices)
- Maintaining history tables when prices/hours change
- Updating denormalized counters on shop_customers
- Enforcing business rules at the database level
- Recording subscription state changes
- Supporting RLS helper checks

This is **migration 018** — apply after all tables are created (migrations 001-017).

---

## 1. Helper Functions for RLS

These are called from RLS policies. Already defined in `Mawaedi_RLS_Policies.md`. Reproduced here for completeness:

```sql
create or replace function is_admin() returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid() and is_active = true
  );
$$ language sql security definer stable;

create or replace function is_admin_role(required_role admin_role) returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid() and role = required_role and is_active = true
  );
$$ language sql security definer stable;

create or replace function is_admin_owner_or_partner() returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid() and role in ('owner', 'partner') and is_active = true
  );
$$ language sql security definer stable;

create or replace function is_shop_member(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id and user_id = auth.uid()
      and is_active = true and accepted_at is not null
  );
$$ language sql security definer stable;

create or replace function is_shop_owner_or_manager(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id and user_id = auth.uid()
      and role in ('owner', 'manager') and is_active = true and accepted_at is not null
  );
$$ language sql security definer stable;

create or replace function is_shop_owner(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id and user_id = auth.uid()
      and role = 'owner' and is_active = true and accepted_at is not null
  );
$$ language sql security definer stable;

create or replace function current_customer_id() returns uuid as $$
  select id from customers where user_id = auth.uid() limit 1;
$$ language sql security definer stable;
```

---

## 2. User Profile Auto-Creation

```sql
create or replace function create_user_profile()
returns trigger as $$
begin
  insert into user_profiles (user_id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email))
  on conflict (user_id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function create_user_profile();
```

---

## 3. Reference Code Generation

### Deposit Reference

```sql
create or replace function generate_deposit_reference()
returns text as $$
begin
  return 'DEP-' || extract(year from now())::text || '-' || 
         lpad(nextval('deposit_reference_seq')::text, 6, '0');
end;
$$ language plpgsql;

-- Auto-generate on insert
create or replace function set_deposit_reference()
returns trigger as $$
begin
  if new.reference_code is null or new.reference_code = '' then
    new.reference_code := generate_deposit_reference();
  end if;
  return new;
end;
$$ language plpgsql;

create trigger before_deposit_insert
  before insert on deposits
  for each row execute function set_deposit_reference();
```

### Invoice Number

```sql
create or replace function generate_invoice_number()
returns text as $$
begin
  return 'MWD-' || extract(year from now())::text || '-' || 
         lpad(nextval('invoice_number_seq')::text, 6, '0');
end;
$$ language plpgsql;

create or replace function set_invoice_number()
returns trigger as $$
begin
  if new.invoice_number is null or new.invoice_number = '' then
    new.invoice_number := generate_invoice_number();
  end if;
  return new;
end;
$$ language plpgsql;

create trigger before_invoice_insert
  before insert on invoices
  for each row execute function set_invoice_number();
```

---

## 4. History Tracking Triggers

### Shop Hours History

```sql
create or replace function track_shop_hours_history()
returns trigger as $$
begin
  -- Close out the previous record if it exists
  update shop_hours_history
  set effective_until = now()
  where shop_id = coalesce(new.shop_id, old.shop_id)
    and day_of_week = coalesce(new.day_of_week, old.day_of_week)
    and effective_until is null;
  
  -- Insert new record (for INSERT and UPDATE)
  if (TG_OP = 'INSERT' or TG_OP = 'UPDATE') then
    insert into shop_hours_history (
      shop_id, day_of_week, open_time, close_time, is_closed,
      effective_from, changed_by
    ) values (
      new.shop_id, new.day_of_week, new.open_time, new.close_time, new.is_closed,
      now(), auth.uid()
    );
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

create trigger track_shop_hours_changes
  after insert or update or delete on shop_hours
  for each row execute function track_shop_hours_history();
```

### Staff Hours History

```sql
create or replace function track_staff_hours_history()
returns trigger as $$
begin
  update staff_hours_history
  set effective_until = now()
  where staff_id = coalesce(new.staff_id, old.staff_id)
    and day_of_week = coalesce(new.day_of_week, old.day_of_week)
    and effective_until is null;
  
  if (TG_OP = 'INSERT' or TG_OP = 'UPDATE') then
    insert into staff_hours_history (
      staff_id, day_of_week, start_time, end_time,
      effective_from, changed_by
    ) values (
      new.staff_id, new.day_of_week, new.start_time, new.end_time,
      now(), auth.uid()
    );
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

create trigger track_staff_hours_changes
  after insert or update or delete on staff_hours
  for each row execute function track_staff_hours_history();
```

### Service Price History

```sql
create or replace function track_service_price_history()
returns trigger as $$
begin
  -- Only track changes to price or duration
  if (TG_OP = 'UPDATE' 
      and old.price_usd = new.price_usd 
      and old.duration_minutes = new.duration_minutes) then
    return new;
  end if;
  
  -- Close previous
  update service_price_history
  set effective_until = now()
  where service_id = coalesce(new.id, old.id)
    and effective_until is null;
  
  -- Insert new
  if (TG_OP = 'INSERT' or TG_OP = 'UPDATE') then
    insert into service_price_history (
      service_id, price_usd, duration_minutes,
      effective_from, changed_by
    ) values (
      new.id, new.price_usd, new.duration_minutes,
      now(), auth.uid()
    );
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

create trigger track_service_price_changes
  after insert or update on services
  for each row execute function track_service_price_history();
```

### Add-on Price History

```sql
create or replace function track_addon_price_history()
returns trigger as $$
begin
  if (TG_OP = 'UPDATE' 
      and old.price_usd = new.price_usd 
      and old.duration_minutes = new.duration_minutes) then
    return new;
  end if;
  
  update addon_price_history
  set effective_until = now()
  where addon_id = coalesce(new.id, old.id)
    and effective_until is null;
  
  if (TG_OP = 'INSERT' or TG_OP = 'UPDATE') then
    insert into addon_price_history (
      addon_id, price_usd, duration_minutes,
      effective_from, changed_by
    ) values (
      new.id, new.price_usd, new.duration_minutes,
      now(), auth.uid()
    );
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

create trigger track_addon_price_changes
  after insert or update on addons
  for each row execute function track_addon_price_history();
```

---

## 5. Shop Customers Aggregation

When an appointment changes status, update the denormalized counters on shop_customers:

```sql
create or replace function update_shop_customer_metrics()
returns trigger as $$
declare
  visit_increment int := 0;
  spending_increment numeric := 0;
  no_show_increment int := 0;
  cancelled_increment int := 0;
  set_first_visit boolean := false;
begin
  -- Determine the changes based on status transition
  if (TG_OP = 'UPDATE' and old.status != new.status) then
    -- Status transitioned to completed
    if new.status = 'completed' and old.status != 'completed' then
      visit_increment := 1;
      spending_increment := new.total_amount_usd;
    end if;
    
    -- Status transitioned to no_show
    if new.status = 'no_show' and old.status != 'no_show' then
      no_show_increment := 1;
    end if;
    
    -- Status transitioned to cancelled
    if new.status = 'cancelled' and old.status != 'cancelled' then
      cancelled_increment := 1;
    end if;
  end if;
  
  -- Apply updates
  if (visit_increment > 0 or no_show_increment > 0 or cancelled_increment > 0) then
    -- Ensure the shop_customer relationship exists
    insert into shop_customers (shop_id, customer_id)
    values (new.shop_id, new.customer_id)
    on conflict (shop_id, customer_id) do nothing;
    
    update shop_customers
    set 
      total_visits = total_visits + visit_increment,
      total_spent_usd = total_spent_usd + spending_increment,
      no_show_count = no_show_count + no_show_increment,
      cancelled_count = cancelled_count + cancelled_increment,
      last_visit_at = case 
        when visit_increment > 0 then new.starts_at 
        else last_visit_at 
      end,
      first_visit_at = case 
        when visit_increment > 0 and first_visit_at is null then new.starts_at 
        else first_visit_at 
      end,
      updated_at = now()
    where shop_id = new.shop_id and customer_id = new.customer_id;
  end if;
  
  return new;
end;
$$ language plpgsql security definer;

create trigger update_customer_metrics_on_appointment
  after update on appointments
  for each row execute function update_shop_customer_metrics();
```

---

## 6. Subscription History Tracking

```sql
create or replace function track_subscription_history()
returns trigger as $$
declare
  event_name text;
begin
  -- Determine event based on what changed
  if TG_OP = 'INSERT' then
    event_name := 'created';
  elsif old.status != new.status then
    event_name := case new.status
      when 'active' then case old.status when 'trialing' then 'subscribed' when 'past_due' then 'reactivated' else 'unsuspended' end
      when 'cancelled' then 'cancelled'
      when 'suspended' then 'suspended'
      when 'expired' then 'expired'
      when 'past_due' then 'cancelled'
      else 'plan_changed'
    end;
  elsif old.billing_period != new.billing_period then
    event_name := 'plan_changed';
  else
    return new; -- No meaningful change
  end if;
  
  insert into subscription_history (
    subscription_id, shop_id, event,
    status_before, status_after,
    billing_period_before, billing_period_after,
    triggered_by
  ) values (
    new.id, new.shop_id, event_name,
    case when TG_OP = 'INSERT' then null else old.status end,
    new.status,
    case when TG_OP = 'INSERT' then null else old.billing_period end,
    new.billing_period,
    auth.uid()
  );
  
  return new;
end;
$$ language plpgsql security definer;

create trigger track_subscription_changes
  after insert or update on subscriptions
  for each row execute function track_subscription_history();
```

---

## 7. Updated_at Auto-Update

Many tables have an `updated_at` column that should auto-update:

```sql
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

-- Apply to all tables with updated_at
create trigger set_updated_at_user_profiles before update on user_profiles for each row execute function set_updated_at();
create trigger set_updated_at_shops before update on shops for each row execute function set_updated_at();
create trigger set_updated_at_staff before update on staff for each row execute function set_updated_at();
create trigger set_updated_at_services before update on services for each row execute function set_updated_at();
create trigger set_updated_at_addons before update on addons for each row execute function set_updated_at();
create trigger set_updated_at_resources before update on resources for each row execute function set_updated_at();
create trigger set_updated_at_customers before update on customers for each row execute function set_updated_at();
create trigger set_updated_at_appointments before update on appointments for each row execute function set_updated_at();
create trigger set_updated_at_shop_customers before update on shop_customers for each row execute function set_updated_at();
create trigger set_updated_at_subscriptions before update on subscriptions for each row execute function set_updated_at();
create trigger set_updated_at_invoices before update on invoices for each row execute function set_updated_at();
create trigger set_updated_at_review_responses before update on review_responses for each row execute function set_updated_at();
create trigger set_updated_at_shop_deposit_settings before update on shop_deposit_settings for each row execute function set_updated_at();
create trigger set_updated_at_notification_preferences before update on notification_preferences for each row execute function set_updated_at();
create trigger set_updated_at_platform_settings before update on platform_settings for each row execute function set_updated_at();
```

---

## 8. Review Edit Lock

Lock review editing 7 days after creation:

```sql
create or replace function set_review_edit_lock()
returns trigger as $$
begin
  if TG_OP = 'INSERT' then
    new.edit_locked_at := new.created_at + interval '7 days';
  end if;
  
  -- On update, set edited_at
  if TG_OP = 'UPDATE' then
    new.edited_at := now();
  end if;
  
  return new;
end;
$$ language plpgsql;

create trigger set_review_edit_lock_trigger
  before insert or update on reviews
  for each row execute function set_review_edit_lock();
```

---

## 9. Slug Auto-Generation

Generate URL slug from shop name:

```sql
create or replace function generate_shop_slug(shop_name text)
returns text as $$
declare
  base_slug text;
  final_slug text;
  counter int := 0;
begin
  -- Convert to lowercase, replace spaces and special chars with hyphens
  base_slug := lower(regexp_replace(unaccent(shop_name), '[^a-zA-Z0-9]+', '-', 'g'));
  -- Remove leading/trailing hyphens
  base_slug := trim(both '-' from base_slug);
  -- Limit length
  base_slug := substring(base_slug from 1 for 50);
  
  final_slug := base_slug;
  
  -- Append counter if duplicate
  while exists (select 1 from shops where slug = final_slug) loop
    counter := counter + 1;
    final_slug := base_slug || '-' || counter::text;
  end loop;
  
  return final_slug;
end;
$$ language plpgsql;

create or replace function set_shop_slug()
returns trigger as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := generate_shop_slug(new.name);
  end if;
  return new;
end;
$$ language plpgsql;

create trigger before_shop_insert_slug
  before insert on shops
  for each row execute function set_shop_slug();
```

---

## 10. Phone Number Normalization

Ensure phone numbers are in E.164 format:

```sql
create or replace function normalize_phone(phone_input text)
returns text as $$
declare
  cleaned text;
begin
  if phone_input is null or phone_input = '' then
    return null;
  end if;
  
  -- Remove all non-digit characters except leading +
  cleaned := regexp_replace(phone_input, '[^\d+]', '', 'g');
  
  -- If no country code, assume Lebanese (+961)
  if not cleaned like '+%' then
    -- Remove leading 0 if present (Lebanese local format)
    if cleaned like '0%' then
      cleaned := substring(cleaned from 2);
    end if;
    cleaned := '+961' || cleaned;
  end if;
  
  return cleaned;
end;
$$ language plpgsql immutable;

-- Apply to customers on insert/update
create or replace function normalize_customer_phone()
returns trigger as $$
begin
  new.phone := normalize_phone(new.phone);
  return new;
end;
$$ language plpgsql;

create trigger normalize_phone_customers
  before insert or update on customers
  for each row execute function normalize_customer_phone();

-- Apply to shops
create or replace function normalize_shop_phone()
returns trigger as $$
begin
  if new.phone is not null then
    new.phone := normalize_phone(new.phone);
  end if;
  return new;
end;
$$ language plpgsql;

create trigger normalize_phone_shops
  before insert or update on shops
  for each row execute function normalize_shop_phone();
```

---

## 11. Audit Log Helper

Convenience function for inserting audit log entries:

```sql
create or replace function log_audit_event(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_details jsonb default null
)
returns void as $$
declare
  v_actor_type text;
  v_admin_id uuid;
begin
  -- Determine actor type
  select id into v_admin_id from admin_users where user_id = auth.uid() and is_active = true;
  
  if v_admin_id is not null then
    v_actor_type := 'admin';
  elsif exists (select 1 from shop_members where user_id = auth.uid() and is_active = true) then
    v_actor_type := 'shop_member';
  elsif auth.uid() is not null then
    v_actor_type := 'customer';
  else
    v_actor_type := 'system';
  end if;
  
  insert into audit_log (
    actor_user_id, actor_admin_id, actor_type,
    action, entity_type, entity_id, details
  ) values (
    auth.uid(), v_admin_id, v_actor_type,
    p_action, p_entity_type, p_entity_id, p_details
  );
end;
$$ language plpgsql security definer;
```

Usage from application code or other triggers:
```sql
select log_audit_event('shop.approved', 'shop', '<shop-uuid>', '{"reason": "verified"}'::jsonb);
```

---

## 12. Deposit Audit Helper

```sql
create or replace function log_deposit_action(
  p_deposit_id uuid,
  p_action text,
  p_previous_status deposit_status default null,
  p_new_status deposit_status default null,
  p_notes text default null
)
returns void as $$
begin
  insert into deposit_audit_log (
    deposit_id, action, performed_by,
    previous_status, new_status, notes
  ) values (
    p_deposit_id, p_action, auth.uid(),
    p_previous_status, p_new_status, p_notes
  );
end;
$$ language plpgsql security definer;
```

Trigger to auto-log deposit status changes:

```sql
create or replace function log_deposit_status_change()
returns trigger as $$
begin
  if TG_OP = 'INSERT' then
    perform log_deposit_action(new.id, 'created', null, new.status, null);
  elsif old.status != new.status then
    perform log_deposit_action(new.id, 'status_changed', old.status, new.status, null);
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger log_deposit_changes
  after insert or update of status on deposits
  for each row execute function log_deposit_status_change();
```

---

## 13. Trial Subscription Initialization

When a new shop is created, automatically create their trialing subscription:

```sql
create or replace function initialize_shop_subscription()
returns trigger as $$
declare
  trial_days_setting int;
begin
  select trial_days into trial_days_setting from platform_settings where id = 1;
  
  insert into subscriptions (
    shop_id,
    billing_period,
    status,
    price_usd,
    trial_started_at,
    trial_ends_at
  ) values (
    new.id,
    'monthly', -- default; shop chooses on subscribing
    'trialing',
    35.00,
    now(),
    now() + (trial_days_setting || ' days')::interval
  );
  
  return new;
end;
$$ language plpgsql security definer;

create trigger initialize_subscription_on_shop_create
  after insert on shops
  for each row execute function initialize_shop_subscription();
```

---

## 14. Shop Deposit Settings Initialization

When a shop is created, initialize default deposit settings:

```sql
create or replace function initialize_shop_deposit_settings()
returns trigger as $$
declare
  default_hours int;
begin
  select default_deposit_deadline_hours into default_hours from platform_settings where id = 1;
  
  insert into shop_deposit_settings (
    shop_id,
    default_payment_deadline_hours
  ) values (
    new.id,
    coalesce(default_hours, 48)
  );
  
  return new;
end;
$$ language plpgsql security definer;

create trigger initialize_deposit_settings_on_shop_create
  after insert on shops
  for each row execute function initialize_shop_deposit_settings();
```

---

## 15. Shop Owner Auto-Membership

When a shop is created, the creator automatically becomes the owner:

```sql
create or replace function add_shop_creator_as_owner()
returns trigger as $$
begin
  insert into shop_members (
    shop_id, user_id, role, accepted_at, is_active
  ) values (
    new.id, auth.uid(), 'owner', now(), true
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger add_creator_as_owner
  after insert on shops
  for each row execute function add_shop_creator_as_owner();
```

---

## 16. Customer Auto-Creation on First Booking

If a registered user makes their first booking and doesn't have a customer record yet, create one:

This is best handled in application logic rather than a trigger, because we need the booking's name/phone snapshot to populate the customer fields.

The flow:
1. Check if `customers` row exists for `auth.uid()`
2. If not, create one with name/phone from booking input
3. Then create the appointment

See `Mawaedi_Business_Logic.md` for the application code.

---

## 17. Verification of All Triggers

After applying migration 018, verify with:

```sql
-- List all triggers in public schema
select 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_timing
from information_schema.triggers
where trigger_schema = 'public'
order by event_object_table, trigger_name;

-- Should see 30+ triggers
```

---

## 18. Functions Checklist

After migration 018 runs, these functions should exist:

**Helpers (RLS):**
- `is_admin()`
- `is_admin_role(admin_role)`
- `is_admin_owner_or_partner()`
- `is_shop_member(uuid)`
- `is_shop_owner_or_manager(uuid)`
- `is_shop_owner(uuid)`
- `current_customer_id()`

**Generators:**
- `generate_deposit_reference()`
- `generate_invoice_number()`
- `generate_shop_slug(text)`
- `normalize_phone(text)`

**History tracking:**
- `track_shop_hours_history()`
- `track_staff_hours_history()`
- `track_service_price_history()`
- `track_addon_price_history()`

**Lifecycle:**
- `create_user_profile()`
- `add_shop_creator_as_owner()`
- `initialize_shop_subscription()`
- `initialize_shop_deposit_settings()`

**Updates:**
- `set_updated_at()`
- `update_shop_customer_metrics()`
- `track_subscription_history()`
- `set_review_edit_lock()`

**Audit:**
- `log_audit_event(...)`
- `log_deposit_action(...)`
- `log_deposit_status_change()`

Verify with:
```sql
select proname from pg_proc 
where pronamespace = 'public'::regnamespace
order by proname;
```

---

## 19. Performance Considerations

Triggers add overhead. Monitor for:
- Bulk inserts being slow due to per-row triggers
- Cascading trigger chains (trigger A fires trigger B fires trigger C)
- Lock contention from history tables

If history tables become a bottleneck:
- Consider async logging via pg_notify + Edge Functions
- Partition history tables by month
- Move to event-sourcing pattern for high-volume entities

For Phase 1, the trigger approach is fine. Revisit if performance issues arise.

---

## 20. Maintenance

When adding a new field that needs history tracking, update the corresponding history function. When adding a new entity, write its triggers as part of the migration that creates it.

Don't disable triggers in production "to make things faster" — they're maintaining critical invariants. If a trigger is too slow, optimize the trigger logic, don't bypass it.
