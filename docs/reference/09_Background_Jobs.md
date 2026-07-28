# Mawaedi — Background Jobs

> Scheduled tasks and asynchronous processing. Implemented via Supabase Edge Functions and pg_cron.

---

## Overview

Background jobs handle:
- Scheduled lifecycle events (deposit deadlines, subscription renewals, trial expirations)
- Notification dispatching (emails, SMS in Phase 2)
- Cleanup tasks (orphaned files, expired sessions)
- Periodic aggregations (analytics rollups)

**Implementation:** Mix of Supabase Edge Functions (Deno) triggered by pg_cron, and Vercel Cron Jobs for application-level tasks.

---

## 1. Job Inventory

| Job | Frequency | Implementation |
|---|---|---|
| Process deposit deadlines | Every 15 min | Edge Function + pg_cron |
| Subscription lifecycle | Daily 02:00 UTC | Edge Function + pg_cron |
| Send appointment reminders | Hourly | Edge Function + pg_cron |
| Notification dispatch (queue processor) | Every 1 min | Edge Function + pg_cron |
| Cleanup orphaned storage files | Weekly Sun 04:00 | Edge Function + pg_cron |
| Aggregate daily metrics | Daily 03:00 UTC | Edge Function + pg_cron |
| Verification expiration check | Daily 02:30 UTC | Edge Function + pg_cron |
| Rotate exchange rate | Daily 00:00 UTC | Edge Function + pg_cron |

---

## 2. pg_cron Setup

Enable pg_cron extension and configure jobs:

```sql
-- Enable pg_cron (must be done by Supabase admin)
create extension if not exists pg_cron;

-- Grant usage to postgres role (Supabase already does this)
grant usage on schema cron to postgres;
```

### Scheduling jobs

```sql
-- Schedule a job to run every 15 minutes
select cron.schedule(
  'process-deposit-deadlines',
  '*/15 * * * *',
  $$select net.http_post(
    url := 'https://<project>.supabase.co/functions/v1/process-deposit-deadlines',
    headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')
  )$$
);

-- Daily at 02:00 UTC
select cron.schedule(
  'subscription-lifecycle',
  '0 2 * * *',
  $$select net.http_post(
    url := 'https://<project>.supabase.co/functions/v1/subscription-lifecycle',
    headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')
  )$$
);

-- View scheduled jobs
select * from cron.job;

-- Unschedule a job
select cron.unschedule('process-deposit-deadlines');
```

**Storage of service role key:** Don't put it in the SQL. Use Supabase Vault:

```sql
-- Store secret in vault
select vault.create_secret('<service-role-key>', 'service_role_key');

-- Reference in cron job
select cron.schedule(
  'process-deposit-deadlines',
  '*/15 * * * *',
  $$select net.http_post(
    url := 'https://<project>.supabase.co/functions/v1/process-deposit-deadlines',
    headers := jsonb_build_object(
      'Authorization', 
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')
    )
  )$$
);
```

---

## 3. Job: Process Deposit Deadlines

Auto-cancel bookings where deposit deadline has passed.

