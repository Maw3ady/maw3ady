# Mawaedi — External Integrations

> Configuration and implementation for all external services Mawaedi depends on.

---

## Integrations Overview

| Service | Purpose | Phase |
|---|---|---|
| Whish Money | Subscription payments | Phase 1 |
| Resend | Transactional email | Phase 1 |
| Google Maps Platform | Geocoding, maps display | Phase 1 |
| Sentry | Error tracking | Phase 1 |
| PostHog | Product analytics | Phase 1 |
| Cloudflare Turnstile | CAPTCHA | Phase 1 |
| Twilio | SMS reminders | Phase 1.5 |
| WhatsApp Business API | WhatsApp notifications | Phase 2 |

---

## 1. Whish Money

### Background

Whish is Lebanon's primary digital wallet. Mawaedi uses Whish for **subscription payments only** (not deposits — those are offline). The Whish Collect API allows merchants to receive payments from Whish wallet users.

### Onboarding Process

1. Apply for merchant account at https://www.whish.money/business
2. Submit required documents:
   - Business registration (Commercial Register)
   - Tax ID
   - Bank account details
   - Authorized signatory ID
3. Wait for approval (1-4 weeks)
4. Receive API credentials and merchant dashboard access
5. Test in sandbox environment, then go live

**Critical:** Submit application Day 1 of development. The approval timeline is the longest single risk to the project.

### Environment Variables

```bash
WHISH_MERCHANT_ID=mw_xxx
WHISH_API_KEY=xxx
WHISH_WEBHOOK_SECRET=xxx
WHISH_API_URL=https://api.whish.money/v1
WHISH_API_URL_SANDBOX=https://sandbox-api.whish.money/v1
```

### Subscription Payment Flow (Manual Renewal)

Phase 1 uses **payment links** because Whish doesn't natively support recurring billing.

**Flow:**
1. Shop subscribes (clicks "Pay $35/month" or "Pay $357/year")
2. Application creates `invoice` record in `pending` status
3. Application generates a Whish payment link via API
4. Shop opens link in Whish app or browser, completes payment
5. Whish sends webhook to Mawaedi confirming payment
6. Application updates invoice to `paid`, activates subscription

### Creating a Payment Link

```typescript
// lib/integrations/whish.ts
interface WhishPaymentLinkRequest {
  amount: number;
  currency: 'USD' | 'LBP';
  description: string;
  reference: string;
  customer: { name: string; email?: string; phone?: string };
  return_url: string;
  webhook_url: string;
}

export async function createWhishPaymentLink(req: WhishPaymentLinkRequest) {
  const response = await fetch(`${process.env.WHISH_API_URL}/payments/create`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.WHISH_API_KEY}`,
      'Content-Type': 'application/json',
      'X-Merchant-ID': process.env.WHISH_MERCHANT_ID!,
    },
    body: JSON.stringify({
      amount: req.amount,
      currency: req.currency,
      description: req.description,
      external_reference: req.reference,
      customer_name: req.customer.name,
      customer_email: req.customer.email,
      customer_phone: req.customer.phone,
      return_url: req.return_url,
      webhook_url: req.webhook_url,
      expires_in_minutes: 60 * 24 * 7,
    }),
  });
  
  if (!response.ok) throw new Error(`Whish API error: ${await response.text()}`);
  return await response.json();
}
```

### Webhook Handler

```typescript
// app/api/webhooks/whish/route.ts
import { createHmac } from 'crypto';

