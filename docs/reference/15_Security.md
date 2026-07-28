# Mawaedi — Security

> Application security: rate limiting, input sanitization, file upload validation, secrets management, attack mitigation.

---

## Security Posture

Mawaedi handles sensitive data:
- Personal information (names, phones, emails)
- Payment information (Whish references, deposit receipts)
- Business data (shop revenue, customer lists)

Security is not optional. Every layer needs hardening.

---

## 1. Defense in Depth

Multiple layers of protection, not relying on any single defense:

| Layer | Defense |
|---|---|
| Network | Cloudflare WAF, DDoS protection, TLS 1.2+ |
| Application | Input validation, output encoding, CSP headers |
| Authentication | Strong passwords, MFA for admins, JWT with rotation |
| Authorization | RLS at database level, application-level checks |
| Data | Encryption at rest, encryption in transit |
| Infrastructure | Least privilege IAM, secrets in vault |
| Monitoring | Real-time alerting on anomalies |

---

## 2. Authentication Security

### Password Requirements

Enforce in Supabase Auth settings (covered in `06_Auth_Configuration.md`):
- Minimum 8 characters
- Mix of upper/lower/numbers (HIBP password check enabled)
- Block known compromised passwords (haveibeenpwned API)

### Brute Force Protection

Supabase rate limits: 30 sign-in attempts/hour per IP.

Application-level addition:
```typescript
// After 5 failed attempts in 15 minutes for the same email, 
// require CAPTCHA on subsequent attempts
```

Track in Redis or a database table:
```sql
create table internal.auth_attempts (
  email text not null,
  ip inet not null,
  succeeded boolean not null,
  attempted_at timestamptz default now()
);

create index on internal.auth_attempts (email, attempted_at desc);
create index on internal.auth_attempts (ip, attempted_at desc);
```

### Session Security

- HttpOnly cookies (set automatically by Supabase Auth)
- Secure flag (HTTPS only)
- SameSite=Lax (allows top-level navigation, blocks CSRF)
- 1-hour access token expiry, 30-day refresh token
- Refresh token rotation enabled
- Force logout: `delete from auth.refresh_tokens where user_id = ?`

### MFA for Admins

Admin role users MUST have TOTP enabled. Enforce in middleware:

```typescript
// middleware.ts
if (path.startsWith('/admin')) {
  const { data: factors } = await supabase.auth.mfa.listFactors();
  
  if (factors?.totp.length === 0) {
    return NextResponse.redirect('/admin/setup-mfa');
  }
  
  // Check MFA was verified in current session
  const { data: aalLevel } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalLevel?.currentLevel !== 'aal2') {
    return NextResponse.redirect('/admin/verify-mfa');
  }
}
```

---

## 3. Authorization

### Database-Level (RLS)

The primary authorization layer. Every table has policies. Covered in detail in `03_RLS_Policies.md`.

**Key principle:** Even if application code has a bug and tries to access data the user shouldn't see, RLS prevents it.

### Application-Level Checks

In addition to RLS, application code does explicit authorization checks:

```typescript
// Always verify membership before sensitive operations
async function requireShopMembership(shopId: string, requiredRole?: 'owner' | 'manager') {
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new UnauthorizedError();
  
  const { data: membership } = await supabase
    .from('shop_members')
    .select('role')
    .eq('shop_id', shopId)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single();
  
  if (!membership) throw new ForbiddenError('Not a shop member');
  
  if (requiredRole && membership.role !== requiredRole && membership.role !== 'owner') {
    throw new ForbiddenError(`${requiredRole} role required`);
  }
  
  return { user, membership };
}
```

### Admin Operations

For sensitive admin actions (suspending shops, processing refunds), require:
1. Admin role check
2. Recent re-authentication (within last 5 minutes)
3. Audit log entry

```typescript
async function requireRecentAuth() {
  const supabase = await createServerClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new UnauthorizedError();
  
  const lastAuthTime = new Date(session.user.last_sign_in_at!);
  const ageMinutes = (Date.now() - lastAuthTime.getTime()) / 60000;
  
  if (ageMinutes > 5) {
    throw new RecentAuthRequiredError('Please re-enter your password');
  }
}
```

---

## 4. Input Validation

