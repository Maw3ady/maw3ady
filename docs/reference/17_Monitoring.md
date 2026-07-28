# Maw3ady — Monitoring & Observability

> Error tracking, performance monitoring, uptime, logging, and alerting infrastructure.

---

## Monitoring Philosophy

You can't fix what you can't see. Monitoring serves three purposes:

1. **Detect issues** before users complain
2. **Diagnose root causes** when problems occur
3. **Validate hypotheses** about user behavior and system performance

For a solo founder, monitoring needs to be **opinionated and noise-free**. False alarms erode trust in the system. Better few high-signal alerts than many low-signal ones.

---

## Monitoring Stack

| Tool | Purpose | Tier (Phase 1) |
|---|---|---|
| Sentry | Error tracking + performance | Free (5K events/month) |
| PostHog | Product analytics + session replay | Free (1M events/month) |
| Vercel Analytics | Web vitals, traffic | Pro plan included |
| Supabase Dashboard | Database metrics | Pro plan included |
| UptimeRobot or BetterStack | External uptime checks | Free |
| Slack (or email) | Alert delivery | N/A |

Total monitoring cost Phase 1: ~$0 (everything in free tiers). Will grow with traffic.

---

## 1. Sentry — Error Tracking

### Setup

Already covered in `10_Integrations.md`. Quick reference:

```bash
npm install @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

This generates:
- `sentry.client.config.ts` — browser errors
- `sentry.server.config.ts` — Node.js server errors
- `sentry.edge.config.ts` — Edge runtime errors

### Configuration

```typescript
// sentry.client.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  
  // Trace 10% of transactions in production for performance monitoring
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  
  // Capture 10% of sessions for replay, 100% with errors
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  
  integrations: [
    Sentry.replayIntegration({
      maskAllText: false,
      blockAllMedia: false,
      // Mask sensitive form fields
      mask: ['input[type="password"]', 'input[name*="phone"]', '[data-private]'],
    }),
  ],
  
  environment: process.env.NEXT_PUBLIC_ENV,
  
  ignoreErrors: [
    'NEXT_NOT_FOUND',
    'NEXT_REDIRECT',
    // Common browser noise
    'ResizeObserver loop limit exceeded',
    'Network request failed',
  ],
  
  beforeSend(event) {
    // Strip PII
    if (event.user?.email) delete event.user.email;
    if (event.request?.cookies) delete event.request.cookies;
    return event;
  },
});
```

### Capturing Custom Events

```typescript
import * as Sentry from '@sentry/nextjs';

try {
  await createBooking(input);
} catch (error) {
  Sentry.captureException(error, {
    tags: {
      operation: 'create_booking',
      shop_id: input.shop_id,
      service_id: input.service_id,
    },
    extra: {
      // Don't log full input (may have PII)
      input_summary: {
        has_addons: !!input.addon_ids?.length,
        has_notes: !!input.customer_notes,
      },
    },
    user: {
      id: userId, // OK - this is Supabase user UUID, not PII
    },
  });
  throw error;
}
```

### Performance Monitoring

Auto-instrumented for:
- Page loads
- API routes
- Database queries (via Supabase wrapper)

Custom transactions for complex operations:

```typescript
const transaction = Sentry.startTransaction({
  name: 'availability_calculation',
  op: 'compute',
});

