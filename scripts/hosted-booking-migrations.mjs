import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import {
  assertHostedTarget,
  assertHostedConnect,
} from "./hosted-booking-target.mjs";
import { bookingMigrations } from "./booking-harness.mjs";
import { compareHostedTypes } from "./hosted-booking-types.mjs";
import { executeOwnedCommand } from "./hosted-diagnostic-control.mjs";

const exec = promisify(execFile),
  require = createRequire(import.meta.url);
const cli = path.join(
  path.dirname(require.resolve("@supabase/cli-windows-x64/package.json")),
  "bin/supabase.exe",
);
const hash = (value) => createHash("sha256").update(value).digest("hex");

// No resets, remote history repair, role imports, seeds, Docker or schema dump.
// The CLI writes genuine migration versions while applying the committed bytes.
export async function migrateHostedBooking({
  target,
  connect,
  root,
  directory,
  record,
  metadataOnly = false,
  processRecord,
  signal,
}) {
  assertHostedTarget(target, "migrate");
  assertHostedConnect(target, connect);
  const ownedExec = (file, args, options) =>
    processRecord
      ? executeOwnedCommand(file, args, options, processRecord)
      : exec(file, args, options);
  assert.equal(
    (
      await ownedExec(cli, ["--version"], {
        windowsHide: true,
        timeout: 180000,
        signal,
      })
    ).stdout.trim(),
    "2.110.0",
  );
  const workdir = path.join(directory, "migration-workdir");
  await fs.mkdir(path.join(workdir, "supabase/migrations"), {
    recursive: true,
  });
  assert.deepEqual(
    await fs.readdir(path.join(workdir, "supabase/migrations")),
    [],
  );
  await fs.copyFile(
    path.join(root, "supabase/hosted-config.toml"),
    path.join(workdir, "supabase/config.toml"),
  );
  const url = new URL(target.credentials.databaseUrl),
    password = decodeURIComponent(url.password);
  url.password = "";
  url.searchParams.set("sslmode", "verify-full");
  const caFile = path.join(workdir, "supabase-ca.crt");
  assert(
    target.credentials.databaseCa,
    "Official CA required for hosted migration transport",
  );
  await fs.writeFile(caFile, target.credentials.databaseCa, { flag: "wx" });
  const env = {
    ...process.env,
    PGPASSWORD: password,
    SUPABASE_DB_PASSWORD: password,
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: caFile,
  };
  // Prevent arbitrary inherited connection/libpq options overriding the receipt.
  for (const key of Object.keys(env))
    if (
      /^PG/.test(key) &&
      !["PGPASSWORD", "PGSSLMODE", "PGSSLROOTCERT"].includes(key)
    )
      delete env[key];
  const redact = (value) =>
    [
      password,
      target.credentials.databaseUrl,
      target.credentials.secretKey,
      target.credentials.publishableKey,
    ]
      .reduce((s, secret) => s.replaceAll(secret, "[redacted]"), value)
      .replace(
        /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
        "[redacted JWT]",
      );
  let commandIndex = 0;
  async function command(args, label) {
    assertHostedTarget(target, "migrate");
    const id = ++commandIndex,
      receipt = {
        id,
        label,
        executable: "Supabase CLI 2.110.0",
        args,
        phase: "intent",
        at: new Date().toISOString(),
      };
    await record(receipt);
    try {
      const result = await ownedExec(cli, [...args, "--workdir", workdir], {
        env,
        windowsHide: true,
        timeout: 180000,
        signal,
        maxBuffer: 8_000_000,
      });
      await fs.writeFile(
        path.join(directory, `cli-${id}.txt`),
        metadataOnly
          ? JSON.stringify({
              label,
              exit: 0,
              outputSha256: hash(result.stdout + result.stderr),
            })
          : redact(result.stdout + result.stderr),
        { flag: "wx" },
      );
      await record({
        ...receipt,
        phase: "completed",
        exit: 0,
        outputSha256: hash(result.stdout + result.stderr),
      });
      return result.stdout;
    } catch (error) {
      await fs.writeFile(
        path.join(directory, `cli-${id}.txt`),
        metadataOnly
          ? JSON.stringify({
              label,
              exit: Number.isInteger(error.code) ? error.code : null,
              outputSha256: hash(
                String(error.stdout ?? "") + String(error.stderr ?? ""),
              ),
            })
          : redact(String(error.stdout ?? "") + String(error.stderr ?? "")),
        { flag: "wx" },
      );
      await record({
        ...receipt,
        phase: "completed",
        exit: typeof error.code === "number" ? error.code : null,
        failure: "CLI unsuccessful; retained sanitized output",
      });
      throw new Error(
        `Hosted migration command failed: ${label} (receipt ${id})`,
      );
    }
  }
  const db = await connect(),
    inputs = [],
    probes = [];
  try {
    const baseline = (
      await db.query(
        "select (select count(*)::int from auth.users) users,(select count(*)::int from storage.objects) objects,(select count(*)::int from information_schema.tables where table_schema='public') public_tables,to_regclass('supabase_migrations.schema_migrations') history",
      )
    ).rows[0];
    assert.equal(baseline.users, 0);
    assert.equal(baseline.objects, 0);
    assert.equal(baseline.public_tables, 0);
    assert.equal(baseline.history, null);
    await record({ phase: "fresh-baseline", baseline });
    for (const file of bookingMigrations) {
      const source = (
        await ownedExec("git", ["show", `HEAD:supabase/migrations/${file}`], {
          cwd: root,
          encoding: "buffer",
          windowsHide: true,
          maxBuffer: 5_000_000,
          timeout: 180000,
        })
      ).stdout;
      const worktree = await fs.readFile(
        path.join(root, "supabase/migrations", file),
        "utf8",
      );
      assert.equal(
        worktree.replaceAll("\r\n", "\n"),
        source.toString("utf8"),
        "Uncommitted migration cannot be applied",
      );
      inputs.push({ file, sha256: hash(source) });
      if (inputs.length > 16) {
        const sql = source.toString("utf8");
        assert.match(sql, /commit;\s*$/i);
        const before = await migrationSnapshot(db);
        let failure;
        try {
          await db.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
        } catch (error) {
          failure = {
            code: error.code,
            position: error.position,
            message: metadataOnly
              ? "Migration rollback probe error"
              : redact(error.message),
          };
        } finally {
          await db.query("rollback");
        }
        await record({ phase: "rollback-probe", file, failure });
        assert.equal(
          failure?.code,
          "22012",
          "The deliberate final-statement fault must be reached",
        );
        assert.deepEqual(
          await migrationSnapshot(db),
          before,
          "Migration rollback must preserve the complete captured catalog",
        );
        probes.push({
          file,
          sha256: hash(source),
          sqlstate: failure.code,
          restored: true,
        });
      }
      await fs.writeFile(
        path.join(workdir, "supabase/migrations", file),
        source,
        { flag: "wx" },
      );
      if (inputs.length >= 16) {
        const args = [
          "db",
          "push",
          "--db-url",
          url.href,
          "--include-all",
          "--yes",
        ];
        await command([...args, "--dry-run"], `${file}: dry-run`);
        await command(args, `${file}: apply`);
        assert.deepEqual(
          (
            await db.query(
              "select version from supabase_migrations.schema_migrations order by version",
            )
          ).rows.map((x) => x.version),
          inputs.map((x) => x.file.slice(0, 14)),
        );
      }
    }
    await command(
      ["db", "push", "--db-url", url.href, "--dry-run"],
      "all migrations already tracked",
    );
    const generated = await command(
      [
        "gen",
        "types",
        "typescript",
        "--project-id",
        target.manifest.projectRef,
        "--schema",
        "public",
      ],
      "hosted generated types",
    );
    const prettier = await import("prettier"),
      file = path.join(root, "types/database.types.ts");
    const formatted = await prettier.format(generated, {
      ...(await prettier.resolveConfig(file)),
      filepath: file,
    });
    await fs.writeFile(path.join(directory, "database.types.ts"), formatted, {
      flag: "wx",
    });
    const typeComparison = compareHostedTypes(
      await fs.readFile(file, "utf8"),
      formatted,
    );
    await record({
      phase: "reconstructed",
      inputs,
      probes,
      tracking: "CLI applied committed versions",
      ...typeComparison,
      seed: false,
      reset: false,
    });
    return { inputs, probes, ...typeComparison };
  } finally {
    await db.end();
  }
}