### Server-Side Validation

**Always validate on the server.** Client validation is for UX; server validation is the security boundary.

Use Zod schemas (covered in `13_Forms_And_Validation.md`):

```typescript
import { createBookingSchema } from '@/lib/validation/booking';

export async function POST(request: NextRequest) {
  const body = await request.json();
  
  const result = createBookingSchema.safeParse(body);
  if (!result.success) {
    return NextResponse.json({
      error: { code: 'validation_error', details: result.error.flatten() },
    }, { status: 400 });
  }
  
  // Now use result.data — fully typed and validated
}
```

### SQL Injection Prevention

Supabase JS client uses parameterized queries by default. Never construct SQL strings:

```typescript
// SAFE
await supabase.from('shops').select('*').eq('city', userInput);

// DANGEROUS — never do this
await supabase.rpc('exec_raw_sql', { query: `SELECT * FROM shops WHERE city = '${userInput}'` });
```

For RPC functions that accept user input, parameterize them:

```sql
create or replace function search_shops(search_term text)
returns setof shops
language plpgsql security definer
as $$
begin
  return query
    select * from shops 
    where name ilike '%' || search_term || '%'  -- safe: parameterized
    and status = 'active';
end;
$$;
```

### XSS Prevention

React escapes all rendered values by default:

```jsx
// SAFE — React escapes the user content
<p>{userBio}</p>

// DANGEROUS — bypasses React's escaping
<p dangerouslySetInnerHTML={{ __html: userBio }} />
```

If you must render user-generated HTML (rich text editor output), sanitize first:

```typescript
import DOMPurify from 'isomorphic-dompurify';

const cleanHtml = DOMPurify.sanitize(userBio, {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li'],
  ALLOWED_ATTR: [],
});
```

For Phase 1, don't allow rich text. Plain text only with newlines preserved via CSS `white-space: pre-line`.

### URL Validation

User-provided URLs (website, social media):

```typescript
function isValidHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}
```

When rendering user URLs as links, add `rel="noopener noreferrer"`:

```jsx
<a href={shop.website_url} target="_blank" rel="noopener noreferrer">
  {shop.website_url}
</a>
```

---

## 5. CSRF Protection

Next.js Server Actions have built-in CSRF protection via origin checks. Use Server Actions for state-changing operations whenever possible.

For API routes that accept POST/PUT/PATCH/DELETE:

```typescript
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  const allowedOrigins = [
    'https://mawaedi.com',
    'https://staging.mawaedi.com',
    process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : null,
  ].filter(Boolean);
  
  if (!origin || !allowedOrigins.includes(origin)) {
    return NextResponse.json({ error: 'Invalid origin' }, { status: 403 });
  }
  
  // Process request
}
```

For webhook endpoints (Whish, Resend), use signature verification (HMAC), not origin checks.

---

## 6. Content Security Policy (CSP)

Configure CSP headers to prevent XSS and data exfiltration:

```typescript
// next.config.js
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' 
    https://challenges.cloudflare.com 
    https://maps.googleapis.com 
    https://eu.posthog.com 
    https://browser.sentry-cdn.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: blob: https://*.supabase.co https://images.unsplash.com https://maps.googleapis.com https://maps.gstatic.com;
  connect-src 'self' https://*.supabase.co https://eu.i.posthog.com https://*.sentry.io;
  frame-src https://challenges.cloudflare.com;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

module.exports = {
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: cspHeader },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
      ],
    }];
  },
};
```

Note: `'unsafe-inline'` and `'unsafe-eval'` for scripts are required by Next.js. Tighter CSP is possible with nonce-based approach but adds complexity.

---

## 7. Rate Limiting

### Application-Level Rate Limits

Use Upstash Redis (or Vercel Edge Config) for rate limiting:

```bash
npm install @upstash/ratelimit @upstash/redis
```

```typescript
// lib/rate-limit.ts
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

export const rateLimits = {
  // Auth endpoints: strict
  auth: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(30, '1 h'),
  }),
  
  // Booking creation: moderate
  booking: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, '1 h'),
  }),
  
  // Public search: generous
  search: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(100, '1 m'),
  }),
  
  // Receipt upload: strict (anti-abuse)
  upload: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, '1 h'),
  }),
};

export async function checkRateLimit(
  type: keyof typeof rateLimits,
  identifier: string
): Promise<{ success: boolean; remaining: number }> {
  const { success, remaining } = await rateLimits[type].limit(identifier);
  return { success, remaining };
}
```

