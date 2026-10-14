import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { chromium, request as playwrightRequest } from "@playwright/test";

// This module owns browser contexts only. The parent harness proves application,
// database and mail ownership before calling it. Credentials remain in memory;
// Playwright traces, videos, HAR files and failure screenshots are never enabled.
const messages = {
  csrf: "This request could not be verified. Reload the page and try again.",
  extra: "This form contains fields that cannot be changed.",
  unauthenticated: "Please sign in again to continue.",
  redirect: "Choose a valid local destination.",
  code: "That code is invalid or has expired. Request a new code and try again.",
  login: "Unable to sign in. Check your details and confirm your email.",
  rate: "Please wait before trying again.",
  profile: "Your profile has been updated.",
  validation: "Check the highlighted fields.",
  recovery: "Start a new password reset to continue.",
};

function requireCondition(value, label) {
  if (!value) throw new Error(`Account browser acceptance: ${label}`);
}

function localUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Account browser acceptance: invalid ${label} destination`);
  }
  requireCondition(
    url.protocol === "http:" &&
      url.hostname === "127.0.0.1" &&
      Number(url.port) >= 55420 &&
      Number(url.port) <= 55589 &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password,
    `${label} is not an owned disposable loopback destination`,
  );
  return url;
}

function claims(token) {
  try {
    const pieces = token.split(".");
    requireCondition(pieces.length === 3, "session JWT structure");
    return JSON.parse(Buffer.from(pieces[1], "base64url").toString("utf8"));
  } catch {
    throw new Error(
      "Account browser acceptance: session JWT inspection failed",
    );
  }
}

export function sessionFromCookies(cookies, kind = "session") {
  requireCondition(
    ["session", "recovery"].includes(kind),
    "unknown cookie inspection kind",
  );
  const pattern = new RegExp(`^maw3ady-${kind}(?:\\.\\d+)?$`);
  const parts = cookies
    .filter((cookie) => pattern.test(cookie.name))
    .sort((left, right) =>
      left.name.localeCompare(right.name, undefined, { numeric: true }),
    );
  if (!parts.length) return null;
  try {
    let value = parts.map((cookie) => cookie.value).join("");
    if (value.startsWith("base64-"))
      value = Buffer.from(value.slice(7), "base64url").toString("utf8");
    const session = JSON.parse(value);
    requireCondition(
      typeof session.access_token === "string" &&
        typeof session.refresh_token === "string",
      "cookie session is not a genuine token pair",
    );
    return session;
  } catch {
    throw new Error(
      "Account browser acceptance: session cookie inspection failed",
    );
  }
}

function assertMail(message, email, kind, app) {
  requireCondition(
    message.To?.length === 1 && message.To[0].Address === email,
    "mail recipient does not match the application account",
  );
  const html = typeof message.HTML === "string" ? message.HTML : "";
  const text = typeof message.Text === "string" ? message.Text : "";
  const links = [...html.matchAll(/href=["']([^"']+)["']/gi)].map((match) =>
    match[1].replaceAll("&amp;", "&"),
  );
  requireCondition(
    links.length === 1,
    "mail must have one plain local application link",
  );
  let destination;
  try {
    destination = new URL(links[0]);
  } catch {
    throw new Error(
      "Account browser acceptance: invalid captured mail destination",
    );
  }
  requireCondition(
    destination.origin === app.origin &&
      destination.pathname ===
        (kind === "confirmation" ? "/verify" : "/recover") &&
      !destination.search &&
      !destination.hash &&
      !destination.username &&
      !destination.password,
    "captured mail link escaped its owned destination or included credentials",
  );
  const codes = [
    ...new Set(
      [...`${html}\n${text}`.matchAll(/\b[0-9]{6}\b/g)].map(
        (match) => match[0],
      ),
    ),
  ];
  requireCondition(
    codes.length === 1,
    "captured mail must contain exactly one six-digit code",
  );
  return codes[0];
}

export function runAccountBrowserSelfTests() {
  for (const value of [
    "https://example.invalid",
    "http://localhost:55425",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:55425?token=secret",
  ]) {
    let rejected = false;
    try {
      localUrl(value, "offline");
    } catch {
      rejected = true;
    }
    requireCondition(
      rejected,
      "offline destination guard accepted unsafe input",
    );
  }
  const app = localUrl("http://127.0.0.1:55425", "offline");
  const message = {
    To: [{ Address: "fictional@example.invalid" }],
    HTML: '<p>123456</p><a href="http://127.0.0.1:55425/verify">Confirm</a>',
  };
  requireCondition(
    assertMail(message, "fictional@example.invalid", "confirmation", app) ===
      "123456",
    "offline mail positive control",
  );
  for (const href of [
    "https://example.invalid/verify",
    "http://127.0.0.1:55425/verify?token=123456",
    "http://127.0.0.1:55425/recover",
  ]) {
    let rejected = false;
    try {
      assertMail(
        { ...message, HTML: `<p>123456</p><a href="${href}">Confirm</a>` },
        "fictional@example.invalid",
        "confirmation",
        app,
      );
    } catch {
      rejected = true;
    }
    requireCondition(
      rejected,
      "offline captured mail guard accepted unsafe input",
    );
  }
  return {
    passed: 2,
    checks: [
      "owned loopback destination guard",
      "plain local mail destination and code guard",
    ],
  };
}

export async function runAccountBrowserTests({
  appUrl,
  mailUrl,
  apiUrl,
  anonKey,
  connect,
  artifactDir,
  assertCleanDiagnostics,
}) {
  const app = localUrl(appUrl, "application");
  const mail = localUrl(mailUrl, "mail");
  const api = localUrl(apiUrl, "API");
  requireCondition(
    new Set([app.port, mail.port, api.port]).size === 3,
    "destinations must use distinct ports",
  );
  requireCondition(
    claims(anonKey).role === "anon",
    "application key must be low privilege",
  );
  if (artifactDir) {
    const candidate = path.resolve(artifactDir);
    const root = path.resolve(".supabase", "identity-tests");
    requireCondition(
      candidate.startsWith(`${root}${path.sep}`) && existsSync(candidate),
      "screenshots must remain in an existing owned ignored run directory",
    );
  }
  const checks = [];
  const screenshots = [];
  const users = [];
  const secretValues = new Set();
  const contexts = [];
  let browser;
  let inspection;
  let current = "initialization";
  let networkViolation = false;
  let browserFailure = false;
  let leak = false;
  let capturedAction;
  let finalFailure;
  let browserVersion;

  function secret(value) {
    if (typeof value === "string" && value.length > 5) secretValues.add(value);
    return value;
  }
  function sensitive(value) {
    return (
      /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}|(?:access_token|refresh_token|token_hash)=/i.test(
        value,
      ) || [...secretValues].some((item) => value.includes(item))
    );
  }
  async function safeJson(url, options = {}, expected = 200, expectedCode) {
    requireCondition(
      [mail.origin, api.origin].includes(url.origin) &&
        !url.username &&
        !url.password &&
        !url.hash,
      "request escaped owned API/mail",
    );
    let response;
    try {
      response = await fetch(url, {
        ...options,
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new Error(
        "Account browser acceptance: local HTTP transport failure",
      );
    }
    requireCondition(
      response.status === expected,
      "unexpected local HTTP status",
    );
    let raw;
    try {
      raw = await response.text();
    } catch {
      throw new Error(
        "Account browser acceptance: local response transport failed",
      );
    }
    requireCondition(raw.length <= 2_000_000, "local response exceeded bound");
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error("Account browser acceptance: local JSON malformed");
    }
    if (expectedCode)
      requireCondition(
        (data.error_code ?? data.code) === expectedCode,
        "provider rejection did not have the expected error code",
      );
    return data;
  }
  async function sql(statement, parameters = []) {
    try {
      return await inspection.query(statement, parameters);
    } catch {
      throw new Error(
        "Account browser acceptance: read-only inspection failed",
      );
    }
  }
  async function snapshot() {
    return (
      await sql(
        "select jsonb_build_object('profiles', coalesce((select jsonb_agg(to_jsonb(p) order by user_id) from public.user_profiles p),'[]'::jsonb), 'admins', coalesce((select jsonb_agg(to_jsonb(a) order by id) from public.admin_users a),'[]'::jsonb)) as state",
      )
    ).rows[0].state;
  }
  async function unchanged(operation) {
    const before = await snapshot();
    await operation();
    requireCondition(
      isDeepStrictEqual(await snapshot(), before),
      "rejected action changed persisted identity state",
    );
  }
  async function check(name, operation) {
    current = name;
    await operation();
    requireCondition(
      !networkViolation && !browserFailure && !leak,
      "browser transport, runtime or sensitive-output failure",
    );
    checks.push(name);
    console.log(`Account browser group ${checks.length} passed: ${name}`);
  }
  async function context() {
    const instance = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: "en-US",
      serviceWorkers: "block",
    });
    instance.setDefaultTimeout(15_000);
    instance.setDefaultNavigationTimeout(20_000);
    await instance.route("**/*", async (route) => {
      let destination;
      try {
        destination = new URL(route.request().url());
      } catch {
        networkViolation = true;
        return route.abort();
      }
      if (destination.origin !== app.origin || sensitive(destination.href)) {
        networkViolation = true;
        return route.abort();
      }
      await route.continue();
    });
    instance.on("page", (page) => {
      page.on("pageerror", () => {
        browserFailure = true;
      });
      page.on("console", (message) => {
        if (sensitive(message.text())) leak = true;
      });
    });
    contexts.push(instance);
    return instance;
  }
  async function navigate(page, pathname) {
    const response = await page.goto(new URL(pathname, app).href);
    requireCondition(response?.ok(), "application page failed to load");
    requireCondition(
      new URL(page.url()).origin === app.origin && !sensitive(page.url()),
      "application navigation escaped local origin or exposed a credential",
    );
  }
  function form(page, name) {
    return page.getByRole("form", { name, exact: true });
  }
  async function submit(page, name) {
    await form(page, name).getByRole("button").click();
  }
  async function notice(page, name, text, role = "alert") {
    const element = form(page, name).getByRole(role);
    await element.waitFor({ state: "visible" });
    requireCondition(
      (await element.innerText()).includes(text),
      "action did not return its precise expected notice",
    );
    requireCondition(
      await element.evaluate((node) => node === document.activeElement),
      "action notice did not receive keyboard focus",
    );
  }
  async function routeIs(page, pathname) {
    await page.waitForURL(
      (url) => url.origin === app.origin && url.pathname === pathname,
    );
    requireCondition(
      !sensitive(page.url()),
      "application URL contains sensitive state",
    );
  }
  async function guardedRoute(page, pathname, destination, forbidden, label) {
    await navigate(page, pathname);
    // The existing loading boundary permits Next 15 to stream a one-second
    // redirect meta tag. A completed goto is not completed authorization routing.
    // Still require the exact denied destination and actual permitted form;
    // timeouts, error pages and any protected form remain failed acceptance.
    requireCondition((await form(page, forbidden).count()) === 0, label);
    await routeIs(page, destination);
    await form(page, destination === "/login" ? "login" : "forgot").waitFor({
      state: "visible",
    });
    requireCondition((await form(page, forbidden).count()) === 0, label);
  }
  async function fillLogin(page, user, password = user.password) {
    await navigate(page, "/login");
    await form(page, "login")
      .getByLabel("Email address", { exact: true })
      .fill(user.email);
    await form(page, "login")
      .getByLabel("Password", { exact: true })
      .fill(password);
  }
  async function login(user, password = user.password) {
    await fillLogin(user.page, user, password);
    await submit(user.page, "login");
    await routeIs(user.page, "/account");
    const session = sessionFromCookies(await user.context.cookies());
    requireCondition(
      session && claims(session.access_token).sub === user.id,
      "password login did not establish the matching genuine user session",
    );
    secret(session.access_token);
    secret(session.refresh_token);
    return session;
  }
  async function mailCode(user, kind) {
    const subject =
      kind === "confirmation"
        ? "Confirm your Maw3ady email"
        : "Reset your Maw3ady password";
    const deadline = Date.now() + 30_000;
    while (Date.now() < deadline) {
      const list = await safeJson(new URL("/api/v1/messages?limit=50", mail));
      requireCondition(
        Array.isArray(list.messages),
        "mailbox listing malformed",
      );
      const matching = list.messages.filter(
        (item) =>
          item.Subject === subject &&
          item.To?.some((recipient) => recipient.Address === user.email),
      );
      if (matching.length) {
        const item = matching[0];
        requireCondition(
          /^[A-Za-z0-9_-]{1,128}$/.test(item.ID) && item.ID !== "latest",
          "mail identifier malformed",
        );
        const message = await safeJson(
          new URL(`/api/v1/message/${encodeURIComponent(item.ID)}`, mail),
        );
        return secret(assertMail(message, user.email, kind, app));
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    throw new Error(
      "Account browser acceptance: expected local message did not arrive",
    );
  }
  async function addHidden(page, name, key, value) {
    await form(page, name).evaluate(
      (node, input) => {
        let field = node.querySelector(`input[name="${input.key}"]`);
        if (!field) {
          field = document.createElement("input");
          field.type = "hidden";
          field.name = input.key;
          node.appendChild(field);
        }
        field.value = input.value;
      },
      { key, value },
    );
  }
  async function outputSafe(page) {
    const html = await page.content();
    requireCondition(!sensitive(html), "rendered HTML exposed a credential");
    const state = await page.evaluate(() => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
      visibleCookies: document.cookie,
    }));
    requireCondition(
      Object.keys(state.local).length === 0 &&
        Object.keys(state.session).length === 0,
      "browser storage unexpectedly contains application session state",
    );
    requireCondition(
      !state.visibleCookies.includes("maw3ady-session") &&
        !state.visibleCookies.includes("maw3ady-recovery"),
      "sensitive cookies are browser readable",
    );
  }
  async function captureScreenshot(page, name, width) {
    await page.setViewportSize({ width, height: 900 });
    requireCondition(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      "responsive layout overflows viewport",
    );
    if (artifactDir) {
      await page.screenshot({
        path: path.join(artifactDir, name),
        fullPage: true,
      });
      screenshots.push(name);
    }
  }
  async function replay(
    action,
    instance,
    origin,
    expectedStatus,
    text,
    pathname = "/account",
  ) {
    requireCondition(
      ["/account", "/reset-password"].includes(pathname),
      "replayed action escaped its intended local route",
    );
    const response = await instance.post(new URL(pathname, app).href, {
      headers: {
        "Content-Type": action.type,
        "Next-Action": action.id,
        Origin: origin,
      },
      data: action.body,
      maxRedirects: 0,
      timeout: 15_000,
    });
    requireCondition(
      response.status() === expectedStatus,
      "replayed action returned an unexpected status",
    );
    const body = await response.text();
    requireCondition(
      body.length < 2_000_000 && !sensitive(body),
      "replayed action returned unsafe diagnostics",
    );
    if (text)
      requireCondition(
        body.includes(text),
        "replayed action did not prove its intended authorization rejection",
      );
  }

  try {
    inspection = await connect();
    await sql("begin isolation level read committed read only");
    const inspector = await sql(
      "select current_user::text as role, session_user::text as session_role, current_setting('transaction_read_only') as read_only",
    );
    requireCondition(
      isDeepStrictEqual(inspector.rows, [
        { role: "postgres", session_role: "postgres", read_only: "on" },
      ]),
      "inspection must be privileged but read only",
    );
    const baseline = await snapshot();
    browser = await chromium.launch({
      channel: "msedge",
      headless: true,
      timeout: 30_000,
    });
    browserVersion = browser.version();

    await check(
      "Responsive signup, keyboard labels and focused server validation",
      async () => {
        const instance = await context();
        const page = await instance.newPage();
        await navigate(page, "/signup");
        await captureScreenshot(page, "signup-wide.png", 1280);
        await captureScreenshot(page, "signup-narrow.png", 390);
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.keyboard.press("Tab");
        requireCondition(
          await page.evaluate(() => document.activeElement?.tagName === "A"),
          "first keyboard stop must be a link",
        );
        await form(page, "signup")
          .getByLabel("Full name", { exact: true })
          .focus();
        await page.keyboard.press("Tab");
        requireCondition(
          await form(page, "signup")
            .getByLabel("Email address", { exact: true })
            .evaluate((node) => node === document.activeElement),
          "keyboard field order must be coherent",
        );
        await submit(page, "signup");
        await notice(page, "signup", messages.validation);
        requireCondition(
          (await form(page, "signup")
            .locator('[aria-invalid="true"]')
            .count()) >= 3,
          "server field errors must identify invalid controls",
        );
        await instance.close();
      },
    );

    await check(
      "Three application signups initialize one profile each with no membership authority",
      async () => {
        for (const name of [
          "Browser First",
          "Browser Second",
          "Browser Unconfirmed",
        ]) {
          const instance = await context();
          const page = await instance.newPage();
          const user = {
            name,
            context: instance,
            page,
            email: `account-${randomUUID()}@example.invalid`,
            password: secret(`Mw!${randomBytes(24).toString("base64url")}7a`),
          };
          users.push(user);
          await navigate(page, "/signup");
          await form(page, "signup")
            .getByLabel("Full name", { exact: true })
            .fill(name);
          await form(page, "signup")
            .getByLabel("Email address", { exact: true })
            .fill(user.email);
          await form(page, "signup")
            .getByLabel("Password", { exact: true })
            .fill(user.password);
          await submit(page, "signup");
          await routeIs(page, "/verify");
          user.signedUpAt = Date.now();
          const records = await sql(
            "select u.id::text, u.email_confirmed_at is not null as confirmed, p.full_name, p.preferred_language::text, p.phone, p.avatar_url from auth.users u join public.user_profiles p on p.user_id = u.id where u.email=$1",
            [user.email],
          );
          requireCondition(
            records.rowCount === 1,
            "public application signup did not initialize exactly one profile",
          );
          const row = records.rows[0];
          user.id = row.id;
          requireCondition(
            row.full_name === name &&
              row.preferred_language === "en" &&
              row.phone === null &&
              row.avatar_url === null &&
              row.confirmed === false,
            "signup identity defaults changed",
          );
          requireCondition(
            !sessionFromCookies(await instance.cookies()),
            "unconfirmed signup established a session",
          );
          user.confirmationCode = await mailCode(user, "confirmation");
        }
        const after = await snapshot();
        requireCondition(
          after.profiles.length === baseline.profiles.length + 3 &&
            isDeepStrictEqual(after.admins, baseline.admins),
          "application signup changed unintended memberships",
        );
      },
    );

    await check(
      "Unconfirmed login fails and confirmation resend is bounded",
      async () => {
        const user = users[2];
        await fillLogin(user.page, user);
        await unchanged(async () => {
          await submit(user.page, "login");
          await notice(user.page, "login", messages.login);
        });
        requireCondition(
          !sessionFromCookies(await user.context.cookies()),
          "unconfirmed login issued a session",
        );
        await navigate(user.page, "/verify");
        await form(user.page, "resend")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        requireCondition(
          Date.now() - user.signedUpAt < 55_000,
          "shared signup/resend cooldown fixture expired before assertion",
        );
        await submit(user.page, "resend");
        await notice(user.page, "resend", messages.rate);
        await submit(user.page, "resend");
        await notice(user.page, "resend", messages.rate);
      },
    );

    await check(
      "Captured confirmation codes establish verified identities and cannot be replayed",
      async () => {
        for (const user of users.slice(0, 2)) {
          await form(user.page, "verify")
            .getByLabel("Email address", { exact: true })
            .fill(user.email);
          await form(user.page, "verify")
            .getByLabel("Six-digit code", { exact: true })
            .fill("000000" === user.confirmationCode ? "111111" : "000000");
          await unchanged(async () => {
            await submit(user.page, "verify");
            await notice(user.page, "verify", messages.code);
          });
          await form(user.page, "verify")
            .getByLabel("Six-digit code", { exact: true })
            .fill(user.confirmationCode);
          await submit(user.page, "verify");
          await routeIs(user.page, "/login");
          const confirmation = await sql(
            "select email_confirmed_at is not null as confirmed from auth.users where id=$1",
            [user.id],
          );
          requireCondition(
            confirmation.rows[0]?.confirmed === true,
            "application confirmation did not confirm Auth identity",
          );
          await navigate(user.page, "/verify");
          await form(user.page, "verify")
            .getByLabel("Email address", { exact: true })
            .fill(user.email);
          await form(user.page, "verify")
            .getByLabel("Six-digit code", { exact: true })
            .fill(user.confirmationCode);
          await unchanged(async () => {
            await submit(user.page, "verify");
            await notice(user.page, "verify", messages.code);
          });
          user.session = await login(user);
        }
        requireCondition(
          users[0].session.access_token !== users[1].session.access_token &&
            claims(users[0].session.access_token).session_id !==
              claims(users[1].session.access_token).session_id,
          "browser identities do not have independent genuine sessions",
        );
      },
    );

    await check(
      "Own profile edits persist, contexts stay isolated and cookies/cache remain private",
      async () => {
        for (const [index, user] of users.slice(0, 2).entries()) {
          const response = await user.page.reload();
          requireCondition(
            response?.ok() &&
              /private|no-store/.test(
                response.headers()["cache-control"] ?? "",
              ) &&
              !/public|s-maxage/.test(
                response.headers()["cache-control"] ?? "",
              ),
            "account response is not private/nonshared",
          );
          requireCondition(
            (await form(user.page, "profile")
              .getByLabel("Full name", { exact: true })
              .inputValue()) === user.name,
            "account leaked a different profile",
          );
          const before = await snapshot();
          user.updatedName = `${user.name} Updated`;
          await form(user.page, "profile")
            .getByLabel("Full name", { exact: true })
            .fill(user.updatedName);
          await form(user.page, "profile")
            .getByLabel("Preferred language", { exact: true })
            .selectOption(index === 0 ? "fr" : "ar");
          const actionRequest = user.page.waitForRequest(
            (request) =>
              request.method() === "POST" &&
              new URL(request.url()).pathname === "/account",
          );
          await submit(user.page, "profile");
          const action = await actionRequest;
          const headers = await action.allHeaders();
          capturedAction = {
            id: headers["next-action"],
            type: headers["content-type"],
            body: action.postDataBuffer(),
          };
          requireCondition(
            typeof capturedAction.id === "string" &&
              capturedAction.body?.length > 0,
            "genuine profile action capture failed",
          );
          await notice(user.page, "profile", messages.profile, "status");
          requireCondition(
            (await form(user.page, "profile")
              .getByLabel("Preferred language", { exact: true })
              .inputValue()) === (index === 0 ? "fr" : "ar"),
            "saved language differs between the visible select and persisted choice",
          );
          const after = await snapshot();
          const updated = after.profiles.find(
            (profile) => profile.user_id === user.id,
          );
          const original = before.profiles.find(
            (profile) => profile.user_id === user.id,
          );
          requireCondition(
            updated.full_name === user.updatedName &&
              updated.preferred_language === (index === 0 ? "fr" : "ar") &&
              updated.updated_at !== original.updated_at,
            "allowed profile change did not persist",
          );
          for (const key of ["user_id", "phone", "avatar_url", "created_at"])
            requireCondition(
              updated[key] === original[key],
              "allowed mutation changed a protected profile field",
            );
          requireCondition(
            isDeepStrictEqual(
              after.profiles.filter((profile) => profile.user_id !== user.id),
              before.profiles.filter((profile) => profile.user_id !== user.id),
            ) && isDeepStrictEqual(after.admins, before.admins),
            "profile update changed another actor or admin data",
          );
          await user.page.reload();
          requireCondition(
            (await form(user.page, "profile")
              .getByLabel("Preferred language", { exact: true })
              .inputValue()) === (index === 0 ? "fr" : "ar"),
            "saved language did not survive a protected page reload",
          );
          const cookies = (await user.context.cookies()).filter((cookie) =>
            cookie.name.startsWith("maw3ady-"),
          );
          requireCondition(
            cookies.length > 0 &&
              cookies.every(
                (cookie) =>
                  cookie.httpOnly &&
                  cookie.sameSite === "Lax" &&
                  cookie.path === "/" &&
                  cookie.secure === false,
              ),
            "local HTTP cookies violate the documented security settings",
          );
          await outputSafe(user.page);
        }
        await captureScreenshot(users[0].page, "account-wide.png", 1280);
        await captureScreenshot(users[0].page, "account-narrow.png", 390);
        await users[0].page.setViewportSize({ width: 1280, height: 900 });
      },
    );

    await check(
      "Profile fields, cross-user targeting, CSRF and unauthenticated actions fail closed",
      async () => {
        const user = users[1];
        for (const [key, value] of [
          ["user_id", users[0].id],
          ["phone", "+000000000"],
          ["avatar_url", "https://example.invalid/avatar"],
          ["created_at", "2000-01-01T00:00:00Z"],
          ["updated_at", "2000-01-01T00:00:00Z"],
        ]) {
          await user.page.reload();
          await form(user.page, "profile")
            .getByLabel("Full name", { exact: true })
            .fill("Forbidden mixed update");
          await addHidden(user.page, "profile", key, value);
          await unchanged(async () => {
            await submit(user.page, "profile");
            await notice(user.page, "profile", messages.extra);
          });
        }
        await user.page.reload();
        await addHidden(user.page, "profile", "csrfToken", "invalid-csrf");
        await unchanged(async () => {
          await submit(user.page, "profile");
          await notice(user.page, "profile", messages.csrf);
        });
        const withoutSession = await playwrightRequest.newContext();
        try {
          await unchanged(() =>
            replay(
              capturedAction,
              withoutSession,
              app.origin,
              200,
              messages.csrf,
            ),
          );
        } finally {
          await withoutSession.dispose();
        }
        // Middleware rejects a mismatched Origin before invoking the action. Its
        // fixed 403 is separate from the action's invalid-token notice.
        await unchanged(() =>
          replay(
            capturedAction,
            user.context.request,
            "http://example.invalid",
            403,
            "This request could not be verified.",
          ),
        );
        const anonymous = await context();
        const page = await anonymous.newPage();
        await guardedRoute(
          page,
          "/account",
          "/login",
          "profile",
          "anonymous protected read did not redirect to login",
        );
        // A valid anonymous CSRF cookie/token reaches the action's actual verified-
        // identity guard; absence of CSRF alone cannot prove authorization.
        const validCsrf = (await anonymous.cookies()).find(
          (cookie) => cookie.name === "maw3ady-csrf",
        )?.value;
        requireCondition(
          typeof validCsrf === "string",
          "anonymous CSRF setup failed",
        );
        const originalCsrf = (await user.context.cookies()).find(
          (cookie) => cookie.name === "maw3ady-csrf",
        )?.value;
        requireCondition(
          typeof originalCsrf === "string" &&
            capturedAction.body.includes(Buffer.from(originalCsrf)),
          "captured CSRF fixture did not match its session",
        );
        const anonymousAction = {
          ...capturedAction,
          body: Buffer.from(
            capturedAction.body
              .toString("utf8")
              .replaceAll(originalCsrf, validCsrf),
          ),
        };
        await unchanged(() =>
          replay(
            anonymousAction,
            anonymous.request,
            app.origin,
            200,
            messages.unauthenticated,
          ),
        );
        await anonymous.close();
      },
    );

    await check(
      "Invalid redirects and malformed session cookies cannot grant access",
      async () => {
        const instance = await context();
        const page = await instance.newPage();
        const user = users[0];
        await fillLogin(page, user);
        await addHidden(
          page,
          "login",
          "returnTo",
          "https://example.invalid/account",
        );
        await unchanged(async () => {
          await submit(page, "login");
          await notice(page, "login", messages.redirect);
        });
        requireCondition(
          !sessionFromCookies(await instance.cookies()),
          "invalid return path still created a session",
        );
        await instance.addCookies([
          {
            name: "maw3ady-session",
            value: "malformed-session",
            url: app.origin,
            httpOnly: true,
            sameSite: "Lax",
          },
        ]);
        await guardedRoute(
          page,
          "/account",
          "/login",
          "profile",
          "malformed session reached protected content",
        );
        await outputSafe(page);
        await guardedRoute(
          page,
          "/reset-password?type=recovery&verified=true",
          "/forgot-password",
          "reset",
          "query parameters granted password-reset authority",
        );
        await instance.close();
      },
    );

    await check(
      "Provider refresh rotates the browser session and survives reload",
      async () => {
        const user = users[0];
        const before = sessionFromCookies(await user.context.cookies());
        requireCondition(
          before !== null,
          "refresh positive control lacks a session",
        );
        const beforeClaims = claims(before.access_token);
        const wait = Math.max(0, beforeClaims.exp * 1000 - Date.now() - 70_000);
        requireCondition(
          wait <= 70_000,
          "test target JWT lifetime does not allow bounded refresh acceptance",
        );
        const deadline = Date.now() + wait;
        while (Date.now() < deadline)
          await new Promise((resolve) =>
            setTimeout(resolve, Math.min(10_000, deadline - Date.now())),
          );
        await user.page.reload();
        await routeIs(user.page, "/account");
        const after = sessionFromCookies(await user.context.cookies());
        requireCondition(
          after &&
            after.access_token !== before.access_token &&
            after.refresh_token !== before.refresh_token &&
            claims(after.access_token).exp > beforeClaims.exp &&
            claims(after.access_token).sub === user.id,
          "genuine provider refresh did not rotate/persist the expected user's tokens",
        );
        secret(after.access_token);
        secret(after.refresh_token);
        const rotation = await sql(
          "select revoked from auth.refresh_tokens where token=$1",
          [before.refresh_token],
        );
        requireCondition(
          rotation.rowCount === 1 && rotation.rows[0].revoked === true,
          "provider did not revoke the rotated refresh token",
        );
        await user.page.reload();
        requireCondition(
          (await form(user.page, "profile")
            .getByLabel("Full name", { exact: true })
            .inputValue()) === user.updatedName,
          "refreshed session did not survive a second protected read",
        );
      },
    );

    await check(
      "Current-session logout removes cookies and invalidates provider refresh",
      async () => {
        const user = users[0];
        const parallelContext = await context();
        const parallelPage = await parallelContext.newPage();
        const parallelSession = await login({
          ...user,
          context: parallelContext,
          page: parallelPage,
        });
        const session = sessionFromCookies(await user.context.cookies());
        requireCondition(
          session !== null,
          "logout positive control lacks a session",
        );
        requireCondition(
          claims(parallelSession.access_token).sub === user.id &&
            claims(parallelSession.access_token).session_id !==
              claims(session.access_token).session_id,
          "same-user independent-session positive control failed",
        );
        await submit(user.page, "logout");
        await routeIs(user.page, "/login");
        requireCondition(
          !(await user.context.cookies()).some((cookie) =>
            /maw3ady-(session|recovery)/.test(cookie.name),
          ),
          "logout retained session/recovery cookies",
        );
        await guardedRoute(
          user.page,
          "/account",
          "/login",
          "profile",
          "logged-out browser reached protected account",
        );
        const sessions = await sql(
          "select count(*)::int as count from auth.sessions where id=$1",
          [claims(session.access_token).session_id],
        );
        requireCondition(
          sessions.rows[0].count === 0,
          "logout retained the provider session",
        );
        await safeJson(
          new URL("/auth/v1/token?grant_type=refresh_token", api),
          {
            method: "POST",
            headers: { apikey: anonKey, "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: session.refresh_token }),
          },
          400,
          "refresh_token_not_found",
        );
        await parallelPage.reload();
        await routeIs(parallelPage, "/account");
        requireCondition(
          (await form(parallelPage, "profile")
            .getByLabel("Full name", { exact: true })
            .inputValue()) === user.updatedName,
          "current-session logout invalidated the same user's independent browser session",
        );
        const surviving = await sql(
          "select count(*)::int as count from auth.sessions where id=$1",
          [claims(parallelSession.access_token).session_id],
        );
        requireCondition(
          surviving.rows[0].count === 1,
          "current-session logout removed another session belonging to the same user",
        );
        await submit(parallelPage, "logout");
        await routeIs(parallelPage, "/login");
        await parallelContext.close();
        await users[1].page.reload();
        await routeIs(users[1].page, "/account");
        requireCondition(
          (await form(users[1].page, "profile")
            .getByLabel("Full name", { exact: true })
            .inputValue()) === users[1].updatedName,
          "current-session logout invalidated a different browser user",
        );
      },
    );

    await check(
      "Captured recovery code alone grants one bounded password reset and new login",
      async () => {
        const user = users[0];
        await navigate(user.page, "/forgot-password");
        await form(user.page, "forgot")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        await submit(user.page, "forgot");
        await routeIs(user.page, "/recover");
        user.recoveryCode = await mailCode(user, "recovery");
        await form(user.page, "recover")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        await form(user.page, "recover")
          .getByLabel("Six-digit code", { exact: true })
          .fill(user.recoveryCode === "000000" ? "111111" : "000000");
        await unchanged(async () => {
          await submit(user.page, "recover");
          await notice(user.page, "recover", messages.code);
        });
        await form(user.page, "recover")
          .getByLabel("Six-digit code", { exact: true })
          .fill(user.recoveryCode);
        await submit(user.page, "recover");
        await routeIs(user.page, "/reset-password");
        const recoveryCookies = await user.context.cookies();
        requireCondition(
          recoveryCookies.some(
            (cookie) =>
              cookie.name === "maw3ady-recovery-grant" && cookie.httpOnly,
          ),
          "valid recovery did not create its server-only grant",
        );
        user.newPassword = secret(
          `Mw!${randomBytes(24).toString("base64url")}9b`,
        );
        await form(user.page, "reset")
          .getByLabel("New password", { exact: true })
          .fill(user.newPassword);
        await form(user.page, "reset")
          .getByLabel("Confirm new password", { exact: true })
          .fill(user.newPassword);
        const resetRequest = user.page.waitForRequest(
          (request) =>
            request.method() === "POST" &&
            new URL(request.url()).pathname === "/reset-password",
        );
        await submit(user.page, "reset");
        const resetPost = await resetRequest;
        const resetHeaders = await resetPost.allHeaders();
        const resetAction = {
          id: resetHeaders["next-action"],
          type: resetHeaders["content-type"],
          body: resetPost.postDataBuffer(),
        };
        requireCondition(
          typeof resetAction.id === "string" &&
            resetAction.body?.includes(Buffer.from(user.newPassword)),
          "genuine password-reset action capture failed",
        );
        await routeIs(user.page, "/login");
        requireCondition(
          !(await user.context.cookies()).some((cookie) =>
            /maw3ady-(session|recovery)/.test(cookie.name),
          ),
          "password reset retained consumed recovery/session cookies",
        );
        const replayContext = await context();
        await replayContext.addCookies(recoveryCookies);
        const replayPage = await replayContext.newPage();
        await guardedRoute(
          replayPage,
          "/reset-password",
          "/forgot-password",
          "reset",
          "consumed signed grant and recovery cookies regained reset authority",
        );
        const attackPassword = secret(
          `Mw!${randomBytes(24).toString("base64url")}4c`,
        );
        const csrf = recoveryCookies.find(
          (cookie) => cookie.name === "maw3ady-csrf",
        )?.value;
        requireCondition(
          typeof csrf === "string" &&
            resetAction.body.includes(Buffer.from(csrf)),
          "reset action CSRF fixture was not captured correctly",
        );
        const changedPassword = Buffer.from(
          resetAction.body
            .toString("utf8")
            .replaceAll(user.newPassword, attackPassword),
        );
        // Restore the copied credentials after the GET guard clears revoked
        // cookies, so this POST genuinely presents the consumed recovery state.
        await replayContext.addCookies(recoveryCookies);
        await unchanged(() =>
          replay(
            { ...resetAction, body: changedPassword },
            replayContext.request,
            app.origin,
            200,
            messages.recovery,
            "/reset-password",
          ),
        );
        await replayContext.close();
        const noAuthorityContext = await context();
        const noAuthorityPage = await noAuthorityContext.newPage();
        await navigate(noAuthorityPage, "/forgot-password");
        const noAuthorityCsrf = (await noAuthorityContext.cookies()).find(
          (cookie) => cookie.name === "maw3ady-csrf",
        )?.value;
        requireCondition(
          typeof noAuthorityCsrf === "string",
          "password-reset anonymous CSRF positive control failed",
        );
        const noAuthorityAction = {
          ...resetAction,
          body: Buffer.from(
            changedPassword.toString("utf8").replaceAll(csrf, noAuthorityCsrf),
          ),
        };
        await unchanged(() =>
          replay(
            noAuthorityAction,
            noAuthorityContext.request,
            app.origin,
            200,
            messages.recovery,
            "/reset-password",
          ),
        );
        await noAuthorityContext.close();
        await fillLogin(user.page, user);
        await submit(user.page, "login");
        await notice(user.page, "login", messages.login);
        await fillLogin(user.page, user, attackPassword);
        await submit(user.page, "login");
        await notice(user.page, "login", messages.login);
        await login(user, user.newPassword);
        await outputSafe(user.page);
        await submit(user.page, "logout");
        await routeIs(user.page, "/login");
        await navigate(user.page, "/recover");
        await form(user.page, "recover")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        await form(user.page, "recover")
          .getByLabel("Six-digit code", { exact: true })
          .fill(user.recoveryCode);
        await unchanged(async () => {
          await submit(user.page, "recover");
          await notice(user.page, "recover", messages.code);
        });
        await guardedRoute(
          user.page,
          "/reset-password",
          "/forgot-password",
          "reset",
          "replayed recovery regained reset authority",
        );
      },
    );

    await check(
      "Logout also revokes an in-progress recovery session and consumes its grant",
      async () => {
        const user = users[1];
        await navigate(user.page, "/forgot-password");
        await form(user.page, "forgot")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        await submit(user.page, "forgot");
        await routeIs(user.page, "/recover");
        const code = await mailCode(user, "recovery");
        await form(user.page, "recover")
          .getByLabel("Email address", { exact: true })
          .fill(user.email);
        await form(user.page, "recover")
          .getByLabel("Six-digit code", { exact: true })
          .fill(code);
        await submit(user.page, "recover");
        await routeIs(user.page, "/reset-password");
        const before = await user.context.cookies();
        const normal = sessionFromCookies(before);
        const recovery = sessionFromCookies(before, "recovery");
        requireCondition(
          normal &&
            recovery &&
            claims(normal.access_token).session_id !==
              claims(recovery.access_token).session_id,
          "simultaneous normal/recovery positive controls are missing",
        );
        secret(normal.access_token);
        secret(normal.refresh_token);
        secret(recovery.access_token);
        secret(recovery.refresh_token);
        await navigate(user.page, "/account");
        await submit(user.page, "logout");
        await routeIs(user.page, "/login");
        requireCondition(
          !(await user.context.cookies()).some((cookie) =>
            /maw3ady-(session|recovery|pending)/.test(cookie.name),
          ),
          "logout retained in-progress recovery or pending state",
        );
        for (const session of [normal, recovery]) {
          const sessions = await sql(
            "select count(*)::int as count from auth.sessions where id=$1",
            [claims(session.access_token).session_id],
          );
          requireCondition(
            sessions.rows[0].count === 0,
            "logout retained a current-browser provider session",
          );
          await safeJson(
            new URL("/auth/v1/token?grant_type=refresh_token", api),
            {
              method: "POST",
              headers: { apikey: anonKey, "Content-Type": "application/json" },
              body: JSON.stringify({ refresh_token: session.refresh_token }),
            },
            400,
            "refresh_token_not_found",
          );
        }
        const replayContext = await context();
        await replayContext.addCookies(before);
        const page = await replayContext.newPage();
        await guardedRoute(
          page,
          "/reset-password",
          "/forgot-password",
          "reset",
          "copied logged-out recovery cookies regained reset authority",
        );
        await replayContext.close();
      },
    );

    await check(
      "Final browser, output and identity boundaries remain intact",
      async () => {
        const pending = users[2];
        const cooldownEnd = pending.signedUpAt + 61_000;
        while (Date.now() < cooldownEnd)
          await new Promise((resolve) =>
            setTimeout(resolve, Math.min(10_000, cooldownEnd - Date.now())),
          );
        await navigate(pending.page, "/verify");
        await form(pending.page, "resend")
          .getByLabel("Email address", { exact: true })
          .fill(pending.email);
        await submit(pending.page, "resend");
        await notice(
          pending.page,
          "resend",
          "If this address is eligible, a new code will arrive shortly.",
          "status",
        );
        const mailDeadline = Date.now() + 30_000;
        let delivered = false;
        while (Date.now() < mailDeadline) {
          const list = await safeJson(
            new URL("/api/v1/messages?limit=50", mail),
          );
          const messages = list.messages.filter(
            (item) =>
              item.Subject === "Confirm your Maw3ady email" &&
              item.To?.some((recipient) => recipient.Address === pending.email),
          );
          if (messages.length === 2) {
            delivered = true;
            break;
          }
          requireCondition(
            messages.length === 1,
            "resend unexpectedly duplicated local messages",
          );
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        requireCondition(
          delivered,
          "bounded resend did not deliver a genuine second local message",
        );
        await submit(pending.page, "resend");
        await notice(pending.page, "resend", messages.rate);
        for (const user of users) await outputSafe(user.page);
        const after = await snapshot();
        requireCondition(
          after.profiles.length === baseline.profiles.length + 3 &&
            isDeepStrictEqual(after.admins, baseline.admins),
          "final application identity inventory changed unexpectedly",
        );
        const unconfirmed = await sql(
          "select email_confirmed_at is null as unconfirmed from auth.users where id=$1",
          [users[2].id],
        );
        requireCondition(
          unconfirmed.rows[0]?.unconfirmed === true,
          "unconfirmed account gained confirmation authority",
        );
        requireCondition(
          typeof assertCleanDiagnostics === "function",
          "bounded application diagnostic inspection is required",
        );
        assertCleanDiagnostics([...secretValues]);
      },
    );
  } catch (error) {
    finalFailure =
      error instanceof Error &&
      error.message.startsWith("Account browser acceptance:")
        ? error
        : new Error(
            `Account browser acceptance: ${current}: browser/setup operation failed`,
          );
  } finally {
    for (const instance of contexts) {
      try {
        await instance.close();
      } catch {
        finalFailure ??= new Error(
          "Account browser acceptance: context cleanup failed",
        );
      }
    }
    try {
      await browser?.close();
    } catch {
      finalFailure ??= new Error(
        "Account browser acceptance: browser cleanup failed",
      );
    }
    if (inspection) {
      try {
        await inspection.query("rollback");
      } catch {
        finalFailure ??= new Error(
          "Account browser acceptance: inspector rollback failed",
        );
      }
      try {
        await inspection.end();
      } catch {
        finalFailure ??= new Error(
          "Account browser acceptance: inspector cleanup failed",
        );
      }
    }
    secretValues.clear();
  }
  if (finalFailure) throw finalFailure;
  return {
    passed: checks.length,
    checks,
    screenshots,
    browser: {
      name: "Microsoft Edge via installed Playwright Chromium driver",
      version: browserVersion,
    },
    boundaries: {
      browserStorage: "no tokens",
      mail: "local OTP with plain local links",
      inspection: "read only",
      session: "HttpOnly cookies",
      currentSessionLogout:
        "refresh session invalidated; existing access JWT lifetime remains provider-controlled",
    },
  };
}