**File:** `supabase/functions/process-deposit-deadlines/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  // Verify auth
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response('Unauthorized', { status: 401 });
  }
  
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
    }
  );
  
  // Find deposits past deadline still in pending state
  const { data: expiredDeposits } = await supabase
    .from('deposits')
    .select(`
      *,
      appointment:appointments(id, customer_id, shop_id, starts_at)
    `)
    .eq('status', 'pending')
    .lt('payment_deadline', new Date().toISOString());
  
  if (!expiredDeposits || expiredDeposits.length === 0) {
    return new Response(JSON.stringify({ processed: 0 }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }
  
  let processed = 0;
  
  for (const deposit of expiredDeposits) {
    // Update deposit
    await supabase
      .from('deposits')
      .update({
        status: 'released',
        released_at: new Date().toISOString(),
        release_reason: 'Auto-released: payment deadline passed',
      })
      .eq('id', deposit.id);
    
    // Cancel the appointment
    await supabase
      .from('appointments')
      .update({
        status: 'cancelled',
        cancelled_at: new Date().toISOString(),
        cancelled_by: 'system',
        cancellation_reason: 'Deposit not paid by deadline',
      })
      .eq('id', deposit.appointment.id)
      .eq('status', 'pending_deposit');
    
    // Queue notifications
    await supabase.from('notifications').insert({
      recipient_user_id: null, // resolved later from customer_id
      channel: 'email',
      type: 'booking_cancelled',
      appointment_id: deposit.appointment.id,
      shop_id: deposit.appointment.shop_id,
    });
    
    processed++;
  }
  
  return new Response(JSON.stringify({ processed }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

---

## 4. Job: Subscription Lifecycle

Handle trial expirations, renewals, grace period exits.

**File:** `supabase/functions/subscription-lifecycle/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  
  const results = {
    trial_reminders_sent: 0,
    trials_expired: 0,
    invoices_created: 0,
    grace_period_expired: 0,
  };
  
  // 1. Trial ending reminders (7, 3, 1 days before)
  for (const days of [7, 3, 1]) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + days);
    const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));
    
    const { data: subs } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('status', 'trialing')
      .gte('trial_ends_at', startOfDay.toISOString())
      .lte('trial_ends_at', endOfDay.toISOString());
    
    for (const sub of subs || []) {
      // Check if already sent
      const { data: existing } = await supabase
        .from('billing_notifications')
        .select('id')
        .eq('shop_id', sub.shop_id)
        .eq('type', `trial_ending_${days}d`)
        .single();
      
      if (existing) continue;
      
      await supabase.from('billing_notifications').insert({
        shop_id: sub.shop_id,
        subscription_id: sub.id,
        type: `trial_ending_${days}d`,
        channel: 'email',
        status: 'pending',
      });
      
      results.trial_reminders_sent++;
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
    
    await supabase.from('billing_notifications').insert({
      shop_id: sub.shop_id,
      subscription_id: sub.id,
      type: 'trial_ended',
      channel: 'email',
      status: 'pending',
    });
    
    results.trials_expired++;
  }
  
  // 3. Generate invoices for active subscribers due for renewal
  const { data: dueRenewals } = await supabase
    .from('subscriptions')
    .select('*, shops(name, email)')
    .eq('status', 'active')
    .lt('current_period_end', new Date().toISOString());
  
  for (const sub of dueRenewals || []) {
    // Calculate next period
    const nextStart = new Date(sub.current_period_end);
    const nextEnd = new Date(nextStart);
    if (sub.billing_period === 'monthly') {
      nextEnd.setMonth(nextEnd.getMonth() + 1);
    } else {
      nextEnd.setFullYear(nextEnd.getFullYear() + 1);
    }
    
    // Create invoice
    const dueDate = new Date(nextStart);
    dueDate.setDate(dueDate.getDate() + 7); // 7 days to pay
    
    const { data: invoice } = await supabase
      .from('invoices')
      .insert({
        shop_id: sub.shop_id,
        subscription_id: sub.id,
        period_start: nextStart.toISOString().split('T')[0],
        period_end: nextEnd.toISOString().split('T')[0],
        subtotal_usd: sub.price_usd,
        total_amount_usd: sub.price_usd,
        status: 'pending',
        due_date: dueDate.toISOString().split('T')[0],
      })
      .select()
      .single();
    
    // Update subscription period
    await supabase
      .from('subscriptions')
      .update({
        current_period_start: nextStart.toISOString(),
        current_period_end: nextEnd.toISOString(),
        // Set to past_due — will be back to active when invoice paid
        status: 'past_due',
        grace_period_ends_at: new Date(
          nextStart.getTime() + 7 * 24 * 60 * 60 * 1000
        ).toISOString(),
      })
      .eq('id', sub.id);
    
    // Queue invoice notification
    await supabase.from('billing_notifications').insert({
      shop_id: sub.shop_id,
      subscription_id: sub.id,
      invoice_id: invoice.id,
      type: 'invoice_created',
      channel: 'email',
      status: 'pending',
    });
    
    results.invoices_created++;
  }
  
  // 4. Process grace period expirations
  const { data: gracePeriodEnded } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('status', 'past_due')
    .lt('grace_period_ends_at', new Date().toISOString());
  
  for (const sub of gracePeriodEnded || []) {
    await supabase
      .from('subscriptions')
      .update({ status: 'expired' })
      .eq('id', sub.id);
    
    await supabase.from('billing_notifications').insert({
      shop_id: sub.shop_id,
      subscription_id: sub.id,
      type: 'access_revoked',
      channel: 'email',
      status: 'pending',
    });
    
    results.grace_period_expired++;
  }
  
  return new Response(JSON.stringify(results), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

---

## 5. Job: Send Appointment Reminders

Send 24-hour appointment reminders.

**File:** `supabase/functions/send-appointment-reminders/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  
  // Find appointments starting in ~24 hours that haven't received a reminder
  const targetTime = new Date();
  targetTime.setHours(targetTime.getHours() + 24);
  const windowStart = new Date(targetTime.getTime() - 30 * 60 * 1000); // 30 min before
  const windowEnd = new Date(targetTime.getTime() + 30 * 60 * 1000); // 30 min after
  
  const { data: appointments } = await supabase
    .from('appointments')
    .select(`
      id, customer_id, customer_name_snapshot, shop_id,
      starts_at,
      shop:shops(name, phone),
      service:services(name),
      staff:staff(name),
      customer:customers(email, user_id)
    `)
    .eq('status', 'confirmed')
    .gte('starts_at', windowStart.toISOString())
    .lt('starts_at', windowEnd.toISOString());
  
  let queued = 0;
  
  for (const apt of appointments || []) {
    // Check if reminder already sent
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('appointment_id', apt.id)
      .eq('type', 'booking_reminder_24h')
      .single();
    
    if (existing) continue;
    
    // Skip if no email
    if (!apt.customer?.email) continue;
    
    await supabase.from('notifications').insert({
      recipient_user_id: apt.customer.user_id,
      recipient_email: apt.customer.email,
      channel: 'email',
      type: 'booking_reminder_24h',
      appointment_id: apt.id,
      shop_id: apt.shop_id,
      status: 'pending',
    });
    
    queued++;
  }
  
  return new Response(JSON.stringify({ queued }));
});
```

---

## 6. Job: Notification Dispatch

Process pending notifications and send via providers.

**File:** `supabase/functions/dispatch-notifications/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const TEMPLATES: Record<string, (data: any) => { subject: string; body: string }> = {
  booking_confirmation: (data) => ({
    subject: `Your appointment at ${data.shop_name} is confirmed`,
    body: renderTemplate('booking_confirmation', data),
  }),
  booking_reminder_24h: (data) => ({
    subject: `Reminder: appointment tomorrow at ${data.shop_name}`,
    body: renderTemplate('booking_reminder', data),
  }),
  // ... all other notification types
};

serve(async (req) => {
  const supabase = createClient(/* ... */);
  
  // Pull batch of pending notifications
  const { data: pending } = await supabase
    .from('notifications')
    .select(`
      *,
      appointment:appointments(*, shop:shops(name), service:services(name), staff:staff(name)),
      shop:shops(name, email, phone)
    `)
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);
  
  let sent = 0, failed = 0;
  
  for (const notification of pending || []) {
    try {
      const template = TEMPLATES[notification.type];
      if (!template) {
        throw new Error(`No template for ${notification.type}`);
      }
      
      const { subject, body } = template({
        shop_name: notification.appointment?.shop.name || notification.shop?.name,
        appointment: notification.appointment,
      });
      
      // Send via Resend
      const result = await sendEmail({
        to: notification.recipient_email,
        subject,
        html: body,
      });
      
      // Update notification record
      await supabase
        .from('notifications')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          subject,
          body,
          provider: 'resend',
          provider_message_id: result.id,
        })
        .eq('id', notification.id);
      
      sent++;
    } catch (error) {
      await supabase
        .from('notifications')
        .update({
          status: 'failed',
          failed_at: new Date().toISOString(),
          error_message: error.message,
        })
        .eq('id', notification.id);
      
      failed++;
    }
  }
  
  return new Response(JSON.stringify({ sent, failed }));
});

async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('RESEND_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Mawaedi <noreply@mawaedi.com>',
      to,
      subject,
      html,
    }),
  });
  
  if (!response.ok) {
    throw new Error(`Resend error: ${await response.text()}`);
  }
  
  return await response.json();
}
```

---

## 7. Job: Cleanup Orphaned Storage Files

Weekly cleanup of files not linked to any record.

**File:** `supabase/functions/cleanup-storage/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabase = createClient(/* ... */);
  let deleted = 0;
  
  // 1. Cleanup deposit receipts for hard-deleted deposits
  // (in practice, deposits are never hard-deleted in Phase 1, so this is a no-op)
  
  // 2. Cleanup shop photos for hard-deleted shops
  const { data: orphanedShopPhotos } = await supabase.storage
    .from('shop-photos')
    .list('shops/');
  
  for (const folder of orphanedShopPhotos || []) {
    const shopId = folder.name;
    const { data: shopExists } = await supabase
      .from('shops')
      .select('id')
      .eq('id', shopId)
      .single();
    
    if (!shopExists) {
      // Shop was hard-deleted, remove its photos
      await supabase.storage
        .from('shop-photos')
        .remove([`shops/${shopId}/*`]);
      deleted++;
    }
  }
  
  // 3. Cleanup very old deposit receipts (1+ year for completed deposits)
  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  
  const { data: oldReceipts } = await supabase
    .from('deposit_receipts')
    .select('storage_path, deposit:deposits(status)')
    .lt('uploaded_at', oneYearAgo.toISOString());
  
  for (const receipt of oldReceipts || []) {
    if (['applied', 'refunded', 'forfeited', 'released'].includes(receipt.deposit.status)) {
      await supabase.storage
        .from('deposit-receipts')
        .remove([receipt.storage_path]);
      
      await supabase
        .from('deposit_receipts')
        .update({ deleted_at: new Date().toISOString() })
        .eq('storage_path', receipt.storage_path);
      
      deleted++;
    }
  }
  
  return new Response(JSON.stringify({ deleted }));
});
```

---

## 8. Job: Daily Metrics Aggregation

Pre-compute daily metrics for fast analytics.

**File:** `supabase/functions/aggregate-daily-metrics/index.ts`

Creates rows in materialized view tables:

```sql
-- Materialized view in analytics schema
create materialized view analytics.shop_daily_stats as
select 
  shop_id,
  date_trunc('day', starts_at) as date,
  count(*) as total_appointments,
  count(*) filter (where status = 'completed') as completed,
  count(*) filter (where status = 'cancelled') as cancelled,
  count(*) filter (where status = 'no_show') as no_shows,
  sum(total_amount_usd) filter (where status = 'completed') as revenue_usd,
  count(distinct customer_id) as unique_customers,
  count(distinct customer_id) filter (where source = 'marketplace') as marketplace_customers
from appointments
group by shop_id, date_trunc('day', starts_at);

create unique index on analytics.shop_daily_stats (shop_id, date);
```

The job refreshes this view daily:

```typescript
serve(async (req) => {
  const supabase = createClient(/* ... */);
  
  await supabase.rpc('refresh_materialized_view', {
    view_name: 'analytics.shop_daily_stats',
  });
  
  // Also refresh other analytics views
  await supabase.rpc('refresh_materialized_view', {
    view_name: 'analytics.staff_daily_stats',
  });
  
  return new Response(JSON.stringify({ refreshed: true }));
});
```

The RPC:
```sql
create or replace function refresh_materialized_view(view_name text)
returns void
language plpgsql
security definer
as $$
begin
  execute format('refresh materialized view concurrently %I', view_name);
