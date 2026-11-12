import fs from "node:fs/promises";
import ts from "typescript";
import { createHash } from "node:crypto";
const source = await fs.readFile(
  new URL("../../lib/owner-hours/calendar.ts", import.meta.url),
  "utf8",
);
const code = ts
  .transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  })
  .outputText.replace(
    /from (["'])(date-fns(?:-tz)?)\1/g,
    (_m, _q, name) => "from " + JSON.stringify(import.meta.resolve(name)),
  );
const cal = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
const vectors = JSON.parse(
  await fs.readFile(new URL("./vectors.json", import.meta.url), "utf8"),
);
const attempt = (fn) => {
  try {
    return { value: fn() };
  } catch (e) {
    return { error: e.message };
  }
};
console.log(
  JSON.stringify({
    host: Intl.DateTimeFormat().resolvedOptions().timeZone,
    node: process.version,
    icu: process.versions.icu,
    tz: process.versions.tz,
    sourceSha256: createHash("sha256").update(source).digest("hex"),
    timed: vectors.timed.map((v) => ({
      local: v.local,
      choices: cal.timeChoices(v.local),
      resolutions: v.choices.map((c) =>
        attempt(() => cal.resolveTimed(v.local, c.offset)),
      ),
      labels: v.choices.map((c) => cal.displayInstant(c.utc)),
      dates: v.choices.map((c) => cal.localToday(c.utc)),
      forged: attempt(() => cal.resolveTimed(v.local, "+04:00")),
    })),
    days: vectors.days.map((v) => ({
      date: v.date,
      start: cal.dayBoundary(v.date),
      end: cal.dayBoundary(cal.calendarAdd(v.date, 1)),
      before: cal.localToday(new Date(Date.parse(v.start) - 1)),
      first: cal.localToday(v.start),
    })),
    arithmetic: {
      leap: cal.calendarAdd("2000-02-28", 2),
      seam: cal.calendarAdd("2026-12-31", 1),
      distance: cal.calendarDistance("2026-03-29", "2026-03-30"),
      rollover: cal.validDate("2026-02-30"),
      derivedInput: cal.validDate("2100-01-01"),
    },
  }),
);
