# Local email/password accounts

**Current direction (2026-11-12):** Normal development uses the existing hosted
backend; see [hosted configuration and evidence](HOSTED_SUPABASE.md). The local
procedures below are historical/isolated workflows, not prerequisites for hosted
development. Do not run their fixtures against the persistent hosted project.

This milestone adds the application boundary over the unchanged
[identity contract](IDENTITY_DATABASE.md). It does not create customer, shop or
admin membership. The persistent `maw3ady-local-65db96c` remains SQL-free with
Auth disabled; use the separate disposable preview below.

## Implemented boundary

- `/signup`, `/verify`, `/login`, `/forgot-password`, `/recover`,
  `/reset-password` and `/account` provide English forms, pending states,
  server validation, focused feedback and responsive layouts. Profile editing
  permits only `full_name` and `preferred_language`. Storing `ar` or `fr` does
  not activate a translated interface.
- Supabase calls run only on the server with the low-privilege application key.
  Request-scoped clients and provider `getUser()` validation protect account
  reads/mutations; confirmed email is required by this application. The database's
  narrower self-profile contract remains unchanged. No service-role client exists.
- Session and recovery cookies are HttpOnly, SameSite=Lax, host-only and Path=/.
  HTTPS configuration uses Secure and `__Host-` names. Secure is disabled only
  with explicit local mode and validated `http://127.0.0.1` test-range origins.
  Cookies are host-scoped, not port-isolated: these previews use fictional users
  and must not share their browser contexts with other local applications.
  Session-cookie persistence retains the pinned SSR SDK's 400-day maximum;
  provider token/session validity is separate. Pending-email/grant cookies expire
  after ten minutes and the CSRF cookie after one day. Production session
  duration and shared-state policies require separate acceptance.
- Node middleware validates/refreshes existing sessions and propagates refreshed
  cookies into both the request and response. Protected server code validates
  identity again. Auth pages use private/no-store responses and a nonce CSP;
  tokens never enter localStorage/sessionStorage, React props or a browser
  Supabase client; only HttpOnly cookies carry browser session material.
- Every state-changing action checks the exact configured Origin and a random
  HttpOnly double-submit CSRF cookie against its form field. Strict field
  allowlists, Zod validation and provider-derived user IDs enforce mutations.
  Allowed return paths are exactly `/account` and `/`; untrusted query credentials
  are discarded. Errors use fixed English messages, never raw provider output.
- Captured emails contain a six-digit confirmation/recovery code and one plain
  local application link. Users submit codes by POST; application redirects do
  not carry credentials. Confirmation revokes its transient session and requires
  explicit password login. This is email verification, not passwordless login.
- Password reset requires a provider-verified recovery session plus a signed,
  ten-minute, session/user-bound grant with a server-held one-use nonce. A query
  parameter, normal login or copied client state cannot create this grant. The
  nonce is consumed before password mutation; failed mutation requires a new
  recovery flow. Successful reset ends the recovery and current browser's normal
  refresh sessions and returns to password login.
- Current-session logout revokes normal and any recovery refresh session held
  by this browser, consumes its recovery grant and deletes authentication cookies.
  Other browsers are not deliberately signed out. Previously issued access JWTs
  can remain valid until expiry; this is not immediate universal token revocation.

Application limits are per hashed email/actor in one process: email signup/resend
and recovery each allow three attempts/hour with a 60-second cooldown, login
12/15 minutes, code verification six/10 minutes and profile writes 30/minute.
The bounded global ceiling is 500/15 minutes. These are local controls, not a
distributed abuse-prevention service. Restart discards rate state and invalidates
recovery grants. Production needs shared durable controls before deployment.

## Reproducible local preview and tests

Use Node `20.20.2`, npm `10.9.2`, installed Supabase CLI `2.110.0`, the verified
`desktop-linux` local Linux engine and installed Microsoft Edge. No new package
or browser download is required on the verified host. From repository root:

