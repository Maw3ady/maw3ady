import assert from "node:assert/strict";
import { assertHostedTarget } from "./hosted-booking-target.mjs";

// The caller injects one owned target and a trusted server credential. Never
// discover a target, enumerate bucket prefixes, adopt files, or log signed URLs.
export async function cleanupBookingReceipts({
  apiUrl,
  serviceRoleKey,
  batchSize = 25,
  allowedAssetIds,
  removeObject,
  hostedTarget,
}) {
  const origin = new URL(apiUrl);
  if (hostedTarget) {
    const target = assertHostedTarget(hostedTarget, "storage-cleanup");
    assert.equal(origin.origin, target.apiUrl);
    assert(
      serviceRoleKey === target.credentials.secretKey,
      "Owned server credential required",
    );
    assert(
      allowedAssetIds instanceof Set && allowedAssetIds.size > 0,
      "Hosted cleanup needs exact owned asset IDs",
    );
  } else
    assert(
      origin.protocol === "http:" &&
        origin.hostname === "127.0.0.1" &&
        origin.port &&
        !origin.username &&
        !origin.password &&
        origin.pathname === "/" &&
        !origin.search &&
        !origin.hash,
      "owned loopback target required",
    );
  assert(
    typeof serviceRoleKey === "string" && serviceRoleKey.length > 20,
    "trusted maintenance credential required",
  );
  assert(Number.isInteger(batchSize) && batchSize >= 1 && batchSize <= 25);
  const signal = AbortSignal.timeout(30000),
    headers = {
      apikey: serviceRoleKey,
      ...(!hostedTarget ? { Authorization: `Bearer ${serviceRoleKey}` } : {}),
      "Content-Type": "application/json",
    };
  async function rpc(name, args) {
    if (hostedTarget) assertHostedTarget(hostedTarget, "storage-cleanup");
    const response = await fetch(`${origin.origin}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers,
      body: JSON.stringify(args),
      signal,
      redirect: "error",
    });
    assert(response.ok, "owned receipt maintenance RPC failed");
    return response.json();
  }
  const candidates = await rpc("booking_receipt_orphans", {
    batch_size: batchSize,
  });
  assert(
    Array.isArray(candidates) && candidates.length <= batchSize,
    "bounded orphan candidates required",
  );
  for (const item of candidates) {
    assert(
      item &&
        Object.keys(item).sort().join(",") === "asset_id,object_key" &&
        /^[a-f\d-]{36}$/.test(item.asset_id) &&
        /^[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\/[a-f\d-]{36}\.(png|jpg|webp|pdf)$/.test(
          item.object_key,
        ),
      "exact recorded orphan identity required",
    );
    if (allowedAssetIds)
      assert(
        allowedAssetIds.has(item.asset_id),
        "orphan does not belong to this acceptance fixture",
      );
  }
  const removed = [],
    failed = [];
  for (const item of candidates) {
    if (hostedTarget) assertHostedTarget(hostedTarget, "storage-cleanup");
    try {
      if (removeObject) await removeObject(item.object_key, signal);
      else {
        const response = await fetch(
          `${origin.origin}/storage/v1/object/deposit-receipts`,
          {
            method: "DELETE",
            headers,
            body: JSON.stringify({ prefixes: [item.object_key] }),
            signal,
            redirect: "error",
          },
        );
        assert(response.ok, "owned receipt deletion failed");
      }
      assert(
        (await rpc("booking_receipt_removed", { asset_id: item.asset_id })) ===
          true,
        "orphan completion failed",
      );
      removed.push(item.asset_id);
    } catch {
      failed.push(item.asset_id);
    }
  }
  return { candidates: candidates.length, removed, failed };
}
