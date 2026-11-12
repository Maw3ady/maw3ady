import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium, expect } from "@playwright/test";
import { adminFixture } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, ok, denied } from "../services/api.mjs";
import { makeStaff, operations } from "../owner-staff-schedules/fixtures.mjs";
import { hoursTables } from "../owner-hours/acceptance.mjs";
import { scheduleTables } from "../owner-staff-schedules/acceptance.mjs";
import { captureScheduleScreenshot } from "../owner-staff-schedules/capture-diagnostics.mjs";
import { captureCalendarFailure, withCapturedContext } from "./diagnostics.mjs";
import {
  fixtureCleanup,
  closeFixtureClient,
} from "../owner-staff/fixture-cleanup.mjs";

const hosts = ["UTC", "Asia/Beirut", "America/New_York", "Europe/Paris"];
const vectors = JSON.parse(
  await fs.readFile(new URL("./vectors.json", import.meta.url), "utf8"),
);
const live = [
  {
    name: "Paris host gap",
    start: "2027-03-28T02:00",
    end: "2027-03-28T02:15",
    offset: "+03:00",
    utc: "2027-03-27T23:00:00.000Z",
    utcEnd: "2027-03-27T23:15:00.000Z",
    label: "28 Mar 2027 02:00 +03:00",
  },
  {
    name: "New York host gap",
    start: "2027-03-14T02:30",
    end: "2027-03-14T02:45",
    offset: "+02:00",
    utc: "2027-03-14T00:30:00.000Z",
    utcEnd: "2027-03-14T00:45:00.000Z",
    label: "14 Mar 2027 02:30 +02:00",
  },
  {
    name: "earlier fold",
    start: "2027-10-30T23:30",
    end: "2027-10-30T23:45",
    offset: "+03:00",
    utc: "2027-10-30T20:30:00.000Z",
    utcEnd: "2027-10-30T20:45:00.000Z",
    label: "30 Oct 2027 23:30 +03:00",
  },
  {
    name: "later fold",
    start: "2027-10-30T23:30",
    end: "2027-10-30T23:45",
    offset: "+02:00",
    utc: "2027-10-30T21:30:00.000Z",
    utcEnd: "2027-10-30T21:45:00.000Z",
    label: "30 Oct 2027 23:30 +02:00",
  },
];
const fieldsFor = (v) => ({
  kind: "timed",
  start_local: v.start,
  end_local: v.end,
  start_offset: v.offset,
  end_offset: v.offset,
  reason: null,
});
const hash = (v) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
// Existing hours/staff RPCs retain six fractional digits; literal minute fixtures
// use JavaScript's three. Expand exact zeros without rounding or changing instants.
const sqlUtc = (value) => {
  assert(value.endsWith(".000Z"));
  return value.replace(/\.000Z$/, ".000000Z");
};

