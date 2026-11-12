# Maw3ady local Supabase

**Current direction (2026-11-12):** Normal development uses the existing hosted
backend; see [hosted configuration and evidence](HOSTED_SUPABASE.md). The local
procedures below are historical/isolated workflows, not prerequisites for hosted
development. Do not run their fixtures against the persistent hosted project.

This is the Sprint 0.2 infrastructure foundation. It does not implement application
authentication, business schema, RLS policies, storage buckets, or production
authorization. Do not run database resets or remote Supabase commands for this sprint.

Later account development uses a **separate disposable** Auth-capable target;
follow [ACCOUNT_AUTH.md](ACCOUNT_AUTH.md). Its preview/test commands do not change
this fixed project's configuration, disabled services, migration settings or data.

## Prerequisites and isolation

- Run Windows PowerShell from `C:\Users\USER\Desktop\Maw3ady`.
- Use Node `20.20.2`, npm `10.9.2`, and the installed project CLI `2.110.0`.
  `npm.cmd ci --no-audit --no-fund` reproduces the retained lockfile. Do not use a
  global CLI or download a different CLI through an unpinned `npx` command.
- Docker's existing `desktop-linux` context must reach the intended local Linux
  engine. Read-only checks: `docker --context desktop-linux version` and
  `docker --context desktop-linux ps -a`. Do not switch the global context or
  repair/restart the shared engine as part of this workflow.
- Project ID: `maw3ady-local-65db96c`. Network:
  `maw3ady-local-65db96c-loopback`. These identifiers belong only to this checkout;
  another checkout needs a separately reviewed project ID and ports.
  The `65db96c` suffix is a fixed identifier, not a value to regenerate from Git
  HEAD. Keep the project/network names unchanged after future commits so the
  existing database volume remains associated with this local project.
- Before first start, inventory containers (including stopped/created), volumes,
  networks, configured bindings, and host listeners. Verify resource ownership
  through project labels and the recorded baseline, not a name alone.

| Service                 | Host address             | State                                |
| ----------------------- | ------------------------ | ------------------------------------ |
| API / PostgREST gateway | `http://127.0.0.1:55321` | Enabled                              |
| PostgreSQL              | `127.0.0.1:55322`        | Enabled, PostgreSQL 17               |
| Studio                  | `http://127.0.0.1:55323` | Enabled                              |
| Shadow database         | `55320`                  | Reserved, not started; no diff/reset |
| Local SMTP              | `55324`                  | Disabled                             |
| Analytics               | `55327`                  | Disabled                             |
| Edge inspector          | `55328`                  | Disabled                             |
| Pooler                  | `55329`                  | Disabled                             |

Auth, Realtime, Storage/S3/vector, Edge Runtime, and Analytics are disabled.
PostgREST and pg_meta use the private project network; only the three enabled
host ports above are published. A bridge network is not an isolation boundary
against a privileged local Docker operator.

Before using the commands below, verify the selected toolchain in the same
PowerShell session:

```powershell
$nodeVersion = & node --version
if ($LASTEXITCODE -ne 0 -or $nodeVersion -ne 'v20.20.2') { throw 'Select the validated Node 20.20.2 toolchain first.' }
$npmVersion = & npm.cmd --version
if ($LASTEXITCODE -ne 0 -or $npmVersion -ne '10.9.2') { throw 'Select npm 10.9.2 before installing or running checks.' }
$supabaseVersion = & .\node_modules\.bin\supabase.cmd --version
if ($LASTEXITCODE -ne 0 -or $supabaseVersion -ne '2.110.0') { throw 'The installed project CLI must be 2.110.0.' }
```

The host defaults recorded during recovery were Node 24/npm 11. If those are
still selected, the following selects this machine's existing verified cache
for this PowerShell session only; then rerun the version checks above:

```powershell
$maw3adyToolchain = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules'
$env:PATH = "$maw3adyToolchain\node\bin;$maw3adyToolchain\.bin;$env:PATH"
```

The recovery report's [toolchain section](SPRINT_0_2_RECOVERY.md#toolchain-and-application-verification)
also records invocation through the exact `npm-cli.js` path. Changing only the
Node directory on PATH does not select npm 10. Cache locations are machine-specific;
on another machine supply the same validated versions before proceeding.

## Start

Inspect `supabase/config.toml` before startup. Application migrations and seeds
are disabled, with empty path arrays. There must be no `roles.sql`, migration,
seed, schema, function, or Studio SQL snippet input for this sprint. The CLI's
managed PostgreSQL initialization and internal schemas are expected.

Check port availability and exclusions:

```powershell
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 55320 -and $_.LocalPort -le 55329 }
netsh interface ipv4 show excludedportrange protocol=tcp
docker --context desktop-linux ps -a --format '{{.Names}} {{.Ports}}'
docker --context desktop-linux network inspect maw3ady-local-65db96c-loopback
```

If the network is absent, create it once, after the ownership/inventory checks:

```powershell
docker --context desktop-linux network create --driver bridge --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 --label com.maw3ady.project=maw3ady-local-65db96c --label com.maw3ady.workspace=Maw3ady maw3ady-local-65db96c-loopback
```

If it exists, verify its `com.maw3ady.project` ownership label, bridge driver,
`com.docker.network.bridge.host_binding_ipv4=127.0.0.1` option, and that all
attached containers belong to this project. Stop on a mismatch. Never recreate
or alter a network belonging to another project.

