import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { includeRuntimeBuildEntry } from "../../scripts/account-runtime.mjs";
import { assertUnpublishedBookingSurface } from "../shop-review/public-boundary.mjs";
import { withPausedBookingJobs } from "../../scripts/booking-harness.mjs";
import {
  fictional,
  installFictionalCatalog,
} from "../onboarding/acceptance.mjs";

const original = [
  [
    "maw3ady.booking.expiry.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_expire(50)",
  ],
  [
    "maw3ady.booking.upload_expiry.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_expire_uploads(25)",
  ],
  [
    "maw3ady.booking.inapp.v1",
    "set statement_timeout='10s'; select maw3ady_private.booking_deliver_notifications()",
  ],
].map(([jobname, command], i) => ({
  jobid: i + 1,
  jobname,
  command,
  schedule: "30 seconds",
  database: "postgres",
  username: "postgres",
  active: true,
}));

for (const changed of [false, true]) {
  let state = structuredClone(original),
    lost = false,
    connections = 0,
    actions = 0;
  const receipts = [];
  const connect = async () => {
    const index = ++connections;
    return {
      async query(sql, args) {
        if (index === 1 && lost) throw new Error("offline socket lost");
        if (sql.startsWith("select jobid"))
          return { rows: structuredClone(state) };
        if (sql.startsWith("select current_user"))
          return { rows: [{ current_user: "postgres", database: "postgres" }] };
        if (sql.startsWith("select count")) return { rows: [{ count: 0 }] };
        if (sql.startsWith("select cron.alter_job")) {
          assert.equal(receipts[0]?.phase, "pause-intent");
          assert.deepEqual(receipts[0].original, original);
          state.find((row) => row.jobid === args[0]).active = args[1] ?? false;
        }
        return { rows: [] };
      },
      async end() {},
    };
  };
  await assert.rejects(
    withPausedBookingJobs(
      connect,
      async () => {
        actions++;
        lost = true;
        if (changed) state[0].command = "unexpected command";
        throw new Error("original business failure");
      },
      async (value) => receipts.push(value),
    ),
    changed ? /Scheduler configuration changed/ : /original business failure/,
  );
  assert.equal(actions, 1);
  assert.equal(connections, 2);
  if (changed) assert(state.every((row) => row.active === false));
  else {
    assert.deepEqual(state, original);
    assert.equal(receipts.at(-1).cleanupConnectionReplaced, true);
  }
}

const catalog = {
  geography_catalog_versions: [
    {
      id: "fictional-test-v1",
      source_description: "Fictional acceptance fixtures; not real geography",
      active: false,
      created_at: "retained",
    },
  ],
  geography_localities: [
    {
      id: fictional.city,
      catalog_version: "fictional-test-v1",
      display_name: "Fictional Cedar Locality",
      governorate: "beirut",
      city_slug: "fictional-cedar",
      active: true,
    },
    {
      id: fictional.otherCity,
      catalog_version: "fictional-test-v1",
      display_name: "Fictional Amber Locality",
      governorate: "beirut",
      city_slug: "fictional-amber",
      active: true,
    },
  ],
  geography_neighborhoods: [
    {
      id: fictional.neighborhood,
      locality_id: fictional.city,
      catalog_version: "fictional-test-v1",
      display_name: "Fictional Test Quarter",
      active: true,
    },
    {
      id: fictional.inactive,
      locality_id: fictional.city,
      catalog_version: "fictional-test-v1",
      display_name: "Fictional Inactive Quarter",
      active: false,
    },
  ],
};
for (const changed of [false, true]) {
  const rows = structuredClone(catalog),
    mutations = [];
  if (changed) rows.geography_neighborhoods[0].active = false;
  const connect = async () => ({
    async query(sql) {
      if (sql.startsWith("select *"))
        return { rows: structuredClone(rows[/public\.(\w+)/.exec(sql)[1]]) };
      if (!/^(begin|commit|rollback)$/.test(sql)) mutations.push(sql);
      return { rows: [] };
    },
    async end() {},
  });
  if (changed) {
    await assert.rejects(
      installFictionalCatalog(connect, { reuse: true }),
      /exact existing fictional neighborhoods/,
    );
    assert.deepEqual(mutations, []);
  } else {
    await installFictionalCatalog(connect, { reuse: true });
    assert.deepEqual(mutations, [
      "update public.geography_catalog_versions set active=true where id='fictional-test-v1'",
    ]);
    assert.deepEqual(rows, catalog);
  }
}
const hidden = {
  status: 404,
  html: '<meta name="robots" content="noindex"/><h1>Page not found</h1>',
  denial: {
    status: 404,
    data: { code: "PT404", message: "unavailable", details: null, hint: null },
  },
  privateValues: ["fictional-private-id"],
};
assertUnpublishedBookingSurface(hidden);
for (const html of [
  "",
  hidden.html.replace("noindex", "index"),
  hidden.html + "<form></form>",
  hidden.html + "fictional-private-id",
])
  assert.throws(() => assertUnpublishedBookingSurface({ ...hidden, html }));
for (const status of [200, 302, 500])
  assert.throws(() => assertUnpublishedBookingSurface({ ...hidden, status }));
assert.throws(() =>
  assertUnpublishedBookingSurface({
    ...hidden,
    denial: { ...hidden.denial, status: 200 },
  }),
);
assert.throws(() =>
  assertUnpublishedBookingSurface({
    ...hidden,
    denial: {
      ...hidden.denial,
      data: { ...hidden.denial.data, code: "PGRST202" },
    },
  }),
);

const temporaryRoot = path.resolve(os.tmpdir());
const copyProbe = await fs.mkdtemp(
  path.join(temporaryRoot, "maw3ady-build-filter-"),
);
assert(copyProbe.startsWith(temporaryRoot + path.sep));
try {
  const source = path.join(copyProbe, "source"),
    destination = path.join(copyProbe, "destination");
  await fs.mkdir(path.join(source, "cache"), { recursive: true });
  await fs.mkdir(path.join(source, "server"));
  await fs.writeFile(path.join(source, "cache", "fixture.pack"), "disposable");
  await fs.writeFile(path.join(source, "server", "fixture.js"), "runtime");
  await fs.writeFile(path.join(source, "trace"), "diagnostic");
  assert.equal(
    includeRuntimeBuildEntry(
      source,
      path.toNamespacedPath(path.join(source, "cache")),
    ),
    false,
  );
  assert.throws(
    () => includeRuntimeBuildEntry(source, path.dirname(source)),
    /escaped/,
  );
  await fs.cp(source, destination, {
    recursive: true,
    filter: (entry) => includeRuntimeBuildEntry(source, entry),
  });
  assert.deepEqual(await fs.readdir(destination), ["server"]);
  assert.equal(
    await fs.readFile(path.join(destination, "server", "fixture.js"), "utf8"),
    "runtime",
  );
} finally {
  assert(path.resolve(copyProbe).startsWith(temporaryRoot + path.sep));
  await fs.rm(copyProbe, { recursive: true, force: true });
}
console.log(
  "scheduler failure recovery and exact fixture reuse boundaries passed",
);
