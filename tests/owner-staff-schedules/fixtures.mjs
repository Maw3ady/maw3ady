import assert from "node:assert/strict";
import fs from "node:fs/promises";
import ts from "typescript";
import { randomUUID } from "node:crypto";
import { scheduleTables } from "./acceptance.mjs";
import { ok } from "../services/api.mjs";
export { claims } from "../owner-staff/api.mjs";
let loaded;
export function modules() {
  return (loaded ??= (async () => {
    const linked = {};
    for (const [name, file] of [
      ["@/lib/owner-hours/calendar", "lib/owner-hours/calendar.ts"],
      ["@/lib/owner-hours/policy", "lib/owner-hours/policy.ts"],
      ["schedule", "lib/owner-staff-schedules/policy.ts"],
    ]) {
      const code = ts.transpileModule(
        await fs.readFile(new URL("../../" + file, import.meta.url), "utf8"),
        {
          compilerOptions: {
            target: ts.ScriptTarget.ES2022,
            module: ts.ModuleKind.ESNext,
          },
        },
      ).outputText;
      const output = code.replace(/from (["'])([^"']+)\1/g, (_m, _q, s) => {
        const url =
          linked[s === "./calendar" ? "@/lib/owner-hours/calendar" : s] ??
          (["zod", "date-fns", "date-fns-tz"].includes(s)
            ? import.meta.resolve(s)
            : null);
        assert(url, s);
        return "from " + JSON.stringify(url);
      });
      linked[name] =
        "data:text/javascript;base64," + Buffer.from(output).toString("base64");
    }
    return {
      p: await import(linked.schedule),
      cal: await import(linked["@/lib/owner-hours/calendar"]),
    };
  })());
}
export async function makeStaff(
  f,
  actor,
  shop,
  name = "Fictional schedule staff",
) {
  return ok(
    await f.rpc(actor.session, "create_owner_staff", {
      request_id: randomUUID(),
      shop_id: shop.id,
      fields: { name },
      service_ids: [],
    }),
    "schedule staff fixture",
  ).staff_id;
}
export async function snapshot(f, shop) {
  const result = {};
  for (const table of [
    ...scheduleTables,
    "public.staff",
    "public.staff_services",
  ])
    result[table] = (
      await f.db.query(
        `select to_jsonb(t) data from ${table} t where shop_id=$1 order by to_jsonb(t)::text`,
        [shop.id],
      )
    ).rows;
  result.audit = (
    await f.db.query(
      "select to_jsonb(t) data from public.audit_log t where entity_id=$1 order by to_jsonb(t)::text",
      [shop.id],
    )
  ).rows;
  return result;
}
export function operations(f) {
  const send = (a, input) =>
    f.rpc(a.session, "mutate_owner_staff_schedule", { input });
  const base = (a, s, id, operation, more, key = randomUUID()) =>
    send(a, {
      operation,
      request_id: key,
      shop_id: s.id,
      staff_id: id,
      ...more,
    });
  return {
    send,
    week: (a, s, id) =>
      f.rpc(a.session, "owner_staff_weekly_hours", {
        shop_id: s.id,
        staff_id: id,
      }),
    save: (a, s, id, days, expected = 0, key = randomUUID()) =>
      base(a, s, id, "replace_week", { days, expected_version: expected }, key),
    create: (a, s, id, fields, key = randomUUID()) =>
      base(a, s, id, "create_time_off", { fields }, key),
    correct: (a, s, id, item, expected, fields, key = randomUUID()) =>
      base(
        a,
        s,
        id,
        "correct_time_off",
        { time_off_id: item, expected_version: expected, fields },
        key,
      ),
    cancel: (a, s, id, item, expected, key = randomUUID()) =>
      base(
        a,
        s,
        id,
        "cancel_time_off",
        { time_off_id: item, expected_version: expected },
        key,
      ),
    detail: (a, s, id, item) =>
      f.rpc(a.session, "owner_staff_time_off_detail", {
        shop_id: s.id,
        staff_id: id,
        time_off_id: item,
      }),
    list: (a, s, id, from, through, extra = {}) =>
      f.rpc(a.session, "owner_staff_time_off", {
        shop_id: s.id,
        staff_id: id,
        from_date: from,
        through_date: through,
        ...extra,
      }),
  };
}
export async function fixtureQuery(f, sql, values) {
  await f.db.query("begin");
  try {
    await f.db.query(
      "grant maw3ady_staff_schedule_command to postgres with inherit true,set true",
    );
    const result = await f.db.query(sql, values);
    await f.db.query("revoke maw3ady_staff_schedule_command from postgres");
    await f.db.query("commit");
    return result;
  } catch (e) {
    await f.db.query("rollback");
    throw e;
  }
}
