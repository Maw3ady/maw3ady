# Mawaedi — Supabase Setup Guide

> Complete step-by-step guide to setting up the Supabase project for Mawaedi. Follow this in order.

---

## 1. Account & Project Creation

### Create Supabase Account
1. Go to https://supabase.com and sign up
2. Use a dedicated email for the company (e.g., `tech@mawaedi.com`) — not a personal email
3. Enable 2FA immediately on the account
4. Add your partner as an organization member with appropriate permissions

### Create the Project
1. Click "New Project"
2. **Project name:** `mawaedi-production`
3. **Database password:** Generate a strong password using a password manager. Store it in 1Password/Bitwarden under "Mawaedi Production DB". You will need this for direct database access.
4. **Region:** **Frankfurt (eu-central-1)** — closest to Lebanon, sub-100ms latency
5. **Pricing plan:** Start with Free tier for development. Upgrade to Pro ($25/month) before launch for:
   - Daily backups (Free has only 7-day Point in Time Recovery)
   - 8GB database (vs 500MB)
   - 100GB bandwidth (vs 5GB)
   - Email support

### Create a Staging Project
Repeat the above for a staging environment:
- **Project name:** `mawaedi-staging`
- Same region, separate database
- Used for testing migrations before applying to production

### Create a Local Development Setup
Each developer should have their own local Supabase instance:
```bash
# Install Supabase CLI
npm install -g supabase

# Initialize in project root
supabase init

# Start local Supabase
supabase start
```

This gives each developer their own isolated database for development.

---

## 2. Project Settings Configuration

### General Settings
Navigate to **Settings → General**:
- **Project name:** Mawaedi Production
- **Project description:** "Lebanon's booking platform for personal care services"

### Database Settings
Navigate to **Settings → Database**:

**Connection Pooling:**
- **Mode:** Transaction (default, suitable for Next.js with serverless functions)
- **Pool size:** 15 (start small, increase if needed)

**Database Password:**
- Already set during project creation
- If you need to rotate it, do so during a maintenance window

**SSL Enforcement:** Enabled (default, do not disable)

### API Settings
Navigate to **Settings → API**:

You'll see three keys:
1. **`anon` (public) key** — used in the frontend, safe to expose
2. **`service_role` key** — admin-level access, NEVER expose in frontend
3. **JWT secret** — used to verify tokens, NEVER expose

**Critical:** Add the `service_role` key to your secrets manager. It bypasses ALL RLS policies and gives full database access. Treat it like a root password.

### Auth Settings
Navigate to **Authentication → Settings**:

**Site URL:**
- Production: `https://mawaedi.com`
- Staging: `https://staging.mawaedi.com`

**Redirect URLs (allowed):**
```
https://mawaedi.com/**
https://staging.mawaedi.com/**
http://localhost:3000/**
```

**JWT Expiry:** 3600 seconds (1 hour) — default
**Refresh Token Rotation:** Enabled
**Reuse Interval:** 10 seconds

We'll configure auth providers in detail in `Mawaedi_Auth_Configuration.md`.

---

## 3. Database Extensions

Several Postgres extensions need to be enabled. Navigate to **Database → Extensions**:

**Enable these:**

| Extension | Purpose |
|---|---|
| `uuid-ossp` | UUID generation (alternative to `gen_random_uuid()`) |
| `pgcrypto` | Cryptographic functions, needed for `gen_random_uuid()` |
| `postgis` | Geographic queries (find shops near user) |
| `pg_trgm` | Fuzzy text search for shop names, customer search |
| `unaccent` | Remove accents for search (e.g., "Café" matches "Cafe") |
| `btree_gist` | Required for some PostGIS index types |

**SQL to enable extensions (run in SQL Editor):**
```sql
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "postgis";
create extension if not exists "pg_trgm";
create extension if not exists "unaccent";
create extension if not exists "btree_gist";
```

---

## 4. Database Schemas

Beyond the default `public` schema, create a few additional schemas for organization:

```sql
-- Schema for analytics (materialized views, aggregations)
create schema if not exists analytics;

-- Schema for internal/admin functions
create schema if not exists internal;

-- Grant usage to authenticated users
grant usage on schema analytics to authenticated;
-- Note: internal schema is NOT granted to authenticated users
```

