import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { reviewActor, reviewApplication } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, ok } from "../services/api.mjs";
import { hoursModules } from "./api.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";
export async function runOwnerHoursBrowserTests(options) {
  const f = await adminFixture(options),
    checks = [],
    diagnostics = [];
  f.secrets.push(
    "Fictional private browser reason",
    "<script>Fictional private text</script>",
    "Concurrent private facts",
    "Retained stale draft",
  );
  const navigationEvidence = [],
    phaseEvidence = [];
  let primaryPage, primaryContext, primaryShops, diagnosticToday, previousToken;
  let browser,
    stage = "setup";
  const step = async (s) => {
    stage = s;
    console.log("Owner hours browser: " + s);
    const fact = {
      phase: s,
      at: new Date().toISOString(),
      cookieSession: false,
    };
    if (primaryContext) {
      try {
        const session = f.remember(
          await sessionFromCookies(await primaryContext.cookies()),
        );
        fact.cookieSession = true;
        fact.tokenSecondsRemaining = Math.floor(
          session.expires_at - Date.now() / 1000,
        );
        fact.sameTokenAsPrevious =
          previousToken === undefined || previousToken === session.access_token;
        previousToken = session.access_token;
      } catch {
        /* No cookie contents enter evidence. */
      }
    }
    phaseEvidence.push(fact);
  };
  try {
    const { cal } = await hoursModules(),
      reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Private Hours",
      }),
      second = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Other Hours",
      }),
      pending = await reviewApplication(f, owner, {
        name: "Fictional Pending Hours",
      });
    const today = (
      await f.db.query(
        "select to_char(clock_timestamp() at time zone 'Asia/Beirut','YYYY-MM-DD') date",
      )
    ).rows[0].date;
    const d = (n) => cal.calendarAdd(today, n);
    diagnosticToday = today;
    primaryShops = [shop.id, second.id];
    browser = await chromium.launch({ channel: "msedge", headless: true });
    let allowLeave = true,
      dialogs = 0;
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
      c.on("page", (p) => {
        p.on("console", (m) => {
          if (f.secrets.some((s) => s && m.text().includes(s)))
            diagnostics.push("sensitive-console");
        });
        p.on("pageerror", () => diagnostics.push("pageerror"));
        p.on("dialog", async (dialog) => {
          dialogs++;
          if (allowLeave) await dialog.accept();
          else await dialog.dismiss();
        });
      });
      return c;
    };
    const oc = await make(),
      fc = await make(),
      ac = await make(),
      independent = await make();
    const page = await oc.newPage(),
      fp = await fc.newPage(),
      ap = await ac.newPage(),
      ip = await independent.newPage();
    primaryPage = page;
    primaryContext = oc;
    page.on("response", (response) => {
      const url = new URL(response.url());
      if (
        url.origin !== options.appUrl ||
        !/^\/(?:dashboard|login|account)/.test(url.pathname)
      )
        return;
      navigationEvidence.push({
        at: new Date().toISOString(),
        path: url.pathname.replace(
          /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,
          ":id",
        ),
        queryKeys: [...url.searchParams.keys()].sort(),
        status: response.status(),
        method: response.request().method(),
        document: response.request().isNavigationRequest(),
        rsc: response.request().headers().rsc === "1",
      });
    });
    const login = async (p, u) => {
      await p.goto(options.appUrl + "/login");
      await p.getByLabel("Email address", { exact: true }).fill(u.email);
      await p.getByLabel("Password", { exact: true }).fill(u.password);
      await p.getByRole("button", { name: "Log in", exact: true }).click();
      await p.waitForURL("**/account");
    };
    const visit = async (p, url) => {
      const r = await p.goto(options.appUrl + url);
      ensure(
        r.headers()["cache-control"]?.includes("no-store"),
        "private no-store",
      );
    };
    const count = async () =>
      (
        await f.db.query(
          "select count(*)::int n from public.shop_closures where shop_id=$1",
          [shop.id],
        )
      ).rows[0].n;
    const weeklyVersion = async () =>
      (
        await f.db.query(
          "select version from public.shop_weekly_hours where shop_id=$1",
          [shop.id],
        )
      ).rows[0]?.version ?? 0;
    const responsive = async (p, label) => {
      for (const width of [320, 390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        ensure(
          await p
            .locator("body")
            .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          label + " no horizontal overflow",
        );
        ensure(
          await p
            .locator("input:not([type=hidden]),select")
            .evaluateAll((elements) =>
              elements.every((e) => e.labels?.length > 0),
            ),
          label + " inputs labelled",
        );
        await p.screenshot({
          path: path.join(options.artifactDir, `hours-${label}-${width}.png`),
          fullPage: true,
        });
      }
    };
    await login(page, owner);
    await login(ip, owner);
    await login(fp, foreign);
    await step("explicit shop/capability and no-write reads");
    await visit(page, "/dashboard/hours");
    await expect(page.getByLabel("Choose a shop", { exact: true })).toHaveValue(
      "",
    );
    await expect(
      page.getByRole("option", { name: pending.application.name, exact: true }),
    ).toHaveCount(0);
    await page
      .getByLabel("Choose a shop", { exact: true })
      .selectOption(shop.id);
    await page.getByRole("button", { name: "View hours", exact: true }).click();
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    ensure((await weeklyVersion()) === 0, "GET creates no weekly state");
    for (const url of [
      "/dashboard/hours?shop=" + shop.id,
      "/dashboard/hours/closures?shop=" + shop.id,
      "/dashboard/hours/closures/new?shop=" + shop.id,
    ]) {
      await visit(fp, url);
      await fp.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
      await ap.goto(options.appUrl + url);
      await ap.waitForURL("**/login**");
    }
    await page.goto(options.appUrl + "/dashboard/hours?shop=" + pending.id);
    await page.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    await page.goto(options.appUrl + "/dashboard?shop=" + shop.id);
    await page
      .getByRole("link", { name: "Opening hours & closures", exact: true })
      .click();
    checks.push(
      "explicit approved-shop selector; pending/cross-shop/anonymous denials; no-store and version-zero GET no write",
    );
    await step("weekly keyboard save and explicit split overnight");
    await page.getByLabel("Saturday", { exact: true }).selectOption("open");
    await page.getByLabel("Saturday Start 1", { exact: true }).fill("22:00");
    await page.getByLabel("Saturday End 1", { exact: true }).fill("24:00");
    await page.getByLabel("Sunday", { exact: true }).selectOption("open");
    await page.getByLabel("Sunday Start 1", { exact: true }).fill("00:00");
    await page.getByLabel("Sunday End 1", { exact: true }).fill("02:00");
    await page.getByLabel("Monday", { exact: true }).selectOption("closed");
    await responsive(page, "weekly");
    await step("observe save lock through document departure");
    let departureEvidence,
      observedBusyLock = false,
      observedUnlock = false;
    const saveDialogs = dialogs;
    await page.exposeBinding("recordHoursDeparture", (_source, facts) => {
      if (facts.tuesdayLocked && facts.submitLocked) observedBusyLock = true;
      else if (observedBusyLock) observedUnlock = true;
      if (facts.phase === "departure") departureEvidence = facts;
    });
    let releaseNavigation;
    const navigationGate = new Promise((resolve) => {
      releaseNavigation = resolve;
    });
    let navigationObserved = false;
    const savedDestination = new URL(
      "/dashboard/hours?shop=" + shop.id,
      options.appUrl,
    ).href;
    const holdSavedNavigation = async (route) => {
      const request = route.request();
      if (request.method() === "GET" && request.isNavigationRequest()) {
        navigationObserved = true;
        await navigationGate;
      }
      await route.continue();
    };
    await page.route(savedDestination, holdSavedNavigation);
    await page.evaluate(() => {
      window.hoursSavedDocument = true;
      const form = document.getElementById("state-2").closest("form");
      const sample = (phase = "transition") => {
        const tuesday = document.getElementById("state-2");
        const submit = tuesday
          ?.closest("form")
          ?.querySelector('button[type="submit"]');
        void window
          .recordHoursDeparture({
            phase,
            oldDocument: window.hoursSavedDocument === true,
            tuesdayLocked: !!tuesday?.matches(":disabled"),
            submitLocked: !!submit?.matches(":disabled"),
          })
          .catch(() => {});
      };
      const observer = new MutationObserver(() => sample());
      observer.observe(form, {
        attributes: true,
        attributeFilter: ["disabled"],
        childList: true,
        subtree: true,
      });
      window.addEventListener("beforeunload", () => sample("departure"), {
        once: true,
      });
    });
    try {
      await page
        .getByRole("button", { name: "Save complete week", exact: true })
        .focus();
      await page.keyboard.press("Enter");
      await expect.poll(weeklyVersion).toBe(1);
      await step(
        "hold observed destination request and inspect recorded departure",
      );
      await expect.poll(() => navigationObserved).toBe(true);
      // Playwright suspends frame evaluation during this held navigation.
      // The outgoing document records its real state at beforeunload instead.
      await expect
        .poll(() => departureEvidence)
        .toEqual({
          phase: "departure",
          oldDocument: true,
          tuesdayLocked: true,
          submitLocked: true,
        });
      ensure(
        observedBusyLock && !observedUnlock,
        "save lock never reopens the outgoing form",
      );
      ensure(
        dialogs === saveDialogs,
        "successful save does not warn about a lost draft",
      );
    } finally {
      releaseNavigation();
    }
    await step("fresh saved document becomes editable");
    await page.waitForFunction(() => window.hoursSavedDocument === undefined);
    await page.unroute(savedDestination, holdSavedNavigation);
    await expect(page).toHaveURL(savedDestination);
    ensure(
      await page.evaluate(
        () =>
          performance.getEntriesByType("navigation")[0]?.name === location.href,
      ),
      "save installs a fresh document",
    );
    await expect(page.getByLabel("Tuesday", { exact: true })).toBeEnabled();
    ensure(
      !observedUnlock,
      "outgoing form never unlocks before fresh document arrival",
    );
    const saveNavigationEvidence = {
      navigationObserved,
      departureEvidence,
      observedBusyLock,
      observedUnlock,
      saveInducedDialogs: dialogs - saveDialogs,
    };
    await expect(
      page.getByLabel("Saturday End 1", { exact: true }),
    ).toHaveValue("24:00");
    await page.getByLabel("Tuesday", { exact: true }).selectOption("closed");
    await step("dirty skip link preserves draft without confirmation");
    let seen = dialogs;
    allowLeave = false;
    await page
      .getByRole("link", { name: "Skip to main content", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    ensure(dialogs === seen, "in-page skip does not confirm departure");
    await step("dirty reload dismissal preserves draft");
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(seen + 1);
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "closed",
    );
    await page.evaluate(() =>
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      ),
    );
    seen = dialogs;
    await step("dirty link dismissal preserves draft");
    await page.getByRole("link", { name: "Closures", exact: true }).click();
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "closed",
    );
    seen = dialogs;
    await step("dirty Back dismissal preserves draft");
    await page.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(page).toHaveURL(
      new RegExp("/dashboard/hours\\?shop=" + shop.id),
    );
    seen = dialogs;
    await step("dirty multi-entry traversal dismissal preserves draft");
    await page.evaluate(() => history.go(-2));
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "closed",
    );
    allowLeave = true;
    await step("explicit discard reloads stored facts");
    await page
      .getByRole("button", {
        name: "Discard draft and reload current facts",
        exact: true,
      })
      .click();
    await expect(page.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    seen = dialogs;
    await step("unconfigured day requires a fresh warning");
    await page
      .getByLabel("Sunday", { exact: true })
      .selectOption("unconfigured");
    await expect.poll(() => dialogs).toBe(seen + 1);
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    await page
      .getByRole("button", {
        name: "Discard draft and reload current facts",
        exact: true,
      })
      .click();
    checks.push(
      "whole week keyboard save, observed held document navigation keeps saved version locked, split Saturday/Sunday, closed versus unknown warning; dirty link/Back/multi-entry traversal cancellation and explicit reload",
    );
    await step("validation, CSRF, Origin and GET boundaries");
    await page.getByRole("link", { name: "Closures", exact: true }).click();
    await page.getByRole("link", { name: "Add closure", exact: true }).click();
    const fill = async (
      a = d(5),
      b = a,
      reason = "Fictional private browser reason",
    ) => {
      await page.getByLabel("First date (inclusive)", { exact: true }).fill(a);
      await page.getByLabel("Last date (inclusive)", { exact: true }).fill(b);
      await page
        .getByLabel("Private reason (optional)", { exact: true })
        .fill(reason);
    };
    await fill(d(5), d(4));
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    const validationAlert = page
      .getByRole("alert")
      .filter({ hasText: "Check all fields" });
    await expect(validationAlert).toBeVisible();
    await expect(validationAlert).toBeFocused();
    ensure((await count()) === 0, "validation no write");
    await fill();
    const csrf = (await oc.cookies()).find((c) => /csrf$/.test(c.name));
    ensure(csrf, "CSRF cookie");
    let captured;
    const tamper = async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"]) {
        captured = { body: req.postData(), headers: req.headers() };
        await route.continue({
          postData: req.postData().replaceAll(csrf.value, "b".repeat(64)),
        });
      } else await route.continue();
    };
    await page.route("**/dashboard/hours/**", tamper);
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "could not be verified" })
      .waitFor();
    await page.unroute("**/dashboard/hours/**", tamper);
    ensure((await count()) === 0, "CSRF no write");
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
        "Origin denied",
      );
    }
    await page.request.get(page.url());
    ensure((await count()) === 0, "Origin/GET no write");
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/dashboard\/hours\/closures\/[0-9a-f-]+\?shop=/);
    const id = new URL(page.url()).pathname.split("/").at(-1);
    ensure((await count()) === 1, "one created closure");
    checks.push(
      "real action validation/error focus, CSRF/Origin and GET no writes, keyboard future all-day create",
    );
    await step("responsive accessibility, correction and reason privacy");
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      ensure(
        await page
          .locator("body")
          .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "no horizontal overflow",
      );
      ensure(
        await page
          .locator("input:not([type=hidden]),select")
          .evaluateAll((elements) =>
            elements.every((e) => e.labels?.length > 0),
          ),
        "all inputs labelled",
      );
      await page.screenshot({
        path: path.join(options.artifactDir, `hours-detail-${width}.png`),
        fullPage: true,
      });
    }
    await page
      .getByLabel("Private reason (optional)", { exact: true })
      .fill("<script>Fictional private text</script>");
    await page.evaluate(() => {
      window.hoursCorrectionDocument = true;
    });
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (
            await f.db.query(
              "select version from public.shop_closures where id=$1",
              [id],
            )
          ).rows[0].version,
      )
      .toBe(2);
    await page.waitForFunction(
      () => window.hoursCorrectionDocument === undefined,
    );
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toHaveValue("<script>Fictional private text</script>");
    owner.session = await f.login(owner);
    ok(
      await f.rpc(owner.session, "change_owner_shop_closure", {
        request_id: randomUUID(),
        shop_id: shop.id,
        closure_id: id,
        expected_version: 2,
        change: {
          operation: "correct",
          fields: {
            kind: "all_day",
            start_date: d(6),
            end_date: d(6),
            reason: "Concurrent private facts",
          },
        },
      }),
      "concurrent browser edit",
    );
    await page
      .getByLabel("Private reason (optional)", { exact: true })
      .fill("Retained stale draft");
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Someone changed these facts" })
      .waitFor();
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toHaveValue("Retained stale draft");
    await page
      .getByRole("button", {
        name: "Discard draft and reload current facts",
        exact: true,
      })
      .click();
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toHaveValue("Concurrent private facts");
    await page.getByRole("link", { name: "Closures", exact: true }).click();
    await expect(page).toHaveURL(
      options.appUrl + "/dashboard/hours/closures?shop=" + shop.id,
    );
    await expect(
      page.getByRole("link", { name: "Add closure", exact: true }),
    ).toBeVisible();
    ensure(
      !(await page.locator("body").innerText()).includes(
        "Concurrent private facts",
      ),
      "reason absent list",
    );
    await page.goto(
      options.appUrl + "/dashboard/hours/closures/" + id + "?shop=" + shop.id,
    );
    await expect(
      page.getByRole("button", { name: "Cancel closure", exact: true }),
    ).toBeDisabled();
    await page.getByRole("checkbox").focus();
    await page.keyboard.press("Space");
    await page
      .getByRole("button", { name: "Cancel closure", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page.getByText(/^Cancelled/).waitFor();
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Cancel closure", exact: true }),
    ).toHaveCount(0);
    checks.push(
      "320/390/1440 layouts, labels and keyboard controls; escaped private reason only in detail; correction, explicit permanent cancellation and retained read-only facts",
    );
    await step("timezone unavailable retains stored facts and fails closed");
    const zoneDef = (
      await f.db.query(
        "select pg_get_functiondef('maw3ady_private.hours_zone()'::regprocedure) value",
      )
    ).rows[0].value;
    await f.db.query(
      "grant maw3ady_hours_read to postgres with inherit true,set true",
    );
    await f.db.query(
      "grant create on schema maw3ady_private to maw3ady_hours_read",
    );
    try {
      await f.db.query(
        "create or replace function maw3ady_private.hours_zone() returns boolean language sql stable set search_path='' return false",
      );
      await page.goto(options.appUrl + "/dashboard/hours?shop=" + shop.id);
      await page
        .getByText(/^Timezone conversion is unavailable/)
        .first()
        .waitFor();
      await expect(page.getByLabel("Saturday", { exact: true })).toHaveValue(
        "open",
      );
      await expect(
        page.getByRole("button", { name: "Save complete week", exact: true }),
      ).toBeDisabled();
      await page.goto(
        options.appUrl + "/dashboard/hours/closures/" + id + "?shop=" + shop.id,
      );
      await expect(
        page.getByLabel("Private reason (optional)", { exact: true }),
      ).toHaveValue("Concurrent private facts");
      await expect(
        page.getByLabel("First date (inclusive)", { exact: true }),
      ).toBeDisabled();
      await page.goto(
        options.appUrl + "/dashboard/hours/closures?shop=" + shop.id,
      );
      await page
        .getByRole("alert")
        .filter({ hasText: "Timezone conversion is unavailable" })
        .waitFor();
      await expect(
        page.getByRole("link", { name: "Add closure", exact: true }),
      ).toHaveCount(0);
    } finally {
      await f.db.query(zoneDef);
      await f.db.query(
        "revoke create on schema maw3ady_private from maw3ady_hours_read",
      );
      await f.db.query("revoke maw3ady_hours_read from postgres");
    }
    checks.push(
      "timezone failure preserves weekly/detail facts and disables conversion-dependent writes/list",
    );
    await step("future gap and explicit fold choice");
    let fold, gap;
    for (let n = 1; n <= 365 && (!fold || !gap); n++) {
      const date = d(n);
      if (cal.timeChoices(date + "T23:30").length === 2) fold = date;
      if (!cal.timeChoices(date + "T00:30").length) gap = date;
    }
    ensure(fold && gap, "future runtime DST vectors");
    await page.goto(
      options.appUrl + "/dashboard/hours/closures/new?shop=" + shop.id,
    );
    await page
      .getByLabel("Closure type", { exact: true })
      .selectOption("timed");
    await page
      .getByLabel("Start in Beirut", { exact: true })
      .fill(gap + "T00:30");
    await page
      .getByRole("alert")
      .filter({ hasText: "does not exist" })
      .waitFor();
    await page
      .getByLabel("Start in Beirut", { exact: true })
      .fill(fold + "T23:30");
    await page
      .getByLabel("End in Beirut (exclusive)", { exact: true })
      .fill(fold + "T23:30");
    const startChoice = page.getByLabel("Start in Beirut — Choose occurrence", {
        exact: true,
      }),
      endChoice = page.getByLabel(
        "End in Beirut (exclusive) — Choose occurrence",
        { exact: true },
      );
    await expect(startChoice).toHaveValue("");
    await expect(endChoice).toHaveValue("");
    await responsive(page, "fold");
    await startChoice.selectOption(cal.timeChoices(fold + "T23:30")[0].offset);
    await endChoice.selectOption(cal.timeChoices(fold + "T23:30")[1].offset);
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    await page.waitForURL(/\/dashboard\/hours\/closures\/[0-9a-f-]+\?shop=/);
    checks.push(
      "future-only UI gap rejection and neither fold occurrence preselected; explicit earlier/later endpoints committed",
    );
    // Stored lifecycle display fixture only. Actual future-to-start cutoff writes
    // and lock barriers are independently exercised by the API suite.
    const startedId = new URL(page.url()).pathname.split("/").at(-1);
    const storedBounds = (
      await f.db.query(
        "select starts_at::text,ends_at::text from public.shop_closures where id=$1",
        [startedId],
      )
    ).rows[0];
    const fixtureBounds = async (sql, values) => {
      await f.db.query("begin");
      try {
        await f.db.query(
          "grant maw3ady_hours_command to postgres with inherit true,set true",
        );
        await f.db.query(sql, values);
        await f.db.query("revoke maw3ady_hours_command from postgres");
        await f.db.query("commit");
      } catch (error) {
        await f.db.query("rollback");
        throw error;
      }
    };
    try {
      await fixtureBounds(
        "update public.shop_closures set starts_at=date_trunc('minute',clock_timestamp())-interval '1 minute',ends_at=date_trunc('minute',clock_timestamp())+interval '1 hour' where id=$1",
        [startedId],
      );
      await page.reload();
      await page.getByText(/^Started/).waitFor();
      await expect(
        page.getByRole("button", { name: "Save closure", exact: true }),
      ).toBeDisabled();
      await expect(
        page.getByRole("button", { name: "Cancel closure", exact: true }),
      ).toHaveCount(0);
    } finally {
      await fixtureBounds(
        "update public.shop_closures set starts_at=$2,ends_at=$3 where id=$1",
        [startedId, storedBounds.starts_at, storedBounds.ends_at],
      );
    }
    checks.push(
      "started-state display fixture is read-only and has no cancel control; original stored bounds restored",
    );
    await step(
      "committed dropped response, frozen history guard and exact retry after expiry",
    );
    await page.getByRole("link", { name: "Closures", exact: true }).click();
    await page.getByRole("link", { name: "Add closure", exact: true }).click();
    await fill(d(9));
    const payloadOf = async (req) => {
      const data = await new Response(req.postDataBuffer(), {
        headers: { "Content-Type": req.headers()["content-type"] },
      }).formData();
      const entries = [...data.entries()].filter(([k]) =>
        /(?:^|_)payload$/.test(k),
      );
      ensure(
        entries.length === 1 && typeof entries[0][1] === "string",
        "one mutation payload",
      );
      return entries[0][1];
    };
    let lost = false,
      firstPayload;
    const retrySessionEvidence = [];
    let tokenBeforeDrop;
    const observeRetrySession = async (phase) => {
      const at = new Date().toISOString();
      try {
        const session = f.remember(
          await sessionFromCookies(await oc.cookies()),
        );
        tokenBeforeDrop ??= session.access_token;
        retrySessionEvidence.push({
          phase,
          at,
          cookieSession: true,
          tokenSecondsRemaining: Math.floor(
            session.expires_at - Date.now() / 1000,
          ),
          sameTokenAsBeforeDrop: session.access_token === tokenBeforeDrop,
        });
      } catch {
        retrySessionEvidence.push({ phase, at, cookieSession: false });
      }
    };
    const countBefore = await count();
    const lose = async (route) => {
      const req = route.request();
      if (!lost && req.method() === "POST" && req.headers()["next-action"]) {
        lost = true;
        firstPayload = await payloadOf(req);
        await route.fetch();
        await observeRetrySession("after_committed_fetch");
        await route.abort("failed");
        await observeRetrySession("after_abort");
      } else await route.continue();
    };
    await page.route("**/dashboard/hours/**", lose);
    await observeRetrySession("before_dropped_response");
    await page
      .getByRole("button", { name: "Save closure", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeEnabled();
    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "The outcome could not be confirmed." }),
    ).toBeVisible();
    await page.unroute("**/dashboard/hours/**", lose);
    ensure(
      lost && (await count()) === countBefore + 1,
      "lost response committed once",
    );
    await expect(
      page.getByLabel("Private reason (optional)", { exact: true }),
    ).toBeDisabled();
    allowLeave = false;
    seen = dialogs;
    await page
      .getByRole("link", { name: "Skip to main content", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    ensure(dialogs === seen, "frozen skip retains retry without departure");
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(seen + 1);
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeVisible();
    seen = dialogs;
    await page.evaluate(() => history.go(-2));
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeVisible();
    allowLeave = true;
    const original = (
      await f.db.query(
        "select created_at::text from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0].created_at;
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '31 days' where id=$1",
      [shop.id],
    );
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [shop.id],
    );
    let same = false;
    const inspect = async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"])
        same = (await payloadOf(req)) === firstPayload;
      await route.continue();
    };
    await page.route("**/dashboard/hours/**", inspect);
    await page
      .getByRole("button", { name: "Retry exact request", exact: true })
      .click();
    await page.waitForURL(/\/dashboard\/hours\/closures\/[0-9a-f-]+\?shop=/);
    await page.unroute("**/dashboard/hours/**", inspect);
    ensure(
      same && (await count()) === countBefore + 1,
      "same request no duplicate",
    );
    await page.getByText(/Your trial has ended/).waitFor();
    await expect(
      page.getByLabel("First date (inclusive)", { exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Cancel closure", exact: true }),
    ).toHaveCount(0);
    await observeRetrySession("after_exact_retry");
    await f.db.query("update public.shops set created_at=$2 where id=$1", [
      shop.id,
      original,
    ]);
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
      [shop.id],
    );
    checks.push(
      "dropped committed response freezes fields/key/payload; multi-entry history cannot discard unknown result; exact retry after expiry then current read-only detail",
    );
    await step(
      "shop isolation, legacy document navigation and session lifecycle",
    );
    await observeRetrySession("before_second_shop_get");
    const selectionResponse = await page.goto(
      options.appUrl + "/dashboard/hours?shop=" + second.id,
    );
    try {
      await expect(page.getByLabel("Saturday", { exact: true })).toHaveValue(
        "unconfigured",
      );
    } catch {
      const facts = {
        status: selectionResponse?.status() ?? null,
        path: new URL(page.url()).pathname,
        queryKeys: [...new URL(page.url()).searchParams.keys()].sort(),
        selectedShopMatches:
          new URL(page.url()).searchParams.get("shop") === second.id,
        unavailable: await page
          .getByText("Hours are unavailable for this selection or session.", {
            exact: true,
          })
          .count(),
        tokenSecondsRemaining: null,
        providerStatus: null,
        hoursStatus: null,
        retrySessionEvidence,
      };
      try {
        const session = f.remember(
          await sessionFromCookies(await oc.cookies()),
        );
        facts.tokenSecondsRemaining = Math.floor(
          session.expires_at - Date.now() / 1000,
        );
        facts.providerStatus = (
          await f.request("/auth/v1/user", {
            token: session.access_token,
          })
        ).status;
        facts.hoursStatus = (
          await f.rpc(session, "owner_shop_hours", {
            shop_id: second.id,
          })
        ).status;
      } catch {
        // Only the fixed safe projection above enters failure evidence.
      }
      throw new Error("second-shop read failed: " + JSON.stringify(facts));
    }
    const legacy = await make(true),
      lp = await legacy.newPage();
    await login(lp, owner);
    await lp.goto(options.appUrl + "/dashboard?shop=" + shop.id);
    await lp.evaluate(() => {
      window.hoursArrivalMarker = true;
    });
    await lp
      .getByRole("link", { name: "Opening hours & closures", exact: true })
      .click();
    await expect(lp.getByLabel("Tuesday", { exact: true })).toBeEnabled();
    ensure(
      await lp.evaluate(() => {
        const committed = new URL(
          performance.getEntriesByType("navigation")[0].name,
        );
        const crossedDocumentBoundary =
          committed.searchParams.has("__hours_document");
        return (
          !window.hoursArrivalMarker &&
          crossedDocumentBoundary &&
          committed.href === location.href
        );
      }),
      "legacy SPA arrival crosses a distinct document URL before editing",
    );
    await step(
      "legacy trusted keyboard edit establishes native unload activation",
    );
    const legacyTuesday = lp.getByLabel("Tuesday", { exact: true });
    await expect(legacyTuesday).toHaveValue("unconfigured");
    await legacyTuesday.focus();
    await lp.keyboard.press("ArrowDown");
    await expect(legacyTuesday).toHaveValue("closed");
    ensure(
      await lp.evaluate(() => navigator.userActivation.hasBeenActive),
      "legacy edit has trusted user activation",
    );
    allowLeave = false;
    seen = dialogs;
    await step("legacy dirty Back dismissal retains draft");
    await lp.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(lp.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "closed",
    );
    seen = dialogs;
    await step("legacy dirty multi-entry dismissal retains draft");
    await lp.evaluate(() => history.go(-2));
    await expect.poll(() => dialogs).toBeGreaterThan(seen);
    await expect(lp.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "closed",
    );
    allowLeave = true;
    seen = dialogs;
    await step("legacy explicit reload has one confirmation");
    await lp
      .getByRole("button", {
        name: "Discard draft and reload current facts",
        exact: true,
      })
      .click();
    await expect(lp.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    ensure(dialogs === seen + 1, "reload has one confirmation");
    await expect(legacyTuesday).toBeEnabled();
    await legacyTuesday.focus();
    await lp.keyboard.press("ArrowDown");
    await expect(legacyTuesday).toHaveValue("closed");
    seen = dialogs;
    await step(
      "legacy accepted link has one confirmation and Back loads current facts",
    );
    await lp.getByRole("link", { name: "Closures", exact: true }).click();
    await lp.waitForURL("**/dashboard/hours/closures?shop=" + shop.id);
    ensure(dialogs === seen + 1, "accepted legacy link has one confirmation");
    await lp.goBack();
    await expect(lp.getByLabel("Tuesday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    await step(
      "legacy document markers are valid only on strict editor GET queries",
    );
    const markerReadCount = await count();
    const markerReadVersion = await weeklyVersion();
    for (const [route, label] of [
      ["/dashboard/hours", "Tuesday"],
      ["/dashboard/hours/closures/new", "Private reason (optional)"],
      ["/dashboard/hours/closures/" + id, "Private reason (optional)"],
    ]) {
      const base = options.appUrl + route + "?shop=" + shop.id;
      const marker = randomUUID();
      await lp.goto(base + "&__hours_document=" + marker);
      await expect(lp.getByLabel(label, { exact: true })).toBeVisible();
      for (const suffix of [
        "&__hours_document=invalid",
        "&__hours_document=" + marker + "&__hours_document=" + marker,
        "&__hours_document=" + marker + "&extra=value",
      ]) {
        await lp.goto(base + suffix);
        await expect(
          lp.getByRole("alert").filter({
            hasText: "Hours are unavailable for this selection or session.",
          }),
        ).toHaveText("Hours are unavailable for this selection or session.");
        await expect(lp.getByLabel(label, { exact: true })).toHaveCount(0);
      }
    }
    ensure(
      (await count()) === markerReadCount &&
        (await weeklyVersion()) === markerReadVersion,
      "guard-marker GETs create no state",
    );
    await step(
      "private service route and independent-session logout regression",
    );
    await page.goto(options.appUrl + "/dashboard/services?shop=" + shop.id);
    await page
      .getByRole("heading", { name: "Private service catalog", exact: true })
      .waitFor();
    ensure(
      await page.evaluate(
        () => localStorage.length === 0 && sessionStorage.length === 0,
      ),
      "no Web Storage",
    );
    const session = f.remember(await sessionFromCookies(await oc.cookies()));
    ensure(
      (
        await f.request("/auth/v1/logout?scope=local", {
          token: session.access_token,
          method: "POST",
        })
      ).status === 204,
      "provider local logout",
    );
    await page.goto(options.appUrl + "/dashboard/hours?shop=" + shop.id);
    await page.waitForURL("**/login**");
    await ip.goto(options.appUrl + "/dashboard/hours?shop=" + shop.id);
    await expect(ip.getByLabel("Saturday", { exact: true })).toHaveValue(
      "open",
    );
    checks.push(
      "shop-query state isolation; unsupported Navigation API document guard and strict marker GETs; private service route regression, local logout and independent session; no Web Storage",
    );
    ensure(diagnostics.length === 0, "no page errors or sensitive console");
    options.assertCleanDiagnostics(f.secrets);
    return {
      checks,
      diagnostics,
      saveNavigationEvidence,
      retrySessionEvidence,
      phaseEvidence,
      navigationEvidence,
      futureVectors: { today, fold, gap },
      screenshots: ["weekly", "detail", "fold"].flatMap((label) =>
        [320, 390, 1440].map((w) => `hours-${label}-${w}.png`),
      ),
    };
  } catch (e) {
    const failureFacts = {
      at: new Date().toISOString(),
      diagnosticScope:
        "primary owner page and its unchanged current cookie token",
      phaseEvidence,
      navigationEvidence: navigationEvidence.slice(-24),
    };
    if (primaryPage && primaryContext) {
      try {
        const url = new URL(primaryPage.url());
        failureFacts.path = url.pathname.replace(
          /[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,
          ":id",
        );
        failureFacts.queryKeys = [...url.searchParams.keys()].sort();
        failureFacts.selectedKnownShop = primaryShops.includes(
          url.searchParams.get("shop"),
        );
        failureFacts.unavailable = await primaryPage
          .getByText("Hours are unavailable for this selection or session.", {
            exact: true,
          })
          .count();
        const session = f.remember(
          await sessionFromCookies(await primaryContext.cookies()),
        );
        failureFacts.tokenSecondsRemaining = Math.floor(
          session.expires_at - Date.now() / 1000,
        );
        failureFacts.providerStatus = (
          await f.request("/auth/v1/user", { token: session.access_token })
        ).status;
        const shopId = failureFacts.selectedKnownShop
          ? url.searchParams.get("shop")
          : primaryShops[0];
        const { p, cal } = await hoursModules();
        const week = await f.rpc(session, "owner_shop_hours", {
          shop_id: shopId,
        });
        const parsedWeek = p.weeklySchema.safeParse(week.data);
        failureFacts.weekStatus = week.status;
        failureFacts.weekSchema = parsedWeek.success;
        if (parsedWeek.success)
          failureFacts.canWrite = parsedWeek.data.context.access.can_write;
        else
          failureFacts.weekIssues = parsedWeek.error.issues.map((issue) => ({
            code: issue.code,
            path: issue.path,
          }));
        const list = await f.rpc(session, "owner_shop_closures", {
          shop_id: shopId,
          from_date: diagnosticToday,
          through_date: cal.calendarAdd(diagnosticToday, 30),
          filter: "current",
          cursor: null,
        });
        failureFacts.listStatus = list.status;
        failureFacts.listSchema = p.listSchema.safeParse(list.data).success;
      } catch {
        /* Fixed safe projections only; never raw responses or errors. */
      }
    }
    throw new Error(
      `Hours browser ${stage}: ${String(e.message).replace(/[a-zA-Z0-9_.+-]+@example\.test/g, "[fixture email]")} Safe observations: ${JSON.stringify(failureFacts)}`,
    );
  } finally {
    if (browser) await browser.close();
    await f.db.end();
  }
}
