import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { reviewActor, reviewApplication } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, ok, sampleService } from "../services/api.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";
import { staffSchema, claims } from "./api.mjs";

export async function runOwnerStaffBrowserTests(options) {
  const f = await adminFixture(options),
    checks = [],
    phases = [],
    contrastObservations = [],
    navigation = [],
    diagnostics = [];
  let browser,
    activePage,
    activeContext,
    knownShops = [],
    stage = "setup",
    previousToken;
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
  const step = async (s) => {
    stage = s;
    console.log("Owner staff browser: " + s);
    await observe(s);
  };
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Staff Studio",
      }),
      second = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Second Staff Studio",
      }),
      pending = await reviewApplication(f, owner, {
        name: "Fictional Pending Staff Studio",
      });
    knownShops = [shop.id, second.id];
    const longName = "N".repeat(100),
      longService = "S".repeat(100);
    f.secrets.push(longName, longService, "Retained staff draft");
    const service = ok(
      await f.rpc(owner.session, "create_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        fields: sampleService({ name: longService }),
      }),
      "browser service",
    );
    ok(
      await f.rpc(owner.session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: service.service_id,
        expected_version: 1,
        change: { operation: "set_active", is_active: true },
      }),
      "activate browser service",
    );
    // Fictional options fixture exercises paging without extra accounts/access.
    await f.db.query(
      "insert into public.services(shop_id,category,name,price_usd,duration_minutes,display_order,created_by,updated_by) select $1,'barber','Fictional paged service '||n,0,30,n,$2,$2 from generate_series(1,26)n",
      [shop.id, owner.id],
    );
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
        p.on("dialog", async (d) => {
          dialogs++;
          if (allowLeave) await d.accept();
          else await d.dismiss();
        });
        p.on("response", (r) => {
          const u = new URL(r.url());
          if (
            u.origin === options.appUrl &&
            /^\/(dashboard|login|account)/.test(u.pathname)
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
      independent = await make();
    const page = await oc.newPage(),
      fp = await fc.newPage(),
      ip = await independent.newPage();
    const visit = async (p, url) => {
      activePage = p;
      activeContext = p.context();
      const r = await p.goto(options.appUrl + url);
      ensure(
        r.headers()["cache-control"]?.includes("no-store"),
        "private no-store",
      );
    };
    const login = async (p, u) => {
      activePage = p;
      activeContext = p.context();
      await p.goto(options.appUrl + "/login");
      await p.getByLabel("Email address", { exact: true }).fill(u.email);
      await p.getByLabel("Password", { exact: true }).fill(u.password);
      await p.getByRole("button", { name: "Log in", exact: true }).click();
      await p.waitForURL("**/account");
    };
    const responsive = async (p, label) => {
      for (const width of [320, 390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        if (label === "catalog-long") {
          const primary = p.getByRole("link", {
            name: "Create staff profile",
            exact: true,
          });
          for (const state of ["normal", "hover", "focus"]) {
            await primary.evaluate((element) => element.blur());
            await p.mouse.move(0, 0);
            if (state === "hover") await primary.hover();
            if (state === "focus") {
              await primary.focus();
              await p.keyboard.press("Shift+Tab");
              await p.keyboard.press("Tab");
              await expect(primary).toBeFocused();
            } else await expect(primary).not.toBeFocused();
            ensure(
              (await primary.evaluate((element) =>
                element.matches(":hover"),
              )) ===
                (state === "hover"),
              "isolated pointer state",
            );
            await primary.evaluate(async (element) => {
              await new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              );
              await Promise.all(
                element.getAnimations().map((animation) => animation.finished),
              );
            });
            const colors = await primary.evaluate((element) => {
              const style = getComputedStyle(element);
              const luminance = (color) => {
                const values = color
                  .match(/[\d.]+/g)
                  .slice(0, 3)
                  .map(Number)
                  .map((v) => {
                    const n = v / 255;
                    return n <= 0.04045
                      ? n / 12.92
                      : ((n + 0.055) / 1.055) ** 2.4;
                  });
                return (
                  values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722
                );
              };
              const a = luminance(style.color),
                b = luminance(style.backgroundColor);
              return {
                foreground: style.color,
                background: style.backgroundColor,
                ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
              };
            });
            ensure(
              colors.ratio >= 4.5,
              `Staff primary link ${state} text contrast at ${width}px`,
            );
            contrastObservations.push({ width, state, ...colors });
          }
        }
        ensure(
          await p
            .locator("body")
            .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          label + " no overflow",
        );
        ensure(
          await p
            .locator("input:not([type=hidden]),select")
            .evaluateAll((nodes) => nodes.every((e) => e.labels?.length > 0)),
          label + " labelled controls",
        );
        await p.screenshot({
          path: path.join(options.artifactDir, `staff-${label}-${width}.png`),
          fullPage: true,
        });
      }
    };
    const count = async () =>
      (
        await f.db.query(
          "select count(*)::int n from public.staff where shop_id=$1",
          [shop.id],
        )
      ).rows[0].n;
    await login(page, owner);
    await login(ip, owner);
    await login(fp, foreign);
    await visit(page, "/dashboard/staff");
    await step("explicit shop selection and tenant denial");
    await expect(
      page.getByLabel("Select an approved shop", { exact: true }),
    ).toHaveValue("");
    await expect(
      page.getByRole("option", { name: pending.application.name, exact: true }),
    ).toHaveCount(0);
    for (const url of [
      "/dashboard/staff?shop=" + shop.id,
      "/dashboard/staff/new?shop=" + shop.id,
    ]) {
      await visit(fp, url);
      await expect(
        fp.getByRole("alert").filter({ hasText: "unavailable" }),
      ).toBeVisible();
    }
    await visit(page, "/dashboard?shop=" + shop.id);
    await page
      .getByRole("link", { name: "Private staff catalog", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Create staff profile", exact: true })
      .click();
    await expect(page.getByLabel("Staff name", { exact: true })).toBeEnabled();
    ensure((await count()) === 0, "GETs create no state");
    await page.getByLabel("Staff name", { exact: true }).fill("x");
    await page
      .getByRole("button", { name: "Create staff profile", exact: true })
      .click();
    const validationAlert = page
      .getByRole("alert")
      .filter({ hasText: "Use a name of" });
    await expect(validationAlert).toContainText("2–100");
    await expect(validationAlert).toBeFocused();
    await page.getByLabel("Staff name", { exact: true }).fill(longName);
    await page
      .getByRole("checkbox", { name: new RegExp("^" + longService) })
      .check();
    await page
      .getByRole("button", { name: "Load more services", exact: true })
      .click();
    await expect(
      page.getByRole("checkbox", { name: /Fictional paged service 26/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: new RegExp("^" + longService) }),
    ).toBeChecked();
    await responsive(page, "create-long");
    const csrf = (await oc.cookies()).find((c) => /csrf$/.test(c.name));
    ensure(csrf, "CSRF cookie");
    f.secrets.push(csrf.value);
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
    await page.route("**/dashboard/staff/**", tamper);
    await page
      .getByRole("button", { name: "Create staff profile", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "could not be verified" }),
    ).toBeVisible();
    await page.unroute("**/dashboard/staff/**", tamper);
    ensure((await count()) === 0, "CSRF denial no write");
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
        "Origin denial",
      );
    }
    await page
      .getByRole("button", { name: "Create staff profile", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page.waitForURL(/\/dashboard\/staff\/[0-9a-f-]+\?shop=/);
    const id = new URL(page.url()).pathname.split("/").at(-1);
    await expect(
      page.getByRole("button", { name: "Activate privately", exact: true }),
    ).toBeEnabled();
    ensure((await count()) === 1, "one create");
    await responsive(page, "detail-long");
    await page
      .getByRole("link", { name: "Back to catalog", exact: true })
      .click();
    await page.waitForURL(options.appUrl + "/dashboard/staff?shop=" + shop.id);
    await expect(page.locator(".staff-list")).toBeVisible();
    await expect(
      page.getByRole("link", { name: longName, exact: true }),
    ).toBeVisible();
    await responsive(page, "catalog-long");
    await page.getByRole("link", { name: longName, exact: true }).click();
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      longName,
    );
    checks.push(
      "private shop selection/foreign denial, GET no write, strict validation/error focus, CSRF/Origin, keyboard inactive creation, paged selection retention, 320/390/1440 long-name layout and labels",
    );
    await step(
      "aggregate edit conflict, activation and archived service retention",
    );
    await page
      .getByRole("button", { name: "Activate privately", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Deactivate", exact: true }),
    ).toBeEnabled();
    await expect(
      page.getByText("Catalog eligible", { exact: false }),
    ).toBeVisible();
    await page
      .getByLabel("Staff name", { exact: true })
      .fill("Retained staff draft");
    if (claims(owner.session).exp < Date.now() / 1000 + 20)
      owner.session = await f.login(owner);
    const current = (
      await f.db.query("select version from public.staff where id=$1", [id])
    ).rows[0].version;
    ok(
      await f.rpc(owner.session, "change_owner_staff", {
        request_id: randomUUID(),
        shop_id: shop.id,
        staff_id: id,
        expected_version: current,
        change: {
          operation: "update",
          fields: { name: "Concurrent fictional name", display_order: 5 },
          service_ids: [service.service_id],
        },
      }),
      "concurrent change",
    );
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: "Someone changed" }),
    ).toBeVisible();
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Retained staff draft",
    );
    allowLeave = false;
    const seen = dialogs;
    await page
      .getByRole("link", { name: "Back to catalog", exact: true })
      .click();
    ensure(dialogs === seen + 1, "dirty link confirmation");
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Retained staff draft",
    );
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(seen + 2);
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Retained staff draft",
    );
    await page.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(seen + 3);
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Retained staff draft",
    );
    allowLeave = true;
    await page
      .getByRole("button", {
        name: "Reload current staff profile",
        exact: true,
      })
      .click();
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Concurrent fictional name",
    );
    ok(
      await f.rpc(owner.session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: service.service_id,
        expected_version: 2,
        change: { operation: "archive" },
      }),
      "archive assigned service",
    );
    await page.reload();
    await expect(page.getByText(/Archived service retained/)).toBeVisible();
    await page
      .getByLabel("Staff name", { exact: true })
      .fill("Retained archived assignment");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Retained archived assignment",
    );
    await expect(
      page.getByRole("checkbox", { name: new RegExp("^" + longService) }),
    ).toBeChecked();
    await page.getByRole("button", { name: "Deactivate", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Activate privately", exact: true }),
    ).toBeEnabled();
    await page
      .getByRole("button", { name: "Activate privately", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Archive staff profile", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("checkbox", { name: /I understand that archiving/ })
      .check();
    await page
      .getByRole("button", { name: "Archive staff profile", exact: true })
      .click();
    await expect(page.getByLabel("Staff name", { exact: true })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Archive staff profile", exact: true }),
    ).toHaveCount(0);
    checks.push(
      "whole-aggregate conflict retains draft; dirty link/reload/history guards; activation/deactivation; retained archived assignment on edit; explicit terminal archive and read-only detail",
    );
    await visit(page, "/dashboard/staff/new?shop=" + shop.id);
    await expect(page.getByLabel("Staff name", { exact: true })).toBeEnabled();
    await page
      .getByLabel("Staff name", { exact: true })
      .fill("Dropped response staff");
    await step(
      "dropped committed response and exact replay after original trial expiry",
    );
    const payloadOf = async (req) => {
      const form = await new Response(req.postDataBuffer(), {
        headers: { "Content-Type": req.headers()["content-type"] },
      }).formData();
      const entries = [...form.entries()].filter(([k]) =>
        /(?:^|_)payload$/.test(k),
      );
      ensure(
        entries.length === 1 && typeof entries[0][1] === "string",
        "one payload",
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
        await observe("committed fetch before abort");
        await route.abort("failed");
      } else await route.continue();
    };
    await page.route("**/dashboard/staff/**", lose);
    await page
      .getByRole("button", { name: "Create staff profile", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeEnabled();
    await page.unroute("**/dashboard/staff/**", lose);
    ensure(
      lost && (await count()) === before + 1,
      "dropped response committed once",
    );
    await expect(page.getByLabel("Staff name", { exact: true })).toBeDisabled();
    allowLeave = false;
    const frozenDialogs = dialogs;
    await page.evaluate(() => location.reload());
    await expect.poll(() => dialogs).toBe(frozenDialogs + 1);
    await page.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(frozenDialogs + 2);
    await expect(
      page.getByRole("button", { name: "Retry exact request", exact: true }),
    ).toBeVisible();
    const original = (
      await f.db.query(
        "select created_at::text at from public.shops where id=$1",
        [shop.id],
      )
    ).rows[0].at;
    await f.db.query(
      "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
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
    try {
      await page.route("**/dashboard/staff/**", inspect);
      await page
        .getByRole("button", { name: "Retry exact request", exact: true })
        .click();
      await page.waitForURL(/\/dashboard\/staff\/[0-9a-f-]+\?shop=/);
      await page.unroute("**/dashboard/staff/**", inspect);
      ensure(
        same && (await count()) === before + 1,
        "same payload receipt, no duplicate",
      );
      await expect(
        page.getByText(/The original trial has ended/),
      ).toBeVisible();
      await expect(
        page.getByLabel("Staff name", { exact: true }),
      ).toBeDisabled();
      await observe("recovered read-only detail");
    } finally {
      await f.db.query("update public.shops set created_at=$2 where id=$1", [
        shop.id,
        original,
      ]);
      await f.db.query(
        "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
        [shop.id],
      );
    }
    allowLeave = true;
    checks.push(
      "committed dropped response, frozen exact key/payload across reload/history guards, exact replay after trial expiry and current read-only detail",
    );
    await step(
      "second shop, refresh margin, legacy navigation and affected routes",
    );
    await visit(page, "/dashboard/staff/new?shop=" + second.id);
    await expect(page.getByLabel("Staff name", { exact: true })).toBeEnabled();
    await expect(page.getByLabel("Staff name", { exact: true })).toHaveValue(
      "",
    );
    await expect(
      page.getByRole("checkbox", { name: /Fictional paged service/ }),
    ).toHaveCount(0);
    const session = f.remember(await sessionFromCookies(await oc.cookies()));
    const waitEnd = Date.now() + 180000;
    while (session.expires_at - Date.now() / 1000 > 35) {
      ensure(Date.now() < waitEnd, "provider refresh margin deadline");
      await new Promise((r) => setTimeout(r, 250));
    }
    await visit(page, "/dashboard/staff?shop=" + second.id);
    await expect(
      page.getByRole("heading", {
        name: "Fictional Second Staff Studio",
        exact: true,
      }),
    ).toBeVisible();
    await observe("second shop refresh margin");
    const lc = await make(true),
      lp = await lc.newPage();
    await login(lp, owner);
    await visit(lp, "/dashboard/staff?shop=" + second.id);
    await lp
      .getByRole("link", { name: "Create staff profile", exact: true })
      .click();
    await expect(lp.getByLabel("Staff name", { exact: true })).toBeEnabled();
    await lp.getByLabel("Staff name", { exact: true }).fill("Legacy draft");
    allowLeave = false;
    const oldDialogs = dialogs;
    await lp.evaluate(() => history.back());
    await expect.poll(() => dialogs).toBe(oldDialogs + 1);
    await expect(lp.getByLabel("Staff name", { exact: true })).toHaveValue(
      "Legacy draft",
    );
    allowLeave = true;
    await visit(page, "/dashboard/services?shop=" + shop.id);
    await expect(
      page.getByRole("heading", {
        name: "Private service catalog",
        exact: true,
      }),
    ).toBeVisible();
    await visit(page, "/dashboard/hours?shop=" + shop.id);
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "unconfigured",
    );
    await page.getByLabel("Sunday", { exact: true }).selectOption("closed");
    await page.evaluate(() =>
      document.documentElement.setAttribute(
        "data-hours-fixture-document",
        "outgoing",
      ),
    );
    await page
      .getByRole("button", { name: "Save complete week", exact: true })
      .click();
    await page.waitForFunction(
      () =>
        !document.documentElement.hasAttribute("data-hours-fixture-document"),
    );
    await expect(page.getByLabel("Sunday", { exact: true })).toBeEnabled();
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "closed",
    );
    await page.reload();
    await expect(page.getByLabel("Sunday", { exact: true })).toHaveValue(
      "closed",
    );
    await visit(page, "/dashboard?shop=" + second.id);
    await expect(
      page.getByRole("link", { name: "Private staff catalog", exact: true }),
    ).toBeVisible();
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
    await visit(page, "/dashboard/staff?shop=" + second.id);
    await page.waitForURL("**/login**");
    await visit(ip, "/dashboard/staff?shop=" + second.id);
    await expect(
      ip.getByRole("heading", { name: "Private staff catalog", exact: true }),
    ).toBeVisible();
    checks.push(
      "second-shop clean create state, genuine refresh-margin read, legacy document navigation guard, service/hours/dashboard affected routes, hours whole-week Server Action and reloaded read, no Web Storage, logout and independent session",
    );
    ensure(!diagnostics.length, "no page errors or sensitive console");
    options.assertCleanDiagnostics(f.secrets);
    return {
      checks,
      phases,
      navigation,
      contrastObservations,
      diagnostics,
      screenshots: ["create-long", "detail-long", "catalog-long"].flatMap(
        (label) => [320, 390, 1440].map((w) => `staff-${label}-${w}.png`),
      ),
    };
  } catch (error) {
    const facts = {
      at: new Date().toISOString(),
      stage,
      diagnosticScope: "actual active failure page/context",
      phases,
      navigation: navigation.slice(-30),
    };
    const probe = async (label, action) => {
      const observation = { startedAt: new Date().toISOString() };
      facts[label] = observation;
      try {
        await action(observation);
        observation.captured = true;
      } catch {
        observation.captured = false;
      }
      observation.finishedAt = new Date().toISOString();
    };
    if (activePage) {
      // Capture the actual failure surface first, independent of cookies or RPCs.
      Object.assign(facts, safePath(activePage.url()));
      facts.selectedKnownShop = knownShops.includes(
        new URL(activePage.url()).searchParams.get("shop"),
      );
      await Promise.allSettled([
        probe("failureDom", async (observation) => {
          const capture = await activePage.evaluate(() => {
            const node = document.querySelector("main");
            if (!node)
              return {
                at: new Date().toISOString(),
                hasMain: false,
                dom: "<main-not-present />",
              };
            const copy = node.cloneNode(true);
            copy
              .querySelectorAll(
                "script,style,input[type=hidden],input[type=password]",
              )
              .forEach((e) => e.remove());
            copy
              .querySelectorAll("input")
              .forEach((e) => e.removeAttribute("value"));
            return {
              at: new Date().toISOString(),
              hasMain: true,
              dom: copy.outerHTML,
            };
          });
          observation.at = capture.at;
          observation.hasMain = capture.hasMain;
          await fs.writeFile(
            path.join(options.artifactDir, "staff-failure-dom.html"),
            capture.dom,
          );
        }),
        probe("failureScreenshot", async (observation) => {
          observation.location = safePath(activePage.url());
          await activePage.screenshot({
            path: path.join(options.artifactDir, "staff-failure.png"),
            fullPage: true,
            timeout: 5000,
          });
        }),
      ]);
      await probe("selectors", async (observation) => {
        observation.staffInputCount = await activePage
          .getByLabel("Staff name", { exact: true })
          .count();
        observation.alertCount = await activePage.getByRole("alert").count();
      });
    }
    let session;
    if (activeContext)
      await probe("cookieSession", async (observation) => {
        session = f.remember(
          await sessionFromCookies(await activeContext.cookies()),
        );
        observation.tokenSecondsRemaining = Math.floor(
          session.expires_at - Date.now() / 1000,
        );
        observation.sameTokenAsLastObservation =
          previousToken === session.access_token;
      });
    if (session) {
      const shopId = facts.selectedKnownShop
        ? new URL(activePage.url()).searchParams.get("shop")
        : knownShops[0];
      await probe("provider", async (observation) => {
        observation.status = (
          await f.request("/auth/v1/user", { token: session.access_token })
        ).status;
      });
      await probe("catalog", async (observation) => {
        const r = await f.rpc(session, "owner_staff_catalog", {
          shop_id: shopId,
        });
        observation.status = r.status;
        observation.schema = (await staffSchema()).catalogSchema.safeParse(
          r.data,
        ).success;
      });
      await probe("options", async (observation) => {
        const r = await f.rpc(session, "owner_staff_service_options", {
          shop_id: shopId,
        });
        observation.status = r.status;
        observation.schema = (await staffSchema()).optionsSchema.safeParse(
          r.data,
        ).success;
      });
    }
    await fs.writeFile(
      path.join(options.artifactDir, "staff-browser-failure.json"),
      JSON.stringify(facts, null, 2) + "\n",
    );
    let message = String(error.message).replace(
      /[a-zA-Z0-9_.+-]+@example\.test/g,
      "[fixture email]",
    );
    for (const secret of f.secrets)
      if (secret)
        message = message.replaceAll(secret, "[redacted fixture value]");
    throw Error(
      `Staff browser ${stage}: ${message}; diagnostics saved for actual failure context`,
    );
  } finally {
    if (browser) await browser.close();
    await f.db.end();
  }
}