export async function POST(request: NextRequest) {
  const signature = request.headers.get('x-whish-signature');
  const body = await request.text();
  
  const expectedSignature = createHmac('sha256', process.env.WHISH_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex');
  
  if (signature !== expectedSignature) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  
  const payload = JSON.parse(body);
  const supabase = createServiceRoleClient();
  
  // Idempotency check
  const { data: existing } = await supabase
    .from('payment_attempts')
    .select('id')
    .eq('payment_reference', payload.payment_id)
    .eq('status', 'succeeded')
    .single();
  
  if (existing) return NextResponse.json({ duplicate: true });
  
  const { data: invoice } = await supabase
    .from('invoices')
    .select('*')
    .eq('invoice_number', payload.external_reference)
    .single();
  
  if (!invoice) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  
  if (payload.event === 'payment.succeeded') {
    await supabase.from('payment_attempts').insert({
      invoice_id: invoice.id,
      amount_usd: payload.amount,
      payment_method: 'whish',
      payment_reference: payload.payment_id,
      status: 'succeeded',
      completed_at: new Date().toISOString(),
    });
    
    await supabase.from('invoices').update({
      status: 'paid',
      paid_at: new Date().toISOString(),
      payment_method: 'whish',
      payment_reference: payload.payment_id,
    }).eq('id', invoice.id);
    
    await supabase.from('subscriptions').update({
      status: 'active',
      current_period_start: invoice.period_start,
      current_period_end: invoice.period_end,
      grace_period_ends_at: null,
    }).eq('id', invoice.subscription_id);
    
    await supabase.from('billing_notifications').insert({
      shop_id: invoice.shop_id,
      subscription_id: invoice.subscription_id,
      invoice_id: invoice.id,
      type: 'payment_received',
      channel: 'email',
      status: 'pending',
    });
  }
  
  return NextResponse.json({ received: true });
}
```

### Manual Reconciliation

If a webhook doesn't fire, admins need a manual reconciliation tool that verifies the Whish transaction via API and marks the invoice paid.

### Phase 1 Limitations

- **No automated recurring charges:** Each renewal requires the shop to click a new payment link
- **No automated refunds:** Processed manually via Whish merchant dashboard

Phase 2 improvements depend on what Whish API supports at that time.

---

## 2. Resend (Transactional Email)

### Setup

1. Sign up at https://resend.com
2. Verify domain `mawaedi.com` (DKIM, SPF records)
3. Generate API key

```bash
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=Mawaedi <noreply@mawaedi.com>
RESEND_REPLY_TO=support@mawaedi.com
```

### Domain Verification (Critical)

Without proper DNS records, emails go to spam:

```
TXT record:
v=spf1 include:_spf.resend.com ~all

CNAME records:
resend._domainkey.mawaedi.com → resend._domainkey.resend.com
```

Verify in Resend dashboard before sending any emails.

### Sending Email

```typescript
// lib/integrations/email.ts
export async function sendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  reply_to?: string;
  tags?: { name: string; value: string }[];
}) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM_EMAIL!,
      to: Array.isArray(params.to) ? params.to : [params.to],
      subject: params.subject,
      html: params.html,
      reply_to: params.reply_to ?? process.env.RESEND_REPLY_TO,
      tags: params.tags,
    }),
  });
  
  if (!response.ok) throw new Error(`Resend error: ${await response.text()}`);
  return await response.json();
}
```

### React Email Templates

Use React Email for type-safe templates. Install:

```bash
npm install @react-email/components @react-email/render
```

Example template:

```typescript
// emails/booking-confirmation.tsx
import { Html, Body, Container, Heading, Text, Button, Hr } from '@react-email/components';

export function BookingConfirmationEmail({
  customerName,
  shopName,
  serviceName,
  staffName,
  startsAt,
  totalAmount,
  bookingUrl,
}: BookingConfirmationProps) {
  return (
    <Html>
      <Body style={{ fontFamily: 'Montserrat, sans-serif' }}>
        <Container style={{ maxWidth: 600, margin: '0 auto' }}>
          <div style={{ backgroundColor: '#204a43', padding: 32, textAlign: 'center' }}>
            <Heading style={{ color: 'white', margin: 0 }}>Mawaedi</Heading>
          </div>
          <div style={{ padding: 32 }}>
            <Heading as="h2">Booking confirmed!</Heading>
            <Text>Hi {customerName},</Text>
            <Text>Your appointment at <strong>{shopName}</strong> has been confirmed.</Text>
            <div style={{ backgroundColor: '#f9f9f9', padding: 24, borderRadius: 8, margin: '24px 0' }}>
              <Text><strong>Service:</strong> {serviceName}</Text>
              <Text><strong>Staff:</strong> {staffName}</Text>
              <Text><strong>Date:</strong> {startsAt.toLocaleDateString()}</Text>
              <Text><strong>Time:</strong> {startsAt.toLocaleTimeString()}</Text>
              <Text><strong>Total:</strong> ${totalAmount.toFixed(2)}</Text>
            </div>
            <Button href={bookingUrl} style={{ 
              backgroundColor: '#ba3531', color: 'white', 
              padding: '14px 32px', borderRadius: 6 
            }}>
              View Booking
            </Button>
          </div>
        </Container>
      </Body>
    </Html>
  );
}
```

Render and send:

```typescript
import { render } from '@react-email/render';
import { BookingConfirmationEmail } from '@/emails/booking-confirmation';