Use in API routes:

```typescript
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  const { success, remaining } = await checkRateLimit('booking', ip);
  
  if (!success) {
    return NextResponse.json({
      error: { code: 'rate_limited', message: 'Too many requests' },
    }, { 
      status: 429,
      headers: { 'Retry-After': '60' },
    });
  }
  
  // Process request
}
```

### Rate Limit Targets

| Endpoint | Limit | Window | Identifier |
|---|---|---|---|
| Login attempts | 5 | 15 min | email |
| Signup | 3 | 1 hour | IP |
| Password reset | 3 | 1 hour | email |
| Booking creation | 10 | 1 hour | user_id |
| Receipt upload | 5 | 1 hour | user_id |
| Search/discovery | 100 | 1 min | IP |
| Dashboard reads | 600 | 1 min | user_id |
| Webhook endpoints | 100 | 1 min | source IP |

---

## 8. CAPTCHA

Use Cloudflare Turnstile (covered in `10_Integrations.md`). Required on:
- Customer signup
- Shop signup
- Login (after 3 failed attempts)
- Password reset
- Public contact forms (if any)

**Not required on:**
- Logged-in user actions
- Booking creation (rate limit is sufficient)
- API endpoints called from app code

---

## 9. File Upload Security

### Validation Layers

```typescript
function validateUpload(file: File, options: {
  maxSizeBytes: number;
  allowedTypes: string[];
  allowedExtensions: string[];
}): { valid: boolean; error?: string } {
  // Size check
  if (file.size > options.maxSizeBytes) {
    return { valid: false, error: 'File too large' };
  }
  
  // MIME type check (client-reported, easily spoofed but quick filter)
  if (!options.allowedTypes.includes(file.type)) {
    return { valid: false, error: 'File type not allowed' };
  }
  
  // Extension check
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!ext || !options.allowedExtensions.includes(ext)) {
    return { valid: false, error: 'File extension not allowed' };
  }
  
  return { valid: true };
}
```

### Magic Number Verification (Server-Side)

Don't trust client-reported MIME type. Verify by reading file's magic bytes:

```typescript
// Edge function or server-side validation
async function verifyImageContent(buffer: Buffer): Promise<string | null> {
  const header = buffer.slice(0, 12);
  
  // JPEG: starts with FF D8 FF
  if (header[0] === 0xFF && header[1] === 0xD8 && header[2] === 0xFF) {
    return 'image/jpeg';
  }
  
  // PNG: starts with 89 50 4E 47
  if (header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4E && header[3] === 0x47) {
    return 'image/png';
  }
  
  // WebP: bytes 8-11 are "WEBP"
  if (header.slice(8, 12).toString() === 'WEBP') {
    return 'image/webp';
  }
  
  // PDF: starts with 25 50 44 46
  if (header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46) {
    return 'application/pdf';
  }
  
  return null; // Unknown format
}
```

### Storage Bucket Security

Already configured in `05_Storage_Buckets.md`:
- File size limits per bucket
- Allowed MIME types per bucket
- RLS policies on `storage.objects`
- Private buckets for sensitive content (deposit receipts, verification docs)

### Image Processing

When users upload photos, process them server-side to:
- Strip EXIF metadata (location data, device info)
- Re-encode (defends against malicious image files)
- Resize to maximum dimensions

```typescript
import sharp from 'sharp';

async function processUploadedImage(buffer: Buffer): Promise<Buffer> {
  return await sharp(buffer)
    .rotate() // auto-rotate based on EXIF
    .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}
```

For Phase 1, do this in an Edge Function before storing the final image.

---

## 10. Webhook Security

All incoming webhooks (Whish, Resend, Stripe future) must verify signatures:

```typescript
import { createHmac, timingSafeEqual } from 'crypto';

function verifyWhishSignature(payload: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(payload).digest('hex');
  
  // Use timing-safe comparison to prevent timing attacks
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signature);
  
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}
```

