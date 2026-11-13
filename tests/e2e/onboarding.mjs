import { assertHostedOptions } from "../../scripts/hosted-booking-target.mjs";
import { randomBytes } from "node:crypto";
import { chromium } from "@playwright/test";
import path from "node:path";

const okay = (value, label) => {
  if (!value) throw new Error(`Onboarding browser: ${label}`);
};
async function handleRoute(route, handler, onFailure) {
  try {
    await handler(route);
  } catch {
    // Playwright dispatches route callbacks outside the awaited test action.
    // Capture failure without raw request diagnostics and let the suite's
    // ordinary failure/finally path close the browser and owned application.
    onFailure();
    await route.abort("failed").catch(() => {});
  }
}
async function handleDialog(dialog, onFailure) {
  try {
    if (dialog.type() === "beforeunload") await dialog.accept();
    else {
      onFailure();
      await dialog.dismiss();
    }
  } catch {
    onFailure();
  }
}
export async function runOnboardingBrowserSelfTests() {
  let failed = false;
  let aborted = false;
  await handleRoute(
    {
      abort: async () => {
        aborted = true;
      },
    },
    async () => {
      throw new Error("synthetic route failure");
    },
    () => {
      failed = true;
    },
  );
  okay(failed && aborted, "route failures are captured and aborted");
  failed = false;
  await handleRoute(
    {
      abort: async () => {
        throw new Error("already handled");
      },
    },
    async () => {
      throw new Error("synthetic route failure");
    },
    () => {
      failed = true;
    },
  );
  okay(failed, "abort rejection does not escape cleanup");
  failed = false;
  let completed = false;
  await handleRoute(
    {},
    async () => {
      completed = true;
    },
    () => {
      failed = true;
    },
  );
  okay(completed && !failed, "successful routes stay successful");
  let accepted = 0;
  const dialog = {
    type: () => "beforeunload",
    accept: async () => {
      accepted++;
    },
  };
  await handleDialog(dialog, () => {
    failed = true;
  });
  await handleDialog(dialog, () => {
    failed = true;
  });
  okay(
    accepted === 2 && !failed,
    "one handler accepts each navigation dialog once",
  );
  await handleDialog(
    {
      type: () => "beforeunload",
      accept: async () => {
        throw new Error("already handled");
      },
    },
    () => {
      failed = true;
    },
  );
  okay(failed, "dialog failure is captured for normal cleanup");
}
export async function runOnboardingBrowserTests({
  hostedTarget,
  apiUrl,
  anonKey,
  provisionFixtureAccount,
  appUrl,
  mailUrl,
  connect,
  assertCleanDiagnostics,
  artifactDir,
}) {
  if (hostedTarget)
    assertHostedOptions({ hostedTarget, apiUrl, appUrl, anonKey, connect });
  const pending = hostedTarget
    ? ["browser signup and email confirmation; preconfirmed fixture setup only"]
    : [];
  const app = new URL(appUrl);
  const mail = hostedTarget ? null : new URL(mailUrl);
  for (const url of hostedTarget ? [] : [app, mail])
    okay(
      url.protocol === "http:" &&
        url.hostname === "127.0.0.1" &&
        Number(url.port) >= 55420 &&
        Number(url.port) <= 55589 &&
        url.pathname === "/" &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password,
      "local destination guard",
    );
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const contexts = [];
  const secrets = [];
  const checks = [];
  let group = "setup";
  let runtimeFailure = false;
  let networkFailure = false;
  let routeFailure = false;
  let dialogFailure = false;
  const db = await connect();
  async function guardedRoute(surface, pattern, handler) {
    await surface.route(pattern, (route) =>
      handleRoute(route, handler, () => {
        routeFailure = true;
      }),
    );
  }
  async function check(name, action) {
    group = name;
    await action();
    okay(
      !runtimeFailure && !networkFailure && !routeFailure && !dialogFailure,
      "runtime or outbound request failure",
    );
    checks.push(name);
    console.log(`Onboarding browser group ${checks.length} passed: ${name}`);
  }
  async function context() {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "en-US",
      serviceWorkers: "block",
    });
    contexts.push(ctx);
    ctx.setDefaultTimeout(15000);
    ctx.setDefaultNavigationTimeout(20000);
    await guardedRoute(ctx, "**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== app.origin) {
        networkFailure = true;
        await route.abort();
      } else await route.continue();
    });
    ctx.on("page", (p) => {
      // Register once per page. One-shot handlers accumulate whenever a
      // navigation does not produce beforeunload, then race on a later dialog.
      p.on("dialog", (dialog) =>
        handleDialog(dialog, () => {
          dialogFailure = true;
        }),
      );
      p.on("pageerror", () => {
        runtimeFailure = true;
      });
      p.on("console", (m) => {
        if (secrets.some((s) => s && m.text().includes(s)))
          runtimeFailure = true;
      });
    });
    return ctx;
  }
  async function navigate(page, pathname) {
    const response = await page.goto(new URL(pathname, app).href);
    okay(response?.ok(), "page load failed");
    okay(
      new URL(page.url()).origin === app.origin,
      "navigation left owned application",
    );
    const cache = response.headers()["cache-control"] || "";
    okay(
      cache.includes("private") && cache.includes("no-store"),
      "private no-store response",
    );
  }
  async function capturedCode(email) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const list = await fetch(new URL("/api/v1/messages", mail), {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      okay(list.ok, "local mail list");
      const item = (await list.json()).messages?.find((m) =>
        m.To?.some((to) => to.Address === email),
      );
      if (item) {
        const response = await fetch(
          new URL(`/api/v1/message/${encodeURIComponent(item.ID)}`, mail),
          { redirect: "error", signal: AbortSignal.timeout(10000) },
        );
        okay(response.ok, "local captured message");
        const message = await response.json();
        const links = [
          ...(message.HTML || "").matchAll(/href=["']([^"']+)["']/gi),
        ].map((m) => m[1]);
        okay(
          links.length === 1 &&
            links[0] === `${app.origin}/verify` &&
            message.To.length === 1 &&
            message.To[0].Address === email,
          "mail belongs to local confirmation",
        );
        const code = /<strong>(\d{6})<\/strong>/.exec(message.HTML)?.[1];
        okay(code, "captured confirmation code");
        secrets.push(code);
        return code;
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error("Onboarding browser: captured confirmation timed out");
  }
  async function user() {
    const ctx = await context();
    const page = await ctx.newPage();
    const email = `fictional-browser-${randomBytes(7).toString("hex")}@example.test`;
    const password = `Browser!9${randomBytes(14).toString("hex")}`;
    secrets.push(password);
    if (hostedTarget) {
      await provisionFixtureAccount({ email, password });
      await navigate(page, "/login");
    } else {
      await navigate(page, "/signup");
      const signup = page.getByRole("form", { name: "signup", exact: true });
      await signup
        .getByLabel("Full name", { exact: true })
        .fill("Fictional Browser Owner");
      await signup.getByLabel("Email address", { exact: true }).fill(email);
      await signup.getByLabel("Password", { exact: true }).fill(password);
      await signup.getByRole("button").click();
      await page.waitForURL(`${app.origin}/verify`);
      const code = await capturedCode(email);
      await page.getByLabel("Six-digit code", { exact: true }).fill(code);
      await page
        .getByRole("form", { name: "verify", exact: true })
        .getByRole("button")
        .click();
      await page.waitForURL(`${app.origin}/login?notice=confirmed`);
    }
    const login = page.getByRole("form", { name: "login", exact: true });
    await login.getByLabel("Email address", { exact: true }).fill(email);
    await login.getByLabel("Password", { exact: true }).fill(password);
    await login.getByRole("button").click();
    await page.waitForURL(`${app.origin}/account`);
    const id = (
      await db.query(
        "select id from auth.users where email=$1 and email_confirmed_at is not null",
        [email],
      )
    ).rows[0]?.id;
    okay(
      id,
      hostedTarget
        ? "preconfirmed fixture has a genuine browser password session"
        : "browser signup was genuinely confirmed",
    );
    return { context: ctx, page, id };
  }
  async function fillWizard(page, name, slug) {
    await navigate(page, "/onboarding");
    await page.getByLabel("Shop name", { exact: true }).fill(name);
    await page.getByLabel("Shop URL name", { exact: true }).fill(slug);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByLabel("Spa", { exact: true }).check();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByLabel("Locality", { exact: true })
      .selectOption({ label: "Fictional Amber Locality" });
    okay(
      await page
        .getByLabel("Neighborhood (optional)", { exact: true })
        .isDisabled(),
      "no invented subdivision",
    );
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page
      .getByRole("button", { name: "Submit application", exact: true })
      .waitFor();
  }
  async function count(userId) {
    return (
      await db.query(
        "select count(*)::int as n from public.shops where submitted_by=$1",
        [userId],
      )
    ).rows[0].n;
  }
  async function persisted() {
    const tables = [
      "shops",
      "shop_members",
      "shop_categories",
      "subscriptions",
      "shop_deposit_settings",
      "subscription_history",
      "audit_log",
      "user_profiles",
      "admin_users",
    ];
    const values = [];
    for (const table of tables)
      values.push(
        (
          await db.query(
            `select coalesce(jsonb_agg(to_jsonb(t) order by to_jsonb(t)::text),'[]'::jsonb)::text as state from public.${table} t`,
          )
        ).rows[0].state,
      );
    values.push(
      (
        await db.query(
          "select coalesce(jsonb_agg(to_jsonb(t) order by actor_id,request_id),'[]'::jsonb)::text as state from maw3ady_private.shop_submissions t",
        )
      ).rows[0].state,
    );
    return JSON.stringify(values);
  }
  try {
    let alice;
    let bob;
    await check(
      hostedTarget
        ? "preconfirmed fixtures with genuine browser password login; independent owners; signup and confirmation pending"
        : "genuine browser signup and confirmation; independent owners",
      async () => {
        alice = await user();
        bob = await user();
        okay(alice.id !== bob.id, "distinct identities");
      },
    );
    await check(
      "catalog unavailable state and protected navigation",
      async () => {
        await db.query(
          "update public.geography_catalog_versions set active=false",
        );
        try {
          await navigate(alice.page, "/onboarding");
          await alice.page
            .getByText("Shop applications are not available yet.", {
              exact: false,
            })
            .waitFor();
          okay(
            (await alice.page
              .getByRole("form", { name: "shop application" })
              .count()) === 0,
            "empty catalog cannot submit",
          );
        } finally {
          await db.query(
            "update public.geography_catalog_versions set active=true",
          );
        }
        const guest = await context();
        const page = await guest.newPage();
        for (const route of ["/onboarding", "/dashboard"]) {
          await navigate(page, route);
          await page.waitForURL(`${app.origin}/login`);
          okay(
            (await page
              .getByRole("form", { name: "shop application" })
              .count()) === 0,
            "anonymous protected content absent",
          );
        }
      },
    );
    await check(
      "validation, keyboard focus, memory-only drafts and reload loss",
      async () => {
        const page = alice.page;
        await navigate(page, "/onboarding");
        await page
          .getByRole("button", { name: "Continue", exact: true })
          .click();
        // Next.js adds its own route-announcer alert in an open shadow root.
        // Assert the wizard's validation notice, not either page-level alert.
        const alert = page.locator(".shop-wizard").getByRole("alert");
        await alert.waitFor();
        okay(
          await alert.evaluate((n) => n === document.activeElement),
          "validation notice receives focus",
        );
        await page
          .getByLabel("Shop name", { exact: true })
          .fill("Discarded fictional draft");
        await page.keyboard.press("Tab");
        okay(
          await page
            .getByLabel("Shop URL name", { exact: true })
            .evaluate((n) => n === document.activeElement),
          "keyboard follows label/input order",
        );
        await page.reload();
        okay(
          (await page.getByLabel("Shop name", { exact: true }).inputValue()) ===
            "",
          "reload clears draft",
        );
        okay(
          await page.evaluate(
            () => localStorage.length === 0 && sessionStorage.length === 0,
          ),
          "no browser draft/session storage",
        );
        okay((await count(alice.id)) === 0, "draft did not persist");
      },
    );
    await check(
      "wizard submission, own pending projection and exact trial display",
      async () => {
        await fillWizard(
          alice.page,
          "Fictional Browser Cedar",
          `browser-${randomBytes(5).toString("hex")}`,
        );
        await alice.page
          .getByRole("button", { name: "Back", exact: true })
          .click();
        await alice.page
          .getByRole("button", { name: "Continue", exact: true })
          .click();
        await alice.page
          .getByRole("button", { name: "Submit application", exact: true })
          .click();
        await alice.page.waitForURL(
          (url) => url.origin === app.origin && url.pathname === "/dashboard",
        );
        okay(
          (await count(alice.id)) === 1,
          "one persisted browser application",
        );
        await navigate(alice.page, "/dashboard");
        await alice.page
          .getByRole("heading", {
            name: "Fictional Browser Cedar",
            exact: true,
          })
          .waitFor();
        await alice.page
          .getByText("30 days remaining", { exact: true })
          .waitFor();
        await navigate(bob.page, "/dashboard");
        await bob.page
          .getByText("You have no applications available to this account.")
          .waitFor();
        okay(
          !(await bob.page.locator("body").innerText()).includes(
            "Fictional Browser Cedar",
          ),
          "no cross-owner content",
        );
      },
    );
    await check(
      "unknown outcome retries retain original key and payload without duplicate",
      async () => {
        const page = bob.page;
        await fillWizard(
          page,
          "Fictional Unknown Outcome",
          `unknown-${randomBytes(5).toString("hex")}`,
        );
        let intercepted = false;
        await guardedRoute(page, "**/onboarding", async (route) => {
          if (
            !intercepted &&
            route.request().method() === "POST" &&
            route.request().headers()["next-action"]
          ) {
            intercepted = true;
            await route.fetch();
            await route.abort("failed");
          } else await route.continue();
        });
        await page
          .getByRole("button", { name: "Submit application", exact: true })
          .click();
        await page
          .getByText("We could not confirm the outcome.", { exact: false })
          .waitFor();
        okay(
          intercepted && (await count(bob.id)) === 1,
          "response lost after genuine commit",
        );
        okay(
          await page
            .getByRole("button", { name: "Back", exact: true })
            .isDisabled(),
          "uncertain payload cannot change",
        );
        await page
          .getByRole("button", {
            name: "Retry the same submission",
            exact: true,
          })
          .click();
        await page.waitForURL(
          (url) => url.origin === app.origin && url.pathname === "/dashboard",
        );
        okay((await count(bob.id)) === 1, "retry recovered original aggregate");
        await page.unroute("**/onboarding");
      },
    );
    await check(
      "CSRF and mixed protected-field server action denials",
      async () => {
        const page = alice.page;
        await fillWizard(
          page,
          "Fictional Rejected Action",
          `rejected-${randomBytes(5).toString("hex")}`,
        );
        const before = await persisted();
        let intercepted = false;
        let denialStatus;
        await guardedRoute(page, "**/onboarding", async (route) => {
          if (!intercepted && route.request().method() === "POST") {
            intercepted = true;
            const response = await route.fetch({
              headers: {
                ...route.request().headers(),
                origin: "http://foreign.invalid",
              },
            });
            denialStatus = response.status();
            await route.fulfill({ response });
          } else await route.continue();
        });
        await page
          .getByRole("button", { name: "Submit application", exact: true })
          .click();
        await page
          .getByText("We could not confirm the outcome.", { exact: false })
          .waitFor();
        okay(
          intercepted && denialStatus === 403 && (await persisted()) === before,
          "foreign origin did not mutate",
        );
        await page.unroute("**/onboarding");
        // Direct RPC protected/mixed-field attempts are separately asserted by the
        // API suite. Here rewrite the first-party serialized application field.
        await fillWizard(
          page,
          "Fictional Mixed Fields",
          `mixed-${randomBytes(5).toString("hex")}`,
        );
        let mixed = false;
        await guardedRoute(page, "**/onboarding", async (route) => {
          if (!mixed && route.request().method() === "POST") {
            const body = route.request().postData();
            okay(
              body?.includes('"name":"Fictional Mixed Fields"'),
              "known serialized application fixture",
            );
            mixed = true;
            await route.continue({
              postData: body.replace(
                '"name":"Fictional Mixed Fields"',
                '"status":"active","name":"Fictional Mixed Fields"',
              ),
            });
          } else await route.continue();
        });
        await page
          .getByRole("button", { name: "Submit application", exact: true })
          .click();
        await page
          .getByText("Check your application details and selected location.", {
            exact: true,
          })
          .waitFor();
        okay(
          mixed && (await persisted()) === before,
          "unknown protected field fails before mutation",
        );
        await page.unroute("**/onboarding");
        await fillWizard(
          page,
          "Fictional CSRF Token",
          `csrf-${randomBytes(5).toString("hex")}`,
        );
        const csrfCookie = (await alice.context.cookies()).find(
          (cookie) => cookie.name === "maw3ady-csrf",
        );
        okay(
          csrfCookie && csrfCookie.value !== "0".repeat(64),
          "genuine CSRF cookie exists",
        );
        // Keep the genuine form token but change its cookie counterpart to a
        // different well-formed token. Middleware retains it, so the action
        // must reject the mismatch independently of the exact Origin check.
        await alice.context.addCookies([
          { ...csrfCookie, value: "0".repeat(64) },
        ]);
        try {
          const submitted = page.waitForRequest(
            (request) =>
              request.method() === "POST" &&
              new URL(request.url()).pathname === "/onboarding",
          );
          await page
            .getByRole("button", { name: "Submit application", exact: true })
            .click();
          const request = await submitted;
          okay(
            request.headers().origin === app.origin,
            "CSRF mismatch uses correct Origin",
          );
          await page
            .getByText(
              "This request could not be verified. Reload the page and try again.",
              { exact: true },
            )
            .waitFor();
          okay(
            (await persisted()) === before,
            "mismatched CSRF token denied unchanged",
          );
        } finally {
          await alice.context.addCookies([csrfCookie]);
        }
      },
    );
    await check(
      "multiple shops, rolling-limit feedback and expired pending trial display",
      async () => {
        const page = alice.page;
        for (let i = 0; i < 2; i++) {
          await fillWizard(
            page,
            `Fictional Additional ${i}`,
            `additional-${randomBytes(5).toString("hex")}`,
          );
          await page
            .getByRole("button", { name: "Submit application", exact: true })
            .click();
          await page.waitForURL(
            (url) => url.origin === app.origin && url.pathname === "/dashboard",
          );
        }
        okay(
          (await count(alice.id)) === 3,
          "multiple shops supported through third creation",
        );
        await fillWizard(
          page,
          "Fictional Fourth",
          `fourth-${randomBytes(5).toString("hex")}`,
        );
        await page
          .getByRole("button", { name: "Submit application", exact: true })
          .click();
        await page
          .getByText("You have created three shops in the past 24 hours.", {
            exact: false,
          })
          .waitFor();
        okay(
          (await count(alice.id)) === 3,
          "fourth creation denied without new aggregate",
        );
        await db.query(
          "update public.subscriptions set trial_started_at=trial_started_at-interval '31 days',trial_ends_at=trial_ends_at-interval '31 days' where shop_id in (select id from public.shops where submitted_by=$1)",
          [bob.id],
        );
        try {
          await navigate(bob.page, "/dashboard");
          await bob.page
            .getByText("Trial expired. The original trial has not restarted.")
            .waitFor();
        } finally {
          await db.query(
            "update public.subscriptions set trial_started_at=trial_started_at+interval '31 days',trial_ends_at=trial_ends_at+interval '31 days' where shop_id in (select id from public.shops where submitted_by=$1)",
            [bob.id],
          );
        }
      },
    );
    await check(
      "explicit owned application selection rejects foreign and malformed hints",
      async () => {
        const page = alice.page;
        const before = await persisted();
        const own = (
          await db.query(
            "select id,name from public.shops where submitted_by=$1 order by name",
            [alice.id],
          )
        ).rows;
        const foreign = (
          await db.query("select id from public.shops where submitted_by=$1", [
            bob.id,
          ])
        ).rows[0].id;
        await navigate(page, "/dashboard");
        await page
          .getByText("Choose one of your applications to view its details.")
          .waitFor();
        okay(
          (await page.getByRole("article").count()) === 0,
          "multiple shops require explicit selection",
        );
        const selector = page.getByLabel("Choose an application", {
          exact: true,
        });
        okay(
          (await selector.locator("option").count()) === own.length + 1,
          "selector contains only owned pending applications",
        );
        for (const shop of own.slice(0, 2)) {
          await selector.selectOption(shop.id);
          await page
            .getByRole("button", { name: "View application", exact: true })
            .click();
          await page.waitForURL(`${app.origin}/dashboard?shop=${shop.id}`);
          await page
            .getByRole("heading", { name: shop.name, exact: true })
            .waitFor();
          okay(
            (await page.getByRole("article").count()) === 1,
            "only selected application details displayed",
          );
        }
        for (const query of [
          foreign,
          "invalid",
          `${own[0].id}&shop=${own[1].id}`,
        ]) {
          await navigate(page, `/dashboard?shop=${query}`);
          await page
            .getByText("This application is not available to this account.", {
              exact: true,
            })
            .waitFor();
          okay(
            (await page.getByRole("article").count()) === 0,
            "unavailable selection grants no fallback details",
          );
          okay(
            !(await page.locator("body").innerText()).includes(
              "Fictional Unknown Outcome",
            ),
            "foreign selection leaks no application",
          );
        }
        okay((await persisted()) === before, "selection is read-only");
      },
    );
    await check(
      "narrow/wide layout, private caching, HttpOnly cookies and sanitized diagnostics",
      async () => {
        const page = bob.page;
        for (const width of [390, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await navigate(page, "/dashboard");
          await page
            .getByRole("heading", {
              name: "Fictional Unknown Outcome",
              exact: true,
            })
            .waitFor();
          okay(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            "dashboard has no horizontal overflow",
          );
          await navigate(page, "/onboarding");
          await page.getByLabel("Shop name", { exact: true }).waitFor();
          okay(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            "wizard has no horizontal overflow",
          );
          okay(
            await page
              .getByLabel("Shop name", { exact: true })
              .evaluate((n) => n.labels.length === 1),
            "associated accessible label",
          );
          // Only the blank fictional-catalog wizard is captured, never Auth
          // forms, credentials, emails, traces, HARs or failure screenshots.
          await page.screenshot({
            path: path.join(artifactDir, `onboarding-${width}.png`),
            fullPage: true,
          });
        }
        const cookies = await bob.context.cookies();
        okay(
          cookies
            .filter((c) => c.name.startsWith("maw3ady-"))
            .every((c) => c.httpOnly && c.sameSite === "Lax" && !c.secure),
          "local HTTP cookie contract preserved",
        );
        okay(
          !(await page.evaluate(() => document.cookie)).includes("maw3ady-"),
          "session not readable by browser script",
        );
        okay(
          !/eyJ[A-Za-z0-9_-]{20,}\./.test(await page.content()),
          "no JWT in rendered application",
        );
        assertCleanDiagnostics(secrets);
      },
    );
    return {
      checks,
      pending,
      browser: await browser.version(),
      layouts: [390, 1440],
      fictionalOnly: true,
    };
  } catch {
    throw new Error(
      `Onboarding browser acceptance failed in group: ${group}; sensitive diagnostics suppressed`,
    );
  } finally {
    for (const ctx of contexts) await ctx.close();
    await browser.close();
    await db.end();
  }
}
