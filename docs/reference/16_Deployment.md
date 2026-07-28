# Maw3ady — Deployment

> Vercel deployment configuration, environment management, CI/CD pipelines, release process.

---

## Deployment Overview

Maw3ady deploys to **Vercel** (Next.js hosting) and **Supabase Cloud** (database + auth + storage + edge functions). Three environments:

| Environment | Purpose | URL |
|---|---|---|
| **Production** | Live user traffic | https://maw3ady.com |
| **Staging** | Pre-production testing | https://staging.maw3ady.com |
| **Preview** | Per-PR test deploys | Auto-generated Vercel URLs |
| **Local** | Developer machines | http://localhost:3000 |

---

## 1. Vercel Project Setup

### Initial Setup

1. Sign up at https://vercel.com
2. Connect GitHub account
3. Import the Maw3ady repo
4. Configure:
   - **Framework Preset:** Next.js (auto-detected)
   - **Root Directory:** `./` (default)
   - **Build Command:** `next build` (default)
   - **Output Directory:** `.next` (default)
   - **Install Command:** `npm install`
   - **Node version:** 20.x (set in `package.json` engines)

### Project Settings

**Settings → General:**
- Project name: `maw3ady`
- Production branch: `main`

**Settings → Domains:**
- Add `maw3ady.com` (primary, redirect from www)
- Add `staging.maw3ady.com` for staging branch

**Settings → Functions:**
- Region: **Frankfurt (fra1)** — closest to Supabase Frankfurt
- Memory: 1024 MB default, increase for image processing functions
- Max duration: 60s default, 300s for long-running jobs

**Settings → Git:**
- Production branch: `main`
- Staging branch: `staging`
- Deploy hooks: configure if needed for triggered deploys

---

## 2. Domain Configuration

### DNS Records

At your domain registrar (Namecheap, Cloudflare, etc.), configure:

```
Type     Name              Value                  TTL
A        @                 76.76.21.21           Auto    (Vercel)
CNAME    www               cname.vercel-dns.com  Auto
CNAME    staging           cname.vercel-dns.com  Auto
CNAME    api               cname.vercel-dns.com  Auto   (optional)

# Email (Resend)
TXT      @                 v=spf1 include:_spf.resend.com ~all
CNAME    resend._domainkey resend._domainkey.resend.com
TXT      _dmarc            v=DMARC1; p=quarantine; rua=mailto:dmarc@maw3ady.com
```

### SSL/TLS

Vercel provisions Let's Encrypt SSL automatically. No action needed.

Verify after DNS propagation:
- https://maw3ady.com loads with valid cert
- https://www.maw3ady.com redirects to apex
- HTTP redirects to HTTPS

---

## 3. Environment Variables

### Setting in Vercel

**Settings → Environment Variables:**

For each variable, select which environments it applies to (Production, Preview, Development).

### Required Variables (Production)

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...                    # CRITICAL: keep secret
SUPABASE_JWT_SECRET=xxx                              # CRITICAL: keep secret
DATABASE_URL=postgresql://...                        # for migrations

# Whish Money
WHISH_MERCHANT_ID=mw_xxx
WHISH_API_KEY=xxx
WHISH_WEBHOOK_SECRET=xxx
WHISH_API_URL=https://api.whish.money/v1

# Email
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=Maw3ady <noreply@maw3ady.com>
RESEND_REPLY_TO=support@maw3ady.com

# Google Maps
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIza...              # referrer-restricted
GOOGLE_MAPS_SERVER_API_KEY=AIza...                   # server-side

# Monitoring
NEXT_PUBLIC_SENTRY_DSN=https://...@sentry.io/...
SENTRY_AUTH_TOKEN=xxx                                # for source map uploads
NEXT_PUBLIC_POSTHOG_KEY=phc_xxx
POSTHOG_API_KEY=phx_xxx                              # server-side

# CAPTCHA
NEXT_PUBLIC_TURNSTILE_SITE_KEY=0x4...
TURNSTILE_SECRET_KEY=0x4...

# Rate limiting
UPSTASH_REDIS_URL=https://...
UPSTASH_REDIS_TOKEN=xxx

# Cron jobs
CRON_SECRET=xxx                                       # random string for cron auth

