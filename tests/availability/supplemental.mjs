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
  diagnostic,
  claims,
  refresh,
} from "./fixtures.mjs";
import { vectors, expectedCandidates } from "./vectors.mjs";
import { liveCalendarFromDatabase } from "./live-calendar.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { ok } from "../services/api.mjs";

export async function run(options) {
  const { f, reviewer, owner, context: c, policy } = await setup(options);
  const checks = [];
  let live, vector;
  let stage = "confirmation-only OTP";
  const check = (name) => {
    checks.push(name);
    console.log("Availability supplement: " + name);
  };
  const exact = async (actor, context, expected) => {
    for (const [name, result] of [
      ["Data API", await rpc(f, actor, input(context, vector.date))],
      [
        "first-party HTTP",
        await http(options, actor, input(context, vector.date)),
      ],
    ]) {
      const value = policy.previewSchema.parse(ok(result, name));
      assert.deepEqual(value.candidates, expected, name);
      assert.equal(value.complete, true);
      assert.deepEqual(
        value.staff.map((s) => s.staff_id),
        context.staff.filter((id) =>
          expected.some((r) => r.qualifying_staff_ids.includes(id)),
        ),
      );
    }
  };
  const expected = (context) =>
    expectedCandidates(vector).map((row) => ({
      ...row,
      qualifying_staff_ids: row.qualifying_staff_ids.map(
        (id) => context.ids[id],
      ),
    }));
  try {
    live = await liveCalendarFromDatabase(f.db);
    vector = live.vector(vectors[0]);
    stage = "view exposure catalog";
    const views = (
      await f.db.query(
        "select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('v','m') order by c.relname",
      )
    ).rows;
    assert.deepEqual(
      views,
      [],
      "No application view or materialized view can expose private schedules",
    );
    check(
      "public application schema has no view or materialized view exposure path",
    );
    stage = "confirmation-only OTP";
    const otpOwner = {
      email: `fictional-preview-${randomUUID()}@example.test`,
      password: `Fixture!9${randomUUID()}`,
    };
    f.secrets.push(otpOwner.password);
    otpOwner.id = ok(
      await f.request("/auth/v1/signup", { body: otpOwner }),
      "confirmation signup",
    ).id;
    const confirmation = f.remember(
      ok(
        await f.request("/auth/v1/verify", {
          body: {
            type: "signup",
            email: otpOwner.email,
            token: await f.mailCode(otpOwner),
          },
        }),
        "provider confirmation session",
      ),
    );
    const confirmationClaims = claims(confirmation);
    assert(!confirmationClaims.amr.some((a) => a.method === "password"));
    otpOwner.session = await f.login(otpOwner);
    const otpContext = await makeContext(f, reviewer, otpOwner);
    await install(f, otpContext, vector);
    await exact(otpOwner, otpContext, expected(otpContext));
    const confirmationOwner = { session: confirmation };
    assert.deepEqual(
      (
        await f.db.query(
          "select exists(select 1 from auth.sessions where id=$1 and user_id=$2 and (not_after is null or not_after>clock_timestamp())) live,to_timestamp($3)>clock_timestamp()+interval '15 seconds' fresh",
          [confirmationClaims.session_id, otpOwner.id, confirmationClaims.exp],
        )
      ).rows[0],
      { live: true, fresh: true },
      "OTP refusal is not explained by expiry or a missing session",
    );
    assertError(
      await rpc(f, confirmationOwner, input(otpContext, vector.date)),
      401,
      "authentication_required",
    );
    assertError(
      await http(options, confirmationOwner, input(otpContext, vector.date)),
      401,
      "authentication_required",
      true,
    );
    check(
      "genuine signup-confirmation OTP session denies both preview boundaries; separate password session succeeds",
    );

    stage = "ordinary AAL2 owner";
    const aal2 = await reviewActor(f, null);
    const context = await makeContext(f, reviewer, aal2);
    await install(f, context, vector);
    assert.equal(claims(aal2.session).aal, "aal2");
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from public.admin_users where user_id=$1",
          [aal2.id],
        )
      ).rows[0].n,
      0,
    );
    await exact(aal2, context, expected(context));
    check(
      "genuine TOTP AAL2 ordinary owner without administrator row receives exact E1 through both boundaries",
    );

    stage = "missing weekly rows";
    await refresh(f, owner);
    await install(f, c, vector);
    await exact(owner, c, expected(c));
    await fixture(f, (db) =>
      db.query("delete from public.shop_weekly_hours where shop_id=$1", [
        c.shop.id,
      ]),
    );
    await exact(owner, c, []);
    await install(f, c, vector);
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_weekly_hours where shop_id=$1 and staff_id=$2",
        [c.shop.id, c.staff[0]],
      ),
    );
    const onlyB = expected(c)
      .filter(
        (r) =>
          r.starts_at === live.instant("2026-11-02T09:00:00.000Z") ||
          r.starts_at === live.instant("2026-11-02T09:15:00.000Z"),
      )
      .map((r) => ({ ...r, qualifying_staff_ids: [c.staff[1]] }));
    assert.equal(onlyB.length, 2);
    await exact(owner, c, onlyB);
    await fixture(f, (db) =>
      db.query(
        "delete from public.staff_weekly_hours where shop_id=$1 and staff_id=$2",
        [c.shop.id, c.staff[1]],
      ),
    );
    await exact(owner, c, []);
    await install(f, c, vector);
    await exact(owner, c, expected(c));
    check(
      "missing shop week, one missing staff week, and both missing staff weeks use empty fallback independently; restored E1 exact",
    );
    return { checks, liveCalendar: live.evidence };
  } catch (error) {
    await diagnostic(options, "supplemental", stage, checks, f, error);
    throw error;
  } finally {
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    f.secrets.length = 0;
  }
}