end;
$$;
```

---

## 9. Job: Verification Expiration Check

Daily check for shops whose verification has expired.

```typescript
serve(async (req) => {
  const supabase = createClient(/* ... */);
  
  // Find shops with expired verification
  const { data: expired } = await supabase
    .from('shops')
    .select('id, name')
    .eq('verification_status', 'verified')
    .lt('verification_expires_at', new Date().toISOString());
  
  let updated = 0;
  
  for (const shop of expired || []) {
    await supabase
      .from('shops')
      .update({ verification_status: 'verification_expired' })
      .eq('id', shop.id);
    
    // Notify admins to re-verify
    await supabase.from('audit_log').insert({
      action: 'shop.verification_expired',
      entity_type: 'shop',
      entity_id: shop.id,
      details: { shop_name: shop.name },
    });
    
    updated++;
  }
  
  return new Response(JSON.stringify({ updated }));
});
```

---

## 10. Job: Update LBP Exchange Rate

Daily update of LBP-USD rate from external source.

```typescript
serve(async (req) => {
  const supabase = createClient(/* ... */);
  
  // Fetch from a reliable source (e.g., lirarate.org API or manual)
  const response = await fetch('https://api.example.com/lbp-rate');
  const { rate } = await response.json();
  
  await supabase
    .from('platform_settings')
    .update({
      lbp_exchange_rate: rate,
      exchange_rate_updated_at: new Date().toISOString(),
    })
    .eq('id', 1);
  
  return new Response(JSON.stringify({ rate }));
});
```

For Phase 1, this might just be a manual admin action rather than automatic, since LBP rate sources can be unreliable.

---

## 11. Vercel Cron Jobs (Application-Level)

For jobs that need access to application context (not just database), use Vercel Cron:

**File:** `vercel.json`
```json
{
  "crons": [
    {
      "path": "/api/cron/sync-shop-ratings",
      "schedule": "0 4 * * *"
    },
    {
      "path": "/api/cron/process-pending-merges",
      "schedule": "0 5 * * *"
    }
  ]
}
```

**Implementation:**
```typescript
// app/api/cron/sync-shop-ratings/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  // Verify it's actually Vercel Cron
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }
  
  const supabase = createServiceRoleClient();
  
  // Recompute shop rating averages
  await supabase.rpc('recompute_shop_ratings');
  
  return NextResponse.json({ success: true });
}
```

---

## 12. Job Monitoring

### Logging
Every job execution logs to `audit_log` or a dedicated `job_runs` table:

```sql
create table if not exists internal.job_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  started_at timestamptz default now(),
  completed_at timestamptz,
  status text check (status in ('running', 'success', 'failed')),
  details jsonb,
  error_message text
);

