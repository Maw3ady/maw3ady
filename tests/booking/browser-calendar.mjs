import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import { expect } from "@playwright/test";
import { captureScheduleScreenshot } from "../owner-staff-schedules/capture-diagnostics.mjs";

// These are literal historical Beirut transitions, not the production resolver.
// UTC arithmetic independently describes every real minute in each two-date
// proof envelope. The rendered wizard must agree with this supplied proof.
const calendars = {
  fold: {
    localDate: "2026-10-24",
    from: "2026-10-23T21:00:00Z",
    until: "2026-10-25T22:00:00Z",
    transition: "2026-10-24T21:00:00Z",
    before: 180,
    after: 120,
    minutes: 2940,
  },
  spring: {
    localDate: "2026-03-29",
    from: "2026-03-28T22:00:00Z",
    until: "2026-03-30T21:00:00Z",
    transition: "2026-03-28T22:00:00Z",
    before: 120,
    after: 180,
    minutes: 2820,
  },
};
export function literalBookingCalendarProof(kind) {
  const calendar = calendars[kind];
  assert(calendar, "known independent calendar fixture");
  const lines = [];
  for (
    let minute = Date.parse(calendar.from);
    minute < Date.parse(calendar.until);
    minute += 60000
  ) {
    const offset =
      minute < Date.parse(calendar.transition)
        ? calendar.before
        : calendar.after;
    const wall = new Date(minute + offset * 60000).toISOString().slice(0, 16);
    lines.push(`${minute / 60000}:${wall}+0${offset / 60}:00`);
  }
  assert.equal(lines.length, calendar.minutes);
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

/** Browser-only historical rendering fixtures; no historical request reaches SQL. */
export async function checkHistoricalBookingCalendar(
  browser,
  { shopUrl, shopId, serviceId, addonIds, quote, artifactDir },
) {
  assert.equal(quote.service.service_id, serviceId);
  assert.deepEqual(
    quote.addons.map((addon) => addon.addon_id).sort(),
    [...addonIds].sort(),
  );
  assert.equal(
    quote.deposit.required,
    false,
    "reuse the genuine initial non-deposit quote",
  );
  const vectors = [
    {
      name: "both-fold-occurrences",
      calendar: "fold",
      evaluatedAt: "2026-10-24T18:00:00.000000Z",
      starts: ["2026-10-24T20:30:00.000000Z", "2026-10-24T21:30:00.000000Z"],
      labels: ["24 Oct 2026 23:30 +03:00 (1)", "24 Oct 2026 23:30 +02:00 (2)"],
    },
    {
      name: "only-second-fold-occurrence",
      calendar: "fold",
      evaluatedAt: "2026-10-24T18:00:00.000000Z",
      starts: ["2026-10-24T21:30:00.000000Z"],
      labels: ["24 Oct 2026 23:30 +02:00 (2)"],
    },
    {
      name: "spring-real-minutes",
      calendar: "spring",
      evaluatedAt: "2026-03-28T21:00:00.000000Z",
      starts: [
        "2026-03-28T22:00:00.000000Z",
        "2026-03-28T23:00:00.000000Z",
        "2026-03-29T00:00:00.000000Z",
      ],
      labels: [
        "29 Mar 2026 01:00 +03:00",
        "29 Mar 2026 02:00 +03:00",
        "29 Mar 2026 03:00 +03:00",
      ],
    },
  ];
  const cases = [],
    screenshots = [];
  for (const timezoneId of [
    "UTC",
    "Asia/Beirut",
    "Europe/Paris",
    "America/New_York",
  ]) {
    const context = await browser.newContext({
      timezoneId,
      viewport: { width: 390, height: 900 },
    });
    let page, active;
    try {
      page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(45000);
      const errors = [],
        mutations = [];
      page.on("pageerror", (error) => errors.push(error.name));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push("console-error");
      });
      page.on("request", (request) => {
        if (
          request.method() === "POST" &&
          new URL(request.url()).pathname !== "/api/booking/availability"
        )
          mutations.push(new URL(request.url()).pathname);
      });
      let intercepted = 0;
      await page.route("**/api/booking/availability", async (route) => {
        assert(active, "historical fixture selected before request");
        assert.equal(route.request().method(), "POST");
        assert.deepEqual(route.request().postDataJSON(), {
          shop_id: shopId,
          service_id: serviceId,
          addon_ids: [...addonIds].sort(),
          staff_id: null,
          local_date: calendars[active.calendar].localDate,
        });
        intercepted++;
        const iso = (value) =>
          new Date(value).toISOString().replace(".000Z", ".000000Z");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {
            "Cache-Control": "private, no-store",
            "X-Maw3ady-Calendar": literalBookingCalendarProof(active.calendar),
          },
          body: JSON.stringify({
            scope: "bookable_slots",
            evaluated_at: active.evaluatedAt,
            timezone: "Asia/Beirut",
            local_date: calendars[active.calendar].localDate,
            quote,
            slots: active.starts.map((starts_at) => ({
              starts_at,
              treatment_ends_at: iso(
                Date.parse(starts_at) +
                  quote.treatment_duration_minutes * 60000,
              ),
              occupied_ends_at: iso(
                Date.parse(starts_at) +
                  (quote.treatment_duration_minutes + quote.buffer_minutes) *
                    60000,
              ),
            })),
            reservation: false,
            customer_eligibility: "not_evaluated",
          }),
        });
      });
      await page.goto(shopUrl);
      await page.getByLabel("Service", { exact: true }).selectOption(serviceId);
      for (const addon of quote.addons)
        await page
          .getByLabel(
            new RegExp(addon.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
          )
          .check();
      const date = page.getByLabel("Date in Beirut", { exact: true });
      const native = await date.evaluate((input) => ({
        min: input.min,
        max: input.max,
        noValidate: input.form.noValidate,
      }));
      assert.equal(
        native.noValidate,
        false,
        "production form keeps native validation",
      );
      // Explicit test-only DOM change: historical dates are outside the live
      // horizon. The application clock, SQL and production source stay untouched.
      await date.evaluate((input) => {
        input.form.noValidate = true;
      });
      for (const vector of vectors) {
        active = vector;
        await date.fill(calendars[vector.calendar].localDate);
        assert(
          await date.evaluate((input) => input.validity.rangeUnderflow),
          "literal date remains outside the real live horizon",
        );
        await page
          .getByRole("button", { name: "Find available times", exact: true })
          .click();
        await expect(
          page.getByRole("heading", { name: "Choose a time", exact: true }),
        ).toBeVisible();
        await expect(page.getByRole("radio")).toHaveCount(vector.starts.length);
        for (let index = 0; index < vector.starts.length; index++) {
          const radio = page.getByRole("radio", {
            name: vector.labels[index],
            exact: true,
          });
          await expect(radio).toHaveAttribute("value", vector.starts[index]);
        }
        if (vector.calendar === "spring")
          await expect(
            page.getByRole("radio", { name: /29 Mar 2026 00:/ }),
          ).toHaveCount(0);
        await expect(
          page.getByRole("button", { name: "Confirm booking", exact: true }),
        ).toHaveCount(0);
        const filename = `booking-historical-${timezoneId.replaceAll("/", "-")}-${vector.name}.png`;
        await captureScheduleScreenshot(page, path.join(artifactDir, filename));
        screenshots.push(filename);
        cases.push({
          timezoneId,
          name: vector.name,
          localDate: calendars[vector.calendar].localDate,
          proof: literalBookingCalendarProof(vector.calendar),
          starts: vector.starts,
          labels: vector.labels,
          nativeDateLimits: native,
          intercepted: true,
          historicalBookingSubmitted: false,
        });
      }
      assert.equal(intercepted, vectors.length);
      assert.deepEqual(
        mutations,
        [],
        "historical rendering makes no mutation request",
      );
      assert.deepEqual(
        errors,
        [],
        "historical rendering has no console/page errors",
      );
    } catch (error) {
      await fs
        .writeFile(
          path.join(
            artifactDir,
            "booking-historical-calendar-first-failure.json",
          ),
          JSON.stringify(
            {
              scope:
                "Browser-only intercepted historical rendering; no live historical availability or booking",
              timezoneId,
              vector: active?.name ?? null,
              completedCases: cases,
              error: error instanceof Error ? error.name : "unknown",
            },
            null,
            2,
          ),
          { flag: "wx" },
        )
        .catch(() => {});
      if (page && !page.isClosed())
        await captureScheduleScreenshot(
          page,
          path.join(
            artifactDir,
            "booking-historical-calendar-first-failure.png",
          ),
        ).catch(() => {});
      throw error;
    } finally {
      await context.close();
    }
  }
  return {
    scope:
      "Browser-only historical BookingWizard rendering on a genuine public fixture shop; anonymous availability replies are intercepted and native date validation is bypassed in the test DOM only. No live historical availability or booking is claimed.",
    checks: [
      "Historical BookingWizard renders independent literal spring/fold UTC fixtures and full two-day proofs in UTC/Beirut/Paris/New York; both fold labels and the surviving second occurrence remain distinct, real spring02:00 is preserved and nonexistent00:xx is absent; no historical mutation is sent",
    ],
    cases,
    screenshots,
  };
}
