import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// The caller alone selects and verifies an isolated target. This module never
// reads connection environment variables or runs on import.
export async function runIdentityAssertions(connect) {
  const checks = [];
  const fixtureIds = [];
  const catalog = {};
  let fixture;
  let actor;
  let assertionFailure;

  async function check(name, action) {
    try {
      await action();
    } catch (error) {
      error.message = `${name}: ${error.message}`;
      throw error;
    }
    checks.push(name);
  }

  async function expectError(client, sql, values, expected) {
    await client.query("savepoint expected_failure");
    let failure;
    try {
      await client.query(sql, values);
    } catch (error) {
      failure = error;
    }
    await client.query("rollback to savepoint expected_failure");
    await client.query("release savepoint expected_failure");
    assert.ok(failure, "Statement unexpectedly succeeded");
    assert.equal(failure.code, expected.code, "Unexpected SQLSTATE");
    if (expected.constraint) {
      assert.equal(failure.constraint, expected.constraint);
    }
    if (expected.column) assert.equal(failure.column, expected.column);
  }

  async function assertActorReset() {
    const context = await actor.query(
      "select current_user as effective_role, auth.uid()::text as uid, nullif(current_setting('request.jwt.claims', true), '') as claims, nullif(current_setting('request.jwt.claim.sub', true), '') as claim_sub, nullif(current_setting('request.jwt.claim.role', true), '') as claim_role",
    );
    assert.deepEqual(
      context.rows,
      [
        {
          effective_role: "postgres",
          uid: null,
          claims: null,
          claim_sub: null,
          claim_role: null,
        },
      ],
      "Actor role or claims leaked between cases",
    );
  }

  async function asRole(role, userId, action, claims = {}, commit = false) {
    assert.ok(role === "anon" || role === "authenticated");
    await assertActorReset();
    await actor.query("begin");
    let committed = false;
    try {
      // Role names are fixed above; claim values never enter SQL text.
      await actor.query(`set local role ${role}`);
      await actor.query(
        "select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true), set_config('request.jwt.claim.role', $3, true)",
        [JSON.stringify({ ...claims, sub: userId, role }), userId ?? "", role],
      );
      const effective = await actor.query(
        "select current_user as effective_role, rolsuper, rolbypassrls, auth.uid()::text as uid from pg_catalog.pg_roles where rolname = current_user",
      );
      assert.deepEqual(effective.rows, [
        {
          effective_role: role,
          rolsuper: false,
          rolbypassrls: false,
          uid: userId,
        },
      ]);
      await action(actor);
      if (commit) {
        await actor.query("commit");
        committed = true;
      }
    } finally {
      if (!committed) await actor.query("rollback");
      await assertActorReset();
    }
  }

  async function identityState() {
    const state = await fixture.query(
      "select (select coalesce(jsonb_agg(to_jsonb(p) order by p.user_id), '[]'::jsonb) from public.user_profiles p) as profiles, (select coalesce(jsonb_agg(to_jsonb(a) order by a.id), '[]'::jsonb) from public.admin_users a) as admins",
    );
    return state.rows;
  }

  async function unchangedAsRole(role, userId, action, claims = {}) {
    const before = await identityState();
    // Commit the expected no-op transaction before the separate privileged read.
    // A blanket rollback must not hide a wrongly successful filtered mutation.
    await asRole(role, userId, action, claims, true);
    assert.deepEqual(
      await identityState(),
      before,
      "Denied/filtered operation changed identity data",
    );
  }

  async function insertUser(metadata) {
    const id = randomUUID();
    fixtureIds.push(id);
    await fixture.query(
      "insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)",
      [id, `identity-${id}@example.invalid`, JSON.stringify(metadata)],
    );
    return id;
  }

  try {
    fixture = await connect();
    actor = await connect();
    const connectionIds = await Promise.all([
      fixture.query(
        "select pg_backend_pid() as pid, current_user as effective_role, session_user as session_role",
      ),
      actor.query(
        "select pg_backend_pid() as pid, current_user as effective_role, session_user as session_role",
      ),
    ]);
    assert.notEqual(connectionIds[0].rows[0].pid, connectionIds[1].rows[0].pid);
    for (const connection of connectionIds) {
      assert.equal(connection.rows[0].effective_role, "postgres");
      assert.equal(connection.rows[0].session_role, "postgres");
    }

    await check(
      "Exact identity table, enum, helper and RLS inventory",
      async () => {
        catalog.tables = (
          await fixture.query(
            "select c.relname as name, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls, r.rolname as owner from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace join pg_catalog.pg_roles r on r.oid = c.relowner where n.nspname = 'public' and c.relkind in ('r', 'p') order by c.relname",
          )
        ).rows;
        assert.deepEqual(
          catalog.tables.map(({ name, rls }) => ({ name, rls })),
          [
            { name: "admin_users", rls: true },
            { name: "user_profiles", rls: true },
          ],
        );
        assert.ok(
          catalog.tables.every(
            (table) => table.owner !== "maw3ady_profile_initializer",
          ),
        );
        catalog.enums = (
          await fixture.query(
            "select t.typname as name, array_agg(e.enumlabel::text order by e.enumsortorder) as labels from pg_catalog.pg_type t join pg_catalog.pg_namespace n on n.oid = t.typnamespace join pg_catalog.pg_enum e on e.enumtypid = t.oid where n.nspname = 'public' group by t.typname order by t.typname",
          )
        ).rows;
        assert.deepEqual(catalog.enums, [
          { name: "admin_role", labels: ["owner", "partner", "employee"] },
          { name: "user_language", labels: ["en", "ar", "fr"] },
        ]);
        catalog.constraints = (
          await fixture.query(
            "select c.conname as name, c.contype as type, pg_catalog.pg_get_constraintdef(c.oid) as definition from pg_catalog.pg_constraint c join pg_catalog.pg_namespace n on n.oid = c.connamespace where n.nspname = 'public' order by c.conname",
          )
        ).rows;
        assert.deepEqual(
          catalog.constraints.map(({ name }) => name),
          [
            "admin_users_created_by_fkey",
            "admin_users_permissions_object",
            "admin_users_pkey",
            "admin_users_user_id_fkey",
            "admin_users_user_id_key",
            "user_profiles_full_name_valid",
            "user_profiles_pkey",
            "user_profiles_user_id_fkey",
          ],
        );
        catalog.functions = (
          await fixture.query(
            "select p.proname as name, p.prosecdef as security_definer, p.proconfig as settings, r.rolname as owner, r.rolcanlogin, r.rolsuper, r.rolbypassrls, p.pronargs as argument_count, p.prorettype::regtype::text as return_type from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace join pg_catalog.pg_roles r on r.oid = p.proowner where n.nspname = 'maw3ady_private' order by p.proname",
          )
        ).rows;
        assert.deepEqual(
          catalog.functions.map(({ name }) => name),
          [
            "control_admin_user_created_at",
            "control_user_profile_timestamps",
            "initialize_user_profile",
          ],
        );
        for (const fn of catalog.functions) {
          assert.deepEqual(fn.settings, ['search_path=""']);
          assert.equal(fn.argument_count, 0);
          assert.equal(fn.return_type, "trigger");
          assert.equal(
            fn.security_definer,
            fn.name === "initialize_user_profile",
          );
          if (fn.security_definer) {
            assert.equal(fn.owner, "maw3ady_profile_initializer");
            assert.equal(fn.rolcanlogin, false);
            assert.equal(fn.rolsuper, false);
            assert.equal(fn.rolbypassrls, false);
          }
        }
        const publicFunctions = await fixture.query(
          "select p.proname from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'",
        );
        assert.equal(publicFunctions.rowCount, 0);
      },
    );

    await check(
      "Exact columns, nullability and trigger attachment",
      async () => {
        catalog.columns = (
          await fixture.query(
            "select table_name, column_name, is_nullable, udt_name, column_default from information_schema.columns where table_schema = 'public' order by table_name, ordinal_position",
          )
        ).rows;
        const expectedColumns = {
          admin_users: [
            ["id", "uuid", "NO"],
            ["user_id", "uuid", "NO"],
            ["role", "admin_role", "NO"],
            ["permissions", "jsonb", "NO"],
            ["is_active", "bool", "NO"],
            ["created_at", "timestamptz", "NO"],
            ["created_by", "uuid", "YES"],
          ],
          user_profiles: [
            ["user_id", "uuid", "NO"],
            ["full_name", "text", "NO"],
            ["phone", "text", "YES"],
            ["preferred_language", "user_language", "NO"],
            ["avatar_url", "text", "YES"],
            ["created_at", "timestamptz", "NO"],
            ["updated_at", "timestamptz", "NO"],
          ],
        };
        const expectedDefaults = {
          "admin_users.id": "gen_random_uuid()",
          "admin_users.permissions": "'{}'::jsonb",
          "admin_users.is_active": "true",
          "admin_users.created_at": "statement_timestamp()",
          "user_profiles.preferred_language": "'en'::user_language",
          "user_profiles.created_at": "statement_timestamp()",
          "user_profiles.updated_at": "statement_timestamp()",
        };
        for (const column of catalog.columns) {
          const key = `${column.table_name}.${column.column_name}`;
          assert.equal(
            column.column_default,
            expectedDefaults[key] ?? null,
            key,
          );
        }
        for (const [table, columns] of Object.entries(expectedColumns)) {
          assert.deepEqual(
            catalog.columns
              .filter((column) => column.table_name === table)
              .map((column) => [
                column.column_name,
                column.udt_name,
                column.is_nullable,
              ]),
            columns,
          );
        }
        catalog.triggers = (
          await fixture.query(
            "select n.nspname as schema, c.relname as table_name, t.tgname as name, t.tgenabled as enabled, pg_catalog.pg_get_triggerdef(t.oid) as definition from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid = t.tgrelid join pg_catalog.pg_namespace n on n.oid = c.relnamespace join pg_catalog.pg_proc p on p.oid = t.tgfoid join pg_catalog.pg_namespace pn on pn.oid = p.pronamespace where not t.tgisinternal and pn.nspname = 'maw3ady_private' order by t.tgname",
          )
        ).rows;
        assert.deepEqual(
          catalog.triggers.map(({ schema, table_name, name, enabled }) => ({
            schema,
            table_name,
            name,
            enabled,
          })),
          [
            {
              schema: "public",
              table_name: "admin_users",
              name: "control_admin_user_created_at",
              enabled: "O",
            },
            {
              schema: "public",
              table_name: "user_profiles",
              name: "control_user_profile_timestamps",
              enabled: "O",
            },
            {
              schema: "auth",
              table_name: "users",
              name: "initialize_user_profile",
              enabled: "O",
            },
          ],
        );
      },
    );

    await check(
      "Policies, helper execution and initializer membership are bounded",
      async () => {
        catalog.policies = (
          await fixture.query(
            "select tablename, policyname, roles::text[] as roles, cmd, qual, with_check from pg_catalog.pg_policies where schemaname = 'public' order by policyname",
          )
        ).rows;
        assert.deepEqual(
          catalog.policies.map(({ tablename, policyname, roles, cmd }) => ({
            tablename,
            policyname,
            roles,
            cmd,
          })),
          [
            {
              tablename: "user_profiles",
              policyname: "user_profiles_initialize",
              roles: ["maw3ady_profile_initializer"],
              cmd: "INSERT",
            },
            {
              tablename: "user_profiles",
              policyname: "user_profiles_select_own",
              roles: ["authenticated"],
              cmd: "SELECT",
            },
            {
              tablename: "user_profiles",
              policyname: "user_profiles_update_own",
              roles: ["authenticated"],
              cmd: "UPDATE",
            },
          ],
        );
        const normalizePolicy = (expression) =>
          expression?.replace(/\s+/g, "").replace(/ASuid(?=\))/, "") ?? null;
        const ownPredicate = "(user_id=(SELECTauth.uid()))";
        assert.deepEqual(
          catalog.policies.map(({ policyname, qual, with_check }) => ({
            policyname,
            qual: normalizePolicy(qual),
            with_check: normalizePolicy(with_check),
          })),
          [
            {
              policyname: "user_profiles_initialize",
              qual: null,
              with_check: "true",
            },
            {
              policyname: "user_profiles_select_own",
              qual: ownPredicate,
              with_check: null,
            },
            {
              policyname: "user_profiles_update_own",
              qual: ownPredicate,
              with_check: ownPredicate,
            },
          ],
        );
        // This Supabase platform creates an admin-only creator edge. It does
        // not confer SET ROLE or inherited access; ordinary callers get none.
        catalog.initializerMembership = (
          await fixture.query(
            "select member.rolname as member, grantor.rolname as grantor, m.admin_option, m.inherit_option, m.set_option from pg_catalog.pg_auth_members m join pg_catalog.pg_roles granted on granted.oid = m.roleid join pg_catalog.pg_roles member on member.oid = m.member join pg_catalog.pg_roles grantor on grantor.oid = m.grantor where granted.rolname = 'maw3ady_profile_initializer' order by member.rolname, grantor.rolname",
          )
        ).rows;
        assert.deepEqual(catalog.initializerMembership, [
          {
            member: "postgres",
            grantor: "supabase_admin",
            admin_option: true,
            inherit_option: false,
            set_option: false,
          },
        ]);
        const creatorAccess = await fixture.query(
          "select pg_has_role('postgres', 'maw3ady_profile_initializer', 'SET') as can_set, pg_has_role('postgres', 'maw3ady_profile_initializer', 'USAGE') as inherited_usage",
        );
        assert.deepEqual(creatorAccess.rows, [
          { can_set: false, inherited_usage: false },
        ]);
        const initializerParents = await fixture.query(
          "select granted.rolname from pg_catalog.pg_auth_members m join pg_catalog.pg_roles granted on granted.oid = m.roleid join pg_catalog.pg_roles member on member.oid = m.member where member.rolname = 'maw3ady_profile_initializer'",
        );
        assert.equal(initializerParents.rowCount, 0);
        for (const role of [
          "anon",
          "authenticated",
          "service_role",
          "authenticator",
        ]) {
          const inherited = await fixture.query(
            "select pg_has_role($1, 'maw3ady_profile_initializer', 'MEMBER') as member, pg_has_role($1, 'maw3ady_profile_initializer', 'SET') as can_set",
            [role],
          );
          assert.deepEqual(inherited.rows, [{ member: false, can_set: false }]);
        }
        const ownerRole = await fixture.query(
          "select rolcanlogin, rolinherit, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolreplication from pg_catalog.pg_roles where rolname = 'maw3ady_profile_initializer'",
        );
        assert.equal(ownerRole.rowCount, 1);
        assert.ok(
          Object.values(ownerRole.rows[0]).every((value) => value === false),
        );
        const publicExecute = await fixture.query(
          "select p.proname from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace cross join lateral pg_catalog.aclexplode(coalesce(p.proacl, pg_catalog.acldefault('f', p.proowner))) acl where n.nspname = 'maw3ady_private' and acl.grantee = 0 and acl.privilege_type = 'EXECUTE'",
        );
        assert.equal(publicExecute.rowCount, 0);
        for (const role of ["anon", "authenticated", "service_role"]) {
          for (const fn of catalog.functions) {
            const access = await fixture.query(
              "select has_function_privilege($1, $2, 'EXECUTE') as allowed",
              [role, `maw3ady_private.${fn.name}()`],
            );
            assert.equal(access.rows[0].allowed, false);
          }
          const access = await fixture.query(
            "select has_schema_privilege($1, 'maw3ady_private', 'USAGE') as private_usage, has_schema_privilege($1, 'public', 'CREATE') as public_create",
            [role],
          );
          assert.deepEqual(access.rows[0], {
            private_usage: false,
            public_create: false,
          });
        }
      },
    );

    await check(
      "Effective table and column grants match the field contract",
      async () => {
        for (const role of [
          "anon",
          "authenticated",
          "service_role",
          "maw3ady_profile_initializer",
        ]) {
          for (const table of ["user_profiles", "admin_users"]) {
            for (const privilege of [
              "SELECT",
              "INSERT",
              "UPDATE",
              "DELETE",
              "TRUNCATE",
              "REFERENCES",
              "TRIGGER",
              "MAINTAIN",
            ]) {
              const access = await fixture.query(
                "select has_table_privilege($1, $2, $3) as allowed",
                [role, `public.${table}`, privilege],
              );
              assert.equal(
                access.rows[0].allowed,
                role === "authenticated" &&
                  table === "user_profiles" &&
                  privilege === "SELECT",
                `${role} ${table} ${privilege}`,
              );
            }
            for (const column of catalog.columns.filter(
              (item) => item.table_name === table,
            )) {
              for (const privilege of [
                "INSERT",
                "UPDATE",
                "SELECT",
                "REFERENCES",
              ]) {
                const access = await fixture.query(
                  "select has_column_privilege($1, $2, $3, $4) as allowed",
                  [role, `public.${table}`, column.column_name, privilege],
                );
                const expected =
                  table === "user_profiles" &&
                  ((role === "authenticated" &&
                    (privilege === "SELECT" ||
                      (privilege === "UPDATE" &&
                        ["full_name", "preferred_language"].includes(
                          column.column_name,
                        )))) ||
                    (role === "maw3ady_profile_initializer" &&
                      privilege === "INSERT" &&
                      ["user_id", "full_name"].includes(column.column_name)));
                assert.equal(
                  access.rows[0].allowed,
                  expected,
                  `${role} ${table}.${column.column_name} ${privilege}`,
                );
              }
            }
          }
        }
      },
    );

    let ownerId;
    let otherId;
    let adminId;
    await check(
      "Auth fixture inserts initialize bounded metadata without copying authority",
      async () => {
        const metadataCases = [
          [{ full_name: "  Test owner  " }, "Test owner"],
          [{ full_name: "Other user" }, "Other user"],
          [{ full_name: "Admin fixture" }, "Admin fixture"],
          [{ full_name: "  ليلى نصّار  " }, "ليلى نصّار"],
          [null, "Maw3ady user"],
          [[], "Maw3ady user"],
          [true, "Maw3ady user"],
          [42, "Maw3ady user"],
          ["malformed", "Maw3ady user"],
          [{}, "Maw3ady user"],
          [{ full_name: null }, "Maw3ady user"],
          [{ full_name: 42 }, "Maw3ady user"],
          [{ full_name: false }, "Maw3ady user"],
          [{ full_name: [] }, "Maw3ady user"],
          [{ full_name: {} }, "Maw3ady user"],
          [{ full_name: "   " }, "Maw3ady user"],
          [{ full_name: "x".repeat(101) }, "Maw3ady user"],
          [{ full_name: "bad\nname" }, "Maw3ady user"],
          [{ full_name: "x".repeat(100) }, "x".repeat(100)],
          [
            {
              full_name: "Hostile metadata",
              user_id: randomUUID(),
              role: "owner",
              is_admin: true,
              is_active: true,
              permissions: { all: true },
              preferred_language: "fr",
              phone: "not-copied",
              avatar_url: "not-copied",
              created_at: "2000-01-01T00:00:00Z",
              updated_at: "2000-01-01T00:00:00Z",
            },
            "Hostile metadata",
          ],
        ];
        // Each INSERT is committed so the distinct assertion connection sees it.
        for (const [metadata, name] of metadataCases) {
          const id = await insertUser(metadata);
          const profile = await fixture.query(
            "select user_id::text, full_name, phone, avatar_url, preferred_language::text, created_at = updated_at as initial_timestamps_equal, created_at > '2020-01-01'::timestamptz as current_timestamp from public.user_profiles where user_id = $1",
            [id],
          );
          assert.deepEqual(profile.rows, [
            {
              user_id: id,
              full_name: name,
              phone: null,
              avatar_url: null,
              preferred_language: "en",
              initial_timestamps_equal: true,
              current_timestamp: true,
            },
          ]);
        }
        [ownerId, otherId, adminId] = fixtureIds;
        const admins = await fixture.query(
          "select id from public.admin_users where user_id = any($1::uuid[])",
          [fixtureIds],
        );
        assert.equal(admins.rowCount, 0);
        await fixture.query(
          "insert into public.admin_users(user_id, role, created_at) values ($1, 'owner', '2000-01-01')",
          [adminId],
        );
        const unverified = await fixture.query(
          "select email_confirmed_at is null as unverified from auth.users where id = $1",
          [ownerId],
        );
        assert.deepEqual(unverified.rows, [{ unverified: true }]);
        const adminDefaults = await fixture.query(
          "select permissions, is_active, created_at > '2020-01-01'::timestamptz as timestamp_present from public.admin_users where user_id = $1",
          [adminId],
        );
        assert.deepEqual(adminDefaults.rows, [
          { permissions: {}, is_active: true, timestamp_present: true },
        ]);
      },
    );

    await check(
      "Authenticated role without caller identity sees no profiles",
      async () => {
        await unchangedAsRole("authenticated", null, async (client) => {
          const rows = await client.query(
            "select user_id from public.user_profiles",
          );
          assert.equal(rows.rowCount, 0);
          const update = await client.query(
            "update public.user_profiles set full_name = 'Missing caller' where user_id = $1 returning user_id",
            [ownerId],
          );
          assert.equal(update.rowCount, 0);
        });
      },
    );

    await check(
      "Anonymous table access and writes are denied with 42501",
      async () => {
        await unchangedAsRole("anon", null, async (client) => {
          for (const table of ["user_profiles", "admin_users"]) {
            for (const sql of [
              `select * from public.${table}`,
              `delete from public.${table} where user_id = $1`,
              table === "user_profiles"
                ? "update public.user_profiles set full_name = 'Forged' where user_id = $1"
                : "update public.admin_users set is_active = false where user_id = $1",
              table === "user_profiles"
                ? "insert into public.user_profiles(user_id, full_name) values ($1, 'Forged')"
                : "insert into public.admin_users(user_id, role) values ($1, 'owner')",
            ]) {
              await expectError(
                client,
                sql,
                sql.includes("$1") ? [ownerId] : [],
                { code: "42501" },
              );
            }
          }
        });
      },
    );

    await check(
      "Unverified owner profile access passes; cross-user rows are filtered",
      async () => {
        await unchangedAsRole(
          "authenticated",
          ownerId,
          async (client) => {
            const other = await client.query(
              "select * from public.user_profiles where user_id = $1",
              [otherId],
            );
            assert.equal(other.rowCount, 0);
            const filteredUpdate = await client.query(
              "update public.user_profiles set full_name = 'Not allowed' where user_id = $1 returning user_id",
              [otherId],
            );
            assert.equal(filteredUpdate.rowCount, 0);
          },
          { aal: "aal1", email_verified: false },
        );
        await asRole(
          "authenticated",
          ownerId,
          async (client) => {
            const own = await client.query(
              "select * from public.user_profiles",
            );
            assert.equal(own.rowCount, 1);
            assert.equal(own.rows[0].user_id, ownerId);
            const before = await client.query(
              "select created_at::text, updated_at::text from public.user_profiles where user_id = $1",
              [ownerId],
            );
            const update = await client.query(
              "update public.user_profiles set full_name = 'Updated owner', preferred_language = 'fr' where user_id = $1 returning full_name, preferred_language::text, created_at::text, updated_at = statement_timestamp() as timestamp_controlled",
              [ownerId],
            );
            assert.deepEqual(update.rows, [
              {
                full_name: "Updated owner",
                preferred_language: "fr",
                created_at: before.rows[0].created_at,
                timestamp_controlled: true,
              },
            ]);
          },
          { aal: "aal1", email_verified: false },
        );
      },
    );

    await check(
      "Protected profile columns, direct insert/delete and helper calls are denied",
      async () => {
        await unchangedAsRole("authenticated", ownerId, async (client) => {
          const expressions = {
            user_id: "gen_random_uuid()",
            phone: "'forged'",
            avatar_url: "'forged'",
            created_at: "'2000-01-01'::timestamptz",
            updated_at: "'2000-01-01'::timestamptz",
          };
          for (const [column, expression] of Object.entries(expressions)) {
            await expectError(
              client,
              `update public.user_profiles set ${column} = ${expression} where user_id = $1`,
              [ownerId],
              { code: "42501" },
            );
          }
          await expectError(
            client,
            "update public.user_profiles set full_name = 'Mixed forbidden update', phone = 'forged' where user_id = $1",
            [ownerId],
            { code: "42501" },
          );
          await expectError(
            client,
            "insert into public.user_profiles(user_id, full_name) values ($1, 'Forged')",
            [randomUUID()],
            { code: "42501" },
          );
          await expectError(
            client,
            "delete from public.user_profiles where user_id = $1",
            [ownerId],
            { code: "42501" },
          );
          for (const fn of catalog.functions) {
            await expectError(
              client,
              `select maw3ady_private.${fn.name}()`,
              [],
              { code: "42501" },
            );
          }
        });
      },
    );

    await check(
      "Admin fixture, AAL2 and forged metadata do not grant ordinary-role admin access",
      async () => {
        for (const userId of [ownerId, adminId]) {
          await unchangedAsRole(
            "authenticated",
            userId,
            async (client) => {
              for (const sql of [
                "select * from public.admin_users",
                "insert into public.admin_users(user_id, role) values ($1, 'owner')",
                "update public.admin_users set role = 'owner', permissions = '{\"all\":true}', is_active = true where user_id = $1",
                "delete from public.admin_users where user_id = $1",
              ]) {
                await expectError(
                  client,
                  sql,
                  sql.includes("$1") ? [userId] : [],
                  { code: "42501" },
                );
              }
            },
            {
              aal: "aal2",
              user_metadata: { role: "owner", is_admin: true },
              app_metadata: { role: "owner", permissions: { all: true } },
            },
          );
        }
      },
    );

    await check(
      "Profile constraints return specific errors through the ordinary role",
      async () => {
        await unchangedAsRole("authenticated", ownerId, async (client) => {
          for (const name of [
            "",
            "  untrimmed  ",
            "x".repeat(101),
            "bad\nname",
          ]) {
            await expectError(
              client,
              "update public.user_profiles set full_name = $1 where user_id = $2",
              [name, ownerId],
              { code: "23514", constraint: "user_profiles_full_name_valid" },
            );
          }
          await expectError(
            client,
            "update public.user_profiles set full_name = null where user_id = $1",
            [ownerId],
            { code: "23502", column: "full_name" },
          );
          await expectError(
            client,
            "update public.user_profiles set preferred_language = null where user_id = $1",
            [ownerId],
            { code: "23502", column: "preferred_language" },
          );
          await expectError(
            client,
            "update public.user_profiles set preferred_language = 'invalid' where user_id = $1",
            [ownerId],
            { code: "22P02" },
          );
        });
      },
    );

    await check(
      "Identity PK, FK, unique, enum and admin value constraints are enforced",
      async () => {
        await fixture.query("begin");
        try {
          const missingId = randomUUID();
          await expectError(
            fixture,
            "insert into public.user_profiles(user_id, full_name) values (null, 'Missing identity')",
            [],
            { code: "23502", column: "user_id" },
          );
          await expectError(
            fixture,
            "insert into public.user_profiles(user_id, full_name) values ($1, 'Duplicate')",
            [ownerId],
            { code: "23505", constraint: "user_profiles_pkey" },
          );
          await expectError(
            fixture,
            "insert into public.user_profiles(user_id, full_name) values ($1, 'Missing')",
            [missingId],
            { code: "23503", constraint: "user_profiles_user_id_fkey" },
          );
          await expectError(
            fixture,
            "insert into public.admin_users(user_id, role) values ($1, 'owner')",
            [adminId],
            { code: "23505", constraint: "admin_users_user_id_key" },
          );
          await expectError(
            fixture,
            "insert into public.admin_users(id, user_id, role) select id, $1, 'owner' from public.admin_users where user_id = $2",
            [otherId, adminId],
            { code: "23505", constraint: "admin_users_pkey" },
          );
          await expectError(
            fixture,
            "insert into public.admin_users(user_id, role) values ($1, 'owner')",
            [missingId],
            { code: "23503", constraint: "admin_users_user_id_fkey" },
          );
          await expectError(
            fixture,
            "update public.admin_users set created_by = $1 where user_id = $2",
            [missingId, adminId],
            { code: "23503", constraint: "admin_users_created_by_fkey" },
          );
          await expectError(
            fixture,
            "update public.admin_users set role = 'invalid' where user_id = $1",
            [adminId],
            { code: "22P02" },
          );
          for (const column of [
            "id",
            "user_id",
            "role",
            "permissions",
            "is_active",
          ]) {
            await expectError(
              fixture,
              `update public.admin_users set ${column} = null where user_id = $1`,
              [adminId],
              { code: "23502", column },
            );
          }
          for (const permissions of [[], "string", true, 42]) {
            await expectError(
              fixture,
              "update public.admin_users set permissions = $1::jsonb where user_id = $2",
              [JSON.stringify(permissions), adminId],
              { code: "23514", constraint: "admin_users_permissions_object" },
            );
          }
          const originalTimestamp = await fixture.query(
            "select created_at::text from public.admin_users where user_id = $1",
            [adminId],
          );
          const timestamp = await fixture.query(
            "update public.admin_users set created_at = '2000-01-01' where user_id = $1 returning created_at::text",
            [adminId],
          );
          assert.deepEqual(timestamp.rows, originalTimestamp.rows);
          const profileTimestamp = await fixture.query(
            "update public.user_profiles set created_at = null, updated_at = null where user_id = $1 returning created_at is not null as created_present, updated_at = statement_timestamp() as updated_controlled",
            [ownerId],
          );
          assert.deepEqual(profileTimestamp.rows, [
            { created_present: true, updated_controlled: true },
          ]);
        } finally {
          await fixture.query("rollback");
        }
      },
    );

    await check(
      "Initialization failure atomically rolls back auth user and profile",
      async () => {
        const failedId = randomUUID();
        await fixture.query("begin");
        try {
          // Test-only transactional DDL, never a migration or permanent helper.
          // UUID is generated locally, not accepted from external SQL input.
          await fixture.query(
            `alter table public.user_profiles add constraint identity_test_initialization_failure check (user_id <> '${failedId}'::uuid)`,
          );
          await expectError(
            fixture,
            'insert into auth.users(id, email, raw_user_meta_data) values ($1, $2, \'{"full_name":"Failure fixture"}\')',
            [failedId, `identity-${failedId}@example.invalid`],
            {
              code: "23514",
              constraint: "identity_test_initialization_failure",
            },
          );
          const remaining = await fixture.query(
            "select (select count(*)::int from auth.users where id = $1) as users, (select count(*)::int from public.user_profiles where user_id = $1) as profiles",
            [failedId],
          );
          assert.deepEqual(remaining.rows, [{ users: 0, profiles: 0 }]);
        } finally {
          await fixture.query("rollback");
        }
      },
    );

    await check(
      "Deleting an Auth fixture cascades to its profile and admin row",
      async () => {
        await fixture.query("begin");
        try {
          await fixture.query("delete from auth.users where id = $1", [
            adminId,
          ]);
          const remaining = await fixture.query(
            "select (select count(*)::int from public.user_profiles where user_id = $1) as profiles, (select count(*)::int from public.admin_users where user_id = $1) as admins",
            [adminId],
          );
          assert.deepEqual(remaining.rows, [{ profiles: 0, admins: 0 }]);
        } finally {
          await fixture.query("rollback");
        }
      },
    );

    await assertActorReset();
    return { passed: checks.length, checks, catalog };
  } catch (error) {
    assertionFailure = error;
    throw error;
  } finally {
    // Delete only IDs created by this invocation; never truncate/reset data.
    const cleanupFailures = [];
    try {
      if (fixture && fixtureIds.length > 0) {
        await fixture.query(
          "delete from auth.users where id = any($1::uuid[])",
          [fixtureIds],
        );
      }
    } catch (error) {
      cleanupFailures.push(error);
    }
    const closed = await Promise.allSettled([actor?.end(), fixture?.end()]);
    for (const result of closed) {
      if (result.status === "rejected") cleanupFailures.push(result.reason);
    }
    if (cleanupFailures.length > 0) {
      const failures = assertionFailure
        ? [assertionFailure, ...cleanupFailures]
        : cleanupFailures;
      throw new AggregateError(
        failures,
        failures.map((error) => error.message).join("; "),
      );
    }
  }
}