```powershell
node --version
npm.cmd --version
.\node_modules\.bin\supabase.cmd --version
npm.cmd run build
node scripts/test-identity-db.mjs selftest
node scripts/test-identity-db.mjs app-preview
```

If this host still selects Node 24/npm 11, first select its existing validated
toolchain for this PowerShell session, as in the [local runbook](LOCAL_SUPABASE.md):

```powershell
$maw3adyToolchain = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules'
$env:PATH = "$maw3adyToolchain\node\bin;$maw3adyToolchain\.bin;$env:PATH"
```

Rerun the version checks. Cache locations are machine-specific; do not fetch a
replacement toolchain implicitly if this path is unavailable.

Wait for the printed preview-ready URLs. Use the application URL and the owned
Mailpit HTTP URL to read fictional users' codes. Keep this foreground process
open. After readiness, Ctrl+C requests graceful owned cleanup. Alternatively,
from another PowerShell using the same Node toolchain:

```powershell
$maw3adyPreviewProject = 'replace-with-exact-project-id-printed-at-start'
node scripts/test-identity-db.mjs app-stop $maw3adyPreviewProject
```

The stop command verifies the process journal before signaling the owning
foreground harness. Do not kill an ambiguous process or use another project's
Supabase lifecycle commands. If completion is uncertain, the harness refuses
further cleanup and requires inspection of that exact journal.

If the controlling terminal is externally interrupted during a **pre-acceptance
reset**, `abort-interrupted <exact-project-id>` can abandon a qualifying journal.
It requires no app/API attempt, no explicit timed-out CLI flag, a reviewed runner
version, unchanged acceptance/configuration inputs, stable owned snapshots and
three process-quiescence probes. Only an exact journaled database replacement
may be adopted; other service IDs/images and network ownership must match.
Relevant unreadable or active processes block recovery. Unrelated Docker `stats`
readers are identified by an anchored read-only command and left untouched.
This path never establishes acceptance and does not resume an interrupted test.

Automated acceptance creates and cleans its own fresh target:

```powershell
node scripts/test-identity-db.mjs app-all
node scripts/test-identity-db.mjs all
```

`app-all` reconstructs the immutable identity migration, runs the 14 SQL groups
and the browser suite. `all` independently retains the original 14 SQL/10 API
regressions, including hostile metadata and PostgREST permissions. Run them
sequentially so each before/after inventory can attribute changes correctly.
The build must be newer than application inputs; the harness hashes and copies it
into the ignored owned work directory and launches a single loopback process.

Targets use `maw3ady-identity-<UTC timestamp>-<random suffix>` and a verified free
10-port block in `55420–55589`: API offset 1, PostgreSQL 2, Mailpit HTTP 4,
application 5. Only DB/Auth/Kong/PostgREST/Mailpit run. Studio, pg_meta, Realtime,
Storage, Analytics, Edge Runtime and pooler are disabled; SMTP/POP3 are not
published. A project-owned bridge's supported loopback-publishing option is
verified against actual bindings/listeners. Seeds remain disabled.

Disposable Auth requires confirmation, enables refresh rotation (10-second reuse
interval), six-digit codes expiring in 600 seconds and a 60-second recipient
email frequency. Automated JWT lifetime is 120 seconds to exercise genuine
refresh; manual preview uses 3600 seconds. Provider signup/login and verification
limits are 60, refresh 120. CLI `2.110.0` fixes built-in Mailpit's aggregate email
ceiling at **360000**, regardless of `auth.rate_limit.email_sent`; application
and recipient limits above remain enforced. No external SMTP credentials,
provider or relay are configured.

Subprocess configuration is sanitized. App credentials travel only through
parent/child IPC; no dotenv or inherited Supabase/app/proxy settings enter the
server. Ownership manifests, nonsecret source/build hashes, sanitized inventories
and screenshots live under ignored `.supabase/identity-tests/`. Harness evidence
never persists raw responses, passwords, tokens, mail content or process output.
Owned provider/mail services hold their normal disposable state until cleanup.
`.env.example` lists server-only placeholders; normal build/health require no credentials.