# App config
NEXT_PUBLIC_SITE_URL=https://maw3ady.com
NEXT_PUBLIC_ENV=production
```

### Variables by Environment

| Variable | Production | Staging | Preview | Dev |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | prod project | staging project | staging project | local |
| `SUPABASE_SERVICE_ROLE_KEY` | prod key | staging key | staging key | local |
| `WHISH_API_URL` | production | sandbox | sandbox | sandbox |
| `NEXT_PUBLIC_SITE_URL` | maw3ady.com | staging.maw3ady.com | preview URL | localhost:3000 |

### Critical Security

- `service_role` keys and `JWT_SECRET` are **production-only** in Vercel
- Never expose `SERVICE_ROLE_KEY` to `NEXT_PUBLIC_*`
- Rotate keys quarterly (see `15_Security.md`)
- Audit env var access in Vercel team settings

---

## 4. Build Configuration

### next.config.js

```javascript
const { withSentryConfig } = require('@sentry/nextjs');

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'maps.googleapis.com' },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  
  experimental: {
    // Server Actions config
    serverActions: {
      bodySizeLimit: '5mb',  // for receipt uploads
    },
    // PPR (Partial Prerendering) when stable
  },
  
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
          // CSP defined in 15_Security.md
        ],
      },
    ];
  },
  
  async redirects() {
    return [
      // Redirect www to apex
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.maw3ady.com' }],
        destination: 'https://maw3ady.com/:path*',
        permanent: true,
      },
    ];
  },
};

module.exports = withSentryConfig(nextConfig, {
  silent: true,
  org: 'maw3ady',
  project: 'maw3ady-web',
});
```

### vercel.json

```json
{
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "installCommand": "npm install",
  "framework": "nextjs",
  "regions": ["fra1"],
  
  "crons": [
    {
      "path": "/api/cron/sync-shop-ratings",
      "schedule": "0 4 * * *"
    },
    {
      "path": "/api/cron/process-pending-merges",
      "schedule": "0 5 * * *"
    }
  ],
  
  "functions": {
    "app/api/webhooks/whish/route.ts": {
      "maxDuration": 30
    },
    "app/api/dashboard/analytics/**/route.ts": {
      "maxDuration": 60
    }
  }
}
```

---

## 5. Database Deployment

### Production Migrations

Migrations live in `supabase/migrations/`. Apply to production manually during low-traffic windows:

```bash
# Always test on staging first
supabase db push --db-url $STAGING_DATABASE_URL

# After staging verification, apply to production
supabase db push --db-url $PRODUCTION_DATABASE_URL
```

### Migration Workflow

1. Create migration locally: `supabase migration new <name>`
2. Test locally: `supabase db reset`
3. Commit migration file to git
4. PR review (especially for schema changes)
5. Merge to `staging` branch
6. Verify on staging environment
7. Merge to `main` branch
8. Apply migration to production database
9. Deploy application code via Vercel (automatic)

### Rolling Back

If a migration breaks production:

```sql
-- Have a rollback SQL ready before applying
-- Example: if migration added a NOT NULL column
alter table appointments drop column new_column;
```

For Phase 1, prefer forward-only migrations. Write a new "fix" migration rather than rolling back.

---

## 6. Edge Functions Deployment

Edge Functions (covered in `09_Background_Jobs.md`) deploy via Supabase CLI:

```bash
# Deploy all functions
supabase functions deploy

# Deploy specific function
supabase functions deploy process-deposit-deadlines

# Set secrets for functions
supabase secrets set RESEND_API_KEY=re_xxx
supabase secrets set CRON_SECRET=xxx

