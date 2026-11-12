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
readiness. Hosted deployment and verification results will be recorded here.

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
