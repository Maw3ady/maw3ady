# Identity database slice

Verified on 2026-10-09 against a separate disposable Supabase target. This is
database permission evidence, not application signup, JWT, email verification,
MFA, session or PostgREST acceptance. No migration was applied to the persistent
`maw3ady-local-65db96c` project. Its configuration and data remain unchanged.

## Implemented contract

[Migration 20261009000001](../../supabase/migrations/20261009000001_identity_foundation.sql)
is one applied-once transaction: role/schema, enums, tables, constraints, RLS,
explicit privileges, functions and triggers become visible together. It adds only:

- `user_language`: `en`, `ar`, `fr`; `admin_role`: `owner`, `partner`, `employee`.
- `user_profiles`: Auth `user_id` primary key/cascading FK, required `full_name`,
  nullable `phone`/`avatar_url`, language default `en`, creation/update timestamps.
- `admin_users`: generated UUID primary key, unique required cascading Auth FK,
  required role, object-valued permissions default `{}`, active default `true`,
  creation timestamp and nullable creator FK to an admin row.
- Private `maw3ady_private` schema, three trigger functions and a restricted
  `maw3ady_profile_initializer` role. No public RPC, admin helper or seed.

| Actor                                               | Profiles                                                    | Admin users                  |
| --------------------------------------------------- | ----------------------------------------------------------- | ---------------------------- |
| Anonymous                                           | No access                                                   | No access                    |
| Authenticated, including unverified email           | Read own row; update only `full_name`, `preferred_language` | No access                    |
| Authenticated with active admin/AAL2 claim fixtures | Same limited own-profile contract                           | No access                    |
| Initializer non-login role                          | Insert only `user_id`, `full_name` through the Auth trigger | No access                    |
| Trusted database fixture/migration owner            | Setup/assertion administration only                         | Synthetic fixture setup only |

Own-row SELECT/UPDATE policies include UPDATE `WITH CHECK`; table-level UPDATE
is absent and column grants allow only the two named fields. Direct INSERT,
DELETE and protected-column changes fail. Missing identity and cross-user rows
are filtered, including zero-row UPDATE; that is distinguished from a permission
error. No service-role application grants are introduced. Minimal self access
grants no business capability; protected-feature verified email and admin MFA
remain later gates. Generated Insert/Update types describe schema shapes, not
permissions or an approved browser mutation API.

Names must contain 1–100 PostgreSQL characters after ordinary-space trimming,
with no POSIX control characters. Direct invalid updates fail a named CHECK.
The Auth trigger accepts only an object containing a string `full_name`, trims
it and applies the same bound; otherwise it uses `Maw3ady user`. Display text
remains untrusted and must be escaped by future UI. Identity comes solely from
`NEW.id`, independent of caller claims. No metadata supplies language, phone,
avatar, role, permissions, verification or admin membership.

Profile timestamps use database `statement_timestamp()`; creation time is
immutable on UPDATE. Admin creation time is also database controlled. The
initializer performs one plain INSERT with no swallowed errors or conflict
suppression: a failed profile insert rolls back the Auth insert. It never
creates an admin row. Phone/avatar editing and existing-user backfill are outside
this empty-database slice.

## Privilege evidence

The actual migration connection is `postgres`: LOGIN/CREATEROLE/BYPASSRLS,
but not superuser. Its inspected public-schema default table ACL grants
`TRUNCATE`, `REFERENCES`, `TRIGGER`, `MAINTAIN` to anon/authenticated/service_role.
The migration therefore revokes **all** grants on each new application object
before adding its allowlist; tests include those non-DML privileges. Existing
platform default ACLs are not rewritten. Creation scope is this explicit
migration, not a promise that future arbitrary DDL is safe.

Tables remain owned by the trusted migration role with RLS enabled. The
initializer owns only its SECURITY DEFINER function: NOLOGIN, NOINHERIT,
NOSUPERUSER, NOBYPASSRLS, no database/role creation, no replication. It is not a
table owner, so its two-column INSERT also requires its dedicated INSERT policy.
Its helpers use fixed empty `search_path` and qualified references. Timestamp
functions are SECURITY INVOKER. PUBLIC/client execution and private-schema
access are revoked; the Auth trigger is attached in the authorized migration.

