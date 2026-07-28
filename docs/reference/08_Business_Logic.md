# Mawaedi — Business Logic

> The algorithms and complex flows that power the application. This is the heart of how Mawaedi works.

---

## Overview

Some flows are too complex for direct CRUD. This document specifies:
- Availability calculation (the hardest algorithm in the system)
- Booking creation (transactional, multi-step)
- Deposit lifecycle
- Subscription state machine
- Fraud detection logic
- Customer merge logic
- Cancellation and refund rules

---

## 1. Availability Calculation

**The single most important algorithm in the platform.** Determines whether a customer can book a specific time slot.

### Inputs
- `shop_id`
- `service_id`
- `staff_id` (optional, "any" if null)
- `addon_ids` (optional)
- `date_from`, `date_to`
- `current_time` (server time, in UTC)

### Outputs
List of available time slots, each with available staff members.

### Algorithm

```typescript
async function calculateAvailability(
  supabase: SupabaseClient,
  input: AvailabilityInput
): Promise<TimeSlot[]> {
  const { shop_id, service_id, staff_id, addon_ids, date_from, date_to } = input;
  
  // 1. Load service and validate it's bookable
  const { data: service } = await supabase
    .from('services')
    .select('*, service_resource_requirements(*)')
    .eq('id', service_id)
    .eq('is_active', true)
    .eq('is_bookable_online', true)
    .single();
  
  if (!service) throw new Error('Service not bookable online');
  
  // 2. Calculate total duration including add-ons and buffer
  let totalDuration = service.duration_minutes;
  let totalAddonDuration = 0;
  
  if (addon_ids?.length) {
    const { data: addons } = await supabase
      .from('addons')
      .select('duration_minutes')
      .in('id', addon_ids)
      .eq('is_active', true);
    
    totalAddonDuration = addons?.reduce((sum, a) => sum + a.duration_minutes, 0) ?? 0;
    totalDuration += totalAddonDuration;
  }
  
  totalDuration += service.buffer_minutes;
  
  // 3. Determine which staff to consider
  let candidateStaffIds: string[];
  
  if (staff_id) {
    // Verify staff can perform this service
    const { data: staffService } = await supabase
      .from('staff_services')
      .select('staff_id')
      .eq('staff_id', staff_id)
      .eq('service_id', service_id)
      .single();
    
    if (!staffService) throw new Error('Staff cannot perform this service');
    candidateStaffIds = [staff_id];
  } else {
    // Find all staff who can do this service
    const { data: staffServices } = await supabase
      .from('staff_services')
      .select('staff_id, staff!inner(id, status, is_bookable, deleted_at)')
      .eq('service_id', service_id);
    
    candidateStaffIds = staffServices
      ?.filter(ss => ss.staff.status === 'active' && ss.staff.is_bookable && !ss.staff.deleted_at)
      .map(ss => ss.staff_id) ?? [];
  }
  
  if (candidateStaffIds.length === 0) return [];
  
  // 4. Load shop hours and closures
  const { data: shopHours } = await supabase
    .from('shop_hours')
    .select('*')
    .eq('shop_id', shop_id);
  
  const { data: shopClosures } = await supabase
    .from('shop_closures')
    .select('*')
    .eq('shop_id', shop_id)
    .gte('ends_at', date_from)
    .lte('starts_at', date_to);
  
  // 5. Load staff hours and time off for candidate staff
  const { data: staffHoursData } = await supabase
    .from('staff_hours')
    .select('*')
    .in('staff_id', candidateStaffIds);
  
  const { data: staffTimeOff } = await supabase
    .from('staff_time_off')
    .select('*')
    .in('staff_id', candidateStaffIds)
    .gte('ends_at', date_from)
    .lte('starts_at', date_to);
  
  // 6. Load existing appointments for candidate staff in the date range
  const { data: existingAppointments } = await supabase
    .from('appointments')
    .select('staff_id, starts_at, ends_at')
    .in('staff_id', candidateStaffIds)
    .in('status', ['confirmed', 'pending_deposit'])
    .gte('starts_at', date_from)
    .lte('ends_at', date_to);
  
  // 7. Load resources and their requirements/unavailability
  const requiredResourceTypes = service.service_resource_requirements;
  let resourceData: ResourceAvailability[] = [];
  
  if (requiredResourceTypes && requiredResourceTypes.length > 0) {
    const types = requiredResourceTypes.map(r => r.resource_type);
    
    const { data: resources } = await supabase
      .from('resources')
      .select('*')
      .eq('shop_id', shop_id)
      .in('type', types)
      .eq('is_active', true)
      .is('deleted_at', null);
    
    const { data: resourceUnavail } = await supabase
      .from('resource_unavailability')
      .select('*')
      .in('resource_id', resources?.map(r => r.id) ?? [])
      .gte('ends_at', date_from)
      .lte('starts_at', date_to);
    
    const { data: appointmentResources } = await supabase
      .from('appointment_resources')
      .select('resource_id, appointments!inner(starts_at, ends_at, status)')
      .in('resource_id', resources?.map(r => r.id) ?? [])
      .in('appointments.status', ['confirmed', 'pending_deposit']);
    
    resourceData = buildResourceAvailability(resources, resourceUnavail, appointmentResources);
  }
  
  // 8. Generate candidate time slots (15-minute intervals during business hours)
  const candidateSlots = generateCandidateSlots(
    date_from,
    date_to,
    shopHours,
    shopClosures,
    totalDuration,
    15 // slot granularity in minutes
  );
  
  // 9. For each candidate slot, determine available staff and resources
  const availableSlots: TimeSlot[] = [];
  
  for (const slot of candidateSlots) {
    const availableStaff: StaffAvailability[] = [];
    
    for (const staffId of candidateStaffIds) {
      // Check staff is working at this time
      if (!isStaffWorking(staffId, slot.starts_at, slot.ends_at, staffHoursData, staffTimeOff)) {
        continue;
      }
      
      // Check no conflicting appointment
      if (hasConflictingAppointment(staffId, slot.starts_at, slot.ends_at, existingAppointments)) {
        continue;
      }
      
      availableStaff.push({ staff_id: staffId });
    }
    
    if (availableStaff.length === 0) continue;
    
    // Check resource availability if needed
    if (requiredResourceTypes && requiredResourceTypes.length > 0) {
      const resourcesAvailable = checkResourceAvailability(
        slot,
        requiredResourceTypes,
        resourceData
      );
      
      if (!resourcesAvailable) continue;
    }
    
    availableSlots.push({
      starts_at: slot.starts_at,
      ends_at: slot.ends_at,
      available_staff: availableStaff,
    });
  }
  
  return availableSlots;
}
```

