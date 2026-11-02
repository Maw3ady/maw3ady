import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { adminFixture } from "../admin/acceptance.mjs";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { approvedServiceShop, sampleService, ok } from "../services/api.mjs";
import { modules } from "./modules.mjs";
import { week, A, B } from "./vectors.mjs";
export { claims } from "../owner-staff/api.mjs";

export async function fixture(f, action) {
  await f.db.query("begin");
  try {
    await f.db.query(
      "grant maw3ady_service_command,maw3ady_staff_command,maw3ady_hours_command,maw3ady_staff_schedule_command,maw3ady_preview_read to postgres with inherit true,set true",
    );
    const result = await action(f.db);
    await f.db.query(
      "revoke maw3ady_service_command,maw3ady_staff_command,maw3ady_hours_command,maw3ady_staff_schedule_command,maw3ady_preview_read from postgres",
    );
    await f.db.query("commit");
    return result;
  } catch (e) {
    await f.db.query("rollback");
    throw e;
  }
}
export async function refresh(f, actor) {
  const claim = JSON.parse(
    Buffer.from(actor.session.access_token.split(".")[1], "base64url"),
  );
  if (claim.exp * 1000 < Date.now() + 30000)
    actor.session = await f.login(actor);
}
export async function entitlementFixture(f, c, mode) {
  const saved = (
    await f.db.query(
      "select s.created_at::text created_at,to_jsonb(u) subscription from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
      [c.shop.id],
    )
  ).rows[0];
  assert(saved);
  const history = (
    await f.db.query(
      "select to_jsonb(h) value from public.subscription_history h where shop_id=$1 order by id",
      [c.shop.id],
    )
  ).rows.map((r) => r.value);
  await f.db.query("begin");
  try {
    if (mode === "expired") {
      await f.db.query(
        "update public.shops set created_at=clock_timestamp()-interval '721 hours' where id=$1",
        [c.shop.id],
      );
      await f.db.query(
        "update public.subscriptions u set trial_started_at=s.created_at,trial_ends_at=s.created_at+interval '720 hours' from public.shops s where s.id=u.shop_id and s.id=$1",
        [c.shop.id],
      );
      assert.equal(
        (
          await f.db.query(
            "select trial_ends_at<clock_timestamp() expired from public.subscriptions where shop_id=$1",
            [c.shop.id],
          )
        ).rows[0].expired,
        true,
      );
    } else if (mode === "missing") {
      await f.db.query(
        "delete from public.subscription_history where shop_id=$1",
        [c.shop.id],
      );
      await f.db.query("delete from public.subscriptions where shop_id=$1", [
        c.shop.id,
      ]);
    } else
      await f.db.query(
        "update public.subscriptions set trial_started_at=trial_started_at+interval '1 minute',trial_ends_at=trial_ends_at+interval '1 minute' where shop_id=$1",
        [c.shop.id],
      );
    await f.db.query("commit");
  } catch (error) {
    await f.db.query("rollback");
    throw error;
  }
  return async () => {
    await f.db.query("begin");
    try {
      await f.db.query("update public.shops set created_at=$2 where id=$1", [
        c.shop.id,
        saved.created_at,
      ]);
      if (mode === "missing") {
        await f.db.query(
          "insert into public.subscriptions select * from jsonb_populate_record(null::public.subscriptions,$1::jsonb)",
          [JSON.stringify(saved.subscription)],
        );
        for (const row of history)
          await f.db.query(
            "insert into public.subscription_history select * from jsonb_populate_record(null::public.subscription_history,$1::jsonb)",
            [JSON.stringify(row)],
          );
      } else
        await f.db.query(
          "update public.subscriptions set trial_started_at=$2,trial_ends_at=$3 where shop_id=$1",
          [
            c.shop.id,
            saved.subscription.trial_started_at,
            saved.subscription.trial_ends_at,
          ],
        );
      await f.db.query("commit");
    } catch (error) {
      await f.db.query("rollback");
      throw error;
    }
    assert.deepEqual(
      (
        await f.db.query(
          "select s.created_at::text created_at,to_jsonb(u) subscription from public.shops s join public.subscriptions u on u.shop_id=s.id where s.id=$1",
          [c.shop.id],
        )
      ).rows[0],
      saved,
    );
    assert.deepEqual(
      (
        await f.db.query(
          "select to_jsonb(h) value from public.subscription_history h where shop_id=$1 order by id",
          [c.shop.id],
        )
      ).rows.map((r) => r.value),
      history,
    );
  };
}
export async function makeContext(f, reviewer, owner) {
  await refresh(f, owner);
  const shop = await approvedServiceShop(f, reviewer, owner);
  const service = ok(
    await f.rpc(owner.session, "create_owner_service", {
      request_id: randomUUID(),
      shop_id: shop.id,
      fields: sampleService({ buffer_minutes: 15 }),
    }),
    "create preview service",
  ).service_id;
  ok(
    await f.rpc(owner.session, "change_owner_service", {
      request_id: randomUUID(),
      shop_id: shop.id,
      service_id: service,
      expected_version: 1,
      change: { operation: "set_active", is_active: true },
    }),
    "activate preview service",
  );
  const staff = [];
  for (const [name, order] of [
    ["Fictional A", 0],
    ["Fictional B", 1],
  ]) {
    const id = ok(
      await f.rpc(owner.session, "create_owner_staff", {
        request_id: randomUUID(),
        shop_id: shop.id,
        fields: { name, display_order: order },
        service_ids: [service],
      }),
      "create preview staff",
    ).staff_id;
    ok(
      await f.rpc(owner.session, "change_owner_staff", {
        request_id: randomUUID(),
        shop_id: shop.id,
        staff_id: id,
        expected_version: 1,
        change: { operation: "set_active", is_active: true },
      }),
      "activate preview staff",
    );
    staff.push(id);
  }
  return { owner, shop, service, staff, ids: { [A]: staff[0], [B]: staff[1] } };
}
export async function setup(options) {
  const f = await adminFixture(options);
  f.previewOptions = options;
  try {
    const reviewer = await reviewActor(f),
      owner = await f.account();
    return {
      f,
      reviewer,
      owner,
      context: await makeContext(f, reviewer, owner),
      ...(await modules()),
    };
  } catch (error) {
    await diagnostic(options, "setup", "genuine fixture setup", [], f, error);
    await f.db.end();
    options.assertCleanDiagnostics(f.secrets);
    throw error;
  }
}
export async function install(f, c, v) {
  await fixture(f, async (db) => {
    await db.query(
      "update public.services set duration_minutes=$2,buffer_minutes=$3,is_active=true,deleted_at=null,deleted_by=null where id=$1 and shop_id=$4",
      [c.service, v.d, v.b, c.shop.id],
    );
    await db.query(
      "delete from public.staff_services where shop_id=$1 and staff_id=any($2)",
      [c.shop.id, c.staff],
    );
    await db.query("delete from public.shop_closures where shop_id=$1", [
      c.shop.id,
    ]);
    await db.query("delete from public.staff_time_off where shop_id=$1", [
      c.shop.id,
    ]);
    await db.query(
      "insert into public.shop_weekly_hours(shop_id,version,timezone,days,updated_by,updated_at) values($1,1,'Asia/Beirut',$2,$3,clock_timestamp()) on conflict(shop_id) do update set days=excluded.days",
      [c.shop.id, JSON.stringify(week(v.shop)), c.owner.id],
    );
    for (const p of v.people) {
      const id = c.ids[p.staff_id];
      assert(id);
      await db.query(
        "insert into public.staff_services(shop_id,staff_id,service_id) values($1,$2,$3)",
        [c.shop.id, id, c.service],
      );
      await db.query(
        "update public.staff set is_active=true,archived_at=null,archived_by=null,display_order=$2 where id=$1",
        [id, p.display_order],
      );
      await db.query(
        "insert into public.staff_weekly_hours(shop_id,staff_id,version,timezone,days,updated_by,updated_at) values($1,$2,1,'Asia/Beirut',$3,$4,clock_timestamp()) on conflict(staff_id) do update set days=excluded.days",
        [c.shop.id, id, JSON.stringify(p.days), c.owner.id],
      );
      for (const period of p.time_off) await insertPeriod(db, c, period, id);
    }
    for (const period of v.closures ?? []) await insertPeriod(db, c, period);
  });
}
export async function insertPeriod(db, c, p, staff = null) {
  const cols = staff ? "staff_id," : "",
    value = staff ? "$5," : "";
  return db.query(
    `insert into public.${staff ? "staff_time_off" : "shop_closures"}
    (id,shop_id,${cols}version,timezone,fields,starts_at,ends_at,resolution_version,resolved_start_offset,resolved_end_offset,created_by,updated_by,created_at,updated_at)
    values(gen_random_uuid(),$1,${value}1,'Asia/Beirut',jsonb_build_object('kind','timed','start_local',to_char($2::timestamptz at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI'),
      'start_offset',maw3ady_private.hours_offset($2),'end_local',to_char($3::timestamptz at time zone 'Asia/Beirut','YYYY-MM-DD"T"HH24:MI'),'end_offset',maw3ady_private.hours_offset($3),'reason','PRIVATE_PREVIEW_REASON'),
    $2,$3,1,maw3ady_private.hours_offset($2),maw3ady_private.hours_offset($3),$4,$4,clock_timestamp(),clock_timestamp()) returning id`,
    [c.shop.id, p.starts_at, p.ends_at, c.owner.id, ...(staff ? [staff] : [])],
  );
}
export function input(c, date, staff_id = null) {
  return {
    shop_id: c.shop.id,
    service_id: c.service,
    staff_id,
    local_date: date,
  };
}
export async function rpc(f, actor, query, proof) {
  const options = f.previewOptions;
  const response = await fetch(
    options.apiUrl + "/rest/v1/rpc/owner_schedule_fit",
    {
      method: "POST",
      headers: {
        apikey: options.anonKey,
        ...(actor
          ? { Authorization: "Bearer " + actor.session.access_token }
          : {}),
        "Content-Type": "application/json",
        "X-Maw3ady-Calendar":
          proof ??
          (await (await modules()).cal.calendarProof(query.local_date)),
      },
      body: typeof query === "string" ? query : JSON.stringify(query),
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    },
  );
  const data = await response.json();
  if ((actor && data?.error?.code) || response.ok)
    assert(response.headers.get("cache-control")?.includes("no-store"));
  return { status: response.status, data };
}
export async function http(options, actor, query, extra = {}) {
  const csrf = randomBytes(32).toString("hex");
  const cookie = actor
    ? `maw3ady-session=base64-${Buffer.from(JSON.stringify(actor.session)).toString("base64url")}; maw3ady-csrf=${csrf}`
    : `maw3ady-csrf=${csrf}`;
  const response = await fetch(options.appUrl + "/api/owner/schedule-fit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: options.appUrl,
      Cookie: cookie,
      "X-CSRF-Token": csrf,
      ...extra.headers,
    },
    body: extra.body ?? JSON.stringify(query),
    signal: AbortSignal.timeout(35000),
    redirect: "error",
  });
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error(`Preview response is not JSON: HTTP ${response.status}`);
  }
  assert(
    response.headers.get("cache-control")?.includes("private") &&
      response.headers.get("cache-control")?.includes("no-store"),
  );
  assert.equal(response.headers.get("etag"), null);
  assert(!text.includes("PRIVATE_PREVIEW_REASON"));
  return {
    status: response.status,
    data,
    proof: response.headers.get("X-Maw3ady-Calendar"),
  };
}
export function assertError(response, status, code, route = false) {
  assert.equal(
    response.status,
    status,
    `expected ${code}, got HTTP ${response.status}/${response.data?.message ?? response.data?.error?.code}`,
  );
  if (route) assert.deepEqual(response.data, { error: { code } });
  else assert.deepEqual(response.data, { error: { code } });
}
export async function persisted(f, shop) {
  const result = {};
  const tables = (
    await f.db.query(
      "select schemaname,tablename from pg_tables where schemaname in ('public','maw3ady_private') and exists(select 1 from information_schema.columns c where c.table_schema=schemaname and c.table_name=tablename and c.column_name='shop_id') order by schemaname,tablename",
    )
  ).rows;
  for (const t of tables)
    result[`${t.schemaname}.${t.tablename}`] = (
      await f.db.query(
        `select to_jsonb(t) v from ${t.schemaname}.${t.tablename} t where shop_id=$1 order by to_jsonb(t)::text`,
        [shop],
      )
    ).rows;
  result.audit = (
    await f.db.query(
      "select to_jsonb(t) v from public.audit_log t where entity_id=$1 order by to_jsonb(t)::text",
      [shop],
    )
  ).rows;
  return result;
}
export async function diagnostic(options, name, stage, checks, f, error) {
  // Fixed labels and sanitized codes only; never provider bodies or reason data.
  await fs.writeFile(
    path.join(options.artifactDir, `availability-${name}-first-failure.json`),
    JSON.stringify(
      {
        at: new Date().toISOString(),
        stage,
        completed: checks,
        error: {
          name: error.name,
          code: error.code,
          message: f.secrets
            .filter(Boolean)
            .reduce(
              (text, secret) => text.replaceAll(secret, "[redacted]"),
              String(error.message),
            )
            .replaceAll("PRIVATE_PREVIEW_REASON", "[redacted]")
            .slice(0, 1500),
        },
        events: f.events.slice(-15),
      },
      null,
      2,
    ),
  );
}