create index on internal.job_runs (job_name, started_at desc);
```

Each job inserts a row at start and updates at completion.

### Alerts

Configure alerts when:
- A job fails 2+ times in a row
- A job hasn't run in expected window (cron didn't trigger)
- A job runs significantly longer than baseline

Send alerts to Sentry and via email to ops team.

### Idempotency

All jobs must be idempotent — running them twice should produce the same result. Use the "check if already done" pattern:

```typescript
// Before sending notification
const { data: existing } = await supabase
  .from('notifications')
  .select('id')
  .eq('appointment_id', apt.id)
  .eq('type', 'booking_reminder_24h')
  .single();

if (existing) continue; // already sent
```

---

## 13. Job Failure Handling

### Retry policy

For transient failures (network, rate limit), retry with exponential backoff:

```typescript
async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxAttempts) {
        await sleep(1000 * Math.pow(2, attempt - 1)); // 1s, 2s, 4s
      }
    }
  }
  
  throw lastError;
}
```

### Dead letter pattern

If a notification fails 3+ times, mark it as `bounced` and stop retrying. Surface in admin dashboard for manual investigation.

```sql
create or replace function should_retry_notification(notification_id uuid)
returns boolean
language sql stable
as $$
  select 
    coalesce((details->>'retry_count')::int, 0) < 3
  from notifications 
  where id = notification_id;
