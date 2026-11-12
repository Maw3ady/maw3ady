import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { reviewActor } from "../shop-review/acceptance.mjs";
import { ok } from "../services/api.mjs";

function uploaded(response) {
  assert.equal(response.status, 200, "genuine receipt upload succeeds");
  assert.equal(response.data.status, "success");
  return response.data.receipt;
}

async function receiptState(db, appointment) {
  return (
    await db.query(
      `select a.version,a.status,t.version attempt_version,t.current_receipt_id,
        (select count(*)::int from public.appointment_history h
          where h.appointment_id=a.id and h.operation='receipt_uploaded') receipt_history,
        (select count(*)::int from maw3ady_private.booking_notification_intents i
          join public.appointment_history h on h.id=i.event_id
          where h.appointment_id=a.id and h.operation='receipt_uploaded') receipt_intents,
        (select count(*)::int from maw3ady_private.booking_receipt_assets r
          where r.appointment_id=a.id) assets,
        (select count(*)::int from maw3ady_private.booking_receipt_assets r
          where r.appointment_id=a.id and r.state='reserved') reserved_assets
       from public.appointments a
       join public.deposit_obligations d on d.appointment_id=a.id
       join public.deposit_attempts t on t.id=d.current_attempt_id where a.id=$1`,
      [appointment],
    )
  ).rows[0];
}

// HTTP requests use genuine same-uploader sessions and independent PostgREST
// connections. The gate owns only a row lock, never a fabricated application
// mutation. Descendants matter: a distinct request waits on the first request's
// customer guard, while an exact replay waits on its request-key guard.
export async function checkConcurrentReplacement({ options, f, h, g, files }) {
  const customer = await f.account();
  await h.profile(customer);
  const appointment = await h.create(customer, g, 11);
  const initialInput = await h.input(customer, appointment.appointment_id);
  const original = uploaded(await h.upload(customer, initialInput, files[0]));
  const before = await receiptState(f.db, appointment.appointment_id);
  assert.equal(before.current_receipt_id, original.asset_id);
  assert.equal(before.assets, 1);
  assert.equal(before.reserved_assets, 0);
  const first = await h.input(customer, appointment.appointment_id);
  const competing = { ...first, request_id: randomUUID() };
  const gate = await options.connect();
  const requests = [];
  let observed = [];
  try {
    await gate.query("begin");
    await gate.query("set local statement_timeout='5s'");
    await gate.query("select id from public.shops where id=$1 for update", [
      g.context.shop.id,
    ]);
    const gatePid = (await gate.query("select pg_backend_pid() pid")).rows[0]
      .pid;
    const deadline = Date.now() + 3500;
    async function barrier(count) {
      while (Date.now() < deadline) {
        const rows = (
          await f.db.query(
            `with recursive waiting as materialized (
               select pid,pg_blocking_pids(pid) blockers,
                 position('booking_receipt_reserve' in query)>0 receipt_request
               from pg_stat_activity where wait_event_type='Lock'
             ), chain as (
               select pid,blockers,receipt_request,1 depth,array[$1::integer,pid] path
               from waiting where $1=any(blockers)
               union all
               select w.pid,w.blockers,w.receipt_request,c.depth+1,c.path||w.pid
               from waiting w join chain c on c.pid=any(w.blockers)
               where c.depth<6 and not(w.pid=any(c.path))
             ) select pid,min(depth)::int depth from chain
               where receipt_request group by pid order by pid`,
            [gatePid],
          )
        ).rows;
        if (rows.length >= count) return rows;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      throw Error(
        "Concurrent receipt requests did not reach independent SQL lock barriers",
      );
    }
    // Observe the first reservation holding its customer guard before launching
    // the distinct replacement and simultaneous exact replay. None can complete
    // until the same shop row gate is released.
    requests.push(h.reserve(customer, first, files[1]));
    await barrier(1);
    requests.push(h.reserve(customer, competing, files[2]));
    requests.push(h.reserve(customer, first, files[1]));
    observed = await barrier(3);
    assert.equal(new Set(observed.map((row) => row.pid)).size, 3);
    assert(
      observed.some((row) => row.depth >= 2),
      "customer/request advisory wait chain observed",
    );
    assert.deepEqual(
      await receiptState(f.db, appointment.appointment_id),
      before,
    );
    await gate.query("commit");
    const [reserved, rejected, replayed] = await Promise.all(requests);
    const asset = ok(reserved, "winning concurrent replacement reservation");
    assert.equal(asset.state, "reserved");
    assert.equal(asset.replayed, false);
    assert.deepEqual(ok(replayed, "simultaneous exact reservation replay"), {
      ...asset,
      replayed: true,
    });
    h.denied(rejected, 409, "upload_in_progress");
    assert.deepEqual(await receiptState(f.db, appointment.appointment_id), {
      ...before,
      assets: before.assets + 1,
      reserved_assets: 1,
    });
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.booking_receipt_assets where uploader_user_id=$1 and request_id=$2",
          [customer.id, competing.request_id],
        )
      ).rows[0].n,
      0,
      "losing request has no reservation or quota effect",
    );
    const final = uploaded(await h.upload(customer, first, files[1]));
    assert.equal(final.asset_id, asset.asset_id);
    assert.equal(final.replayed, false);
    const after = await receiptState(f.db, appointment.appointment_id);
    assert.deepEqual(after, {
      ...before,
      version: before.version + 1,
      attempt_version: before.attempt_version + 1,
      current_receipt_id: asset.asset_id,
      receipt_history: before.receipt_history + 1,
      receipt_intents: before.receipt_intents + 2,
      assets: before.assets + 1,
      reserved_assets: 0,
    });
    assert.deepEqual(uploaded(await h.upload(customer, first, files[1])), {
      ...final,
      replayed: true,
    });
    assert.deepEqual(
      await receiptState(f.db, appointment.appointment_id),
      after,
    );
    assert.equal((await h.download(customer, original.asset_id)).status, 303);
    ok(
      await h.command(
        g.owner,
        {
          appointment_id: appointment.appointment_id,
          version: final.version,
        },
        "cancel",
        {
          acting_as: "owner",
          reason: "Fictional concurrent receipt acceptance complete",
        },
      ),
      "release concurrent receipt fixture occupancy",
    );
    return {
      independent_reservation_connections: observed.length,
      maximum_observed_wait_depth: Math.max(
        ...observed.map((row) => row.depth),
      ),
      distinct_requests: 2,
      exact_concurrent_replays: 1,
      new_assets: after.assets - before.assets,
      receipt_history_delta: after.receipt_history - before.receipt_history,
      receipt_intents_delta: after.receipt_intents - before.receipt_intents,
    };
  } finally {
    await gate.query("rollback");
    await Promise.allSettled(requests);
    await gate.end();
  }
}

