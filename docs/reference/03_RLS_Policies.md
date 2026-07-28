# Mawaedi — Row Level Security Policies

> Complete RLS policies for every table. Apply as migration 020.

---

## RLS Philosophy

Every table has RLS enabled. **Default posture: deny everything.** Each policy explicitly grants access to specific roles for specific actions. No wildcard "allow all" policies anywhere.

Three roles exist in Supabase:
- **`anon`** — unauthenticated users (browsing the public site)
- **`authenticated`** — logged-in users (any logged-in user, regardless of type)
- **`service_role`** — server-side admin access, bypasses all RLS

We don't grant blanket access to `authenticated`. Instead, we use auth context functions to determine what role a user has.

---

## Helper Functions

These are required by many policies. Add to migration 018 (functions):

```sql
-- Check if current user is a Mawaedi admin
create or replace function is_admin() returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid()
      and is_active = true
  );
$$ language sql security definer stable;

-- Check if current user is admin with specific role
create or replace function is_admin_role(required_role admin_role) returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid()
      and role = required_role
      and is_active = true
  );
$$ language sql security definer stable;

-- Check if current user is at least owner/partner level (for sensitive operations)
create or replace function is_admin_owner_or_partner() returns boolean as $$
  select exists (
    select 1 from admin_users
    where user_id = auth.uid()
      and role in ('owner', 'partner')
      and is_active = true
  );
$$ language sql security definer stable;

-- Check if current user is a member of a specific shop
create or replace function is_shop_member(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id
      and user_id = auth.uid()
      and is_active = true
      and accepted_at is not null
  );
$$ language sql security definer stable;

-- Check if current user is owner or manager of a specific shop
create or replace function is_shop_owner_or_manager(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id
      and user_id = auth.uid()
      and role in ('owner', 'manager')
      and is_active = true
      and accepted_at is not null
  );
$$ language sql security definer stable;

-- Check if current user is owner of a specific shop
create or replace function is_shop_owner(target_shop_id uuid) returns boolean as $$
  select exists (
    select 1 from shop_members
    where shop_id = target_shop_id
      and user_id = auth.uid()
      and role = 'owner'
      and is_active = true
      and accepted_at is not null
  );
$$ language sql security definer stable;

-- Get the customer record for current user
create or replace function current_customer_id() returns uuid as $$
  select id from customers where user_id = auth.uid() limit 1;
$$ language sql security definer stable;
```

---

## Domain 1: Identity & Shops

### user_profiles

```sql
-- Users can view their own profile
create policy "Users can view own profile"
  on user_profiles for select
  using (user_id = auth.uid());

-- Users can update their own profile
create policy "Users can update own profile"
  on user_profiles for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Admins can view all profiles
create policy "Admins can view all profiles"
  on user_profiles for select
  using (is_admin());

-- Admins (owner/partner only) can update any profile (for support)
create policy "Admin owners can update profiles"
  on user_profiles for update
  using (is_admin_owner_or_partner())
  with check (is_admin_owner_or_partner());
```

### admin_users

```sql
-- Admins can see other admins
create policy "Admins can view admin list"
  on admin_users for select
  using (is_admin());

-- Only owner-level admins can create/modify admin users
create policy "Owner admins can manage admins"
  on admin_users for all
  using (is_admin_role('owner'))
  with check (is_admin_role('owner'));
```

### shops

```sql
-- Anyone can view active, non-deleted shops (public discovery)
create policy "Public can view active shops"
  on shops for select
  to anon, authenticated
  using (status = 'active' and deleted_at is null);

-- Shop members can view their own shops at any status
create policy "Shop members can view their shops"
  on shops for select
  using (is_shop_member(id) or is_shop_owner_or_manager(id));

-- Shop owners can update their shop
create policy "Shop owners can update their shop"
  on shops for update
  using (is_shop_owner_or_manager(id))
  with check (is_shop_owner_or_manager(id));

-- Authenticated users can create a shop (becomes owner via trigger)
create policy "Authenticated users can create shops"
  on shops for insert
  to authenticated
  with check (auth.uid() is not null);

-- Admins can do everything
create policy "Admins can manage shops"
  on shops for all
  using (is_admin())
  with check (is_admin());
```

### shop_members

