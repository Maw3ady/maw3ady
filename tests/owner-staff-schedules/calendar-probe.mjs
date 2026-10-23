import { modules } from "./fixtures.mjs";
const { cal } = await modules();
process.stdout.write(
  JSON.stringify({
    gap: cal.timeChoices("2026-03-29T00:30"),
    fold: cal.timeChoices("2026-10-24T23:30"),
    days: [
      "2026-03-29",
      "2026-03-30",
      "2026-10-24",
      "2026-10-25",
      "2099-12-31",
      "2100-01-01",
    ].map((day) => [day, cal.dayBoundary(day)]),
  }),
);
