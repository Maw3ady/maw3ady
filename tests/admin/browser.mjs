import { chromium } from "@playwright/test";
import { adminFixture, ensure } from "./acceptance.mjs";
import { totp, nextTotp } from "./totp.mjs";

// No traces, HAR, videos, screenshots, console bodies, request bodies or snapshots.
export async function runAdminBrowserTests(options) {
  const f = await adminFixture(options);
  let browser;
  const checks = [];
  const diagnostics = [];
  let stage = "fixture signup and login";
  let recoveryTransition = null;
  try {
    const user = await f.account(true),
      other = await f.account();
    browser = await chromium.launch({ channel: "msedge", headless: true });
    async function observedContext(settings) {
      const context = await browser.newContext(settings);
      context.on("page", (p) => {
        p.on("console", (m) => {
          const sensitive = f.secrets.some((s) => s && m.text().includes(s));
          if (m.type() !== "error" && !sensitive) return;
          let source = "other";
          try {
            const url = new URL(m.location().url);
            if (url.origin === options.appUrl)
              source =
                url.pathname === "/favicon.ico" ? "favicon" : "application";
          } catch {
            /* No raw diagnostic URL is retained. */
          }
          diagnostics.push({
            kind: /Content Security Policy|Refused to/i.test(m.text())
              ? "policy"
              : "console",
            http: /status of (\d{3})/.exec(m.text())?.[1] ?? null,
            source,
            sensitive,
          });
        });
        p.on("pageerror", (error) => {
          diagnostics.push({
            kind: "pageerror",
            sensitive: f.secrets.some((s) => s && error.message.includes(s)),
          });
        });
      });
      return context;
    }
    const context = await observedContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await context.newPage();
    async function login(p, account) {
      await p.goto(`${options.appUrl}/login?returnTo=/admin`);
      ensure(
        (await p.locator('input[name="returnTo"]').inputValue()) === "/admin",
        "login preserves bounded admin destination",
      );
      await p.getByLabel("Email address", { exact: true }).fill(account.email);
      await p.getByLabel("Password", { exact: true }).fill(account.password);
      await p.getByRole("button", { name: "Log in", exact: true }).click();
    }
    async function layouts(p, label) {
      for (const width of [390, 1440]) {
        await p.setViewportSize({ width, height: 900 });
        ensure(
          await p
            .locator("body")
            .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          label,
        );
      }
    }
    const denied = await page.request.get(`${options.appUrl}/admin/access`);
    ensure(denied.status() === 403, "anonymous app API denial");
    stage = "bounded login return destination";
    for (const query of [
      "returnTo=https%3A%2F%2Fattacker.invalid",
      "returnTo=%2F%2Fattacker.invalid",
      "returnTo=/admin&returnTo=/account",
    ]) {
      await page.goto(`${options.appUrl}/login?${query}`);
      ensure(
        (await page.locator('input[name="returnTo"]').inputValue()) ===
          "/account",
        "unsafe or duplicate login destination falls back locally",
      );
    }
    stage = "login reaches admin setup";
    await login(page, user);
    await page
      .getByRole("heading", { name: "Set up your authenticator" })
      .waitFor();
    stage = "AAL1 API denial and private setup GET";
    ensure(
      (await page.request.get(`${options.appUrl}/admin/access`)).status() ===
        403,
      "AAL1 app API denial",
    );
    const response = await page.request.get(`${options.appUrl}/admin/mfa`);
    ensure(
      /private.*no-store/.test(response.headers()["cache-control"] ?? ""),
      "private no-store setup",
    );
    ensure(
      !(await response.text()).includes("otpauth://"),
      "GET contains no setup secret",
    );
    stage = "genuine same-origin CSRF denial";
    // Preserve the genuine Server Action ID and same Origin; alter only CSRF.
    const factorCount = async () =>
      (
        await f.db.query(
          "select count(*)::int n from auth.mfa_factors where user_id=$1",
          [user.id],
        )
      ).rows[0].n;
    const beforeCsrf = await factorCount();
    const csrfCookie = (await context.cookies()).find((c) =>
      /csrf$/.test(c.name),
    );
    ensure(csrfCookie, "CSRF cookie exists");
    let intercepted = false;
    const tamper = async (route) => {
      const request = route.request();
      if (request.method() === "POST" && request.headers()["next-action"]) {
        const body = request.postData();
        ensure(
          body?.includes(csrfCookie.value),
          "genuine CSRF action captured",
        );
        intercepted = true;
        await route.continue({
          postData: body.replaceAll(csrfCookie.value, "b".repeat(64)),
        });
      } else await route.continue();
    };
    await page.route("**/admin/mfa", tamper);
    await page.getByRole("button", { name: "Start TOTP setup" }).click();
    await page
      .getByRole("alert")
      .filter({ hasText: "This request could not be verified" })
      .waitFor();
    await page.unroute("**/admin/mfa", tamper);
    ensure(
      intercepted && (await factorCount()) === beforeCsrf,
      "same-origin invalid CSRF preserves factors",
    );
    stage = "enrollment and reload";
    const start = page.getByRole("button", { name: "Start TOTP setup" });
    await start.focus();
    await page.keyboard.press("Enter");
    const output = page.getByLabel("Manual setup key", { exact: true });
    await output.waitFor();
    const firstSecret = await output.textContent();
    f.secrets.push(firstSecret);
    ensure(
      (await page.getByRole("img", { name: /private setup code/ }).count()) ===
        1,
      "private QR accessible alternative",
    );
    await layouts(page, "setup QR narrow/wide layout");
    await page.reload();
    ensure(
      (await page.getByLabel("Manual setup key", { exact: true }).count()) ===
        0,
      "reload loses enrollment material",
    );
    await page.getByRole("button", { name: "Start another setup" }).click();
    await output.waitFor();
    const secret = await output.textContent();
    f.secrets.push(secret);
    ensure(
      secret && secret !== firstSecret && (await factorCount()) === 2,
      "explicit additional setup retains abandoned factor",
    );
    stage = "confirmation concurrent with forbidden factor removal";
    let removalAttempt;
    let concurrentRemoval;
    let confirmedFactorId;
    let removalFailure = "no completed response";
    const removalResponses = [];
    const remove = async () => {
      const response = await page.request.post(
        `${options.appUrl}/admin/mfa`,
        removalAttempt,
      );
      const body = await response.text();
      const invalid = body.includes('"code":"invalid"');
      const facts = {
        http: response.status(),
        invalid,
        csrf: body.includes('"code":"csrf"'),
        redirect:
          response.headers()["x-action-redirect"]?.startsWith("/admin") ??
          false,
      };
      removalResponses.push(facts);
      ensure(
        response.status() === 200 && invalid,
        `removed operation rejected at genuine action boundary ${JSON.stringify(facts)}`,
      );
    };
    const race = async (route) => {
      const request = route.request();
      if (request.method() === "POST" && request.headers()["next-action"]) {
        const fields = await new Response(request.postDataBuffer(), {
          headers: { "content-type": request.headers()["content-type"] },
        }).formData();
        const operation = [...fields.keys()].find(
          (k) => k.endsWith("_operation") && fields.get(k) === "verify",
        );
        ensure(operation, "genuine verify action captured");
        const prefix = operation.slice(0, -"operation".length);
        confirmedFactorId = fields.get(prefix + "factorId");
        fields.set(operation, "discard");
        fields.delete(prefix + "code");
        ensure(
          [...fields.values()].every((v) => typeof v === "string"),
          "action fields are bounded strings",
        );
        ensure(
          fields.get(prefix + "csrfToken") ===
            (await context.cookies()).find((c) => /csrf$/.test(c.name))?.value,
          "forged operation retains genuine matching CSRF",
        );
        removalAttempt = {
          maxRedirects: 0,
          headers: {
            origin: options.appUrl,
            "next-action": request.headers()["next-action"],
            accept: "text/x-component",
          },
          // Keep React's original field order. An object moves numeric root
          // field "0" ahead of its FormData fields during streaming decoding.
          multipart: fields,
        };
        // Both ordinary requests overlap; no privileged verification/removal.
        // Settle immediately so a failed overlapping request cannot terminate
        // the runner before its ownership-verified cleanup path executes.
        concurrentRemoval = remove().then(
          () => true,
          (error) => {
            removalFailure = error.message?.startsWith("Admin acceptance:")
              ? error.message
              : "ordinary action request failed";
            return false;
          },
        );
        await route.continue();
      } else await route.continue();
    };
    await page.route("**/admin/mfa", race);
    const confirmationCode = totp(secret);
    f.secrets.push(confirmationCode);
    await page
      .getByLabel("Authenticator code", { exact: true })
      .fill(confirmationCode);
    await page
      .getByRole("button", { name: "Verify code", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Administrator access confirmed" })
      .waitFor();
    ensure(
      await concurrentRemoval,
      `overlapping forbidden removal rejected: ${removalFailure}`,
    );
    await page.unroute("**/admin/mfa", race);
    ensure(
      removalAttempt && confirmedFactorId,
      "overlapping removal attempt completed",
    );
    await remove();
    ensure(
      (
        await f.db.query(
          "select status from auth.mfa_factors where id=$1 and user_id=$2",
          [confirmedFactorId, user.id],
        )
      ).rows[0]?.status === "verified",
      "concurrent and subsequent forbidden removal preserve verified factor",
    );
    checks.push(
      "genuine confirmation survives overlapping and AAL2 forbidden removal actions",
    );
    ensure(
      (await page.request.get(`${options.appUrl}/admin/access`)).status() ===
        200,
      "genuine app AAL2",
    );
    ensure(
      await page
        .locator("body")
        .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "narrow layout no horizontal overflow",
    );
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await page
      .getByRole("heading", { name: "Administrator access confirmed" })
      .waitFor();
    ensure(
      await page
        .locator("body")
        .evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "wide layout no overflow",
    );
    ensure(
      await page.evaluate(
        () => localStorage.length === 0 && sessionStorage.length === 0,
      ),
      "no Web Storage",
    );
    ensure(
      !(await page.content()).includes(secret) &&
        !(await page.content()).includes("otpauth://"),
      "landing excludes enrollment material",
    );
    const cookies = await context.cookies();
    ensure(
      cookies
        .filter((c) => /session/.test(c.name))
        .every((c) => c.httpOnly && c.sameSite === "Lax"),
      "same HttpOnly session system",
    );
    checks.push(
      "keyboard setup and genuine confirmation",
      "abandonment reload and retained factors",
      "narrow/wide reload, no-store and secret/storage exclusions",
    );
    stage = "independent session challenge and revocation";
    const independent = await observedContext();
    const second = await independent.newPage();
    await login(second, user);
    await second
      .getByRole("heading", { name: "Confirm administrator access" })
      .waitFor();
    ensure(
      (await second.request.get(`${options.appUrl}/admin/access`)).status() ===
        403,
      "independent password session requires MFA",
    );
    await layouts(second, "challenge narrow/wide layout");
    await second.getByLabel("Authenticator code", { exact: true }).focus();
    ensure(
      await second
        .getByLabel("Authenticator code", { exact: true })
        .evaluate((e) => document.activeElement === e),
      "keyboard challenge focus",
    );
    const current = await nextTotp(secret);
    f.secrets.push(current);
    await second
      .getByLabel("Authenticator code", { exact: true })
      .fill(current);
    await second
      .getByRole("button", { name: "Verify code", exact: true })
      .click();
    await second
      .getByRole("heading", { name: "Administrator access confirmed" })
      .waitFor();
    await f.db.query(
      "update public.admin_users set is_active=false where user_id=$1",
      [user.id],
    );
    ensure(
      (await second.request.get(`${options.appUrl}/admin/access`)).status() ===
        403,
      "live membership revocation on browser request",
    );
    await second.reload();
    await second
      .getByRole("heading", {
        name: "Administrator access is unavailable for this session.",
      })
      .waitFor();
    await f.db.query(
      "update public.admin_users set is_active=true where user_id=$1",
      [user.id],
    );
    await second.goto(`${options.appUrl}/account`);
    await second.getByRole("button", { name: "Log out", exact: true }).click();
    await second.waitForURL("**/login?notice=signed-out");
    ensure(
      (await second.request.get(`${options.appUrl}/admin/access`)).status() ===
        403,
      "logout denies admin",
    );
    await login(second, other);
    await second
      .getByRole("heading", {
        name: "Administrator access is unavailable for this session.",
      })
      .waitFor();
    ensure(
      (await second.request.get(`${options.appUrl}/admin/access`)).status() ===
        403,
      "ordinary metadata-forged admin denied",
    );
    const csrf = await page.request.post(`${options.appUrl}/admin/mfa`, {
      headers: { origin: "https://attacker.invalid" },
      form: { operation: "enroll" },
    });
    ensure(csrf.status() === 403, "Origin denial");
    if (options.hostedTarget) {
      ensure(diagnostics.length === 0, "no browser diagnostics");
      return {
        checks,
        pending: [
          "MFA password recovery, factor persistence and post-recovery login require email provider",
        ],
        removalResponses,
        screenshots: 0,
      };
    }
    stage = "MFA account recovery without bypass";
    const recoveryContext = await observedContext();
    const recoveryPage = await recoveryContext.newPage();
    await recoveryPage.goto(`${options.appUrl}/forgot-password`);
    await recoveryPage
      .getByLabel("Email address", { exact: true })
      .fill(user.email);
    await recoveryPage
      .getByRole("button", { name: "Send recovery code", exact: true })
      .click();
    await recoveryPage.waitForURL("**/recover");
    stage = "confirm recovery email";
    await recoveryPage
      .getByLabel("Email address", { exact: true })
      .fill(user.email);
    await recoveryPage
      .getByLabel("Six-digit code", { exact: true })
      .fill(await f.mailCode(user, "recovery"));
    await recoveryPage
      .getByRole("button", { name: "Continue to reset password", exact: true })
      .click();
    await recoveryPage.waitForURL("**/reset-password");
    await recoveryPage
      .locator('form[aria-label="reset"][aria-busy="false"]')
      .waitFor();
    const resetAlert = recoveryPage
      .getByRole("form", { name: "reset", exact: true })
      .getByRole("alert");
    ensure(
      (
        await recoveryPage.request.get(`${options.appUrl}/admin/access`)
      ).status() === 403,
      "recovery cookies cannot authorize admin",
    );
    const newPassword = user.password + "Revised7";
    f.secrets.push(newPassword);
    await recoveryPage
      .getByLabel("New password", { exact: true })
      .fill(newPassword);
    await recoveryPage
      .getByLabel("Confirm new password", { exact: true })
      .fill(newPassword);
    ensure(
      (await recoveryPage.locator('input[name="csrfToken"]').inputValue()) ===
        (await recoveryContext.cookies()).find((c) => /csrf$/.test(c.name))
          ?.value,
      "recovery form retains genuine matching CSRF",
    );
    stage = "completed reset action and cleared recovery authority";
    const [resetResponse] = await Promise.all([
      recoveryPage.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname === "/reset-password",
      ),
      recoveryPage
        .getByRole("button", { name: "Reset password", exact: true })
        .click(),
    ]);
    recoveryTransition = {
      http: resetResponse.status(),
      passwordFailureResult: false,
      bodyUnavailable: false,
    };
    ensure(
      Boolean((await resetResponse.request().allHeaders())["next-action"]),
      "genuine browser reset action captured",
    );
    // A redirect/revalidation can discard a response body in the browser. The
    // body is optional diagnostic evidence, never the recovery success oracle.
    // Exact destination, cleared authority, real login and factor checks follow.
    try {
      recoveryTransition.passwordFailureResult = (
        await resetResponse.text()
      ).includes(
        "We could not change your password. Request a fresh recovery code and try again.",
      );
    } catch {
      recoveryTransition.bodyUnavailable = true;
    }
    ensure(
      [200, 303].includes(resetResponse.status()),
      "reset action completed without HTTP failure",
    );
    // Provider refusal for an MFA account is an open recovery gate, never
    // permission to reset its factor or manufacture an elevated session.
    // A cleared recovery context can redirect before the streamed action result
    // is delivered to the form. Match exact safe outcomes, then verify the
    // cookies, real credentials and persisted factor; do not accept any alert.
    await Promise.race([
      recoveryPage.waitForURL(
        (u) =>
          u.origin === options.appUrl &&
          ((u.pathname === "/forgot-password" && !u.search) ||
            (u.pathname === "/login" && u.search === "?notice=reset")),
      ),
      resetAlert
        .filter({ hasText: "We could not change your password." })
        .waitFor(),
    ]);
    const passwordReset = new URL(recoveryPage.url()).pathname === "/login";
    recoveryTransition.reset = passwordReset;
    recoveryTransition.returnedToRecoveryStart =
      new URL(recoveryPage.url()).pathname === "/forgot-password";
    if (passwordReset) user.password = newPassword;
    ensure(
      !(await recoveryContext.cookies()).some((c) =>
        /^maw3ady-recovery(?:[.-]|$)/.test(c.name),
      ),
      "completed reset attempt clears recovery session and consumed grant",
    );
    stage = "post-recovery real password login still requires MFA";
    await login(recoveryPage, user);
    await recoveryPage
      .getByRole("heading", { name: "Confirm administrator access" })
      .waitFor();
    stage = "recovery factor persistence and sensitive-output checks";
    ensure(
      (
        await recoveryPage.request.get(`${options.appUrl}/admin/access`)
      ).status() === 403,
      "password recovery never bypasses MFA",
    );
    ensure(
      (
        await f.db.query(
          "select count(*)::int n from auth.mfa_factors where user_id=$1 and status='verified'",
          [user.id],
        )
      ).rows[0].n === 1,
      "recovery retains verified factor",
    );
    checks.push(
      passwordReset
        ? "admin password reset completed; subsequent login requires MFA"
        : "reset not completed; recovery authority cleared; existing login still requires MFA",
    );
    checks.push(
      "independent session challenge, live revocation, logout and ordinary denial",
      "Origin denial and genuine same-origin CSRF action denial",
    );
    ensure(
      diagnostics.length === 0,
      `no browser diagnostics: ${JSON.stringify(diagnostics)}`,
    );
    return {
      checks,
      passwordReset,
      recoveryGateOpen: !passwordReset,
      recoveryTransition,
      removalResponses,
      screenshots: 0,
      passed: true,
    };
  } catch (error) {
    // Playwright errors may include DOM text. Never forward it to evidence/logs.
    const label = error.message?.startsWith("Admin acceptance:")
      ? `; ${error.message}`
      : "";
    throw new Error(
      `Admin browser acceptance failed at ${stage}${label}; transition ${JSON.stringify(recoveryTransition)}; diagnostics ${JSON.stringify(diagnostics)}; sensitive details suppressed`,
    );
  } finally {
    if (browser) await browser.close();
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets.filter(Boolean));
    f.secrets.length = 0;
  }
}
