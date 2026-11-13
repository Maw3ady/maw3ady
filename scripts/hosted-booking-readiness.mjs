import assert from "node:assert/strict";
import {
  assertHostedTarget,
  assertHostedConnect,
  hostedRequest,
} from "./hosted-booking-target.mjs";
import { databaseClockSql } from "./booking-readiness.mjs";

// Hosted transport/database evidence, not an assertion about managed guest NTP
// or the retired local Windows/WSL gate. No OS command or clock write is used.
export function assessHostedSample(first, previous, current) {
  const value = current.value;
  for (const field of [
    "backend_pid",
    "database_name",
    "current_user",
    "postmaster_started",
    "transaction_us",
  ])
    assert.equal(
      value[field],
      first.value[field],
      "Hosted database/session identity changed",
    );
  assert.equal(value.transaction_read_only, "on");
  assert.equal(value.database_name, "postgres");
  assert.equal(value.current_user, "postgres");
  const clock = BigInt(value.clock_us) * 1000n;
  assert(current.afterNs > current.beforeNs);
  assert(
    current.afterMs >= current.beforeMs,
    "Host UTC moved backward during a read",
  );
  const comparisons = [];
  if (previous) {
    assert(
      current.beforeMs >= previous.afterMs,
      "Host UTC moved backward between reads",
    );
    for (const prior of [previous, first]) {
      const elapsed = clock - BigInt(prior.value.clock_us) * 1000n;
      const low = current.beforeNs - prior.afterNs,
        high = current.afterNs - prior.beforeNs;
      assert(elapsed > 0n, "Hosted database clock stalled or moved backward");
      assert(
        elapsed >= low - 1000n && elapsed <= high + 1000n,
        "Database rate outside host monotonic latency bounds",
      );
      comparisons.push({
        lowerNs: String(low),
        upperNs: String(high),
        elapsedNs: String(elapsed),
      });
    }
  }
  return comparisons;
}

export function intersectHostedOffset(previous, sample) {
  const clock = BigInt(sample.value.clock_us) * 1000n;
  const lower = clock - BigInt(sample.afterMs + 1) * 1000000n - 1000n;
  const upper = clock - BigInt(sample.beforeMs) * 1000000n + 1000n;
  const result = previous
    ? {
        lowerNs: previous.lowerNs > lower ? previous.lowerNs : lower,
        upperNs: previous.upperNs < upper ? previous.upperNs : upper,
      }
    : { lowerNs: lower, upperNs: upper };
  assert(
    result.lowerNs <= result.upperNs,
    "Host/database offset changed beyond measured read uncertainty",
  );
  return result;
}

export function assessAuthDate(sample, beforeNs, afterNs, dateMs) {
  assert(Number.isFinite(dateMs) && afterNs > beforeNs);
  const clock = BigInt(sample.value.clock_us) * 1000n;
  const low = clock + beforeNs - sample.afterNs - 1000n;
  const high = clock + afterNs - sample.beforeNs + 1000n;
  const date = BigInt(dateMs) * 1000000n;
  assert(
    date <= high && date + 1000000000n >= low,
    "Auth gateway Date disagrees with database UTC over measured transport bounds",
  );
  return {
    databaseLowerNs: String(low),
    databaseUpperNs: String(high),
    httpDateLowerNs: String(date),
    httpDateUpperNs: String(date + 1000000000n),
  };
}

export function assessHostedToken(value, before, after) {
  assert(Number.isFinite(before) && Number.isFinite(after) && after >= before);
  assert(
    Number.isInteger(value.iat) && Number.isInteger(value.exp),
    "Integer genuine token times required",
  );
  assert(
    value.iat <= after + 0.000001 && value.iat + 1 >= before - 0.000001,
    "Genuine Auth issuer time disagrees with database UTC",
  );
  assert.equal(
    value.exp - value.iat,
    120,
    "Approved fixture token lifetime changed",
  );
  assert(
    value.exp > after,
    "Newly issued genuine token is already expired against database UTC",
  );
}