### Helper Functions

```typescript
function isStaffWorking(
  staffId: string,
  startsAt: Date,
  endsAt: Date,
  staffHoursData: StaffHours[],
  staffTimeOff: StaffTimeOff[]
): boolean {
  // Get day of week (0 = Sunday) in shop's timezone
  const dayOfWeek = startsAt.getDay();
  
  // Check staff hours for that day
  const dayHours = staffHoursData.filter(
    sh => sh.staff_id === staffId && sh.day_of_week === dayOfWeek
  );
  
  if (dayHours.length === 0) return false;
  
  const startTime = startsAt.toTimeString().slice(0, 8); // 'HH:MM:SS'
  const endTime = endsAt.toTimeString().slice(0, 8);
  
  // Slot must fit entirely within at least one shift
  const fits = dayHours.some(sh => 
    startTime >= sh.start_time && endTime <= sh.end_time
  );
  
  if (!fits) return false;
  
  // Check time off
  const hasTimeOff = staffTimeOff.some(to =>
    to.staff_id === staffId &&
    new Date(to.starts_at) < endsAt &&
    new Date(to.ends_at) > startsAt
  );
  
  return !hasTimeOff;
}

function hasConflictingAppointment(
  staffId: string,
  startsAt: Date,
  endsAt: Date,
  appointments: Appointment[]
): boolean {
  return appointments.some(apt =>
    apt.staff_id === staffId &&
    new Date(apt.starts_at) < endsAt &&
    new Date(apt.ends_at) > startsAt
  );
}

function checkResourceAvailability(
  slot: TimeSlot,
  requirements: ResourceRequirement[],
  resourceData: ResourceAvailability[]
): boolean {
  for (const requirement of requirements) {
    const availableCount = resourceData.filter(r =>
      r.type === requirement.resource_type &&
      r.isAvailableDuring(slot.starts_at, slot.ends_at)
    ).length;
    
    if (availableCount < requirement.quantity) return false;
  }
  return true;
}

function generateCandidateSlots(
  dateFrom: Date,
  dateTo: Date,
  shopHours: ShopHours[],
  shopClosures: ShopClosure[],
  durationMinutes: number,
  granularityMinutes: number
): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const current = new Date(dateFrom);
  
  while (current <= dateTo) {
    const dayOfWeek = current.getDay();
    const todayHours = shopHours.find(sh => sh.day_of_week === dayOfWeek);
    
    if (todayHours && !todayHours.is_closed) {
      const dayStart = new Date(current);
      const [openH, openM] = todayHours.open_time.split(':').map(Number);
      dayStart.setHours(openH, openM, 0, 0);
      
      const dayEnd = new Date(current);
      const [closeH, closeM] = todayHours.close_time.split(':').map(Number);
      dayEnd.setHours(closeH, closeM, 0, 0);
      
      // Generate slots every {granularity} minutes
      let slotStart = new Date(dayStart);
      while (slotStart.getTime() + durationMinutes * 60000 <= dayEnd.getTime()) {
        const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60000);
        
        // Skip if conflicts with shop closure
        const closed = shopClosures.some(sc =>
          new Date(sc.starts_at) < slotEnd && new Date(sc.ends_at) > slotStart
        );
        
        if (!closed) {
          slots.push({ starts_at: new Date(slotStart), ends_at: slotEnd });
        }
        
        slotStart = new Date(slotStart.getTime() + granularityMinutes * 60000);
      }
    }
    
    current.setDate(current.getDate() + 1);
  }
  
  return slots;
}
```

