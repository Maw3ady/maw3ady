import assert from "node:assert/strict";
import { modules } from "./modules.mjs";
import { vectors, expectedCandidates, week, person, A, B } from "./vectors.mjs";
import { availabilityMigrations } from "../../scripts/availability-harness.mjs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
export async function runSql(connect, diagnostic = async () => {}) {
  const db = await connect(),
    checks = [],
    { cal } = await modules();
  let stage = "catalog",
    calendarDiagnostic;
  try {
    stage = "cross-process calendar provenance";
    const runtimes = [];
    for (const TZ of [
      "UTC",
      "Asia/Beirut",
      "America/New_York",
      "Europe/Paris",
    ]) {
      const { stdout } = await promisify(execFile)(
        process.execPath,
        ["tests/availability/calendar-probe.mjs"],
        { env: { ...process.env, TZ }, maxBuffer: 1024 * 1024 },
      ).catch((error) => {
        throw Error(
          `Calendar subprocess ${TZ} failed: ${String(
            error.stderr || error.message,
          )
            .replace(
              /data:text\/javascript;base64,[A-Za-z0-9+/=]+/g,
              "[transpiled module]",
            )
            .slice(-1800)}`,
        );
      });
      const result = JSON.parse(stdout);
      assert.equal(result.hostTimezone, TZ);
      if (runtimes.length)
        assert.deepEqual(result.output, runtimes[0].result.output);
      runtimes.push({ TZ, result });
    }
    checks.push(
      "separate UTC/Beirut/New York/Paris Node processes agree on grids and proofs; actual host zones recorded",
    );
    stage = "catalog";
    assert.deepEqual(
      (
        await db.query(
          "select version from supabase_migrations.schema_migrations order by version",
        )
      ).rows.map((r) => r.version),
      availabilityMigrations.map((f) => f.slice(0, 14)),
    );
    const functions = (
      await db.query(
        "select n.nspname,p.proname,p.provolatile,p.prosecdef,p.proconfig,pg_get_userbyid(p.proowner) owner from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.proname like 'preview_%' or p.proname='owner_schedule_fit'",
      )
    ).rows;
    assert.equal(functions.length, 7);
    assert(functions.every((f) => f.provolatile !== "v"));
    assert(
      functions
        .find((f) => f.proname === "owner_schedule_fit")
        .proconfig.includes("statement_timeout=5s"),
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      assert.equal(
        (
          await db.query(
            "select has_function_privilege($1,'public.owner_schedule_fit(json)','EXECUTE') v",
            [role],
          )
        ).rows[0].v,
        role === "authenticated",
      );
      for (const f of functions.filter(
        (f) => f.nspname === "maw3ady_private",
      )) {
        assert.equal(
          (
            await db.query(
              "select has_function_privilege($1,p.oid,'EXECUTE') v from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='maw3ady_private' and p.proname=$2",
              [role, f.proname],
            )
          ).rows[0].v,
          false,
        );
      }
    }
    const capability = (
      await db.query(
        "select rolcanlogin,rolsuper,rolinherit,rolbypassrls,rolcreaterole,rolcreatedb from pg_roles where rolname='maw3ady_preview_read'",
      )
    ).rows[0];
    assert(Object.values(capability).every((v) => v === false));
    assert.equal(
      (
        await db.query(
          "select count(*)::int n from pg_publication_tables where schemaname='public' and tablename in ('shop_weekly_hours','staff_weekly_hours','shop_closures','staff_time_off')",
        )
      ).rows[0].n,
      0,
      "private schedules are not in any Realtime publication",
    );
    for (const table of [
      "shop_closures",
      "staff_time_off",
      "shop_weekly_hours",
      "staff_weekly_hours",
      "staff",
      "services",
      "staff_services",
    ])
      for (const role of ["anon", "authenticated", "service_role"])
        assert.equal(
          (
            await db.query(
              "select has_any_column_privilege($1,$2,'SELECT') v",
              [role, "public." + table],
            )
          ).rows[0].v,
          false,
        );
    assert.equal(
      (
        await db.query(
          "select has_any_column_privilege('maw3ady_preview_read','public.shop_closures','INSERT,UPDATE') or has_table_privilege('maw3ady_preview_read','public.shop_closures','DELETE') v",
        )
      ).rows[0].v,
      false,
    );
    checks.push(
      "catalog: narrow no-write capability, STABLE closure, private helpers and raw denials",
    );
    await db.query("begin");
    await db.query(
      "grant maw3ady_preview_read to postgres with inherit true,set true",
    );
    for (const v of vectors) {
      stage = v.name;
      console.log("Availability SQL: " + stage);
      const nodeMinutes = cal
        .calendarMinutes(v.date)
        .map((m) => ({ epoch: m.instant / 60000, wall: m.wall }));
      const databaseMinutes = (
        await db.query(
          "select (extract(epoch from instant)/60)::bigint::text epoch,wall from maw3ady_private.preview_calendar($1) order by instant",
          [v.date],
        )
      ).rows.map((m) => ({ epoch: Number(m.epoch), wall: m.wall }));
      const mismatch = nodeMinutes.findIndex(
        (m, i) => JSON.stringify(m) !== JSON.stringify(databaseMinutes[i]),
      );
      calendarDiagnostic = {
        date: v.date,
        nodeCount: nodeMinutes.length,
        databaseCount: databaseMinutes.length,
        mismatch,
        node: nodeMinutes[mismatch],
        database: databaseMinutes[mismatch],
        databaseFirst: databaseMinutes[0],
      };
      assert(
        mismatch === -1 && databaseMinutes.length === nodeMinutes.length,
        "Calendar inverse images differ; see first mismatch diagnostic",
      );
      const result = (
        await db.query(
          "select maw3ady_private.preview_fit($1,$2,$3,$4,$5,$6,$7,$8) value",
          [
            v.date,
            "2026-01-01T00:00:00Z",
            v.d,
            v.b,
            JSON.stringify(week(v.shop)),
            JSON.stringify(v.people),
            JSON.stringify(v.closures ?? []),
            await cal.calendarProof(v.date),
          ],
        )
      ).rows[0].value;
      assert.deepEqual(result.candidates, expectedCandidates(v), v.name);
      checks.push(v.name);
    }
    for (const [date, start, count] of [
      ["2026-03-29", "2026-03-28T22:00:00Z", 92],
      ["2026-11-02", "2026-11-01T22:00:00Z", 96],
      ["2026-10-24", "2026-10-23T21:00:00Z", 100],
    ]) {
      const full = Object.fromEntries(
        Array.from({ length: 7 }, (_, i) => [i, [["00:00", "24:00"]]]),
      );
      const result = (
        await db.query(
          "select maw3ady_private.preview_fit($1,$2,5,0,$3,$4,'[]',$5) value",
          [
            date,
            "2026-01-01T00:00:00Z",
            JSON.stringify(week(full)),
            JSON.stringify([person(A, full)]),
            await cal.calendarProof(date),
          ],
        )
      ).rows[0].value;
      assert.deepEqual(
        result.candidates.map((c) => c.starts_at),
        Array.from({ length: count }, (_, i) =>
          new Date(Date.parse(start) + i * 900000).toISOString(),
        ),
      );
      checks.push(`independent full ${count}-start grid: ${date}`);
    }
    stage = "equal display order and corrupt weekly input";
    const tieWeek = { 1: [["09:00", "10:00"]] };
    const tiePeople = [B, A].map((id) => ({
      ...person(id, tieWeek),
      display_order: 0,
    }));
    const fit = (shop, people) =>
      db.query(
        "select maw3ady_private.preview_fit('2026-11-02','2026-01-01T00:00:00Z',30,15,$1,$2,'[]',$3) value",
        [JSON.stringify(shop), JSON.stringify(people), calProof],
      );
    const calProof = await cal.calendarProof("2026-11-02");
    const ordered = (await fit(week(tieWeek), tiePeople)).rows[0].value;
    assert.deepEqual(
      ordered.staff.map((p) => p.staff_id),
      [A, B],
    );
    assert.deepEqual(
      ordered.candidates.map((c) => [c.starts_at, c.qualifying_staff_ids]),
      [
        ["2026-11-02T07:00:00.000Z", [A, B]],
        ["2026-11-02T07:15:00.000Z", [A, B]],
      ],
    );
    checks.push(
      "literal UUID tie-break orders staff and each candidate identically regardless of input order",
    );
    for (const [shop, people] of [
      [week(tieWeek).slice(1), tiePeople],
      [week(tieWeek), [{ ...tiePeople[0], days: tiePeople[0].days.slice(1) }]],
    ]) {
      await db.query("savepoint invalid_week");
      let failure;
      try {
        await fit(shop, people);
      } catch (error) {
        failure = { code: error.code, message: error.message };
      } finally {
        await db.query("rollback to savepoint invalid_week");
      }
      assert.deepEqual(failure, {
        code: "PT503",
        message: "preview_unavailable",
      });
    }
    checks.push(
      "malformed shop and staff weekly calculation inputs fail closed separately; no empty success",
    );
    await db.query("rollback");
    return {
      checks,
      functions,
      node: process.versions.node,
      icu: process.versions.icu,
      tz: process.versions.tz,
      runtimes,
      postgres: (await db.query("select version() v")).rows[0].v,
    };
  } catch (error) {
    await diagnostic({
      stage,
      checks,
      code: error.code,
      message: error.message,
      context: error.where,
      calendarDiagnostic,
    });
    throw error;
  } finally {
    await db.query("rollback").catch(() => {});
    await db.end();
  }
}
