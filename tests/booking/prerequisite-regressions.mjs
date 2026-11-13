import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import {
  fictional,
  runOnboardingApiTests,
  assertReusableFictionalCatalog,
} from "../onboarding/acceptance.mjs";
import { runShopReviewApiTests } from "../shop-review/acceptance.mjs";

const fixedCatalog = "fictional-test-v1";
const fixedIds = Object.values(fictional);
const tables = [
  "geography_catalog_versions",
  "geography_localities",
  "geography_neighborhoods",
  "platform_settings",
];
const jobNames = [
  "maw3ady.booking.expiry.v1",
  "maw3ady.booking.inapp.v1",
  "maw3ady.booking.upload_expiry.v1",
];
const label = (value) => `Prerequisite regressions: ${value}`;
const safeError = (error, phase) => ({
  phase,
  name: error.name === "AssertionError" ? "AssertionError" : "Error",
  code: /^[A-Z0-9]{5}$/.test(error.code ?? "") ? error.code : null,
  // The original object is rethrown. Do not serialize assertion operands,
  // provider responses, stack locals, owners or credential-bearing messages.
  details: "Original error retained by caller; raw error payload not persisted",
});

function checksOnly(value) {
  assert(Array.isArray(value) && value.length <= 64, label("bounded checks"));
  assert(
    value.every((item) => typeof item === "string" && item.length <= 500),
    label("safe check labels"),
  );
  return [...value];
}