const html = await render(BookingConfirmationEmail({ /* props */ }));
await sendEmail({ 
  to, 
  subject, 
  html, 
  tags: [{ name: 'type', value: 'booking_confirmation' }] 
});
```

### Webhooks for Delivery Tracking

Configure Resend webhooks at `https://mawaedi.com/api/webhooks/resend`. Track:
- `email.delivered`
- `email.bounced`
- `email.complained`
- `email.opened` (optional, requires tracking pixel)

Update `notifications` table status based on events.

---

## 3. Google Maps Platform

### APIs Used

- **Geocoding API** — convert addresses to lat/long
- **Places API** — autocomplete for shop addresses
- **Maps JavaScript API** — interactive maps
- **Static Maps API** — preview images

### Setup

1. Google Cloud Console: enable APIs above
2. Create API key with restrictions:
   - HTTP referrer: `*.mawaedi.com`, `localhost`
   - API restrictions: only the APIs above
3. Set up billing
4. Enable budget alerts ($50, $100, $200)

```bash
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIzaxxx  # restricted, browser-safe
GOOGLE_MAPS_SERVER_API_KEY=AIzayyy  # server-side, no referrer restriction
```

### Geocoding (Server-Side)

```typescript
export async function geocodeAddress(address: string) {
  const response = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${process.env.GOOGLE_MAPS_SERVER_API_KEY}`
  );
  
  const data = await response.json();
  if (data.status !== 'OK' || !data.results.length) return null;
  
  const result = data.results[0];
  return {
    lat: result.geometry.location.lat,
    lng: result.geometry.location.lng,
    formatted_address: result.formatted_address,
  };
}
```

### Places Autocomplete (Client-Side)

```typescript
// components/AddressAutocomplete.tsx
'use client';

import { useEffect, useRef } from 'react';

export function AddressAutocomplete({ onSelect }: { 
  onSelect: (place: google.maps.places.PlaceResult) => void 
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    if (!inputRef.current || !window.google) return;
    
    const autocomplete = new google.maps.places.Autocomplete(inputRef.current, {
      types: ['establishment', 'address'],
      componentRestrictions: { country: 'lb' },
      fields: ['formatted_address', 'geometry', 'address_components', 'name'],
    });
    
    autocomplete.addListener('place_changed', () => {
      const place = autocomplete.getPlace();
      onSelect(place);
    });
  }, [onSelect]);
  
  return <input ref={inputRef} placeholder="Start typing your address..." />;
}
```

### Cost Optimization

Google Maps charges per request. To minimize costs:
- Use Static Maps API for shop profile pages (much cheaper than interactive)
- Cache geocoding results in `shops.latitude`/`longitude` (don't re-geocode)
- Lazy-load Maps JS only when user opens map view
- Set billing alerts at $50, $100/month

Phase 1 estimated cost: $50-150/month.

---

## 4. Sentry (Error Tracking)

### Setup

```bash
npm install @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

This generates `sentry.client.config.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`.

```typescript
// sentry.server.config.ts
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  environment: process.env.NODE_ENV,
  
  ignoreErrors: ['NEXT_NOT_FOUND', 'NEXT_REDIRECT'],
  
  beforeSend(event) {
    // Don't send PII
    if (event.user?.email) delete event.user.email;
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
    },
    extra: { service_id: input.service_id },
  });
  throw error;
}
```

### Alerts

In Sentry dashboard:
- New issue → Slack #engineering
- Issue spike (>10 events in 5 min) → SMS via PagerDuty
- Performance regression (P95 >2s) → email
- Web Vitals degradation → email

---

## 5. PostHog (Product Analytics)

### Setup

```bash
npm install posthog-js posthog-node
```

```typescript
// lib/posthog.ts
import { PostHog } from 'posthog-node';

let client: PostHog | null = null;

export function getPostHogServer() {
  if (!client) {
    client = new PostHog(process.env.POSTHOG_API_KEY!, {
      host: 'https://eu.posthog.com',
    });
  }
  return client;
}
```

```typescript
// app/providers.tsx
'use client';
import posthog from 'posthog-js';
import { PostHogProvider } from 'posthog-js/react';
import { useEffect } from 'react';

if (typeof window !== 'undefined') {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
    api_host: 'https://eu.i.posthog.com',
    person_profiles: 'identified_only',
    capture_pageview: false,
    session_recording: {
      maskAllInputs: true,
    },
  });
}

export function PostHogClientProvider({ children }: { children: React.ReactNode }) {
  return <PostHogProvider client={posthog}>{children}</PostHogProvider>;
}
```