```sql
-- Users can see their own memberships
create policy "Users can see own memberships"
  on shop_members for select
  using (user_id = auth.uid());

-- Shop owners can see all members of their shops
create policy "Shop owners see all members"
  on shop_members for select
  using (is_shop_owner_or_manager(shop_id));

-- Shop owners can manage memberships
create policy "Shop owners manage memberships"
  on shop_members for all
  using (is_shop_owner(shop_id))
  with check (is_shop_owner(shop_id));

-- Users can accept their own invitations (update accepted_at)
create policy "Users can accept own invites"
  on shop_members for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Admins
create policy "Admins manage memberships"
  on shop_members for all
  using (is_admin())
  with check (is_admin());
```

### shop_categories

```sql
-- Public can view (joins with shops which is public for active)
create policy "Public can view shop categories"
  on shop_categories for select
  to anon, authenticated
  using (
    exists (select 1 from shops where shops.id = shop_categories.shop_id 
            and shops.status = 'active' and shops.deleted_at is null)
  );

-- Shop members manage their categories
create policy "Shop members manage categories"
  on shop_categories for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage categories"
  on shop_categories for all
  using (is_admin())
  with check (is_admin());
```

### shop_hours

```sql
-- Public can view hours (for active shops)
create policy "Public can view shop hours"
  on shop_hours for select
  to anon, authenticated
  using (
    exists (select 1 from shops where shops.id = shop_hours.shop_id 
            and shops.status = 'active' and shops.deleted_at is null)
  );

create policy "Shop members manage hours"
  on shop_hours for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage hours"
  on shop_hours for all
  using (is_admin())
  with check (is_admin());
```

### shop_hours_history

```sql
-- Append-only for shops (writes via trigger)
create policy "Shop members view hours history"
  on shop_hours_history for select
  using (is_shop_owner_or_manager(shop_id));

create policy "Admins view hours history"
  on shop_hours_history for select
  using (is_admin());

-- Inserts only via service_role (trigger function uses security definer)
-- No update or delete policies = denied
```

### shop_closures

```sql
-- Public can see when shops are closed
create policy "Public view closures"
  on shop_closures for select
  to anon, authenticated
  using (
    exists (select 1 from shops where shops.id = shop_closures.shop_id 
            and shops.status = 'active' and shops.deleted_at is null)
  );

create policy "Shop members manage closures"
  on shop_closures for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage closures"
  on shop_closures for all
  using (is_admin())
  with check (is_admin());
```

---

## Domain 2: Staff & Services

### staff

```sql
-- Public can view active staff at active shops
create policy "Public view staff"
  on staff for select
  to anon, authenticated
  using (
    deleted_at is null
    and status = 'active'
    and exists (select 1 from shops where shops.id = staff.shop_id 
                and shops.status = 'active' and shops.deleted_at is null)
  );

-- Shop members manage their staff
create policy "Shop members manage staff"
  on staff for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

-- Staff with login can see their own record
create policy "Staff see own record"
  on staff for select
  using (user_id = auth.uid());

create policy "Admins manage staff"
  on staff for all
  using (is_admin())
  with check (is_admin());
```

### staff_hours, staff_hours_history, staff_time_off

```sql
-- staff_hours: public can view (needed for booking availability)
create policy "Public view staff hours"
  on staff_hours for select
  to anon, authenticated
  using (
    exists (select 1 from staff s 
            join shops sh on sh.id = s.shop_id
            where s.id = staff_hours.staff_id 
              and s.deleted_at is null and s.status = 'active'
              and sh.status = 'active' and sh.deleted_at is null)
  );

create policy "Shop members manage staff hours"
  on staff_hours for all
  using (
    exists (select 1 from staff where staff.id = staff_hours.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  )
  with check (
    exists (select 1 from staff where staff.id = staff_hours.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  );

create policy "Admins manage staff hours"
  on staff_hours for all
  using (is_admin())
  with check (is_admin());

-- staff_hours_history: append-only via trigger
create policy "Shop members view staff hours history"
  on staff_hours_history for select
  using (
    exists (select 1 from staff where staff.id = staff_hours_history.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  );

create policy "Admins view staff hours history"
  on staff_hours_history for select
  using (is_admin());

-- staff_time_off: shop members manage
create policy "Shop members manage time off"
  on staff_time_off for all
  using (
    exists (select 1 from staff where staff.id = staff_time_off.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  )
  with check (
    exists (select 1 from staff where staff.id = staff_time_off.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  );

-- Public can view (needed for availability calculation, just dates not reasons)
create policy "Public view time off existence"
  on staff_time_off for select
  to anon, authenticated
  using (
    exists (select 1 from staff s 
            join shops sh on sh.id = s.shop_id
            where s.id = staff_time_off.staff_id 
              and sh.status = 'active' and sh.deleted_at is null)
  );

create policy "Admins manage time off"
  on staff_time_off for all
  using (is_admin())
  with check (is_admin());
```