export async function checkRevokedTotpDownload({ f, h, assetId }) {
  // New disposable provider-enrolled actor: no Auth row/factor fabrication and
  // no need to restore a revoked factor on an account used by later cases.
  const admin = await reviewActor(f);
  const session = admin.session;
  const token = session.access_token;
  const claims = h.claims(admin);
  assert.equal(claims.aal, "aal2");
  assert(claims.exp * 1000 > Date.now() + 30000);
  const priorFactor = (
    await f.db.query(
      "select factor_id::text from auth.sessions where id=$1 and user_id=$2",
      [claims.session_id, admin.id],
    )
  ).rows[0];
  assert.equal(priorFactor.factor_id, admin.factor.id);
  assert.equal(
    (await h.download(admin, assetId, { refreshSession: false })).status,
    303,
  );
  const removed = await f.request(`/auth/v1/factors/${admin.factor.id}`, {
    method: "DELETE",
    token,
  });
  assert.equal(
    removed.status,
    200,
    "genuine provider revokes the exact verified TOTP factor",
  );
  assert.equal(
    (
      await f.db.query(
        "select count(*)::int n from auth.mfa_factors where id=$1 and user_id=$2",
        [admin.factor.id, admin.id],
      )
    ).rows[0].n,
    0,
  );
  assert.equal(admin.session, session);
  assert.equal(admin.session.access_token, token);
  assert.equal(
    h.claims(admin).aal,
    "aal2",
    "unchanged bearer still claims AAL2",
  );
  const direct = await f.rpc(session, "booking_receipt_download", {
    asset_id: assetId,
  });
  h.denied(direct, 404, "unavailable");
  const route = await h.download(admin, assetId, { refreshSession: false });
  assert(
    [401, 404].includes(route.status),
    "revoked factor cannot obtain another private signed URL",
  );
  h.denied(
    route,
    route.status,
    route.status === 401 ? "not_authorized" : "unavailable",
    true,
  );
  assert.equal(admin.session, session);
  assert.equal(admin.session.access_token, token);
  return {
    original_token_aal: claims.aal,
    unchanged_token: true,
    factor_removed_by_provider: true,
    direct_download_http: direct.status,
    route_download_http: route.status,
  };
}