export async function migrationSnapshot(db) {
  const result = {};
  const schemas = "('public','maw3ady_private','auth','storage','cron')";
  for (const [key, sql] of Object.entries({
    schemas:
      "select oid,nspname,nspowner,nspacl::text from pg_namespace order by oid",
    tables: `select c.oid,n.nspname,c.relname,c.relowner,c.relkind,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ${schemas} order by c.oid`,
    columns: `select a.attrelid,a.attnum,a.attname,a.attacl::text from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ${schemas} and a.attnum>0 order by a.attrelid,a.attnum`,
    functions: `select p.oid,p.pronamespace,p.proname,p.proowner,p.proacl::text,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ${schemas} and p.prokind in ('f','p') order by p.oid`,
    policies: `select * from pg_policies where schemaname in ${schemas} order by schemaname,tablename,policyname`,
    constraints: `select oid,conrelid,conname,pg_get_constraintdef(oid) definition from pg_constraint where connamespace in(select oid from pg_namespace where nspname in ${schemas}) order by oid`,
    triggers: `select t.oid,t.tgrelid,pg_get_triggerdef(t.oid) definition from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ${schemas} order by t.oid`,
    roles:
      "select oid,rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig from pg_roles order by oid",
    memberships: "select * from pg_auth_members order by roleid,member,grantor",
    defaults: "select * from pg_default_acl order by oid",
    extensions:
      "select oid,extname,extowner,extnamespace,extversion from pg_extension order by oid",
    buckets:
      "select id,name,public,file_size_limit,allowed_mime_types from storage.buckets order by id",
  }))
    result[key] = (await db.query(sql)).rows;
  result.jobs = (
    await db.query("select to_regclass('cron.job') is not null present")
  ).rows[0].present
    ? (
        await db.query(
          "select jobid,jobname,schedule,command,nodename,nodeport,database,username,active from cron.job order by jobid",
        )
      ).rows
    : null;
  return result;
}