The `public` schema holds all operational tables. `analytics` holds materialized views for dashboards. `internal` holds admin-only functions and tables that should never be exposed via API.

---

## 5. Storage Setup

Storage buckets are configured separately. See `Mawaedi_Storage_Buckets.md` for full details. At minimum, create these buckets in **Storage**:

- `shop-photos` — public, for shop cover photos and logos
- `staff-photos` — public, for staff member photos
- `service-photos` — public, for service photos
- `addon-photos` — public, for add-on photos
- `deposit-receipts` — **private**, customer-uploaded payment receipts
- `customer-avatars` — public, for customer profile pictures
- `verification-documents` — **private**, business verification documents

Detailed RLS policies for each bucket in the storage doc.

---

## 6. Database Webhooks

Some events need to trigger external services. Navigate to **Database → Webhooks**:

We'll configure these later, but plan for:
- New booking created → notification dispatch
- Deposit status changes → notification dispatch
- Subscription expiring → billing reminder
- New review created → shop owner notification

These can be implemented as either Database Webhooks (Supabase managed) or via PostgREST + Edge Functions. Decision deferred to `Mawaedi_Background_Jobs.md`.

---

## 7. Edge Functions

Supabase Edge Functions are needed for:
- Sending emails via Resend/Postmark
- Processing Whish payment webhooks
- Generating PDF invoices
- Scheduled jobs (deposit deadline checks, subscription billing)

Set up the Edge Functions environment:

```bash
# In your project root
supabase functions new send-email
supabase functions new whish-webhook
supabase functions new check-deposit-deadlines
supabase functions new process-subscription-billing
```

Each function gets implemented separately. See `Mawaedi_Background_Jobs.md` and `Mawaedi_Integrations.md`.

---

## 8. Environment Variables

You'll need these environment variables in your Next.js application:

```bash
# Supabase Public (safe for frontend)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...

# Supabase Admin (server-side only, NEVER expose)
SUPABASE_SERVICE_ROLE_KEY=eyJxxx...
SUPABASE_JWT_SECRET=xxx...

# Database direct connection (for migrations and admin tasks)
DATABASE_URL=postgresql://postgres:password@db.xxxxx.supabase.co:5432/postgres

# Other services (configured in their respective docs)
RESEND_API_KEY=re_xxx
GOOGLE_MAPS_API_KEY=AIzaxxx
WHISH_API_KEY=xxx
WHISH_WEBHOOK_SECRET=xxx
SENTRY_DSN=https://xxx@sentry.io/xxx
POSTHOG_API_KEY=phc_xxx
```

**Storage:** Use Vercel environment variables for production, `.env.local` for local development. Never commit `.env.local` to git.

---

## 9. Backup Strategy

### Automated Backups
- Supabase Pro provides daily backups, retained for 7 days
- Supabase Pro+ provides daily backups retained for 14 days
- Point-in-Time Recovery (PITR) available on Pro plans

### Additional Backups (Recommended)
Set up a weekly off-site backup to a separate location:

```bash
# Cron job (run weekly, server with pg_dump installed)
pg_dump -h db.xxxxx.supabase.co -U postgres -d postgres -F c -f mawaedi_backup_$(date +%Y%m%d).dump

# Upload to S3 or Backblaze B2
aws s3 cp mawaedi_backup_$(date +%Y%m%d).dump s3://mawaedi-backups/weekly/
```

**Retention policy:**
- Daily backups (Supabase): 7 days
- Weekly off-site backups: 12 weeks
- Monthly off-site backups: 12 months
- Yearly off-site backups: 7 years

---

## 10. Monitoring & Alerts

Configure these alerts in Supabase Dashboard:

**Database alerts:**
- Database CPU > 80% for 5 minutes
- Database disk usage > 80%
- Connection count > 80% of pool

**Auth alerts:**
- Auth errors spike (> 50/minute)
- Failed login attempts spike (potential attack)

**API alerts:**
- API request errors > 5%
- API latency p95 > 1000ms

Notifications go to: `tech@mawaedi.com` and the founders' personal phones via SMS (Supabase Pro feature).

External monitoring (Sentry, UptimeRobot) configured separately. See `Mawaedi_Monitoring.md`.

---

## 11. Access Control