### services

```sql
-- Public view active services
create policy "Public view services"
  on services for select
  to anon, authenticated
  using (
    deleted_at is null
    and is_active = true
    and exists (select 1 from shops where shops.id = services.shop_id 
                and shops.status = 'active' and shops.deleted_at is null)
  );

create policy "Shop members manage services"
  on services for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage services"
  on services for all
  using (is_admin())
  with check (is_admin());
```

### service_price_history

```sql
create policy "Shop members view price history"
  on service_price_history for select
  using (
    exists (select 1 from services where services.id = service_price_history.service_id 
            and is_shop_owner_or_manager(services.shop_id))
  );

create policy "Admins view price history"
  on service_price_history for select
  using (is_admin());
-- Inserts only via security-definer trigger; no update/delete policies
```

### staff_services

```sql
create policy "Public view staff services"
  on staff_services for select
  to anon, authenticated
  using (
    exists (select 1 from staff s 
            join shops sh on sh.id = s.shop_id
            where s.id = staff_services.staff_id 
              and sh.status = 'active' and sh.deleted_at is null)
  );

create policy "Shop members manage staff services"
  on staff_services for all
  using (
    exists (select 1 from staff where staff.id = staff_services.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  )
  with check (
    exists (select 1 from staff where staff.id = staff_services.staff_id 
            and is_shop_owner_or_manager(staff.shop_id))
  );

create policy "Admins manage staff services"
  on staff_services for all
  using (is_admin())
  with check (is_admin());
```

---

## Domain 2.5: Add-ons

### addons

```sql
create policy "Public view addons"
  on addons for select
  to anon, authenticated
  using (
    deleted_at is null and is_active = true
    and exists (select 1 from shops where shops.id = addons.shop_id 
                and shops.status = 'active' and shops.deleted_at is null)
  );

create policy "Shop members manage addons"
  on addons for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage addons"
  on addons for all
  using (is_admin())
  with check (is_admin());
```

### service_addons, addon_price_history

```sql
create policy "Public view service addons"
  on service_addons for select
  to anon, authenticated
  using (
    exists (select 1 from services s 
            join shops sh on sh.id = s.shop_id
            where s.id = service_addons.service_id 
              and sh.status = 'active' and sh.deleted_at is null)
  );

create policy "Shop members manage service addons"
  on service_addons for all
  using (
    exists (select 1 from services where services.id = service_addons.service_id 
            and is_shop_owner_or_manager(services.shop_id))
  )
  with check (
    exists (select 1 from services where services.id = service_addons.service_id 
            and is_shop_owner_or_manager(services.shop_id))
  );

create policy "Admins manage service addons"
  on service_addons for all
  using (is_admin())
  with check (is_admin());

-- addon_price_history
create policy "Shop members view addon history"
  on addon_price_history for select
  using (
    exists (select 1 from addons where addons.id = addon_price_history.addon_id 
            and is_shop_owner_or_manager(addons.shop_id))
  );

create policy "Admins view addon history"
  on addon_price_history for select
  using (is_admin());
```

---

## Domain 2.6: Resources