### Performance Considerations

**Caching:** Cache shop hours, staff hours, and service definitions (they don't change often). Invalidate on update.

**Incremental computation:** Don't recompute the full availability for 14 days every time. Cache for 5 minutes per shop.

**Indexes:** Critical indexes for this query:
- `appointments(staff_id, starts_at)` — finding conflicts
- `appointments(shop_id, starts_at, status)` — full shop view

**Database vs application:** This algorithm is in TypeScript (Next.js server). Could be a Postgres function for better performance, but harder to maintain. For Phase 1, TypeScript is fine. Optimize later if needed.

---

## 2. Booking Creation Flow

Creating an appointment is transactional — multiple things must happen atomically.

### Steps

```typescript
async function createBooking(input: CreateBookingInput): Promise<Appointment> {
  return await supabase.rpc('create_booking_transaction', {
    p_input: input
  });
}
```

The RPC function (database-side, for atomicity):

```sql
create or replace function create_booking_transaction(p_input jsonb)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_appointment_id uuid;
  v_customer_id uuid;
  v_shop_id uuid;
  v_service services%rowtype;
  v_total_duration int;
  v_addons_total numeric := 0;
  v_total_amount numeric;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_addon_id uuid;
  v_addon addons%rowtype;
  v_resource_req service_resource_requirements%rowtype;
  v_assigned_resource_ids uuid[];
  v_requires_deposit boolean := false;
  v_deposit_amount numeric;
  v_deposit_id uuid;
  v_appointment_status appointment_status := 'confirmed';
  v_payment_deadline timestamptz;
  v_default_deadline_hours int;
begin
  -- 1. Validate inputs
  v_shop_id := (p_input->>'shop_id')::uuid;
  v_starts_at := (p_input->>'starts_at')::timestamptz;
  
  -- Get current customer
  v_customer_id := current_customer_id();
  if v_customer_id is null and (p_input->>'customer_id') is not null then
    v_customer_id := (p_input->>'customer_id')::uuid;
  end if;
  
  if v_customer_id is null then
    raise exception 'Customer not found';
  end if;
  
  -- 2. Check customer is not blocked from this shop
  if exists (
    select 1 from shop_customers 
    where shop_id = v_shop_id and customer_id = v_customer_id and is_blocked = true
  ) then
    raise exception 'customer_blocked' using errcode = '42501';
  end if;
  
  -- 3. Load service
  select * into v_service from services 
  where id = (p_input->>'service_id')::uuid 
    and shop_id = v_shop_id 
    and is_active = true 
    and deleted_at is null;
  
  if not found then
    raise exception 'Service not found' using errcode = 'P0001';
  end if;
  
  -- 4. Calculate total duration including addons and buffer
  v_total_duration := v_service.duration_minutes;
  
  if p_input ? 'addon_ids' then
    for v_addon_id in select * from jsonb_array_elements_text(p_input->'addon_ids')
    loop
      select * into v_addon from addons where id = v_addon_id and is_active = true;
      if found then
        v_total_duration := v_total_duration + v_addon.duration_minutes;
        v_addons_total := v_addons_total + v_addon.price_usd;
      end if;
    end loop;
  end if;
  
  v_total_duration := v_total_duration + v_service.buffer_minutes;
  v_ends_at := v_starts_at + (v_total_duration || ' minutes')::interval;
  v_total_amount := v_service.price_usd + v_addons_total;
  
  -- 5. Check no conflicting appointment for the staff
  if exists (
    select 1 from appointments
    where staff_id = (p_input->>'staff_id')::uuid
      and status in ('confirmed', 'pending_deposit')
      and starts_at < v_ends_at
      and ends_at > v_starts_at
  ) then
    raise exception 'slot_unavailable' using errcode = '42P10';
  end if;
  
  -- 6. Check and assign resources if required
  v_assigned_resource_ids := array[]::uuid[];
  for v_resource_req in 
    select * from service_resource_requirements where service_id = v_service.id
  loop
    -- Find an available resource of this type
    declare
      v_resource_id uuid;
    begin
      select r.id into v_resource_id
      from resources r
      where r.shop_id = v_shop_id
        and r.type = v_resource_req.resource_type
        and r.is_active = true
        and r.deleted_at is null
        and not exists (
          -- Not already booked
          select 1 from appointment_resources ar
          join appointments a on a.id = ar.appointment_id
          where ar.resource_id = r.id
            and a.status in ('confirmed', 'pending_deposit')
            and a.starts_at < v_ends_at
            and a.ends_at > v_starts_at
        )
        and not exists (
          -- Not in unavailability window
          select 1 from resource_unavailability ru
          where ru.resource_id = r.id
            and ru.starts_at < v_ends_at
            and ru.ends_at > v_starts_at
        )
      limit 1;
      
      if v_resource_id is null then
        raise exception 'slot_unavailable' using errcode = '42P10';
      end if;
      
      v_assigned_resource_ids := array_append(v_assigned_resource_ids, v_resource_id);
    end;
  end loop;
  
  -- 7. Determine deposit requirement
  if v_service.requires_deposit then
    v_requires_deposit := true;
    v_deposit_amount := v_service.deposit_amount_usd;
    v_appointment_status := 'pending_deposit';
    
    -- Calculate payment deadline
    if v_service.custom_payment_deadline_hours is not null then
      v_payment_deadline := now() + (v_service.custom_payment_deadline_hours || ' hours')::interval;
    else
      select default_payment_deadline_hours into v_default_deadline_hours
      from shop_deposit_settings where shop_id = v_shop_id;
      
      v_payment_deadline := now() + (coalesce(v_default_deadline_hours, 48) || ' hours')::interval;
    end if;
  end if;
  
  -- 8. Get customer name and phone for snapshot
  declare
    v_customer customers%rowtype;
  begin
    select * into v_customer from customers where id = v_customer_id;
    
    -- 9. Create the appointment
    insert into appointments (
      shop_id, staff_id, service_id, customer_id,
      customer_name_snapshot, customer_phone_snapshot,
      starts_at, ends_at,
      status, payment_status, source,
      service_price_usd, addons_total_usd, total_amount_usd,
      customer_notes
    ) values (
      v_shop_id,
      (p_input->>'staff_id')::uuid,
      v_service.id,
      v_customer_id,
      v_customer.full_name,
      v_customer.phone,
      v_starts_at,
      v_ends_at,
      v_appointment_status,
      'unpaid',
      coalesce((p_input->>'source')::appointment_source, 'marketplace'),
      v_service.price_usd,
      v_addons_total,
      v_total_amount,
      p_input->>'customer_notes'
    ) returning id into v_appointment_id;
  end;
  
  -- 10. Insert appointment_addons
  if p_input ? 'addon_ids' then
    insert into appointment_addons (
      appointment_id, addon_id,
      name_snapshot, price_usd_snapshot, duration_minutes_snapshot
    )
    select 
      v_appointment_id,
      a.id,
      a.name,
      a.price_usd,
      a.duration_minutes
    from addons a
    where a.id::text in (select jsonb_array_elements_text(p_input->'addon_ids'));
  end if;
  
  -- 11. Insert appointment_resources
  if array_length(v_assigned_resource_ids, 1) > 0 then
    insert into appointment_resources (appointment_id, resource_id)
    select v_appointment_id, unnest(v_assigned_resource_ids);
  end if;
  
  -- 12. Create deposit if required
  if v_requires_deposit then
    insert into deposits (
      appointment_id, amount_usd, payment_deadline
    ) values (
      v_appointment_id, v_deposit_amount, v_payment_deadline
    ) returning id into v_deposit_id;
  end if;
  
  -- 13. Ensure shop_customers row exists
  insert into shop_customers (shop_id, customer_id)
  values (v_shop_id, v_customer_id)
  on conflict (shop_id, customer_id) do nothing;
  
  -- 14. Return result
  return jsonb_build_object(
    'appointment_id', v_appointment_id,
    'status', v_appointment_status,
    'total_amount_usd', v_total_amount,
    'requires_deposit', v_requires_deposit,
    'deposit_id', v_deposit_id
  );
end;
$$;
```

### Why a database function?

**Atomicity.** All these steps must succeed or fail together. If we created the appointment but failed to create the deposit, we'd have an orphaned booking. A single transaction guarantees consistency.

**Race conditions.** Two customers booking the same slot simultaneously must result in only one succeeding. The database function holds row locks during the transaction.

**Performance.** All checks happen in one round-trip to the database.

---

## 3. Deposit Lifecycle

```
[Booking with deposit required]
            ↓
       PENDING ←─────────┐
            ↓            │ (rejected, retry)
   [Customer uploads     │
    receipt]             │
            ↓            │
    AWAITING_REVIEW      │
            ↓            │
    [Shop reviews]       │
        ↓       ↓        │
    CONFIRMED  REJECTED ─┘
        ↓
    [Service performed]
        ↓
    APPLIED (or REFUNDED if cancelled)

Alternative paths:
- Customer cancels >24h before → REFUNDED
- Customer no-shows → FORFEITED
- Deadline passed without upload → RELEASED
```

### Status Transitions

| From | To | Trigger |
|---|---|---|
| pending | awaiting_review | Customer uploads receipt |
| pending | released | Deadline passes (auto-cancel job) |
| awaiting_review | confirmed | Shop confirms |
| awaiting_review | rejected | Shop rejects |
| rejected | pending | Customer can re-upload |
| confirmed | applied | Appointment marked completed |
| confirmed | refunded | Customer cancels in advance |
| confirmed | forfeited | Customer no-shows |

### Application logic

```typescript
async function confirmDeposit(depositId: string, notes?: string) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Unauthorized');
  
  // Verify shop membership
  const { data: deposit } = await supabase
    .from('deposits')
    .select('*, appointment:appointments(shop_id)')
    .eq('id', depositId)
    .single();
  
  if (!deposit) throw new Error('Deposit not found');
  if (!await isShopOwnerOrManager(deposit.appointment.shop_id)) {
    throw new Error('Forbidden');
  }
  
  // Update deposit
  const { error } = await supabase
    .from('deposits')
    .update({
      status: 'confirmed',
      confirmed_at: new Date().toISOString(),
      confirmed_by: user.id,
      shop_notes: notes,
    })
    .eq('id', depositId);
  
  if (error) throw error;
  
  // Update appointment status if it was pending_deposit
  const { error: aptError } = await supabase
    .from('appointments')
    .update({
      status: 'confirmed',
      payment_status: 'deposit_paid',
    })
    .eq('id', deposit.appointment_id)
    .eq('status', 'pending_deposit');
  
  if (aptError) throw aptError;
  
  // Send notification to customer
  await dispatchNotification({
    type: 'deposit_confirmed',
    user_id: deposit.customer_id,
    appointment_id: deposit.appointment_id,
  });
}
```

---

## 4. Cancellation Logic

### Customer cancels their own booking

Rules:
- Allowed any time before `starts_at` (we check this; could add a minimum window)
- If deposit was paid:
  - Cancellation > deposit_refund_deadline_hours before → refundable
  - Cancellation < deposit_refund_deadline_hours → forfeited (per service config)

```typescript
async function customerCancelAppointment(appointmentId: string, reason?: string) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  const { data: appointment } = await supabase
    .from('appointments')
    .select('*, service:services(deposit_refundable, deposit_refund_deadline_hours), deposits(*)')
    .eq('id', appointmentId)
    .single();
  
  if (!appointment) throw new Error('Not found');
  
  // Verify ownership
  const customerId = await getCurrentCustomerId(user.id);
  if (appointment.customer_id !== customerId) throw new Error('Forbidden');
  
  // Cannot cancel completed/cancelled bookings
  if (!['confirmed', 'pending_deposit'].includes(appointment.status)) {
    throw new Error('Cannot cancel this booking');
  }
  
  // Cannot cancel past appointments
  if (new Date(appointment.starts_at) < new Date()) {
    throw new Error('Cannot cancel past appointment');
  }
  
  // Update appointment
  await supabase.from('appointments').update({
    status: 'cancelled',
    cancelled_at: new Date().toISOString(),
    cancelled_by: 'customer',
    cancelled_by_user_id: user.id,
    cancellation_reason: reason,
  }).eq('id', appointmentId);
  
  // Handle deposit refund logic
  if (appointment.deposits?.[0]) {
    const deposit = appointment.deposits[0];
    const hoursUntilAppointment = 
      (new Date(appointment.starts_at).getTime() - Date.now()) / (1000 * 60 * 60);
    
    if (deposit.status === 'pending') {
      // Customer hadn't paid yet — release the deposit
      await supabase.from('deposits').update({
        status: 'released',
        released_at: new Date().toISOString(),
        release_reason: 'Booking cancelled before payment',
      }).eq('id', deposit.id);
    } else if (deposit.status === 'confirmed') {
      const refundable = appointment.service.deposit_refundable &&
        hoursUntilAppointment >= appointment.service.deposit_refund_deadline_hours;
      
      if (refundable) {
        await supabase.from('deposits').update({
          status: 'refunded',
          refund_requested_at: new Date().toISOString(),
        }).eq('id', deposit.id);
      } else {
        await supabase.from('deposits').update({
          status: 'forfeited',
        }).eq('id', deposit.id);
      }
    }
  }
  
  // Notify shop
  await dispatchNotification({
    type: 'booking_cancelled_by_customer',
    shop_id: appointment.shop_id,
    appointment_id: appointmentId,
  });
}
```

### Shop cancels appointment

```typescript
async function shopCancelAppointment(appointmentId: string, reason: string) {
  // Similar logic but:
  // - Always refunds deposit (shop's fault)
  // - Notifies customer
  // - Logs in audit
}
```

---

## 5. Subscription Lifecycle

### State machine

```
        ┌──────────┐
        │ TRIALING │ (30 days)
        └────┬─────┘
             ↓
   ┌─────────┴─────────┐
   ↓                   ↓
ACTIVE  ←────────→ EXPIRED
   ↓                   ↑
PAST_DUE ──────────────┘
   ↓
CANCELLED (delayed)
   ↓
EXPIRED

SUSPENDED (admin action) — orthogonal, can happen from any state
```

### Daily Job: Subscription Lifecycle

Run daily at 02:00 UTC:

```typescript
async function processSubscriptionLifecycle() {
  // 1. Send trial-ending reminders
  const trialEndingDates = [7, 3, 1]; // days before trial end
  for (const days of trialEndingDates) {
    const targetDate = addDays(new Date(), days);
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('*, shops(*)')
      .eq('status', 'trialing')
      .gte('trial_ends_at', startOfDay(targetDate).toISOString())
      .lt('trial_ends_at', endOfDay(targetDate).toISOString());
    
    for (const sub of subscriptions || []) {
      await dispatchBillingNotification({
        type: `trial_ending_${days}d`,
        shop_id: sub.shop_id,
      });
    }
  }
  
  // 2. Process expired trials
  const { data: expiredTrials } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'trialing')
    .lt('trial_ends_at', new Date().toISOString());
  
  for (const sub of expiredTrials || []) {
    await supabase
      .from('subscriptions')
      .update({ status: 'expired' })
      .eq('id', sub.id);
    
    await dispatchBillingNotification({
      type: 'trial_ended',
      shop_id: sub.shop_id,
    });
  }
  
  // 3. Generate monthly invoices for active monthly subscribers
  const { data: dueMonthly } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'active')
    .eq('billing_period', 'monthly')
    .lt('current_period_end', new Date().toISOString());
  
  for (const sub of dueMonthly || []) {
    await createSubscriptionInvoice(sub);
  }
  
  // 4. Process annual renewals
  const { data: dueAnnual } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'active')
    .eq('billing_period', 'annual')
    .lt('current_period_end', new Date().toISOString());
  
  for (const sub of dueAnnual || []) {
    await createSubscriptionInvoice(sub);
  }
  
  // 5. Process past_due subscriptions in grace period
  const { data: gracePeriodEnd } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'past_due')
    .lt('grace_period_ends_at', new Date().toISOString());
  
  for (const sub of gracePeriodEnd || []) {
    await supabase
      .from('subscriptions')
      .update({ status: 'expired' })
      .eq('id', sub.id);
    
    await dispatchBillingNotification({
      type: 'access_revoked',
      shop_id: sub.shop_id,
    });
  }
}
```

---

## 6. Annual Refund Fraud Prevention

When an annual subscription is refunded within the 7-day window:

```typescript
async function processAnnualRefund(subscriptionId: string, reason: string) {
  const supabase = createServiceRoleClient();
  
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('*, shop:shops(*)')
    .eq('id', subscriptionId)
    .single();
  
  if (!subscription) throw new Error('Not found');
  
  const daysSinceStart = 
    (Date.now() - new Date(subscription.current_period_start).getTime()) / (1000 * 60 * 60 * 24);
  
  if (daysSinceStart > 7) {
    throw new Error('Refund window expired');
  }
  
  if (subscription.annual_refund_used) {
    throw new Error('This shop has already used their annual refund. Contact support.');
  }
  
  // Mark refund used
  await supabase.from('subscriptions').update({
    annual_refund_used: true,
    annual_refund_used_at: new Date().toISOString(),
    status: 'cancelled',
    cancelled_at: new Date().toISOString(),
    cancellation_reason: reason,
  }).eq('id', subscriptionId);
  
  // Process refund (manual via Whish, log in invoice)
  // ... refund logic
}
```

### Fraud Detection on New Signup

```typescript
async function detectFraudSignals(shopData: ShopRegistration) {
  const flags: FraudFlag[] = [];
  
  // Check 1: Same phone as a shop with annual_refund_used
  const { data: phoneMatch } = await supabase
    .from('shop_identity_signals')
    .select('shop_id, shops!inner(*, subscriptions!inner(*))')
    .eq('shop_phone', shopData.phone)
    .eq('shops.subscriptions.annual_refund_used', true)
    .limit(1);
  
  if (phoneMatch?.length) {
    flags.push({
      signal_type: 'matching_phone',
      signal_strength: 'high',
      hard_block: true,
      reason: 'Phone matches a shop that used annual refund',
    });
  }
  
  // Check 2: Same owner phone with refund history
  if (shopData.owner_phone) {
    const { data: ownerPhoneMatch } = await supabase
      .from('shop_identity_signals')
      .select('shop_id, shops!inner(subscriptions!inner(*))')
      .eq('owner_phone', shopData.owner_phone)
      .eq('shops.subscriptions.annual_refund_used', true);
    
    if (ownerPhoneMatch?.length) {
      flags.push({
        signal_type: 'matching_phone',
        signal_strength: 'high',
        hard_block_annual_only: true,
      });
    }
  }
  
  // Check 3: Recent refund-then-resignup
  const { data: recentRefunds } = await supabase
    .from('subscription_history')
    .select('shop_id')
    .eq('event', 'refunded')
    .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
  
  if (recentRefunds?.length) {
    flags.push({
      signal_type: 'refund_then_resignup',
      signal_strength: 'medium',
    });
  }
  
  // Check 4: Same IP within last 24h
  // ... etc
  
  return flags;
}
```

---

## 7. Customer Merge Logic

When merging walk-in customer into registered customer:

```typescript
async function mergeCustomers(
  sourceId: string, 
  targetId: string, 
  reason: string
) {
  const supabase = createServiceRoleClient();
  
  // Verify both exist
  const { data: source } = await supabase
    .from('customers').select('*').eq('id', sourceId).single();
  const { data: target } = await supabase
    .from('customers').select('*').eq('id', targetId).single();
  
  if (!source || !target) throw new Error('Customer not found');
  
  // Verify source is walk-in (no user_id) and target is registered
  if (source.user_id) throw new Error('Cannot merge registered customer');
  if (!target.user_id) throw new Error('Target must be registered');
  
  // Begin transaction (using RPC)
  await supabase.rpc('merge_customers', {
    p_source_id: sourceId,
    p_target_id: targetId,
    p_reason: reason,
  });
}
```

```sql
create or replace function merge_customers(
  p_source_id uuid,
  p_target_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
as $$
begin
  -- Reassign appointments
  update appointments set customer_id = p_target_id where customer_id = p_source_id;
  
  -- Merge shop_customers (combine metrics)
  insert into shop_customers (
    shop_id, customer_id, total_visits, total_spent_usd, 
    no_show_count, cancelled_count, first_visit_at, last_visit_at
  )
  select 
    sc.shop_id, p_target_id,
    sc.total_visits, sc.total_spent_usd, 
    sc.no_show_count, sc.cancelled_count,
    sc.first_visit_at, sc.last_visit_at
  from shop_customers sc
  where sc.customer_id = p_source_id
  on conflict (shop_id, customer_id) do update set
    total_visits = shop_customers.total_visits + excluded.total_visits,
    total_spent_usd = shop_customers.total_spent_usd + excluded.total_spent_usd,
    no_show_count = shop_customers.no_show_count + excluded.no_show_count,
    cancelled_count = shop_customers.cancelled_count + excluded.cancelled_count,
    first_visit_at = least(shop_customers.first_visit_at, excluded.first_visit_at),
    last_visit_at = greatest(shop_customers.last_visit_at, excluded.last_visit_at);
  
  -- Delete source's shop_customers (replaced above)
  delete from shop_customers where customer_id = p_source_id;
  
  -- Soft delete source customer
  update customers 
  set deleted_at = now(), deleted_by = auth.uid()
  where id = p_source_id;
  
  -- Audit log
  insert into customer_merges (
    source_customer_id, target_customer_id, merged_by, reason
  ) values (
    p_source_id, p_target_id, auth.uid(), p_reason
  );
end;
$$;
```

---

## 8. Review Logic

### Creating a review

Customer can only review their own completed appointments:

```typescript
async function createReview(appointmentId: string, rating: number, comment?: string) {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  
  // Verify appointment exists, is completed, belongs to user
  const { data: apt } = await supabase
    .from('appointments')
    .select('id, status, shop_id, customer_id, staff_id')
    .eq('id', appointmentId)
    .single();
  
  if (!apt || apt.status !== 'completed') {
    throw new Error('Cannot review this appointment');
  }
  
  const customerId = await getCurrentCustomerId(user.id);
  if (apt.customer_id !== customerId) {
    throw new Error('Forbidden');
  }
  
  // Check if review already exists (one per appointment)
  const { data: existing } = await supabase
    .from('reviews')
    .select('id')
    .eq('appointment_id', appointmentId)
    .single();
  
  if (existing) throw new Error('Review already exists');
  
  // Create review
  const { data: review } = await supabase
    .from('reviews')
    .insert({
      appointment_id: appointmentId,
      shop_id: apt.shop_id,
      customer_id: customerId,
      staff_id: apt.staff_id,
      rating,
      comment,
    })
    .select()
    .single();
  
  // Notify shop
  await dispatchNotification({
    type: 'review_received',
    shop_id: apt.shop_id,
  });
  
  return review;
}
```

---

## 9. Search and Discovery

### Shop search ranking

When customer searches, results ranked by:
1. **Verified status** (verified > unverified)
2. **Geographic distance** (if location provided)
3. **Recent activity** (last_active_at)
4. **Rating** (rating_avg, weighted by rating_count)
5. **Text relevance** (if search query)

```typescript
async function searchShops(params: SearchParams) {
  let query = supabase
    .from('shops')
    .select(`
      *,
      shop_categories(category),
      services(price_usd),
      reviews_summary:reviews(count, avg(rating))
    `)
    .eq('status', 'active')
    .is('deleted_at', null);
  
  // Filter by category
  if (params.category) {
    query = query.in('id', 
      supabase.from('shop_categories')
        .select('shop_id')
        .eq('category', params.category)
    );
  }
  
  // Filter by location
  if (params.region) query = query.eq('region', params.region);
  if (params.neighborhood) query = query.eq('neighborhood', params.neighborhood);
  
  // Text search (using trigram similarity)
  if (params.q) {
    query = query.or(`name.ilike.%${params.q}%,description.ilike.%${params.q}%`);
  }
  
  // Verified filter
  if (params.verified_only) {
    query = query.eq('verification_status', 'verified');
  }
  
  // Geographic search
  if (params.lat && params.lng) {
    // Use PostGIS
    const radiusMeters = (params.radius_km ?? 10) * 1000;
    // Custom RPC for distance-based queries
    return await supabase.rpc('search_shops_by_location', {
      p_lat: params.lat,
      p_lng: params.lng,
      p_radius_meters: radiusMeters,
      p_category: params.category,
    });
  }
  
  // Ordering
  if (params.sort === 'rating') {
    query = query.order('rating_avg', { ascending: false });
  } else if (params.sort === 'name') {
    query = query.order('name');
  } else {
    // Default: verified first, then most recently active
    query = query.order('verification_status', { ascending: false })
                  .order('last_active_at', { ascending: false });
  }
  
  const { data, count } = await query.range(
    (params.page - 1) * params.per_page,
    params.page * params.per_page - 1
  );
  
  return { data, total: count };
}
```

---

## 10. Validation Rules

Common validation patterns:

```typescript
import { z } from 'zod';

export const createBookingSchema = z.object({
  shop_id: z.string().uuid(),
  service_id: z.string().uuid(),
  staff_id: z.string().uuid().nullable(),
  starts_at: z.string().datetime(),
  addon_ids: z.array(z.string().uuid()).optional(),
  customer_notes: z.string().max(500).optional(),
});

export const createServiceSchema = z.object({
  category: z.enum(['barber', 'hair_salon', 'nails', 'makeup', 'spa']),
  name: z.string().min(2).max(100),
  description: z.string().max(1000).optional(),
  duration_minutes: z.number().int().min(5).max(720),
  buffer_minutes: z.number().int().min(0).max(60).default(0),
  price_usd: z.number().nonnegative().multipleOf(0.01),
  requires_deposit: z.boolean().default(false),
  deposit_amount_usd: z.number().nonnegative().multipleOf(0.01).optional(),
});

export const phoneSchema = z.string()
  .regex(/^\+\d{8,15}$/, 'Phone must be in E.164 format');
```

Use these consistently in API endpoints, forms, and edge functions.

---

## 11. Performance Optimization Patterns

### Caching layers

1. **CDN** (Vercel) for static pages and assets
2. **ISR (Incremental Static Regeneration)** for shop profiles (revalidate every 5 minutes)
3. **In-memory cache** (Vercel Edge Config or local LRU) for hot data
4. **Database query cache** via materialized views for analytics

### N+1 query prevention

Always select related data in single queries:
```typescript
// BAD: N+1
const shops = await supabase.from('shops').select('*');
for (const shop of shops) {
  const services = await supabase.from('services').select('*').eq('shop_id', shop.id);
}

// GOOD: single query with embed
const { data } = await supabase
  .from('shops')
  .select('*, services(*)');
```

### Pagination

Always paginate. Never `.select('*')` without limits in production.

### Indexes

The migration document lists all indexes. Monitor query performance via Supabase dashboard and add indexes when slow queries appear.
