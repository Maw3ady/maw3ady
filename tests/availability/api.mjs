import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  setup,
  makeContext,
  install,
  fixture,
  input,
  rpc,
  http,
  assertError,
  refresh,
  persisted,
  diagnostic,
  claims,
  entitlementFixture,
} from "./fixtures.mjs";
import { vectors, expectedCandidates } from "./vectors.mjs";
import { liveCalendarFromDatabase } from "./live-calendar.mjs";
import { ok } from "../services/api.mjs";

export async function run(options) {
  const pending = [];
  const { f, reviewer, owner, context: c, cal, policy } = await setup(options),
    checks = [];
  let stage = "vectors";
  const check = (s) => {
    stage = s;
    checks.push(s);
    console.log("Availability API: " + s);
  };
  const bothDenied = async (actor, query, status, code) => {
    assertError(await rpc(f, actor, query), status, code);
    assertError(await http(options, actor, query), status, code, true);
  };
  try {
    const live = await liveCalendarFromDatabase(f.db);
    for (const v of vectors
      .filter((v) => v.date.startsWith("2026-11-"))
      .map(live.vector)) {
      await refresh(f, owner);
      await install(f, c, v);
      const expected = expectedCandidates(v).map((x) => ({
        ...x,
        qualifying_staff_ids: x.qualifying_staff_ids.map((id) => c.ids[id]),
      }));
      for (const boundary of ["database", "http"]) {
        const r =
          boundary === "database"
            ? await rpc(f, owner, input(c, v.date))
            : await http(options, owner, input(c, v.date));
        const result = policy.previewSchema.parse(
          ok(r, v.name + " " + boundary),
        );
        assert.deepEqual(result.candidates, expected, v.name + " " + boundary);
        if (boundary === "http")
          assert.equal(r.proof, await cal.calendarProof(v.date));
      }
      check(v.name + ": genuine Data API + first-party HTTP literal result");
    }
    const v = live.vector(vectors[0]),
      query = input(c, v.date);
    await install(f, c, v);
    const before = await persisted(f, c.shop.id);
    const first = ok(await rpc(f, owner, query), "nonreservation first"),
      second = ok(await rpc(f, owner, query), "nonreservation second");
    assert.deepEqual(first.candidates, second.candidates);
    assert.deepEqual(await persisted(f, c.shop.id), before);
    check(
      "repeated previews return same times without application row/version/history/receipt/audit changes",
    );
    for (const mutation of [
      (q) => {
        delete q.staff_id;
      },
      (q) => {
        q.addon_ids = [];
      },
      (q) => {
        q.resources = [];
      },
      (q) => {
        q.cursor = null;
      },
      (q) => {
        q.page_size = 1;
      },
      (q) => {
        q.now = new Date().toISOString();
      },
      (q) => {
        q.shop_id = " " + q.shop_id;
      },
      (q) => {
        q.service_id = q.service_id.toUpperCase();
      },
      (q) => {
        q.local_date = "2026-02-30";
      },
      (q) => {
        q.staff_id = 4;
      },
    ]) {
      const bad = { ...query };
      mutation(bad);
      const proof = await cal.calendarProof(query.local_date);
      assertError(await rpc(f, owner, bad, proof), 400, "invalid_request");
      assertError(
        await http(options, owner, bad),
        400,
        "invalid_request",
        true,
      );
    }
    const body = JSON.stringify(query);
    assert(Buffer.byteLength(body) < 1024);
    ok(
      await rpc(
        f,
        owner,
        body + " ".repeat(1024 - Buffer.byteLength(body)),
        await cal.calendarProof(query.local_date),
      ),
      "Data API raw 1024 bytes exact",
    );
    assertError(
      await rpc(
        f,
        owner,
        body + " ".repeat(1025 - Buffer.byteLength(body)),
        await cal.calendarProof(query.local_date),
      ),
      413,
      "request_too_large",
    );
    ok(
      await http(options, owner, query, {
        body: body + " ".repeat(1024 - Buffer.byteLength(body)),
      }),
      "1024 bytes exact",
    );
    assertError(
      await http(options, owner, query, {
        body: body + " ".repeat(1025 - Buffer.byteLength(body)),
      }),
      413,
      "request_too_large",
      true,
    );
    for (const malformed of ["", "{", "null", "[]", "1"])
      assertError(
        await http(options, owner, query, { body: malformed }),
        400,
        "invalid_request",
        true,
      );
    assertError(
      await http(options, owner, query, {
        headers: { Origin: "https://foreign.invalid" },
      }),
      403,
      "preview_denied",
      true,
    );
    assertError(
      await http(options, owner, query, {
        headers: { "X-CSRF-Token": "0".repeat(64) },
      }),
      403,
      "preview_denied",
      true,
    );
    assertError(
      await rpc(f, owner, query, "0".repeat(64)),
      503,
      "timezone_unavailable",
    );
    check(
      "strict keys/types, 1024/1025-byte boundary, malformed input, origin/CSRF and conversion mismatch",
    );

    const secondShop = await makeContext(f, reviewer, owner),
      foreign = await f.account(),
      foreignShop = await makeContext(f, reviewer, foreign),
      customer = await f.account();
    for (const shop_id of [foreignShop.shop.id, randomUUID()])
      await bothDenied(owner, { ...query, shop_id }, 403, "preview_denied");
    for (const service_id of [
      secondShop.service,
      foreignShop.service,
      randomUUID(),
    ])
      await bothDenied(
        owner,
        { ...query, service_id },
        404,
        "selection_unavailable",
      );
    for (const staff_id of [
      secondShop.staff[0],
      foreignShop.staff[0],
      randomUUID(),
    ])
      await bothDenied(
        owner,
        { ...query, staff_id },
        404,
        "selection_unavailable",
      );
    for (const actor of [foreign, customer, reviewer])
      await bothDenied(actor, query, 403, "preview_denied");
    assertError(
      await http(options, null, query),
      401,
      "authentication_required",
      true,
    );
    const anonymous = await rpc(f, null, query);
    assert([401, 403].includes(anonymous.status));
    assert(!anonymous.data.candidates);
    for (const [field, value] of [
      ["role", "manager"],
      ["role", "staff"],
      ["is_active", false],
      ["accepted_at", null],
    ]) {
      const original = (
        await f.db.query(
          `select ${field} v from public.shop_members where shop_id=$1 and user_id=$2`,
          [c.shop.id, owner.id],
        )
      ).rows[0].v;
      try {
        await f.db.query(
          `update public.shop_members set ${field}=$3 where shop_id=$1 and user_id=$2`,
          [c.shop.id, owner.id, value],
        );
        await bothDenied(owner, query, 403, "preview_denied");
      } finally {
        await f.db.query(
          `update public.shop_members set ${field}=$3 where shop_id=$1 and user_id=$2`,
          [c.shop.id, owner.id, original],
        );
      }
    }
    check(
      "genuine tenant/dual-shop/foreign-ID/anonymous/customer/manager/staff/admin-only/inactive/unaccepted denials",
    );

    const shopBefore = (
      await f.db.query(
        "select status,deleted_at::text,approved_at::text,approved_by from public.shops where id=$1",
        [c.shop.id],
      )
    ).rows[0];
    for (const change of [
      { status: "pending" },
      { status: "rejected" },
      { status: "suspended" },
      { deleted_at: new Date() },
      { approved_at: new Date("2026-01-01T00:00:00Z") },
    ]) {
      try {
        const [key, value] = Object.entries(change)[0];
        await f.db.query(`update public.shops set ${key}=$2 where id=$1`, [
          c.shop.id,
          value,
        ]);
        await bothDenied(owner, query, 403, "preview_denied");
      } finally {
        await f.db.query(
          "update public.shops set status=$2,deleted_at=$3,approved_at=$4,approved_by=$5 where id=$1",
          [
            c.shop.id,
            shopBefore.status,
            shopBefore.deleted_at,
            shopBefore.approved_at,
            shopBefore.approved_by,
          ],
        );
      }
    }
    check(
      "pending/rejected/suspended/deleted/inconsistent-approval shop denials",
    );

    for (const [table, key, value] of [
      ["services", "is_active", false],
      ["staff", "is_active", false],
    ]) {
      const id = table === "services" ? c.service : c.staff[0];
      try {
        await f.db.query(`update public.${table} set ${key}=$2 where id=$1`, [
          id,
          value,
        ]);
        await bothDenied(
          owner,
          { ...query, staff_id: c.staff[0] },
          404,
          "selection_unavailable",
        );
      } finally {
        await f.db.query(`update public.${table} set ${key}=true where id=$1`, [
          id,
        ]);
      }
      ok(
        await rpc(f, owner, query),
        "reactivation restores current eligibility",
      );
    }
    for (const table of ["services", "staff"]) {
      const id = table === "services" ? c.service : c.staff[0],
        field = table === "services" ? "deleted" : "archived";
      try {
        await f.db.query(
          `update public.${table} set is_active=false,${field}_at=clock_timestamp(),${field}_by=$2 where id=$1`,
          [id, owner.id],
        );
        await bothDenied(
          owner,
          { ...query, staff_id: c.staff[0] },
          404,
          "selection_unavailable",
        );
      } finally {
        await f.db.query(
          `update public.${table} set is_active=true,${field}_at=null,${field}_by=null where id=$1`,
          [id],
        );
      }
    }
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_services where shop_id=$1 and staff_id=$2 and service_id=$3",
        [c.shop.id, c.staff[0], c.service],
      ),
    );
    await bothDenied(
      owner,
      { ...query, staff_id: c.staff[0] },
      404,
      "selection_unavailable",
    );
    await install(f, c, v);
    check(
      "service/staff inactive/archive, assignment removal and reactivation reflect current state",
    );

    await refresh(f, owner);
    const claim = claims(owner.session),
      original = (
        await f.db.query(
          "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
          [owner.id, claim.session_id],
        )
      ).rows[0];
    const bearer = owner.session.access_token;
    try {
      await f.db.query(
        "update auth.users set email_confirmed_at=null where id=$1 and email=$2",
        [owner.id, owner.email],
      );
      await bothDenied(owner, query, 401, "authentication_required");
    } finally {
      await f.db.query(
        "update auth.users set email_confirmed_at=$2 where id=$1 and email=$3",
        [owner.id, original.confirmed, owner.email],
      );
    }
    try {
      await f.db.query(
        "update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1 and user_id=$2",
        [claim.session_id, owner.id],
      );
      await bothDenied(owner, query, 401, "authentication_required");
    } finally {
      await f.db.query(
        "update auth.sessions set not_after=$3 where id=$1 and user_id=$2",
        [claim.session_id, owner.id, original.not_after],
      );
    }
    assert.equal(owner.session.access_token, bearer);
    assert.deepEqual(
      (
        await f.db.query(
          "select u.email,u.email_confirmed_at::text confirmed,s.not_after::text not_after from auth.users u join auth.sessions s on s.user_id=u.id where u.id=$1 and s.id=$2",
          [owner.id, claim.session_id],
        )
      ).rows[0],
      original,
    );
    try {
      await options.providerUser(owner, "ban");
      await bothDenied(owner, query, 401, "authentication_required");
    } finally {
      await options.providerUser(owner, "unban");
      owner.session = await f.login(owner);
    }
    if (!options.hostedTarget) {
      const recovery = await f.request("/auth/v1/recover", {
        body: { email: owner.email },
      });
      assert.equal(recovery.status, 200);
      const recovered = f.remember(
        ok(
          await f.request("/auth/v1/verify", {
            body: {
              type: "recovery",
              email: owner.email,
              token: await f.mailCode(owner, "recovery"),
            },
          }),
          "genuine recovery",
        ),
      );
      await bothDenied(
        { ...owner, session: recovered },
        query,
        401,
        "authentication_required",
      );
    } else pending.push("OTP recovery denial requires email provider");
    const doomed = foreign;
    await options.providerUser(doomed, "soft_delete");
    await bothDenied(
      doomed,
      input(foreignShop, v.date),
      401,
      "authentication_required",
    );
    await f.request("/auth/v1/logout?scope=local", {
      method: "POST",
      token: owner.session.access_token,
    });
    await bothDenied(owner, query, 401, "authentication_required");
    owner.session = await f.login(owner);
    check(
      options.hostedTarget
        ? "unchanged-token email/not_after fixtures restored; provider ban/deletion and current-session revocation denied; OTP recovery pending"
        : "unchanged-token email/not_after fixtures restored; provider ban/deletion, OTP recovery and current-session revocation denied",
    );

    for (const mode of ["expired", "malformed", "missing"]) {
      await refresh(f, owner);
      const restore = await entitlementFixture(f, c, mode);
      try {
        const r = ok(
          await http(options, owner, query),
          "post-trial/unavailable read",
        );
        assert.deepEqual(r.candidates, first.candidates);
        const deniedWrite = await f.rpc(owner.session, "change_owner_service", {
          request_id: randomUUID(),
          shop_id: c.shop.id,
          service_id: c.service,
          expected_version: 2,
          change: { operation: "set_active", is_active: false },
        });
        assert.equal(deniedWrite.status, mode === "expired" ? 403 : 503);
        assert.equal(
          deniedWrite.data.message,
          mode === "expired" ? "trial_expired" : "entitlement_unavailable",
        );
      } finally {
        await restore();
      }
    }
    check(
      "expired/missing/malformed entitlement allows preview and leaves configuration writes denied",
    );
    for (const target of [
      "shop_weekly_hours?select=*",
      "staff_weekly_hours?select=days",
      "shop_closures?select=fields",
      "staff_time_off?select=fields",
      "staff?select=*,staff_weekly_hours(*)",
    ]) {
      const r = await f.request("/rest/v1/" + target, {
        token: owner.session.access_token,
      });
      assert([401, 403].includes(r.status));
      assert(!JSON.stringify(r.data).includes("PRIVATE_PREVIEW_REASON"));
    }
    for (const name of ["preview_fit", "preview_calendar", "preview_actor"])
      assert(
        [400, 403, 404].includes((await f.rpc(owner.session, name)).status),
      );
    check(
      "raw tables/columns/joins and private helpers remain closed; exact nested computed projection",
    );
    await refresh(f, owner);
    const fields = {
      kind: "timed",
      start_local: live.wall("2026-11-10T09:00"),
      end_local: live.wall("2026-11-10T10:00"),
      start_offset: live.offset,
      end_offset: live.offset,
      reason: "PRIVATE_PREVIEW_REASON",
    };
    ok(
      await f.rpc(owner.session, "create_owner_shop_closure", {
        request_id: randomUUID(),
        shop_id: c.shop.id,
        fields,
      }),
      "committed closure history fixture",
    );
    ok(
      await f.rpc(owner.session, "mutate_owner_staff_schedule", {
        input: {
          operation: "create_time_off",
          request_id: randomUUID(),
          shop_id: c.shop.id,
          staff_id: c.staff[0],
          fields,
        },
      }),
      "committed time-off history fixture",
    );
    const preserved = await persisted(f, c.shop.id);
    assert(
      Object.entries(preserved).some(
        ([key, rows]) =>
          key.includes("closure") && key.includes("history") && rows.length,
      ),
    );
    assert(
      Object.entries(preserved).some(
        ([key, rows]) =>
          key.includes("time_off") && key.includes("history") && rows.length,
      ),
    );
    assertError(
      await rpc(f, owner, query, "0".repeat(64)),
      503,
      "timezone_unavailable",
    );
    assert.deepEqual(await persisted(f, c.shop.id), preserved);
    const originalZone = (
      await f.db.query("select timezone from public.shops where id=$1", [
        c.shop.id,
      ])
    ).rows[0].timezone;
    try {
      await assert.rejects(
        f.db.query("update public.shops set timezone='Etc/UTC' where id=$1", [
          c.shop.id,
        ]),
        (error) => error.code === "23514",
      );
      assert.deepEqual(await persisted(f, c.shop.id), preserved);
    } finally {
      await f.db.query("update public.shops set timezone=$2 where id=$1", [
        c.shop.id,
        originalZone,
      ]);
    }
    check(
      "nonempty committed closure/time-off UTC/history/receipts/audit unchanged across mismatched proof; schema rejects unsupported zone",
    );
    return {
      pending,
      checks,
      events: f.events,
      liveCalendar: live.evidence,
      historicalCalendarCoverage:
        "All literal DST vectors remain in the separate SQL/pure suite; this live API run covers rebased ordinary vectors only",
      at: new Date().toISOString(),
    };
  } catch (e) {
    await diagnostic(options, "api", stage, checks, f, e);
    throw e;
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