try {
  const slots = await calculateAvailability(input);
  transaction.setData('slot_count', slots.length);
  transaction.setData('days_searched', daysCount);
  return slots;
} finally {
  transaction.finish();
}
```

### Alert Rules

In Sentry dashboard:

**Critical alerts (PagerDuty / phone):**
- Error rate > 5% in 5 minutes
- New error type appearing > 10 times in 1 hour
- Database connection errors > 5 in 5 minutes

**Standard alerts (Slack / email):**
- New issue appearing
- Performance regression (P95 latency > 2s)
- Error count > 50 in 1 hour

**Daily summary:**
- Top 5 errors of the day
- Performance summary
- Release health metrics

---

## 2. PostHog — Product Analytics

### What to Track

Three categories:

**Funnel events** — measure conversion:
- `customer_signup_started`
- `customer_signup_completed`
- `customer_email_verified`
- `customer_first_booking_started`
- `customer_first_booking_completed`
- `shop_signup_started`
- `shop_signup_completed`
- `shop_onboarding_step_X_completed`
- `shop_first_service_added`
- `shop_first_appointment_created`
- `shop_subscribed`

**Engagement events** — measure usage:
- `appointment_created`
- `appointment_cancelled`
- `appointment_completed`
- `review_submitted`
- `dashboard_viewed`
- `calendar_viewed`
- `customer_database_searched`

**System events** — debug issues:
- `whish_payment_initiated`
- `whish_payment_succeeded`
- `whish_payment_failed`
- `deposit_uploaded`
- `deposit_confirmed`
- `deposit_rejected`

### Event Properties

Each event should have meaningful properties:

```typescript
import posthog from 'posthog-js';

posthog.capture('appointment_created', {
  shop_id: appointment.shop_id,
  service_id: appointment.service_id,
  source: appointment.source, // marketplace | shop_direct | manual
  has_addons: appointment.addons.length > 0,
  addons_count: appointment.addons.length,
  has_deposit: appointment.requires_deposit,
  deposit_amount: appointment.deposit_amount_usd,
  total_amount: appointment.total_amount_usd,
  staff_specified: !!appointment.staff_id,
  hours_until_appointment: hoursUntilAppointment(appointment.starts_at),
});
```

**Don't include in properties:**
- Customer name, email, phone
- Shop owner name, email, phone
- Specific monetary amounts at the user level (use ranges)
- Anything you wouldn't want to see in an analytics dump

### User Identification

```typescript
// On login or signup
posthog.identify(user.id, {
  user_type: 'shop_owner', // or 'customer' or 'admin'
  shop_id: shop?.id,
  signup_date: user.created_at,
  preferred_language: 'en',
});

// On logout
posthog.reset();
```

### Funnels to Configure

In PostHog dashboard:

**Shop activation funnel:**
1. signup_started → signup_completed → email_verified → first_service_added → first_appointment_created → subscribed

**Customer activation funnel:**
1. signup_started → signup_completed → email_verified → first_booking_started → first_booking_completed

**Booking conversion funnel:**
1. shop_profile_viewed → booking_started → service_selected → staff_selected → time_selected → info_entered → booking_confirmed

Watch dropoff at each step. Sudden changes signal UX issues.

### Cohort Analysis

Define cohorts:
- **Active shops** — created an appointment in last 7 days
- **At-risk shops** — no appointment in last 14 days
- **Power shops** — 50+ appointments/month
- **New customers** — signed up in last 30 days
- **Returning customers** — made 2+ bookings

Track retention week-over-week for each cohort.

### Session Replay

Sample 10% of sessions. Replay specific sessions when:
- Customer reports a bug
- Booking creation fails for a specific user
- Conversion drops on a specific page

**Privacy:** Mask all inputs by default. Verify on staging that no PII appears in replays before enabling in production.

---

## 3. Vercel Analytics

Included with Pro plan. Tracks:
- **Web Vitals:** LCP, FID, CLS, INP, FCP, TTFB
- **Real User Monitoring:** actual user experience by route
- **Geography:** where users are connecting from
- **Devices:** mobile vs desktop breakdown

### Key Metrics to Watch

**Core Web Vitals (Google ranking factor):**
- **LCP (Largest Contentful Paint):** < 2.5s good, < 4s needs improvement
- **CLS (Cumulative Layout Shift):** < 0.1 good
- **INP (Interaction to Next Paint):** < 200ms good

If any vital regresses after a deploy, investigate immediately.

### Speed Insights

Vercel Speed Insights shows:
- Route-by-route performance
- Comparison to baseline
- Mobile vs desktop split
- Geographic latency

Use this to find performance regressions and slow pages.

---

## 4. Supabase Dashboard

Monitor at https://supabase.com/dashboard/project/<your-project>

### Key Metrics

**Database:**
- CPU utilization (alert if > 80% for 5 min)
- Memory usage (alert if > 80%)
- Disk space (alert if > 80%)
- Connection count (alert if > 80% of pool)
- Slow queries (anything > 1s)
- Cache hit ratio (should be > 90%)

**API:**
- Request rate
- Error rate (4xx, 5xx)
- Latency P50, P95, P99

**Auth:**
- Active users
- Sign-up rate
- Failed login attempts (spike indicates attack)

**Storage:**
- Storage size growth
- Bandwidth usage
- Most accessed files

### Custom Alerts

Supabase Pro lets you set alerts. Configure:
- DB CPU > 80% for 5 min → email
- DB disk > 80% → email
- Auth errors spike > 50/min → email + SMS
- API 5xx rate > 5% → email + SMS

---

## 5. Uptime Monitoring

Use UptimeRobot (free) or BetterStack (free tier):

### What to Monitor

**Critical endpoints:**
- `https://maw3ady.com/` — homepage (1 min interval)
- `https://maw3ady.com/api/health` — health check (1 min interval)
- `https://maw3ady.com/[region]/[sample-shop]` — sample shop profile (5 min)
- `https://maw3ady.com/dashboard` — should return 302 redirect to login (5 min)

