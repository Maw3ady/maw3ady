import { chromium, expect } from "@playwright/test";
import {
  captureScheduleDom,
  captureScheduleScreenshot,
} from "./capture-diagnostics.mjs";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { formatInTimeZone } from "date-fns-tz";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, ok } from "../services/api.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";
import { modules, makeStaff, operations, claims } from "./fixtures.mjs";
import {
  bounded,
  fixtureCleanup,
  closeFixtureClient,
} from "../owner-staff/fixture-cleanup.mjs";

export async function run(options) {
  const f = await adminFixture(options),
    { p, cal } = await modules(),
    o = operations(f),
    checks = [],
    phases = [],
    navigation = [],
    diagnostics = [],
    contrast = [],
    screenshots = [];
  let browser,
    primaryFailure,
    activePage,
    activeContext,
    stage = "setup",
    previousToken,
    allowLeave = true,
    dialogs = 0;
  const known = new Map();
  const safePath = (url) => {
    const u = new URL(url);
    return {
      path: u.pathname.replace(
        /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,
        ":id",
      ),
      queryKeys: [...u.searchParams.keys()].sort(),
    };
  };
  const observe = async (label) => {
    const row = { phase: label, at: new Date().toISOString() };
    if (activeContext)
      try {
        const s = f.remember(
          await sessionFromCookies(await activeContext.cookies()),
        );
        row.tokenSecondsRemaining = Math.floor(
          s.expires_at - Date.now() / 1000,
        );
        row.sameTokenAsPrevious =
          previousToken === undefined || previousToken === s.access_token;
        previousToken = s.access_token;
      } catch {
        row.cookieSession = false;
      }
    phases.push(row);
  };
  const step = async (label) => {
    stage = label;
    console.log("Staff schedule browser: " + label);
    await observe(label);
  };
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account(),
      shop = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Schedule Studio",
      }),
      second = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Second Schedule Studio",
      });
    const longName = "N".repeat(100),
      id = await makeStaff(f, owner, shop, longName),
      sibling = await makeStaff(f, owner, shop),
      secondId = await makeStaff(f, owner, second);
    known.set(shop.id, new Set([id, sibling]));
    known.set(second.id, new Set([secondId]));
    f.secrets.push("Fictional private browser reason", "Unsent private reason");
    const today = (
      await f.db.query(
        "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') value",
      )
    ).rows[0].value;
    const base = (staff = id) => `/dashboard/staff/${staff}`,
      url = (tail, staff = id, s = shop) =>
        `${base(staff)}/${tail}?shop=${s.id}`;
    const refreshFixtureOwner = async () => {
      if (claims(owner.session).exp * 1000 < Date.now() + 25000)
        owner.session = await f.login(owner);
    };
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const make = async (legacy = false) => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      if (legacy)
        await c.addInitScript(() =>
          Object.defineProperty(window, "navigation", {
            value: undefined,
            configurable: true,
          }),
        );
      c.on("page", (page) => {
        page.on("console", (m) => {
          if (f.secrets.some((s) => s && m.text().includes(s)))
            diagnostics.push("sensitive-console");
        });
        page.on("pageerror", () => diagnostics.push("pageerror"));
        page.on("dialog", async (d) => {
          dialogs++;
          if (allowLeave) await d.accept();
          else await d.dismiss();
        });
        page.on("response", (r) => {
          const u = new URL(r.url());
          if (
            u.origin === options.appUrl &&
            /^\/(dashboard|account|login)/.test(u.pathname)
          )
            navigation.push({
              ...safePath(r.url()),
              at: new Date().toISOString(),
              status: r.status(),
              method: r.request().method(),
              document: r.request().isNavigationRequest(),
              rsc: r.request().headers().rsc === "1",
            });
        });
      });
      return c;
    };
    const oc = await make(),
      fc = await make(),
      ic = await make(),
      page = await oc.newPage(),
      fp = await fc.newPage(),
      ip = await ic.newPage();
    const visit = async (page, destination) => {
      activePage = page;
      activeContext = page.context();
      const r = await page.goto(options.appUrl + destination);
      ensure(
        r.headers()["cache-control"]?.includes("no-store"),
        "private no-store",
      );
    };
    const login = async (page, actor) => {
      activePage = page;
      activeContext = page.context();
      await page.goto(options.appUrl + "/login");
      await page.getByLabel("Email address", { exact: true }).fill(actor.email);
      await page.getByLabel("Password", { exact: true }).fill(actor.password);
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await page.waitForURL("**/account");
    };
    const saveDocument = async (page, button) => {
      await page.evaluate(() =>
        document.documentElement.setAttribute("data-schedule-outgoing", "yes"),
      );
      await button.click();
      await page.waitForFunction(
        () => !document.documentElement.hasAttribute("data-schedule-outgoing"),
      );
    };
    const responsive = async (page, label, primary) => {
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        ensure(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          label + " no horizontal overflow",
        );
        ensure(
          await page
            .locator("input:not([type=hidden]),select")
            .evaluateAll((nodes) => nodes.every((n) => n.labels?.length > 0)),
          label + " labelled fields",
        );
        if (primary)
          for (const state of ["normal", "hover", "focus"]) {
            await primary.evaluate((e) => e.blur());
            await page.mouse.move(0, 0);
            if (state === "hover") await primary.hover();
            if (state === "focus") {
              await primary.focus();
              await page.keyboard.press("Shift+Tab");
              await page.keyboard.press("Tab");
              await expect(primary).toBeFocused();
            }
            ensure(
              (await primary.evaluate((e) => e.matches(":hover"))) ===
                (state === "hover"),
              "isolated pointer state",
            );
            await primary.evaluate(async (e) => {
              await new Promise((r) =>
                requestAnimationFrame(() => requestAnimationFrame(r)),
              );
              await Promise.all(e.getAnimations().map((a) => a.finished));
            });
            const ratio = await primary.evaluate((e) => {
              const s = getComputedStyle(e);
              const lum = (c) => {
                const v = c
                  .match(/[\d.]+/g)
                  .slice(0, 3)
                  .map(Number)
                  .map((v) => v / 255)
                  .map((v) =>
                    v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
                  );
                return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
              };
              const a = lum(s.color),
                b = lum(s.backgroundColor);
              return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            });
            ensure(ratio >= 4.5, `${label} ${state} text contrast`);
            contrast.push({ width, label, state, ratio });
          }
        const file = `staff-schedules-${label}-${width}.png`;
        await captureScheduleScreenshot(
          page,
          path.join(options.artifactDir, file),
        );
        screenshots.push(file);
      }
    };
    await login(page, owner);
    await login(fp, foreign);
    await login(ip, owner);
    await step(
      "explicit target identity, tenant denial and independent unconfigured week",
    );
    for (const destination of [
      url("hours"),
      url("time-off"),
      url("time-off/new"),
    ]) {
      await visit(fp, destination);
      await expect(fp.locator("main [role=alert]")).toHaveText(
        "Hours are unavailable for this selection or session.",
      );
    }
    await visit(page, url("hours", id, second));
    await expect(page.locator("main [role=alert]")).toBeVisible();
    await visit(page, `${base()}?shop=${shop.id}`);
    await expect(
      page.getByRole("link", { name: "Weekly working hours", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Weekly working hours", exact: true })
      .click();
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    await expect(page.getByLabel("Sunday", { exact: true })).toBeEnabled();
    await expect(
      page.getByText(/Inactive staff can be configured/),
    ).toBeVisible();
    await page.getByLabel("Sunday", { exact: true }).selectOption("working");
    await page.getByLabel("Sunday Start 1", { exact: true }).fill("12:01");
    await page.getByLabel("Sunday End 1", { exact: true }).fill("14:09");
    await page
      .getByRole("button", { name: "Add interval Sunday", exact: true })
      .click();
    await page.getByLabel("Sunday Start 2", { exact: true }).fill("09:00");
    await page.getByLabel("Sunday End 2", { exact: true }).fill("12:01");
    await expect(
      page.getByRole("region", { name: "Normalized week preview" }),
    ).toContainText("09:00–14:09");
    const saveWeek = page.getByRole("button", {
      name: "Save complete week",
      exact: true,
    });
    await responsive(page, "weekly-long", saveWeek);
    const csrf = (await oc.cookies()).find((c) => /csrf$/.test(c.name));
    ensure(csrf, "CSRF cookie");
    f.secrets.push(csrf.value);
    let captured;
    const tamper = async (route) => {
      const r = route.request();
      if (r.method() === "POST" && r.headers()["next-action"]) {
        captured = { body: r.postData(), headers: r.headers() };
        await route.continue({
          postData: r.postData().replaceAll(csrf.value, "b".repeat(64)),
        });
      } else await route.continue();
    };
    await page.route("**/dashboard/staff/**", tamper);
    await saveWeek.click();
    await expect(page.locator("main [role=alert]")).toContainText(
      "could not be verified",
    );
    await expect(page.locator("main [role=alert]")).toBeFocused();
    await page.unroute("**/dashboard/staff/**", tamper);
    for (const origin of ["https://attacker.invalid", null]) {
      const r = await page.request.post(page.url(), {
        headers: {
          "next-action": captured.headers["next-action"],
          "content-type": captured.headers["content-type"],
          ...(origin ? { origin } : {}),
        },
        data: captured.body,
      });
      ensure(
        r.status() >= 400 || (await r.text()).includes('"code":"csrf"'),
        "origin denial",
      );
    }
    await refreshFixtureOwner();
    ensure(
      ok(await o.week(owner, shop, id), "CSRF no write").weekly_hours
        .version === 0,
      "CSRF no mutation",
    );
    await saveDocument(page, saveWeek);
    await expect(
      page.getByLabel("Sunday Start 1", { exact: true }),
    ).toHaveValue("09:00");
    await expect(
      page.getByLabel("Sunday Start 2", { exact: true }),
    ).toHaveCount(0);
    checks.push(
      "real protected week form, explicit targets, no-store/tenant denial, CSRF/Origin, normalized preview, responsive long names/labels/contrast and saved canonical week",
    );

    await step("whole-week conflict and memory-only navigation guards");
    await page
      .getByLabel("Monday", { exact: true })
      .selectOption("non_working");
    const external = p.emptyWeek();
    external[2] = { weekday: 2, state: "non_working", intervals: [] };
    await refreshFixtureOwner();
    ok(
      await o.save(owner, shop, id, external, 1),
      "concurrent browser fixture",
    );
    await page
      .getByRole("button", { name: "Save complete week", exact: true })
      .click();
    await expect(page.locator("main [role=alert]")).toContainText(
      "Someone changed these facts",
    );
    await expect(page.getByLabel("Monday", { exact: true })).toHaveValue(
      "non_working",
    );
    allowLeave = false;
    let n = dialogs;
    await page.getByRole("link", { name: "Time off", exact: true }).click();
    await expect.poll(() => dialogs).toBe(n + 1);
    await expect(page.getByLabel("Monday", { exact: true })).toHaveValue(
      "non_working",
    );
    n = dialogs;
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(n + 1);
    n = dialogs;
    await page.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(n + 1);
    allowLeave = true;
    await saveDocument(
      page,
      page.getByRole("button", {
        name: "Discard draft and reload current facts",
        exact: true,
      }),
    );
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "non_working",
    );
    await visit(page, url("hours", sibling));
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    checks.push(
      "whole-week conflict retains draft, link/reload/history guard and explicit discard, different staff target starts clean without inherited state",
    );

    await step(
      "all-day time off, private detail, correction, cancellation and explicit fold selection",
    );
    await visit(page, url("time-off/new"));
    await page
      .getByLabel("First date (inclusive)", { exact: true })
      .fill(cal.calendarAdd(today, 8));
    await page
      .getByLabel("Last date (inclusive)", { exact: true })
      .fill(cal.calendarAdd(today, 9));
    await page
      .getByLabel("Private reason (optional)", { exact: true })
      .fill("Fictional private browser reason");
    await responsive(
      page,
      "time-off",
      page.getByRole("button", { name: "Save time off", exact: true }),
    );
    await saveDocument(
      page,
      page.getByRole("button", { name: "Save time off", exact: true }),
    );
    const item = new URL(page.url()).pathname.split("/").at(-1);
    ensure(p.uuid.safeParse(item).success, "new period ID");
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toHaveValue("Fictional private browser reason");
    await page
      .getByLabel("Last date (inclusive)", { exact: true })
      .fill(cal.calendarAdd(today, 10));
    await saveDocument(
      page,
      page.getByRole("button", { name: "Save time off", exact: true }),
    );
    await page
      .getByRole("checkbox", { name: /I understand cancellation is permanent/ })
      .check();
    await saveDocument(
      page,
      page.getByRole("button", { name: "Cancel time off", exact: true }),
    );
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Cancel time off", exact: true }),
    ).toHaveCount(0);
    await visit(page, url("time-off") + "&filter=cancelled");
    await expect(page.locator("main")).not.toContainText(
      "Fictional private browser reason",
    );
    await expect(
      page.getByRole("link", { name: new RegExp(cal.calendarAdd(today, 8)) }),
    ).toBeVisible();
    await responsive(page, "time-off-list");
    let fold;
    for (let n = 1; n <= 366; n++) {
      const d = cal.calendarAdd(today, n);
      if (cal.timeChoices(d + "T23:30").length === 2) {
        fold = d;
        break;
      }
    }
    ensure(fold, "future fold fixture in horizon");
    await visit(page, url("time-off/new"));
    await page
      .getByLabel("Time off type", { exact: true })
      .selectOption("timed");
    await page
      .getByLabel("Start in Beirut", { exact: true })
      .fill(fold + "T23:30");
    await page
      .getByLabel("End in Beirut (exclusive)", { exact: true })
      .fill(fold + "T23:30");
    const startOccurrence = page.getByLabel(
        "Start in Beirut — Choose occurrence",
        { exact: true },
      ),
      endOccurrence = page.getByLabel(
        "End in Beirut (exclusive) — Choose occurrence",
        { exact: true },
      );
    await expect(startOccurrence).toHaveValue("");
    await expect(endOccurrence).toHaveValue("");
    await startOccurrence.selectOption("+03:00");
    await endOccurrence.selectOption("+02:00");
    await saveDocument(
      page,
      page.getByRole("button", { name: "Save time off", exact: true }),
    );
    await expect(
      page.getByLabel("Start in Beirut — Choose occurrence", { exact: true }),
    ).toHaveValue("+03:00");
    checks.push(
      "all-day browser create/correct/cancel, terminal read-only facts, private reason absent from list and mandatory distinct fold occurrence choices",
    );

    await step(
      "dropped committed response, exact payload across archive and trial expiry",
    );
    await visit(page, url("time-off/new", sibling));
    await page
      .getByLabel("First date (inclusive)", { exact: true })
      .fill(cal.calendarAdd(today, 20));
    await page
      .getByLabel("Last date (inclusive)", { exact: true })
      .fill(cal.calendarAdd(today, 20));
    const count = async () =>
      (
        await f.db.query(
          "select count(*)::int n from public.staff_time_off where staff_id=$1",
          [sibling],
        )
      ).rows[0].n;
    const payloadOf = async (req) => {
      const form = await new Response(req.postDataBuffer(), {
        headers: { "Content-Type": req.headers()["content-type"] },
      }).formData();
      const entries = [...form.entries()].filter(([k]) =>
        /(?:^|_)payload$/.test(k),
      );
      ensure(
        entries.length === 1 && typeof entries[0][1] === "string",
        "single payload",
      );
      return entries[0][1];
    };
    const before = await count();
    let lost = false,
      firstPayload;
    const lose = async (route) => {
      const req = route.request();
      if (!lost && req.method() === "POST" && req.headers()["next-action"]) {
        lost = true;
        firstPayload = await payloadOf(req);
        await route.fetch();
        await observe("committed response before abort");
        await route.abort("failed");
      } else await route.continue();
    };
    await page.route("**/dashboard/staff/**", lose);
    await page
      .getByRole("button", { name: "Save time off", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeEnabled();
    await page.unroute("**/dashboard/staff/**", lose);
    ensure(
      lost && (await count()) === before + 1,
      "lost response committed once",
    );
    allowLeave = false;
    n = dialogs;
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(n + 1);
    n = dialogs;
    await page.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(n + 1);
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeVisible();
    await refreshFixtureOwner();
    ok(
      await f.rpc(owner.session, "change_owner_staff", {
        request_id: randomUUID(),
        shop_id: shop.id,
        staff_id: sibling,
        expected_version: 1,
        change: { operation: "archive" },
      }),
      "archive after lost response",
    );
    const originalTrial = (
      await f.db.query(
        "select s.created_at::text created_at,u.trial_started_at::text trial_started_at,u.trial_ends_at::text trial_ends_at from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
        [shop.id],
      )
    ).rows[0];
    let same = false;
    const inspect = async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"])
        same = (await payloadOf(req)) === firstPayload;
      await route.continue();
    };
    let trialFailure;
    try {
      await f.db.query(
        "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
        [shop.id],
      );
      await f.db.query(
        "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
        [shop.id],
      );
      await page.route("**/dashboard/staff/**", inspect);
      await saveDocument(
        page,
        page.getByRole("button", { name: "Retry exact request", exact: true }),
      );
      await page.unroute("**/dashboard/staff/**", inspect);
      ensure(
        same && (await count()) === before + 1,
        "exact replay no duplicate",
      );
      await expect(
        page.getByLabel("Private reason (optional)", { exact: true }),
      ).toBeDisabled();
      await expect(page.getByText(/Your trial has ended/)).toBeVisible();
      await expect(
        page.getByText(/Archived staff: saved schedules/),
      ).toBeVisible();
    } catch (error) {
      trialFailure = error;
      throw error;
    } finally {
      await fixtureCleanup(
        [
          [
            "restore shop clock",
            () =>
              f.db.query("update public.shops set created_at=$2 where id=$1", [
                shop.id,
                originalTrial.created_at,
              ]),
          ],
          [
            "restore original trial dates",
            () =>
              f.db.query(
                "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
                [
                  shop.id,
                  originalTrial.trial_started_at,
                  originalTrial.trial_ends_at,
                ],
              ),
          ],
        ],
        trialFailure,
      );
    }
    allowLeave = true;
    checks.push(
      "dropped committed response, memory-frozen exact payload/key, reload/history warning and recovery after both archive and original-trial expiry without duplicate writes",
    );

    await step(
      "genuine future period starts while its committed response is lost",
    );
    await visit(page, url("time-off/new"));
    const now = Number(
      (
        await f.db.query(
          "select extract(epoch from clock_timestamp())*1000 value",
        )
      ).rows[0].value,
    );
    const starts = Math.ceil((now + 35000) / 60000) * 60000;
    await page
      .getByLabel("Time off type", { exact: true })
      .selectOption("timed");
    await page
      .getByLabel("Start in Beirut", { exact: true })
      .fill(formatInTimeZone(starts, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"));
    await page
      .getByLabel("End in Beirut (exclusive)", { exact: true })
      .fill(
        formatInTimeZone(starts + 60000, "Asia/Beirut", "yyyy-MM-dd'T'HH:mm"),
      );
    const startedCount = async () =>
      (
        await f.db.query(
          "select count(*)::int n from public.staff_time_off where staff_id=$1",
          [id],
        )
      ).rows[0].n;
    const beforeStartCount = await startedCount();
    lost = false;
    firstPayload = undefined;
    await page.route("**/dashboard/staff/**", lose);
    await page
      .getByRole("button", { name: "Save time off", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeEnabled();
    await page.unroute("**/dashboard/staff/**", lose);
    ensure(
      lost && (await startedCount()) === beforeStartCount + 1,
      "future timed lost response committed once",
    );
    const startedPayload = JSON.parse(firstPayload);
    const stored = (
      await f.db.query(
        "select t.id,t.starts_at::text starts_at,t.ends_at::text ends_at from public.staff_time_off t join maw3ady_private.staff_schedule_mutations r on r.time_off_id=t.id where r.request_id=$1",
        [startedPayload.request_id],
      )
    ).rows[0];
    const cutoffDeadline = Date.now() + 100000;
    console.log(
      "Staff schedule browser: awaiting actual stored start for exact receipt recovery",
    );
    while (
      (
        await f.db.query(
          "select clock_timestamp()<$1::timestamptz before_start",
          [stored.starts_at],
        )
      ).rows[0].before_start
    ) {
      ensure(Date.now() < cutoffDeadline, "real future start deadline");
      await new Promise((r) => setTimeout(r, 200));
    }
    same = false;
    await page.route("**/dashboard/staff/**", inspect);
    await saveDocument(
      page,
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    );
    await page.unroute("**/dashboard/staff/**", inspect);
    ensure(
      same && (await startedCount()) === beforeStartCount + 1,
      "same timed payload recovered after start without duplicate",
    );
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByText(
        /Started — changes unavailable|Past — changes unavailable/,
      ),
    ).toBeVisible();
    await step("stored detail and weekly facts during conversion failure");
    const zoneDefinition = (
      await f.db.query(
        "select pg_get_functiondef('maw3ady_private.hours_zone()'::regprocedure) value",
      )
    ).rows[0].value;
    let zoneFailure;
    try {
      await f.db.query(
        "grant maw3ady_hours_read to postgres with inherit true,set true",
      );
      await f.db.query(
        "create or replace function maw3ady_private.hours_zone() returns boolean language sql stable set search_path='' return false",
      );
      await visit(page, url(`time-off/${stored.id}`));
      await expect(
        page.getByText(/Timezone conversion is unavailable/),
      ).toBeVisible();
      await expect(
        page.getByLabel("Start in Beirut", { exact: true }),
      ).toHaveValue(startedPayload.fields.start_local);
      await expect(
        page.getByLabel("Start in Beirut", { exact: true }),
      ).toBeDisabled();
      await visit(page, url("hours"));
      await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
        "non_working",
      );
      await expect(page.getByLabel("Tuesday", { exact: true })).toBeDisabled();
      await visit(page, url("time-off"));
      await expect(page.locator("main [role=alert]")).toContainText(
        "Timezone conversion is unavailable",
      );
    } catch (error) {
      zoneFailure = error;
      throw error;
    } finally {
      await fixtureCleanup(
        [
          ["restore zone helper", () => f.db.query(zoneDefinition)],
          [
            "revoke fixture role",
            () => f.db.query("revoke maw3ady_hours_read from postgres"),
          ],
        ],
        zoneFailure,
      );
    }
    checks.push(
      "genuine future period starts during frozen dropped-response retry; exact recovery retains started read-only view; conversion failure preserves stored details/week and fails unresolved list closed",
    );

    await step(
      "second shop, refresh margin, legacy navigation and affected routes",
    );
    await visit(page, url("hours", secondId, second));
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    await expect(page.getByLabel("Sunday", { exact: true })).toBeEnabled();
    const session = f.remember(await sessionFromCookies(await oc.cookies()));
    const deadline = Date.now() + 180000;
    while (session.expires_at - Date.now() / 1000 > 35) {
      ensure(Date.now() < deadline, "refresh margin deadline");
      await new Promise((r) => setTimeout(r, 250));
    }
    await visit(page, url("time-off", secondId, second));
    await expect(
      page.getByText("No time off overlaps these dates.", { exact: true }),
    ).toBeVisible();
    await observe("actual second-shop read at refresh margin");
    const lc = await make(true),
      lp = await lc.newPage();
    await login(lp, owner);
    await visit(lp, `${base(secondId, second)}?shop=${second.id}`);
    await lp
      .getByRole("link", { name: "Weekly working hours", exact: true })
      .click();
    await expect(lp.getByLabel("Sunday", { exact: true })).toBeEnabled();
    await lp.getByLabel("Sunday", { exact: true }).focus();
    await lp.keyboard.press("ArrowDown");
    await expect(lp.getByLabel("Sunday", { exact: true })).toHaveValue(
      "non_working",
    );
    ensure(
      await lp.evaluate(() => navigator.userActivation.hasBeenActive),
      "trusted activation before legacy beforeunload",
    );
    allowLeave = false;
    n = dialogs;
    await lp.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(n + 1);
    await expect(lp.getByLabel("Sunday", { exact: true })).toHaveValue(
      "non_working",
    );
    allowLeave = true;
    await visit(page, `${base()}?shop=${shop.id}`);
    await expect(
      page.getByRole("checkbox", {
        name: /Saved working hours and time off become read-only/,
      }),
    ).toBeVisible();
    for (const [destination, title] of [
      ["/dashboard/services?shop=" + shop.id, "Private service catalog"],
      ["/dashboard/hours?shop=" + shop.id, "Opening hours & closures"],
      ["/dashboard/staff?shop=" + shop.id, "Private staff catalog"],
    ]) {
      await visit(page, destination);
      await expect(
        page.getByRole("heading", { name: title, exact: true }),
      ).toBeVisible();
    }
    ensure(
      await page.evaluate(
        () => localStorage.length === 0 && sessionStorage.length === 0,
      ),
      "no Web Storage",
    );
    const ended = f.remember(await sessionFromCookies(await oc.cookies()));
    ensure(
      (
        await f.request("/auth/v1/logout?scope=local", {
          token: ended.access_token,
          method: "POST",
        })
      ).status === 204,
      "local logout",
    );
    await visit(page, url("hours", secondId, second));
    await page.waitForURL("**/login**");
    await visit(ip, url("hours", secondId, second));
    await expect(ip.getByLabel("Sunday", { exact: true })).toBeEnabled();
    checks.push(
      "second-shop clean state and actual refresh-margin read, legacy history guard, archive disclosure/affected catalog-hours-service routes, no Web Storage, local logout and independent session",
    );
    ensure(!diagnostics.length, "no page errors or sensitive console");
    await options.assertCleanDiagnostics(f.secrets);
    return { checks, phases, navigation, contrast, screenshots, diagnostics };
  } catch (error) {
    primaryFailure = error;
    const facts = {
      at: new Date().toISOString(),
      stage,
      diagnosticScope: "actual failure page captured before later probes",
      phases,
      navigation: navigation.slice(-40),
    };
    const probe = async (label, fn) => {
      const row = { startedAt: new Date().toISOString() };
      facts[label] = row;
      try {
        await bounded(() => fn(row), 6000);
        row.captured = true;
      } catch {
        row.captured = false;
      }
      row.finishedAt = new Date().toISOString();
    };
    if (activePage) {
      Object.assign(facts, safePath(activePage.url()));
      await Promise.allSettled([
        probe("failureDom", async (row) => {
          const capture = await captureScheduleDom(activePage, f.secrets);
          row.at = capture.at;
          row.hasMain = capture.hasMain;
          await fs.writeFile(
            path.join(options.artifactDir, "staff-schedules-failure-dom.html"),
            capture.dom,
          );
        }),
        probe("failureScreenshot", async (row) => {
          row.location = safePath(activePage.url());
          await captureScheduleScreenshot(
            activePage,
            path.join(options.artifactDir, "staff-schedules-failure.png"),
          );
        }),
      ]);
      await probe("selectors", async (row) => {
        row.alertCount = await activePage.locator("main [role=alert]").count();
        row.sundayCount = await activePage
          .getByLabel("Sunday", { exact: true })
          .count();
        row.retryCount = await activePage
          .getByRole("button", { name: "Retry exact request", exact: true })
          .count();
      });
    }
    let session;
    if (activeContext)
      await probe("cookieSession", async (row) => {
        session = f.remember(
          await sessionFromCookies(await activeContext.cookies()),
        );
        row.tokenSecondsRemaining = Math.floor(
          session.expires_at - Date.now() / 1000,
        );
        row.sameTokenAsLastObservation = previousToken === session.access_token;
      });
    if (session) {
      await probe("laterProviderProbe", async (row) => {
        row.status = (
          await f.request("/auth/v1/user", { token: session.access_token })
        ).status;
      });
      const u = new URL(activePage.url()),
        shop = u.searchParams.get("shop"),
        staff = u.pathname.split("/")[3];
      if (known.get(shop)?.has(staff))
        await probe("laterWeekProbe", async (row) => {
          const r = await f.rpc(session, "owner_staff_weekly_hours", {
            shop_id: shop,
            staff_id: staff,
          });
          row.status = r.status;
          row.code = r.data?.code ?? null;
          row.schema = p.weeklySchema.safeParse(r.data).success;
        });
    }
    await fs.writeFile(
      path.join(options.artifactDir, "staff-schedules-browser-failure.json"),
      JSON.stringify(facts, null, 2),
    );
    let message = String(error.message).replace(
      /[a-zA-Z0-9_.+-]+@example\.test/g,
      "[fixture email]",
    );
    for (const s of f.secrets)
      if (s) message = message.replaceAll(s, "[redacted fixture value]");
    const wrapped = Error(
      `Staff schedules browser ${stage}: ${message}; immediate artifacts retained`,
    );
    primaryFailure = wrapped;
    throw wrapped;
  } finally {
    await fixtureCleanup(
      [
        [
          "close browser",
          async () => {
            if (browser) await browser.close();
          },
        ],
        ["close browser fixture", () => closeFixtureClient(f.db)],
      ],
      primaryFailure,
    );
  }
}