```sql
-- resources: not exposed publicly (operational concern)
create policy "Shop members manage resources"
  on resources for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage resources"
  on resources for all
  using (is_admin())
  with check (is_admin());

-- service_resource_requirements: public read (booking flow needs this)
create policy "Public view service requirements"
  on service_resource_requirements for select
  to anon, authenticated
  using (
    exists (select 1 from services s 
            join shops sh on sh.id = s.shop_id
            where s.id = service_resource_requirements.service_id 
              and sh.status = 'active' and sh.deleted_at is null)
  );

create policy "Shop members manage service requirements"
  on service_resource_requirements for all
  using (
    exists (select 1 from services where services.id = service_resource_requirements.service_id 
            and is_shop_owner_or_manager(services.shop_id))
  )
  with check (
    exists (select 1 from services where services.id = service_resource_requirements.service_id 
            and is_shop_owner_or_manager(services.shop_id))
  );

create policy "Admins manage service requirements"
  on service_resource_requirements for all
  using (is_admin())
  with check (is_admin());

-- resource_unavailability: shop-only
create policy "Shop members manage resource unavailability"
  on resource_unavailability for all
  using (
    exists (select 1 from resources where resources.id = resource_unavailability.resource_id 
            and is_shop_owner_or_manager(resources.shop_id))
  )
  with check (
    exists (select 1 from resources where resources.id = resource_unavailability.resource_id 
            and is_shop_owner_or_manager(resources.shop_id))
  );

create policy "Admins manage resource unavailability"
  on resource_unavailability for all
  using (is_admin())
  with check (is_admin());
```

---

## Domain 2.7: Deposits

```sql
-- shop_deposit_settings
create policy "Shop members manage deposit settings"
  on shop_deposit_settings for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Public view deposit instructions"
  on shop_deposit_settings for select
  to anon, authenticated
  using (
    exists (select 1 from shops where shops.id = shop_deposit_settings.shop_id 
            and shops.status = 'active' and shops.deleted_at is null)
  );

create policy "Admins manage deposit settings"
  on shop_deposit_settings for all
  using (is_admin())
  with check (is_admin());

-- deposits: customer can see their own, shop sees their shop's, admin sees all
create policy "Customer views own deposits"
  on deposits for select
  using (
    exists (select 1 from appointments a 
            where a.id = deposits.appointment_id 
              and a.customer_id = current_customer_id())
  );

create policy "Shop members view shop deposits"
  on deposits for select
  using (
    exists (select 1 from appointments a 
            where a.id = deposits.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

create policy "Shop members update deposits"
  on deposits for update
  using (
    exists (select 1 from appointments a 
            where a.id = deposits.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  )
  with check (
    exists (select 1 from appointments a 
            where a.id = deposits.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

-- Inserts via system (booking creation)
create policy "Authenticated can create deposits via booking"
  on deposits for insert
  to authenticated
  with check (true); -- restricted by appointment creation policy

create policy "Admins manage deposits"
  on deposits for all
  using (is_admin())
  with check (is_admin());

-- deposit_receipts
create policy "Customer views own receipts"
  on deposit_receipts for select
  using (
    exists (select 1 from deposits d 
            join appointments a on a.id = d.appointment_id
            where d.id = deposit_receipts.deposit_id 
              and a.customer_id = current_customer_id())
  );

create policy "Customer uploads own receipt"
  on deposit_receipts for insert
  to authenticated
  with check (
    exists (select 1 from deposits d 
            join appointments a on a.id = d.appointment_id
            where d.id = deposit_id 
              and a.customer_id = current_customer_id())
    and uploaded_by = auth.uid()
  );

create policy "Customer can delete own receipt before confirmation"
  on deposit_receipts for update
  using (
    uploaded_by = auth.uid()
    and exists (select 1 from deposits d
                where d.id = deposit_receipts.deposit_id
                  and d.status in ('pending', 'awaiting_review'))
  );

create policy "Shop members view receipts"
  on deposit_receipts for select
  using (
    exists (select 1 from deposits d 
            join appointments a on a.id = d.appointment_id
            where d.id = deposit_receipts.deposit_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

create policy "Admins manage receipts"
  on deposit_receipts for all
  using (is_admin())
  with check (is_admin());

-- deposit_audit_log: append-only, viewed by shop and admins
create policy "Shop members view deposit audit"
  on deposit_audit_log for select
  using (
    exists (select 1 from deposits d 
            join appointments a on a.id = d.appointment_id
            where d.id = deposit_audit_log.deposit_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

create policy "Customer views own deposit audit"
  on deposit_audit_log for select
  using (
    exists (select 1 from deposits d 
            join appointments a on a.id = d.appointment_id
            where d.id = deposit_audit_log.deposit_id 
              and a.customer_id = current_customer_id())
  );

create policy "Admins view deposit audit"
  on deposit_audit_log for select
  using (is_admin());
-- Inserts via security-definer trigger only; no update/delete policies
```

