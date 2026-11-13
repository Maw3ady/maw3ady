import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { availabilityMigrations } from "./availability-harness.mjs";
import { assertIdentityTypes } from "./onboarding-harness.mjs";
import { bookingEvidenceReuse } from "./booking-evidence.mjs";
import { requireBookingClockReadiness } from "./booking-readiness.mjs";
export const bookingMigrations = [
  ...availabilityMigrations,
  "20261102172639_booking_identity_and_blocks.sql",
  "20261102172642_booking_catalog_and_publication.sql",
  "20261102172645_booking_transactions_and_availability.sql",
  "20261102172647_booking_receipts_and_notifications.sql",
  "20261113014500_booking_receipt_constraint_permission.sql",
];
const bookingJobs = new Map([
  [
    "maw3ady.booking.expiry.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_expire(50)",
  ],
  [
    "maw3ady.booking.upload_expiry.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_expire_uploads(25)",
  ],
  [
    "maw3ady.booking.inapp.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_deliver_notifications()",
  ],
]);
// Only the three jobs installed by this milestone on the already owned target
// pause for deterministic deadline fixtures. Preserve every other job exactly.
export async function withPausedBookingJobs(
  connect,
  action,
  record,
  { retainPausedUntilDisposal = false } = {},
) {
  let db = await connect();
  const read = async () =>
    (
      await db.query(
        "select jobid,jobname,schedule,command,database,username,active from cron.job order by jobid",
      )
    ).rows;
  let original, paused;
  try {
    original = await read();
    const identity = (
      await db.query("select current_user,current_database() database")
    ).rows[0];
    const jobs = original.filter((job) => bookingJobs.has(job.jobname));
    assert.equal(jobs.length, bookingJobs.size);
    for (const job of jobs) {
      assert.equal(job.command, bookingJobs.get(job.jobname));
      assert.equal(job.schedule, "30 seconds");
      assert.equal(job.database, identity.database);
      assert.equal(job.username, identity.current_user);
      assert.equal(job.active, true);
    }
    // Persist the recovery baseline before any scheduler mutation. A process
    // interruption while draining a job must not lose its original definition.
    await record({ phase: "pause-intent", original, restored: false });
    await db.query("begin");
    try {
      for (const job of jobs)
        await db.query("select cron.alter_job($1,active:=false)", [job.jobid]);
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
    paused = true;
    const stopDeadline = Date.now() + 15000;
    while (true) {
      const running = (
        await db.query(
          "select count(*)::int count from cron.job_run_details where jobid=any($1::bigint[]) and status in('starting','running','connecting','sending')",
          [jobs.map((job) => job.jobid)],
        )
      ).rows[0].count;
      if (running === 0) break;
      assert(
        Date.now() < stopDeadline,
        "Owned scheduled job did not finish before deterministic fixtures",
      );
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await record({ original, paused: await read(), restored: false });
    return await action();
  } finally {
    try {
      if (paused && retainPausedUntilDisposal) {
        // Diagnostic-only targets are disposed, never reused. Resuming workers
        // after an uncertain mutation could introduce dependent effects.
        await record({
          original,
          restored: false,
          disposition: "paused_until_disposal",
        });
      } else if (paused) {
        let current,
          cleanupConnectionReplaced = false;
        try {
          current = await read();
        } catch {
          // Only reconnect for restoration after an idle connection loss.
          // Never replay a business query or change the captured job identity.
          await db.end().catch(() => {});
          db = await connect();
          cleanupConnectionReplaced = true;
          current = await read();
        }
        assert.deepEqual(
          current,
          original.map((job) =>
            bookingJobs.has(job.jobname) ? { ...job, active: false } : job,
          ),
          "Scheduler configuration changed during owned acceptance",
        );
        for (const job of original.filter((item) =>
          bookingJobs.has(item.jobname),
        ))
          await db.query("select cron.alter_job($1,active:=$2)", [
            job.jobid,
            job.active,
          ]);
        assert.deepEqual(await read(), original);
        await record({
          original,
          restored: true,
          final: await read(),
          cleanupConnectionReplaced,
        });
      }
    } finally {
      await db.end();
    }
  }
}

async function probeBookingMigrations(state, h) {
  const destination = path.join(state.workdir, "supabase/migrations");
  await fs.mkdir(destination, { recursive: true });
  assert.deepEqual(
    await fs.readdir(destination),
    [],
    "Rollback probes need a new owned target",
  );
  for (const file of availabilityMigrations)
    await fs.copyFile(
      path.join(h.root, "supabase/migrations", file),
      path.join(destination, file),
    );
  state.migrations = availabilityMigrations;
  state.migrationInputsReady = true;
  await fs.writeFile(
    path.join(state.workdir, "supabase/config.toml"),
    state.config.replace(
      "[db.migrations]\nenabled = false",
      "[db.migrations]\nenabled = true",
    ),
  );
  await h.saveState(state);
  await h.supabase(
    state,
    ["migration", "up", "--local", "--yes"],
    "booking-probe-prerequisites",
  );
  const db = await h.connect(state);
  const probes = [];
  const snapshot = async () => {
    const value = {};
    for (const [key, sql] of Object.entries({
      schemas:
        "select oid,nspname,nspowner,nspacl::text from pg_namespace order by oid",
      tables:
        "select c.oid,n.nspname,c.relname,c.relowner,c.relkind,c.relacl::text,c.relrowsecurity,c.relforcerowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth','storage','cron') order by c.oid",
      columns:
        "select a.attrelid,a.attnum,a.attname,a.attacl::text from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth','storage','cron') and a.attnum>0 order by a.attrelid,a.attnum",
      functions:
        "select p.oid,p.pronamespace,p.proname,p.proowner,p.proacl::text,pg_get_functiondef(p.oid) definition from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','maw3ady_private','auth','storage','cron') and p.prokind in ('f','p') order by p.oid",
      policies:
        "select * from pg_policies where schemaname in ('public','maw3ady_private','auth','storage','cron') order by schemaname,tablename,policyname",
      constraints:
        "select oid,conrelid,conname,pg_get_constraintdef(oid) definition from pg_constraint where connamespace in(select oid from pg_namespace where nspname in ('public','maw3ady_private','auth','storage','cron')) order by oid",
      triggers:
        "select t.oid,t.tgrelid,pg_get_triggerdef(t.oid) definition from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','maw3ady_private','auth','storage','cron') order by t.oid",
      roles:
        "select oid,rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig from pg_roles order by oid",
      memberships:
        "select * from pg_auth_members order by roleid,member,grantor",
      defaults: "select * from pg_default_acl order by oid",
      extensions:
        "select oid,extname,extowner,extnamespace,extversion from pg_extension order by oid",
      buckets:
        "select id,name,public,file_size_limit,allowed_mime_types from storage.buckets order by id",
    }))
      value[key] = (await db.query(sql)).rows;
    const cron = (
      await db.query("select to_regclass('cron.job') is not null present")
    ).rows[0].present;
    value.jobs = cron
      ? (
          await db.query(
            "select jobid,jobname,schedule,command,nodename,nodeport,database,username,active from cron.job order by jobid",
          )
        ).rows
      : null;
    return value;
  };
  try {
    for (const file of bookingMigrations.slice(availabilityMigrations.length)) {
      await h.owned(state);
      const sql = await fs.readFile(
        path.join(h.root, "supabase/migrations", file),
        "utf8",
      );
      assert.match(sql, /commit;\s*$/i);
      const before = await snapshot();
      let failure;
      try {
        await db.query(sql.replace(/commit;\s*$/i, "select 1/0;\ncommit;"));
      } catch (error) {
        failure = {
          code: error.code,
          message: error.message,
          position: error.position,
          context: error.where,
        };
      } finally {
        await db.query("rollback");
      }
      await h.json(
        path.join(h.directory(state.project), file + ".probe.json"),
        { failure },
      );
      assert.equal(
        failure?.code,
        "22012",
        `Booking migration probe: ${file}: ${failure?.code} ${failure?.message}`,
      );
      assert.deepEqual(
        await snapshot(),
        before,
        "Failed booking migration must restore catalog, roles, grants, policies, buckets and jobs",
      );
      probes.push({
        migration: file,
        sha256: createHash("sha256").update(sql).digest("hex"),
        injected_sqlstate: failure.code,
        rollback: true,
      });
      // Establish only the next probe's prerequisite. The CLI clean reset below
      // independently reconstructs all selected migrations and their tracking.
      await db.query(sql);
      await fs.copyFile(
        path.join(h.root, "supabase/migrations", file),
        path.join(destination, file),
      );
      state.migrations = bookingMigrations.slice(
        0,
        bookingMigrations.indexOf(file) + 1,
      );
      await h.saveState(state);
    }
  } finally {
    await db.end();
  }
  await h.json(
    path.join(h.directory(state.project), "booking-migration-atomicity.json"),
    { probes, sourceHashes: state.sourceHashes },
  );
  return probes;
}
export async function reconstructBooking(state, h) {
  assert(state.booking && state.ownerStaff && state.application);
  await h.owned(state);
  const platformDb = await h.connect(state);
  try {
    const platform = (
      await platformDb.query(
        "select version(),current_setting('shared_preload_libraries') preload,(select jsonb_agg(jsonb_build_object('name',name,'installed_version',installed_version,'default_version',default_version)) from pg_available_extensions where name in('pg_cron','pg_net')) extensions",
      )
    ).rows[0];
    await h.json(
      path.join(h.directory(state.project), "booking-platform.json"),
      platform,
    );
  } finally {
    await platformDb.end();
  }
  const reused = await bookingEvidenceReuse(state, h);
  const probes = reused?.probes ?? (await probeBookingMigrations(state, h));
  const migrations = bookingMigrations;
  await fs.mkdir(path.join(state.workdir, "supabase/migrations"), {
    recursive: true,
  });
  for (const file of migrations)
    await fs.copyFile(
      path.join(h.root, "supabase/migrations", file),
      path.join(state.workdir, "supabase/migrations", file),
    );
  state.migrations = migrations;
  state.migrationInputsReady = true;
  await fs.writeFile(
    path.join(state.workdir, "supabase/config.toml"),
    state.config.replace(
      "[db.migrations]\nenabled = false",
      "[db.migrations]\nenabled = true",
    ),
  );
  await h.saveState(state);
  await h.creationOperation(state, "reset", () =>
    h.supabase(
      state,
      ["db", "reset", "--local", "--no-seed", "--yes"],
      "booking-reset",
    ),
  );
  await h.supabase(
    state,
    ["migration", "up", "--local"],
    "booking-apply-again",
  );
  const db = await h.connect(state);
  try {
    const versions = (
      await db.query(
        "select version from supabase_migrations.schema_migrations order by version",
      )
    ).rows.map((r) => r.version);
    assert.deepEqual(
      versions,
      migrations.map((f) => f.slice(0, 14)),
    );
  } finally {
    await db.end();
  }
  await h.supabase(
    state,
    ["db", "advisors", "--local", "--type", "security", "--fail-on", "error"],
    "booking-security-advisors",
  );
  const generated = await h.supabase(
    state,
    ["gen", "types", "--local", "--lang", "typescript", "--schema", "public"],
    "booking-generated-types",
    { secretOutput: true },
  );
  assertIdentityTypes(generated);
  assert(
    generated.includes("booking_command") &&
      generated.includes("resources") &&
      generated.includes("addons"),
  );
  const previousHashes = await h.sourceHashes(true);
  assert.deepEqual(previousHashes, state.sourceHashes);
  const prettier = await import("prettier"),
    file = path.join(h.root, "types/database.types.ts");
  await fs.writeFile(
    file,
    await prettier.format(generated, {
      ...(await prettier.resolveConfig(file)),
      filepath: file,
    }),
  );
  const finalHashes = await h.sourceHashes(true);
  assert.deepEqual(
    {
      ...finalHashes,
      "types/database.types.ts": previousHashes["types/database.types.ts"],
    },
    previousHashes,
  );
  if (reused)
    assert.deepEqual(
      finalHashes,
      reused.provenance.currentSourceHashes,
      "Regenerated types changed inputs qualified for component evidence reuse",
    );
  state.sourceHashes = finalHashes;
  state.bookingReconstructed = true;
  await h.saveState(state);
  await h.json(
    path.join(h.directory(state.project), "booking-reconstruction.json"),
    {
      migrations,
      probes,
      probeEvidenceReuse: reused?.provenance ?? null,
      applicationNotEvaluated:
        state.bookingCompileOnly || state.bookingDatabaseOnly,
      previousHashes,
      finalHashes,
    },
  );
  if (state.bookingCompileOnly) return;
  await withPausedBookingJobs(
    () => h.connect(state),
    async () => {
      await requireBookingClockReadiness(state, h);
      if (state.bookingDiagnostic) {
        console.log(
          "Booking diagnostic only: bounded INSERT eligibility observation; no acceptance claim",
        );
        const result = await (
          await import("../tests/booking/insert-diagnostic.mjs")
        ).run({
          connect: () => h.connect(state),
          artifactDir: h.directory(state.project),
        });
        await h.json(
          path.join(
            h.directory(state.project),
            "booking-diagnostic-results.json",
          ),
          {
            ...result,
            sourceHashes: finalHashes,
            acceptance: false,
          },
        );
        return;
      }
      for (const [name, file] of [
        ["booking-catalog", "../tests/booking-catalog/database.mjs"],
        ["booking", "../tests/booking/database.mjs"],
      ]) {
        console.log(`Booking database acceptance: ${name}`);
        const checks =
          name === "booking-catalog" && reused
            ? reused.catalogChecks
            : await (
                await import(file)
              ).run({
                connect: () => h.connect(state),
                artifactDir: h.directory(state.project),
                ...(name === "booking" && reused
                  ? { completedPrefix: reused.completedPrefix }
                  : {}),
              });
        await h.json(
          path.join(
            h.directory(state.project),
            `${name}-database-results.json`,
          ),
          {
            checks,
            sourceHashes: finalHashes,
            ...(reused ? { evidenceReuse: reused.provenance } : {}),
          },
        );
      }
    },
    (value) =>
      h.json(
        path.join(h.directory(state.project), "booking-database-cron.json"),
        value,
      ),
  );
}
