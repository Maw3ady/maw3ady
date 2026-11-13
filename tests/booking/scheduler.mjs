import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { setupGenuine } from "./genuine-fixtures.mjs";
import { openFixtures } from "./database.mjs";
import { receiptPdf } from "./receipt-files.mjs";
import { ok } from "../services/api.mjs";
import { claims } from "../owner-staff/api.mjs";

const expectedJobs = {
  "maw3ady.booking.expiry.v1":
    "set statement_timeout='10s'; select maw3ady_private.booking_expire(50)",
  "maw3ady.booking.upload_expiry.v1":
    "set statement_timeout='10s'; select maw3ady_private.booking_expire_uploads(25)",
  "maw3ady.booking.inapp.v1":
    "set statement_timeout='10s'; select maw3ady_private.booking_deliver_notifications()",
};
const jobNames = Object.keys(expectedJobs);

/** Parent owns activation and cleanup. This module never configures or invokes a worker. */
export async function run(options) {
  const g = await setupGenuine(options, { deposit: true });
  const { f, owner, customer, context: c } = g;
  const checks = [],
    observations = [];
  let historical,
    observer,
    stage = "read-only scheduler baseline",
    baseline,
    fixture,
    reservation,
    uploadFixture,
    uploadOnly,
    armedAt;
  const query = {
    shop_id: c.shop.id,
    service_id: c.service,
    addon_ids: c.addonIds,
    staff_id: c.staff[1],
    local_date: c.date,
  };
  const call = (actor, name, input, date) => g.call(actor, name, input, date);
  const command = async (actor, input, date) =>
    ok(
      await call(actor, "booking_command", input, date),
      `scheduler fixture ${input.operation}`,
    );
  const create = (offer) => ({
    operation: "create",
    request_id: randomUUID(),
    shop_id: c.shop.id,
    service_id: c.service,
    addon_ids: c.addonIds,
    staff_id: c.staff[1],
    starts_at: offer.slots[0].starts_at,
    quote_fingerprint: offer.quote.fingerprint,
    customer_notes: "Fictional unattended scheduler acceptance",
  });
  const cancel = (appointment) =>
    command(owner, {
      operation: "cancel",
      acting_as: "owner",
      request_id: randomUUID(),
      appointment_id: appointment.appointment_id,
      expected_version: appointment.version,
      reason: "Fictional scheduler source or rebooking cleanup",
    });
  try {
    observer = await options.connect();
    baseline = {
      observerPid: (await observer.query("select pg_backend_pid() value"))
        .rows[0].value,
      jobs: (
        await observer.query(
          "select jobid,jobname,schedule,command,database,username,active from cron.job where jobname=any($1::text[]) order by jobname",
          [jobNames],
        )
      ).rows,
      backlog: (
        await observer.query(
          "select state,count(*)::int count from maw3ady_private.booking_notification_delivery where state in('pending','leased') group by state order by state",
        )
      ).rows,
    };
    assert.equal(
      baseline.jobs.length,
      3,
      "exactly three migration-owned cron jobs exist",
    );
    assert(
      baseline.jobs.every((job) => job.active && job.schedule === "30 seconds"),
      "parent activated all three owned schedules before this unattended lane",
    );
    assert.deepEqual(
      Object.fromEntries(
        baseline.jobs.map((job) => [job.jobname, job.command]),
      ),
      expectedJobs,
      "each worker has its own transaction and exact migration-owned command",
    );

    stage = "genuine deposit booking and isolated historical clone";
    const offer = ok(
      await call(customer, "bookable_availability", query, c.date),
      "scheduler genuine availability",
    );
    assert(offer.slots.length > 0);
    const source = await command(customer, create(offer), c.date);
    assert.equal(source.status, "pending_deposit");
    await cancel(source);
    historical = await openFixtures(options);
    const bytes = receiptPdf();
    // A second genuine source and its separately identified historical clone
    // have a distant deposit deadline. The clone's creation predates the full
    // historical upload TTL; no committed UTC fact is backdated or rewritten.
    const uploadDate = g.day(5),
      uploadOffer = ok(
        await call(
          customer,
          "bookable_availability",
          { ...query, local_date: uploadDate },
          uploadDate,
        ),
        "upload-only fixture availability",
      );
    assert(uploadOffer.slots.length > 0);
    const uploadSourceAppointment = await command(
      customer,
      create(uploadOffer),
      uploadDate,
    );
    await cancel(uploadSourceAppointment);
    const uploadNow = (
      await observer.query("select clock_timestamp() value")
    ).rows[0].value.getTime();
    uploadOnly = await historical.historical(
      uploadSourceAppointment.appointment_id,
      "pending_deposit",
      Math.round(
        (Date.parse(uploadOffer.slots[0].starts_at) -
          Math.floor(uploadNow / 60000) * 60000) /
          60000,
      ),
      120,
    );
    const uploadDetail = ok(
      await call(customer, "booking_appointment_detail", {
        appointment_id: uploadOnly.appointment_id,
        shop_id: null,
      }),
      "upload-only fixture detail",
    );
    const uploadAttempt = uploadDetail.deposit.current_attempt;
    assert(uploadAttempt);
    const uploadSource = ok(
      await call(customer, "booking_receipt_reserve", {
        request_id: randomUUID(),
        appointment_id: uploadOnly.appointment_id,
        attempt_id: uploadAttempt.attempt_id,
        expected_version: uploadOnly.version,
        expected_attempt_version: uploadAttempt.version,
        mime: "application/pdf",
        byte_size: bytes.length,
        digest: createHash("sha256").update(bytes).digest("hex"),
      }),
      "genuine source for historical upload TTL",
    );
    assert.equal(
      ok(
        await f.rpc(customer.session, "booking_receipt_abandon", {
          asset_id: uploadSource.asset_id,
        }),
        "explicit source reservation abandonment",
      ).abandoned,
      true,
    );
    // The source remains cancelled and immutable. The separately identified clone
    // has an old creation time and a near future deadline; no clock, policy,
    // committed appointment, or immutable deposit term is rewritten.
    const dbNow = (
      await observer.query("select clock_timestamp() value")
    ).rows[0].value.getTime();
    const startMinutes = Math.round(
      (Date.parse(offer.slots[0].starts_at) -
        Math.floor(dbNow / 60000) * 60000) /
        60000,
    );
    fixture = await historical.historical(
      source.appointment_id,
      "pending_deposit",
      startMinutes,
      0.25,
    );
    reservation = ok(
      await call(customer, "booking_receipt_reserve", {
        request_id: randomUUID(),
        appointment_id: fixture.appointment_id,
        attempt_id: fixture.attempt_id,
        expected_version: 1,
        expected_attempt_version: 1,
        mime: "application/pdf",
        byte_size: bytes.length,
        digest: createHash("sha256").update(bytes).digest("hex"),
      }),
      "genuine deadline-limited upload reservation",
    );
    assert.equal(reservation.state, "reserved");
    await f.db.query("begin");
    try {
      await f.db.query(
        "grant maw3ady_booking_receipt to postgres with inherit true,set true",
      );
      await f.db.query("select set_config('request.jwt.claims',$1,true)", [
        JSON.stringify(claims(customer.session)),
      ]);
      // INSERT a new labelled fixture; the genuine source's bytes and UTC facts
      // remain intact. The reservation uses the full approved 15-minute TTL.
      uploadFixture = (
        await f.db.query(
          "with timing as(select clock_timestamp()+interval '15 seconds' expires) insert into maw3ady_private.booking_receipt_assets(id,shop_id,appointment_id,deposit_id,attempt_id,uploader_user_id,request_id,payload_hash,expected_appointment_version,expected_attempt_version,object_key,byte_size,mime,digest,state,reserved_at,expires_at) select $2::uuid,shop_id,appointment_id,deposit_id,attempt_id,uploader_user_id,$3,payload_hash,expected_appointment_version,expected_attempt_version,shop_id::text||'/'||appointment_id::text||'/'||attempt_id::text||'/'||$2::text||'.pdf',byte_size,mime,digest,'reserved',timing.expires-interval '15 minutes',timing.expires from maw3ady_private.booking_receipt_assets cross join timing where id=$1 and state='abandoned' returning id,appointment_id,attempt_id,reserved_at,expires_at",
          [uploadSource.asset_id, randomUUID(), randomUUID()],
        )
      ).rows[0];
      assert(uploadFixture, "separate historical upload tuple inserted");
      await f.db.query("revoke maw3ady_booking_receipt from postgres");
      await f.db.query("commit");
    } catch (error) {
      await f.db.query("rollback");
      throw error;
    }
    assert.equal(
      uploadFixture.expires_at - uploadFixture.reserved_at,
      15 * 60000,
    );
    assert(
      Date.parse(uploadAttempt.payment_deadline) -
        uploadFixture.expires_at.getTime() >
        60 * 60000,
    );
    uploadFixture = {
      ...uploadFixture,
      sourceAssetId: uploadSource.asset_id,
      sourceAppointmentId: uploadSourceAppointment.appointment_id,
      historical_fixture: true,
    };
    const initial = (
      await observer.query(
        "select a.status,a.version,t.payment_deadline,r.starts_at,r.occupied_ends_at,u.state upload_state,u.reserved_at,u.expires_at,(a.status='pending_deposit' and t.payment_deadline>clock_timestamp()) holds_by_contract,(select count(distinct resource_id)::int from public.appointment_resources ar where ar.appointment_id=a.id and ar.revision=a.current_revision) resource_count,(select h.details->>'historical_fixture' from public.appointment_history h where h.appointment_id=a.id and h.operation='create') historical_fixture from public.appointments a join public.appointment_revisions r on r.appointment_id=a.id and r.revision=a.current_revision join public.deposit_attempts t on t.id=$2 join maw3ady_private.booking_receipt_assets u on u.id=$3 where a.id=$1",
        [fixture.appointment_id, fixture.attempt_id, reservation.asset_id],
      )
    ).rows[0];
    assert.equal(initial.status, "pending_deposit");
    assert.equal(
      initial.holds_by_contract,
      true,
      "historical fixture is still live before the unattended deadline",
    );
    assert.equal(initial.resource_count, 2);
    assert.equal(initial.historical_fixture, "true");
    assert.equal(
      initial.expires_at.getTime(),
      initial.payment_deadline.getTime(),
    );
    assert(
      initial.expires_at.getTime() - initial.reserved_at.getTime() <=
        15 * 60000,
    );
    // A reserved byte tuple is enough for reservation expiry. No Storage object
    // is uploaded, so this lane introduces no orphan file or file cleanup duty.
    assert.equal(
      (
        await observer.query(
          "select count(*)::int count from storage.objects where bucket_id='deposit-receipts' and name=$1",
          [reservation.object_key],
        )
      ).rows[0].count,
      0,
    );
    armedAt = (await observer.query("select clock_timestamp() value")).rows[0]
      .value;
    observations.push({
      phase: "armed",
      sourceAppointment: source.appointment_id,
      fixtureAppointment: fixture.appointment_id,
      assetId: reservation.asset_id,
      armedAt,
      initial,
      uploadFixture,
    });
    console.log(
      "Booking scheduler: isolated deadline armed; observing unattended workers only",
    );

    stage = "unattended expiry and delivery observation";
    const until = Date.now() + 90000;
    let final,
      uploadFinal,
      runs = [],
      completed = false;
    while (Date.now() < until) {
      final = (
        await observer.query(
          "select clock_timestamp() observed_at,a.status,a.version,a.cancellation_reason_code,(a.status='pending_deposit' and t.payment_deadline>clock_timestamp()) holds_by_contract,t.review_state,t.settlement,u.state upload_state,u.ended_at,(select count(*)::int from public.appointment_history h where h.appointment_id=a.id and h.operation='deposit_expired') expiry_history,(select count(*)::int from maw3ady_private.booking_audit h where h.appointment_id=a.id and h.operation='deposit_expired') expiry_audit,(select count(*)::int from maw3ady_private.booking_notification_intents i where i.appointment_id=a.id and i.operation='deposit_expired') expiry_intents,(select count(*)::int from public.booking_notifications n where n.appointment_id=a.id and n.operation='deposit_expired') expiry_notifications,(select count(*)::int from maw3ady_private.booking_notification_intents i join maw3ady_private.booking_notification_delivery d on d.intent_id=i.id where i.appointment_id=a.id and i.operation='deposit_expired' and d.state='delivered') expiry_delivered from public.appointments a join public.deposit_attempts t on t.id=$2 join maw3ady_private.booking_receipt_assets u on u.id=$3 where a.id=$1",
          [fixture.appointment_id, fixture.attempt_id, reservation.asset_id],
        )
      ).rows[0];
      uploadFinal = (
        await observer.query(
          "select a.status,a.version,t.version attempt_version,t.review_state,t.payment_deadline,u.state,u.ended_at,u.expires_at,(u.reserved_at>=a.created_at) historical_order_valid,(select count(*)::int from public.appointment_history h where h.appointment_id=a.id) history_count,(select count(*)::int from storage.objects o where o.bucket_id='deposit-receipts' and o.name=u.object_key) storage_objects from public.appointments a join public.deposit_attempts t on t.id=$2 join maw3ady_private.booking_receipt_assets u on u.id=$3 where a.id=$1",
          [
            uploadOnly.appointment_id,
            uploadAttempt.attempt_id,
            uploadFixture.id,
          ],
        )
      ).rows[0];
      assert.equal(uploadFinal.status, "pending_deposit");
      assert.equal(uploadFinal.version, uploadOnly.version);
      assert.equal(uploadFinal.attempt_version, uploadAttempt.version);
      assert.equal(uploadFinal.review_state, "pending");
      assert.equal(uploadFinal.history_count, 1);
      assert.equal(uploadFinal.historical_order_valid, true);
      assert.equal(uploadFinal.storage_objects, 0);
      runs = (
        await observer.query(
          "select d.jobid,j.jobname,d.runid,d.job_pid,d.status,d.return_message,d.start_time,d.end_time from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname=any($1::text[]) and d.start_time>=$2 order by d.runid",
          [jobNames, armedAt],
        )
      ).rows;
      observations.push({
        ...final,
        uploadOnly: uploadFinal,
        runCounts: Object.fromEntries(
          jobNames.map((name) => [
            name,
            runs.filter(
              (run) => run.jobname === name && run.status === "succeeded",
            ).length,
          ]),
        ),
      });
      assert.equal(
        final.expiry_history <= 1,
        true,
        "unattended expiry creates at most one history event",
      );
      assert.equal(
        final.expiry_notifications <= 2,
        true,
        "one customer and one owner notification at most",
      );
      assert(
        !runs.some((run) => run.status === "failed"),
        "an owned unattended cron run failed; first diagnostics retained",
      );
      const repeatedRuns = jobNames.every(
        (name) =>
          runs.filter(
            (run) => run.jobname === name && run.status === "succeeded",
          ).length >= 2,
      );
      if (
        final.status === "cancelled" &&
        !final.holds_by_contract &&
        final.upload_state === "abandoned" &&
        final.expiry_history === 1 &&
        final.expiry_audit === 1 &&
        final.expiry_intents === 2 &&
        final.expiry_notifications === 2 &&
        final.expiry_delivered === 2 &&
        uploadFinal.state === "abandoned" &&
        repeatedRuns
      ) {
        completed = true;
        break;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(2500, Math.max(1, until - Date.now()))),
      );
    }
    assert(
      completed,
      "unattended expiry, notification delivery and repeated cron successes did not complete within 90 seconds",
    );
    assert.equal(final.version, 2);
    assert.equal(final.cancellation_reason_code, "deposit_expiry");
    assert.equal(final.review_state, "released");
    assert.equal(final.settlement, "none");
    assert.equal(
      uploadFinal.ended_at.getTime(),
      uploadFinal.expires_at.getTime(),
    );
    assert(
      runs
        .filter((run) => run.status === "succeeded")
        .every(
          (run) =>
            Number.isInteger(run.job_pid) &&
            run.job_pid !== baseline.observerPid,
        ),
    );
    const notificationRows = (
      await observer.query(
        "select i.id,i.recipient_user_id,i.recipient_kind,i.channel,count(n.intent_id)::int copies from maw3ady_private.booking_notification_intents i left join public.booking_notifications n on n.intent_id=i.id where i.appointment_id=$1 and i.operation='deposit_expired' group by i.id order by i.recipient_kind",
        [fixture.appointment_id],
      )
    ).rows;
    assert.deepEqual(
      notificationRows.map((row) => [row.recipient_kind, row.copies]),
      [
        ["customer", 1],
        ["owner", 1],
      ],
    );
    checks.push(
      "unattended scheduled expiry cancels once, releases two retained resource allocations and the deposit hold, abandons the deadline-limited upload reservation, and emits exactly one history/audit event",
    );
    checks.push(
      "all three migration-owned jobs succeed at least twice on independent worker backends; the local in-app sink delivers one customer and one owner expiry notification without duplicates",
    );
    checks.push(
      "the separate upload-expiry job abandons a labelled historical full-15-minute reservation at expires_at while its separately cloned future-deadline appointment, deposit version and history stay unchanged",
    );

    stage = "released occupancy can be booked again";
    const released = ok(
      await call(customer, "bookable_availability", query, c.date),
      "post-cron availability",
    );
    assert(
      released.slots.some(
        (slot) => slot.starts_at === offer.slots[0].starts_at,
      ),
      "the original computed time is available after unattended expiry",
    );
    const rebooked = await command(
      customer,
      { ...create(released), starts_at: offer.slots[0].starts_at },
      c.date,
    );
    assert.equal(rebooked.status, "pending_deposit");
    const allocation = (
      await observer.query(
        "select count(distinct resource_id)::int count from public.appointment_resources where appointment_id=$1",
        [rebooked.appointment_id],
      )
    ).rows[0];
    assert.equal(allocation.count, 2);
    await cancel(rebooked);
    await cancel(uploadOnly);
    checks.push(
      "a fresh genuine booking transaction reuses the released time with the complete two-resource quantity, then the fixture owner cancels it",
    );
    const jobsAfter = (
      await observer.query(
        "select jobid,jobname,schedule,command,database,username,active from cron.job where jobname=any($1::text[]) order by jobname",
        [jobNames],
      )
    ).rows;
    assert.deepEqual(
      jobsAfter,
      baseline.jobs,
      "this acceptance lane preserves all three scheduler configurations",
    );
    const result = {
      passed: true,
      checks,
      baseline,
      observations,
      runs,
      notificationRows,
      uploadFixture,
      uploadFinal,
      limits: [
        "The first upload reservation ends at the earlier deposit deadline. A separate inserted historical reservation spans the full 15-minute TTL and reaches its final 15 seconds naturally; the entire 15-minute duration is not waited out.",
        "The receipt tuple was reserved through genuine authorization but no Storage bytes were written.",
      ],
    };
    await fs.writeFile(
      path.join(options.artifactDir, "booking-scheduler-results.json"),
      JSON.stringify(result, null, 2),
      { flag: "wx" },
    );
    return result;
  } catch (error) {
    await fs
      .writeFile(
        path.join(options.artifactDir, "booking-scheduler-first-failure.json"),
        JSON.stringify(
          {
            stage,
            checks,
            baseline,
            fixture,
            assetId: reservation?.asset_id,
            uploadFixture,
            armedAt,
            observations,
            error: {
              name: error.name,
              code: error.code,
              message: f.secrets
                .filter(Boolean)
                .reduce(
                  (value, secret) => value.replaceAll(secret, "[redacted]"),
                  String(error.message),
                )
                .slice(0, 1200),
            },
          },
          null,
          2,
        ),
        { flag: "wx" },
      )
      .catch(() => {});
    throw error;
  } finally {
    await Promise.allSettled([
      historical?.close(),
      observer?.end(),
      f.db.end(),
    ]);
    options.assertCleanDiagnostics(f.secrets);
  }
}
