import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { createHash, randomUUID } from "node:crypto";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { ok } from "../services/api.mjs";
import { sessionFromCookies } from "../e2e/account.mjs";
import { checkHistoricalBookingCalendar } from "./browser-calendar.mjs";
import {
  captureScheduleDom,
  captureScheduleScreenshot,
} from "../owner-staff-schedules/capture-diagnostics.mjs";

function fictionalPng() {
  const crc = (bytes) => {
    let value = 0xffffffff;
    for (const byte of bytes) {
      value ^= byte;
      for (let n = 0; n < 8; n++)
        value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, body) => {
    const size = Buffer.alloc(4),
      checksum = Buffer.alloc(4),
      data = Buffer.concat([Buffer.from(type), body]);
    size.writeUInt32BE(body.length);
    checksum.writeUInt32BE(crc(data));
    return Buffer.concat([size, data, checksum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1);
  header.writeUInt32BE(1, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, 20, 40, 60]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

export async function run(options, shared) {
  const g =
    shared ??
    (await setupGenuine(options, {
      configured: false,
      customerProfile: false,
    }));
  const { f, owner, customer, context: c } = g;
  const checks = [],
    screenshots = [],
    accessibility = [],
    network = [],
    pageErrors = [],
    consoleErrors = [],
    requestFailures = [],
    expectedFailures = [],
    navigationEvidence = [];
  const allowedFailureRequests = new WeakSet();
  const allowedConsoleFailures = new Map();
  const documentDialogs = new WeakMap();
  const safeRequest = (request) => {
    const url = new URL(request.url());
    return {
      path: url.pathname.replace(
        /[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}/gi,
        ":id",
      ),
      method: request.method(),
      queryKeys: [...url.searchParams.keys()],
    };
  };
  let browser,
    ownerPage,
    customerPage,
    publicPage,
    foreignPage,
    stage = "genuine fixture setup";
  const check = (value) => {
    stage = value;
    checks.push(value);
    console.log(`Booking browser: ${value}`);
  };
  async function inspectSurface(page, name) {
    // A streamed navigation can contain the loading landmark and a hidden
    // pending page at once. Inspect the rendered page after that transition.
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("main")).toHaveCount(1);
    const original = page.viewportSize();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const result = await page.evaluate(() => {
        const visible = (element) =>
          element.getClientRects().length > 0 &&
          getComputedStyle(element).visibility !== "hidden";
        const rgba = (value) => {
          const parts = value.match(/[\d.]+/g)?.map(Number);
          return parts && parts.length >= 3
            ? [...parts.slice(0, 3), parts[3] ?? 1]
            : null;
        };
        const background = (element) => {
          const chain = [];
          for (let at = element; at; at = at.parentElement) chain.push(at);
          let color = [255, 255, 255];
          for (const at of chain.reverse()) {
            const next = rgba(getComputedStyle(at).backgroundColor);
            if (next)
              color = next
                .slice(0, 3)
                .map(
                  (channel, i) => channel * next[3] + color[i] * (1 - next[3]),
                );
          }
          return color;
        };
        const luminance = (color) =>
          color
            .map((channel) => {
              const v = channel / 255;
              return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            })
            .reduce(
              (sum, value, index) =>
                sum + value * [0.2126, 0.7152, 0.0722][index],
              0,
            );
        const contrast = (one, two) => {
          const a = luminance(one),
            b = luminance(two);
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        };
        const controls = [
          ...document.querySelectorAll(
            "main input:not([type=hidden]),main select,main textarea",
          ),
        ].filter(visible);
        const text = [
          ...document.querySelectorAll(
            "main h1,main h2,main h3,main p,main label,main legend,main a,main button,main small,main dt,main dd",
          ),
        ].filter(
          (element) =>
            visible(element) &&
            !element.matches(":disabled") &&
            [...element.childNodes].some(
              (node) =>
                node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
            ),
        );
        const textContrast = text.map((element) => {
          const style = getComputedStyle(element),
            color = rgba(style.color),
            bg = background(element);
          const ratio = color
            ? contrast(
                color
                  .slice(0, 3)
                  .map((value, i) => value * color[3] + bg[i] * (1 - color[3])),
                bg,
              )
            : 0;
          const large =
            parseFloat(style.fontSize) >= 24 ||
            (parseFloat(style.fontSize) >= 18.66 &&
              parseInt(style.fontWeight, 10) >= 700);
          return {
            tag: element.tagName,
            className: element.className,
            ratio,
            minimum: large ? 3 : 4.5,
          };
        });
        const borderContrast = controls
          .filter(
            (element) =>
              !element.matches(
                ":disabled,[type=checkbox],[type=radio],[type=file]",
              ),
          )
          .map((element) => {
            const style = getComputedStyle(element),
              color = rgba(style.borderTopColor);
            return {
              tag: element.tagName,
              id: element.id,
              ratio: color
                ? contrast(color.slice(0, 3), background(element))
                : 0,
            };
          });
        return {
          width: innerWidth,
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          main: document.querySelectorAll("main").length,
          h1: document.querySelectorAll("h1").length,
          unnamedControls: controls.filter(
            (element) =>
              !element.labels?.length &&
              !element.getAttribute("aria-label") &&
              !element.getAttribute("aria-labelledby"),
          ).length,
          unnamedButtons: [...document.querySelectorAll("main button")]
            .filter(visible)
            .filter(
              (element) =>
                !element.textContent.trim() &&
                !element.getAttribute("aria-label"),
            ).length,
          textContrast,
          borderContrast,
        };
      });
      accessibility.push({ surface: name, ...result });
      assert.equal(result.overflow, false, `${name} ${width} overflow`);
      assert.equal(result.main, 1, `${name} main landmark`);
      assert.equal(result.h1, 1, `${name} page heading`);
      assert.equal(result.unnamedControls, 0, `${name} named controls`);
      assert.equal(result.unnamedButtons, 0, `${name} named buttons`);
      assert.deepEqual(
        result.textContrast.filter((item) => item.ratio + 0.01 < item.minimum),
        [],
        `${name} ${width} text contrast`,
      );
      assert.deepEqual(
        result.borderContrast.filter((item) => item.ratio + 0.01 < 3),
        [],
        `${name} ${width} control border contrast`,
      );
      const filename = `booking-${name}-${width}.png`;
      await captureScheduleScreenshot(
        page,
        path.join(options.artifactDir, filename),
      );
      screenshots.push(filename);
    }
    const first = page
      .locator(
        "main input:not([type=hidden]):enabled,main select:enabled,main textarea:enabled,main button:enabled,main a[href]",
      )
      .first();
    await first.focus();
    await page.keyboard.press("Tab");
    assert(
      await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return false;
        const targets = [element, ...(element.labels ?? [])];
        return (
          element.matches("input,select,textarea,button,a[href]") &&
          targets.some((target) => {
            const style = getComputedStyle(target);
            return (
              style.outlineStyle !== "none" &&
              parseFloat(style.outlineWidth) >= 1
            );
          })
        );
      }),
      `${name} visible keyboard focus`,
    );
    await page.setViewportSize(original);
  }
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const ownerContext = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      timezoneId: "Europe/Paris",
    });
    const customerContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      timezoneId: "America/New_York",
    });
    await customerContext.addInitScript(() => {
      window.__bookingAcceptanceLinks = [];
      document.addEventListener(
        "click",
        (event) => {
          const anchor =
            event.target instanceof Element
              ? event.target.closest("a[href]")
              : null;
          if (!anchor) return;
          const destination = new URL(anchor.href, location.href);
          if (
            !destination.searchParams.has("revision") &&
            !anchor.textContent.includes("Close saved terms")
          )
            return;
          const controls = [...document.querySelectorAll("button")].filter(
            (button) => button.textContent === "Find available times",
          );
          const record = {
            revision: destination.searchParams.get("revision"),
            formReady: controls.length === 1 && !controls[0].disabled,
            documentReady: document.readyState,
            prevented: event.defaultPrevented,
          };
          window.__bookingAcceptanceLinks.push(record);
          queueMicrotask(() => {
            record.prevented = event.defaultPrevented;
          });
        },
        true,
      );
    });
    const publicContext = await browser.newContext({
      viewport: { width: 320, height: 900 },
      timezoneId: "UTC",
    });
    await publicContext.addInitScript(() => {
      window.__bookingAcceptancePageshow = [];
      window.addEventListener("pageshow", (event) =>
        window.__bookingAcceptancePageshow.push({ persisted: event.persisted }),
      );
    });
    const foreignContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    [ownerPage, customerPage, publicPage, foreignPage] = await Promise.all([
      ownerContext.newPage(),
      customerContext.newPage(),
      publicContext.newPage(),
      foreignContext.newPage(),
    ]);
    for (const page of [ownerPage, customerPage, publicPage, foreignPage]) {
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(45000);
      page.on("dialog", (dialog) => {
        documentDialogs.set(page, (documentDialogs.get(page) ?? 0) + 1);
        void dialog.accept();
      });
      page.on("pageerror", (error) => pageErrors.push(error.name));
      page.on("console", (message) => {
        const text = message.text();
        if (f.secrets.some((secret) => secret && text.includes(secret)))
          pageErrors.push("sensitive-console");
        if (message.type() === "error") {
          const location = message.location().url;
          const allowance = allowedConsoleFailures.get(page);
          if (
            text === "Failed to load resource: net::ERR_FAILED" &&
            allowance?.get(location) > 0
          ) {
            allowance.set(location, allowance.get(location) - 1);
            expectedFailures.push({
              kind: "intentional-response-loss-console",
              path: new URL(location).pathname,
            });
          } else
            consoleErrors.push({
              kind: "unexpected-console-error",
              path: location
                ? new URL(location, options.appUrl).pathname
                : null,
            });
        }
      });
      page.on("requestfailed", (request) => {
        const failure = {
          ...safeRequest(request),
          error: request.failure()?.errorText ?? "unknown",
        };
        if (allowedFailureRequests.has(request))
          expectedFailures.push({
            kind: "intentional-response-loss-request",
            ...failure,
          });
        else if (
          failure.error === "net::ERR_ABORTED" &&
          request.method() === "GET" &&
          request.headers()["next-router-prefetch"] === "1"
        )
          expectedFailures.push({
            kind: "cancelled-background-prefetch",
            ...failure,
          });
        else requestFailures.push(failure);
      });
      page.on("response", (response) => {
        const url = new URL(response.url());
        if (url.origin === options.appUrl)
          network.push({
            ...safeRequest(response.request()),
            status: response.status(),
          });
      });
    }
    const login = async (page, actor) => {
      await page.goto(`${options.appUrl}/login`);
      await page.getByLabel("Email address", { exact: true }).fill(actor.email);
      await page.getByLabel("Password", { exact: true }).fill(actor.password);
      await page.getByRole("button", { name: "Log in", exact: true }).click();
      await page.waitForURL("**/account");
      f.remember(await sessionFromCookies(await page.context().cookies()));
    };
    await login(ownerPage, owner);
    await login(customerPage, customer);
    stage = "owner creates exclusive resources and compatible add-on";
    if (!c.resources.length) {
      for (let index = 0; index < 2; index++) {
        await ownerPage.goto(
          `${options.appUrl}/dashboard/resources/new?shop=${c.shop.id}`,
        );
        await ownerPage
          .getByLabel("Name", { exact: true })
          .fill(`Fictional equipment ${index + 1}`);
        await ownerPage
          .getByLabel("Resource type", { exact: true })
          .selectOption("equipment");
        await ownerPage
          .getByLabel("Display order", { exact: true })
          .fill(String(index));
        if (index === 0) await inspectSurface(ownerPage, "resource-form");
        await ownerPage
          .getByRole("button", { name: "Create", exact: true })
          .click();
        await ownerPage.waitForURL(/\/dashboard\/resources\/[a-f\d-]{36}\?/);
        c.resources.push(new URL(ownerPage.url()).pathname.split("/").at(-1));
        await ownerPage
          .getByRole("button", { name: "Activate", exact: true })
          .click();
        await expect(
          ownerPage.getByRole("button", { name: "Deactivate", exact: true }),
        ).toBeVisible();
      }
    }
    if (!c.addonIds.length) {
      await ownerPage.goto(
        `${options.appUrl}/dashboard/addons/new?shop=${c.shop.id}`,
      );
      await ownerPage
        .getByLabel("Name", { exact: true })
        .fill("Fictional finishing extra");
      await ownerPage.getByLabel("Price (USD)", { exact: true }).fill("7.50");
      await ownerPage
        .getByLabel("Additional duration (minutes)", { exact: true })
        .fill("15");
      await inspectSurface(ownerPage, "addon-form");
      await ownerPage
        .getByRole("button", { name: "Create", exact: true })
        .click();
      await ownerPage.waitForURL(/\/dashboard\/addons\/[a-f\d-]{36}\?/);
      c.addonIds.push(new URL(ownerPage.url()).pathname.split("/").at(-1));
      await ownerPage
        .getByRole("button", { name: "Activate", exact: true })
        .click();
      await expect(
        ownerPage.getByRole("button", { name: "Deactivate", exact: true }),
      ).toBeVisible();
    }
    await ownerPage.goto(
      `${options.appUrl}/dashboard/booking-settings?shop=${c.shop.id}&section=staff`,
    );
    await inspectSurface(ownerPage, "staff-booking-settings");
    for (let index = 0; index < c.staff.length; index++) {
      const enable = ownerPage.getByRole("button", {
        name: "Enable online booking",
        exact: true,
      });
      if (!(await enable.count())) break;
      const previous = await enable.count();
      await enable.first().click();
      await expect(enable).toHaveCount(previous - 1);
    }
    const configure = async (deposit = false) => {
      await ownerPage.goto(
        `${options.appUrl}/dashboard/booking-settings?shop=${c.shop.id}&service=${c.service}`,
      );
      await ownerPage
        .getByLabel(/Equipment.*Required quantity/)
        .selectOption("2");
      await ownerPage
        .getByLabel(/I have configured this service.s resource requirements/)
        .check();
      await ownerPage.getByLabel(/Fictional finishing extra/).check();
      await ownerPage
        .getByLabel(/I have configured this service.s compatible add-ons/)
        .check();
      await ownerPage
        .getByLabel("Require an offline deposit", { exact: true })
        .setChecked(deposit);
      if (deposit) {
        await ownerPage
          .getByLabel("Fixed deposit amount (USD)", { exact: true })
          .fill("5.00");
        await ownerPage
          .getByLabel("Payment window (hours, blank uses shop default)", {
            exact: true,
          })
          .fill("12");
        await ownerPage
          .getByLabel(
            "Offline payment instructions (blank uses shop default)",
            { exact: true },
          )
          .fill("Fictional offline payment instructions for local acceptance.");
      }
      await ownerPage
        .getByLabel("Refund cutoff before appointment (hours)", { exact: true })
        .fill(deposit ? "24" : "25");
      await ownerPage
        .getByLabel("Available for online booking", { exact: true })
        .check();
      await inspectSurface(
        ownerPage,
        deposit ? "service-deposit-settings" : "service-booking-settings",
      );
      const navigation = ownerPage.waitForEvent("load");
      await ownerPage
        .getByRole("button", { name: "Save changes", exact: true })
        .click();
      await navigation;
      await expect(
        ownerPage.getByLabel("Available for online booking", { exact: true }),
      ).toBeChecked();
    };
    await configure(false);
    await ownerPage.goto(
      `${options.appUrl}/dashboard/booking-settings?shop=${c.shop.id}`,
    );
    await inspectSurface(ownerPage, "shop-booking-settings");
    const publish = ownerPage.getByRole("button", {
      name: "Publish shop",
      exact: true,
    });
    if (await publish.count()) {
      await ownerPage
        .getByLabel("Public shop description (optional)", { exact: true })
        .fill("Fictional personal-care studio for local booking acceptance.");
      await publish.click();
      await expect(
        ownerPage.getByRole("button", { name: "Unpublish shop", exact: true }),
      ).toBeVisible();
    }
    check(
      "owner forms create and activate two exclusive equipment units and add-on, configure quantity two and publish offering/staff/shop",
    );

    const shopUrl = `${options.appUrl}/${c.citySlug}/${c.shopSlug}/book`;
    await publicPage.goto(shopUrl);
    await expect(
      publicPage.getByLabel("Service", { exact: true }),
    ).toBeVisible();
    const publicText = await publicPage.locator("main").innerText();
    assert(
      !publicText.includes(customer.email) &&
        !publicText.includes("Fictional equipment"),
      "public projection excludes customer/resource facts",
    );
    stage = "customer completes contact profile";
    await customerPage.goto(shopUrl);
    await expect(
      customerPage.getByLabel("Service", { exact: true }),
    ).toBeVisible();
    const profile = customerPage.getByRole("button", {
      name: "Save booking details",
      exact: true,
    });
    if (!shared) await expect(profile).toBeVisible();
    if (await profile.count()) {
      await customerPage
        .getByLabel("Contact name", { exact: true })
        .fill("Fictional Booking Customer");
      await customerPage
        .getByLabel("Contact phone", { exact: true })
        .fill("+96170000000");
      await profile.click();
      await expect(profile).toHaveCount(0);
    }
    const choose = async (page, date, staff = "", acceptTerms = true) => {
      await page.getByLabel("Service", { exact: true }).selectOption(c.service);
      await page.getByLabel(/Fictional finishing extra/).check();
      await page
        .getByLabel("Staff preference", { exact: true })
        .selectOption(staff);
      await page.getByLabel("Date in Beirut", { exact: true }).fill(date);
      const response = page.waitForResponse(
        (reply) =>
          /\/api\/booking\/(?:customer-availability|availability|reschedule-availability)$/.test(
            new URL(reply.url()).pathname,
          ) && reply.request().method() === "POST",
      );
      await page
        .getByRole("button", { name: "Find available times", exact: true })
        .click();
      const reply = await response,
        result = await reply.json();
      assert.equal(reply.status(), 200, "computed availability boundary");
      assert(result.slots.length > 0, "complete fixture slots");
      await expect(
        page.getByRole("heading", {
          name: "Review your appointment",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Choose a time", exact: true }),
      ).toBeFocused();
      await page.getByRole("radio").first().check();
      if (acceptTerms)
        await page
          .getByLabel(
            "I have reviewed the price, time, cancellation and deposit terms.",
            { exact: true },
          )
          .check();
      return result;
    };
    stage =
      "real history navigation and persisted pageshow clear advisory selections";
    await choose(publicPage, g.day(7), "", false);
    const shopPath = new URL(shopUrl).pathname;
    const dialogsBefore = documentDialogs.get(publicPage) ?? 0;
    await publicPage.goto(options.appUrl);
    await publicPage.goBack();
    await publicPage.waitForURL((url) => url.pathname === shopPath);
    await expect(
      publicPage.getByRole("heading", {
        name: "Review your appointment",
        exact: true,
      }),
    ).toHaveCount(0);
    const backEvents = await publicPage.evaluate(
      () => window.__bookingAcceptancePageshow,
    );
    assert(backEvents.length > 0, "real back navigation emits pageshow");
    navigationEvidence.push({
      operation: "back",
      events: backEvents,
      quoteCleared: true,
    });
    await publicPage.goForward();
    await publicPage.waitForURL((url) => url.pathname === "/");
    await publicPage.goBack();
    await publicPage.waitForURL((url) => url.pathname === shopPath);
    await expect(
      publicPage.getByRole("heading", {
        name: "Review your appointment",
        exact: true,
      }),
    ).toHaveCount(0);
    const forwardBackEvents = await publicPage.evaluate(
      () => window.__bookingAcceptancePageshow,
    );
    assert(
      forwardBackEvents.length > 0,
      "real forward/back navigation emits pageshow",
    );
    navigationEvidence.push({
      operation: "forward-and-back",
      events: forwardBackEvents,
      quoteCleared: true,
    });
    assert(
      (documentDialogs.get(publicPage) ?? 0) > dialogsBefore,
      "unsaved selection warns on real document/history departure",
    );
    await publicPage.reload();
    await choose(publicPage, g.day(7), "", false);
    await publicPage.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      ),
    );
    await expect(
      publicPage.getByRole("heading", {
        name: "Review your appointment",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(publicPage.getByLabel("Service", { exact: true })).toHaveCount(
      0,
    );
    await expect(
      publicPage.getByRole("button", {
        name: "Refresh current bookings",
        exact: true,
      }),
    ).toBeVisible();
    navigationEvidence.push({
      operation: "explicit persisted pageshow event in real browser",
      quoteCleared: true,
      refreshRequired: true,
    });
    await publicPage.reload();
    check(
      "real back/forward navigation clears earlier quotes; a persisted pageshow event invalidates all booking controls until fresh reload",
    );
    stage = "dated resource unavailability removes truthful public slots";
    await ownerPage.goto(
      `${options.appUrl}/dashboard/resources/${c.resources[0]}/unavailability?shop=${c.shop.id}`,
    );
    await ownerPage.getByLabel("First date", { exact: true }).fill(g.day(8));
    await ownerPage
      .getByLabel("Last date (inclusive)", { exact: true })
      .fill(g.day(8));
    await ownerPage
      .getByLabel("Private reason (optional)", { exact: true })
      .fill("Fictional private equipment maintenance");
    await inspectSurface(ownerPage, "resource-unavailability-form");
    await ownerPage
      .getByRole("button", { name: "Add unavailability", exact: true })
      .click();
    await ownerPage.getByRole("link", { name: "Edit", exact: true }).click();
    await expect(
      ownerPage.getByRole("button", {
        name: "Cancel unavailability",
        exact: true,
      }),
    ).toBeVisible();
    await publicPage
      .getByLabel("Service", { exact: true })
      .selectOption(c.service);
    await publicPage.getByLabel(/Fictional finishing extra/).check();
    await publicPage
      .getByLabel("Date in Beirut", { exact: true })
      .fill(g.day(8));
    await publicPage
      .getByRole("button", { name: "Find available times", exact: true })
      .click();
    await expect(
      publicPage.getByText(
        "No bookable times match this selection. Try another date or staff member.",
        { exact: true },
      ),
    ).toBeVisible();
    assert(
      !(await publicPage.locator("main").innerText()).includes(
        "equipment maintenance",
      ),
      "private resource reason never appears in public slots",
    );
    check(
      "owner records dated resource unavailability; quantity-two availability truthfully returns no slots and keeps private reasons hidden",
    );

    stage = "genuine customer books and owner sees in browser";
    const firstAvailability = await choose(customerPage, c.date);
    assert.equal(firstAvailability.quote.total_amount_usd, "20.00");
    assert.equal(firstAvailability.quote.treatment_duration_minutes, 45);
    assert.equal(firstAvailability.quote.buffer_minutes, 15);
    let lost = false;
    await customerPage.route(shopUrl, async (route) => {
      if (
        !lost &&
        route.request().method() === "POST" &&
        route.request().headers()["next-action"]
      ) {
        await route.fetch();
        lost = true;
        allowedFailureRequests.add(route.request());
        const allowance = allowedConsoleFailures.get(customerPage) ?? new Map();
        allowance.set(
          route.request().url(),
          (allowance.get(route.request().url()) ?? 0) + 1,
        );
        allowedConsoleFailures.set(customerPage, allowance);
        await route.abort("failed");
      } else await route.continue();
    });
    await customerPage
      .getByRole("button", { name: "Confirm booking", exact: true })
      .click();
    await expect(
      customerPage.getByRole("button", {
        name: "Retry this exact request",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      customerPage.getByRole("main").getByRole("alert"),
    ).toBeFocused();
    await expect(
      customerPage.getByLabel("Service", { exact: true }),
    ).toBeDisabled();
    await customerPage
      .getByRole("button", { name: "Retry this exact request", exact: true })
      .click();
    await customerPage.waitForURL(/\/account\/bookings\/[a-f\d-]{36}$/);
    const firstId = new URL(customerPage.url()).pathname.split("/").at(-1);
    await expect(
      customerPage.getByText("Confirmed", { exact: true }),
    ).toBeVisible();
    const customerDetail = ok(
      await g.call(customer, "booking_appointment_detail", {
        appointment_id: firstId,
        shop_id: null,
      }),
      "customer genuine detail",
    );
    assert(
      !Object.hasOwn(customerDetail, "resources") &&
        !Object.hasOwn(customerDetail, "customer"),
      "customer detail privacy",
    );
    assert.equal(customerDetail.addons.length, 1);
    assert.equal(customerDetail.staff.staff_id, c.staff[0]);
    const count = (
      await f.db.query(
        "select count(*)::int n from public.appointments where shop_id=$1 and customer_id=(select id from public.customers where user_id=$2)",
        [c.shop.id, customer.id],
      )
    ).rows[0].n;
    assert.equal(count, 1, "lost response exact retry makes one appointment");
    await ownerPage.goto(
      `${options.appUrl}/dashboard/appointments?shop=${c.shop.id}`,
    );
    await ownerPage
      .getByRole("link", { name: "View appointment", exact: true })
      .first()
      .click();
    await expect(
      ownerPage.getByRole("heading", { name: "Customer contact", exact: true }),
    ).toBeVisible();
    await expect(
      ownerPage.getByText("Fictional equipment 1 · equipment", { exact: true }),
    ).toBeVisible();
    await expect(
      ownerPage.getByText("Fictional equipment 2 · equipment", { exact: true }),
    ).toBeVisible();
    check(
      "customer completes contact profile and Any-staff booking with addon and two resources; lost-response exact retry retains one appointment and owner sees it",
    );

    stage = "owner blocks and unblocks an associated customer";
    await ownerPage
      .locator("#restriction-reason")
      .fill("Fictional temporary booking restriction");
    await ownerPage
      .getByRole("button", { name: "Block new bookings", exact: true })
      .click();
    await expect(
      ownerPage.getByText("New bookings and rescheduling are blocked.", {
        exact: true,
      }),
    ).toBeVisible();
    await customerPage.reload();
    await expect(
      customerPage.getByText("Confirmed", { exact: true }),
    ).toBeVisible();
    await expect(
      customerPage.getByRole("button", {
        name: "Find available times",
        exact: true,
      }),
    ).toHaveCount(0);
    await ownerPage
      .locator("#restriction-reason")
      .fill("Fictional restriction resolved");
    await ownerPage
      .getByRole("button", { name: "Remove booking restriction", exact: true })
      .click();
    await expect(
      ownerPage.getByText("No booking restriction is active.", { exact: true }),
    ).toBeVisible();
    await customerPage.reload();
    await expect(
      customerPage.getByRole("button", {
        name: "Find available times",
        exact: true,
      }),
    ).toBeVisible();
    check(
      "owner restriction blocks rescheduling without cancelling an existing appointment and removal restores eligibility",
    );

    stage =
      "foreign actors cannot read current or historical appointment terms";
    const foreign = await f.account();
    await login(foreignPage, foreign);
    await foreignPage.goto(
      `${options.appUrl}/account/bookings/${firstId}?revision=1`,
    );
    await expect(foreignPage.getByRole("main").getByRole("alert")).toHaveText(
      "These details are unavailable or you do not have access.",
    );
    await foreignPage.goto(
      `${options.appUrl}/dashboard/appointments/${firstId}?shop=${c.shop.id}&revision=1`,
    );
    await expect(foreignPage.getByRole("main").getByRole("alert")).toHaveText(
      "These details are unavailable or you do not have access.",
    );
    check(
      "genuine unrelated customer and owner routes deny current appointment and requested historical-revision access",
    );

    await choose(customerPage, g.day(5), c.staff[1]);
    await inspectSurface(customerPage, "customer-reschedule-controls");
    const movedLoad = customerPage.waitForEvent("load");
    await customerPage
      .getByRole("button", {
        name: "Confirm new appointment time",
        exact: true,
      })
      .click();
    await movedLoad;
    const moved = ok(
      await g.call(customer, "booking_appointment_detail", {
        appointment_id: firstId,
        shop_id: null,
      }),
      "rescheduled genuine detail",
    );
    assert.equal(moved.staff.staff_id, c.staff[1]);
    assert(moved.version > customerDetail.version);
    stage = "customer and owner read immutable former appointment terms";
    const historyDocument = (page, revision) =>
      page.waitForResponse((response) => {
        const url = new URL(response.url());
        return (
          response.request().isNavigationRequest() &&
          url.pathname.endsWith(`/${firstId}`) &&
          url.searchParams.get("revision") === revision
        );
      });
    const openingCustomer = historyDocument(customerPage, "1");
    await customerPage
      .getByRole("link", { name: "View saved terms — revision 1", exact: true })
      .first()
      .click();
    assert.equal((await openingCustomer).status(), 200);
    await customerPage.waitForURL(
      (url) => url.searchParams.get("revision") === "1",
    );
    const savedCustomer = customerPage.getByRole("region", {
      name: "Saved appointment terms — revision 1",
      exact: true,
    });
    await expect(savedCustomer).toBeVisible();
    await expect(
      savedCustomer.locator(`time[datetime='${customerDetail.starts_at}']`),
    ).toBeVisible();
    await expect(
      savedCustomer.getByText(
        `${customerDetail.shop.name} · ${customerDetail.staff.name}`,
        { exact: true },
      ),
    ).toBeVisible();
    assert(
      !(await savedCustomer.innerText()).includes("Fictional equipment"),
      "historical customer terms omit private resource names",
    );
    await expect(savedCustomer.getByRole("button")).toHaveCount(0);
    await expect(
      customerPage.getByRole("option", {
        name: "Cancel appointment",
        exact: true,
      }),
    ).toHaveCount(1);
    await inspectSurface(customerPage, "customer-saved-revision");
    const closingCustomer = historyDocument(customerPage, null);
    await customerPage
      .getByRole("link", { name: "Close saved terms", exact: true })
      .click();
    assert.equal((await closingCustomer).status(), 200);
    await customerPage.waitForURL((url) => !url.searchParams.has("revision"));
    await expect(savedCustomer).toHaveCount(0);
    await ownerPage.goto(
      `${options.appUrl}/dashboard/appointments/${firstId}?shop=${c.shop.id}&revision=1`,
    );
    const savedOwner = ownerPage.getByRole("region", {
      name: "Saved appointment terms — revision 1",
      exact: true,
    });
    await expect(savedOwner).toBeVisible();
    await expect(
      savedOwner.locator(`time[datetime='${customerDetail.starts_at}']`),
    ).toBeVisible();
    await expect(
      savedOwner.getByText("Fictional equipment 1 · equipment", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      savedOwner.getByText("Fictional equipment 2 · equipment", {
        exact: true,
      }),
    ).toBeVisible();
    assert(
      (await savedOwner.innerText()).includes(customer.email),
      "current owner sees snapshotted contact in the saved revision",
    );
    await inspectSurface(ownerPage, "owner-saved-revision");
    const closingOwner = historyDocument(ownerPage, null);
    await ownerPage
      .getByRole("link", { name: "Close saved terms", exact: true })
      .click();
    assert.equal((await closingOwner).status(), 200);
    await ownerPage.waitForURL((url) => !url.searchParams.has("revision"));
    await expect(savedOwner).toHaveCount(0);
    navigationEvidence.push({
      operation: "saved-history-document-navigation",
      customerOpen: true,
      customerClose: true,
      ownerClose: true,
    });
    check(
      "customer and current owner browse the original immutable time, staff, totals and terms after a successful move; private historical contact/resources are owner-only; current management stays available and historical views contain no commands",
    );
    const transition = async (
      page,
      operation,
      { reason, received = false, refunded = false } = {},
    ) => {
      await page.getByLabel("Action", { exact: true }).selectOption(operation);
      const attempt = page.getByLabel("Deposit obligation", { exact: true });
      if (await attempt.count()) {
        const value = await attempt
          .locator("option")
          .nth(1)
          .getAttribute("value");
        assert(value);
        await attempt.selectOption(value);
      }
      if (reason)
        await page
          .getByLabel("Reason / record note (visible to the customer)")
          .fill(reason);
      if (received)
        await page
          .getByLabel(
            "I confirm the full stated amount was actually received offline.",
            { exact: true },
          )
          .check();
      if (refunded)
        await page
          .getByLabel("I confirm the full refund was actually paid offline.", {
            exact: true,
          })
          .check();
      await page.getByLabel(/: Confirm this action$/).check();
      const load = page.waitForEvent("load");
      await page
        .getByRole("button", { name: "Confirm this action", exact: true })
        .click();
      await load;
    };
    await transition(customerPage, "cancel");
    await expect(
      customerPage.getByText("Cancelled", { exact: true }),
    ).toBeVisible();
    check(
      "customer reschedules atomically to explicit staff, then cancels before start",
    );

    stage = "historical browser-only BookingWizard calendar rendering";
    const historicalCalendar = await checkHistoricalBookingCalendar(browser, {
      shopUrl,
      shopId: c.shop.id,
      serviceId: c.service,
      addonIds: c.addonIds,
      quote: firstAvailability.quote,
      artifactDir: options.artifactDir,
    });
    for (const value of historicalCalendar.checks) check(value);

    await configure(true);
    await customerPage.goto(shopUrl);
    await choose(customerPage, g.day(4), c.staff[0]);
    await expect(
      customerPage.getByText("Offline deposit: USD 5.00", { exact: true }),
    ).toBeVisible();
    await customerPage
      .getByRole("button", { name: "Confirm booking", exact: true })
      .click();
    await customerPage.waitForURL(/\/account\/bookings\/[a-f\d-]{36}$/);
    const depositId = new URL(customerPage.url()).pathname.split("/").at(-1);
    await expect(
      customerPage.getByText("Deposit pending", { exact: true }),
    ).toBeVisible();
    stage = "customer abandons an unfinished upload after a fresh page load";
    const pendingDetail = ok(
      await g.call(customer, "booking_appointment_detail", {
        appointment_id: depositId,
        shop_id: null,
      }),
      "unfinished upload appointment",
    );
    const pendingAttempt = pendingDetail.deposit.current_attempt;
    assert(pendingAttempt);
    const unfinishedBytes = fictionalPng();
    const unfinished = ok(
      await g.call(customer, "booking_receipt_reserve", {
        request_id: randomUUID(),
        appointment_id: depositId,
        attempt_id: pendingAttempt.attempt_id,
        expected_version: pendingDetail.version,
        expected_attempt_version: pendingAttempt.version,
        mime: "image/png",
        byte_size: unfinishedBytes.length,
        digest: createHash("sha256").update(unfinishedBytes).digest("hex"),
      }),
      "unfinished reservation without Storage bytes",
    );
    await customerPage.reload();
    await expect(
      customerPage.getByRole("button", {
        name: "Abandon unfinished upload",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      customerPage.getByLabel("Receipt file", { exact: true }),
    ).toHaveCount(0);
    const abandonedLoad = customerPage.waitForEvent("load");
    await customerPage
      .getByRole("button", { name: "Abandon unfinished upload", exact: true })
      .click();
    await abandonedLoad;
    await expect(
      customerPage.getByLabel("Receipt file", { exact: true }),
    ).toBeVisible();
    await inspectSurface(customerPage, "pending-receipt-controls");
    assert.equal(
      (
        await f.db.query(
          "select state from maw3ady_private.booking_receipt_assets where id=$1",
          [unfinished.asset_id],
        )
      ).rows[0].state,
      "abandoned",
    );
    check(
      "customer can discover and explicitly abandon an unfinished receipt reservation after reload, then start a new upload",
    );
    await customerPage
      .getByLabel("Receipt file", { exact: true })
      .setInputFiles({
        name: "fictional-receipt.png",
        mimeType: "image/png",
        buffer: fictionalPng(),
      });
    await customerPage
      .getByRole("button", { name: "Upload or replace receipt", exact: true })
      .click();
    await expect(
      customerPage.getByRole("link", {
        name: "Download private receipt",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      customerPage.getByText("Deposit pending", { exact: true }),
    ).toBeVisible();
    await ownerPage.goto(
      `${options.appUrl}/dashboard/appointments/${depositId}?shop=${c.shop.id}`,
    );
    await expect(
      ownerPage.getByText("Receipt awaiting review", { exact: true }),
    ).toBeVisible();
    await ownerPage
      .getByLabel("Action", { exact: true })
      .selectOption("confirm_deposit");
    await inspectSurface(ownerPage, "owner-deposit-review-controls");
    await transition(ownerPage, "confirm_deposit", { received: true });
    await expect(
      ownerPage.getByText("Confirmed", { exact: true }),
    ).toBeVisible();
    await transition(ownerPage, "cancel", {
      reason: "Fictional shop cancellation for acceptance",
    });
    await expect(
      ownerPage.getByText("Full refund due", { exact: true }),
    ).toBeVisible();
    await transition(ownerPage, "record_refund", {
      reason: "Fictional full offline refund recorded",
      refunded: true,
    });
    await expect(
      ownerPage.getByText("Full refund recorded", { exact: true }),
    ).toBeVisible();
    await customerPage.reload();
    await expect(
      customerPage.getByText("Full refund recorded", { exact: true }),
    ).toBeVisible();
    check(
      "offline deposit holds immediately, private receipt upload does not confirm, owner confirms funds then cancels and records actual full refund",
    );

    for (const [page, name] of [
      [publicPage, "public"],
      [customerPage, "customer"],
      [ownerPage, "owner"],
    ])
      await inspectSurface(page, name);
    assert.deepEqual(
      pageErrors,
      [],
      "no page errors or leaked diagnostic secrets",
    );
    assert.deepEqual(consoleErrors, [], "no unexpected browser console errors");
    assert.deepEqual(
      requestFailures,
      [],
      "no unexpected failed browser requests",
    );
    assert.deepEqual(
      network.filter((item) => item.status >= 400),
      [],
      "no unexpected HTTP errors on browser surfaces",
    );
    assert.equal(
      expectedFailures.filter(
        (item) => item.kind === "intentional-response-loss-request",
      ).length,
      1,
      "exactly one intentionally lost action response is allowlisted",
    );
    check(
      "live resource/add-on/publication/deposit/outage and customer receipt/reschedule forms plus final views pass 1440/390/320 overflow, names, landmarks, computed contrast and keyboard-focus assertions; unexpected console/page/request/HTTP errors fail",
    );
    return {
      passed: true,
      checks,
      accessibility,
      screenshots,
      network,
      pageErrors,
      consoleErrors,
      requestFailures,
      expectedFailures,
      navigationEvidence,
      historicalCalendar,
      at: new Date().toISOString(),
    };
  } catch (error) {
    const diagnostic = f.secrets.reduce(
      (message, secret) =>
        secret ? message.replaceAll(secret, "[redacted]") : message,
      error instanceof Error ? error.message : "unknown",
    );
    await fs
      .writeFile(
        path.join(options.artifactDir, "booking-browser-first-failure.json"),
        JSON.stringify(
          {
            stage,
            checks,
            customerNavigation:
              customerPage && !customerPage.isClosed()
                ? await customerPage.evaluate(() => ({
                    revision: new URL(location.href).searchParams.get(
                      "revision",
                    ),
                    documentReady: document.readyState,
                    clicks: window.__bookingAcceptanceLinks ?? [],
                  }))
                : null,
            network,
            pageErrors,
            consoleErrors,
            requestFailures,
            expectedFailures,
            navigationEvidence,
            accessibility,
            error: error instanceof Error ? error.name : "unknown",
            diagnostic,
          },
          null,
          2,
        ),
        { flag: "wx" },
      )
      .catch(() => {});
    for (const [index, page] of [
      ownerPage,
      customerPage,
      publicPage,
      foreignPage,
    ].entries())
      if (page && !page.isClosed()) {
        await fs
          .writeFile(
            path.join(
              options.artifactDir,
              `booking-browser-first-failure-${index}-dom.json`,
            ),
            JSON.stringify(await captureScheduleDom(page, f.secrets), null, 2),
            { flag: "wx" },
          )
          .catch(() => {});
        await captureScheduleScreenshot(
          page,
          path.join(
            options.artifactDir,
            `booking-browser-first-failure-${index}.png`,
          ),
        ).catch(() => {});
      }
    throw new Error(
      `Booking browser failed at ${stage}; ${error instanceof Error ? error.name : "unknown"}`,
    );
  } finally {
    await browser?.close();
    if (!shared) {
      await f.db.end();
      options.assertCleanDiagnostics(f.secrets);
      f.secrets.length = 0;
    }
  }
}
