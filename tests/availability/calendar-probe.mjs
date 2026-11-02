import { modules } from "./modules.mjs";
const { cal } = await modules();
const output = [];
for (const date of [
  "2026-03-29",
  "2026-10-24",
  "2026-11-02",
  "2026-12-31",
  "2099-12-30",
  "2000-01-01",
])
  output.push({
    date,
    proof: await cal.calendarProof(date),
    grid: cal
      .calendarMinutes(date)
      .filter((m) => m.date === date && m.minute % 15 === 0)
      .map((m) => new Date(m.instant).toISOString()),
  });
process.stdout.write(
  JSON.stringify({
    node: process.versions.node,
    icu: process.versions.icu,
    tz: process.versions.tz,
    hostTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    output,
  }),
);