### Health Check Endpoint

```typescript
// app/api/health/route.ts
import { NextResponse } from 'next/server';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export async function GET() {
  const checks = {
    timestamp: new Date().toISOString(),
    status: 'healthy',
    services: {
      database: 'unknown',
      auth: 'unknown',
      storage: 'unknown',
    },
  };
  
  try {
    const supabase = createServiceRoleClient();
    
    // Database check
    const { error: dbError } = await supabase
      .from('platform_settings')
      .select('id')
      .limit(1);
    checks.services.database = dbError ? 'unhealthy' : 'healthy';
    
    // Auth check (just verify Supabase is reachable)
    checks.services.auth = 'healthy';
    
    // Storage check
    const { error: storageError } = await supabase.storage
      .from('shop-photos')
      .list('', { limit: 1 });
    checks.services.storage = storageError ? 'unhealthy' : 'healthy';
    
    const anyUnhealthy = Object.values(checks.services).some(s => s === 'unhealthy');
    if (anyUnhealthy) checks.status = 'degraded';
    
    return NextResponse.json(checks, { 
      status: checks.status === 'healthy' ? 200 : 503,
    });
  } catch (error) {
    return NextResponse.json({
      ...checks,
      status: 'unhealthy',
      error: (error as Error).message,
    }, { status: 503 });
  }
}
```

### Alert Configuration

UptimeRobot:
- Down for 2 consecutive checks → email + SMS
- Response time > 5s → email warning
- SSL expiring in 30 days → email

---

## 6. Logging Strategy

### Log Levels

Use structured logging:

```typescript
// lib/logger.ts
interface LogContext {
  user_id?: string;
  shop_id?: string;
  request_id?: string;
  [key: string]: any;
}

export const logger = {
  debug: (msg: string, ctx?: LogContext) => console.debug(JSON.stringify({ level: 'debug', msg, ...ctx, ts: new Date().toISOString() })),
  info: (msg: string, ctx?: LogContext) => console.info(JSON.stringify({ level: 'info', msg, ...ctx, ts: new Date().toISOString() })),
  warn: (msg: string, ctx?: LogContext) => console.warn(JSON.stringify({ level: 'warn', msg, ...ctx, ts: new Date().toISOString() })),
  error: (msg: string, err?: Error, ctx?: LogContext) => {
    console.error(JSON.stringify({
      level: 'error',
      msg,
      err: err ? { name: err.name, message: err.message, stack: err.stack } : undefined,
      ...ctx,
      ts: new Date().toISOString(),
    }));
  },
};
```

Usage:

