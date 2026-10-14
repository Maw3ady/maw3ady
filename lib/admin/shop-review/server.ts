import "server-only";
import { adminIdentity } from "../server";
import { cursorSchema, detailSchema, queueSchema } from "./policy";
import { z } from "zod";

export async function loadReviewQueue(cursor: unknown = null, pageSize = 25) {
  const parsed = cursorSchema.nullable().safeParse(cursor);
  if (
    !parsed.success ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 50
  )
    return null;
  try {
    const identity = await adminIdentity();
    if (identity?.access !== "ready") return null;
    const { data, error } = await identity.client.rpc(
      "admin_shop_application_queue",
      { cursor: parsed.data, page_size: pageSize },
    );
    const checked = queueSchema.safeParse(data);
    return !error && checked.success ? checked.data : null;
  } catch {
    return null;
  }
}
export async function loadReviewDetail(shopId: unknown) {
  const id = z.uuid().safeParse(shopId);
  if (!id.success) return null;
  try {
    const identity = await adminIdentity();
    if (identity?.access !== "ready") return null;
    const { data, error } = await identity.client.rpc(
      "admin_shop_application_detail",
      { shop_id: id.data },
    );
    const checked = detailSchema.safeParse(data);
    return !error && checked.success ? checked.data : null;
  } catch {
    return null;
  }
}