**Idempotency:** Webhooks may be delivered multiple times. Always check if you've already processed an event:

```typescript
const { data: existingEvent } = await supabase
  .from('payment_attempts')
  .select('id')
  .eq('payment_reference', payload.payment_id)
  .eq('status', 'succeeded')
  .single();

if (existingEvent) return { received: true, duplicate: true };
```

---

## 11. Secrets Management

### Storage

**Never commit secrets to git.** Use:
- **Vercel:** environment variables (production, preview, development)
- **Local dev:** `.env.local` (gitignored)
- **Team sharing:** 1Password vault, Bitwarden organization, or similar
- **Database secrets:** Supabase Vault for cron job credentials

### Environment Variable Naming

```bash
# Public (safe to expose to browser)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
NEXT_PUBLIC_POSTHOG_KEY=

# Private (server-side only)
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_JWT_SECRET=
DATABASE_URL=
RESEND_API_KEY=
WHISH_API_KEY=
WHISH_WEBHOOK_SECRET=
GOOGLE_MAPS_SERVER_API_KEY=
TURNSTILE_SECRET_KEY=
POSTHOG_API_KEY=
SENTRY_AUTH_TOKEN=
CRON_SECRET=
UPSTASH_REDIS_URL=
UPSTASH_REDIS_TOKEN=
```

The `NEXT_PUBLIC_` prefix means Next.js exposes the variable to the browser bundle. Only put truly public values there.

### Rotation Schedule

| Secret | Rotation |
|---|---|
| Supabase service role key | Every 90 days |
| Whish API key | Every 90 days |
| Webhook secrets | Every 6 months |
| Cron secret | Every 6 months |
| Database password | After team changes, otherwise yearly |

After any team member leaves: rotate all secrets they had access to within 24 hours.

---

## 12. Logging Security

### What NOT to log

