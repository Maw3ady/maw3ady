import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { adminFixture, ensure } from "../admin/acceptance.mjs";
import { totp, nextTotp } from "../admin/totp.mjs";
import {
  reviewApplication,
  reviewSchemas,
  assertProjection,
} from "./acceptance.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";

// Transient memory only: no trace, screenshot, HAR, storage state or response dumps.
export async function runShopReviewBrowserTests(options) {
  const f = await adminFixture(options),
    checks = [],
    diagnostics = [];
  let browser,
    stage = "fixtures";
  let reviewerPage;
  let deniedDetailTransport = null;
  const browserTargets = [];
  const step = (name) => {
    stage = name;
    console.log("Shop review browser: " + name);
  };
  try {
    const reviewer = await f.account(true);
    await f.db.query(
      "update public.admin_users set role='owner' where user_id=$1",
      [reviewer.id],
    );
    const owner = await f.account(),
      foreign = await f.account();
    const approved = await reviewApplication(f, owner, {
        name: "Fictional Review Approval",
      }),
      rejected = await reviewApplication(f, owner, {
        name: "Fictional Review Rejection",
      });
    browserTargets.push(approved.id, rejected.id);
    browser = await chromium.launch({ channel: "msedge", headless: true });
    async function context() {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      c.on("page", (p) => {
        p.on("console", (m) => {
          if (f.secrets.some((s) => s && m.text().includes(s)))
            diagnostics.push("sensitive-console");
        });
        p.on("pageerror", () => diagnostics.push("pageerror"));
      });
      return c;
    }
    const rc = await context(),
      oc = await context(),
      fc = await context();
    const page = await rc.newPage(),
      op = await oc.newPage(),
      fp = await fc.newPage();
    reviewerPage = page;
    async function login(p, user, admin = false) {
      await p.goto(
        options.appUrl + "/login" + (admin ? "?returnTo=/admin" : ""),
      );
      await p.getByLabel("Email address", { exact: true }).fill(user.email);
      await p.getByLabel("Password", { exact: true }).fill(user.password);
      await p.getByRole("button", { name: "Log in", exact: true }).click();
    }
    async function layouts(p) {
      for (const width of [390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        ensure(
          await p
            .locator("body")
            .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          "review narrow/wide no overflow",
        );
      }
    }
    step("password login reaches setup");
    await login(page, reviewer, true);
    await page
      .getByRole("heading", { name: "Set up your authenticator" })
      .waitFor();
    step("AAL1 queue denial");
    await page.goto(options.appUrl + "/admin/shops");
    await page.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    step("own TOTP enrollment display");
    await page.goto(options.appUrl + "/admin/mfa");
    await page.getByRole("button", { name: "Start TOTP setup" }).click();
    const output = page.getByLabel("Manual setup key", { exact: true });
    await output.waitFor();
    const secret = await output.textContent();
    f.secrets.push(secret);
    step("genuine browser TOTP confirmation");
    await page
      .getByLabel("Authenticator code", { exact: true })
      .fill(totp(secret));
    await page
      .getByRole("button", { name: "Verify code", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Administrator access confirmed" })
      .waitFor();
    step("owner-role capability navigation");
    const browserSession = f.remember(sessionFromCookies(await rc.cookies()));
    ensure(
      (await f.request("/auth/v1/user", { token: browserSession.access_token }))
        .data?.id === reviewer.id,
      "browser provider identity matches reviewer",
    );
    const capabilityStarted = Date.now();
    const capability = await f.rpc(
      browserSession,
      "admin_shop_application_queue",
      { cursor: null, page_size: 1 },
    );
    ensure(
      capability.status === 200,
      "browser-session queue capability HTTP " + capability.status,
    );
    console.log(
      "Shop review browser: capability RPC milliseconds " +
        (Date.now() - capabilityStarted),
    );
    assertProjection(
      (await reviewSchemas()).queueSchema,
      capability.data,
      "actual application queue schema",
    );
    console.log(
      "Shop review browser: capability link count " +
        (await page
          .getByRole("link", { name: "Review shop applications", exact: true })
          .count()),
    );
    step("capability link click");
    await page
      .getByRole("link", { name: "Review shop applications", exact: true })
      .click();
    step("queue heading");
    await page
      .getByRole("heading", { name: "Shop applications", exact: true })
      .waitFor();
    await layouts(page);
    checks.push(
      "genuine browser login/enrollment AAL2; AAL1 queue denial; capability entry and layouts",
    );
    step("approval keyboard validation");
    await page.goto(options.appUrl + "/admin/shops/" + approved.id);
    ensure(
      /private.*no-store/.test(
        (await page.request.get(page.url())).headers()["cache-control"] ?? "",
      ),
      "private review response",
    );
    await layouts(page);
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("alert")
      .filter({ hasText: "Check the decision" })
      .waitFor();
    await expect(
      page.getByRole("alert").filter({ hasText: "Check the decision" }),
    ).toBeFocused();
    await page
      .getByLabel("I confirm this decision and its effect.", { exact: true })
      .check();
    step("approval CSRF and Origin denials");
    const csrf = (await rc.cookies()).find((c) => /csrf$/.test(c.name));
    ensure(csrf, "csrf cookie");
    let captured = null;
    const tamper = async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"]) {
        captured = { body: req.postData(), headers: req.headers() };
        await route.continue({
          postData: req.postData().replaceAll(csrf.value, "b".repeat(64)),
        });
      } else await route.continue();
    };
    await page.route("**/admin/shops/*", tamper);
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "could not be verified" })
      .waitFor();
    await page.unroute("**/admin/shops/*", tamper);
    const state = async (id) =>
      (await f.db.query("select status from public.shops where id=$1", [id]))
        .rows[0].status;
    ensure(
      (await state(approved.id)) === "pending",
      "CSRF no persisted decision",
    );
    ensure(captured, "genuine decision action captured");
    for (const origin of ["https://attacker.invalid", null]) {
      const headers = {
        "next-action": captured.headers["next-action"],
        "content-type": captured.headers["content-type"],
        ...(origin ? { origin } : {}),
      };
      const r = await page.request.post(
        options.appUrl + "/admin/shops/" + approved.id,
        { headers, data: captured.body },
      );
      ensure(
        r.status() >= 400 || (await r.text()).includes('"code":"csrf"'),
        "foreign/missing Origin denied",
      );
      ensure(
        (await state(approved.id)) === "pending",
        "Origin preserves pending",
      );
    }
    ensure(
      (
        await page.request.get(
          options.appUrl + "/admin/shops/" + approved.id + "?decision=approve",
        )
      ).status() === 200 && (await state(approved.id)) === "pending",
      "GET cannot decide",
    );
    await page.reload();
    step("stale review reload and keyboard approval");
    await f.db.query(
      "insert into public.shop_categories(shop_id,category) values($1,'barber')",
      [approved.id],
    );
    await page
      .getByLabel("I confirm this decision and its effect.", { exact: true })
      .check();
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .click();
    step("stale review error display");
    await page
      .getByRole("alert")
      .filter({ hasText: "application changed" })
      .waitFor();
    step("stale review document reload");
    await page
      .getByRole("link", { name: "Reload application", exact: true })
      .click();
    ensure(
      !(await page
        .getByLabel("I confirm this decision and its effect.", { exact: true })
        .isChecked()),
      "document reload clears old frozen command",
    );
    const confirmation = page.getByLabel(
      "I confirm this decision and its effect.",
      { exact: true },
    );
    await expect(confirmation).toBeEnabled();
    await confirmation.focus();
    await page.keyboard.press("Space");
    await expect(confirmation).toBeChecked();
    step("keyboard approval result");
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("status")
      .filter({ hasText: "Decision recorded." })
      .waitFor();
    ensure(
      (await state(approved.id)) === "active",
      "browser approval persisted",
    );
    step("approved result reload");
    await page.reload();
    await page.getByText("Application approved", { exact: true }).waitFor();
    ensure(
      (await page
        .getByRole("button", { name: "Record decision", exact: true })
        .count()) === 0,
      "decided read-only",
    );
    checks.push(
      "keyboard confirmation/focus; genuine CSRF/Origin/GET denials; approval/reload read-only",
    );
    stage = "unknown-outcome rejection retry";
    await page.goto(options.appUrl + "/admin/shops/" + rejected.id);
    await page.getByLabel("Reject application", { exact: true }).check();
    await page
      .getByLabel("Reason visible to the owner", { exact: true })
      .fill("Too short");
    await page
      .getByLabel("I confirm this decision and its effect.", { exact: true })
      .check();
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Check the decision" })
      .waitFor();
    const reason = "<script>not executable</script>" + "R".repeat(469);
    f.secrets.push(reason);
    await page
      .getByLabel("Reason visible to the owner", { exact: true })
      .fill(reason);
    let lost = false;
    const lose = async (route) => {
      const req = route.request();
      if (!lost && req.method() === "POST" && req.headers()["next-action"]) {
        lost = true;
        await route.fetch();
        await route.abort("failed");
      } else await route.continue();
    };
    await page.route("**/admin/shops/*", lose);
    await page
      .getByRole("button", { name: "Record decision", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "outcome is unknown" })
      .waitFor();
    await page.unroute("**/admin/shops/*", lose);
    await layouts(page);
    ensure(
      (await state(rejected.id)) === "rejected",
      "response lost after commit",
    );
    ensure(
      await page
        .getByLabel("Reason visible to the owner", { exact: true })
        .isDisabled(),
      "unknown freezes payload",
    );
    await page
      .getByRole("button", { name: "Retry the same decision", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Decision recorded." })
      .waitFor();
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.shop_application_decisions where shop_id=$1",
          [rejected.id],
        )
      ).rows[0].n === 1,
      "unknown retry one receipt",
    );
    checks.push(
      "reason validation; response lost after commit; frozen same-key retry yields one decision",
    );
    stage = "owner outcome isolation and reload";
    await login(op, owner);
    await op.waitForURL("**/account");
    await op.goto(options.appUrl + "/dashboard?shop=" + approved.id);
    await op.getByText("Application approved", { exact: true }).waitFor();
    await op.goto(options.appUrl + "/dashboard?shop=" + rejected.id);
    await op.getByText(reason, { exact: true }).waitFor();
    await layouts(op);
    await op.reload();
    await op.getByText(reason, { exact: true }).waitFor();
    for (const hint of ["invalid", approved.id + "&shop=" + rejected.id]) {
      await op.goto(options.appUrl + "/dashboard?shop=" + hint);
      await op
        .getByRole("alert")
        .filter({ hasText: "not available" })
        .waitFor();
    }
    await login(fp, foreign);
    await fp.waitForURL("**/account");
    await fp.goto(options.appUrl + "/dashboard?shop=" + rejected.id);
    await fp.getByRole("alert").filter({ hasText: "not available" }).waitFor();
    ensure(
      !(await fp.locator("body").innerText()).includes(reason),
      "foreign reason excluded",
    );
    if (options.ownerServices) {
      await op.goto(options.appUrl + "/dashboard/services?shop=" + approved.id);
      await op
        .getByText(/The original trial has ended|Changes are available/)
        .waitFor();
      await op.goto(options.appUrl + "/dashboard/services?shop=" + rejected.id);
      await op.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
      await fp.goto(options.appUrl + "/dashboard/services?shop=" + approved.id);
      await fp.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    }
    for (const url of options.ownerServices
      ? ["/dashboard/bookings"]
      : ["/dashboard/services", "/dashboard/bookings"]) {
      const response = await op.request.get(options.appUrl + url);
      const html = await response.text();
      const surface = {
        path: url,
        status: response.status(),
        notFoundHeading: /<h1\b[^>]*>Page not found<\/h1>/.test(html),
        noindex: /<meta\b[^>]*name="robots"[^>]*content="noindex"[^>]*>/.test(
          html,
        ),
        containsForm: /<form\b/i.test(html),
      };
      await fs.appendFile(
        path.join(
          options.artifactDir,
          "review-browser-unavailable-surface.jsonl",
        ),
        JSON.stringify(surface) + "\n",
      );
      ensure(response.status() === 404, "owner operations unavailable");
    }
    await op.goto(options.appUrl + "/dashboard?shop=" + rejected.id);
    await op
      .getByText(
        "Editing, reopening, appeals and resubmission are not available here. The original URL remains reserved.",
        { exact: true },
      )
      .waitFor();
    checks.push(
      "two owners, multi-shop outcomes, escaped reason, reload, invalid/duplicate/foreign selection; no operations",
    );
    step("live reviewer revocation");
    await f.db.query(
      "update public.admin_users set role='employee' where user_id=$1",
      [reviewer.id],
    );
    await page.goto(options.appUrl + "/admin/shops");
    await page.getByRole("alert").filter({ hasText: "unavailable" }).waitFor();
    const deniedRpc = await f.rpc(
      browserSession,
      "admin_shop_application_detail",
      { shop_id: approved.id },
    );
    ensure(
      deniedRpc.status === 403 && deniedRpc.data?.message === "not_authorized",
      "wrong-role detail RPC remains HTTP 403",
    );
    const deniedPage = await page.request.get(
      options.appUrl + "/admin/shops/" + approved.id,
    );
    const deniedHtml = await deniedPage.text();
    ensure(
      [200, 404].includes(deniedPage.status()) &&
        deniedHtml.includes("Page not found") &&
        ![
          approved.application.name,
          approved.application.email,
          approved.application.phone,
          reason,
          "Record decision",
        ]
          .filter(Boolean)
          .some((value) => deniedHtml.includes(value)),
      "wrong-role HTML is unavailable without target fields or action",
    );
    await page.goto(options.appUrl + "/admin/shops/" + approved.id);
    await page
      .getByRole("heading", { name: "Page not found", exact: true })
      .waitFor();
    const deniedDom = await page.locator("body").innerText();
    ensure(
      ![
        approved.application.name,
        approved.application.email,
        approved.application.phone,
        reason,
      ]
        .filter(Boolean)
        .some((value) => deniedDom.includes(value)) &&
        (await page
          .getByRole("button", { name: "Record decision", exact: true })
          .count()) === 0,
      "wrong-role DOM contains no target data or decision form",
    );
    const unknownPage = await page.goto(
      options.appUrl + "/admin/shops/11111111-1111-4111-8111-111111111111",
    );
    await page
      .getByRole("heading", { name: "Page not found", exact: true })
      .waitFor();
    ensure(
      unknownPage.status() === deniedPage.status(),
      "unknown and forbidden HTML transport are indistinguishable",
    );
    deniedDetailTransport = {
      rpc: deniedRpc.status,
      html: deniedPage.status(),
      unknownHtml: unknownPage.status(),
      targetFieldsExposed: false,
    };
    await f.db.query(
      "update public.admin_users set role='owner' where user_id=$1",
      [reviewer.id],
    );
    step("reviewer logout");
    await page.goto(options.appUrl + "/account");
    await page.getByRole("button", { name: "Log out", exact: true }).click();
    await page.waitForURL("**/login?notice=signed-out");
    ensure(
      (await page.request.get(options.appUrl + "/admin/access")).status() ===
        403,
      "logout denies admin access",
    );
    step("reviewer password login requires challenge");
    await login(page, reviewer, true);
    await page
      .getByRole("heading", { name: "Confirm administrator access" })
      .waitFor();
    await page
      .getByLabel("Authenticator code", { exact: true })
      .fill(await nextTotp(secret));
    await page
      .getByRole("button", { name: "Verify code", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Administrator access confirmed" })
      .waitFor();
    step("challenged reviewer reads decided application");
    await page.goto(options.appUrl + "/admin/shops/" + approved.id);
    await page.getByText("Application approved", { exact: true }).waitFor();
    for (const c of [rc, oc, fc]) {
      const p = c.pages()[0];
      ensure(
        await p.evaluate(
          () => localStorage.length === 0 && sessionStorage.length === 0,
        ),
        "no Web Storage drafts/credentials",
      );
    }
    ensure(diagnostics.length === 0, "no page errors/sensitive console");
    options.assertCleanDiagnostics(f.secrets);
    checks.push(
      "role revocation, logout/login genuine TOTP challenge, independent sessions and sensitive-output exclusion",
    );
    return {
      checks,
      diagnostics,
      deniedDetailTransport,
      artifacts: "sanitized response status and presence flags only",
      browser: browser.version(),
    };
  } catch (e) {
    let route = "unavailable";
    let alertPresent = false;
    if (reviewerPage && !reviewerPage.isClosed()) {
      const pathname = new URL(reviewerPage.url()).pathname;
      route = [
        "/login",
        "/account",
        "/admin",
        "/admin/mfa",
        "/admin/shops",
      ].includes(pathname)
        ? pathname
        : "other";
      alertPresent = (await reviewerPage.getByRole("alert").count()) > 0;
    }
    const knownAlerts = [];
    if (reviewerPage && !reviewerPage.isClosed()) {
      for (const [code, text] of Object.entries({
        invalid: "Check the decision",
        csrf: "could not be verified",
        changed: "application changed",
        unknown: "outcome is unknown",
        denied: "authority is no longer",
        ineligible: "not eligible",
        unavailable: "no longer available",
        key: "different decision",
        decided: "decision already exists",
        retry: "decision was not completed",
      })) {
        if (
          await reviewerPage
            .getByRole("alert")
            .filter({ hasText: text })
            .count()
        )
          knownAlerts.push(code);
      }
    }
    const persisted = [];
    for (const id of browserTargets) {
      const row = (
        await f.db.query(
          "select status::text, (select count(*)::int from maw3ady_private.shop_application_decisions d where d.shop_id=s.id) receipts from public.shops s where s.id=$1",
          [id],
        )
      ).rows[0];
      persisted.push({
        status: ["pending", "active", "rejected"].includes(row?.status)
          ? row.status
          : "other",
        receipts: row?.receipts ?? 0,
      });
    }
    throw new Error(
      "Shop review browser: " +
        stage +
        "; " +
        (e.message?.startsWith("Admin acceptance:")
          ? e.message
          : "browser assertion failed") +
        "; route " +
        route +
        "; alert " +
        alertPresent +
        "; known alerts " +
        JSON.stringify(knownAlerts) +
        "; persisted " +
        JSON.stringify(persisted) +
        "; type " +
        (e.name === "TimeoutError"
          ? "timeout"
          : /strict mode violation/.test(e.message ?? "")
            ? "strict-locator"
            : "assertion"),
      { cause: undefined },
    );
  } finally {
    if (browser) await browser.close();
    await f.db.end();
  }
}