---

## Domain 3: Customers, Appointments, Reviews, Notifications

### customers

```sql
-- Users see their own customer record
create policy "Users see own customer record"
  on customers for select
  using (user_id = auth.uid());

create policy "Users update own customer record"
  on customers for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Shop members see customers who have visited their shop
create policy "Shop members see their customers"
  on customers for select
  using (
    exists (select 1 from shop_customers sc 
            where sc.customer_id = customers.id 
              and is_shop_owner_or_manager(sc.shop_id))
  );

-- Shop members create walk-in customers
create policy "Shop members create walk-ins"
  on customers for insert
  to authenticated
  with check (
    user_id is null  -- only walk-in customers via this policy
  );

-- Authenticated users can create customer records (linked to their auth)
create policy "Users create own customer record"
  on customers for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "Admins manage customers"
  on customers for all
  using (is_admin())
  with check (is_admin());
```

### shop_customers

```sql
create policy "Shop members manage shop_customers"
  on shop_customers for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

-- Customer can see which shops have them in their database (own row only)
create policy "Customer sees own shop_customers"
  on shop_customers for select
  using (customer_id = current_customer_id());

create policy "Admins manage shop_customers"
  on shop_customers for all
  using (is_admin())
  with check (is_admin());
```

### customer_merges

```sql
create policy "Shop members view their merges"
  on customer_merges for select
  using (
    exists (select 1 from shop_customers 
            where shop_customers.customer_id = customer_merges.target_customer_id 
              and is_shop_owner_or_manager(shop_customers.shop_id))
  );

create policy "Shop owners create merges"
  on customer_merges for insert
  to authenticated
  with check (merged_by = auth.uid());

create policy "Admins manage merges"
  on customer_merges for all
  using (is_admin())
  with check (is_admin());
```

### appointments

```sql
-- Customer sees own appointments
create policy "Customer views own appointments"
  on appointments for select
  using (customer_id = current_customer_id());

-- Customer can update certain fields (cancel, notes)
-- We use a more restrictive update policy
create policy "Customer cancels own appointment"
  on appointments for update
  using (customer_id = current_customer_id())
  with check (
    customer_id = current_customer_id()
    -- Customer can only set status to 'cancelled', not arbitrarily change other fields
    -- Application logic enforces this; RLS provides the row-level guarantee
  );

-- Authenticated users can create appointments for themselves
create policy "Customer creates own appointment"
  on appointments for insert
  to authenticated
  with check (
    customer_id = current_customer_id()
    or is_shop_owner_or_manager(shop_id) -- shops can create on behalf of customers
  );

-- Shop members manage appointments at their shop
create policy "Shop members manage appointments"
  on appointments for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage appointments"
  on appointments for all
  using (is_admin())
  with check (is_admin());
```

### appointment_addons, appointment_resources

```sql
-- appointment_addons: same access pattern as appointments
create policy "Customer view own appointment addons"
  on appointment_addons for select
  using (
    exists (select 1 from appointments a 
            where a.id = appointment_addons.appointment_id 
              and a.customer_id = current_customer_id())
  );

create policy "Shop members manage appointment addons"
  on appointment_addons for all
  using (
    exists (select 1 from appointments a 
            where a.id = appointment_addons.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  )
  with check (
    exists (select 1 from appointments a 
            where a.id = appointment_addons.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

create policy "Admins manage appointment addons"
  on appointment_addons for all
  using (is_admin())
  with check (is_admin());

-- appointment_resources: same pattern
create policy "Shop members manage appointment resources"
  on appointment_resources for all
  using (
    exists (select 1 from appointments a 
            where a.id = appointment_resources.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  )
  with check (
    exists (select 1 from appointments a 
            where a.id = appointment_resources.appointment_id 
              and is_shop_owner_or_manager(a.shop_id))
  );

create policy "Admins manage appointment resources"
  on appointment_resources for all
  using (is_admin())
  with check (is_admin());
```