Use a process-local context override and restore the previous value:

```powershell
$previousDockerContext = $env:DOCKER_CONTEXT
try {
    $env:DOCKER_CONTEXT = 'desktop-linux'
    .\node_modules\.bin\supabase.cmd --version
    .\node_modules\.bin\supabase.cmd start --network-id maw3ady-local-65db96c-loopback
    if ($LASTEXITCODE -ne 0) { throw 'Maw3ady startup failed; inspect a sanitized error before retrying.' }
} finally {
    $env:DOCKER_CONTEXT = $previousDockerContext
}
```

Always supply `--network-id`: the CLI's default network publishes to all host
interfaces. The dedicated network method is supported by the
[official local development guide](https://supabase.com/docs/guides/local-development).
The CLI's generic binding warning is not a measurement; inspect the actual
published addresses after every start:

```powershell
docker --context desktop-linux ps --filter label=com.supabase.cli.project=maw3ady-local-65db96c --format '{{.Names}} {{.Status}} {{.Ports}}'
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 55321,55322,55323 } | Select-Object LocalAddress,LocalPort,OwningProcess
```

All published bindings must be `127.0.0.1`; neither `0.0.0.0` nor `::` is
acceptable. If inspection disagrees, stop only this verified Maw3ady project
using the command below and investigate its configuration. Do not change global
Docker settings or unrelated container bindings.

## Status and shutdown

Use the same temporary `DOCKER_CONTEXT` override as above for either command:

```powershell
.\node_modules\.bin\supabase.cmd status
.\node_modules\.bin\supabase.cmd stop --project-id maw3ady-local-65db96c
```

Only run stop after matching the project's container and volume labels to the
recorded Maw3ady inventory. Normal scoped stop preserves named data volumes and
removes the project's containers; the custom network has its own ownership label
and persists. Restart with the exact start command above. Never add `--all` or
`--no-backup`, and never delete volumes or run global prune/mass operations.

## Environment and evidence

The application currently needs no `.env.local`, running database, or privileged
credential to build. Preserve existing local environment files. `.env.example`
is placeholder-only. If a later authorized feature consumes local configuration,
put its real values only in ignored `.env.local`; local API URL is
`http://127.0.0.1:55321`. A placeholder connection string is
`postgresql://postgres:YOUR_LOCAL_PASSWORD@127.0.0.1:55322/postgres`.

Start/status output can contain local API keys and database credentials. Do not
paste raw output, full container environment, or diagnostic bundles into reports
or tracked files. Parse status privately and record only endpoint URLs, exit
codes, and sanitized health results. Service-role keys never belong in browser
variables or application clients in this sprint. Loopback does not make the
CLI's local development credentials suitable for shared or remote use.

Use a read-only PostgreSQL transaction and HTTP requests to verify the database,
API, and Studio. Compare named-volume identities and database cluster identity
across a scoped stop/start; business fixtures are unnecessary. Preserve and
compare unrelated container IDs, start times, restart counts, mounts, network
attachments, and bindings. Record autonomous restarts without attempting repairs.

## Bounded troubleshooting

1. If Docker is unreachable, collect explicit-context version/error output and
   endpoint override presence. Stop; do not restart Docker, WSL, or services.
2. For a port conflict, inspect current listeners, configured container bindings,
   and Windows exclusions. Change only Maw3ady's reviewed configuration and
   documentation; leave the conflicting resource untouched.
3. For a failed image pull, record the exact sanitized error and image/tag.
   Resolve the demonstrated network/registry issue before a bounded retry. Do
   not clear caches, remove volumes, or upgrade the CLI as a speculative fix.
4. For unhealthy services, inspect only the verified Maw3ady containers. Redact
   credentials from logs. Do not reset the database or use `--ignore-health-check`.
5. Docker Desktop security maintenance is tracked separately in `ISS-018` and
   requires operator-managed work outside this shared-engine sprint.

See [the recovery report](SPRINT_0_2_RECOVERY.md) for the actual verification
results and limitations. The legacy global npm CLI installation example is
superseded by this pinned project-local workflow; legacy reset/business SQL
instructions are outside this sprint.

The separately authorized [onboarding mechanics harness](SHOP_ONBOARDING.md)
may reconstruct only its new owned disposable target. This does not enable
migrations, seeds, Auth, or shop data in `maw3ady-local-65db96c`; this persistent
configuration and its data remain unchanged. Fictional locations exist only in
the disposable acceptance fixture phase.

## Local pg-meta patch — 2026-11-11

The existing pg-meta0.96.6 container now contains the separately approved,
validated server.js shutdown fix. Final service health/DB access passed and its
original unless-stopped policy is restored. The base image itself is unchanged.
This writable-layer patch survives restarting the same container but is lost on
container recreation, including a CLI stop/start workflow that removes containers.
After recreation, verify image/file identity before relying on clean shutdown;
do not silently reapply the patch. Packaging or another activation needs a
separate reviewed decision. The one-use two-stop approval is consumed.
See the [local patch manifest](../../.supabase/pg-meta-activation-20261111-01/LOCAL_PATCH_MANIFEST.json)
and [completed activation report](../../.supabase/pg-meta-activation-20261111-01/FINAL_REPORT.md).
