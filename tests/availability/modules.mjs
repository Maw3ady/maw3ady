import assert from "node:assert/strict";
import fs from "node:fs/promises";
import ts from "typescript";
let loaded;
export function modules() {
  return (loaded ??= (async () => {
    const linked = {};
    for (const [name, file] of [
      ["@/lib/owner-hours/calendar", "lib/owner-hours/calendar.ts"],
      ["calendar", "lib/availability/calendar.ts"],
      ["policy", "lib/availability/policy.ts"],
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
          linked[s] ??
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
      cal: await import(linked.calendar),
      policy: await import(linked.policy),
    };
  })());
}