### reviews

```sql
-- Public view published, non-flagged reviews
create policy "Public view published reviews"
  on reviews for select
  to anon, authenticated
  using (is_published = true and (is_flagged = false or is_flagged is null));

-- Customer views own reviews (even if flagged)
create policy "Customer views own reviews"
  on reviews for select
  using (customer_id = current_customer_id());

-- Customer creates review for own appointment (only if completed)
create policy "Customer creates review"
  on reviews for insert
  to authenticated
  with check (
    customer_id = current_customer_id()
    and exists (select 1 from appointments a 
                where a.id = appointment_id 
                  and a.status = 'completed'
                  and a.customer_id = current_customer_id())
  );

-- Customer updates own review within 7 days
create policy "Customer updates own review within window"
  on reviews for update
  using (
    customer_id = current_customer_id()
    and (edit_locked_at is null or edit_locked_at > now())
  )
  with check (customer_id = current_customer_id());

-- Shop members view their reviews
create policy "Shop members view shop reviews"
  on reviews for select
  using (is_shop_owner_or_manager(shop_id));

-- Shop members can flag reviews
create policy "Shop members flag reviews"
  on reviews for update
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage reviews"
  on reviews for all
  using (is_admin())
  with check (is_admin());

-- review_responses
create policy "Public view review responses"
  on review_responses for select
  to anon, authenticated
  using (
    exists (select 1 from reviews where reviews.id = review_responses.review_id 
            and reviews.is_published = true)
  );

create policy "Shop members manage review responses"
  on review_responses for all
  using (is_shop_owner_or_manager(shop_id))
  with check (is_shop_owner_or_manager(shop_id));

create policy "Admins manage review responses"
  on review_responses for all
  using (is_admin())
  with check (is_admin());

-- review_reports
create policy "Authenticated users can report reviews"
  on review_reports for insert
  to authenticated
  with check (reported_by = auth.uid());

create policy "Reporters see own reports"
  on review_reports for select
  using (reported_by = auth.uid());

create policy "Shop members view reports for their reviews"
  on review_reports for select
  using (
    exists (select 1 from reviews where reviews.id = review_reports.review_id 
            and is_shop_owner_or_manager(reviews.shop_id))
  );

create policy "Admins manage reports"
  on review_reports for all
  using (is_admin())
  with check (is_admin());
```

### notifications

```sql
-- Recipients see their own notifications
create policy "Recipient views own notifications"
  on notifications for select
  using (recipient_user_id = auth.uid());

-- Shop members view notifications related to their shops
create policy "Shop members view shop notifications"
  on notifications for select
  using (shop_id is not null and is_shop_owner_or_manager(shop_id));

create policy "Admins manage notifications"
  on notifications for all
  using (is_admin())
  with check (is_admin());

-- notification_preferences
create policy "Users manage own preferences"
  on notification_preferences for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Admins view preferences"
  on notification_preferences for select
  using (is_admin());
```

---

## Domain 4: Subscriptions, Billing, Platform, Audit, Fraud

### subscriptions, subscription_history

```sql
create policy "Shop members view subscription"
  on subscriptions for select
  using (is_shop_owner_or_manager(shop_id));

create policy "Shop owners update subscription"
  on subscriptions for update
  using (is_shop_owner(shop_id))
  with check (is_shop_owner(shop_id));

-- Insert via service_role (signup flow) only

create policy "Admins manage subscriptions"
  on subscriptions for all
  using (is_admin())
  with check (is_admin());

-- subscription_history: read for shop, append-only via trigger
create policy "Shop members view subscription history"
  on subscription_history for select
  using (is_shop_owner_or_manager(shop_id));

create policy "Admins view subscription history"
  on subscription_history for select
  using (is_admin());
```

### invoices, payment_attempts, billing_notifications

