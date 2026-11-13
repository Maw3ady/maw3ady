import { chromium, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { reviewActor, reviewApplication } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, sampleService, ok } from "./api.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";

export async function runOwnerServiceBrowserTests(options) {
  const hostedPending = [];
  const f = await adminFixture(options),
    checks = [],
    diagnostics = [];
  let browser,
    stage = "setup";
  let ownerPage, diagnosticShop;
  const step = (s) => {
    stage = s;
    console.log("Owner services browser: " + s);
  };
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account(),
      foreign = await f.account();
    const shop = await approvedServiceShop(f, reviewer, owner, {
        name: "Fictional Private Catalog",
      }),
      pending = await reviewApplication(f, owner, {
        name: "Fictional Pending Catalog",
      });
    diagnosticShop = shop.id;
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const contexts = [];
    const context = async () => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      contexts.push(c);
      c.on("page", (p) => {
        p.on("console", (m) => {
          if (f.secrets.some((s) => s && m.text().includes(s)))
            diagnostics.push("sensitive-console");
        });
        p.on("pageerror", () => diagnostics.push("pageerror"));
        p.on("dialog", (d) => void d.accept());
      });
      return c;
    };
    const oc = await context(),
      fc = await context(),
      ic = await context(),
      ac = await context();
    const page = await oc.newPage(),
      fp = await fc.newPage(),
      ip = await ic.newPage(),
      ap = await ac.newPage();
    ownerPage = page;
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
        "private no-store response",
      );
    };
    const count = async () =>
      (
        await f.db.query(
          "select count(*)::int n from public.services where shop_id=$1",
          [shop.id],
        )
      ).rows[0].n;
    step(
      "explicit shop selection, AAL1 owner, pending/cross-shop and anonymous boundaries",
    );
    await login(page, owner);
    await login(ip, owner);
    await login(fp, foreign);
    await page.goto(options.appUrl + "/dashboard?shop=" + shop.id);
    await page
      .getByRole("link", { name: "Private service catalog", exact: true })
      .click();
    await page
      .getByRole("heading", { name: shop.application.name, exact: true })
      .waitFor();
    await visit(page, "/dashboard/services");
    await expect(
      page.getByLabel("Select an approved shop", { exact: true }),
    ).toHaveValue("");
    await page
      .getByLabel("Select an approved shop", { exact: true })
      .selectOption(shop.id);
    await page
      .getByRole("button", { name: "Open catalog", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: shop.application.name, exact: true }),
    ).toBeVisible();
    await fp.goto(options.appUrl + "/dashboard/services?shop=" + shop.id);
    await fp.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    for (const route of [
      "/dashboard/services?shop=" + shop.id,
      "/dashboard/services?bad=selector",
      "/dashboard/services/new?bad=selector",
      "/dashboard/services/" + randomUUID() + "?bad=selector",
    ]) {
      await ap.goto(options.appUrl + route);
      await ap.waitForURL("**/login");
    }
    await page.goto(options.appUrl + "/dashboard/services?shop=" + pending.id);
    await page.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    await page.goto(
      options.appUrl +
        "/dashboard/services?shop=" +
        shop.id +
        "&shop=" +
        shop.id,
    );
    await page.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    await page.goto(options.appUrl + "/dashboard/services/new?shop=" + shop.id);
    await page.getByText(/Drafts and retry details stay only/).waitFor();
    checks.push(
      "explicit selection without fallback; genuine AAL1/anonymous/cross-shop/pending routes; private no-store",
    );
    const fill = async (name, price = "12.30") => {
      await page.getByLabel("Category", { exact: true }).selectOption("barber");
      await page.getByLabel("Service name", { exact: true }).fill(name);
      await page.getByLabel("Price (USD)", { exact: true }).fill(price);
    };
    step("validation, CSRF and Origin denial");
    await fill("Fictional browser service", "1.001");
    await page
      .getByRole("button", { name: "Create service", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Check the service fields" })
      .waitFor();
    ensure((await count()) === 0, "invalid request persisted nothing");
    await page.getByLabel("Price (USD)", { exact: true }).fill("12.30");
    const csrf = (await oc.cookies()).find((c) => /csrf$/.test(c.name));
    ensure(csrf, "csrf exists");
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
    await page.route("**/dashboard/services/**", tamper);
    await page
      .getByRole("button", { name: "Create service", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "could not be verified" })
      .waitFor();
    await page.unroute("**/dashboard/services/**", tamper);
    ensure((await count()) === 0, "CSRF no write");
    ensure(captured, "real action captured");
    for (const origin of ["https://attacker.invalid", null]) {
      const r = await page.request.post(
        options.appUrl + "/dashboard/services/new?shop=" + shop.id,
        {
          headers: {
            "next-action": captured.headers["next-action"],
            "content-type": captured.headers["content-type"],
            ...(origin ? { origin } : {}),
          },
          data: captured.body,
        },
      );
      ensure(
        r.status() >= 400 || (await r.text()).includes('"code":"csrf"'),
        "Origin denied",
      );
      ensure((await count()) === 0, "Origin no write");
    }
    await page.request.get(
      options.appUrl + "/dashboard/services/new?shop=" + shop.id,
    );
    ensure((await count()) === 0, "GET cannot mutate");
    checks.push(
      "real protected action validation, CSRF/Origin and GET no-write assertions",
    );
    step("keyboard create and responsive private service edit");
    await page
      .getByRole("button", { name: "Create service", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    step("keyboard create navigates to persisted service");
    await page.waitForURL(/\/dashboard\/services\/[0-9a-f-]+\?shop=/);
    const id = new URL(page.url()).pathname.split("/").at(-1);
    step("created service exposes activation control");
    await expect(
      page.getByRole("button", { name: "Activate privately", exact: true }),
    ).toBeVisible();
    ensure((await count()) === 1, "one browser creation");
    for (const width of [320, 390, 1440]) {
      step("service layout at " + width);
      await page.setViewportSize({ width, height: 900 });
      ensure(
        await page
          .locator("body")
          .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        "service layout no overflow",
      );
    }
    step("escaped service text update persists version two");
    await page
      .getByLabel("Service name", { exact: true })
      .fill("<script>private text</script>");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "<script>private text</script>",
    );
    await expect
      .poll(
        async () =>
          (
            await f.db.query(
              "select version from public.services where id=$1",
              [id],
            )
          ).rows[0].version,
      )
      .toBe(2);
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from public.service_price_history where service_id=$1",
          [id],
        )
      ).rows[0].n === 1,
      "text-only browser update no price history",
    );
    step("lifecycle draft-loss confirmation preserves dismissed draft");
    await page
      .getByLabel("Service name", { exact: true })
      .fill("Unsaved lifecycle draft");
    page.removeAllListeners("dialog");
    let draftPrompt = false;
    page.on("dialog", (d) => {
      draftPrompt = true;
      void d.dismiss();
    });
    await page
      .getByRole("button", { name: "Activate privately", exact: true })
      .click();
    ensure(draftPrompt, "lifecycle requires explicit draft-loss confirmation");
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "Unsaved lifecycle draft",
    );
    page.removeAllListeners("dialog");
    page.on("dialog", (d) => void d.accept());
    step("reload current service before private activation");
    await page
      .getByRole("button", { name: "Reload current service", exact: true })
      .click();
    step("private activation renders deactivation control");
    await page
      .getByRole("button", { name: "Activate privately", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Deactivate", exact: true }),
    ).toBeVisible();
    step("price edit persists and survives document reload");
    await page.getByLabel("Price (USD)", { exact: true }).fill("25.75");
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await expect
      .poll(
        async () =>
          (
            await f.db.query(
              "select price_usd::text p from public.services where id=$1",
              [id],
            )
          ).rows[0].p,
      )
      .toBe("25.75");
    await page.reload();
    await expect(page.getByLabel("Price (USD)", { exact: true })).toHaveValue(
      "25.75",
    );
    checks.push(
      "keyboard create, labels, 320/390/1440 layouts, escaped text, private activation, exact price history and reload",
    );
    step("stale edit rejects draft without merging");
    await page
      .getByLabel("Service name", { exact: true })
      .fill("Unsaved old draft");
    const session = f.remember(sessionFromCookies(await oc.cookies()));
    const current = ok(
      await f.rpc(session, "owner_service_detail", {
        shop_id: shop.id,
        service_id: id,
      }),
      "current detail",
    ).service;
    ok(
      await f.rpc(session, "change_owner_service", {
        request_id: randomUUID(),
        shop_id: shop.id,
        service_id: id,
        expected_version: current.version,
        change: {
          operation: "update",
          fields: sampleService({
            name: "Concurrent committed text",
            price_usd: current.price_usd,
          }),
        },
      }),
      "other session update",
    );
    await page
      .getByRole("button", { name: "Save changes", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Someone changed this service" })
      .waitFor();
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "Unsaved old draft",
    );
    await page
      .getByRole("button", { name: "Reload current service", exact: true })
      .click();
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "Concurrent committed text",
    );
    checks.push(
      "stale-version denial retains draft; explicit reload refetches current state",
    );
    step("committed dropped response, expiry and exact retry");
    await page.goto(options.appUrl + "/dashboard/services/new?shop=" + shop.id);
    await fill("Fictional retry service", "0.00");
    const payloadOf = async (req) => {
      const form = await new Response(req.postDataBuffer(), {
        headers: { "Content-Type": req.headers()["content-type"] },
      }).formData();
      const entries = [...form.entries()].filter(([key]) =>
        /(?:^|_)payload$/.test(key),
      );
      ensure(
        entries.length === 1 && typeof entries[0][1] === "string",
        "one serialized mutation payload",
      );
      return entries[0][1];
    };
    let lost = false,
      firstPayload;
    const lose = async (route) => {
      const req = route.request();
      if (!lost && req.method() === "POST" && req.headers()["next-action"]) {
        lost = true;
        firstPayload = await payloadOf(req);
        await route.fetch();
        await route.abort("failed");
      } else await route.continue();
    };
    await page.route("**/dashboard/services/**", lose);
    await page
      .getByRole("button", { name: "Create service", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Retry exact request", exact: true })
      .waitFor();
    await page.unroute("**/dashboard/services/**", lose);
    ensure(lost && (await count()) === 2, "dropped response committed once");
    await expect(
      page.getByLabel("Service name", { exact: true }),
    ).toBeDisabled();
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
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where u.shop_id=s.id and s.id=$1",
      [shop.id],
    );
    let same = false;
    const inspect = async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"])
        same = (await payloadOf(req)) === firstPayload;
      await route.continue();
    };
    await page.route("**/dashboard/services/**", inspect);
    await page
      .getByRole("button", { name: "Retry exact request", exact: true })
      .click();
    await page.waitForURL(/\/dashboard\/services\/[0-9a-f-]+\?shop=/);
    await page.unroute("**/dashboard/services/**", inspect);
    ensure(
      same && (await count()) === 2,
      "exact retained request after expiry no duplicate",
    );
    await page.getByText(/The original trial has ended/).waitFor();
    await expect(
      page.getByRole("button", { name: "Save changes", exact: true }),
    ).toHaveCount(0);
    await page.goto(options.appUrl + "/dashboard/services?shop=" + shop.id);
    await expect(
      page.getByRole("link", { name: "Create service", exact: true }),
    ).toHaveCount(0);
    await f.db.query("update public.shops set created_at=$2 where id=$1", [
      shop.id,
      original,
    ]);
    await f.db.query(
      "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where u.shop_id=s.id and s.id=$1",
      [shop.id],
    );
    checks.push(
      "dropped committed response freezes exact key/payload/version; receipt recovery after expiry and current read-only detail",
    );
    step("terminal archive confirmation and retained archive detail");
    await page.goto(
      options.appUrl + "/dashboard/services/" + id + "?shop=" + shop.id,
    );
    await expect(
      page.getByRole("button", { name: "Archive service", exact: true }),
    ).toBeDisabled();
    const confirm = page.getByRole("checkbox");
    await confirm.focus();
    await page.keyboard.press("Space");
    await page
      .getByRole("button", { name: "Archive service", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page.getByText(/This service is archived/).waitFor();
    await expect(
      page.getByRole("button", { name: "Save changes", exact: true }),
    ).toHaveCount(0);
    await page.goto(
      options.appUrl +
        "/dashboard/services?shop=" +
        shop.id +
        "&filter=archived",
    );
    await page
      .getByRole("link", { name: "Concurrent committed text", exact: true })
      .waitFor();
    await page.goto(options.appUrl + "/dashboard/services/new?shop=" + shop.id);
    await fill("Discard this draft");
    await page.reload();
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "",
    );
    checks.push(
      "explicit keyboard archive confirmation, retained archive detail/filter, draft loss on reload explained",
    );
    step("missing entitlement remains readable without new writes");
    const subscription = (
      await f.db.query(
        "select to_jsonb(s) value from public.subscriptions s where shop_id=$1",
        [shop.id],
      )
    ).rows[0].value;
    const subscriptionHistory = (
      await f.db.query(
        "select to_jsonb(h) value from public.subscription_history h where shop_id=$1",
        [shop.id],
      )
    ).rows;
    await f.db.query(
      "delete from public.subscription_history where shop_id=$1",
      [shop.id],
    );
    await f.db.query("delete from public.subscriptions where shop_id=$1", [
      shop.id,
    ]);
    await page.goto(
      options.appUrl + "/dashboard/services/" + id + "?shop=" + shop.id,
    );
    await page.getByText(/Write access is unavailable/).waitFor();
    await expect(page.getByLabel("Service name", { exact: true })).toHaveValue(
      "Concurrent committed text",
    );
    await expect(
      page.getByRole("button", { name: "Save changes", exact: true }),
    ).toHaveCount(0);
    await f.db.query(
      "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1::jsonb)",
      [JSON.stringify(subscription)],
    );
    for (const h of subscriptionHistory)
      await f.db.query(
        "insert into public.subscription_history select * from jsonb_populate_record(null::public.subscription_history,$1::jsonb)",
        [JSON.stringify(h.value)],
      );
    checks.push(
      "missing subscription read-only detail and explicit unavailable entitlement notice",
    );
    step(
      "retained revoked and recovery tokens cannot disclose selector choices",
    );
    const revoked = f.remember(await f.login(owner));
    const revokedContext = await context(),
      rp = await revokedContext.newPage();
    const install = async (c, s) => {
      await c.addCookies([
        {
          name: "maw3ady-session",
          value:
            "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"),
          url: options.appUrl,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    };
    await install(revokedContext, revoked);
    const revokedId = JSON.parse(
      Buffer.from(revoked.access_token.split(".")[1], "base64url"),
    ).session_id;
    await f.db.query("delete from auth.sessions where id=$1", [revokedId]);
    await rp.goto(options.appUrl + "/dashboard/services");
    ensure(
      !(await rp.locator("body").innerText()).includes(shop.application.name),
      "revoked selector has no shop names",
    );
    if (!options.hostedTarget) {
      ensure(
        (await f.request("/auth/v1/recover", { body: { email: owner.email } }))
          .status === 200,
        "browser negative recovery initiated",
      );
      const recovered = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: owner.email,
              token: await f.mailCode(owner, "recovery"),
            },
          }),
          "genuine recovery token",
        ),
      );
      const recoveryContext = await context(),
        recoveryPage = await recoveryContext.newPage();
      await install(recoveryContext, recovered);
      await recoveryPage.goto(options.appUrl + "/dashboard/services");
      ensure(
        !(await recoveryPage.locator("body").innerText()).includes(
          shop.application.name,
        ),
        "recovery selector has no shop names",
      );
    } else
      hostedPending.push(
        "recovery-token selector denial requires email provider",
      );
    checks.push(
      options.hostedTarget
        ? "no selector disclosure for retained revoked tokens; recovery token case pending"
        : "focused-review correction: no selector disclosure for retained revoked or genuine recovery tokens",
    );
    step("session isolation, refresh, logout and public closure");
    const otherSession = f.remember(sessionFromCookies(await ic.cookies()));
    ensure(
      otherSession.access_token !== session.access_token,
      "independent browser sessions",
    );
    await page.goto(options.appUrl + "/account");
    step("current-session logout completes before protected navigation");
    const leaving = f.remember(sessionFromCookies(await oc.cookies()));
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await page.waitForURL("**/login?notice=signed-out");
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from auth.sessions where id=$1",
          [
            JSON.parse(
              Buffer.from(leaving.access_token.split(".")[1], "base64url"),
            ).session_id,
          ],
        )
      ).rows[0].n === 0,
      "browser logout persisted session removal",
    );
    await page.goto(options.appUrl + "/dashboard/services?shop=" + shop.id);
    await page.waitForURL("**/login");
    step("independent session survives logout and reload");
    await ip.goto(options.appUrl + "/dashboard/services?shop=" + shop.id);
    await ip
      .getByRole("heading", { name: shop.application.name, exact: true })
      .waitFor();
    await ip.reload();
    await ip
      .getByRole("heading", { name: shop.application.name, exact: true })
      .waitFor();
    step("public closure and sensitive-output exclusion");
    for (const url of [
      "/dashboard/bookings",
      "/api/bookings",
      "/fictional-city/" + shop.application.slug,
    ])
      ensure(
        (await ip.request.get(options.appUrl + url)).status() === 404,
        "unrelated operations closed",
      );
    for (const c of contexts) {
      const storage = await c.pages()[0]?.evaluate(() => ({
        local: localStorage.length,
        session: sessionStorage.length,
      }));
      if (storage)
        ensure(
          storage.local === 0 && storage.session === 0,
          "no browser storage",
        );
    }
    ensure(
      diagnostics.length === 0,
      "sensitive console and page-error exclusion",
    );
    options.assertCleanDiagnostics(f.secrets);
    checks.push(
      "independent normal sessions, reload/logout, no Web Storage, no sensitive diagnostics and unrelated/public closure",
    );
    return {
      pending: hostedPending,
      checks,
      layouts: [320, 390, 1440],
      screenshots: false,
    };
  } catch (error) {
    const failure = {
      stage,
      checks,
      kind:
        error.name === "TimeoutError"
          ? "timeout"
          : /strict mode violation/.test(error.message ?? "")
            ? "strict-locator"
            : "assertion",
      assertion: error.message?.startsWith("Admin acceptance:")
        ? error.message
        : null,
      route: ownerPage
        ? new URL(ownerPage.url()).pathname.replace(/[a-f0-9-]{36}/g, "[id]")
        : null,
      services: diagnosticShop
        ? (
            await f.db.query(
              "select version,is_active,price_usd::text price from public.services where shop_id=$1 order by id",
              [diagnosticShop],
            )
          ).rows
        : [],
      activationControls: ownerPage
        ? await ownerPage
            .getByRole("button", { name: "Activate privately", exact: true })
            .count()
        : null,
      deactivationControls: ownerPage
        ? await ownerPage
            .getByRole("button", { name: "Deactivate", exact: true })
            .count()
        : null,
    };
    await fs.writeFile(
      path.join(options.artifactDir, "services-browser-failure.json"),
      JSON.stringify(failure, null, 2) + "\n",
      { flag: "wx" },
    );
    throw Error(
      "Owner services browser failed at " +
        stage +
        " (sensitive diagnostics suppressed)",
    );
  } finally {
    if (browser) await browser.close();
    await f.db.end();
  }
}