## Evidence and review

The narrow local account milestone is implemented and verified. The starting
checkout was clean with an empty index on
`main / 8e0ee12cb302335876304a84bd87e70079ddc449`. All changes belong to this task;
there was no inherited uncommitted diff. Branch/HEAD remain unchanged and the
index remains empty. No commit, push or remote operation occurred.

The first application target (`maw3ady-identity-20261009201316-0dbb66`) failed
before any service container/volume existed. Its custom SMTP configuration had
empty user/password fields, which the pinned CLI rejects. The sanitized observed
configuration error was `LegacyStatusConfigLoadError` /
`failed to read config: ProjectConfigParseError`. The correction uses built-in
local Mailpit and records its effective aggregate limit honestly. Owned network
cleanup passed; all original 33 containers, 59 volumes and nine networks remained,
with only pre-existing autonomous image-worker restart activity.

The second target (`maw3ady-identity-20261009201825-d7056a`) passed SQL acceptance
and the first five browser groups, then failed the anonymous account redirect
assertion. The test sampled `page.url()` immediately after a streamed response;
the existing loading boundary permits Next.js's delayed redirect. The correction
waits for the exact destination and its permitted form while asserting protected
forms remain absent. It does not count an error page or timeout as a denial, and
does not retrospectively pass the failed run. The owned app exited cleanly and
all disposable resources were removed; unrelated-resource differences were zero.

Target `maw3ady-identity-20261009202457-396180` then passed the original 12 browser
groups and 14 SQL groups with clean app shutdown and cleanup. This is historical
evidence: later review strengthened same-user logout/reset-POST assertions and
fixed the visible language selector; final acceptance must cover those changes.

The user interrupted the subsequent SQL/API run on
`maw3ady-identity-20261009202907-211dbd` during its journaled reset. The native
CLI/runner had exited but replacement resources were not yet recorded. This
attempt remains **aborted**, with no completed acceptance claim. The reviewed
recovery path first refused unrelated Docker stats readers, then an unstable
resource snapshot and a transient unreadable Docker process. It retained
sanitized diagnostics and never stopped those processes. The original unstable
snapshot was not retained, so its cause is unproven. A later saved pair matched
exactly. After qualifying process/resource checks passed, only the recorded
disposable resources were removed; all 33/59/9 originals were preserved. Original
and recovery runner hashes are separate in `interrupted-abort.json`.

After copied production builds existed, `eslint .` incorrectly included ignored
`.supabase/**` artifacts (1,300 errors / 13,794 warnings from generated code).
ESLint, TypeScript and Prettier now exclude that runtime directory, consistently
with Git. Source checks are retained. Fresh formatting/lint/typecheck, seven
unit tests and a credential-free build subsequently passed. A build whose command
was interrupted is not counted as a completed check.

Independent session review (by an agent who did not author the session code) and
coordinator review found these concrete issues; their final verification is
recorded with the completed run below:

- Provider transport/status-zero failures must not look like successful email
  delivery. Fixed classification has positive/negative unit controls.
- Logout must also revoke an in-progress recovery session and consume its grant;
  password reset must revoke the normal session in that browser before clearing
  it. Both boundaries now have real provider/session assertions.
- Native password/code fields must not reflect values into rendered attributes.
  They remain uncontrolled and clear on action completion.
- An early child-process spawn error needed an immediate listener before awaited
  ownership inspection. The corrected helper distinguishes confirmed no-PID
  failure from uncertain completion. A real missing-executable offline regression
  verifies `ENOENT`, no PID and closed handles; no resource mutation is involved.
