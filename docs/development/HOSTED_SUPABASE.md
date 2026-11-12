# Hosted Supabase development

## Intended environment and checkpoint

As authorized on 2026-11-12, normal Maw3ady development targets the existing
hosted Supabase project `jaqeqcybxbknzmnlvfhu` (Maw3ady's Project, eu-west-1),
with API origin `https://jaqeqcybxbknzmnlvfhu.supabase.co`. Source control is the
existing private `Maw3ady/maw3ady` GitHub repository. This project is persistent,
not a disposable acceptance database. No public application launch is authorized.

The development checkpoint preserves the complete integrated booking source,
four booking migrations and tests alongside the earlier verified foundations.
Booking acceptance is **incomplete**. A source checkpoint is not evidence of a
deployed schema, working hosted Auth, successful concurrency tests or production
readiness. The initial checkpoint was pushed and verified as
`57862f1f34953391fe525defc68ea07b7d58bf8c`; the results below describe the subsequent
hosted configuration work.

## Maintenance disposition

The completed local restoration is preserved. One bounded Windows-side handoff
check found the recorded read-only diagnostic client and its owner still pending;
no completion was invented and neither was terminated. The clock investigation
is ended. Original inventories, failed comparisons, backups and command receipts
remain in ignored private local evidence. No further shared Docker/WSL maintenance
is part of this transition.

The retained 150.56-second diagnostic showed an excessive adjusted-clock rate;
backward corrections were inferred, database timestamps did not directly decrease,
and two database intervals violated measured bounds. It was not formal disposable
acceptance. Those failures remain open for local acceptance and do not block a
source backup or independently verified hosted development.

## Safety and acceptance boundaries

- Keep secrets in ignored local environment files or supported secret storage.
  Publishable keys serve ordinary user-scoped clients. Privileged Storage access
  remains in trusted server code behind the implemented RPC authorization.
- Inspect all managed and application schemas, live settings, data, grants and
  migration history before deployment. Preserve settings and capture a recovery
  baseline. Apply the actual migration files with accurate version tracking.
- Never reset this hosted project or run local fixture, Auth mutation or cleanup
  harnesses against it. Existing local harnesses retain their isolation guards.
- Read-only hosted connection, schema, RLS/grant and denied-access checks are
  separate from isolated positive-actor, booking concurrency, receipt lifecycle,
  expiry, browser and full acceptance checks. Passing the former does not waive
  the latter or the original clock gate for local disposable acceptance.
- No dependencies are upgraded. Git-triggered Vercel deployment is explicitly
  disabled in `vercel.json`; a source push does not authorize a public launch.

## Initial live inspection

The existing project is active on PostgreSQL 17.6. The public application schema
and migration history were empty. Managed Auth, Storage, Realtime and extension
schemas already exist and are retained. Exact initial counts were zero for Auth
users, identities and sessions, Storage buckets and objects, and Vault secrets.
This is a scoped inventory, not an assumption that the entire database is empty.

Private recovery material and raw receipts are excluded from Git. Historical
documents may link to these ignored local paths; those links are intentionally
unavailable from GitHub.

## Applied configuration and verification, 2026-11-12

All **20 committed migrations** applied successfully through the pinned CLI
2.110.0, with their original versions and names. No migration repair/history
fabrication, reset, seed, container operation or dependency installation was used.
The original local `supabase/config.toml` disables migrations, so its first dry
run skipped them; that receipt is retained and is not deployment evidence. A
separate private CLI directory used [hosted-config.toml](../../supabase/hosted-config.toml),
seeds disabled, and hash-checked copies of the committed migrations. Its reviewed
dry run listed all 20 migrations before the successful apply.

The recovery baseline retains the original settings, managed schema metadata,
function definitions, grants, policies, triggers, indexes, column metadata,
managed migration records and exact row counts. All 38 non-migration managed
tables were empty; the three nonempty tables contained managed migration history.
After deployment, existing managed columns, indexes, triggers, table grants,
51 function definitions/owners/ACLs and row counts matched, apart from the intended
new receipt bucket. All 65 application tables have RLS. The 24 application
capability roles have neither LOGIN, SUPERUSER nor BYPASSRLS. Private helpers are
not executable by ordinary API roles; every definer function has a fixed empty
search path. Anonymous RPC execution is limited to the three intended public
catalog/availability computations. These catalog checks supplement actor tests;
they do not replace them.

The migrated `deposit-receipts` bucket is private, accepts only JPEG, PNG, WebP
and PDF, and limits files to 5 MiB. No ordinary Storage object policies were added;
receipt operations retain the existing server/RPC authorization design. The three
bounded expiry/upload-expiry/in-app notification jobs are active and have successful
empty-data runs. No email notification system or object-cleanup fixture was invoked.

[hosted-auth.json](../../supabase/hosted-auth.json) records the non-secret partial
configuration and preserved security requirements. Hosted development uses the
exact application origin `http://127.0.0.1:3000`, with only `/verify` and `/recover`
in the redirect allowlist. Passwords require at least 12 characters, uppercase,
lowercase and digits; verification codes are six digits with a 600-second expiry.
Email confirmation, refresh rotation and TOTP enrollment/verification remain
enabled; anonymous and phone signup remain disabled. Privileged keys remain in
server code. Production HTTPS and Secure host-only cookies are unchanged.

The original free/default-mailer template rejection is retained. After the user
upgraded the organization to Pro, confirmation/recovery subjects and templates
were applied and read back exactly. They send `{{ .Token }}` and plain links to
the code-entry pages; tokens never appear in callback URLs. Supabase also updated
the corresponding derived custom-template/subject flags and its read-only custom
OAuth provider quota alongside the Pro upgrade. No OAuth provider was enabled.
Pro leaked-password protection was enabled and verified without other settings
changes. The backup API subsequently listed one backup, with PITR disabled.
No add-on or new paid resource was purchased. Backup restoration has not been tested.

Supabase's default mailer is still configured. **A paid plan does not remove its
team-address restriction or make it a production email service.** Custom SMTP and
real delivery acceptance remain open. See the primary
[SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp),
[password protection documentation](https://supabase.com/docs/guides/auth/password-security)
and [backup documentation](https://supabase.com/docs/guides/platform/backups).

## Normal development

Use the existing Node 20.20.2 / npm 10.9.2 toolchain and pinned dependencies.
Copy `.env.example` to ignored `.env.local` on a new checkout and obtain keys
through local authenticated tooling or secure project settings. Never put a
privileged key or cookie secret in `NEXT_PUBLIC_*`. This workstation's file is
already configured with a publishable key, a server-only secret key and a random
cookie secret. No database password is required by the application.

Legacy API keys are disabled and the exposed legacy signing credential is revoked.
The historical environment variable names ending in `ANON_KEY` and
`SERVICE_ROLE_KEY` hold modern publishable and secret keys on this workstation.
Never recover this environment by restoring a retired legacy credential.

```powershell
npm.cmd run dev
npm.cmd run verify:hosted
```

The development server binds only to `127.0.0.1:3000`. The explicit
`MAW3ADY_HOSTED_DEVELOPMENT=true` mode permits that exact HTTP application origin
with an HTTPS Supabase project API. It cannot be combined with disposable local
Auth mode. Existing disposable port guards are unchanged.

The pinned Supabase SDK initializes a WebSocket constructor even for Auth/Storage
clients. A plain Node 20 invocation failed before its first Storage request.
The launch and hosted-check scripts enable Node's existing
[`--experimental-websocket`](https://nodejs.org/docs/latest-v20.x/api/cli.html#--experimental-websocket)
option, which passed the same read-only connection check. No Realtime subscription
or package upgrade was added. Node 20's broader lifecycle/support review remains a
release concern; this compatibility fix is not a platform-support certification.

`npm run verify:hosted` rejects any other target before network access. It checks
Auth settings, public RPC validation and absent-shop handling, denied anonymous
reads of actual private tables/RPCs, and private bucket configuration with the
ordinary and server-only clients. It performs no signup, login, email send,
upload, booking, SQL, fixture mutation or cleanup. It is not booking acceptance.

## Evidence and remaining gates

- Unit suite: **52 files / 298 tests passed**, including hosted configuration,
  production-cookie and disposable-mode rejection cases. Formatting, lint,
  typecheck and production build passed. The build's actual exit was 0; a later
  private console printer failed on a Unicode route symbol, with both retained.
- Hosted public types regenerated; the application schema matched the previous
  types. Only hosted PostgREST version metadata was added.
- Read-only hosted API checks passed. Initial verifier failures (a legacy table
  name and missing Node WebSocket support) remain retained with their corrections.
- An owned loopback production server and installed Chrome verified login/code
  pages, HttpOnly/SameSite CSRF cookies, anonymous account navigation to login,
  cross-origin rejection, and a real app-route-to-hosted-RPC unavailable response.
  Initial temporary test assumptions about Next's streamed redirect and nested
  error envelope are retained. The owned browser, HTTP server and application
  closed normally; no shared workload was stopped.
- Security Advisor reports the deliberately exposed definer RPCs (3 anonymous,
  53 authenticated). Their capability owners, grants and search paths were
  inspected; the notices are retained, not suppressed or treated as full acceptance.

Still required on an **isolated target**: clean reconstruction; positive/negative
tests for real customer, owner, staff and admin sessions; signup/confirmation/
recovery/TOTP delivery and lifecycle; cross-tenant RLS; booking concurrency,
idempotency, expiry, DST, staff/resources, receipt upload/review/orphan cleanup;
maximum-load and full browser acceptance. Existing harnesses are local-only and
must not be repointed at this persistent project. Adapting them requires an
explicit disposable identity, separate credentials and owned cleanup. No local
clock gate or security/concurrency assertion was relaxed.

Approved geography is still absent, so normal onboarding/publication fails closed.
SMTP, isolated staging/acceptance, reviewed backup restoration, release controls,
the existing dependency findings remain open. ISS-026 is resolved below.
No production readiness or public application deployment is claimed.

## Legacy credential retirement (ISS-026)

On 2026-11-12 an initial private tool response exposed the legacy JWT signing
secret while inspecting Management API configuration. The original receipt and
private baseline remain sensitive historical evidence. The value was never added
to Git or browser assets. Output handling was corrected to use non-secret
allowlists. The owner then explicitly authorized retirement, including possible
reauthentication or reconfiguration of unknown legacy clients.

Fresh inspection confirmed the application used the project's live modern
publishable and server-only secret keys. The Storage client is guarded by
`server-only`; identity checks use Supabase `getUser`/`getClaims`, without an
application copy of the legacy signing secret. There were no deployed Edge
Functions, database webhooks or Vault secrets. The three cron jobs and inspected
application functions contained no outbound HTTP credential consumers. GitHub
remained private with no workflows, hooks or deployments. Unregistered external
consumers cannot be ruled out by this inventory.

Following Supabase's [signing-key procedure](https://supabase.com/docs/guides/auth/signing-keys)
and [API-key migration procedure](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys):

1. Confirmed ES256 was already `in_use` and the legacy HS256 key was
   `previously_used`; no migration or active-key rotation was needed.
2. Issued one Management API `PUT /api-keys/legacy?enabled=false` and verified
   `enabled=false` before the dependent operation.
3. Issued one `PATCH /config/auth/signing-keys/{legacy-id}` with
   `{"status":"revoked"}`. Its completion and readback confirmed revocation at
   20:38:29 UTC. All unrelated signing/API key records and local environment bytes
   remained unchanged. The active ES256 key remained discoverable through JWKS.

Both legacy API keys changed from HTTP 200 to 401 on the same read-only Auth
settings endpoint. A fresh anonymous HS256 token without a key ID, signed with
the exposed credential and limited to 120 seconds, reached public RPC validation
before retirement (400/PT400) and failed afterward (401/PGRST301, no suitable
verification key). This verifies signing rejection independently of API-key
deactivation. Probe tokens never represented a user or privileged role and were
not persisted. Modern publishable-key controls still reached RPC validation;
modern server-key Storage reads remained HTTP 200.

The initial REST-root probe and the explicit-key-ID token were already rejected
before retirement, so those results do not prove revocation. Their failed
baseline assertion is retained. A corrected inventory included all 65 application
tables; the earlier narrower inventory is also preserved. Raw receipts and the
DPAPI-protected legacy API credentials used for rejection tests remain ignored.

Post-retirement verification passed all **15 hosted read-only checks** and **7
loopback application/browser checks**, including private-data denials, server-only
Storage access, login/code pages, anonymous account navigation, CSRF rejection
and an application route reaching the hosted RPC. The owned browser and server
closed normally. Exact credential scanning found no matches in 84 browser assets.
Auth, Storage and PostgREST configuration fingerprints were identical, as were
database table/column/function/trigger/grant/policy/role/job/bucket fingerprints,
all 20 migration records and application row counts. No schema, dependency or
application-code changes were needed for this retirement.

There were zero hosted Auth users/sessions and Storage objects. No login,
refresh, MFA, email delivery, receipt mutation or booking scenario was exercised;
those tests remain part of isolated acceptance under ISS-025. Unknown legacy
clients may need reconfiguration. **Never reactivate the exposed credential.**
Keep verification and RLS intact while updating an affected consumer to modern
keys. No shared Docker/WSL action or public deployment occurred.

## Recovery and future migrations

Do not reset the hosted project or replace managed Auth/Storage schemas. Retain
the private before/after recovery records and failed receipts. Application code
can be reverted through a reviewed forward Git commit; `.env.local` can be
restored from its secure local backup. Auth rollback consists only of the changed
fields captured in the private pre-change configuration, after checking for newer
operator changes. Do not undo the user's Pro upgrade or overwrite SMTP/provider
credentials. Database corrections require a new reviewed migration; any removal
of newly created objects requires checking their current data and dependencies.
Legacy credential retirement is excluded from rollback: do not restore the
exposed signing credential or re-enable its associated API keys.

For a future migration, first commit it and obtain isolated acceptance. Prepare a
fresh ignored CLI work directory with `supabase/hosted-config.toml` copied to
`<workdir>/supabase/config.toml` and exact committed migration bytes under
`<workdir>/supabase/migrations`. Use the pinned CLI with `--workdir <workdir>`:
link the exact project reference, inspect `db push --linked --dry-run`, and apply
only the reviewed pending list. Preserve actual receipts and compare migration
history and generated types afterward. Never use `config push` with the historical
local configuration, `migration repair` to invent execution, or seed/reset commands.