$$;
```

---

## 14. Job Testing

### Local testing

```bash
# Test an Edge Function locally
supabase functions serve

# Invoke the function
curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/process-deposit-deadlines' \
  --header 'Authorization: Bearer <local-anon-key>'
```

### Staging testing

Deploy to staging Supabase project, manually invoke jobs, verify behavior in staging database.

### Production validation

After deploying job changes:
1. Watch first scheduled run carefully
2. Check `internal.job_runs` for success
3. Verify database changes are correct
4. Sample notifications/emails to ensure delivered

---

## 15. Job Schedule Summary

```sql
-- Master schedule (run from Supabase SQL editor)
select cron.schedule('process-deposit-deadlines', '*/15 * * * *', $$ ... $$);
select cron.schedule('subscription-lifecycle', '0 2 * * *', $$ ... $$);
select cron.schedule('send-appointment-reminders', '0 * * * *', $$ ... $$);
select cron.schedule('dispatch-notifications', '* * * * *', $$ ... $$);
select cron.schedule('cleanup-storage', '0 4 * * 0', $$ ... $$);  -- Sundays 4am
select cron.schedule('aggregate-daily-metrics', '0 3 * * *', $$ ... $$);
select cron.schedule('verification-expiration-check', '30 2 * * *', $$ ... $$);
select cron.schedule('update-lbp-rate', '0 0 * * *', $$ ... $$);
```

---

## 16. Edge Function Deployment

```bash
# Deploy a single function
supabase functions deploy process-deposit-deadlines

# Deploy all functions
supabase functions deploy

# Set environment variables for functions
supabase secrets set RESEND_API_KEY=re_xxx
supabase secrets set CRON_SECRET=xxx

# View logs
supabase functions logs process-deposit-deadlines
```

---

## 17. Verification Checklist

After setting up jobs:

- [ ] All Edge Functions deployed
- [ ] All cron jobs scheduled in pg_cron
- [ ] Service role key stored in vault
- [ ] Each job can be manually invoked via HTTP
- [ ] Each job is idempotent (test by running twice)
- [ ] Job runs are logged to `internal.job_runs`
- [ ] Failure alerting configured
- [ ] Notification dispatch works end-to-end
- [ ] Subscription lifecycle test: create trial, fast-forward 30 days, verify expiration
- [ ] Deposit deadline test: create deposit with 1-hour deadline, wait, verify cancellation
- [ ] Reminder test: create appointment 24h out, verify reminder queued and sent
