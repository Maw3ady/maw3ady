import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import {
  setup,
  install,
  fixture,
  makeContext,
  diagnostic,
  claims,
  entitlementFixture,
} from "./fixtures.mjs";
import { vectors } from "./vectors.mjs";
import { liveCalendarFromDatabase } from "./live-calendar.mjs";
import {
  captureScheduleDom,
  captureScheduleScreenshot,
} from "../owner-staff-schedules/capture-diagnostics.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";

export async function run(options) {
  const { f, reviewer, owner, context: c } = await setup(options),
    checks = [],
    navigation = [],
    interceptions = [],
    contrast = [],
    screenshots = [],
    qualifications = [];
  let stage = "setup",
    browser,
    page;
  const check = (s) => {
    stage = s;
    checks.push(s);
    console.log("Availability browser: " + s);
  };
  try {
    const live = await liveCalendarFromDatabase(f.db),
      ordinary = live.vector(vectors[0]);
    await install(f, c, ordinary);
    const other = await makeContext(f, reviewer, owner),
      foreign = await f.account();
    await install(f, other, live.vector(vectors[2]));
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      timezoneId: "America/New_York",
    });
    const independent = await browser.newContext({ timezoneId: "UTC" }),
      foreignContext = await browser.newContext();
    page = await context.newPage();
    const ip = await independent.newPage(),
      fp = await foreignContext.newPage();
    const errors = [];
    for (const p of [page, ip, fp]) {
      p.on("requestfailed", (request) => {
        const url = new URL(request.url());
        if (url.origin === options.appUrl)
          navigation.push({
            context: [page, ip, fp].indexOf(p),
            path: url.pathname.replace(
              /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,
              ":id",
            ),
            queryKeys: [...url.searchParams.keys()],
            method: request.method(),
            failed: true,
          });
      });
      p.on("pageerror", (e) => errors.push(e.name));
      p.on("console", (m) => {
        if (
          f.secrets.some((s) => s && m.text().includes(s)) ||
          m.text().includes("PRIVATE_PREVIEW_REASON")
        )
          errors.push("sensitive-console");
      });
      p.on("response", (r) => {
        const u = new URL(r.url());
        if (u.origin === options.appUrl)
          navigation.push({
            path: u.pathname.replace(
              /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,
              ":id",
            ),
            queryKeys: [...u.searchParams.keys()],
            status: r.status(),
            method: r.request().method(),
            context: [page, ip, fp].indexOf(p),
          });
      });
    }
    const login = async (p, actor) => {
      await p.goto(options.appUrl + "/login");
      await p.getByLabel("Email address", { exact: true }).fill(actor.email);
      await p.getByLabel("Password", { exact: true }).fill(actor.password);
      await p.getByRole("button", { name: "Log in", exact: true }).click();
      await p.waitForURL("**/account");
      f.remember(await sessionFromCookies(await p.context().cookies()));
    };
    const visit = async (p, shop = c) => {
      const response = await p.goto(
        `${options.appUrl}/dashboard/schedule-fit?shop=${shop.shop.id}`,
      );
      assert(response.headers()["cache-control"].includes("no-store"));
      assert.equal(response.headers().etag, undefined);
    };
    const select = async (p, shop = c, date = live.monday) => {
      if (
        (await p.getByLabel("Shop", { exact: true }).inputValue()) !==
        shop.shop.id
      )
        await p.getByLabel("Shop", { exact: true }).selectOption(shop.shop.id);
      await expect(
        p.getByLabel("Active service", { exact: true }),
      ).toBeEnabled();
      await p
        .getByLabel("Active service", { exact: true })
        .selectOption(shop.service);
      await p.getByLabel("Start date in Beirut", { exact: true }).fill(date);
    };
    const submit = (p) =>
      p
        .getByRole("button", {
          name: /^(Preview schedule fit|Refresh preview)$/,
        })
        .click();
    await login(page, owner);
    await login(ip, owner);
    await login(fp, foreign);
    await visit(fp);
    await expect(fp.locator("main [role=alert]")).toHaveText(
      "This preview is not accessible for the selected shop.",
    );
    await page.goto(`${options.appUrl}/dashboard?shop=${c.shop.id}`);
    await page
      .getByRole("link", { name: "Schedule-fit preview", exact: true })
      .click();
    await select(page);
    const firstReply = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/owner/schedule-fit" &&
        r.request().method() === "POST",
    );
    await submit(page);
    const firstPreview = await (await firstReply).json();
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    await expect(page.getByRole("status")).toHaveText(
      "Schedule-fit preview refreshed. Review the matching times below.",
    );
    await expect(
      page.getByText(
        "These times fit the configured shop and staff schedules. Appointments, resources and add-ons are not checked. Nothing is reserved.",
        { exact: true },
      ),
    ).toBeVisible();
    assert.equal(
      await page.getByRole("button", { name: /book|reserve/i }).count(),
      0,
    );
    const snapshot = page
      .locator(".schedule-fit-results > p")
      .filter({ hasText: /^Snapshot time \(UTC\):/ })
      .locator("time");
    await expect(snapshot).toHaveAttribute(
      "datetime",
      firstPreview.evaluated_at,
    );
    await expect(snapshot).toHaveText(firstPreview.evaluated_at);
    await expect(
      page.locator(
        `.schedule-fit-results time[datetime="${live.instant("2026-11-02T07:00:00.000Z")}"]`,
      ),
    ).toHaveText(
      `${new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(live.monday))} 09:00 ${live.offset}`,
    );
    const firstCandidate = page.locator(".schedule-fit-results li").first();
    await expect(
      firstCandidate
        .locator("p")
        .filter({ hasText: /^Service ends:/ })
        .locator("time"),
    ).toHaveAttribute("datetime", live.instant("2026-11-02T07:30:00.000Z"));
    await expect(
      firstCandidate
        .locator("p")
        .filter({ hasText: /^Required interval ends \(including buffer\):/ })
        .locator("time"),
    ).toHaveAttribute("datetime", live.instant("2026-11-02T07:45:00.000Z"));
    const refreshReply = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/owner/schedule-fit" &&
        r.request().method() === "POST",
    );
    await submit(page);
    const refreshedPreview = await (await refreshReply).json();
    assert(
      Date.parse(refreshedPreview.evaluated_at) >
        Date.parse(firstPreview.evaluated_at),
    );
    await expect(snapshot).toHaveAttribute(
      "datetime",
      refreshedPreview.evaluated_at,
    );
    await expect(snapshot).toHaveText(refreshedPreview.evaluated_at);
    check(
      "protected dashboard entry, tenant denial, E1 literal UTC/Beirut labels and persistent limitations in a foreign browser timezone",
    );
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      assert(
        await page
          .locator("input:not([type=hidden]),select")
          .evaluateAll((nodes) => nodes.every((n) => n.labels.length)),
      );
      const button = page.getByRole("button", {
        name: "Refresh preview",
        exact: true,
      });
      for (const state of ["normal", "hover", "focus"]) {
        await page.mouse.move(0, 0);
        await button.evaluate((e) => e.blur());
        if (state === "hover") await button.hover();
        if (state === "focus") {
          await button.focus();
          await page.keyboard.press("Shift+Tab");
          await page.keyboard.press("Tab");
          await expect(button).toBeFocused();
        }
        await button.evaluate(async (e) => {
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          );
          await Promise.all(e.getAnimations().map((a) => a.finished));
        });
        const ratio = await button.evaluate((e) => {
          const s = getComputedStyle(e);
          const lum = (c) => {
            const v = c
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map(Number)
              .map((x) => x / 255)
              .map((x) =>
                x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
              );
            return v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722;
          };
          const a = lum(s.color),
            b = lum(s.backgroundColor);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        });
        assert(ratio >= 4.5);
        contrast.push({ width, state, ratio });
      }
      const file = `availability-results-${width}.png`;
      await captureScheduleScreenshot(
        page,
        path.join(options.artifactDir, file),
      );
      screenshots.push(file);
    }
    check(
      "320/390/1440 layout, labelled controls, keyboard focus and measured normal/hover/focus contrast",
    );
    await page.getByLabel("Start date in Beirut").fill(live.date("2026-11-03"));
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    await submit(page);
    await expect(page.getByRole("status")).toHaveText(
      "No matching schedule times for this selection",
    );
    await page
      .getByLabel("Start date in Beirut")
      .fill(
        new Date(Date.parse(live.today) + 31 * 86400000)
          .toISOString()
          .slice(0, 10),
      );
    await submit(page);
    await expect(page.locator("#preview-error")).toContainText(
      "Choose a valid service",
    );
    await expect(page.getByLabel("Start date in Beirut")).toHaveAttribute(
      "aria-describedby",
      "preview-error",
    );
    await page.getByLabel("Start date in Beirut").fill(live.monday);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    await page.reload();
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    assert.deepEqual(
      await page.evaluate(() => ({
        local: Object.keys(localStorage),
        session: Object.keys(sessionStorage),
      })),
      { local: [], session: [] },
    );
    check(
      "empty/error states, error association, selector invalidation, reload and memory-only results",
    );

    // The server rejects an actual 51-assignee configuration, not a mocked API.
    const extras = await fixture(f, async (db) => {
      const ids = (
        await db.query(
          "insert into public.staff(shop_id,name,is_active,created_by,updated_by,created_at,updated_at) select $1,'Fictional limit staff',true,$2,$2,clock_timestamp(),clock_timestamp() from generate_series(1,49) returning id",
          [c.shop.id, owner.id],
        )
      ).rows.map((r) => r.id);
      await db.query(
        "insert into public.staff_services(shop_id,staff_id,service_id) select $1,unnest($2::uuid[]),$3",
        [c.shop.id, ids, c.service],
      );
      return ids;
    });
    await select(page);
    await submit(page);
    await expect(page.locator("#preview-error")).toContainText(
      "exceeds the preview limits",
    );
    await page.getByLabel("Staff", { exact: true }).selectOption(c.staff[0]);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_services where shop_id=$1 and staff_id=any($2)",
        [c.shop.id, extras],
      ),
    );
    const restoreTrial = await entitlementFixture(f, c, "expired");
    try {
      await visit(page);
      await select(page);
      await submit(page);
      await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
      await expect(
        page.getByText(/Preview access does not restore editing rights/),
      ).toBeVisible();
    } finally {
      await restoreTrial();
    }
    check(
      "real over-limit UI, explicit-person escape and retained post-trial read disclosure",
    );

    const clock = (
      await f.db.query(
        "select statement_timestamp() now,(statement_timestamp() at time zone 'Asia/Beirut')::date::text today",
      )
    ).rows[0];
    if (
      Date.parse("2026-10-24T20:15:00Z") > new Date(clock.now).getTime() &&
      Date.parse("2026-10-24") - Date.parse(clock.today) <= 30 * 86400000
    ) {
      await install(f, c, vectors[6]);
      await visit(page);
      await select(page, c, "2026-10-24");
      await submit(page);
      await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
      await expect(
        page.getByText("— First occurrence", { exact: true }),
      ).toHaveCount(2);
      await expect(
        page.getByText("— Second occurrence", { exact: true }),
      ).toHaveCount(2);
      await expect(
        page
          .locator(
            '.schedule-fit-results time[datetime="2026-10-24T20:30:00.000Z"]',
          )
          .first(),
      ).toHaveText("24 Oct 2026 23:30 +03:00");
      await expect(
        page
          .locator(
            '.schedule-fit-results time[datetime="2026-10-24T21:30:00.000Z"]',
          )
          .first(),
      ).toHaveText("24 Oct 2026 23:30 +02:00");
      const foldImage = "availability-fold.png";
      await captureScheduleScreenshot(
        page,
        path.join(options.artifactDir, foldImage),
      );
      screenshots.push(foldImage);
      await install(f, c, vectors[8]);
      await submit(page);
      await expect(page.locator(".schedule-fit-results li")).toHaveCount(2);
      await expect(
        page.getByText("— Second occurrence", { exact: true }),
      ).toHaveCount(2);
      check(
        "both genuine fold occurrences, independent offsets, and surviving second-occurrence labels",
      );
    } else {
      qualifications.push({
        requirement: "genuine fold browser occurrence labels",
        fresh: false,
        reason:
          "Literal 2026-10-24 fold is outside the current future-start/30-day contract",
        earlierEvidence:
          "maw3ady-identity-20261024145647-d66710/availability-browser-results.json",
        reuseRequires:
          "Exact relevant input and unchanged render/calendar mapping in AVAILABILITY.md; this run alone does not prove the fold UI",
      });
      console.log(
        "Availability browser qualification: literal fold cannot be repeated now; retain explicit historical evidence mapping.",
      );
    }

    await install(f, c, ordinary);
    await visit(page);
    await select(page);
    let release, reached;
    const ready = new Promise((r) => (reached = r)),
      hold = new Promise((r) => (release = r));
    let intercepted = false;
    await page.route("**/api/owner/schedule-fit", async (route) => {
      if (intercepted) return route.continue();
      intercepted = true;
      const response = await route.fetch();
      reached();
      await hold;
      await route.fulfill({ response }).catch(() => {});
    });
    await submit(page);
    await ready;
    await page.getByLabel("Start date in Beirut").fill(live.date("2026-11-03"));
    await submit(page);
    await expect(page.getByRole("status")).toHaveText(
      "No matching schedule times for this selection",
    );
    release();
    await page.unroute("**/api/owner/schedule-fit");
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(0);
    await page.getByLabel("Shop", { exact: true }).selectOption(other.shop.id);
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    await select(page, other);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(1);
    await visit(page, c);
    await expect(page.getByLabel("Shop", { exact: true })).toHaveValue(
      c.shop.id,
    );
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    check(
      "out-of-order responses, in-memory shop switch and full-document query navigation clear old context",
    );

    stage = "selector transport failure and genuine retry";
    const firstServices = page.getByRole("button", {
      name: "First services",
      exact: true,
    });
    // A fresh document begins two selector actions. Finish that initial load
    // before faulting the explicit pagination action, otherwise the click can
    // become a successful retry of an earlier, accidentally aborted load.
    await expect(
      page.locator(`#preview-service option[value="${c.service}"]`),
    ).toHaveCount(1);
    await expect(firstServices).toBeEnabled();
    await expect(
      page.getByLabel("Active service", { exact: true }),
    ).toBeEnabled();
    await select(page);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    let broken = false;
    await page.route("**/dashboard/schedule-fit**", (route) => {
      if (!broken && route.request().headers()["next-action"]) {
        broken = true;
        interceptions.push({
          context: 0,
          path: "/dashboard/schedule-fit",
          action: "explicit selector",
          aborted: true,
        });
        return route.abort("failed");
      }
      return route.continue();
    });
    const failedSelector = page.waitForEvent("requestfailed", {
      predicate: (request) =>
        !!request.headers()["next-action"] &&
        new URL(request.url()).pathname === "/dashboard/schedule-fit",
    });
    await firstServices.click();
    await failedSelector;
    assert.equal(broken, true, "The explicit selector action was aborted");
    await expect(page.locator("#preview-error")).toContainText(
      "could not be completed",
    );
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    await expect(page.locator("form.auth-form")).toHaveAttribute(
      "aria-busy",
      "false",
    );
    await expect(
      page.getByRole("button", { name: "First services", exact: true }),
    ).toBeEnabled();
    await page.unroute("**/dashboard/schedule-fit**");
    await page
      .getByRole("button", { name: "First services", exact: true })
      .click();
    await select(page);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    check(
      "selector transport failure releases controls and a genuine retry recovers",
    );
    stage = "full-document departure and history return";
    await page.evaluate(() => {
      window.addEventListener("pageshow", (event) => {
        document.documentElement.dataset.previewTestRestored = String(
          event.persisted,
        );
      });
    });
    await page.goto(options.appUrl + "/account");
    await page.goBack();
    await expect(
      page.getByRole("heading", { name: "Schedule-fit preview", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".schedule-fit-results")).toHaveCount(0);
    await expect(
      page.getByLabel("Active service", { exact: true }),
    ).toHaveValue("");
    const restored = await page
      .locator("html")
      .getAttribute("data-preview-test-restored");
    if (restored === "true") {
      await expect(page.getByLabel("Shop", { exact: true })).toHaveValue("");
      await expect(
        page.getByLabel("Start date in Beirut", { exact: true }),
      ).toHaveValue("");
    }
    qualifications.push({
      requirement: "history return",
      actualBfcacheRestore: restored === "true",
      note: "Actual navigation recorded; deterministic pagehide/pageshow and late-request clearing also have component tests",
    });
    await select(page);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    check(
      "full-document departure/history return clears old results and service selection; new explicit preview succeeds",
    );
    stage =
      "genuine refresh-margin navigation and completed current-session logout";
    const session = f.remember(
        await sessionFromCookies(await context.cookies()),
      ),
      claim = claims(session);
    const end = Date.now() + 150000;
    while (
      (
        await f.db.query(
          "select extract(epoch from clock_timestamp()) >= $1-35 near",
          [claim.exp],
        )
      ).rows[0].near !== true
    ) {
      assert(Date.now() < end);
      await new Promise((r) => setTimeout(r, 200));
    }
    await visit(page);
    const renewed = f.remember(
      await sessionFromCookies(await context.cookies()),
    );
    assert.notEqual(renewed.access_token, session.access_token);
    assert.equal(claims(renewed).session_id, claim.session_id);
    await select(page);
    await submit(page);
    await expect(page.locator(".schedule-fit-results li")).toHaveCount(4);
    await page.getByRole("link", { name: "Account", exact: true }).click();
    await page.getByRole("button", { name: /log out/i }).click();
    await expect(page).toHaveURL(/\/login/);
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from auth.sessions where id=$1",
          [claim.session_id],
        )
      ).rows[0].n,
      0,
    );
    await visit(page);
    await expect(page).toHaveURL(/\/login/);
    await visit(ip);
    await select(ip);
    await submit(ip);
    await expect(ip.locator(".schedule-fit-results li")).toHaveCount(4);
    check(
      "genuine refresh-margin navigation, current-session logout and independent owner session remain correct",
    );
    assert.deepEqual(
      errors,
      [],
      "no unexpected page errors or sensitive console output",
    );
    assert(
      !navigation.some((r) =>
        r.queryKeys.some((k) =>
          ["service_id", "staff_id", "local_date", "payload", "token"].includes(
            k,
          ),
        ),
      ),
    );
    return {
      checks,
      navigation,
      interceptions,
      contrast,
      screenshots,
      qualifications,
      liveCalendar: live.evidence,
      pageErrors: errors,
      at: new Date().toISOString(),
    };
  } catch (e) {
    await fs.writeFile(
      path.join(
        options.artifactDir,
        "availability-browser-navigation-first-failure.json",
      ),
      JSON.stringify(
        { at: new Date().toISOString(), stage, navigation, interceptions },
        null,
        2,
      ),
    );
    const failurePages = browser
      ? browser
          .contexts()
          .flatMap((c) => c.pages())
          .filter((p) => !p.isClosed())
      : [];
    for (const [index, failedPage] of failurePages.entries()) {
      await fs
        .writeFile(
          path.join(
            options.artifactDir,
            `availability-browser-first-failure-${index}-dom.json`,
          ),
          JSON.stringify(
            await captureScheduleDom(failedPage, [
              ...f.secrets,
              "PRIVATE_PREVIEW_REASON",
            ]),
            null,
            2,
          ),
        )
        .catch(() => {});
      await captureScheduleScreenshot(
        failedPage,
        path.join(
          options.artifactDir,
          `availability-browser-first-failure-${index}.png`,
        ),
      ).catch(() => {});
    }
    await diagnostic(options, "browser", stage, checks, f, e);
    throw e;
  } finally {
    await browser?.close();
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
