# SOURCE_MAP.md — Original Documentation Guide

The original documentation is preserved under `docs/reference/`. Many filenames and titles use the historical name `Mawaedi`. The content remains valuable, but the readiness addendum overrides conflicts and the canonical implementation name is **Maw3ady**.

## Read first

| Source | Use |
|---|---|
| `00_Development_Readiness_And_Conflict_Resolution.md` | Final conflict resolution, canonical naming, Phase 1 scope, security corrections, development order |
| `Mawaedi_Vision.md` | Product vision, audiences, revenue model, scope, timeline, success metrics, business risks |
| `Mawaedi_Schema_Complete.md` | Full logical database model, enums, tables, relationships, indexes, trigger intentions |

## Platform and database

| Source | Use | Important caution |
|---|---|---|
| `01_Supabase_Setup.md` | Local/staging/production Supabase setup, extensions, buckets, environment variables | Replace legacy names; never expose service-role credentials |
| `02_Migrations.md` | Proposed migration ordering and SQL design | Migrations are clean-reset safe, not necessarily rerunnable forever |
| `03_RLS_Policies.md` | Actor access model and policy examples | Readiness privacy rules override public scheduling examples |
| `04_Database_Functions.md` | RLS helpers, triggers, history, reference generation, initialization logic | Booking creation still requires a dedicated transactional design |
| `05_Storage_Buckets.md` | Bucket purposes, paths, policies, uploads, signed URLs | Receipts and verification documents are private |
| `06_Auth_Configuration.md` | Supabase session/OAuth flows and admin MFA | Phase 1 excludes phone OTP, magic links, and Apple Sign-In |

## Application behavior

| Source | Use | Important caution |
|---|---|---|
| `07_API_Reference.md` | API conventions and proposed endpoint surface | Replace domains/names and validate every example against final privacy/transaction rules |
| `08_Business_Logic.md` | Availability, booking, deposits, billing, customer/shop behavior | Readiness interval and timezone corrections are mandatory |
| `09_Background_Jobs.md` | Job inventory, Edge Functions, pg_cron, lifecycle work | Examples must be made transactional/idempotent and must use Vault/secrets safely |
| `10_Integrations.md` | Whish, email, Google Maps, Sentry, PostHog, deferred Twilio | Whish Phase 1 scope is shop subscriptions only |

## Frontend and experience

| Source | Use | Important caution |
|---|---|---|
| `11_Frontend_Architecture.md` | Next.js structure, routing, data/state patterns, rendering | Use `[citySlug]`, not the older `[region]` route examples |
| `12_Component_Library.md` | Design tokens and in-tree shadcn/ui component approach | Preserve accessibility and avoid generic/pink beauty styling |
| `13_Forms_And_Validation.md` | Zod schemas, React Hook Form patterns, file/date validation | Server validation is mandatory; client validation is not a security boundary |
| `14_i18n_Strategy.md` | Externalized strings, locale architecture, RTL readiness | Phase 1 ships English only |
| `Mawaedi_Design_Prompt.md` | Brand and screen-design guidance | Change public product text to Maw3ady |
| `Maw3ady_Brand_Board.pdf` | Visual brand reference | Historical wordmark may need canonical naming correction |

## Production readiness

| Source | Use | Important caution |
|---|---|---|
| `15_Security.md` | Threat controls, headers, CSRF, rate limits, secrets, incident practices | RLS and transactional booking remain primary controls |
| `16_Deployment.md` | Vercel/GitHub/Supabase environments, DNS, CI/CD, releases, rollback | Preview/staging must not use production secrets/data |
| `17_Monitoring.md` | Sentry, PostHog, logs, uptime, database/job monitoring | Avoid PII in logs and analytics |
| `18_Backup_And_Recovery.md` | Database/storage/code backup and restore runbooks | GitHub is not a data backup; restore tests are required |
| `19_Legal_And_Compliance.md` | Required policy/agreement topics, data rights, retention | Planning material only; requires qualified legal review |
| `20_Testing_Strategy.md` | Unit/component/integration/E2E/performance/accessibility strategy | Tests must use the corrected timezone/overlap/security behavior |

## Implementation rule for examples

Code and SQL snippets in the sources are design examples, not automatically production-ready. Before using one:

1. Apply canonical naming.
2. Check the readiness addendum.
3. Check current migrations and generated types.
4. Verify RLS and actor boundaries.
5. Add validation, error handling, idempotency, and observability.
6. Add tests that prove success and denial cases.
