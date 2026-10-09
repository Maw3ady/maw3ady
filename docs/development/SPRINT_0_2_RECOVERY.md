# Sprint 0.2 recovery evidence

**Current checkpoint, 2026-10-09:** Sprint 0.2's scoped local Supabase foundation
is implemented and runtime-verified. ISS-015 is resolved. ISS-016 and ISS-017
remain open; ISS-018 separately records Docker Desktop security maintenance.
The wider Sprint 0/security/production gates are not complete. The runtime-resume
section records the new baseline and acceptance evidence; the final checkpoint
review below records the file review and necessary documentation corrections.

## Historical initial recovery and dependency checkpoints

**Date:** 2026-10-09

**Status:** Incomplete; local Supabase runtime blocked by `ISS-015`.

**Previous checkpoint:** Targeted ISS-017 remediation is verified for compatible
repairs: production audit has zero findings; full audit retains 7 high and
2 moderate entries from 2 advisories. ISS-017 stays open. ISS-015 remains open
from the earlier Docker diagnostics; dependency remediation did not probe or
mutate Docker. See the final section for current evidence. Earlier checkpoints
and their dependency-freeze restrictions are retained as history.

This task recovered and verified the existing dependency preparation and
corrected progress records. It did not initialize or start Supabase. Docker
is unavailable, so runtime isolation and acceptance cannot be established.
No business capability or production readiness is claimed.

## Scope and starting state

The current task permits only the local development foundation. Its prohibition
on database resets, business SQL, seeds, application auth, privileged application
clients, remote Supabase operations, and deployment overrides the broader future
Sprint 0 examples in the reference documents.

Read `AGENTS.md`, the readiness addendum, decisions, all mandatory trackers,
`DONE.md`, `SOURCE_MAP.md`, the local setup and migration references, the testing
strategy, and the existing application/configuration/health test. No nested
`AGENTS.md` or repository Sprint 0.2 task file was found. A prior Maw3ady task
record is marked interrupted and its last recorded update concerns a stalled
package-runner probe before initialization. That observation does not establish
why the earlier task was interrupted.

| Check | Observed starting state |
| --- | --- |
| Worktree root | `C:/Users/USER/Desktop/Maw3ady` |
| Branch | `main` |
| HEAD | `65db96c783b041f263eb93fc18aae372bbe95151` |
| Commit subject | `chore(scaffold): establish safe Next.js 15 local foundation` |
| Origin fetch/push URL | `https://github.com/Maw3ady/maw3ady.git` |
| Remote `main` | Same full SHA, verified with `git ls-remote origin refs/heads/main` |
| Unstaged | Only `package.json` and `package-lock.json` |
| Staged / untracked | None |
| Supabase files | No `supabase/` directory or initialization/migration/seed inputs |
| Local environment files | Only tracked placeholder `.env.example`; no local secret file found |

No pull, merge, checkout, commit, push, or remote mutation was performed.
The handoff's Git state matches. Its Docker-running assertion does not match
the observed engine/process state described below.

## Recovery copy and dependency disposition

Before repository edits, saved the binary-capable diff against HEAD and exact
copies of both package files outside the repository:

```text
C:\Users\USER\AppData\Local\Temp\maw3ady-sprint-0.2-recovery-20261009-140751\
  original-package-changes.patch
  package.json
  package-lock.json
```

SHA-256:

| File | Hash |
| --- | --- |
| `original-package-changes.patch` | `C6DB7BB99BF13D513B8A9D4B1DB9518B6F7A1428D5AF9E5E42EC29B46D856CB0` |
| `package.json` | `6D68D1542D35212DC63A8B46CA98A6F330365B715748D5C3B20F79E93BF0F214` |
| `package-lock.json` | `2A06E1EB1CAE8ED962BFC5C91A4D59C7A85C805788F13CBF819D3F2E14C7E7AE` |

Both current package-file hashes still match these copies after installation.
The diff adds 19 direct dependencies/dev dependencies and 156 lockfile package
entries. Existing package versions were not changed; existing lockfile entry
changes concern metadata. Lockfile format remains version 3.

All original exact pins are retained. Nothing was removed or upgraded, and the
lockfile was not deleted, regenerated, or edited. The original additions are:

| Purpose | Exact additions |
| --- | --- |
| Local CLI | `supabase@2.110.0` |
| Future Supabase application access | `@supabase/ssr@0.12.0`, `@supabase/supabase-js@2.109.0`, `server-only@0.0.1` |
| Future UI primitives | `@radix-ui/react-label@2.1.15`, `@radix-ui/react-slot@1.3.3`, `class-variance-authority@0.7.1`, `clsx@2.1.1`, `tailwind-merge@2.6.0` |
| Future validation | `zod@4.4.3` |
| Future component/API/browser tests | `@playwright/test@1.62.0`, `@testing-library/jest-dom@6.9.1`, `@testing-library/react@16.3.2`, `@testing-library/user-event@14.6.1`, `@vitejs/plugin-react@6.0.4`, `jsdom@29.0.0`, `msw@2.15.0` |
| Future database tests | `pg@8.22.0`, `@types/pg@8.20.0` |