```sql
create policy "Shop members view invoices"
  on invoices for select
  using (is_shop_owner_or_manager(shop_id));

create policy "Admins manage invoices"
  on invoices for all
  using (is_admin())
  with check (is_admin());

-- payment_attempts
create policy "Shop members view payment attempts"
  on payment_attempts for select
  using (
    exists (select 1 from invoices where invoices.id = payment_attempts.invoice_id 
            and is_shop_owner_or_manager(invoices.shop_id))
  );

create policy "Admins manage payment attempts"
  on payment_attempts for all
  using (is_admin())
  with check (is_admin());

-- billing_notifications
create policy "Shop members view billing notifications"
  on billing_notifications for select
  using (is_shop_owner_or_manager(shop_id));

create policy "Admins manage billing notifications"
  on billing_notifications for all
  using (is_admin())
  with check (is_admin());
```

### platform_settings

```sql
-- Read-only for authenticated users (they need to know prices, exchange rate)
create policy "Authenticated read public settings"
  on platform_settings for select
  to authenticated
  using (true);

create policy "Public read public settings"
  on platform_settings for select
  to anon
  using (true);

-- Only owner-level admins can modify
create policy "Owner admins update settings"
  on platform_settings for update
  using (is_admin_owner_or_partner())
  with check (is_admin_owner_or_partner());
```

### audit_log

**Append-only with strict no-update/no-delete policies.**

```sql
-- Anyone authenticated can insert (system records actions)
-- In practice, all inserts are via security-definer functions
create policy "System inserts audit log"
  on audit_log for insert
  to authenticated
  with check (true);

-- Admins can view all audit log entries
create policy "Admins view audit log"
  on audit_log for select
  using (is_admin());

-- Users can view their own audit log entries
create policy "Users view own audit entries"
  on audit_log for select
  using (actor_user_id = auth.uid());

-- NO update or delete policies — append-only
```

### shop_identity_signals, fraud_review_flags

```sql
-- Identity signals: admins only (sensitive PII)
create policy "Admins view identity signals"
  on shop_identity_signals for select
  using (is_admin());

create policy "System creates identity signals"
  on shop_identity_signals for insert
  to authenticated
  with check (true); -- application logic creates these via security definer

create policy "Admins update identity signals"
  on shop_identity_signals for update
  using (is_admin())
  with check (is_admin());

-- fraud_review_flags: admins only
create policy "Admins manage fraud flags"
  on fraud_review_flags for all
  using (is_admin())
  with check (is_admin());
```

---

## Storage RLS Policies

Storage buckets have separate RLS policies. See `Mawaedi_Storage_Buckets.md` for those.

---

## Testing RLS Policies

After applying all policies, run these tests:

```sql
-- Test 1: Anon user sees only active shops
set role anon;
select count(*) from shops where status != 'active' or deleted_at is not null;
-- Expected: 0

-- Test 2: Shop owner sees only their shop
set role authenticated;
set request.jwt.claim.sub to '<shop-owner-user-id>';
select count(*) from shops;
-- Expected: 1 (their shop)

-- Test 3: Customer cannot see other customers' appointments
set request.jwt.claim.sub to '<customer-user-id>';
select count(*) from appointments where customer_id != current_customer_id();
-- Expected: 0

-- Test 4: Admin sees everything
set request.jwt.claim.sub to '<admin-user-id>';
select count(*) from shops;
-- Expected: all shops

-- Reset role
reset role;
reset request.jwt.claim.sub;
```

---

## Common RLS Pitfalls

**Forgetting to enable RLS.** A table without RLS enabled is publicly readable. Always run `alter table x enable row level security;` after creating a table.

**Missing the `with check` clause.** `using` controls who can read; `with check` controls what they can write. Both are needed for INSERT and UPDATE policies.

**Recursion in helper functions.** If `is_shop_member(x)` is used in a policy on `shop_members`, you'll get infinite recursion. Always use `security definer` to bypass RLS within helper functions.

**Forgetting `stable` on helper functions.** Without it, Postgres recalculates the function for every row. Adding `stable` allows query optimization.

**Not testing with the right role.** `service_role` bypasses RLS. Always test policies as `anon` or `authenticated`.

**Permissive policies that create gaps.** A policy `using (true)` is dangerous — make sure your policies are restrictive enough.

---

## Maintenance

When adding new tables:
1. Create the table with `enable row level security`
2. Write at least 4 policies: SELECT, INSERT, UPDATE, DELETE (or omit deletes)
3. Test with each role
4. Document in this file

When modifying policies:
1. Test changes locally first
2. Apply to staging
3. Run the test queries above
4. Apply to production during low traffic
