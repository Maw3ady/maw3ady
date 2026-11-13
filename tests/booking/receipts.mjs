import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { waitForDatabaseDeadline } from "../../scripts/acceptance-deadline.mjs";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { openFixtures } from "./database.mjs";
import { receiptFiles, receiptPdfAtSize } from "./receipt-files.mjs";
import { receiptHarness } from "./receipt-helpers.mjs";
import { cleanupBookingReceipts } from "../../scripts/booking-storage-cleanup.mjs";
import { ok } from "../services/api.mjs";
import { checkNotificationTimeout } from "./notification-job-cases.mjs";
import { checkReceiptIsolation } from "./receipt-isolation-cases.mjs";
import {
  checkConcurrentReplacement,
  checkRevokedTotpDownload,
} from "./receipt-race-cases.mjs";

// This lane accepts only the guarded runner's owned local target. All ordinary
// operations use Auth-issued sessions. Privileged fixture adjustments are scoped
// to IDs created here, labelled below, and never disable Auth or history guards.
export async function run(options) {
  assert(
    typeof options.serviceRoleKey === "string",
    "trusted receipt acceptance credential is injected",
  );
  const g = await setupGenuine(options, { deposit: true });
  const h = receiptHarness(options, g),
    { f, owner, customer, reviewer, context: c } = g;
  let primaryFailure = false;
  const checks = [],
    assets = [],
    temporaryObjects = new Set(),
    connections = [];
  let stage = "actual receipt format fixtures",
    second,
    historical,
    revokedUrl;
  const routeReceipt = (response) => {
    assert.equal(
      response.status,
      200,
      `Receipt HTTP ${response.status}/${response.data?.code ?? "none"}`,
    );
    assert.equal(response.data.status, "success");
    return response.data.receipt;
  };
  async function current(id, actor = customer) {
    return h.detail(actor, id);
  }
  async function head(id) {
    const value = await f.db.query(
      "select version,status from public.appointments where id=$1",
      [id],
    );
    return { appointment_id: id, ...value.rows[0] };
  }
  async function audit(id) {
    return (
      await f.db.query(
        "select h.id,h.operation,h.version,(select count(*)::int from maw3ady_private.booking_notification_intents i where i.event_id=h.id) intents from public.appointment_history h where h.appointment_id=$1 order by h.version",
        [id],
      )
    ).rows;
  }
  async function reserveObject(actor, appointment, file) {
    const value = await h.input(actor, appointment),
      asset = ok(await h.reserve(actor, value, file), "genuine reservation");
    const uploaded = await h.object(asset.object_key, {
      method: "POST",
      bytes: file.bytes,
      mime: file.mime,
    });
    assert(uploaded.ok, "trusted owned reserved object upload");
    assets.push(asset);
    return { value, asset };
  }
  async function cancel(appointment, actor = owner, actingAs = "owner") {
    return ok(
      await h.command(actor, await head(appointment), "cancel", {
        acting_as: actingAs,
        reason: "Fictional receipt acceptance cancellation",
      }),
      "receipt cleanup cancellation",
    );
  }
  async function claimedFor(ids) {
    const requested = new Set(ids),
      found = new Map();
    for (let page = 0; page < 100 && found.size < requested.size; page++) {
      const batch = ok(
        await h.service("booking_notification_claim", { batch_size: 25 }),
        "bounded trusted claim",
      );
      assert(Array.isArray(batch) && batch.length <= 25);
      if (!batch.length) break;
      for (const item of batch) {
        if (requested.has(item.intent_id)) found.set(item.intent_id, item);
        else
          assert.equal(
            ok(
              await h.service("booking_notification_deliver", item),
              "local unrelated fixture intent drain",
            ),
            true,
          );
      }
    }
    assert.equal(
      found.size,
      requested.size,
      "requested fixture notifications leased",
    );
    return found;
  }
  try {
    const cron = (
      await f.db.query(
        "select jobid,jobname,active from cron.job where jobname=any($1) order by jobname",
        [
          [
            "maw3ady.booking.expiry.v1",
            "maw3ady.booking.upload_expiry.v1",
            "maw3ady.booking.inapp.v1",
          ],
        ],
      )
    ).rows;
    assert.equal(cron.length, 3);
    assert(
      cron.every((job) => job.active === false),
      "runner pauses only the three owned jobs during deterministic fixtures",
    );
    stage = "receipt and worker transaction isolation";
    checks.push(
      `${await checkReceiptIsolation(options.connect)} repeatable-read/serializable receipt and worker calls deny before effects under their ordinary caller roles`,
    );
    const files = await receiptFiles(),
      maxFile = {
        mime: "application/pdf",
        name: "fictional-5MiB.pdf",
        bytes: receiptPdfAtSize(5242880),
      };
    const primary = await h.create(customer),
      base = await h.input(customer, primary.appointment_id);
    const initial = await audit(primary.appointment_id);
    for (const [file, changes, status, code] of [
      [files[0], { mime: "application/pdf" }, 400, "invalid_receipt"],
      [
        { ...files[0], bytes: files[0].bytes.subarray(0, 20) },
        {},
        400,
        "invalid_receipt",
      ],
      [
        {
          ...files[3],
          bytes: Buffer.from("%PDF-1.4\n/Java#53cript /JS (fictional)\n%%EOF"),
        },
        {},
        400,
        "invalid_receipt",
      ],
      [files[0], { name: "x".repeat(201) }, 400, "invalid_receipt"],
      [
        { ...maxFile, bytes: Buffer.concat([maxFile.bytes, Buffer.from(" ")]) },
        {},
        400,
        "invalid_request",
      ],
      [files[0], { extra: true }, 400, "invalid_request"],
      [files[0], { origin: "https://foreign.invalid" }, 403, "csrf"],
      [files[0], { csrf: "0".repeat(64) }, 403, "csrf"],
    ])
      h.denied(
        await h.upload(customer, base, file, changes),
        status,
        code,
        true,
      );
    h.denied(await h.upload(null, base, files[0]), 401, "not_authorized", true);
    for (const [body, status, code] of [
      ["{", 400, "invalid_request"],
      [JSON.stringify("x".repeat(4096)), 413, "request_too_large"],
    ])
      h.denied(
        await h.abandon(customer, randomUUID(), body),
        status,
        code,
        true,
      );
    for (const key of ["expected_version", "expected_attempt_version"])
      h.denied(
        await h.upload(customer, { ...base, [key]: 2147483648 }, files[0]),
        400,
        "invalid_request",
        true,
      );
    for (const fields of [
      { expected_version: "1" },
      { expected_attempt_version: null },
      { byte_size: "93" },
      { byte_size: 5242881 },
      { byte_size: 0 },
      { mime: "text/html" },
      { digest: "f".repeat(63) },
      { shop_id: c.shop.id },
    ])
      h.denied(
        await h.raw(customer, "booking_receipt_reserve", {
          input: { ...base, ...h.tuple(files[0]), ...fields },
        }),
        400,
        "invalid_request",
      );
    assert.deepEqual(await audit(primary.appointment_id), initial);
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.booking_receipt_assets where uploader_user_id=$1",
          [customer.id],
        )
      ).rows[0].n,
      0,
    );
    checks.push(
      "actual invalid/truncated/active-document/MIME-mismatch/filename/5MiB+1/CSRF/auth/strict numeric-type denials leave no upload reservation, appointment history or notification intent",
    );

    stage = "actual formats, immutable replacements and response-loss retries";
    let firstInput, firstResult, lastResult;
    for (const file of [...files, maxFile]) {
      const input = await h.input(customer, primary.appointment_id),
        result = routeReceipt(await h.upload(customer, input, file));
      const row = (
        await f.db.query(
          "select id,object_key,mime,byte_size,digest,state from maw3ady_private.booking_receipt_assets where id=$1",
          [result.asset_id],
        )
      ).rows[0];
      assert.equal(row.state, "finalized");
      assert.equal(row.mime, file.mime);
      assert.equal(row.byte_size, file.bytes.length);
      assert.equal(row.digest, h.digest(file.bytes));
      assert.equal(
        h.digest((await h.object(row.object_key)).bytes),
        row.digest,
      );
      const d = await current(primary.appointment_id),
        attempt = d.deposit.attempts.find(
          (t) => t.attempt_id === input.attempt_id,
        );
      assert.equal(d.version, result.version);
      assert.equal(d.status, "pending_deposit");
      assert.equal(attempt.current_receipt_id, result.asset_id);
      assert.equal(attempt.review_state, "awaiting_review");
      const beforeRetry = await audit(primary.appointment_id);
      const retry = routeReceipt(await h.upload(customer, input, file));
      assert.deepEqual(retry, { ...result, replayed: true });
      assert.deepEqual(await audit(primary.appointment_id), beforeRetry);
      assets.push({ asset_id: row.id, object_key: row.object_key });
      lastResult = result;
      if (!firstInput) {
        firstInput = input;
        firstResult = result;
      }
    }
    assert.equal(
      (await audit(primary.appointment_id)).filter(
        (event) => event.operation === "receipt_uploaded",
      ).length,
      5,
    );
    assert(
      (await audit(primary.appointment_id)).every(
        (event) => event.intents === 2,
      ),
    );
    // The original successful response is intentionally discarded by the retry
    // caller: exact replay must survive later replacement and newer versions.
    assert.deepEqual(
      routeReceipt(await h.upload(customer, firstInput, files[0])),
      { ...firstResult, replayed: true },
    );
    h.denied(
      await h.upload(customer, firstInput, files[1]),
      409,
      "request_key_reused",
      true,
    );
    assert.equal(
      (await current(primary.appointment_id)).deposit.attempts[0]
        .current_receipt_id,
      lastResult.asset_id,
    );
    checks.push(
      "real PNG/JPEG/WebP/PDF and exact 5MiB PDF upload; five immutable replacements retain actual digests and prior objects; exact lost-response retry survives replacement without duplicate history/intents; changed bytes with reused key deny",
    );

    stage = "cross-shop uploader quota";
    second = await setupGenuine(options, { deposit: true });
    f.secrets.push(...second.f.secrets);
    const cross = await h.create(customer, second),
      crossInput = await h.input(customer, cross.appointment_id);
    h.denied(
      await h.reserve(customer, crossInput, files[0]),
      429,
      "rate_limited",
    );
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from maw3ady_private.booking_receipt_assets where uploader_user_id=$1",
          [customer.id],
        )
      ).rows[0].n,
      5,
    );
    checks.push(
      "five committed upload reservations per uploader per hour are enforced across two independently approved shops; exact retries consume no quota",
    );

    stage = "ordinary storage and database denials";
    const foreign = await f.account(),
      manager = await f.account();
    await f.db.query(
      "insert into public.shop_members(shop_id,user_id,role,is_active,accepted_at) values($1,$2,'manager',true,clock_timestamp())",
      [c.shop.id, manager.id],
    );
    const privateAsset = assets[0];
    for (const actor of [null, customer, owner, manager, foreign, reviewer]) {
      const deniedUpload = await h.object(
        `${c.shop.id}/${randomUUID()}/${randomUUID()}/${randomUUID()}.png`,
        {
          method: "POST",
          bytes: files[0].bytes,
          mime: files[0].mime,
          actor,
          trusted: false,
        },
      );
      assert(!deniedUpload.ok, "ordinary direct Storage upload denied");
      const deniedUpsert = await h.object(privateAsset.object_key, {
        method: "POST",
        bytes: files[0].bytes,
        mime: files[0].mime,
        actor,
        trusted: false,
        upsert: true,
      });
      assert(!deniedUpsert.ok, "ordinary direct Storage overwrite denied");
      assert(
        !(await h.object(privateAsset.object_key, { actor, trusted: false }))
          .ok,
        "ordinary raw object read denied",
      );
      for (const rpc of [
        "booking_receipt_orphans",
        "booking_notification_claim",
      ])
        assert(
          [401, 403, 404].includes(
            (await h.raw(actor, rpc, { batch_size: 1 })).status,
          ),
          "ordinary trusted maintenance capability denied",
        );
      assert(
        [401, 403, 404].includes(
          (
            await h.raw(actor, "booking_receipt_finalize", {
              input: { asset_id: privateAsset.asset_id, ...h.tuple(files[0]) },
              verified_claims: h.claims(customer),
            })
          ).status,
        ),
        "ordinary caller cannot attest receipt bytes",
      );
    }
    const rawDb = await options.connect();
    connections.push(rawDb);
    for (const actor of [customer, owner, manager, reviewer]) {
      for (const sql of [
        "select * from maw3ady_private.booking_receipt_assets",
        "update maw3ady_private.booking_receipt_assets set state='finalized'",
        "delete from maw3ady_private.booking_receipt_assets",
        "select * from maw3ady_private.booking_notification_intents",
        "update maw3ady_private.booking_notification_delivery set state='delivered'",
        "insert into public.booking_notifications select * from public.booking_notifications",
      ]) {
        await rawDb.query("begin");
        await rawDb.query("set local statement_timeout='5s'");
        await rawDb.query("set local role authenticated");
        await rawDb.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify(h.claims(actor)),
        ]);
        let denied;
        try {
          await rawDb.query(sql);
        } catch (error) {
          denied = error;
        }
        await rawDb.query("rollback");
        assert.equal(
          denied?.code,
          "42501",
          "ordinary direct table capability denial",
        );
      }
    }
    // Exercise the definer's actual RLS capability as well as ordinary grants.
    // A shop owner may download a customer's file but cannot impersonate that
    // uploader through the receipt capability. Each probe always rolls back.
    for (const [sql, params, expected] of [
      [
        "update maw3ady_private.booking_receipt_assets set state='abandoned' where id=$1",
        [privateAsset.asset_id],
        "zero",
      ],
      [
        "update public.appointments set version=version+1 where id=$1",
        [primary.appointment_id],
        "zero",
      ],
      [
        "update public.deposit_attempts set version=version+1 where id=$1",
        [base.attempt_id],
        "zero",
      ],
      [
        "insert into public.appointment_history(shop_id,appointment_id,actor_user_id,operation,revision,version,details,created_at) values($1,$2,$3,'receipt_uploaded',1,$4,'{}',clock_timestamp())",
        [c.shop.id, primary.appointment_id, owner.id, lastResult.version],
        "42501",
      ],
      [
        "insert into maw3ady_private.booking_receipt_assets(id,shop_id,appointment_id,deposit_id,attempt_id,uploader_user_id,request_id,payload_hash,expected_appointment_version,expected_attempt_version,object_key,byte_size,mime,digest,state,reserved_at,expires_at) select gen_random_uuid(),shop_id,appointment_id,deposit_id,attempt_id,$1,gen_random_uuid(),repeat('0',64),1,1,object_key||'.fictional-denied',byte_size,mime,digest,'reserved',clock_timestamp(),clock_timestamp()+interval '1 minute' from maw3ady_private.booking_receipt_assets where id=$2",
        [owner.id, privateAsset.asset_id],
        "42501",
      ],
    ]) {
      await rawDb.query("begin");
      try {
        await rawDb.query(
          "grant maw3ady_booking_receipt to postgres with inherit true,set true",
        );
        await rawDb.query("set local statement_timeout='5s'");
        await rawDb.query("set local role maw3ady_booking_receipt");
        await rawDb.query("select set_config('request.jwt.claims',$1,true)", [
          JSON.stringify(h.claims(owner)),
        ]);
        let result, error;
        try {
          result = await rawDb.query(sql, params);
        } catch (caught) {
          error = caught;
        }
        if (expected === "zero") {
          assert.equal(error, undefined);
          assert.equal(result.rowCount, 0);
        } else assert.equal(error?.code, expected);
      } finally {
        await rawDb.query("rollback");
      }
    }
    const unsigned = await fetch(
      `${options.apiUrl}/storage/v1/object/public/deposit-receipts/${privateAsset.object_key}`,
      { signal: AbortSignal.timeout(10000), redirect: "error" },
    );
    assert(!unsigned.ok, "public URL does not expose private receipt");
    await unsigned.arrayBuffer();
    checks.push(
      "anonymous/customer/owner/manager/admin ordinary credentials cannot upload, overwrite or directly read private Storage objects or invoke trusted finalization/jobs; genuine session SQL read/write/delete and notification DML capabilities deny",
    );

    stage = "private receipt role matrix and signed URL revocation boundary";
    for (const actor of [customer, owner, manager, reviewer])
      assert.equal(
        (await h.download(actor, privateAsset.asset_id)).status,
        303,
      );
    h.denied(
      await h.download(foreign, privateAsset.asset_id),
      404,
      "unavailable",
      true,
    );
    h.denied(
      await h.download(null, privateAsset.asset_id),
      401,
      "not_authorized",
      true,
    );
    const passwordOnlyReviewer = {
      ...reviewer,
      session: await f.login(reviewer),
    };
    assert.equal(h.claims(passwordOnlyReviewer).aal, "aal1");
    h.denied(
      await h.download(passwordOnlyReviewer, privateAsset.asset_id, {
        refreshSession: false,
      }),
      404,
      "unavailable",
      true,
    );
    for (const role of ["partner", "employee"]) {
      await f.db.query(
        "update public.admin_users set role=$2 where user_id=$1",
        [reviewer.id, role],
      );
      try {
        assert.equal(
          (await h.download(reviewer, privateAsset.asset_id)).status,
          303,
        );
      } finally {
        await f.db.query(
          "update public.admin_users set role='owner' where user_id=$1",
          [reviewer.id],
        );
      }
    }
    revokedUrl = (await h.download(manager, privateAsset.asset_id)).data;
    assert.equal(revokedUrl.claims.exp - revokedUrl.claims.iat, 60);
    await f.db.query(
      "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
      [c.shop.id, manager.id],
    );
    h.denied(
      await h.download(manager, privateAsset.asset_id),
      404,
      "unavailable",
      true,
    );
    const stillLive = await fetch(revokedUrl.location, {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    assert(
      stillLive.ok,
      "already issued URL remains valid during its bounded TTL after role revocation",
    );
    assert.equal(
      h.digest(new Uint8Array(await stillLive.arrayBuffer())),
      h.digest(files[0].bytes),
    );
    await cancel(primary.appointment_id);
    assert.equal(
      (await h.download(customer, privateAsset.asset_id)).status,
      303,
    );
    await h.fixture(async (db) => {
      await db.query(
        "update public.shops set deleted_at=clock_timestamp() where id=$1",
        [c.shop.id],
      );
    });
    try {
      assert.equal(
        (await h.download(customer, privateAsset.asset_id)).status,
        303,
      );
      assert.equal(
        (await h.download(reviewer, privateAsset.asset_id)).status,
        303,
      );
      h.denied(
        await h.download(owner, privateAsset.asset_id),
        404,
        "unavailable",
        true,
      );
    } finally {
      await h.fixture((db) =>
        db.query("update public.shops set deleted_at=null where id=$1", [
          c.shop.id,
        ]),
      );
    }
    assert.deepEqual(
      routeReceipt(await h.upload(customer, firstInput, files[0])),
      { ...firstResult, replayed: true },
    );
    checks.push(
      "uploader/current owner/accepted manager/genuine TOTP owner-partner-employee admin private downloads; foreign/anonymous/AAL1/revoked-manager denials; uploader history survives cancellation and shop soft deletion; already issued signed URL retains only its original 60-second TTL",
    );

    stage =
      "exact revoked TOTP factor denies unchanged genuine AAL2 receipt bearer";
    const revokedTotp = await checkRevokedTotpDownload({
      f,
      h,
      assetId: privateAsset.asset_id,
    });
    checks.push(
      "provider-enrolled disposable TOTP administrator downloads before exact factor revocation; unchanged original AAL2 bearer loses direct RPC and first-party private download authority without fabricated or restored factors",
    );

    stage =
      "concurrent distinct receipt replacements and simultaneous exact replay";
    const replacementRace = await checkConcurrentReplacement({
      options,
      f,
      h,
      g,
      files,
    });
    checks.push(
      `${replacementRace.independent_reservation_connections} observed independent reservation connections include customer/request advisory wait chains: two distinct replacements and a simultaneous exact replay yield one reservation, one final current asset, one new history event and two atomic intents; historical receipt and exact retry survive`,
    );

    stage = "confirmation and upload independent-connection races";
    const raceCustomer = await f.account();
    await h.profile(raceCustomer);
    const source = await h.create(raceCustomer, g, 6);
    const pending = await reserveObject(
      raceCustomer,
      source.appointment_id,
      files[0],
    );
    h.denied(
      await h.reserve(
        raceCustomer,
        { ...pending.value, request_id: randomUUID() },
        files[0],
      ),
      409,
      "upload_in_progress",
    );
    h.denied(
      await h.finalize(raceCustomer, pending.asset, files[0], {
        byte_size: files[0].bytes.length + 1,
      }),
      409,
      "request_key_reused",
    );
    h.denied(
      await h.finalize(raceCustomer, pending.asset, files[0], {
        mime: "application/pdf",
      }),
      409,
      "request_key_reused",
    );
    const gate = await options.connect();
    connections.push(gate);
    // A real owner bearer executes inside an explicit transaction, retaining the
    // common shop guard. The competing service request uses the verified customer
    // bearer; pg_blocking_pids proves it waited before fresh state validation.
    async function ownerTransaction(input) {
      await gate.query("begin");
      await gate.query("set local statement_timeout='12s'");
      await gate.query("set local role authenticated");
      await gate.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(h.claims(owner)),
      ]);
      const result = (
        await gate.query("select public.booking_command($1::jsonb) value", [
          JSON.stringify(input),
        ])
      ).rows[0].value;
      return {
        result,
        pid: (await gate.query("select pg_backend_pid() pid")).rows[0].pid,
      };
    }
    const confirmation = {
      operation: "confirm_deposit",
      request_id: randomUUID(),
      appointment_id: source.appointment_id,
      expected_version: source.version,
      attempt_id: pending.value.attempt_id,
      received_attested: true,
    };
    const held = await ownerTransaction(confirmation),
      afterConfirm = h.finalize(raceCustomer, pending.asset, files[0]);
    await h.blocked(held.pid);
    await gate.query("commit");
    h.denied(await afterConfirm, 409, "invalid_transition");
    assert.equal((await head(source.appointment_id)).status, "confirmed");
    assert.equal(
      (
        await f.db.query(
          "select state from maw3ady_private.booking_receipt_assets where id=$1",
          [pending.asset.asset_id],
        )
      ).rows[0].state,
      "abandoned",
    );
    const source2 = await h.create(raceCustomer, g, 7),
      pending2 = await reserveObject(
        raceCustomer,
        source2.appointment_id,
        files[1],
      );
    // Reverse ordering: a verified trusted finalizer holds the guard until commit.
    await gate.query("begin");
    await gate.query("set local statement_timeout='12s'");
    await gate.query("set local role service_role");
    const finalized = (
      await gate.query(
        "select public.booking_receipt_finalize($1::jsonb,$2::jsonb) value",
        [
          JSON.stringify({
            asset_id: pending2.asset.asset_id,
            ...h.tuple(files[1]),
          }),
          JSON.stringify(h.claims(raceCustomer)),
        ],
      )
    ).rows[0].value;
    const pid = (await gate.query("select pg_backend_pid() pid")).rows[0].pid;
    const staleConfirm = h.command(owner, source2, "confirm_deposit", {
      attempt_id: pending2.value.attempt_id,
      received_attested: true,
    });
    await h.blocked(pid);
    await gate.query("commit");
    h.denied(await staleConfirm, 409, "version_conflict");
    ok(
      await h.command(
        owner,
        { ...source2, version: finalized.version },
        "confirm_deposit",
        { attempt_id: pending2.value.attempt_id, received_attested: true },
      ),
      "confirm after receipt version reload",
    );
    checks.push(
      "observed independent-connection confirm-first/upload-first races use shared shop guard: confirmation abandons reserved upload; upload increments version and stale confirmation rejects without partial state; digest/size/MIME tuples cannot change",
    );

    stage = "Storage response-loss recovery and atomic finalizer rollback";
    const lost = await h.create(raceCustomer, g, 10),
      uploadedOnly = await reserveObject(
        raceCustomer,
        lost.appointment_id,
        files[0],
      );
    const beforeFinalization = await audit(lost.appointment_id),
      beforeHead = await head(lost.appointment_id);
    // Fault only this owned fixture after the real history/audit/outbox triggers.
    // Every earlier update must roll back in the same transaction.
    await f.db.query(
      `create function maw3ady_private.receipt_acceptance_fault() returns trigger language plpgsql set search_path='' as $fault$ begin if new.appointment_id='${lost.appointment_id}'::uuid and new.operation='receipt_uploaded' then raise exception using errcode='23514',message='fictional receipt atomicity fault';end if;return new;end $fault$`,
    );
    try {
      await f.db.query(
        "create trigger zz_receipt_acceptance_fault after insert on public.appointment_history for each row execute function maw3ady_private.receipt_acceptance_fault()",
      );
      const failed = await h.finalize(
        raceCustomer,
        uploadedOnly.asset,
        files[0],
      );
      assert(
        failed.status >= 400,
        "injected receipt transaction fault must reject",
      );
      assert.deepEqual(await audit(lost.appointment_id), beforeFinalization);
      assert.deepEqual(await head(lost.appointment_id), beforeHead);
      assert.equal(
        (
          await f.db.query(
            "select state from maw3ady_private.booking_receipt_assets where id=$1",
            [uploadedOnly.asset.asset_id],
          )
        ).rows[0].state,
        "reserved",
      );
    } finally {
      await f.db.query(
        "drop trigger if exists zz_receipt_acceptance_fault on public.appointment_history",
      );
      await f.db.query(
        "drop function if exists maw3ady_private.receipt_acceptance_fault()",
      );
    }
    // The exact blob already exists as if the upload succeeded but its response
    // was lost. The first-party route must verify those bytes and finalize once.
    const recovered = routeReceipt(
      await h.upload(raceCustomer, uploadedOnly.value, files[0]),
    );
    assert.equal(recovered.asset_id, uploadedOnly.asset.asset_id);
    assert.deepEqual(
      routeReceipt(await h.upload(raceCustomer, uploadedOnly.value, files[0])),
      { ...recovered, replayed: true },
    );
    assert.equal(
      (await audit(lost.appointment_id)).filter(
        (event) => event.operation === "receipt_uploaded",
      ).length,
      1,
    );
    await cancel(lost.appointment_id);
    checks.push(
      "exact preexisting blob recovers Storage response loss without overwrite; a scoped post-history fault rolls back head/attempt/asset/audit/outbox, then the same genuine request finalizes once and replays",
    );

    stage = "near-deadline expiry, bounded reservations and occupancy release";
    historical = await openFixtures(options);
    // Distinct, explicitly labelled historical fixtures retain immutable terms;
    // no existing appointment/deposit deadline or global clock is rewritten.
    const expiring = await historical.historical(
      source.appointment_id,
      "pending_deposit",
      1440,
      0.2,
    );
    const expiringInput = await h.input(raceCustomer, expiring.appointment_id),
      expiration = ok(
        await h.reserve(raceCustomer, expiringInput, files[0]),
        "near-deadline reservation",
      );
    assets.push(expiration);
    const timing = (
      await f.db.query(
        "select r.expires_at,t.payment_deadline,r.reserved_at from maw3ady_private.booking_receipt_assets r join public.deposit_attempts t on t.id=r.attempt_id where r.id=$1",
        [expiration.asset_id],
      )
    ).rows[0];
    assert.equal(
      timing.expires_at.getTime(),
      timing.payment_deadline.getTime(),
    );
    assert(timing.expires_at - timing.reserved_at <= 15 * 60000);
    await waitForDatabaseDeadline(
      async () =>
        Number(
          (
            await f.db.query(
              "select extract(epoch from expires_at-clock_timestamp())*1000+50 remaining_ms from maw3ady_private.booking_receipt_assets where id=$1",
              [expiration.asset_id],
            )
          ).rows[0].remaining_ms,
        ),
      15000,
    );
    h.denied(
      await h.finalize(raceCustomer, expiration, files[0]),
      409,
      "invalid_transition",
    );
    h.denied(
      await h.command(owner, expiring, "confirm_deposit", {
        attempt_id: expiring.attempt_id,
        received_attested: true,
      }),
      409,
      "invalid_transition",
    );
    assert.equal(
      await historical.fixture(
        async (db) =>
          (
            await db.query(
              "select maw3ady_private.booking_holds($1,clock_timestamp()) value",
              [expiring.appointment_id],
            )
          ).rows[0].value,
      ),
      false,
    );
    await f.db.query("select maw3ady_private.booking_expire(100)");
    await f.db.query("select maw3ady_private.booking_expire_uploads(25)");
    assert.equal((await head(expiring.appointment_id)).status, "cancelled");
    assert.equal(
      (
        await f.db.query(
          "select state from maw3ady_private.booking_receipt_assets where id=$1",
          [expiration.asset_id],
        )
      ).rows[0].state,
      "abandoned",
    );
    assert.equal(
      (await audit(expiring.appointment_id)).filter(
        (event) => event.operation === "deposit_expired",
      ).length,
      1,
    );
    await f.db.query("select maw3ady_private.booking_expire(100)");
    assert.equal(
      (await audit(expiring.appointment_id)).filter(
        (event) => event.operation === "deposit_expired",
      ).length,
      1,
    );
    checks.push(
      "separately labelled historical fixture reaches real UTC deadline; reservation expires at earlier deposit deadline; late upload/confirmation deny, occupancy releases immediately, expiry materializes once and abandons upload",
    );

    stage = "abandonment quota and recorded-orphan cleanup";
    const abandonedCustomer = await f.account();
    await h.profile(abandonedCustomer);
    const orphanBooking = await h.create(abandonedCustomer, g, 8),
      orphanInputs = [];
    let orphan;
    for (let index = 0; index < 5; index++) {
      const value = await h.input(
          abandonedCustomer,
          orphanBooking.appointment_id,
        ),
        asset = ok(
          await h.reserve(abandonedCustomer, value, files[0]),
          "bounded abandoned reservation",
        );
      const pending = ok(
        await h.raw(abandonedCustomer, "booking_receipt_pending", {
          appointment_id: orphanBooking.appointment_id,
        }),
        "own pending upload recovery after reload",
      );
      assert.deepEqual(pending, {
        asset_id: asset.asset_id,
        expires_at: new Date(asset.expires_at).toISOString(),
      });
      h.denied(
        await h.raw(owner, "booking_receipt_pending", {
          appointment_id: orphanBooking.appointment_id,
        }),
        404,
        "unavailable",
      );
      if (index === 0) {
        orphan = asset;
        assert(
          (
            await h.object(asset.object_key, {
              method: "POST",
              bytes: files[0].bytes,
              mime: files[0].mime,
            })
          ).ok,
        );
      }
      assets.push(asset);
      orphanInputs.push(value);
      const released = await h.abandon(abandonedCustomer, asset.asset_id);
      assert.equal(released.status, 200);
      assert.equal(released.data.result.abandoned, true);
      assert.equal(
        ok(
          await h.raw(abandonedCustomer, "booking_receipt_pending", {
            appointment_id: orphanBooking.appointment_id,
          }),
          "abandoned upload no longer pending",
        ),
        null,
      );
      assert.equal(
        (await h.abandon(abandonedCustomer, asset.asset_id)).data.result
          .abandoned,
        true,
      );
    }
    h.denied(
      await h.reserve(
        abandonedCustomer,
        await h.input(abandonedCustomer, orphanBooking.appointment_id),
        files[0],
      ),
      429,
      "rate_limited",
    );
    assert.equal(
      ok(
        await h.reserve(abandonedCustomer, orphanInputs[0], files[0]),
        "abandoned exact reservation replay",
      ).state,
      "abandoned",
    );
    h.denied(
      await h.abandon(foreign, orphan.asset_id),
      404,
      "unavailable",
      true,
    );
    // Fixture-only aging of this newly abandoned reservation: no change to a
    // finalized/history object and no production clock override.
    async function age(hours) {
      const aged = await h.fixture((db) =>
        db.query(
          "update maw3ady_private.booking_receipt_assets set reserved_at=statement_timestamp()-make_interval(hours=>$2)-interval '15 minutes',expires_at=statement_timestamp()-make_interval(hours=>$2),ended_at=statement_timestamp()-make_interval(hours=>$2) where id=$1 and state='abandoned' returning expires_at-reserved_at=interval '15 minutes' exact_interval,ended_at=expires_at same_end",
          [orphan.asset_id, hours],
        ),
      );
      assert.deepEqual(aged.rows, [{ exact_interval: true, same_end: true }]);
    }
    await age(23);
    assert.deepEqual(
      ok(
        await h.service("booking_receipt_orphans", { batch_size: 25 }),
        "young abandoned scan",
      ),
      [],
    );
    const unknownKey = `${c.shop.id}/${randomUUID()}/${randomUUID()}/${randomUUID()}.png`;
    temporaryObjects.add(unknownKey);
    assert(
      (
        await h.object(unknownKey, {
          method: "POST",
          bytes: files[0].bytes,
          mime: files[0].mime,
        })
      ).ok,
    );
    await age(25);
    for (let attempt = 0; attempt < 5; attempt++) {
      const failed = await cleanupBookingReceipts({
        ...options,
        allowedAssetIds: new Set([orphan.asset_id]),
        removeObject: async () => {
          throw Error("Fictional cleanup response failure");
        },
      });
      assert.deepEqual(failed.failed, [orphan.asset_id]);
      assert.equal(failed.removed.length, 0);
      assert((await h.object(orphan.object_key)).ok);
    }
    const cleaned = await cleanupBookingReceipts({
      ...options,
      allowedAssetIds: new Set([orphan.asset_id]),
    });
    assert.deepEqual(cleaned.removed, [orphan.asset_id]);
    assert.equal(cleaned.failed.length, 0);
    assert.equal(
      (
        await f.db.query(
          "select cleanup_attempts from maw3ady_private.booking_receipt_assets where id=$1",
          [orphan.asset_id],
        )
      ).rows[0].cleanup_attempts,
      6,
    );
    assert(!(await h.object(orphan.object_key)).ok);
    assert((await h.object(unknownKey)).ok);
    assert((await h.object(privateAsset.object_key)).ok);
    assert.deepEqual(
      ok(
        await h.service("booking_receipt_orphans", { batch_size: 25 }),
        "completed cleanup replay",
      ),
      [],
    );
    h.denied(
      await h.finalize(abandonedCustomer, orphan, files[0]),
      409,
      "invalid_transition",
    );
    checks.push(
      "abandonment is idempotent but consumes five-per-hour quota; recorded unfinalized objects younger than 24h retain; aged exact orphan cleanup recovers delete failure without adopting unknown paths or deleting finalized historical receipts",
    );

    stage = "atomic notification intent, lease boundaries and revocation";
    const notificationBooking = await h.create(raceCustomer, g, 9),
      history = await audit(notificationBooking.appointment_id);
    assert.equal(history.length, 1);
    assert.equal(history[0].intents, 2);
    const intents = (
      await f.db.query(
        "select id,recipient_user_id,recipient_kind from maw3ady_private.booking_notification_intents where appointment_id=$1 order by recipient_kind",
        [notificationBooking.appointment_id],
      )
    ).rows;
    assert.equal(intents.length, 2);
    const leases = await claimedFor(intents.map((item) => item.id)),
      customerIntent = intents.find(
        (item) => item.recipient_kind === "customer",
      ),
      ownerIntent = intents.find((item) => item.recipient_kind === "owner");
    const customerLease = leases.get(customerIntent.id),
      ownerLease = leases.get(ownerIntent.id);
    const leaseRow = (
      await f.db.query(
        "select lease_until-updated_at duration,extract(epoch from lease_until-updated_at)::int seconds,attempts from maw3ady_private.booking_notification_delivery where intent_id=$1",
        [customerIntent.id],
      )
    ).rows[0];
    assert.equal(leaseRow.seconds, 60);
    assert.equal(leaseRow.attempts, 1);
    assert.equal(
      ok(
        await h.service("booking_notification_deliver", {
          ...customerLease,
          lease_id: randomUUID(),
        }),
        "wrong lease denied",
      ),
      false,
    );
    await h.fixture((db) =>
      db.query(
        "update maw3ady_private.booking_notification_delivery set lease_until=clock_timestamp()-interval '1 microsecond' where intent_id=$1 and state='leased'",
        [customerIntent.id],
      ),
    );
    assert.equal(
      ok(
        await h.service("booking_notification_deliver", customerLease),
        "expired lease denied",
      ),
      false,
    );
    const newLease = (await claimedFor([customerIntent.id])).get(
      customerIntent.id,
    );
    assert.notEqual(newLease.lease_id, customerLease.lease_id);
    assert.equal(
      ok(
        await h.service("booking_notification_deliver", customerLease),
        "old reclaimed lease denied",
      ),
      false,
    );
    assert.equal(
      ok(
        await h.service("booking_notification_deliver", newLease),
        "local in-app delivery",
      ),
      true,
    );
    assert.equal(
      ok(
        await h.service("booking_notification_deliver", newLease),
        "exact delivery replay",
      ),
      true,
    );
    assert.equal(
      (
        await f.db.query(
          "select count(*)::int n from public.booking_notifications where intent_id=$1",
          [customerIntent.id],
        )
      ).rows[0].n,
      1,
    );
    await f.db.query(
      "update public.shop_members set is_active=false where shop_id=$1 and user_id=$2",
      [c.shop.id, owner.id],
    );
    try {
      assert.equal(
        ok(
          await h.service("booking_notification_deliver", ownerLease),
          "revoked recipient suppresses delivery",
        ),
        false,
      );
      assert.equal(
        (
          await f.db.query(
            "select state from maw3ady_private.booking_notification_delivery where intent_id=$1",
            [ownerIntent.id],
          )
        ).rows[0].state,
        "suppressed",
      );
      const visible = ok(
        await h.raw(owner, "customer_booking_notifications"),
        "owner notification recheck",
      );
      assert(!visible.items.some((item) => item.shop_id === c.shop.id));
    } finally {
      await f.db.query(
        "update public.shop_members set is_active=true where shop_id=$1 and user_id=$2",
        [c.shop.id, owner.id],
      );
    }
    const mine = ok(
      await h.raw(raceCustomer, "customer_booking_notifications"),
      "own in-app notifications",
    );
    assert(mine.items.some((item) => item.intent_id === customerIntent.id));
    assert(
      !ok(
        await h.raw(foreign, "customer_booking_notifications"),
        "foreign empty notifications",
      ).items.some((item) => item.intent_id === customerIntent.id),
    );
    const paged = [];
    let cursor = null;
    do {
      const page = ok(
        await h.raw(raceCustomer, "customer_booking_notifications", {
          input: { limit: 1, cursor },
        }),
        "private notification cursor page",
      );
      assert(page.items.length <= 1);
      paged.push(...page.items);
      cursor = page.next_cursor;
      if (cursor) {
        assert(/Z$/.test(cursor.created_at));
        assert.equal(typeof cursor.intent_id, "string");
      }
      assert(paged.length <= 100, "bounded fixture notification pagination");
    } while (cursor);
    assert.deepEqual(paged, mine.items);
    assert.equal(
      new Set(paged.map((item) => item.intent_id)).size,
      paged.length,
    );
    for (const input of [
      { limit: 0, cursor: null },
      { limit: 51, cursor: null },
      { limit: "1", cursor: null },
      { limit: 1, cursor: { created_at: "invalid", intent_id: randomUUID() } },
    ])
      h.denied(
        await h.raw(raceCustomer, "customer_booking_notifications", { input }),
        400,
        "invalid_request",
      );
    const beforeFailure = await audit(notificationBooking.appointment_id);
    h.denied(
      await h.command(
        owner,
        { ...notificationBooking, version: 999 },
        "cancel",
        { acting_as: "owner", reason: "Fictional stale command" },
      ),
      409,
      "version_conflict",
    );
    assert.deepEqual(
      await audit(notificationBooking.appointment_id),
      beforeFailure,
    );
    const cancelled = await cancel(notificationBooking.appointment_id),
      finalEvents = await audit(cancelled.appointment_id);
    assert(finalEvents.every((event) => event.intents === 2));
    const pendingIds = (
      await f.db.query(
        "select i.id from maw3ady_private.booking_notification_intents i join maw3ady_private.booking_notification_delivery d on d.intent_id=i.id where i.appointment_id=$1 and i.recipient_user_id=$2 and d.state='pending'",
        [notificationBooking.appointment_id, raceCustomer.id],
      )
    ).rows.map((item) => item.id);
    assert.equal(pendingIds.length, 1);
    for (let attempt = 1; attempt <= 5; attempt++) {
      await claimedFor(pendingIds);
      await h.fixture((db) =>
        db.query(
          "update maw3ady_private.booking_notification_delivery set lease_until=clock_timestamp()-interval '1 microsecond' where intent_id=$1 and state='leased'",
          [pendingIds[0]],
        ),
      );
    }
    ok(
      await h.service("booking_notification_claim", { batch_size: 25 }),
      "bounded exhausted claim",
    );
    const exhausted = (
      await f.db.query(
        "select state,attempts,reason from maw3ady_private.booking_notification_delivery where intent_id=$1",
        [pendingIds[0]],
      )
    ).rows[0];
    assert.deepEqual(exhausted, {
      state: "failed",
      attempts: 5,
      reason: "retry_limit",
    });
    checks.push(
      "appointment events atomically create unique customer/owner in-app intents; genuine read isolation, wrong/expired/reclaimed leases, 60s lease, exact local sink dedup, post-claim owner revocation suppression and five-attempt terminal failure",
    );

    stage = "actual notification sink statement-timeout recovery";
    const timeoutEvidence = await checkNotificationTimeout({ f, h, g });
    checks.push(
      `real ${timeoutEvidence.outer_deadline_ms}ms SQL deadlines interrupt the ${timeoutEvidence.sink_delay_ms}ms fictional sink in five successive attempts; prior delivery and bounded retry counts commit, the failing sink stays empty, and the sixth claim ends failed (${timeoutEvidence.elapsed_ms.join("/")}ms)`,
    );

    stage = "original signed URL expiry";
    await waitForDatabaseDeadline(
      async () =>
        Number(
          (
            await f.db.query(
              "select ($1-extract(epoch from clock_timestamp()))*1000+1200 remaining_ms",
              [revokedUrl.claims.exp],
            )
          ).rows[0].remaining_ms,
        ),
      65000,
    );
    const expiredUrl = await fetch(revokedUrl.location, {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    assert(
      !expiredUrl.ok,
      "original private signed URL expires at its recorded 60-second boundary",
    );
    await expiredUrl.arrayBuffer();
    checks.push(
      "actual previously authorized signed download URL fails after its original 60-second expiration; revocation does not promise early invalidation",
    );
    assert.deepEqual(
      (
        await f.db.query(
          "select jobid,jobname,active from cron.job where jobname=any($1) order by jobname",
          [
            [
              "maw3ady.booking.expiry.v1",
              "maw3ady.booking.upload_expiry.v1",
              "maw3ady.booking.inapp.v1",
            ],
          ],
        )
      ).rows,
      cron,
      "acceptance preserves the runner's exact prior owned cron state",
    );
    return {
      checks,
      events: f.events,
      replacementRace,
      revokedTotp,
      actualFiles: [...files, maxFile].map((file) => ({
        mime: file.mime,
        size: file.bytes.length,
      })),
      at: new Date().toISOString(),
    };
  } catch (error) {
    primaryFailure = true;
    const secrets = [...f.secrets, ...(second?.f.secrets ?? [])].filter(
      Boolean,
    );
    const safe = secrets
      .reduce(
        (text, secret) => text.replaceAll(secret, "[redacted]"),
        String(error.message),
      )
      .slice(0, 1600);
    await fs.writeFile(
      path.join(options.artifactDir, "booking-receipts-first-failure.json"),
      JSON.stringify(
        {
          stage,
          checks,
          error: { name: error.name, code: error.code, message: safe },
          events: f.events.slice(-20),
        },
        null,
        2,
      ),
    );
    throw new Error(`Receipt acceptance failed at ${stage}: ${safe}`);
  } finally {
    const cleanupFailures = [];
    const finish = async (label, action) => {
      try {
        await action();
      } catch {
        cleanupFailures.push(label);
      }
    };
    for (const key of temporaryObjects)
      await finish("owned object removal", () => h.remove(key));
    for (const db of connections) {
      await finish("connection rollback", () => db.query("rollback"));
      await finish("connection close", () => db.end());
    }
    if (historical)
      await finish("historical fixture close", () => historical.close());
    if (second)
      await finish("second actor connection close", () => second.f.db.end());
    await finish("main fixture connection close", () => f.db.end());
    await finish("diagnostic leak check", async () =>
      options.assertCleanDiagnostics([
        ...f.secrets,
        ...(second?.f.secrets ?? []),
      ]),
    );
    await fs.writeFile(
      path.join(options.artifactDir, "receipt-cleanup.json"),
      JSON.stringify({ primaryFailure, cleanupFailures }),
      { flag: "wx" },
    );
    if (cleanupFailures.length && !primaryFailure)
      throw new Error(
        "Receipt cleanup incomplete; exact owned cleanup evidence retained",
      );
  }
}