// The second argument permits an offline fake-client restoration probe. The
// guarded runner supplies only options; both genuine API suites stay unchanged.
export async function run(options, dependencies = {}) {
  const onboardingApi =
    dependencies.runOnboardingApiTests ?? runOnboardingApiTests;
  const reviewApi = dependencies.runShopReviewApiTests ?? runShopReviewApiTests;
  let db = await options.connect();
  const evidence = [];
  const cleanupErrors = [];
  let original;
  let after;
  let jobs;
  let changed = false;
  let restored = false;
  let failure;
  let phase = "validate owned fictional prerequisites";

  async function snapshot() {
    const result = {};
    for (const table of tables) {
      // A complete bounded result or refusal, never a truncated snapshot.
      const rows = (
        await db.query(
          `select to_jsonb(t) row from public.${table} t order by id limit 257`,
        )
      ).rows.map(({ row }) => row);
      assert(rows.length <= 256, label("fixture snapshot bound"));
      result[table] = rows;
    }
    return result;
  }
  const pausedJobs = async () =>
    (
      await db.query(
        "select jobid,jobname,schedule,command,database,username,active from cron.job where jobname=any($1::text[]) order by jobname",
        [jobNames],
      )
    ).rows;
  const write = (file, value) =>
    fs.writeFile(
      path.join(options.artifactDir, file),
      JSON.stringify(value, null, 2),
      { flag: "wx" },
    );

  try {
    assert.equal(typeof options.assertCleanDiagnostics, "function");
    jobs = await pausedJobs();
    assert.deepEqual(
      jobs.map((job) => job.jobname),
      jobNames,
    );
    assert(
      jobs.every((job) => job.active === false),
      label("booking jobs paused"),
    );
    assert.equal(
      (
        await db.query(
          "select count(*)::int count from cron.job_run_details where jobid=any($1::bigint[]) and status in ('starting','running','connecting','sending')",
          [jobs.map((job) => job.jobid)],
        )
      ).rows[0].count,
      0,
      label("no existing booking job still running"),
    );
    const candidate = await snapshot();
    const catalogs = candidate.geography_catalog_versions;
    assert(catalogs.length <= 16, label("bounded original catalogs"));
    const reuseFixed =
      Boolean(options.hostedTarget) &&
      catalogs.some((row) => row.id === fixedCatalog);
    if (reuseFixed) assertReusableFictionalCatalog(candidate);
    for (const row of catalogs) {
      if (reuseFixed && row.id === fixedCatalog) continue;
      const kind =
        /^fictional-(booking|catalog)-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.exec(
          row.id,
        )?.[1];
      assert(kind, label("original catalog must be an owned booking fixture"));
      assert.equal(
        row.source_description,
        `Fictional ${kind} acceptance`,
        label("exact fictional catalog provenance"),
      );
      assert.equal(typeof row.active, "boolean");
    }
    const catalogIds = new Set(catalogs.map((row) => row.id));
    assert(
      reuseFixed || !catalogIds.has(fixedCatalog),
      label("fixed catalog absent or exactly validated"),
    );
    for (const table of ["geography_localities", "geography_neighborhoods"])
      for (const row of candidate[table]) {
        if (reuseFixed && row.catalog_version === fixedCatalog) continue;
        assert(!fixedIds.includes(row.id), label("fixed geography IDs absent"));
        assert(
          catalogIds.has(row.catalog_version),
          label("original catalog relation"),
        );
        assert(
          row.display_name.startsWith("Fictional "),
          label("fictional display value"),
        );
        if (table === "geography_localities") {
          assert(
            row.city_slug.startsWith("fictional-"),
            label("fictional URL value"),
          );
          assert(
            !["fictional-cedar", "fictional-amber"].includes(row.city_slug),
            label("fixed geography URLs absent"),
          );
        }
      }
    assert.deepEqual(
      candidate.platform_settings,
      [
        {
          id: 1,
          trial_days: 30,
          monthly_price_usd: 35,
          annual_price_usd: 357,
          default_deposit_deadline_hours: 48,
        },
      ],
      label("unchanged onboarding API canonical settings prerequisite"),
    );
    original = candidate;
    await write("booking-prerequisite-before.json", {
      captured: original,
      jobs,
    });
    phase = "temporarily hide captured original fictional catalogs";
    // Set this before the first write so a failure or lost response still
    // attempts restoration of the independently captured original values.
    changed = true;
    for (const row of catalogs) {
      const result = await db.query(
        "update public.geography_catalog_versions t set active=false where id=$1 and to_jsonb(t)=$2::jsonb",
        [row.id, JSON.stringify(row)],
      );
      assert.equal(
        result.rowCount,
        1,
        label("captured catalog unchanged before isolation"),
      );
    }
    assert.equal(
      (
        await db.query(
          "select count(*)::int count from public.geography_catalog_versions where active",
        )
      ).rows[0].count,
      0,
      label("empty active catalog before unchanged suite"),
    );

    const suiteOptions = {
      hostedTarget: options.hostedTarget,
      provisionFixtureAccount: options.provisionFixtureAccount,
      appUrl: options.appUrl,
      apiUrl: options.apiUrl,
      mailUrl: options.mailUrl,
      anonKey: options.anonKey,
      connect: options.connect,
      assertCleanDiagnostics: options.assertCleanDiagnostics,
    };
    phase = "genuine onboarding API regression";
    const onboarding = await onboardingApi(suiteOptions);
    await options.assertCleanDiagnostics(onboarding.secrets);
    assert.equal(onboarding.fixtures?.geography, fixedCatalog);
    assert.equal(onboarding.fixtures?.users, 6);
    evidence.push({
      name: "onboarding-api",
      pending: onboarding.pending ?? [],
      checks: checksOnly(onboarding.checks),
      fixtures: { geography: fixedCatalog, users: 6 },
    });
    // Do not spread the returned object: it also contains credential-bearing
    // owners and secrets used only by the diagnostic leak check above.
    phase = "genuine shop-review API regression";
    const review = await reviewApi({
      ...suiteOptions,
      ownerServices: true,
      bookingPublication: true,
    });
    assert.equal(
      review.fixtures,
      "fictional geography; privileged memberships/faults separately installed",
    );
    evidence.push({
      name: "shop-review-api",
      checks: checksOnly(review.checks),
      fixtures: review.fixtures,
    });
  } catch (error) {
    failure = error;
    try {
      await write("booking-prerequisite-first-failure.json", {
        error: safeError(error, phase),
        completed: evidence.map(({ name }) => name),
      });
    } catch (recordError) {
      cleanupErrors.push(safeError(recordError, "preserve first failure"));
    }
  } finally {
    if (original && changed) {
      // Reopen only the cleanup connection; never replay either API suite.
      try {
        await db.query("select 1");
      } catch {
        await db.end().catch(() => {});
        try {
          db = await options.connect();
        } catch (error) {
          cleanupErrors.push(
            safeError(error, "reopen fixture restoration connection"),
          );
          failure ??= error;
        }
      }
      // The unchanged onboarding suite itself sets ALL catalogs false/true and
      // monthly price 99/35. Restore only captured original IDs and that field,
      // including originally inactive catalogs, even if either API throws.
      for (const row of original.geography_catalog_versions)
        try {
          const result = await db.query(
            "update public.geography_catalog_versions set active=$2 where id=$1",
            [row.id, row.active],
          );
          assert.equal(
            result.rowCount,
            1,
            label("original catalog still exists"),
          );
        } catch (error) {
          cleanupErrors.push(safeError(error, "restore captured catalog flag"));
          failure ??= error;
        }
      try {
        const result = await db.query(
          "update public.platform_settings set monthly_price_usd=$2 where id=$1",
          [
            original.platform_settings[0].id,
            original.platform_settings[0].monthly_price_usd,
          ],
        );
        assert.equal(
          result.rowCount,
          1,
          label("original platform settings still exist"),
        );
      } catch (error) {
        cleanupErrors.push(safeError(error, "restore monthly price"));
        failure ??= error;
      }
      try {
        after = await snapshot();
        for (const table of tables) {
          const ids = new Set(original[table].map((row) => row.id));
          assert.deepEqual(
            after[table].filter((row) => ids.has(row.id)),
            original[table],
            label(`complete original ${table} rows preserved`),
          );
        }
        assert.deepEqual(
          await pausedJobs(),
          jobs,
          label("paused jobs unchanged"),
        );
        restored = true;
      } catch (error) {
        cleanupErrors.push(
          safeError(error, "verify exact original fixture restoration"),
        );
        failure ??= error;
      }
    }
    try {
      await options.assertCleanDiagnostics();
    } catch (error) {
      cleanupErrors.push(safeError(error, "final diagnostics check"));
      failure ??= error;
    }
    try {
      await db.end();
    } catch (error) {
      cleanupErrors.push(safeError(error, "close wrapper connection"));
      failure ??= error;
    }
    try {
      await write("booking-prerequisite-fixture-restoration.json", {
        qualification:
          "Owned fictional geography and numeric settings only; no accounts, secrets or provider response payloads. New fictional-test-v1 fixtures are retained for subsequent genuine suites.",
        captured: original ?? null,
        restoredOriginal:
          original && after
            ? Object.fromEntries(
                tables.map((table) => {
                  const ids = new Set(original[table].map((row) => row.id));
                  return [table, after[table].filter((row) => ids.has(row.id))];
                }),
              )
            : null,
        restorationRequired: changed,
        exactOriginalRecordsRestored: restored,
        cleanupErrors,
      });
    } catch (error) {
      cleanupErrors.push(safeError(error, "write restoration evidence"));
      failure ??= error;
    }
  }
  if (failure) {
    failure.prerequisiteCleanupErrors = cleanupErrors;
    throw failure;
  }
  assert(restored, label("restoration must be proved"));
  return {
    checks: evidence.flatMap((suite) =>
      suite.checks.map((check) => `${suite.name}: ${check}`),
    ),
    evidence,
  };
}