These are installed dependencies, not implemented application features or test
suites. The declared package engines were checked against Node `20.20.2`, and
the clean install produced no engine or peer-resolution error. The existing CLI
works under that toolchain, so no CLI replacement was needed. Current official
[Supabase installation guidance](https://github.com/supabase/supabase/blob/master/apps/docs/content/guides/local-development/cli/getting-started.mdx)
supports a pinned project-local dev dependency and Node 20 or later. The older
reference's global npm install example was not followed.

`npm ls --depth=0` exited zero but reported five optional WASM packages as
extraneous: `@emnapi/core@2.0.0-alpha.3`, `@emnapi/runtime@2.0.0-alpha.3`,
`@emnapi/wasi-threads@2.0.1`, `@napi-rs/wasm-runtime@1.2.0`, and
`@tybys/wasm-util@0.10.3`. All are already locked at baseline `65db96c` with
the same versions. `npm explain` and lockfile parent inspection identify the
optional WASM dependency family; the exact npm classification cause remains
unresolved (`ISS-016`). No pruning, forced resolution, or audit fix was used.

## Toolchain and application verification

| Tool | Observed version |
| --- | --- |
| Host default Node / npm | `24.7.0` / `11.17.0` (outside repository requirements) |
| Required Node / npm | `20.x` / `>=10 <11`; package manager pin `npm@10.9.2` |
| Cached toolchain used | Node `20.20.2`, npm `10.9.2` |
| Supabase CLI | `2.110.0`, project-local |
| Docker client | `28.0.4`, API `1.48`, Windows amd64 |
| Docker server | Unavailable; version not verified |
| Git | `2.51.0.windows.1` |
| Framework / UI runtime | Next.js `15.5.22`, React / React DOM `19.1.9` |
| Main check tools | TypeScript `5.9.3`, ESLint `9.39.1`, Prettier `3.9.6`, Vitest `4.1.10` |

The cached toolchain was selected only for each command process; no global
Node/npm configuration was changed. Equivalent PowerShell invocation using the
verified existing cache paths:

```powershell
Set-Location 'C:\Users\USER\Desktop\Maw3ady'
$node20Dir = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin'
$npm10Entry = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\npm\bin\npm-cli.js'
$env:Path = "$node20Dir;$env:Path"
& "$node20Dir\node.exe" $npm10Entry ci --no-audit --no-fund
& "$node20Dir\node.exe" $npm10Entry run format:check
& "$node20Dir\node.exe" $npm10Entry run lint
& "$node20Dir\node.exe" $npm10Entry run typecheck
& "$node20Dir\node.exe" $npm10Entry run test
& "$node20Dir\node.exe" $npm10Entry run build
.\node_modules\.bin\supabase.cmd --version
```

On another machine, install the required toolchain first; these cache paths are
machine-specific. Use `npm.cmd ci` and `npm.cmd run ...` with Node 20/npm 10 on
PATH. Do not substitute the currently installed Node 24/npm 11 silently.

| Command/check | Result |
| --- | --- |
| `npm ci --no-audit --no-fund` | Passed; 546 packages installed |
| `npm run format:check` | Passed |
| `npm run lint` | Passed; zero-warning gate |
| `npm run typecheck` | Passed |
| `npm run test` | Passed; one test file, one health contract test |
| `npm run build` | Passed; `/`, `/_not-found`, and `/api/health` |
| `npm ls --depth=0` | Exit zero; inherited optional-package finding in `ISS-016` |
| `supabase.cmd --version` | `2.110.0` under Node 20 |
| `supabase.cmd start --help` / `stop --help` | Read successfully; no services started/stopped |
| `git diff --check` | Passed; Git prints only working-copy LF/CRLF conversion notices |
| Integration / E2E | Not run; scripts and suites do not exist |
| Supabase start/status/stop, PostgreSQL, API/Studio | Not run; isolation cannot be established |
| Database reset / remote operations / deployment | Not run; explicitly excluded |
| Dependency audit | Not run in the initial recovery; the resumed audit result is recorded below |

The build passed with no local environment file and without configuring a
database connection. The checked Supabase URL/key, service-role, and database URL
variables were absent from the command environment. The app remains
unchanged. No new executable behavior was added, so no artificial infrastructure
test or business fixture was created.

## Docker blocker and ERP/MSP evidence

The active context is `desktop-linux`. Read-only `docker version` and `docker
ps -aq` failed before inventory collection:

```text
open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.
```

`docker context ls` also shows `default`. A read-only explicit probe of that
context failed with the missing `//./pipe/docker_engine` pipe. No Docker Desktop,
`com.docker.backend`, or `dockerd` process was found; `com.docker.service` was
stopped with Manual start type. No Docker named pipe was found.

Final read-only `docker ps -a`, `docker volume ls`, and `docker network ls` fail
against the same missing Linux engine pipe. Therefore:

- No before/after container IDs, start times, restart counts, mappings, mounts,
  volumes, or networks are available. Unchanged ERP/MSP state cannot be verified.
- No Docker/WSL start, stop, restart, reset, global-setting change, network
  creation, container mutation, volume deletion, prune, or mass operation was
  issued. No ERP/MSP resource was intentionally modified by this task.
- A read-only host listener check found `127.0.0.1:54446` occupied (PID `25736`)
  within the inspected candidate range. No Maw3ady port allocation was made;
  host listener checks do not establish Docker resource ownership or bindings.
- No Maw3ady project ID, service ports, network, or local-only exposure claim
  can be recorded as established. No Supabase configuration, migrations, seed,
  initialization SQL, or service was created.

Bounded next step: the operator must make the existing Linux Docker engine
available. Resume this sprint with a fresh read-only inventory, verify ownership,
select unique Maw3ady configuration and available service ports, and establish
supported project-local loopback binding before startup. Do not change the
existing ERP/MSP resources to resolve conflicts. Keep all business migration and
seed inputs empty; then perform the requested PostgreSQL/API/Studio checks and
data-preserving project-scoped stop/start cycle. Stop again if isolation or
loopback exposure cannot be established. No database reset is authorized.

## Repository and documentation result

HEAD, branch, and origin are unchanged. No staging, commit, or push was performed.
The original two package modifications remain byte-for-byte unchanged.
The ending working tree has nine modified tracked files (the two original
package files plus seven documentation files) and one new untracked report.
There are no staged files.

Recovery edits are documentation only:

- `IMPLEMENTED.md`: committed baseline, dependency verification, and explicit
  blocked runtime state.
- `DONE.md`: append-only completed recovery evidence; no Sprint 0.2 completion.
- `REMAINING.md`: blocked isolation/runtime work and corrected baseline state.
- `ISSUES.md`: `ISS-015` Docker blocker, `ISS-016` inherited dependency inventory
  debt, and a dated correction to the old untracked-state note.
- `IMPLEMENTATION_CHECKLIST.md`: baseline commit recognized; Supabase and reset
  gates remain unchecked.
- `STRUCTURE.md`: recovery report added; Supabase remains absent.
- `README.md`: actual application workflow and current status; obsolete global
  CLI/reset startup instructions and a missing historical prompt link corrected.
- This report: recovery disposition, toolchain, commands, and blocker evidence.

`.env.example` remains unchanged and placeholder-only. `git check-ignore`
confirms `.env`, `.env.local`, `.env.production`, `.secrets/`, and
`supabase/.temp/` paths are ignored. No credential-bearing Supabase status
output was requested or logged. The recovery copy is outside tracked files.

The command sandbox initially failed before PowerShell launch with
`helper_unknown_error: setup refresh had errors`; scoped escalated commands
worked. A read-only lockfile-analysis probe initially hit Windows native argument
quoting; the corrected stdin-based probe succeeded. Neither failure modified
project files or Docker. They do not explain the earlier interrupted task.

## Resumed checkpoint — 2026-10-09, 14:29–14:32 +02:00

### Preserved starting state and application evidence

The resumed starting state is `main` at
`65db96c783b041f263eb93fc18aae372bbe95151`, with the same origin URL, nine modified
tracked files (the two package files and seven documentation files), one
untracked recovery report, and nothing staged. The original two-file starting
condition above is historical, not the starting condition of this resumed task.

Saved the resumed worktree diff, an exact report copy, and application file
hashes before documentation changes in:

```text
C:\Users\USER\AppData\Local\Temp\maw3ady-sprint-0.2-resume-20261009-143042\
  starting-worktree.patch
  SPRINT_0_2_RECOVERY.before.md
  application-hashes.before.json
  npm-audit.json
  npm-audit.stderr.txt
  npm-audit-command.json
  npm-explain.txt
  npm-ls-depth-0.txt
  iss-016-origins.json
```

Node `20.20.2`, npm `10.9.2`, and project-local Supabase CLI `2.110.0` were
reverified. Package hashes match the original recovery table. `app/`, `lib/`,
the application/tooling configurations, and `.env.example` have no new changes.
Application hashes captured at resume are unchanged at final review. Therefore
the previous clean install, formatting, lint, typecheck, 1/1 test, and build
results are explicitly reused; none was rerun in this resumed task. The separate
audit below is new evidence and does not inherit a passing result from those
application checks.

### Bounded Docker diagnostics and baseline limitation

Read-only commands executed:

```powershell
docker context show
docker context ls
docker context inspect desktop-linux --format '{{json .Endpoints.docker}}'
docker version --format '{{json .}}'
docker info --format '{{json .OSType}} {{json .Name}} {{json .ServerVersion}}'
docker --host npipe:////./pipe/dockerDesktopLinuxEngine version --format '{{json .Server}}'
docker --host npipe:////./pipe/docker_engine version --format '{{json .Server}}'
Get-ChildItem -LiteralPath '\\.\pipe\' | Where-Object Name -Match 'docker'
Get-Process -Name 'Docker Desktop','com.docker.backend','dockerd' -ErrorAction SilentlyContinue
Get-CimInstance Win32_Process -Filter "Name='Docker Desktop.exe' OR Name='com.docker.backend.exe' OR Name='dockerd.exe'"
Get-Service -Name 'com.docker.service'
```

Only process name/ID/session/executable-path fields were selected; command lines,
environment secrets, and container credentials were not requested. Diagnostic
timestamps were `2026-10-09T14:29:59+02:00` and `14:30:45+02:00`.

| Check | Observed result |
| --- | --- |
| Active context | `desktop-linux`; unchanged |
| Configured endpoint | `npipe:////./pipe/dockerDesktopLinuxEngine`; `SkipTLSVerify=false` |
| Other existing context | `default`, endpoint `npipe:////./pipe/docker_engine` |
| Overrides | `DOCKER_HOST`, `DOCKER_CONTEXT`, `DOCKER_TLS_VERIFY`, `DOCKER_CERT_PATH`, `DOCKER_API_VERSION` all unset |
| Client | Docker `28.0.4`, API `1.48`, Windows amd64 |
| Server version / OS | Unavailable; cannot confirm Linux server access |
| Explicit endpoint probes | Both fail with missing named pipes |
| Named-pipe enumeration | Succeeds; no Docker pipes found |
| Process checks | No Docker Desktop/backend/dockerd process found |
| Service | `com.docker.service`: Stopped, Manual |
| Execution environment | Windows account `USER`, PowerShell `5.1.26100.9444`, session 30 |

Exact Linux-endpoint error:

```text
error during connect: Get "http://%2F%2F.%2Fpipe%2FdockerDesktopLinuxEngine/v1.48/version": open //./pipe/dockerDesktopLinuxEngine: The system cannot find the file specified.
```

Exact default-endpoint error:

```text
error during connect: in the default daemon configuration on Windows, the docker client must be run with elevated privileges to connect: Get "http://%2F%2F.%2Fpipe%2Fdocker_engine/v1.48/version": open //./pipe/docker_engine: The system cannot find the file specified.
```

The default diagnostic contains generic elevation wording, but its actual pipe
failure is file-not-found, not access-denied. With overrides unset, explicit
probes of both existing endpoints failing, successful pipe enumeration, and no
backend process, the evidence supports an unavailable engine in this execution
environment. It does not prove what another desktop/session might show.

The command sandbox separately failed before launching PowerShell with
`helper_unknown_error: setup refresh had errors`. Scoped escalated execution
succeeded, and the Docker failures above were observed there. The command-runner
failure is therefore distinct from the demonstrated missing Docker pipes.

**No first available Docker baseline could be captured.** These timestamps are
diagnostic checkpoints only. There are no new container/volume/network identity,
state, start-time, restart-count, mount, attachment, or port comparisons, and no
retrospective verification of the earlier blocked run. No Maw3ady runtime mutation
or ERP/MSP operation was issued. `ISS-015` remains open. Project ID, ports,
loopback bindings, health, PostgreSQL/API/Studio probes, and stop/start acceptance
remain unconfigured or unverified. No Supabase startup was attempted.

### ISS-016 — exact dependency origins and npm output

Using the same Node/npm toolchain, ran:

```powershell
& "$node20Dir\node.exe" $npm10Entry explain @emnapi/core @emnapi/runtime @emnapi/wasi-threads @napi-rs/wasm-runtime @tybys/wasm-util
& "$node20Dir\node.exe" $npm10Entry ls --depth=0
```

Both commands exit zero. `npm ls` reports these exact lines:

```text
@emnapi/core@2.0.0-alpha.3 extraneous
@emnapi/runtime@2.0.0-alpha.3 extraneous
@emnapi/wasi-threads@2.0.1 extraneous
@napi-rs/wasm-runtime@1.2.0 extraneous
@tybys/wasm-util@0.10.3 extraneous
```

| Root installed package | Exact origin shown by lockfile / npm explain |
| --- | --- |
| `@napi-rs/wasm-runtime@1.2.0` | `@rolldown/binding-wasm32-wasi@1.1.5` requires `^1.1.6`; `@unrs/resolver-binding-wasm32-wasi@1.12.2` requires `^1.1.4` |
| `@emnapi/core@2.0.0-alpha.3` | Peer of `@napi-rs/wasm-runtime@1.2.0`, range `^2.0.0-alpha.3` |
| `@emnapi/runtime@2.0.0-alpha.3` | Peer of `@napi-rs/wasm-runtime@1.2.0`, range `^2.0.0-alpha.3` |
| `@emnapi/wasi-threads@2.0.1` | Dependency of root `@emnapi/core@2.0.0-alpha.3`, exact range `2.0.1` |
| `@tybys/wasm-util@0.10.3` | Dependency of `@napi-rs/wasm-runtime@1.2.0`, range `^0.10.3` |

The toolchain origins are:

- `vitest@4.1.10 -> vite@8.1.5 -> rolldown@1.1.5 ->` optional
  `@rolldown/binding-wasm32-wasi@1.1.5`. `@vitejs/plugin-react@6.0.4` also
  declares a Vite `^8.0.0` peer.
- `eslint-config-next@15.5.22 -> eslint-import-resolver-typescript@3.10.1 ->
  unrs-resolver@1.12.2 ->` optional `@unrs/resolver-binding-wasm32-wasi@1.12.2`.

Both binding packages declare CPU `wasm32` and are absent on this `win32`/`x64`
installation, while the five root descendants are installed. The bindings also
declare older nested `@emnapi/core`/`runtime` versions `1.11.1` and `1.10.0`;
those are distinct from the root 2.x peer packages. Every listed root version
already exists in the baseline lockfile.

This evidence identifies the dependency graph and the platform mismatch. It
does not prove npm's exact retention mechanism, runtime unreachability, or safety
of the package contents. Optional/extraneous metadata is not a security
disposition. None of these five names is directly listed in the audit response,
which is also not proof of harmlessness. `ISS-016` remains open; nothing was
pruned and the lockfile was not regenerated.

### Separate read-only audit — completed with findings

No prior separate audit artifact was found; the initial report explicitly says
the clean install used `--no-audit`. Ran the requested audit with Node `20.20.2`
and npm `10.9.2`:

```powershell
& "$node20Dir\node.exe" $npm10Entry audit --json --fetch-retries=0 --fetch-timeout=30000
```

At `2026-10-09T14:32:01.1162725+02:00`, it returned **exit code 1** with a full
registry response, no `error` object, and empty stderr. Metadata reports
**19 affected package entries: 1 critical, 14 high, 4 moderate, 0 low, 0 info**.
These are package-entry counts, not 19 unique advisories or demonstrated
exploitable application paths. The result is available and failed; it is not an
unavailable audit. Application checks remain separately recorded as passing.

| Affected package | Locked version(s) at affected nodes | Audit severity |
| --- | --- | --- |
| `next` | `15.5.22` | Critical |
| `@next/eslint-plugin-next` | `15.5.22` | High |
| `brace-expansion` | `5.0.8`, `1.1.16` | High |
| `braces` | `3.0.3` | High |
| `chokidar` | `3.6.0` | High |
| `eslint-config-next` | `15.5.22` | High |
| `fast-glob` | `3.3.1`, `3.3.3` | High |
| `js-yaml` | `4.3.0` | High |
| `micromatch` | `4.0.8` | High |
| `nanoid` | `3.3.16` | High |
| `postcss` | `8.4.31` nested under Next.js | High |
| `sharp` | `0.34.5` | High |
| `source-map-js` | `1.2.1` | High |
| `tailwindcss` | `3.4.19` | High |
| `undici` | `7.29.0` | High |
| `@vitest/mocker` | `4.1.10` | Moderate |
| `postcss-nested` | `6.2.0` | Moderate |
| `postcss-selector-parser` | `6.1.4` | Moderate |
| `vitest` | `4.1.10` | Moderate |

The publisher confirms the critical Next.js
[Windows-hosted RCE advisory](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36)
and [AVIF image-optimization RCE advisory](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4).
No exploit or application-reachability test was run. npm suggests `next@15.5.27`
for its affected entry, but also suggests incompatible tooling changes such as
`tailwindcss@4.3.3` and `eslint-config-next@14.2.35`. None was applied or adopted
as an upgrade plan. `ISS-017` records the separate security work required.

Raw audit artifact SHA-256:
`D2E3D61623B33A7DE319752550204F7286F0EF575101680617DEE9E18F84C72C`.
The JSON is retained in the temporary evidence directory above, together with
the command/exit/timestamp record and zero-byte stderr file.

### Resumed changes and remaining acceptance

Only documentation was edited during this resume: `DONE.md`, `IMPLEMENTED.md`,
`ISSUES.md`, `REMAINING.md`, `IMPLEMENTATION_CHECKLIST.md`, `README.md`, and this
report. `STRUCTURE.md` retains its inherited change unchanged because the
repository structure did not change. Both package files retain their original
contents, pins, and hashes. No code, runtime configuration, credential, SQL,
business fixture, or deployment artifact was added.

`ISS-015` and `ISS-016` remain open; `ISS-017` is newly recorded. No Supabase
runtime acceptance was completed. The next runtime step requires the existing
Linux engine to be reachable from this account, followed by a newly timestamped
read-only inventory before any Maw3ady mutation. No previous blocked run can be
retroactively verified. Dependency remediation is separate from the successful
application checks and requires a scoped decision before changing pins.

Nothing was staged, committed, or pushed. No next-sprint implementation began.

## ISS-017 targeted remediation — 2026-10-09

### Starting state and preservation

The latest user task explicitly authorizes targeted security updates and lockfile
changes, superseding the earlier dependency freeze only for ISS-017. Work began
and ended on `main` at `65db96c783b041f263eb93fc18aae372bbe95151`, with an empty
index. The inherited state was nine modified tracked files (two package files
and seven documentation files) plus this untracked report, not the historical
two-file state. Origin remains `https://github.com/Maw3ady/maw3ady.git`; no remote
operation was needed or performed in this dependency task.

Before editing, preserved all ten files, SHA-256 checksums, and the full tracked
binary-capable diff outside the repository:

```text
C:\Users\USER\AppData\Local\Temp\maw3ady-iss017-20261009-150119\
  before\                         exact starting files, including this report
  before-hashes.json
  starting-worktree.patch
```

The starting package hashes match the earlier recovery evidence. Existing
dependency additions are retained; their interrupted origin is not reinterpreted.
No application source, environment file, database input, or infrastructure changed.

### Audit evidence and dependency origins

Both initial audit commands completed with exit 1 and empty stderr. Files were
written at approximately `13:04:10Z` (full) and `13:04:12Z` (production). Installed
versions matched all affected starting lockfile nodes. Final audits completed
at `13:15:12Z` / `13:15:11Z`, without registry errors or stderr.

| View | Before | After | Exit before → after | Unique advisories before → after |
| --- | --- | --- | --- | --- |
| Full | 19 entries: 1 critical, 14 high, 4 moderate | 9 entries: 0 critical, 7 high, 2 moderate | 1 → 1 | 33 → 2 |
| `--omit=dev` | 5 entries: 1 critical, 4 high | 0 entries | 1 → 0 | 13 → 0 |

Entries are npm's affected package names, including parents affected through
children. They are not unique advisories or counts of installed nodes. For
example, brace-expansion has two affected installed versions and several
advisories; the remaining nine entries derive from only two advisories.

The following table covers all 19 initial entries. Paths are representative
paths from the root manifest, not assertions that every path is exploitable.
Complete root-origin paths and the before/after trees are preserved in
`advisory-paths-before.json`, `tree-before.json`, and `tree-after.json`.

| Package | Locked/installed before → final | Origin and usage | Disposition |
| --- | --- | --- | --- |
| next | 15.5.22 → 15.5.27 | Direct production; App Router server/build | Four direct advisories patched; transitive PostCSS/Sharp addressed separately |
| eslint-config-next | 15.5.22 → 15.5.27 | Direct development; lint configuration | Kept aligned with Next; braces path still affected |
| @next/eslint-plugin-next | 15.5.22 → 15.5.27 | eslint-config-next → plugin; development | Matching child; fast-glob → micromatch → braces remains |
| vitest | 4.1.10 → 4.1.11 | Direct development; health test runner | Mocker advisory patched |
| @vitest/mocker | 4.1.10 → 4.1.11 | vitest → mocker; development | Patched in matching Vitest suite |
| brace-expansion | 1.1.16 → 1.1.21; 5.0.8 → 5.0.12 | ESLint/eslintrc → minimatch; eslint-config-next → TypeScript parser → typescript-estree → minimatch; development | Five advisories addressed within parent ranges |
| braces | 3.0.3 → unchanged | Tailwind → chokidar/micromatch; Next ESLint plugin → fast-glob → micromatch; development | No published patched release |
| chokidar | 3.6.0 → unchanged | tailwindcss → chokidar → braces; development watcher | Remains affected through braces |
| fast-glob | 3.3.1 / 3.3.3 → unchanged | Next ESLint plugin / Tailwind → fast-glob → micromatch; development | Both paths remain affected through braces |
| micromatch | 4.0.8 → unchanged | Tailwind / fast-glob → micromatch → braces; development | No compatible child fix |
| js-yaml | 4.3.0 → 4.3.2 | @eslint/eslintrc → js-yaml (also ESLint); development config parsing | Both advisories patched |
| nanoid | 3.3.16 → 3.3.20 | Next → PostCSS → nanoid; also root PostCSS, Tailwind, Vite; production and development | Patched legacy 3.x line within `^3.3.16` / `^3.3.6` |
| postcss | Next child 8.4.31 → shared 8.5.24 | Next → PostCSS; production/build. Root direct development pin stays 8.5.24 | Four advisories patched by scoped override; actual resolution verified |
| postcss-nested | 6.2.0 → unchanged | Tailwind → postcss-nested → selector-parser; development CSS processing | Its `^6.1.1` parser range excludes fixed major 7 |
| postcss-selector-parser | 6.1.4 → unchanged | Tailwind (`^6.1.2`) and postcss-nested (`^6.1.1`); development | Fixed 7.1.6 requires a major compatibility decision |
| sharp | 0.34.5 → 0.35.5 | Next → optional sharp; production image processing | All three inherited native-library advisories patched; allowed by Next 15.5.27 |
| source-map-js | 1.2.1 → 1.2.2 | Next/PostCSS; also Vite, Tailwind and jsdom/css-tree; production and development | Patched within existing 1.x ranges |
| tailwindcss | 3.4.19 → unchanged | Direct development; stylesheet generation | Braces and selector-parser paths remain; no newer 3.x release |
| undici | 7.29.0 → 7.30.0 | jsdom → undici (also Vitest's jsdom peer); development | All ten advisories fixed from 7.29.1; targeted update selected current stable 7.x within `^7.24.3` |

### Release selection and compatibility

- Retained Node **20.20.2**, npm **10.9.2**, npm lockfile v3, React/React DOM
  **19.1.9**, and Supabase CLI **2.110.0**. The other direct pins are unchanged.
  Sharp 0.35.5 requires Node >=20.9.0; Undici 7.30.0 requires >=20.18.1;
  Next and Vitest peers/engines accept the retained toolchain and React version.
  No toolchain change or forced peer resolution was needed.
- [Next 15.5.27 release](https://github.com/vercel/next.js/releases/tag/v15.5.27)
  includes the September SSG/ISR fixes, beyond the August fixes in 15.5.24.
  Checked all ten latest publisher advisories, the starting npm findings, and
  the GitHub advisory API query for `next@15.5.27` (HTTP 200, empty result).
  The additional next/og RCE `GHSA-vcvr-r3jv-pc5j` affects 16.2–16.3.5;
  `GHSA-h694-7cp9-m8p3`, `GHSA-3w37-wq28-93x7`, `GHSA-cjq9-62q9-8jv4`,
  `GHSA-39w2-rjm5-chcv`, and `GHSA-f87g-xv8r-7p7x` describe 16.x ranges.
  The last appears in the 15.5.27 release notes too; the newer 15.x release
  was selected regardless. Some publisher pages still display `15.5.?` patch
  placeholders; the release notes and normalized advisory metadata identify
  15.5.27. No claim is made about unknown vulnerabilities.
- [Vitest 4.1.11](https://github.com/vitest-dev/vitest/releases/tag/v4.1.11)
  patches the mocker traversal issue and keeps its internal packages aligned.
  npm also refreshed their allowed Chai `6.2.2 → 6.3.0` and tinyrainbow
  `3.1.1 → 3.2.0` children. Next env/SWC/plugin versions move together to
  15.5.27; Sharp platform binaries move to 0.35.5 and libvips packages to
  1.3.4. These are child changes of the selected repairs, not unrelated direct
  upgrades. `lock-version-changes.json` records all 56 changed/added/removed
  package locations, including platform-specific packages.
- **Narrow PostCSS security override:** Next 15.5.27 still declares exactly
  8.4.31. Its four advisories require at least 8.5.23 collectively. The existing
  project pin 8.5.24 is reused through
  `overrides["next@15.5.27"].postcss = "$postcss"`, using
  [npm's parent/version-scoped override mechanism](https://docs.npmjs.com/cli/v10/configuring-npm/package-json/#overrides).
  This changes the affected dependency, not audit reporting. It is justified
  for these specific advisories and stays within PostCSS major 8; it does not
  globally replace arbitrary transitive versions. Inspected Next's PostCSS
  plugin/process API use, the [8.5 API additions](https://github.com/postcss/postcss/releases/tag/8.5.0),
  and [8.5.24 release](https://github.com/postcss/postcss/releases/tag/8.5.24).
  Compatibility is verified for this scaffold by fresh build and served CSS,
  not claimed for every future plugin. Remove/reevaluate the override when
  upgrading Next or when upstream patches its declared dependency.
- Sharp 0.35.5 satisfies Next's published `^0.34.3 || ^0.35.4` optional range;
  this pre-1.0 minor change is explicitly accepted by the parent. Its native
  Windows image-processing probe passed, with libvips 8.18.7.

The current app is a static home page and credential-free health route. CSS
processing and lint globbing operate on repository inputs; the health unit test
uses Vitest's Node environment. No attacker-reachability assessment or package
source security audit was performed, and development/optional labels are not
treated as proof of harmlessness.

### Advisory catalog

The following catalog deduplicates the 33 starting advisories. Ranges are the
ones relevant to the starting installed versions, not every historical major.
Links point to publisher advisories, release information, or the original
upstream issue where no publisher advisory is available. Normalized GitHub
advisory metadata and npm output are preserved separately in the evidence folder.

| Advisory / package | Affected starting versions | Relevant vulnerable range | First fixed release(s) | Result |
| --- | --- | --- | --- | --- |
| [GHSA-82fw-gwwq-j7x9](https://github.com/vitest-dev/vitest/security/advisories/GHSA-82fw-gwwq-j7x9) - @vitest/mocker / vitest | 4.1.10 | `>=2.1.0 <4.1.11` | 4.1.11 | Patched |
| [GHSA-mh99-v99m-4gvg](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-mh99-v99m-4gvg) - brace-expansion | 1.1.16 | `<1.1.17` | 1.1.17 | Patched |
| [GHSA-rgw5-rvv9-x895](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-rgw5-rvv9-x895) - brace-expansion | 5.0.8, 1.1.16 | `>=4.0.0 <5.0.9`; `<1.1.18` | 1.1.18, 5.0.9 | Patched |
| [GHSA-q2hr-2g5m-vwhr](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-q2hr-2g5m-vwhr) - brace-expansion | 1.1.16, 5.0.8 | `<1.1.21`; `>=4.0.0 <5.0.12` | 5.0.12, 1.1.21 | Patched |
| [GHSA-qhr7-859c-m2p7](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-qhr7-859c-m2p7) - brace-expansion | 1.1.16, 5.0.8 | `<1.1.20`; `>=4.0.0 <5.0.11` | 5.0.11, 1.1.20 | Patched |
| [GHSA-6j4f-fj2g-mc7p](https://github.com/juliangruber/brace-expansion/security/advisories/GHSA-6j4f-fj2g-mc7p) - brace-expansion | 1.1.16, 5.0.8 | `<1.1.19`; `>=4.0.0 <5.0.10` | 5.0.10, 1.1.19 | Patched |
| [GHSA-vfj7-8cjw-p6xm](https://github.com/micromatch/braces/issues/70) - braces | 3.0.3 | `<=3.0.3` | None published | Open |
| [GHSA-5p4m-2wfm-xmqj](https://github.com/nodeca/js-yaml/security/advisories/GHSA-5p4m-2wfm-xmqj) - js-yaml | 4.3.0 | `>=4.0.0 <4.3.1` | 4.3.1 | Patched |
| [GHSA-2883-xcg3-v3hh](https://github.com/nodeca/js-yaml/security/advisories/GHSA-2883-xcg3-v3hh) - js-yaml | 4.3.0 | `>=4.0.0 <4.3.2` | 4.3.2 | Patched |
| [GHSA-2v37-7h3g-55p8](https://github.com/ai/nanoid/releases/tag/3.3.18) - nanoid | 3.3.16 | `<3.3.18` | 3.3.18 | Patched |
| [GHSA-p293-qw3h-jr36](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36) - next | 15.5.22 | `>=13.4.0 <15.5.24` | 15.5.24 | Patched |
| [GHSA-2xp9-vwfh-vxw4](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4) - next | 15.5.22 | `>=10.0.0 <15.5.24` | 15.5.24 | Patched |
| [GHSA-4jqv-mc3x-m676](https://github.com/vercel/next.js/security/advisories/GHSA-4jqv-mc3x-m676) - next | 15.5.22 | `>=15.0.0 <15.5.27` | 15.5.27 | Patched |
| [GHSA-mcj8-r9mp-w47p](https://github.com/vercel/next.js/security/advisories/GHSA-mcj8-r9mp-w47p) - next | 15.5.22 | `>=15.0.0 <15.5.27` | 15.5.27 | Patched |
| [GHSA-qx2v-qp2m-jg93](https://github.com/postcss/postcss/security/advisories/GHSA-qx2v-qp2m-jg93) - postcss | 8.4.31 | `<8.5.10` | 8.5.10 | Patched |
| [GHSA-6g55-p6wh-862q](https://github.com/postcss/postcss/security/advisories/GHSA-6g55-p6wh-862q) - postcss | 8.4.31 | `<=8.5.11` | 8.5.12 | Patched |
| [GHSA-fxqj-rqcc-2cmp](https://github.com/postcss/postcss/security/advisories/GHSA-fxqj-rqcc-2cmp) - postcss | 8.4.31 | `<=8.5.22` | 8.5.23 | Patched |
| [GHSA-r28c-9q8g-f849](https://github.com/postcss/postcss/security/advisories/GHSA-r28c-9q8g-f849) - postcss | 8.4.31 | `<=8.5.17` | 8.5.18 | Patched |
| [GHSA-rj75-hqrm-r3gf](https://github.com/postcss/postcss-selector-parser/security/advisories/GHSA-rj75-hqrm-r3gf) - postcss-selector-parser | 6.1.4 | `<7.1.6` | 7.1.6 | Open |
| [GHSA-f88m-g3jw-g9cj](https://github.com/lovell/sharp/security/advisories/GHSA-f88m-g3jw-g9cj) - sharp | 0.34.5 | `<0.35.0` | 0.35.0 | Patched |
| [GHSA-rgj7-g3m4-5g8c](https://github.com/lovell/sharp/security/advisories/GHSA-rgj7-g3m4-5g8c) - sharp | 0.34.5 | `<0.35.4` | 0.35.4 | Patched |
| [GHSA-wq5f-xc86-pv6w](https://github.com/lovell/sharp/security/advisories/GHSA-wq5f-xc86-pv6w) - sharp | 0.34.5 | `<0.35.5` | 0.35.5 | Patched |
| [GHSA-68fv-2mgg-jv7q](https://github.com/7rulnik/source-map-js/releases/tag/v1.2.2) - source-map-js | 1.2.1 | `>=1.0.0 <1.2.2` | 1.2.2 | Patched |
| [GHSA-3wwx-pv8p-q78v](https://github.com/nodejs/undici/security/advisories/GHSA-3wwx-pv8p-q78v) - undici | 7.29.0 | `>=7.28.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-pmjh-fq2x-6v4x](https://github.com/nodejs/undici/security/advisories/GHSA-pmjh-fq2x-6v4x) - undici | 7.29.0 | `>=7.11.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-r53p-7pc4-xj5r](https://github.com/nodejs/undici/security/advisories/GHSA-r53p-7pc4-xj5r) - undici | 7.29.0 | `>=7.0.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-rfgv-xxqx-mfg5](https://github.com/nodejs/undici/security/advisories/GHSA-rfgv-xxqx-mfg5) - undici | 7.29.0 | `>=7.0.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-3xpg-4rpp-hhhm](https://github.com/nodejs/undici/security/advisories/GHSA-3xpg-4rpp-hhhm) - undici | 7.29.0 | `>=7.15.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-2jfj-6hjv-fm6j](https://github.com/nodejs/undici/security/advisories/GHSA-2jfj-6hjv-fm6j) - undici | 7.29.0 | `>=7.0.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-2gqq-gqf2-x968](https://github.com/nodejs/undici/security/advisories/GHSA-2gqq-gqf2-x968) - undici | 7.29.0 | `>=7.1.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-w293-vg96-wgc3](https://github.com/nodejs/undici/security/advisories/GHSA-w293-vg96-wgc3) - undici | 7.29.0 | `>=7.24.1 <7.29.1` | 7.29.1 | Patched |
| [GHSA-8436-99hf-9mmv](https://github.com/nodejs/undici/security/advisories/GHSA-8436-99hf-9mmv) - undici | 7.29.0 | `>=7.0.0 <7.29.1` | 7.29.1 | Patched |
| [GHSA-rx4f-c7p8-82vq](https://github.com/nodejs/undici/security/advisories/GHSA-rx4f-c7p8-82vq) - undici | 7.29.0 | `>=7.0.0 <7.29.1` | 7.29.1 | Patched |

### Commands, resolver diagnostics, and fresh verification

All npm commands used the cached toolchain below, with its Node directory
prepended to this process's PATH only. Host defaults and global settings were
not changed. These PowerShell variables express the exact executables used:

```powershell
$node20 = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\node\bin\node.exe'
$npm10 = 'C:\Users\USER\AppData\Local\npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules\npm\bin\npm-cli.js'
$env:PATH = (Split-Path $node20) + ';' + $env:PATH
& $node20 --version
& $node20 $npm10 --version
```

| Command / action | Outcome |
| --- | --- |
| `git status --short`, branch/HEAD/origin/index inspection; starting copies and binary diff | Expected state; all inherited work preserved |
| `npm audit --json --fetch-retries=0 --fetch-timeout=30000` | Before exit 1; after exit 1 with remaining findings above |
| `npm audit --omit=dev --json --fetch-retries=0 --fetch-timeout=30000` | Before exit 1; after exit 0 |
| `npm view <candidate> version engines peerDependencies dependencies dist-tags --json` and optional-dependency queries | Registry evidence saved in `registry-candidates.json` and `registry-*.json`; no engine/peer change required |
| Edit only Next / matching ESLint config / Vitest pins and the scoped PostCSS override; `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` | Exit 0; existing lockfile updated, never deleted |
| `npm update brace-expansion js-yaml nanoid source-map-js undici sharp --package-lock-only --ignore-scripts --no-audit --no-fund` | Exit 0; name-targeted update, not a blanket refresh; Nano ID initially retained, investigated below |
| `npm update nanoid --package-lock-only --ignore-scripts --no-audit --no-fund --loglevel=verbose`, then `--prefer-online` metadata revalidation | Both exit 0 but retained 3.3.16; neither was accepted as successful remediation |
| Temporarily remove only the newly added override; `npm update nanoid --package-lock-only --ignore-scripts --no-audit --no-fund`; reapply override and reconcile | Nano ID now 3.3.20; subsequent graph inspection found stale Next PostCSS |
| First `npm ci --no-audit --no-fund` | Exit 0, 548 packages, hashes unchanged, but graph validation below failed; not final acceptance |
| `npm ls next postcss nanoid --all` and actual Node resolution from Next | Exit 1 `ELSPROBLEMS`: nested PostCSS 8.4.31 invalid against override 8.5.24; actual resolution confirmed 8.4.31 |
| `npm update postcss --package-lock-only --ignore-scripts --no-audit --no-fund` | Exit 0 but stale child remained; guard deliberately stopped before another install |
| `npm install next@15.5.27 --save-exact --package-lock-only --ignore-scripts --no-audit --no-fund` | Exit 0; explicit parent reconciliation removed stale nested resolution and retained patched Nano ID |
| Final `npm ci --no-audit --no-fund` | **Exit 0**, 547 packages; manifest and lock hashes unchanged; Next actually resolves PostCSS 8.5.24 |
| `npm run format:check` | **Exit 0**, fresh pass |
| `npm run lint` | **Exit 0**, fresh pass with zero warnings |
| `npm run typecheck` | **Exit 0**, fresh strict typecheck |
| `npm run test` | **Exit 0**, 1 file / 1 health contract test passed with Vitest 4.1.11 |
| `npm run build` | **Exit 0**, Next 15.5.27; `/`, not-found and `/api/health` generated successfully |
| `npm ls --all --json`, `npm ls --depth=0`, `npm explain` for WASM packages | Exit 0; no missing/invalid nodes; ISS-016 warnings remain and expand as below |
| Native Sharp in-memory 1×1 PNG encode/read | Pass: Sharp 0.35.5, libvips 8.18.7, 90-byte PNG; no persisted fixture |
| Patched `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3037` | Owned PID 26172; smoke results below; process stopped and port closed |
| `test:integration`, `test:e2e`, database reset, Supabase runtime checks | Not run: suites/scripts absent; database/runtime work excluded from this dependency task |

The Nano ID verbose log selected 3.3.20 but recorded `KEEP`; both full and
installation registry metadata and npm's manifest picker identified 3.3.20.
Removing the new override while updating Nano ID changed that result. A later
plain lock reconcile failed to replace the old PostCSS child; explicit parent
installation did. This records observed npm 10 resolver behavior without
claiming a conclusively diagnosed npm defect. No cache deletion, lockfile
regeneration, forced resolution, or extra override was used.

An early resolution probe ran while the first `npm ci` was still installing
and returned `MODULE_NOT_FOUND`; it was not treated as a completed-install
failure. Repository-advisory API lookups returned 404 for some URLs; publisher
pages and the global advisory API supplied the required evidence. The normal
command sandbox had a helper setup error before launch; approved execution
outside that failing sandbox was used. No automatic approval rejection occurred.

Final package SHA-256 values (identical immediately before/after final `npm ci`):

```text
package.json
B28BE87A7527C63748AEFD50FBBFCB76937B8A8D152D45CC7AA55C80CBD9DAAE
package-lock.json
6D14DA363AC22E88F8232D0D006438F9A2AFB289B25AAD3B83ABAE0E4E2FDEEF
```

### Loopback smoke evidence and remaining decisions

At `2026-10-09T13:18:29Z–13:18:34Z`, after patching and building:

- `/`: HTTP 200 with the existing Maw3ady heading.
- `/api/health`: HTTP 200, exactly `{"status":"ok"}`, `Cache-Control: no-store`.
- Built CSS: HTTP 200, 8,729 characters, expected Tailwind layout and brand rules.
- `Get-NetTCPConnection -State Listen -LocalPort 3037` returned only
  `127.0.0.1:3037`, owned by the newly created PID 26172. This is an actual
  binding check, not an inference from the URL.
- Only the owned child was terminated; process exit and port closure verified.
  No broad process-killing command, database credential, or local env file used.

No application behavior was added, so no new test file or business fixture was
introduced. Fresh existing gates and focused native/CSS smoke probes validate
the changed graph; they do not certify absence of vulnerabilities.

**ISS-016 remains open:** the five original extraneous entries retain their exact
versions: `@emnapi/core@2.0.0-alpha.3`, `@emnapi/runtime@2.0.0-alpha.3`,
`@emnapi/wasi-threads@2.0.1`, `@napi-rs/wasm-runtime@1.2.0`, and
`@tybys/wasm-util@0.10.3`. The root list now includes a sixth,
`@img/sharp-wasm32@0.35.5`; the full tree also flags its nested
`@emnapi/runtime@1.11.3`, for seven total. New paths are Next → Sharp → optional
`@img/sharp-freebsd-wasm32` / `@img/sharp-webcontainers-wasm32` →
`@img/sharp-wasm32` → `@emnapi/runtime`. The wrappers are excluded on Windows
x64; descendants remain installed. The earlier Rolldown and unrs-resolver
origins persist, now through eslint-config-next 15.5.27. None was pruned or
declared harmless. Exact `npm ls` / `npm explain` output is preserved.

**ISS-017 remains open:** braces 3.0.3 has no published fix; Tailwind 3.4.19 and
postcss-nested 6.2.0 require selector-parser 6.x while the fix starts at 7.1.6.
The two advisories affect the nine development entries listed above. Completing
remediation requires upstream fixes or a separately scoped tooling migration:
Tailwind 4 and its CSS/plugin changes, plus a compatible replacement/update for
the Next ESLint plugin's fast-glob/braces path. npm's proposed ESLint config
14.2.35 downgrade is not applied to a Next 15 project. No incompatible parser
override or risk acceptance was silently introduced. Production audit success
does not close the full-graph issue.

**ISS-015 remains open and Sprint 0.2 is blocked.** No Docker, WSL, or ERP/MSP
probe or mutation occurred in this dependency task. There is still no runtime
baseline or before/after comparison, no local Supabase configuration, and no
database/API/Studio or data-preserving stop/start evidence. Prior blocked runs
are not retrospectively verified. No business authorization or production
readiness is established.

### Deliverables and evidence location

This task changes the two package files, `DONE.md`, `IMPLEMENTED.md`,
`ISSUES.md`, `REMAINING.md`, `IMPLEMENTATION_CHECKLIST.md`, `README.md`, and
this existing untracked report. The inherited `STRUCTURE.md` change is untouched
because no repository structure changed. All nine previously modified tracked
files remain modified; this report remains the only untracked deliverable.
No application source or configuration file outside the package manifest changed.

Raw before/after audits, stderr, registry/publisher metadata, dependency trees,
resolver logs, lock version deltas, clean-install hashes/logs, fresh check logs,
and smoke/native-probe results are in the recovery directory named above. This
report carries the durable summary; temporary local evidence is not committed.

Final review confirmed the expected file scope, an empty index, preserved
historical report content and append-only DONE entries, unchanged secret-ignore
rules, no missing local documentation links, and no findings in the scoped
credential-pattern check. `git diff --check` passed; this is not a full-history
secret audit. The inherited `STRUCTURE.md` is byte-identical to its starting copy.

Nothing was staged, committed, or pushed. No following sprint was started.


## Runtime resume after host Docker verification (2026-10-09)

### Starting state and preservation

The worktree is still C:/Users/USER/Desktop/Maw3ady, branch `main`, HEAD
`65db96c783b041f263eb93fc18aae372bbe95151`, origin
`https://github.com/Maw3ady/maw3ady.git`. The index was empty. Nine tracked
files were already modified (the seven documentation files plus both package
files), and this recovery report was untracked. These are inherited changes,
not an unexpected return to the historical two-file state. No remote mutation
or branch operation was performed; remote main was not rechecked in this resume.

Before editing, exact copies of all ten inherited files, SHA-256 hashes, and
`git diff --binary` were saved outside the checkout in:

`C:/Users/USER/AppData/Local/Temp/maw3ady-supabase-resume-20261009T145933`.

The prior dependency repairs remain byte-for-byte unchanged:

- package.json SHA-256:
  `b28be87a7527c63748aefd50fbbfcb76937b8a8d152d45cc7aa55c80cbd9daae`.
- package-lock.json SHA-256:
  `6d14da363ac22e88f8232d0d006438f9a2afb289b25aad3b83abae0e4e2fdeef`.
- Node `20.20.2`, npm `10.9.2`, Supabase CLI `2.110.0`, Next.js and
  eslint-config-next `15.5.27`, React `19.1.9`, Vitest `4.1.11`, and the
  existing Next-scoped PostCSS `8.5.24` override remain unchanged.

The retained Node/npm executables are the same cached toolchain documented in
prior checkpoints. The ordinary sandbox still fails before process creation
with `helper_unknown_error: setup refresh had errors`; approved, narrowly
scoped host commands succeed. This execution-environment problem is distinct
from Docker availability and did not require repairing the shared installation.

### Engine access and new baseline

Read-only commands `docker context show`, context inspection, and explicit
`docker --context desktop-linux version`, `info`, and `ps -a` succeeded.
The endpoint is `npipe:////./pipe/dockerDesktopLinuxEngine`; process-level
DOCKER_HOST/DOCKER_CONTEXT/TLS/certificate overrides were initially unset.
The observed server is Docker Desktop `4.40.0 (187762)`, Engine `28.0.4`,
API `1.48`, Linux/amd64, kernel `6.6.87.2-microsoft-standard-WSL2`.
Daemon ID: `78d80ba3-82e9-41b8-9913-094005837a9c`.
Both ERP IDs match the operator evidence. ISS-015 closes for demonstrated
engine access; it is separate from the runtime checks below.

The **new baseline** was captured at **2026-10-09T14:59:36.700Z**, before any
Maw3ady runtime mutation: **28 containers, 58 volumes, 8 networks**. This does
not retrospectively verify earlier blocked runs. Docker inspect data was
allowlisted to IDs, image references, state/health, start/finish times, restart
counts/policy, ports, mounts, network attachments, ownership labels, volume
creation metadata, network settings, and host listeners. Environment values,
commands, health logs, and credential-bearing volume options were excluded.
No existing Maw3ady/Supabase project resource was found.

The existing image-delivery worker was already restarting (count 148).
Stopped and created unrelated containers were included and protected. Configured
bindings, active Windows listeners, and
`netsh interface ipv4 show excludedportrange protocol=tcp` showed no conflict
for the selected 55320-55329 range. Global Docker context/settings were unchanged;
CLI child processes used only a process-local DOCKER_CONTEXT=desktop-linux.

### Configuration and initialization inputs

Created `supabase/config.toml` after inspecting the repository and the installed
CLI's version-matched configuration template; no existing config was overwritten
and `supabase init --force` was not used. Project ID:
`maw3ady-local-65db96c`. The only enabled host services are:

| Service | Verified binding |
| --- | --- |
| API/Kong/PostgREST | 127.0.0.1:55321 |
| PostgreSQL | 127.0.0.1:55322 |
| Studio | 127.0.0.1:55323 |

Reserved inactive ports: shadow 55320, SMTP 55324, analytics 55327, edge inspector
55328, pooler 55329. Auth, Realtime, Storage/S3/vector, SMTP, Edge Runtime,
Analytics, and pooler are disabled. PostgreSQL major version is 17.
Application migrations/seeds are disabled, with empty schema/seed path arrays.
Before first start, the only file under supabase was config.toml: no migrations,
seed, custom roles.sql, schema inputs, functions, or SQL snippets. The CLI later
created an empty snippets directory and ignored local state/secrets. No business
SQL or fixtures were added. The startup message about globals/roles.sql is not
evidence of a repository roles file; the version-matched CLI tolerates its absence.

A dedicated bridge network was created using the supported option
`com.docker.network.bridge.host_binding_ipv4=127.0.0.1`:
`maw3ady-local-65db96c-loopback`, ID
`b0da2be8c01c2731e9471d8fa035d766fb4083e94cff7184e55b8a8d91041151`.
Its com.maw3ady.project label identifies this project; all five attached
containers have matching com.supabase.cli.project and Compose project labels.
The network's separate ownership label lets it persist through scoped CLI stop.
See the [official network guidance](https://supabase.com/docs/guides/local-development)
and [CLI configuration reference](https://supabase.com/docs/guides/local-development/cli/config).
The older global npm installation/reset examples remain historical; the local
runbook uses the pinned installed CLI and excludes reset/business SQL.

### Runtime commands and outcomes

All commands ran from this checkout with the retained Node toolchain. CLI output
was captured privately, sanitized before saving/printing, and never copied raw
into this report. Status DB_URL was used in memory for the probe, not logged.

| Command / check | Result |
| --- | --- |
| Project-local CLI --version | 2.110.0, exit 0 |
| docker --context desktop-linux network create --driver bridge --opt com.docker.network.bridge.host_binding_ipv4=127.0.0.1 --label com.maw3ady.project=maw3ady-local-65db96c (workspace label) maw3ady-local-65db96c-loopback | Exit 0; network option inspected |
| .\node_modules\.bin\supabase.cmd start --network-id maw3ady-local-65db96c-loopback | Exit 0; official service images downloaded; initialization succeeded |
| .\node_modules\.bin\supabase.cmd status -o json | Exit 0 before and after cycle; parsed privately |
| Read-only PostgreSQL probe using existing pg dependency | PASS before and after: SELECT 1 = 1, server_version 17.6, transaction_read_only = on |
| Public schema/catalog checks | Zero relations, functions, enums, and policies before/after; no business schema |
| GET http://127.0.0.1:55321/rest/v1/ | HTTP 200, Swagger 2.0, zero definitions before/after |
| GET http://127.0.0.1:55323 | HTTP 200 after redirect to /project/default, Supabase HTML before/after |
| .\node_modules\.bin\supabase.cmd stop --project-id maw3ady-local-65db96c | Exit 0; CLI backup=true; only project containers removed; volume preserved |
| Repeat exact start command above | Exit 0; health/SQL/HTTP/binding checks pass again |

The SQL was executed inside `BEGIN READ ONLY` / `COMMIT`, using SELECTs
against settings/catalogs and `pg_control_system()`. Cluster identifier
`7694685674065506343` is identical before/after. The sole new named volume,
`supabase_db_maw3ady-local-65db96c`, retains its labels, mountpoint, driver,
and creation time `2026-10-09T15:10:15Z` through running/stopped/restarted
snapshots. At the stopped checkpoint (15:12:03.708Z), no Maw3ady containers or
listeners remained; the volume and custom network persisted. No volume was
deleted, and no database reset was used.

Final service images: postgres `17.6.1.143`, kong `2.8.1`, postgrest
`v14.15`, postgres-meta `v0.96.6`, studio `2026.07.13-sha-b5ada96`.
All five containers are running with restart count zero. PostgreSQL, Kong,
pg_meta, and Studio report healthy. PostgREST has no image-defined Docker health
check; its HTTP discovery response provides the service probe.
Docker NetworkSettings.Ports and Windows Get-NetTCPConnection both show only
127.0.0.1 on all three published ports (Docker backend PID 15056). No 0.0.0.0
or IPv6 wildcard binding exists on those ports. Internal exposed container ports
are unpublished. The stack remains running after the successful restart.

### Unrelated-resource comparison

Final comparison snapshot: **2026-10-09T15:13:00.911Z**: **33 containers,
59 volumes, 9 networks**. Additions are exactly five Maw3ady containers, its one
named volume, and its one loopback network. All original IDs/resources remain.
Mount lists were compared by destination, absent health normalized to null, and
network IPAM.Config compared consistently; serialization/order differences were
not treated as resource changes. No unexplained difference remains.

| Resource | Before / after evidence |
| --- | --- |
| ERP PostgreSQL ab09daed09a5 | Same full ID, healthy, start 2026-10-09T12:56:18.47268052Z, restart count 0, 127.0.0.1:5432 |
| ERP Redis 3f50358252fa | Same full ID, healthy, start 2026-10-09T12:56:18.469831993Z, restart count 0, 127.0.0.1:6379 |
| Other 25 containers (excluding ERP pair and image worker) | All selected metadata unchanged, including stopped/created states, mounts, bindings, restart policies, network attachments |
| Image worker 8c4a31c83082 | Same ID/configuration, still restarting; count 148 to 177; latest start 14:59:11.973132972Z to 15:12:00.640527957Z, with corresponding finish-time change |
| Original 58 volumes / 8 networks | Selected metadata and attachments unchanged |
| Unrelated host listeners | Unchanged at comparison time |

Worker changes match the pre-existing autonomous restart loop. No stop, repair,
policy change, or other operation targeted image-delivery, ERP/MSP, or another
project. The baseline/final JSON files contain full IDs and non-secret metadata.

### Checks, limitations, and deliverables

This resume changes configuration/documentation only. It does not alter package
files, application code, test code, environment files, or build configuration.
The previous verified clean install, formatting, lint, typecheck, one health
test, credential-free production build, and application smoke checks are reused
for these unchanged inputs, not presented as fresh reruns. No new business
fixtures or tests were needed; actual lifecycle/catalog/HTTP/binding probes test
the configuration. Integration/E2E scripts remain absent. Database reset,
generated business types, remote Supabase, deployment, and the next sprint were
not run. Environment examples remain placeholders; existing ignore rules cover
CLI-generated secret files, branches/temp state, and local environment files.

ISS-016 and ISS-017 remain open without a new dependency audit: prior production
audit exit 0/zero findings; full audit exit 1/7 high plus 2 moderate affected
entries from 2 advisories. Runtime success does not establish dependency safety.
ISS-018 separately records Docker Desktop 4.40.0 maintenance: it predates the
4.44.3 CVE-2025-9074 and 4.43.0 CVE-2025-6587 fixes documented by
[Docker](https://docs.docker.com/security/security-announcements/). No host upgrade,
restart, global change, or security-risk acceptance was performed. This is not a
complete container-image or host-security audit.

New deliverables: `supabase/config.toml` and
`docs/development/LOCAL_SUPABASE.md`. Updated this existing recovery report and
the seven existing documentation files: README, DONE, IMPLEMENTED, REMAINING,
ISSUES, IMPLEMENTATION_CHECKLIST, STRUCTURE. The inherited package changes remain
part of the full working diff, untouched in this resume. DONE history is preserved.
Evidence files include starting copies/diff/hashes, pinned CLI source excerpts,
sanitized start/stop logs, baseline/before-cycle/stopped/final inventories, SQL/HTTP
probe results, and raw/normalized comparison JSON in the temporary directory above.

The scoped local foundation is complete and verified. Broader Sprint 0,
dependency security, business authorization, and production readiness remain
incomplete. No files were staged, committed, or pushed; branch/HEAD are unchanged.


Final repository review: fresh `npm run format:check`, the new runbook's
Prettier check, and `git diff --check` all pass (exit 0). The first runbook
format check found layout differences; formatting was applied only to that new
file and its recheck passed. Git emits existing LF-to-CRLF conversion notices,
not whitespace failures. Local documentation links resolve. The scoped JWT,
private-key, Supabase-secret-key, and GitHub-token pattern scan reports zero
findings; this is not a full-history secret audit. `git check-ignore` confirms
.env.local, .env.production, CLI start-secrets, branches, and function env files
are excluded. No existing local environment file was changed. Package hashes
still match the preserved start copies. Lint/typecheck/test/build/install/audits
were not rerun because their inputs are unchanged; the earlier verified results
are explicitly reused. No runtime acceptance check failed or remains blocked.

Final status: nine modified tracked files (seven docs and the two inherited
package files); three untracked deliverables (this report, LOCAL_SUPABASE.md,
and supabase/config.toml). Empty index, unchanged main/65db96c. The two newly
created files and eight updated documentation files are this resume's changes;
package edits belong to inherited work. No staging, commit, push, reset, branch
switch, next-sprint task, or unrelated Docker mutation occurred.


## Final Sprint 0.2 checkpoint review (2026-10-09)

**Disposition:** Ready for checkpoint review of the narrow local foundation.
No unresolved checkpoint blocker was found. This does not clear the full
npm dependency graph, the shared Docker installation, or the broader Sprint 0
and production gates. No risk waiver is introduced.

Reviewed the actual contents of all nine modified tracked files and all three
untracked deliverables. Preserved their starting bytes, hashes, and tracked
binary diff outside Git in:

`C:/Users/USER/AppData/Local/Temp/maw3ady-checkpoint-review-20261009T153133Z`.

### Findings, ordered by severity

1. **P0, existing/open: ISS-017.** The saved complete full audit still fails
   with 7 high and 2 moderate affected package entries from 2 advisories. The
   saved production-only audit has zero findings. These results remain separate;
   no new audit, dependency update, arbitrary override, or risk waiver was made.
2. **P1, existing/open: ISS-018.** Docker Desktop security maintenance remains
   outstanding. Prior runtime success and loopback bindings do not resolve it.
   The shared engine and every unrelated project were left untouched.
3. **P2, existing/open: ISS-016.** A fresh offline `npm ls --all --json --offline`
   under Node 20.20.2/npm 10.9.2 exits 0 and reproduces the same seven extraneous
   entries (six top-level), with no missing/invalid packages. The optional/WASM
   classification is not a safety conclusion and the issue remains open.
4. **P2, corrected documentation:** ISS-002 still described local configuration
   as unverified. Its dated correction now distinguishes the verified local
   runtime from pending application database/reset and remote-provisioning work.
   Its broader resolution criteria are retained and the issue stays open.
5. **P2, corrected documentation:** The runbook now states that
   maw3ady-local-65db96c is fixed across future commits. Its suffix must never be
   regenerated from HEAD. Added read-only version guards and verified session-only
   selection of the existing Node/npm cache, so selecting Node alone cannot
   accidentally leave host npm 11 in use. Corrected REMAINING to distinguish
   installed test packages from their pending configuration/suites and record
   user review/authorization as the remaining checkpoint step.

### Dependency and runtime evidence reconciliation

The complete lock JSON was inspected semantically: 638 package entries; all 547
installed entries match their locked versions; root manifest/lock declarations
agree. Resolved package URLs use HTTPS registry.npmjs.org without embedded
credentials and all package entries have integrity metadata. This checks graph
consistency, not the security of every package's source or install script.
All 56 remediation version/location deltas match the recorded repair families;
the other two changed entries are root declarations and PostCSS's production
reachability metadata. The inherited 19 direct dependency additions remain
preparation, not implemented UI, auth, or test suites.

Both package hashes exactly match the final pre/post npm-ci artifact values
recorded above. The only override remains
`overrides["next@15.5.27"].postcss = "$postcss"`. Actual Node resolution
from Next returns the shared PostCSS 8.5.24, and the old nested 8.4.31 lock entry
is absent. The saved final install, build, native Sharp, and served CSS evidence
covers this resolved graph; the earlier failed/stale-resolution attempts remain
in the report. No dependency or application/check configuration changed here.

The Supabase config remains byte-identical, SHA-256
`81a0b93e9504cd2cd8217cea19701bd07bb19626deabd0b74732daf122576003`.
Its literal project ID, enabled/disabled services, empty migration/seed settings,
and ports match the runbook and saved snapshots. The supported dedicated bridge
option and --network-id start argument provide reproducible project-local
loopback publishing. Scoped stop preserves the named volume. The prior
before/stopped/after inventories, SQL/HTTP probes, and normalized comparison were
read and corroborate the report. No Docker probe or lifecycle command was run
in this review, and no current uptime assertion is added to that dated evidence.
Current filesystem inspection finds only config.toml plus ignored CLI branch
state and start-secret files; no application SQL or seed input exists. The
snippets directory is empty. Recovery copies remain outside the checkout.

The corrected runbook's version/cache commands were executed successfully and
return Node 20.20.2, npm 10.9.2, CLI 2.110.0. The first documentation-validation
attempt selected npm/bin/npm.cmd, whose relative paths expect a global layout;
it failed with MODULE_NOT_FOUND for nested npm-prefix.js/npm-cli.js. After
inspecting both launchers, the example was corrected to the generated
node_modules/.bin/npm.cmd shim and passed. No install or global setting change
was involved. The ordinary execution helper also still fails before process
creation; approved scoped commands were used, independently of Docker.

Passing install/lint/typecheck/unit-test/build/application-smoke and runtime
checks are reused for unchanged inputs. The review adds no executable feature
or fixture and does not rerun the stop/start cycle, reset, or remote operations.

### Proposed checkpoint

Proposed commit message:
`chore(dev): establish isolated local Supabase foundation`

Proposed summary: Preserve the Sprint 0.2 dependency preparation and compatible
Next.js/Vitest/transitive security repairs, including the scoped PostCSS fix.
Add SQL-free loopback Supabase configuration, the PowerShell lifecycle runbook,
and recovery/tracker evidence while retaining ISS-016/017/018 as open findings.

Complete proposed file list (no secrets, runtime state, or raw recovery copies):

| State | File | Purpose |
| --- | --- | --- |
| Modified | package.json | Inherited exact dependency pins and scoped PostCSS override |
| Modified | package-lock.json | Inherited verified npm v3 resolution |
| Modified | README.md | Current capability and workflow entry point |
| Modified | DONE.md | Append-only recovery and verification history |
| Modified | IMPLEMENTED.md | Verified capability snapshot and boundaries |
| Modified | REMAINING.md | Unfinished work and remaining authorization |
| Modified | ISSUES.md | Open security/inventory/host findings and resolved engine blocker |
| Modified | IMPLEMENTATION_CHECKLIST.md | Narrow completed checks; broader gates remain open |
| Modified | STRUCTURE.md | Actual repository layout |
| Untracked | docs/development/SPRINT_0_2_RECOVERY.md | Historical attempts, verification and checkpoint review |
| Untracked | docs/development/LOCAL_SUPABASE.md | Fixed project, ports, toolchain and scoped lifecycle commands |
| Untracked | supabase/config.toml | Minimal SQL-free local services configuration |

This review changes only ISSUES.md, REMAINING.md, the local runbook, and the
report, plus the appended DONE evidence. All other inherited files are preserved.
Nothing is staged, committed, pushed, reset, or switched to another branch.
No work from the next sprint was started.


Final checkpoint checks: runbook Prettier check passed; all seven PowerShell
blocks parsed with zero errors; the documented version/cache preflight passed.
All 12 proposed files passed whitespace and local file/anchor checks. The scoped
credential-pattern scan found no JWT, private key, Supabase secret key, or GitHub
token. This is not a full-history or source-code security audit. Every existing
CLI state/secret file is ignored, no sensitive path is already tracked, and
local environment examples remain placeholder-only. Recovery files are outside
the worktree. Package/config hash comparisons still pass. No application or
runtime evidence was invalidated, so no install, build, audit, Docker probe,
stop/start, or database reset was repeated.

Final Git state remains main / 65db96c783b041f263eb93fc18aae372bbe95151,
with nine modified tracked files, three untracked deliverables, and an empty
index. The checkpoint is proposed only; nothing was staged, committed or pushed.