# View logs
supabase functions logs process-deposit-deadlines --tail
```

Automate via GitHub Actions (next section).

---

## 7. CI/CD with GitHub Actions

### Branch Strategy

- `main` — production branch, deploys to maw3ady.com
- `staging` — staging branch, deploys to staging.maw3ady.com
- `feature/*` — feature branches, deploy to Vercel preview URLs
- `hotfix/*` — emergency fixes, can go straight to main with review

### Workflow: CI on PRs

```yaml
# .github/workflows/ci.yml
name: CI

on:
  pull_request:
    branches: [main, staging]
  push:
    branches: [main, staging]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      
      - run: npm ci
      
      - name: Type check
        run: npm run type-check
      
      - name: Lint
        run: npm run lint
      
      - name: Test
        run: npm run test
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL_TEST }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY_TEST }}
      
      - name: Build
        run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL_TEST }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY_TEST }}

  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm audit --audit-level=high
```

### Workflow: Deploy Edge Functions

```yaml
# .github/workflows/deploy-functions.yml
name: Deploy Supabase Functions

on:
  push:
    branches: [main]
    paths:
      - 'supabase/functions/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      
      - uses: supabase/setup-cli@v1
        with:
          version: latest
      
      - run: supabase functions deploy --project-ref ${{ secrets.SUPABASE_PROJECT_REF }}
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
```

### Workflow: Deploy Migrations

```yaml
# .github/workflows/deploy-migrations.yml
name: Deploy Database Migrations

on:
  push:
    branches: [main]
    paths:
      - 'supabase/migrations/**'

jobs:
  migrate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: supabase/setup-cli@v1
      
      - name: Apply migrations to staging
        run: supabase db push --db-url ${{ secrets.STAGING_DATABASE_URL }}
      
      # Manual approval gate
      - name: Wait for production approval
        uses: trstringer/manual-approval@v1
        with:
          secret: ${{ github.TOKEN }}
          approvers: founder-username
      
      - name: Apply migrations to production
        run: supabase db push --db-url ${{ secrets.PRODUCTION_DATABASE_URL }}
```

---

## 8. Release Process

### Standard Release (Weekly)

**Monday:**
- Plan week's work in linear / GitHub issues
- Create feature branches

**Tuesday-Thursday:**
- Develop features
- Open PRs for review
- Auto-deploy to preview URLs

**Friday:**
- Merge approved PRs to `staging`
- Staging auto-deploys
- QA testing on staging

**Monday following:**
- Merge `staging` to `main` if all good
- Production deploys automatically
- Monitor closely for 4 hours after release

### Hotfix Release

For urgent production issues:

1. Create `hotfix/fix-name` branch from `main`
2. Make minimal fix
3. PR to `main` with explanation of urgency
4. After merge, also merge to `staging` to keep in sync
5. Monitor production after deploy
6. Post-mortem within 48 hours

### Rollback

Vercel makes rollback trivial:

1. **Vercel dashboard → Deployments**
2. Find last known good deployment
3. Click "Promote to Production"
4. Deploy completes in seconds

For database changes, you may need to deploy a corrective migration.

---

## 9. Pre-Deployment Checklist

Before deploying significant changes:

- [ ] All tests pass in CI
- [ ] Type check passes
- [ ] Lint passes
- [ ] No high/critical npm audit issues
- [ ] Database migrations tested on staging
- [ ] Edge functions tested on staging
- [ ] Feature flags configured if applicable
- [ ] Sentry release tagged
- [ ] PostHog events updated if event tracking changed
- [ ] Documentation updated
- [ ] Rollback plan documented

### Big Deployment Checklist (Major Features)

For shop onboarding launch, customer launch, etc.:

- [ ] Load testing performed (k6, Artillery)
- [ ] Security review completed
- [ ] Privacy implications reviewed
- [ ] Customer support briefed on new feature
- [ ] Monitoring dashboards updated
- [ ] Runbook for issues prepared
- [ ] Communication ready (email blast, social posts)

---

## 10. Post-Deployment Monitoring

After each deploy, watch for:

**First 30 minutes:**
- Sentry error rate (should not spike)
- Vercel function logs (no new errors)
- Database query performance (Supabase dashboard)
- Real-user metrics (PostHog)

**First 4 hours:**
- User-reported issues (support channels)
- Conversion funnels (bookings, signups)
- API endpoint latency

**First 24 hours:**
- Daily metrics comparison vs previous days
- Any anomalies in scheduled jobs

If any issues: rollback first, investigate after.

---

## 11. Performance Optimization

### Vercel Edge Caching

Use ISR (Incremental Static Regeneration) for shop profiles:

```typescript
// app/[region]/[shopSlug]/page.tsx
export const revalidate = 300; // 5 minutes
```

### Image Optimization

Use Next.js Image component everywhere. Supabase Storage URLs work natively:

```jsx
<Image
  src={shop.cover_photo_url}
  alt={shop.name}
  width={1200}
  height={400}
  priority
/>
```

### Font Optimization

Use `next/font` for Google fonts. Self-host 29LT Riwaya Informal in `public/fonts/`.

### Bundle Analysis

Run before each major release:

```bash
ANALYZE=true npm run build
```

Watch for:
- Large dependencies leaking into client bundle
- Duplicate dependencies
- Unused code

---

## 12. Deployment Environments Setup

### Local Development

```bash
# Clone repo
git clone https://github.com/maw3ady/maw3ady.git
cd maw3ady

# Install dependencies
npm install

# Copy env template
cp .env.example .env.local

# Fill in .env.local with local Supabase credentials
# Start local Supabase (separate terminal)
supabase start

# Apply migrations
supabase db reset

# Run dev server
npm run dev
```

### Staging Environment

- Separate Supabase project (`maw3ady-staging`)
- Same Frankfurt region
- Whish sandbox credentials
- Resend in test mode (sends to your inbox)
- Separate Google Maps API key (with broader restrictions)
- Subdomain: staging.maw3ady.com

### Production Environment

- Production Supabase project (`maw3ady-production`)
- Production Whish credentials
- Production Resend (verified domain)
- Production Google Maps API key
- Domain: maw3ady.com

---

## 13. Cost Estimates

### Vercel

- **Hobby (Free):** sufficient for very early development
- **Pro ($20/month):** required for production (custom domains, team features, advanced analytics)
- **Estimated bandwidth/function usage at MVP scale:** within Pro plan limits

### Supabase

- **Free tier:** for development only
- **Pro ($25/month):** for production
  - 8 GB database
  - 100 GB bandwidth
  - Daily backups (7-day retention)
  - Email support

### Combined Phase 1 Cost

- Vercel Pro: $20/month
- Supabase Pro: $25/month
- Resend: free tier sufficient initially
- Sentry: free tier sufficient
- PostHog: free tier (1M events)
- Cloudflare Turnstile: free
- Google Maps: $50-150/month
- Upstash Redis: free tier
- Domain: ~$15/year

**Total: ~$100-200/month at launch.**

Scales with usage. Budget $500/month at 100 active shops, $2K/month at 1000 active shops.

---

## 14. Disaster Recovery

(Detailed in `18_Backup_And_Recovery.md`)

Key points for deployment:
- Supabase Pro provides daily database backups
- Vercel maintains all previous deployments (instant rollback)
- Storage backups configured separately (S3/B2 weekly)
- Critical credentials backed up in 1Password vault

---

## 15. Multi-Region Future

For Phase 1, single-region (Frankfurt) is fine. If expanding beyond Lebanon:

**Phase 2+:**
- Vercel Edge automatically distributes static assets globally
- Database stays in Frankfurt (read replicas if needed)
- CDN for media (Cloudflare R2 + Vercel)

Don't optimize prematurely. Single-region is correct for now.

---

## 16. Deployment Runbook

When things go wrong:

### Site is down (5xx errors)

1. Check Vercel status: vercel-status.com
2. Check Supabase status: status.supabase.com
3. Check Vercel function logs for new errors
4. Check Sentry for spike in errors
5. If recent deploy: rollback via Vercel dashboard
6. If infrastructure issue: communicate to users, wait for resolution

### Database connection issues

1. Check Supabase project health
2. Check connection pool exhaustion (Supabase dashboard)
3. Look for query timeouts (Supabase logs)
4. Consider temporary read-only mode if writes fail

### Whish webhook failures

1. Check Vercel function logs for `/api/webhooks/whish`
2. Verify signature in failed requests
3. If many failures: pause Whish API, fix code, redeploy
4. Use manual reconciliation tool to clean up payments

### Slow performance

1. Check Vercel function execution times
2. Check Supabase query performance
3. Look at PostHog for which routes are slow
4. Profile with Vercel Speed Insights

---

## 17. Deployment Best Practices

**Deploy small, deploy often.** Frequent small deploys are safer than large infrequent ones.

**Never deploy on Friday afternoon.** If something breaks, the weekend is hard to debug.

**Always test in staging first.** Even tiny changes can have unintended consequences.

**Monitor after every deploy.** Don't merge and walk away.

**Keep deployments boring.** If deployment feels exciting, something is wrong.

**Communicate deploys.** Even if just to yourself in a #releases Slack channel. Helps debugging later.

**Tag releases.** Use semantic versioning (v1.0.0) and tag major releases in git.

---

## 18. Verification Checklist

After initial Vercel setup:

- [ ] Production domain resolves and loads
- [ ] Staging domain resolves and loads
- [ ] SSL valid on both
- [ ] Preview deployments work for PRs
- [ ] All env vars configured for all environments
- [ ] CI workflows run on PRs
- [ ] Build succeeds in production
- [ ] Function logs accessible
- [ ] Sentry receiving errors
- [ ] PostHog receiving events
- [ ] Cron jobs scheduled and running
- [ ] DNS propagated globally
- [ ] Email DKIM/SPF verified
- [ ] Edge function deployment works
- [ ] Database migrations apply successfully
- [ ] Rollback procedure tested