```typescript
logger.info('Booking created', { 
  user_id: userId, 
  shop_id: shopId, 
  appointment_id: appointment.id 
});

logger.error('Whish API call failed', error, { 
  invoice_id: invoiceId,
  attempt_count: 3 
});
```

### Where Logs Go

- **Vercel:** Function logs (last 1 hour, free; longer retention with Log Drains)
- **Supabase:** Database logs, function logs
- **Sentry:** Error logs (errors only, automatically captured)

For Phase 1, this is sufficient. For Phase 2+ with more traffic, consider:
- **Datadog Logs**
- **Logflare** (free tier, integrates with Vercel)
- **Better Stack Logs**

### What NOT to Log

(Covered in `15_Security.md`)
- Passwords, tokens, secrets
- Customer PII when not needed for debugging
- Full request bodies (may contain sensitive data)

---

## 7. Database Performance Monitoring

### Slow Query Detection

Supabase logs slow queries automatically. Review weekly:

```sql
-- In Supabase SQL editor, find slow queries
select 
  query,
  calls,
  mean_exec_time,
  max_exec_time,
  total_exec_time
from pg_stat_statements
where mean_exec_time > 100 -- ms
order by mean_exec_time desc
limit 20;
```

### Index Usage

```sql
-- Find unused indexes
select 
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read
from pg_stat_user_indexes
where idx_scan = 0
order by tablename;

-- Find tables with sequential scans (might need indexes)
select 
  schemaname,
  relname,
  seq_scan,
  seq_tup_read,
  idx_scan,
  n_live_tup
from pg_stat_user_tables
where seq_scan > 1000
order by seq_tup_read desc;
```

Add indexes for frequently sequential-scanned tables.

### Connection Pool Monitoring

```sql
-- Current connection count
select count(*) from pg_stat_activity;

-- Connection by state
select state, count(*) 
from pg_stat_activity 
where datname = 'postgres' 
group by state;
```

If approaching pool limit, investigate connection leaks.

---

## 8. Business Metrics Dashboard

Beyond technical monitoring, track business health:

### Daily Metrics

- Active shops (had appointment in last 24h)
- Appointments created today
- Appointments completed today
- Revenue (subscription + total booking value)
- New customer signups
- New shop signups
- Subscription churn

### Weekly Metrics

- Week-over-week growth
- Retention cohorts
- Top performing shops
- Most popular services
- Customer satisfaction (average rating)
- Deposit conversion rate (uploaded / required)

### Monthly Metrics

- MRR (Monthly Recurring Revenue)
- Annual contract value (LTV)
- CAC (Customer Acquisition Cost — if running ads)
- Net revenue retention
- Active monthly users

### Dashboard Implementation

Build a custom admin dashboard within Maw3ady (covered in `07_API_Reference.md` admin endpoints).

Don't pay for Tableau or Metabase yet. Custom queries in admin dashboard are sufficient at MVP scale.

---

## 9. Alerting Strategy

### Alert Severity Levels

**P0 — Critical (wake me up):**
- Site is completely down
- Database is unreachable
- Payment system is failing
- Data loss detected

**P1 — High (alert within hours):**
- Error rate spike > 5%
- Specific feature broken (booking, payments)
- Subscription billing failures

**P2 — Medium (alert during work hours):**
- Performance regression
- Non-critical feature broken
- Background job failing

**P3 — Low (review in daily/weekly):**
- Performance warnings
- Capacity warnings
- Deprecation notices

### Alert Channels

| Severity | Channel | Time |
|---|---|---|
| P0 | SMS + email + Slack | 24/7 |
| P1 | Slack + email | 24/7 |
| P2 | Slack | Business hours |
| P3 | Daily/weekly digest email | N/A |

### Avoiding Alert Fatigue