export async function run(options) {
  const f = await adminFixture(options),
    checks = [],
    database = [],
    browserEvidence = [],
    processes = [];
  let browser,
    activePage,
    primaryFailure,
    phase = "database mathematics";
  const save = (name, value) =>
    fs.writeFile(
      path.join(options.artifactDir, name + ".json"),
      JSON.stringify(value, null, 2) + "\n",
    );
  const check = (text) => {
    checks.push(text);
    console.log("Calendar host review: " + text);
  };
  const captureFailure = async (error) => {
    primaryFailure ??= await captureCalendarFailure({
      artifactDir: options.artifactDir,
      phase,
      error,
      checks,
      events: f.events,
      page: activePage,
      secrets: f.secrets,
    });
    return primaryFailure;
  };
  try {
    for (const TZ of hosts) {
      const result = JSON.parse(
        execFileSync(
          process.execPath,
          ["tests/calendar-host-timezone/probe.mjs"],
          { env: { ...process.env, TZ }, encoding: "utf8", windowsHide: true },
        ),
      );
      assert.equal(result.host, TZ);
      result.timed.forEach((r, i) => {
        assert.deepEqual(r.choices, vectors.timed[i].choices);
        assert.deepEqual(r.labels, vectors.timed[i].labels);
      });
      processes.push(result);
    }
    await save("calendar-host-process-results", processes);
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_hours_command to postgres with inherit true,set true",
      );
      for (const host of hosts) {
        await f.db.query("select set_config('TimeZone',$1,true)", [host]);
        const rows = [];
        for (const vector of vectors.timed) {
          for (const choice of vector.choices) {
            const {
              rows: [row],
            } = await f.db.query(
              "select maw3ady_private.hours_iso(t) utc,maw3ady_private.hours_offset(t) as \"offset\",to_char(t at time zone 'Asia/Beirut','DD Mon YYYY HH24:MI')||' '||maw3ady_private.hours_offset(t) label from (select maw3ady_private.hours_timed($1,$2) t) q",
              [vector.local, choice.offset],
            );
            assert.equal(row.utc, sqlUtc(choice.utc));
            assert.equal(row.offset, choice.offset);
            assert.equal(
              row.label,
              vector.labels[vector.choices.indexOf(choice)],
            );
            rows.push({ local: vector.local, ...row });
          }
          for (const offset of ["+02:00", "+03:00", "+04:00"].filter(
            (o) => !vector.choices.some((c) => c.offset === o),
          )) {
            await f.db.query("savepoint rejected_time");
            await assert.rejects(
              f.db.query("select maw3ady_private.hours_timed($1,$2)", [
                vector.local,
                offset,
              ]),
              (e) => e.code === "PT400" && e.message === "invalid_local_time",
            );
            await f.db.query("rollback to savepoint rejected_time");
          }
        }
        const days = [];
        for (const v of vectors.days) {
          const {
            rows: [r],
          } = await f.db.query(
            "select maw3ady_private.hours_iso(a) start,maw3ady_private.hours_iso(b) finish,extract(epoch from(b-a))/3600 hours from(select maw3ady_private.hours_day_boundary($1::date) a,maw3ady_private.hours_day_boundary($1::date+1) b) q",
            [v.date],
          );
          assert.equal(r.start, sqlUtc(v.start));
          assert.equal(r.finish, sqlUtc(v.end));
          assert.equal(Number(r.hours), v.hours);
          days.push({ date: v.date, ...r });
        }
        database.push({ sessionTimezone: host, timed: rows, days });
      }
    } finally {
      await f.db.query("rollback");
    }
    await save("calendar-host-database-results", database);
    check(
      "literal concrete UTC/offset/label, gap rejection, both folds and 23/25-hour boundaries agree in four Node hosts and four SQL session zones",
    );

    phase = "future API commands";
    const reviewer = await reviewActor(f),
      owner = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner, {
      name: "Fictional Calendar API",
    });
    const staff = await makeStaff(f, owner, shop),
      o = operations(f);
    const {
      rows: [clock],
    } = await f.db.query(
      "select clock_timestamp() now,to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') today,to_char((clock_timestamp() at time zone 'Asia/Beirut')::date+366,'YYYY-MM-DD') horizon,version() postgres",
    );
    for (const v of live)
      assert(
        v.start.slice(0, 10) > clock.today &&
          v.end.slice(0, 10) <= clock.horizon,
        "Refresh independent future literal fixtures before this focused acceptance; never bypass the write horizon",
      );
    const snapshot = async (target) => {
      const result = {};
      for (const table of [...hoursTables, ...scheduleTables])
        result[table] = (
          await f.db.query(
            `select to_jsonb(t) data from ${table} t where shop_id=$1 order by to_jsonb(t)::text`,
            [target.id],
          )
        ).rows;
      result.audit = (
        await f.db.query(
          "select to_jsonb(t) data from public.audit_log t where entity_id=$1 order by to_jsonb(t)::text",
          [target.id],
        )
      ).rows;
      return result;
    };
    const domains = [
      {
        name: "closure",
        create: (target, person, fields, key) =>
          f.rpc(owner.session, "create_owner_shop_closure", {
            shop_id: target.id,
            request_id: key,
            fields,
          }),
        detail: (target, person, receipt) =>
          f.rpc(owner.session, "owner_shop_closure_detail", {
            shop_id: target.id,
            closure_id: receipt.closure_id,
          }),
        table: "public.shop_closures",
        id: "closure_id",
        result: "closure",
      },
      {
        name: "time-off",
        create: (target, person, fields, key) =>
          o.create(owner, target, person, fields, key),
        detail: (target, person, receipt) =>
          o.detail(owner, target, person, receipt.time_off_id),
        table: "public.staff_time_off",
        id: "time_off_id",
        result: "time_off",
      },
    ];
    const retained = [];
    for (const d of domains) {
      for (const v of live) {
        const fields = fieldsFor(v),
          key = randomUUID(),
          receipt = ok(
            await d.create(shop, staff, fields, key),
            "future concrete " + d.name,
          );
        const detail = ok(
          await d.detail(shop, staff, receipt),
          "stored concrete facts",
        )[d.result];
        assert.equal(detail.starts_at, sqlUtc(v.utc));
        assert.equal(detail.ends_at, sqlUtc(v.utcEnd));
        const before = await snapshot(shop);
        assert.deepEqual(
          ok(await d.create(shop, staff, fields, key), "exact replay"),
          { ...receipt, replayed: true },
        );
        assert.deepEqual(
          await snapshot(shop),
          before,
          "exact replay preserves current/history/receipt/audit bytes",
        );
        retained.push({
          domain: d.name,
          id: receipt[d.id],
          key,
          fields,
          utc: v.utc,
          label: v.label,
        });
      }
      for (const v of vectors.days.filter(
        (v) => v.date.startsWith("2027-") && v.hours !== 24,
      )) {
        const receipt = ok(
          await d.create(
            shop,
            staff,
            {
              kind: "all_day",
              start_date: v.date,
              end_date: v.date,
              reason: null,
            },
            randomUUID(),
          ),
          "future all-day " + d.name,
        );
        const detail = ok(
          await d.detail(shop, staff, receipt),
          "all-day stored facts",
        )[d.result];
        assert.equal(detail.starts_at, sqlUtc(v.start));
        assert.equal(detail.ends_at, sqlUtc(v.end));
      }
      const before = await snapshot(shop);
      for (const fields of [
        { ...fieldsFor(live[0]), start_local: "2027-03-28T00:30" },
        { ...fieldsFor(live[0]), start_offset: "+02:00" },
        { ...fieldsFor(live[2]), start_offset: "+04:00" },
      ])
        denied(
          await d.create(shop, staff, fields, randomUUID()),
          400,
          "invalid_local_time",
        );
      assert.deepEqual(
        await snapshot(shop),
        before,
        "rejected conversions write no facts",
      );
    }
    const preserved = await snapshot(shop);
    check(
      "genuine future closure/time-off commands, independent UTC facts, explicit folds, 23/25-hour days, exact replay and no-write gap/offset denials",
    );

    phase = "four-zone real forms";
    browser = await chromium.launch({ channel: "msedge", headless: true });
    for (const timezoneId of hosts) {
      const c = await browser.newContext({
        timezoneId,
        viewport: { width: 390, height: 844 },
      });
      await withCapturedContext(
        c,
        async () => {
          const page = (activePage = await c.newPage()),
            errors = [];
          page.on("pageerror", () => errors.push("pageerror"));
          page.on("dialog", (dialog) => dialog.accept());
          await page.goto(options.appUrl + "/login");
          await page
            .getByLabel("Email address", { exact: true })
            .fill(owner.email);
          await page
            .getByLabel("Password", { exact: true })
            .fill(owner.password);
          await page
            .getByRole("button", { name: "Log in", exact: true })
            .click();
          await page.waitForURL("**/account");
          // Reuse the accepted API records read-only first; rendering must not rewrite them.
          for (const r of retained) {
            const url =
              r.domain === "closure"
                ? `/dashboard/hours/closures/${r.id}?shop=${shop.id}`
                : `/dashboard/staff/${staff}/time-off/${r.id}?shop=${shop.id}`;
            await page.goto(options.appUrl + url);
            await expect(page.locator("main.account-main")).toBeVisible();
            await expect(page.locator("main.account-main")).toContainText(
              r.label,
            );
            await expect(
              page.getByLabel("Start in Beirut", { exact: true }),
            ).toHaveValue(r.fields.start_local);
          }
          assert.deepEqual(
            await snapshot(shop),
            preserved,
            "all browser-zone retained reads preserve immutable facts",
          );
          // A distinct shop avoids exact-bound duplicate conflicts between browser contexts.
          const browserOwner = await f.account();
          const target = await approvedServiceShop(f, reviewer, browserOwner, {
            name: "Fictional Calendar " + timezoneId.replaceAll("/", " "),
          });
          const person = await makeStaff(f, browserOwner, target);
          await c.clearCookies();
          await page.goto(options.appUrl + "/login");
          await page
            .getByLabel("Email address", { exact: true })
            .fill(browserOwner.email);
          await page
            .getByLabel("Password", { exact: true })
            .fill(browserOwner.password);
          await page
            .getByRole("button", { name: "Log in", exact: true })
            .click();
          await page.waitForURL("**/account");
          for (const d of domains) {
            const newUrl =
              d.name === "closure"
                ? `/dashboard/hours/closures/new?shop=${target.id}`
                : `/dashboard/staff/${person}/time-off/new?shop=${target.id}`;
            for (const v of live) {
              phase = `${timezoneId} ${d.name} ${v.name}`;
              await page.goto(options.appUrl + newUrl);
              await page
                .getByLabel(
                  d.name === "closure" ? "Closure type" : "Time off type",
                  { exact: true },
                )
                .selectOption("timed");
              await page
                .getByLabel("Start in Beirut", { exact: true })
                .fill(v.start);
              await page
                .getByLabel("End in Beirut (exclusive)", { exact: true })
                .fill(v.end);
              if (v.name.includes("fold")) {
                const startChoice = page.getByLabel(
                  "Start in Beirut — Choose occurrence",
                  { exact: true },
                );
                const endChoice = page.getByLabel(
                  "End in Beirut (exclusive) — Choose occurrence",
                  { exact: true },
                );
                await expect(startChoice).toHaveValue("");
                await expect(endChoice).toHaveValue("");
                assert.equal(await startChoice.locator("option").count(), 3);
                await expect(startChoice).toContainText(
                  "2027-10-30T20:30:00.000Z",
                );
                await expect(startChoice).toContainText(
                  "2027-10-30T21:30:00.000Z",
                );
                await startChoice.selectOption(v.offset);
                await endChoice.selectOption(v.offset);
              } else {
                await expect(page.locator("main.account-main")).toContainText(
                  v.utc,
                );
                await expect(
                  page.getByText(
                    "This local time does not exist. Choose another time.",
                    { exact: true },
                  ),
                ).toHaveCount(0);
              }
              await page
                .getByRole("button", {
                  name: d.name === "closure" ? "Save closure" : "Save time off",
                  exact: true,
                })
                .click();
              await page.waitForURL(
                (url) =>
                  !url.pathname.endsWith("/new") &&
                  /\/[a-f0-9-]{36}$/.test(url.pathname),
              );
              await expect(page.locator("main.account-main")).toBeVisible();
              await expect(page.locator("main.account-main")).toContainText(
                v.label,
              );
              const { rows } = await f.db.query(
                `select id,starts_at,ends_at from ${d.table} where shop_id=$1 and fields->>'start_local'=$2 and fields->>'start_offset'=$3`,
                [target.id, v.start, v.offset],
              );
              assert.equal(rows.length, 1);
              assert.equal(rows[0].starts_at.toISOString(), v.utc);
              assert.equal(rows[0].ends_at.toISOString(), v.utcEnd);
              browserEvidence.push({
                timezoneId,
                domain: d.name,
                case: v.name,
                startsAt: v.utc,
                endsAt: v.utcEnd,
                explicitFold: v.name.includes("fold"),
              });
              if (v.name === "Paris host gap")
                await captureScheduleScreenshot(
                  page,
                  path.join(
                    options.artifactDir,
                    `calendar-${timezoneId.replaceAll("/", "-")}-${d.name}.png`,
                  ),
                );
            }
            for (const v of vectors.days.filter(
              (v) => v.date.startsWith("2027-") && v.hours !== 24,
            )) {
              phase = `${timezoneId} ${d.name} ${v.hours}-hour day`;
              await page.goto(options.appUrl + newUrl);
              await page
                .getByLabel("First date (inclusive)", { exact: true })
                .fill(v.date);
              await page
                .getByLabel("Last date (inclusive)", { exact: true })
                .fill(v.date);
              await page
                .getByRole("button", {
                  name: d.name === "closure" ? "Save closure" : "Save time off",
                  exact: true,
                })
                .click();
              await page.waitForURL(
                (url) =>
                  !url.pathname.endsWith("/new") &&
                  /\/[a-f0-9-]{36}$/.test(url.pathname),
              );
              const {
                rows: [row],
              } = await f.db.query(
                `select starts_at,ends_at from ${d.table} where shop_id=$1 and fields->>'kind'='all_day' and fields->>'start_date'=$2`,
                [target.id, v.date],
              );
              assert(row);
              assert.equal(row.starts_at.toISOString(), v.start);
              assert.equal(row.ends_at.toISOString(), v.end);
              browserEvidence.push({
                timezoneId,
                domain: d.name,
                case: `${v.hours}-hour day`,
                startsAt: v.start,
                endsAt: v.end,
              });
            }
            const before = await snapshot(target);
            await page.goto(options.appUrl + newUrl);
            await page
              .getByLabel(
                d.name === "closure" ? "Closure type" : "Time off type",
                { exact: true },
              )
              .selectOption("timed");
            await page
              .getByLabel("Start in Beirut", { exact: true })
              .fill("2027-03-28T00:30");
            await expect(
              page.getByText(
                "This local time does not exist. Choose another time.",
                { exact: true },
              ),
            ).toBeVisible();
            assert.deepEqual(await snapshot(target), before);
          }
          assert.deepEqual(errors, []);
        },
        captureFailure,
      );
      activePage = undefined;
    }
    check(
      "real closure/time-off forms under UTC, Beirut, New York and Paris: valid 02:xx writes, both explicit folds, true gap feedback, stored labels and unchanged history",
    );
    return {
      passed: true,
      checks,
      clock: {
        today: clock.today,
        horizon: clock.horizon,
        postgres: clock.postgres,
      },
      processes,
      database,
      browser: { version: browser.version(), cases: browserEvidence },
      retainedStateSha256: hash(preserved),
      events: f.events,
    };
  } catch (error) {
    throw await captureFailure(error);
  } finally {
    await fixtureCleanup(
      [
        [
          "close browser",
          async () => {
            if (browser) await browser.close();
          },
        ],
        ["close fixture", () => closeFixtureClient(f.db)],
      ],
      primaryFailure,
    );
    options.assertCleanDiagnostics(f.secrets.filter(Boolean));
  }
}