### Events to Track

**Shop activation funnel:**
- `shop_signup_started`
- `shop_signup_completed`
- `shop_first_service_added`
- `shop_first_appointment_created`
- `shop_subscribed`

**Customer activation funnel:**
- `customer_signup_started`
- `customer_signup_completed`
- `customer_email_verified`
- `customer_first_booking_started`
- `customer_first_booking_completed`

**Engagement:**
- `appointment_created` (props: source, has_addons, has_deposit)
- `appointment_cancelled`
- `appointment_completed`
- `review_submitted`
- `dashboard_viewed`
- `calendar_viewed`

### Identifying Users

```typescript
import posthog from 'posthog-js';

// On login
posthog.identify(user.id, {
  email: user.email,
  user_type: 'shop_owner',
  shop_id: shop.id,
});

// On event
posthog.capture('appointment_created', {
  shop_id: appointment.shop_id,
  source: appointment.source,
  has_addons: appointment.addons.length > 0,
});

// On logout
posthog.reset();
```

### Privacy

Mask all input fields by default in session recording. Don't capture password fields, phone numbers, or other PII.

---

## 6. Cloudflare Turnstile (CAPTCHA)

For public forms (signup, contact). Privacy-friendly alternative to reCAPTCHA.

### Setup

1. Cloudflare dashboard → Turnstile → create site
2. Get site key and secret key

```bash
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4xxx
TURNSTILE_SECRET_KEY=0x4yyy
```

### Implementation

```typescript
// components/Turnstile.tsx
'use client';

import { useEffect, useRef } from 'react';

declare global {
  interface Window { turnstile: any; }
}

export function Turnstile({ onVerify }: { onVerify: (token: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    document.body.appendChild(script);
    
    script.onload = () => {
      if (containerRef.current && window.turnstile) {
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
          callback: onVerify,
          theme: 'light',
        });
      }
    };
    
    return () => {
      if (widgetIdRef.current) window.turnstile?.remove(widgetIdRef.current);
    };
  }, [onVerify]);
  
  return <div ref={containerRef} />;
}
```

### Server Verification

```typescript
async function verifyTurnstile(token: string, ip?: string): Promise<boolean> {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: process.env.TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: ip,
    }),
  });
  
  const data = await response.json();
  return data.success;
}
```

---

## 7. Twilio (Phase 1.5)

### Setup (when ready)

```bash
npm install twilio
```

```typescript
import twilio from 'twilio';

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID!,
  process.env.TWILIO_AUTH_TOKEN!
);

export async function sendSMS(to: string, body: string) {
  return await client.messages.create({
    to,
    from: process.env.TWILIO_PHONE_NUMBER,
    body,
  });
}
```

### Lebanese SMS Considerations

- Some Lebanese carriers block international SMS — use a Lebanese sender ID if possible
- Cost: ~$0.05-0.10 per SMS
- Budget: $50-200/month at moderate volume
- Pre-register sender names with Twilio

---

## 8. Integration Health Monitoring

```typescript
// lib/integrations/health.ts
export async function checkIntegrationHealth() {
  const checks = await Promise.allSettled([
    checkWhish(),
    checkResend(),
    checkGoogleMaps(),
  ]);
  
  return checks.map((result, i) => ({
    service: ['whish', 'resend', 'google_maps'][i],
    status: result.status === 'fulfilled' ? 'healthy' : 'unhealthy',
    error: result.status === 'rejected' ? result.reason.message : null,
  }));
}
```

Expose at `/api/health` for uptime monitoring.

---

## 9. Secrets Management

**Never commit secrets.** Use:
- Vercel environment variables for production/preview
- `.env.local` for local dev (gitignored)
- 1Password or Bitwarden for team sharing

**Rotation policy:**
- API keys: rotate every 90 days
- Webhook secrets: rotate every 6 months
- After team member leaves: rotate all credentials

---

## 10. Cost Summary (Phase 1)

| Service | Monthly Cost |
|---|---|
| Whish | Transaction fees only |
| Resend | Free tier (3K emails) |
| Google Maps | $50-150 |
| Sentry | Free tier |
| PostHog | Free tier (1M events) |
| Cloudflare Turnstile | Free |
| **Total** | **~$50-150/month at launch** |

Scales with usage. Budget $500/month at 100 active shops, $2K/month at 1000 active shops.