- Full request bodies (may contain passwords, payment info)
- User passwords (even hashed)
- API keys, tokens, secrets
- Full credit card numbers (we don't handle these)
- National ID numbers (PII)
- Customer PII when not needed for debugging

### Sanitizing Logs

```typescript
function sanitizeForLog(obj: any): any {
  const sensitiveKeys = ['password', 'token', 'secret', 'api_key', 'card_number', 'national_id'];
  
  if (typeof obj !== 'object' || obj === null) return obj;
  
  return Object.fromEntries(
    Object.entries(obj).map(([k, v]) => [
      k,
      sensitiveKeys.some(s => k.toLowerCase().includes(s)) 
        ? '[REDACTED]' 
        : sanitizeForLog(v),
    ])
  );
}
```

Use in error reporting:

```typescript
import * as Sentry from '@sentry/nextjs';

try {
  await createBooking(input);
} catch (error) {
  Sentry.captureException(error, {
    extra: { input: sanitizeForLog(input) },
  });
  throw error;
}
```

---

## 13. PII Handling

### Data Minimization

Only collect what you actually need:
- ✅ Customer name (needed to identify at appointment)
- ✅ Phone (needed for shop to call/SMS)
- ✅ Email (needed for booking confirmations)
- ❌ Full address (not needed — appointments are at the shop)
- ❌ Date of birth (only needed if doing age-restricted services)
- ❌ National ID (only when fraud review triggers)

### Encryption

- **At rest:** Supabase encrypts all data with AES-256
- **In transit:** TLS 1.2+ enforced everywhere
- **Application-level:** not needed for Phase 1 (RLS provides sufficient isolation)

For verification documents and deposit receipts (sensitive), the storage bucket is private and access requires signed URLs.

### Data Retention

- **Active customer data:** retained while account is active
- **Deleted accounts:** soft-deleted for 30 days, then hard-deleted (anonymized in appointments table)
- **Deposit receipts:** retained 1 year, then auto-deleted (job in `09_Background_Jobs.md`)
- **Audit logs:** retained 2 years
- **Verification documents:** retained while shop is active, deleted within 90 days of shop deletion

---

## 14. Monitoring and Alerting

### Security Events to Alert On

- Multiple failed login attempts from same IP (>20 in 1 hour)
- Multiple new shop signups from same IP (>3 in 24 hours)
- Service role key used unexpectedly
- Storage bucket policy violations
- WAF rule triggers (Cloudflare)
- Sentry error spikes

### Audit Log Reviews

Quarterly:
- Review admin actions in `audit_log`
- Verify no unauthorized access patterns
- Check for unusual data access by admins

---

## 15. Incident Response

### If a Breach is Suspected

1. **Contain:** Rotate all credentials immediately
2. **Investigate:** Check audit logs, Sentry errors, database queries
3. **Assess scope:** What data may have been accessed?
4. **Notify:** Inform affected users within 72 hours (GDPR requirement)
5. **Remediate:** Fix the vulnerability, deploy patch
6. **Document:** Post-mortem write-up

### Pre-prepared Response

Have on hand:
- Communication templates (email, social media)
- Legal contact info
- Cyber insurance contact (when applicable)
- Customer support runbook for breach inquiries

---

## 16. Dependency Security

### Automated Updates

Use Dependabot or Renovate for automated dependency updates:

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule:
      interval: weekly
    open-pull-requests-limit: 10
```

### Vulnerability Scanning

```bash
npm audit
npm audit fix
```

Run `npm audit` before each deploy. CI should fail if high/critical vulnerabilities exist.

For more thorough scanning, use Snyk or GitHub Advanced Security.

---

## 17. Penetration Testing

For Phase 1 launch, run automated security scans:
- **OWASP ZAP** — free, web app security scanner
- **Burp Suite Community** — manual testing
- Headers checker: securityheaders.com
- TLS check: ssllabs.com/ssltest

For Phase 2 with significant user base, hire a professional pentester (~$5K-15K for a focused engagement).

---

## 18. Compliance Considerations

### GDPR (because Frankfurt-hosted)

Required:
- Privacy policy
- Cookie consent (for tracking cookies)
- Right to access data (export user data)
- Right to deletion (account deletion flow)
- Data breach notification (72 hours)

### Lebanese Law

Lebanon doesn't have comprehensive data protection law as of 2026. GDPR-level compliance is best practice and protects against future regulation.

---

## 19. Security Checklist (Pre-Launch)

- [ ] All RLS policies tested with each role
- [ ] CSP headers configured and tested
- [ ] HTTPS enforced (HSTS header)
- [ ] All API endpoints have rate limits
- [ ] All forms have CSRF protection (Server Actions or origin checks)
- [ ] All file uploads validate size, MIME, extension, magic bytes
- [ ] Webhook signature verification implemented and tested
- [ ] Secrets in environment variables, not in code
- [ ] `.env.local` in gitignore
- [ ] No service role key exposed to client
- [ ] MFA enabled for all admin accounts
- [ ] Password requirements enforced
- [ ] Email verification required for booking
- [ ] CAPTCHA on signup/login flows
- [ ] Sentry capturing errors without PII
- [ ] Dependency vulnerabilities checked (`npm audit`)
- [ ] Security headers verified (securityheaders.com)
- [ ] Privacy policy and ToS published
- [ ] Account deletion flow works
- [ ] Data export flow works
- [ ] Incident response plan documented

---

## 20. Common Vulnerabilities to Avoid

**IDOR (Insecure Direct Object Reference)** — relying on URL/ID guessing for security. Always verify ownership/membership before showing data.

**Mass assignment** — accepting any field from request and updating database. Always whitelist allowed fields:

```typescript
// BAD
await supabase.from('shops').update(request.body).eq('id', shopId);

// GOOD  
const allowedFields = ['name', 'description', 'phone'];
const updates = Object.fromEntries(
  Object.entries(request.body).filter(([k]) => allowedFields.includes(k))
);
await supabase.from('shops').update(updates).eq('id', shopId);
```

**SSRF (Server-Side Request Forgery)** — fetching user-provided URLs server-side. Validate domain/IP before fetching.

**XXE/XML attacks** — not applicable; we don't parse XML.

**Open redirects** — validate redirect URLs:
```typescript
const allowedRedirects = ['/dashboard', '/account', '/admin'];
if (!allowedRedirects.some(r => redirectTo.startsWith(r))) {
  redirectTo = '/';
}
```

**Path traversal** — never use user input in file paths without validation.

**Server-side template injection** — not applicable; React doesn't have this class of vulnerability.