- Review of captured UI found the saved language could display English after a
  native form reset. The first synthetic `onReset` correction still failed on
  `maw3ady-identity-20261009204757-aa9d93`; the strict browser check correctly
  rejected the mismatch and cleanup passed. Pinned React disables synthetic
  events during its commit-time native form reset, so the final correction uses
  a native profile-only reset listener with unmount cleanup. Password/code
  clearing is unchanged. Exact visible-value/reload assertions remain mandatory;
  database persistence alone is insufficient.
- Review identified missing reset POST replay and **same-user** independent
  session assertions. The strengthened final suite verifies both; GET guards
  and a different user's survival alone cannot prove those contracts.

## Versions and assertion scope

### Final commands and outcomes

- `npm.cmd run format:check`, scoped Prettier for components/scripts/browser
  tests, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run test` and
  `npm.cmd run build` pass. Vitest: two files, seven tests. The final build has
  all seven auth/account routes, public home and health; it used no environment
  file or database credentials. No framework/dependency upgrade was needed.
- `node scripts/test-identity-db.mjs selftest` passes environment, target,
  diagnostics, subprocess and interrupted-operation guards.
- `node scripts/test-identity-db.mjs all`: final target
  `maw3ady-identity-20261009204537-4c73ef`, 14 SQL / 10 API groups, 74 HTTP
  requests, rollback/reconstruction/tracking/type applicability and cleanup pass
  at `2026-10-09T20:47:55.594Z`.
- `node scripts/test-identity-db.mjs app-all`: final target
  `maw3ady-identity-20261009205421-ed78b5`, 14 SQL / all 12 strengthened browser
  groups pass at `20:58:34.617Z`; cleanup comparison completes at `20:58:59.639Z`.
  Owned app PID `20560` exits zero. Diagnostics: zero bytes, zero request-handler
  errors and no sensitive values found. Wide/narrow screenshots were inspected;
  the saved French preference now displays correctly, including after reload.
- `node scripts/test-identity-db.mjs app-preview`: target
  `maw3ady-identity-20261009205929-b342c1`, reconstruction/14 SQL groups and
  preview readiness pass. Login form, `/api/health` and Mailpit HTTP return 200;
  login is `private, no-store, max-age=0, must-revalidate`.
  `node scripts/test-identity-db.mjs app-stop maw3ady-identity-20261009205929-b342c1`
  verifies ownership, stops the app and completes cleanup at `21:02:50.991Z`.
  The guarded second-terminal command was exercised; Ctrl+C handling is documented
  from its implementation, not claimed as a separately tested terminal gesture.

Final review checks all 43 proposed files (18 modified tracked, 25 new), resolves
61 local Markdown links, and confirms all 46 runtime source hashes still match
both the final browser and preview evidence. `git diff --check` and new-file
whitespace checks pass; two pre-existing Markdown hard breaks in `DECISIONS.md`
are preserved. Scoped credential scanning finds only the existing connection
placeholder and an intentional invalid-URL fixture, neither a credential.
Secret/runtime/recovery paths are ignored and intended source files are not.
Dependencies, migration, generated types, original SQL/API suites and persistent
Supabase configuration have no diff. Formatting of the new report and added
components/harness/tests passes. Dependency audit findings are reused unchanged,
not reported as a newly clean audit. No required local milestone gate remains
blocked; the broader issues below stay open.

These runs used API `127.0.0.1:55421`, database `:55422`, mail `:55424` and
application `:55425`, with actual loopback listeners verified. Stopping a preview
removes its disposable accounts/database/mail. No preview is left running.

### Source and resource evidence

Final `application-results.json` binds **46 source/configuration files** to the
passing browser run. SHA256 of its lexicographically sorted JSON `sourceHashes`
mapping (no trailing newline):
`2df9eebfb3f22fb0d079faa05542e847d60ff9657cbdb5a5fd53661e4101e67f`.
The copied verified production build hash is
`0533fd34be2eae61596493ef9f43f23856cb0769b76a9640e1325bb1bb82252c`.

| Source                               | Final SHA256                                                       |
| ------------------------------------ | ------------------------------------------------------------------ |
| `scripts/test-identity-db.mjs`       | `4d144e43dcb0aab21b6c60a864e9a709fa017f5aea6d1d8802197ae5f8e3db3d` |
| `scripts/account-runtime.mjs`        | `1469f8a9899fa154e08761430930e2dd1e316a67815ad8a5f23db3cd2815281e` |
| `scripts/account-runtime-server.mjs` | `c91c45583908d9ef2d0839e753eade0c12795608104ad592469a69c9c2e0539c` |
| `tests/e2e/account.mjs`              | `2cf2cd41b0e68195c42921f0f5a9b89cc1ca91faf9b9bfbbcf953e7650c6330d` |
| `middleware.ts`                      | `849b116f331eeae243376f1acc0bba31c472085168bc6bfb6273ebf3746751ee` |
| `lib/auth/actions.ts`                | `ad15347b751c275ef98f5c85b6174b5dc3474fdaefaaff806daf58fbeffcceb8` |
| `lib/auth/server.ts`                 | `2919dbaf4bb2ce9cb1759cfe80285cc1477b9cf83e4f7aa0b12be94cdc877976` |
| `components/auth/account-forms.tsx`  | `69af63de57f8602fee2b6aac15b1852748ae2102b3b4323eb1a428fbc01c571b` |

Every target retains sanitized before/after inventories under its ignored run
directory. All eight comparisons have **zero unexplained differences** and
preserve the same original **33 containers / 59 volumes / nine networks**.
ERP PostgreSQL `ab09daed09a5`, Redis `3f50358252fa`, the persistent Maw3ady project
and all other running/stopped/created resources retain their recorded identities,
mounts, bindings and network configuration. No shared workload was repaired.
Only the known image worker's restart/state/ephemeral endpoint changes occur:

| Target suffix           | Disposition                                                         | Worker counter before → after |
| ----------------------- | ------------------------------------------------------------------- | ----------------------------- |
| `20261009201316-0dbb66` | SMTP configuration failed; owned network cleaned                    | 1481 → 1484                   |
| `20261009201825-d7056a` | Streamed-redirect assertion failed; cleaned                         | 1505 → 1524                   |
| `20261009202457-396180` | Earlier SQL/browser pass; superseded by strengthened final evidence | 1538 → 1553                   |
| `20261009202907-211dbd` | Interrupted reset; guarded abort/cleanup, no acceptance claim       | 1555 → 1627                   |
| `20261009204537-4c73ef` | Final SQL/API pass; cleaned                                         | 1631 → 1638                   |
| `20261009204757-aa9d93` | Visible-language assertion failed; cleaned                          | 1639 → 1651                   |
| `20261009205421-ed78b5` | Final SQL/browser pass; cleaned                                     | 1667 → 1684                   |
| `20261009205929-b342c1` | Manual preview launch/HTTP/guarded stop pass; cleaned               | 1686 → 1697                   |

No owned app process, container, volume or network remains. Ignored non-secret
journals, copied builds and screenshots are retained for review. No credentials,
runtime artifacts or recovery evidence copies enter the proposed Git changes.

Recorded toolchain: Node `20.20.2`, npm `10.9.2`, CLI `2.110.0`, Next `15.5.27`,
React `19.1.9`, `@supabase/ssr 0.12.0`, `@supabase/supabase-js 2.109.0`, Zod
`4.4.3` and Playwright `1.62.0`; real Microsoft Edge `155.0.4283.45`.
The existing application packages' manifests declare MIT; Playwright declares
Apache-2.0. No dependency was added, upgraded or reclassified; package/lock hashes
remain identical to HEAD. The historical dependency audit is reused, not rerun
or described as a clean full graph (ISS-016/017 remain open).

Genuine service images: Supabase PostgreSQL `17.6.1.143` (PostgreSQL 17.6),
Auth/GoTrue `v2.193.0`, PostgREST `v14.15`, Kong `2.8.1`, Mailpit `v1.30.2`.
The engine is `28.0.4`, Linux/amd64, on `desktop-linux`; the shared Desktop
maintenance finding (ISS-018) is unchanged. Image IDs, ownership and effective
Auth settings are retained in sanitized service inventories.

The twelve browser groups mean the following assertions, not twelve individual
requests. Any timeout, broken setup/transport, unexpected response or browser
error fails the run:

| Group | Assertions                                                                                                                                                                                          |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Wide/narrow signup, no horizontal overflow, keyboard labels, server validation and focused feedback                                                                                                 |
| 2     | Three real application signups, exactly one expected profile each, no automatic admin record or session for unconfirmed accounts                                                                    |
| 3     | Unconfirmed login denial and immediate signup/resend cooldown                                                                                                                                       |
| 4     | Captured local codes confirm two accounts; invalid/replayed confirmation rejected; genuine password sessions                                                                                        |
| 5     | Both permitted fields persist for two users, displayed language agrees before/after reload, other rows/protected fields unchanged, HttpOnly cookies/private cache/Web Storage checks                |
| 6     | Extra/protected/mixed fields, cross-user owner input, wrong/missing CSRF, wrong Origin and anonymous action denial with persisted-state checks                                                      |
| 7     | Invalid return paths, malformed session, and arbitrary recovery-query state fail closed at exact protected-page destinations                                                                        |
| 8     | Actual provider refresh rotates both tokens, increases JWT expiry, revokes prior refresh token and persists across reload                                                                           |
| 9     | Local logout clears cookies/provider session, refresh returns exact `400/refresh_token_not_found`; a separate session for the same user and a different user survive                                |
| 10    | Genuine recovery email/code, wrong-code denial, one-use reset, copied consumed grant and direct reset POST without/after authority denied; old/attacker password rejected and new password accepted |
| 11    | Logout with simultaneous ordinary/recovery sessions revokes both refresh sessions and consumes the recovery grant; copied grant cannot regain reset access                                          |
| 12    | Resend after cooldown delivers exactly a second local message, immediate repeat denied, final account/admin inventory and sensitive-output checks                                                   |

The unchanged 14 SQL and 10 API groups retain the
[identity report's detailed assertions](IDENTITY_DATABASE.md), including hostile
metadata, closed admin records, exact RLS/column/operation denials and migration
rollback/reconstruction/tracking. Generated types remain applicable because the
immutable migration hash and exact catalog assertions still match; no schema
change or type-generation claim is made.

## Remaining gates

Google OAuth, admin provisioning/MFA, browser behavior beyond the tested local
Edge flows, complete token lifecycle/race/reuse coverage, distributed rate/grant
storage, production email/delivery, business verified-email rules, tenant
authorization and production deployment remain unverified. No account deletion,
onboarding, booking, billing or Storage feature is added. ISS-016–020 remain open.
The limited database/profile and local account evidence does not close them.
The identity API report's valid-user-Bearer-without-application-key combination
is still untested; this application always supplies its low-privilege key.

## Guidance checked against pinned implementation

- [Supabase server-side advanced guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide):
  validated identity, refresh propagation and cache isolation. This milestone
  intentionally has no browser SDK, so its refresh cookies can remain HttpOnly.
- [Next.js 15 data security](https://nextjs.org/docs/15/app/guides/data-security):
  Server Actions are public boundaries requiring validation and authorization.
- [Next.js 15.5 release](https://nextjs.org/blog/next-15-5): stable Node middleware
  avoids the installed Supabase SDK's Edge `process.version` compatibility warning.
- [Pinned CLI configuration](https://github.com/supabase/cli/blob/v2.110.0/apps/cli-go/pkg/config/config.go)
  and [local service construction](https://github.com/supabase/cli/blob/v2.110.0/apps/cli-go/internal/start/start.go):
  SMTP validation, local mail routing and effective email limits.