export async function hostedReadiness(
  target,
  connect,
  record,
  durationSeconds = 100,
) {
  assertHostedTarget(target);
  assertHostedConnect(target, connect);
  assert(durationSeconds >= 90 && durationSeconds <= 180);
  const db = await connect(),
    samples = [];
  let start, offset, authObservation;
  let first,
    previous,
    passed = false,
    failure;
  try {
    await db.query("begin read only");
    await db.query("set local statement_timeout='5s'");
    while (true) {
      const beforeNs = process.hrtime.bigint(),
        beforeMs = Date.now();
      start ??= beforeNs;
      const value = (await db.query(databaseClockSql)).rows[0];
      const afterMs = Date.now(),
        afterNs = process.hrtime.bigint();
      const sample = { beforeNs, afterNs, beforeMs, afterMs, value };
      first ??= sample;
      const retained = {
        ...sample,
        beforeNs: String(beforeNs),
        afterNs: String(afterNs),
        comparisons: [],
        accepted: false,
      };
      samples.push(retained);
      retained.comparisons = assessHostedSample(first, previous, sample);
      offset = intersectHostedOffset(offset, sample);
      retained.commonHostDatabaseOffsetNs = {
        lower: String(offset.lowerNs),
        upper: String(offset.upperNs),
      };
      retained.accepted = true;
      assert(
        Number(afterNs - start) / 1e9 <= 180,
        "Hosted observation exceeded 180 seconds",
      );
      previous = sample;
      if (Number(afterNs - start) / 1e9 >= durationSeconds) break;
      if (samples.length % 30 === 0)
        console.log(
          "Hosted readiness: bounded same-session observation continues",
        );
      await new Promise((resolve) => setTimeout(resolve, 1000));
      assert(
        Number(process.hrtime.bigint() - start) / 1e9 < 180,
        "Hosted observation exceeded 180 seconds",
      );
    }
    const before = process.hrtime.bigint();
    const response = await hostedRequest(target, "/auth/v1/settings", {
      headers: {
        apikey: target.credentials.publishableKey,
        "Cache-Control": "no-cache",
      },
    });
    const after = process.hrtime.bigint(),
      date = Date.parse(response.headers.get("date"));
    assert(
      Number(process.hrtime.bigint() - start) / 1e9 <= 180,
      "Hosted observation including Auth exceeded 180 seconds",
    );
    assert.equal(response.status, 200);
    assert(
      Number(response.headers.get("age") ?? "0") === 0,
      "Cached Auth time observation is not sufficient",
    );
    authObservation = assessAuthDate(previous, before, after, date);
    passed = true;
    return {
      passed,
      samples: samples.length,
      durationSeconds: Number(process.hrtime.bigint() - start) / 1e9,
      authDateConsistent: true,
      commonHostDatabaseOffsetMs: {
        lower: Number(offset.lowerNs) / 1e6,
        upper: Number(offset.upperNs) / 1e6,
      },
      scope:
        "Same hosted database/session; strict host monotonic transport bounds and stable measured Windows offset. Auth gateway Date is consistent with database UTC. This does not certify Windows synchronization, absolute UTC accuracy or managed guest clock discipline; genuine JWT issuance consistency is checked separately by the fixture adapter.",
    };
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    const cleanup = [];
    try {
      await db.query("rollback");
    } catch {
      cleanup.push("rollback failed");
    }
    try {
      await db.end();
    } catch {
      cleanup.push("connection close failed");
    }
    await record({
      passed: passed && cleanup.length === 0,
      samples,
      authObservation,
      cleanup,
      localClockRepair: false,
      managedGuestDisciplineVerified: false,
    });
    if (cleanup.length && !failure)
      throw new Error("Hosted readiness cleanup incomplete");
  }
}