- Set thresholds high enough to avoid false alarms
- Review alerts weekly, tune or remove low-signal ones
- Group related alerts (don't get 50 alerts for one outage)
- Self-heal where possible (auto-restart vs alert)

---

## 10. Incident Response

### When an Alert Fires

1. **Acknowledge:** confirm you're investigating
2. **Assess:** is the platform usable? What's affected?
3. **Communicate:** if user-facing, post status update
4. **Mitigate:** stop the bleeding (rollback, disable feature)
5. **Fix:** address root cause
6. **Document:** post-mortem within 48 hours

### Status Page

For Phase 1, simple manual status page is enough:
- Twitter / X account for status updates
- Or a simple notion page

For Phase 2+, use BetterStack Status Page or similar.

### Communication Templates

**Incident detected:**
> We're aware of an issue affecting [feature]. Our team is investigating. Updates to follow.

**Workaround available:**
> [Feature] is temporarily unavailable. In the meantime, you can [workaround]. We'll update when resolved.

**Resolved:**
> The issue affecting [feature] has been resolved as of [time]. We'll publish a detailed post-mortem within 48 hours.

---

## 11. Post-Mortem Template

After every P0/P1 incident, write a post-mortem:

```markdown
# Incident: <short description>

**Date:** YYYY-MM-DD
**Duration:** <start> to <end> (<duration>)
**Severity:** P0 / P1 / P2
**Impact:** <X users affected, Y bookings lost, etc.>

## Summary
<1-2 paragraphs explaining what happened>

## Timeline
- HH:MM — First alert fired
- HH:MM — Investigation began
- HH:MM — Root cause identified
- HH:MM — Mitigation deployed
- HH:MM — Service restored

## Root Cause
<Detailed explanation of why this happened>

## Resolution
<What we did to fix it>

## Lessons Learned

### What went well
- 
- 

### What went poorly
- 
- 

### Action Items
- [ ] Add monitoring for X
- [ ] Update runbook for Y
- [ ] Refactor Z to prevent recurrence

## Follow-up
- Owner: <name>
- Due date: <date>
```

Treat post-mortems as learning opportunities, not blame sessions. The goal is system improvement.

---

## 12. Capacity Planning

Watch trends:

**Storage growth:**
- Track GB used per month
- Estimate when you'll hit Supabase Pro 8GB limit
- Plan upgrade to higher tier before hitting limit

**Database CPU:**
- Look for trending increases week-over-week
- May need compute upgrade ($25 → higher tier)

**Edge function invocations:**
- Vercel free tier: 100K/month, Pro: 1M/month
- Monitor approaching limits

**Bandwidth:**
- Vercel Pro: 1TB/month
- Most usage is image delivery from Supabase Storage

Set alerts at 70% of any quota to avoid surprises.

---

## 13. Monthly Operational Review

Once a month, review:

- All incidents (count, severity, root causes)
- Performance trends (P95 latency by route)
- Error rates by feature
- Capacity utilization
- Cost vs revenue
- Action items from past post-mortems (completion status)

Document findings, set priorities for next month.

---

## 14. Monitoring Verification Checklist

After setup:

- [ ] Sentry receiving errors from production
- [ ] Source maps uploaded for readable stack traces
- [ ] PostHog receiving events from production
- [ ] PostHog session replay working
- [ ] UptimeRobot monitoring all critical endpoints
- [ ] Vercel Analytics enabled
- [ ] Supabase dashboard alerts configured
- [ ] Slack #alerts channel set up
- [ ] Alert thresholds tuned (test by causing an error)
- [ ] Health check endpoint working
- [ ] Status page mechanism in place
- [ ] Post-mortem template documented
- [ ] On-call rotation defined (if team grows)

---

## 15. Tools to Add as You Grow

**Phase 2 considerations:**
- **Datadog or New Relic** — for unified observability
- **Logflare** — for searchable log aggregation
- **BetterStack** — for incident management + status pages
- **PagerDuty** — for on-call rotations (when you have a team)
- **Honeycomb** — for distributed tracing if architecture grows complex

**Don't add these in Phase 1.** The free tiers of Sentry + PostHog + Vercel Analytics cover everything you need until you have meaningful traffic and a team.