### Supabase Dashboard Access
**Owner:** Founder 1 (you)
**Admin:** Founder 2 (partner) — full access except billing
**Developer:** Future hires — read access, can deploy migrations to staging only
**Read-only:** Customer support team — can query data, cannot modify

Manage these in **Settings → Team**.

### Rotating Credentials
Quarterly:
- Rotate `service_role` key (after updating all environments)
- Rotate database password (during maintenance window)
- Audit who has Supabase dashboard access

Immediately upon team member leaving:
- Revoke their Supabase access
- Rotate `service_role` key
- Rotate database password

---

## 12. Compliance Setup

### Data Residency
- Database is in Frankfurt (EU)
- This means EU/GDPR rules apply to your data handling
- Lebanese expats and EU tourists are protected by GDPR

### Audit Logging
- Supabase provides connection logs and query logs
- Enable "Advanced log retention" on Pro plan (extends from 1 day to 7 days)
- Application-level audit logging in `audit_log` table (per schema)

### Encryption
- Data at rest: encrypted by Supabase (AES-256)
- Data in transit: TLS 1.2+ enforced
- Application-level encryption for sensitive fields: not needed for Phase 1 (RLS provides sufficient isolation)

---

## 13. Verification Checklist

Before considering Supabase setup complete:

- [ ] Project created in Frankfurt region
- [ ] Database password stored securely
- [ ] Service role key stored in secrets manager (never in code)
- [ ] All required extensions enabled
- [ ] Additional schemas created (`analytics`, `internal`)
- [ ] Storage buckets created (configuration in storage doc)
- [ ] Site URL and redirect URLs configured
- [ ] Auth providers configured (see auth doc)
- [ ] Backup strategy documented and weekly job scheduled
- [ ] Monitoring alerts configured
- [ ] Team access granted with appropriate roles
- [ ] Staging project mirrors production setup
- [ ] Local development environment set up for each developer
- [ ] Environment variables documented in team password manager
- [ ] First migration applied successfully (see migrations doc)
- [ ] RLS policies enabled on all tables (see RLS doc)

---

## 14. First-Run SQL

After project creation, run this SQL to set up the foundation:

```sql
-- Enable required extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";
create extension if not exists "postgis";
create extension if not exists "pg_trgm";
create extension if not exists "unaccent";
create extension if not exists "btree_gist";

-- Create additional schemas
create schema if not exists analytics;
create schema if not exists internal;

-- Schema permissions
grant usage on schema public to anon, authenticated;
grant usage on schema analytics to authenticated;
revoke all on schema internal from anon, authenticated;

-- Default RLS posture: deny by default
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public grant select on tables to anon, authenticated;
-- (Specific policies will grant appropriate access per table)

-- Set up timezone display preference (informational)
set timezone = 'UTC';

-- Create custom types and enums (these come from the schema document)
-- See Mawaedi_Migrations.md for the full enum definitions

-- Verify extensions are enabled
select extname, extversion from pg_extension order by extname;
```

After this runs successfully, proceed to running the migrations in `Mawaedi_Migrations.md`.

---

## 15. Common Pitfalls to Avoid

**Don't expose service_role key in the frontend.** Even once. This key bypasses all security. If accidentally committed, rotate immediately.

**Don't disable RLS to "make development easier".** Disabled RLS means anyone with the anon key can read all data. Always work with RLS enabled.

**Don't create tables without RLS policies.** When you `create table`, also enable RLS and add at least a "deny all" policy until you write the real policies.

**Don't use the Supabase JS client server-side without proper auth.** Server-side code should either use service_role with explicit user context, or create a fresh client with the user's JWT.

**Don't run migrations directly against production.** Always: local → staging → production. Test in each environment.

**Don't ignore database performance warnings.** Supabase will warn you about slow queries, missing indexes, and high connection counts. These warnings predict future incidents.

---

## Next Steps

After completing Supabase setup:
1. Run the migrations from `Mawaedi_Migrations.md`
2. Apply RLS policies from `Mawaedi_RLS_Policies.md`
3. Configure auth providers per `Mawaedi_Auth_Configuration.md`
4. Set up storage buckets per `Mawaedi_Storage_Buckets.md`
5. Implement database functions per `Mawaedi_Database_Functions.md`