Ownership transfer temporarily permits SET to the migration role and CREATE
on the private schema, then revokes both. Supabase/PostgreSQL retains an
automatic creator membership: `postgres`, granted by `supabase_admin`,
ADMIN=true, INHERIT=false, SET=false. Tests assert that exact edge, no parent
roles for the initializer, no SET/inherited access for postgres, and no membership
for ordinary API roles. This trusted role-administration ability is not client
execution. No provisioning command or admin recovery flow is supplied.

## Reproduce on a new disposable target

Use Windows PowerShell from the repository root and the toolchain preflight in
the [committed local runbook](LOCAL_SUPABASE.md#prerequisites-and-isolation).
Versions remain Node `20.20.2`, npm `10.9.2`, installed CLI `2.110.0` and `pg`
`8.22.0`. No dependency or lockfile changes are needed.

```powershell
# On this host, select the already validated cache for this process only.
$maw3adyToolchain = Join-Path $env:LOCALAPPDATA 'npm-cache\_npx\fcbd4c4b8f6a5cd3\node_modules'
$env:PATH = "$maw3adyToolchain\node\bin;$maw3adyToolchain\.bin;$env:PATH"
node --version
npm.cmd --version
.\node_modules\.bin\supabase.cmd --version
node .\scripts\test-identity-db.mjs all
if ($LASTEXITCODE -ne 0) { throw 'Inspect the sanitized run evidence before retrying.' }
node .\node_modules\prettier\bin\prettier.cjs --write types/database.types.ts
```

The [runner](../../scripts/test-identity-db.mjs) runs under the selected Node and
invokes the installed public Windows CLI executable from the pinned npm package;
it uses `desktop-linux` only in child processes. It removes inherited Supabase,
PostgreSQL and Docker overrides, verifies the local Linux named-pipe endpoint
and recorded daemon identity, and rejects dotenv/linked-project/unexpected SQL
inputs. The copied configuration and migration bytes must match the journal.
The current npm preflight resolves this host's sibling Node/npm cache layout;
another installation layout needs an explicit harness adaptation, not a version
upgrade. CLI help was inspected for `start`, `db reset`, `migration up`, `gen
types`, `stop`, `--workdir` and `--network-id`; no experimental command is used.

The runner captures sanitized inventories before mutation; generates a unique
`maw3ady-identity-<timestamp>-<random>` project; checks configured bindings,
listeners and bind availability; and reserves a free ten-port block in
55420–55589. Only a fresh ignored workdir is initialized. It copies the persistent
config, changes the test project/ports, enables Auth, disables Studio, and enables
migrations only after inspecting genuine platform roles/default ACLs. Seeds stay
disabled with empty paths; only the one allowlisted migration is copied.

A new labeled bridge uses Docker's supported
`com.docker.network.bridge.host_binding_ipv4=127.0.0.1` option. Actual published
bindings and Windows listeners must be loopback. Owned containers may attach only
to that bridge, mount only new labeled volumes or their own workdir, and may not
reuse any baseline resource. API/DB are published; Auth/PostgREST are internal.
Realtime, Storage, Studio, SMTP, Edge Runtime, Analytics and pooler are disabled.

Evidence stays in ignored `.supabase/identity-tests/<project>/`. CLI credential
output is suppressed/redacted; connection credentials remain in memory. The
runner does not accept an arbitrary database URL. It verifies protected manifest,
lockfile and persistent configuration bytes before lifecycle operations.

For bounded investigation use `prepare`, then `inspect <project>`,
`verify <project>`, `assert <project>` or `cleanup <project>`. `verify` reconstructs
**only the recorded disposable database**; `assert` requires the applied migration
copy to match and does not reset it. `compare <project>` compares saved inventories
without Docker calls. Future atomicity evidence reuse requires a matching SQL
hash; the original successful run predates that added guard and is retained as
historical evidence, not silently upgraded to a hashed result.

`all` attempts cleanup after completed preparation or assertion failures,
preserving the original error. Start/reset resource capture runs on completed
failure as well as success. A timed-out/terminated CLI records uncertain
completion and refuses further lifecycle operations: a descendant may still be
running, so inspection is required before any separately reviewed recovery.
It never silently clears this condition or adopts unknown resources. Cleanup
verifies recorded container IDs, volume creation
metadata, network ID/labels and attachments, uses project-scoped normal stop,
then removes only this disposable project's recorded volume/network. It never
uses `--no-backup`, `--all`, a shared-engine restart or WSL operations.

## Recorded acceptance and failures

Target: `maw3ady-identity-20261009165953-0d77a3`; API/DB
`127.0.0.1:55421/55422`. Genuine images: PostgreSQL `17.6.1.143` (SQL 17.6),
GoTrue `v2.193.0`, PostgREST `v14.15`, Kong `2.8.1`. Auth supplied 77 platform
migrations. No mock Auth schema was substituted. Commands below used the target's
separate `--workdir` and `--network-id` implicitly through the runner.

| Evidence                                              | Result                                                                                                        |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Inject failure immediately before migration COMMIT    | SQLSTATE `22012`; tables/private schema/initializer role rolled back                                          |
| `db reset --local --no-seed --yes`                    | Exit 0; fresh platform/schema reconstruction, only migration `20261009000001`                                 |
| `migration up --local`                                | Exit 0; `applied: []`; correct single migration-history row                                                   |
| `assert <project>`                                    | Exit 0; **14 grouped checks** in the [permission suite](../../tests/database/identity-permissions.mjs)        |
| `gen types --local --lang typescript --schema public` | Exit 0; [generated database types](../../types/database.types.ts), subsequently formatted                     |
| Scoped cleanup plus saved-inventory comparison        | All disposable containers, one recorded DB volume and dedicated network removed; original resources preserved |
| Fresh format, lint, typecheck, unit test, build       | Pass; one existing health test; credential-free Next.js build                                                 |

The permission groups cover exact tables/enums/functions/policies/columns,
constraints/defaults/nullability, trigger attachment/ownership/search paths,
effective field/table grants and role membership; malformed/hostile/Unicode name
metadata; exactly one profile/no admin; own-profile reads and allowed writes;
anonymous/cross-user/missing identity/protected-field/INSERT/DELETE/admin/AAL2
denials; timestamp control; FK/unique/type/check failures; failed initialization
rollback and Auth-delete cascades. Privileged fixture and ordinary assertion
connections are separate. Assertions verify current role and caller identity;
expected denials require `42501`, constraints require their exact SQLSTATE and
constraint/column where applicable, and filtered rows require zero rows. Synthetic
fixtures are removed. No real signup or admin provisioning is tested.

Failures are preserved rather than counted as passes:

1. The execution helper failed before launching ordinary commands; scoped approved
   execution completed the work without engine repair.
2. Initial harness checks confused blank configured HostIp with actual publishing,
   then referenced an undefined inspection directory. Corrected after read-only
   inspection; actual Docker bindings and Windows listeners were loopback.
3. At 17:07:28.028 UTC backend PID 526 terminated with signal 11 during the first
   atomicity-probe migration batch. The batch contained separate
   `grant maw3ady_profile_initializer to current_user with inherit false`,
   `grant ... with set true`, and `revoke ... from current_user` statements.
   The server logged the entire batch, not the exact crashing substatement.
   Node exited 1 with `Connection terminated unexpectedly`; PostgreSQL recovered
   at 17:07:29.055 UTC. No shared engine restart occurred. The final migration
   combines the intended grants using a safely quoted explicit role identifier.
   Fault rollback and fresh reconstruction then passed. This matches the symptom
   and workaround reported in [Supabase issue 2348](https://github.com/supabase/postgres/issues/2348)
   (a different image version); root-cause attribution and a platform fix are not
   established here. ISS-020 tracks the remaining platform maintenance gate.
4. Assertion development exposed `pg_policies.roles` as `name[]` and the automatic
   creator membership described above. Tests now cast roles to `text[]` and assert
   the actual restricted edge. The same applied SQL then passed all 14 groups.
5. Cleanup initially exited 1 **after disposal**: JSON ordering of mount lists
   differed, and the pre-existing restarting worker was briefly running with its
   network endpoint. The original comparison is retained. Offline comparison now
   normalizes ordering, records only that worker's running/restarting lifecycle
   and ephemeral endpoint changes, and requires all other metadata to match.

Reset output says `Seeding globals from roles.sql`: this is CLI-managed platform
role initialization, not an application seed. No repository `roles.sql`, seed,
additional schema input or business fixture migration was created.

Baseline `2026-10-09T17:00:04.107Z` and final `17:20:37.067Z`: **33 containers,
59 volumes, 9 networks**, same original IDs and stable metadata. ERP PostgreSQL
`ab09daed09a5` and Redis `3f50358252fa` retain healthy status, zero restarts,
start times, mounts, bindings and attachments. Persistent Maw3ady DB
`49e629be6d42`, Kong `a1071dcd1268`, REST `f948ddf0a76d`, pg_meta `4d558f2a525b`
and Studio `802ccbd5e334` retain IDs/start times/restart counts/resources.
Only image worker `8c4a31c83082` changes autonomously: restart count 438 to 540,
restarting to transient running, with its same-network endpoint appearing.
No unrelated resource was modified to obtain a match. Baseline configured
bindings/listeners were captured; the additional actual-published field was
introduced after baseline and is not claimed as retrospective evidence.

## Remaining gates and change boundary

Final checks: the repository's `npm.cmd run format:check`, `lint`, `typecheck`,
`test` and `build` all exit 0. Explicit Prettier checks cover both new `.mjs`
files, generated types and the two development reports. `git diff --check`,
12-file whitespace/credential-pattern checks, 38 local links, three anchors
and 12 secret/runtime ignore probes pass. Four synthetic offline inventory
mutations (stopped worker, changed ERP binding, volume identity, foreign network
attachment) are rejected; these are harness checks, not Docker mutations.
Final runner comparison/lint were repeated after its corrections; unchanged
SQL/application tests were not repeated without cause.

Verified migration SHA-256:
`3356bea92ede2117dd4e10e298f8db193ba6e6522f50f09493b16468cc18f082`.
Formatted generated-types SHA-256:
`106376bb57c895c93fbe8bda7ddaa0545d6ec3b007b53e222bae0c84e1d712c2`.

The requested identity/database contract passes on the disposable platform.
ISS-016/017/018 and the broader ISS-019 remain open; ISS-020 records the observed
platform crash. No dependency audit was rerun or security waiver introduced.
Real Auth/JWT/PostgREST, verified email, MFA, sessions, admin provisioning/recovery,
shops, tenant isolation, booking concurrency, billing, Storage, CI/staging and
deployment remain unimplemented/unverified. No integration/E2E npm alias exists;
the database suite is the explicit Node command above, not the health unit test.

Starting `main / 342e3fbf8c69d093bfc806b3279269027a53eb23` had six modified trackers
and untracked schema review. Their recovery copies/diff are ignored under
`.supabase/identity-20261009T185508/`; all inherited history is preserved. This
task adds the migration, runner, permission suite, generated types and this
runbook, then updates the six trackers and appends the review's identity status.
Application/dependency files, fixed configuration, committed recovery/local
runbook and historical references remain unchanged. Nothing staged, committed
or pushed.

## Bounded pre-commit review — 2026-10-09

Three independent streams reviewed SQL/privileges and ISS-020, assertion
reliability, and harness isolation. The starting state was the expected six
modified trackers, six untracked deliverables and empty index on `main / 342e3fb`.
Starting copies/diff are ignored under `.supabase/identity-precommit-20261009/`.
The earlier results above remain historical; final review evidence is separate.

Findings, in severity order:

- **P1, target isolation:** inherited `SUPABASE_*` variables could override the
  TOML configuration checked by the harness. The pinned CLI's
  [configuration loader](https://raw.githubusercontent.com/supabase/cli/v2.110.0/apps/cli-go/pkg/config/config.go)
  uses automatic environment overrides. The harness also needed explicit local
  endpoint/daemon checks and rejection of injected workdir inputs.
- **P1, acceptance reliability:** idle connection errors were merely logged,
  connection/query waits were unbounded, and historical result artifacts lacked
  final runner/assertion hashes. Those records could not by themselves establish
  acceptance of the final reviewed harness bytes.
- **P2, test and cleanup coverage:** negative transactions needed unchanged-state
  checks, including a mixed permitted/protected write and column REFERENCES;
  partial startup/reset failures needed a recorded ownership path to scoped
  cleanup. Cleanup must refuse unknown/foreign resources even after a failure.
- **P2, ISS-020 precision:** recovered original diagnostics identify the whole
  failed migration batch, not an individual GRANT/REVOKE statement. The migration
  comment and issue wording now state this limit. Executable SQL is unchanged.

The 14 groups are mapped below to assertions in
[identity-permissions.mjs](../../tests/database/identity-permissions.mjs).
Group count is not a coverage percentage or business-authentication claim.

| Group / source line | Assertions                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| 1 / 142             | Exact tables, RLS, enum values, constraints, private functions, owners/search paths; no public functions |
| 2 / 224             | Columns, types, nullability, defaults, enabled triggers                                                  |
| 3 / 317             | Policy predicates; initializer restrictions/memberships; helper execution and schema access              |
| 4 / 449             | Effective table and column privileges, including inherited/PUBLIC effects, MAINTAIN and REFERENCES       |
| 5 / 520             | Metadata validation/fallback, Unicode/hostile input, one profile/no admin, defaults                      |
| 6 / 604             | Missing caller yields zero rows/writes; unchanged tables                                                 |
| 7 / 621             | Anonymous SELECT/INSERT/UPDATE/DELETE require 42501; unchanged tables                                    |
| 8 / 648             | Cross-user filtering/unchanged state; own read/update positive controls; timestamps                      |
| 9 / 699             | Protected/mixed updates, direct INSERT/DELETE/helper calls require 42501; unchanged tables               |
| 10 / 748            | Ordinary/admin fixture with AAL2/spoofed claims remains denied admin access; unchanged tables            |
| 11 / 780            | Profile CHECK/null/type SQLSTATE and named constraint/column; unchanged state                            |
| 12 / 819            | PK/FK/unique/enum/null/object constraints; privileged timestamp probes                                   |
| 13 / 917            | Forced profile failure leaves neither Auth user nor profile                                              |
| 14 / 948            | Auth deletion cascades to profile/admin                                                                  |

`expectError` requires the exact SQLSTATE and applicable constraint/column;
syntax errors, missing objects and connection errors cannot satisfy a permission
denial. Each ordinary case asserts its effective role, no superuser/BYPASSRLS,
and caller identity; role/claim state is checked before and after each transaction.
Expected no-op negative transactions commit before complete-table snapshots are
compared through the separate fixture connection, so rollback cannot conceal an
unintended filtered write. Positive-update controls remain rolled back. Fixture
cleanup and connection-close failures propagate instead of becoming passes.

Corrections retain the SQL permission contract and all previous assertions.
The migration changed only its diagnostic comment. Harness changes remove
environment/URL overrides, bind the local engine/config/inputs, record ownership
after completed lifecycle failures, and fail closed if completion is uncertain.
The installed public CLI binary is invoked directly; no internal backend,
experimental command, dependency or version change was introduced. Database
connection/statement/query limits are 10/45/60 seconds (lock limit 5 seconds);
commands are bounded to 120 seconds, with start/reset allowed 600 seconds.
Idle database errors are latched and must fail final acceptance. Source hashes,
live migration history and raw/formatted type hashes bind the new evidence.

The first review rerun (`maw3ady-identity-20261009181748-c4dd17`) passed the
source-bound rollback probe and CLI reconstruction, then failed the ownership
capture: normal disposable reset recreated its DB volume under the same name.
The guard correctly refused unrecorded replacement cleanup. Read-only comparison
against the saved `reset-resources.json` verified only the new owned DB container
and volume creation timestamp; an explicit ignored recovery journal retained
old/new identities before scoped cleanup. The reset guard now permits that
timestamp-only transition solely during a recorded reset, requiring every other
volume property to match and retaining replacement history. Ordinary cleanup
cannot adopt replacements. No persistent or unrelated resource was changed.

That cleanup's comparison also caught the known image worker between restarts:
both snapshots showed `running`, restart count 888 to 911, with changed times and
ephemeral endpoint/MAC only. The original failure is retained. Comparison must
recognize this phase of the existing loop while rejecting stopped/dead states,
counter regression and all stable resource/other-attachment changes. These are
harness corrections, not a recurrence or resolution of ISS-020.

### Final review verification and checkpoint disposition

Final command: `node scripts/test-identity-db.mjs all` under Node `20.20.2`,
npm `10.9.2`, installed CLI `2.110.0`, with no dependency changes. New target
`maw3ady-identity-20261009182406-cba523` used loopback API/DB `55421/55422`, the
same genuine platform images and 77 Auth migrations. It completed **exit 0** at
`2026-10-09T18:27:05.743Z`: rollback SQLSTATE 22012, fresh seed-free reconstruction,
one tracked migration, empty subsequent apply, all 14 strengthened groups,
generated types, scoped cleanup and resource comparison passed. No crash was
deliberately reproduced. The completed artifact requires both verification and
cleanup success; failures cannot be labeled a completed run.

`migration-atomicity.json`, `verified.json` and `completed.json` bind these final
sources; `verified.json` also records raw/formatted type hashes. Current files
were independently compared to those values after cleanup:

| File                                                         | SHA-256                                                            |
| ------------------------------------------------------------ | ------------------------------------------------------------------ |
| `supabase/migrations/20261009000001_identity_foundation.sql` | `1495728cd28195f39a47eae7e1201ea4e3f78e506eab6940e03960a701544120` |
| `scripts/test-identity-db.mjs`                               | `babad2fa2a8cbaebd576ae4766b140b1477980d5c9f459b32d855c10f350140f` |
| `tests/database/identity-permissions.mjs`                    | `7e9e668a2d2b5b192f83d9a066ad3592c18d49600bc06e5e2bc30613a42ed4d1` |
| `types/database.types.ts` (formatted)                        | `106376bb57c895c93fbe8bda7ddaa0545d6ec3b007b53e222bae0c84e1d712c2` |

The raw type hash is
`0badad1dd9e32a5a897f4154566760dfb8be4080df9ee4c5609a5a08cb032fbc`.
Formatted types are byte-identical to the original verified output. The migration
diff against the original applied copy is diagnostic comments only; no grant,
policy, function body or assertion was weakened to obtain a pass.

New baseline `18:24:09.431Z` / after `18:27:05.698Z`: **33 to 33 containers,
59 to 59 volumes, nine to nine networks**, no unexplained differences. All
original ERP/MSP and persistent Maw3ady IDs, stable state, mounts, bindings,
attachments and volumes match. The same image worker was captured running between
restarts; its count increased 925 to 939, with only lifecycle/ephemeral endpoint
changes recorded. Both review targets were removed. No persistent project,
unrelated resource, engine setting or WSL configuration was modified.

The final offline guard selftest and affected formatting/lint checks pass.
Unchanged application files, dependency/configuration hashes and generated types
reuse the preceding passing typecheck, health test and build; those gates were
not rerun for this review. No install, audit, real signup/JWT/PostgREST/MFA test
or broader feature verification is claimed. Documentation whitespace, links and
scoped secret exclusions are checked separately before the final Git report.

**ISS-020 checkpoint impact:** no remaining failure affects this tested supported
path or its final source-bound evidence. The residual platform issue may remain
open for this local checkpoint because the old failing batch is not used, the
corrected path passes, and failures remain observable. Exact crashing substatement,
root cause and a maintained-image fix remain unproven; this is not a risk waiver
for broader rollout. ISS-016/017/018 and broader ISS-019 also remain open.

The proposed checkpoint includes exactly the following files. The review changes
the harness/tests, a migration comment, this report, the historical-snapshot note
in the schema review and relevant evidence entries. All other pending work is
preserved; generated types remain unchanged from the initial identity run.

| Git state | Proposed file                                                |
| --------- | ------------------------------------------------------------ |
| Modified  | `DONE.md`                                                    |
| Modified  | `IMPLEMENTATION_CHECKLIST.md`                                |
| Modified  | `IMPLEMENTED.md`                                             |
| Modified  | `ISSUES.md`                                                  |
| Modified  | `REMAINING.md`                                               |
| Modified  | `STRUCTURE.md`                                               |
| Untracked | `docs/development/IDENTITY_DATABASE.md`                      |
| Untracked | `docs/development/SCHEMA_SECURITY_REVIEW.md`                 |
| Untracked | `scripts/test-identity-db.mjs`                               |
| Untracked | `supabase/migrations/20261009000001_identity_foundation.sql` |
| Untracked | `tests/database/identity-permissions.mjs`                    |
| Untracked | `types/database.types.ts`                                    |

Proposed commit: `feat(db): establish identity foundation with isolated permission tests`.
Summary: preserve the schema/security review; add atomic restricted identity
objects, hardened profile initialization, isolated migration/permission acceptance
and generated types; retain broader security/authentication gates.

Ready for an explicitly authorized local checkpoint commit. No staging, commit,
push, branch change or next-feature work is part of this review.
