import assert from "node:assert/strict";

// SQL predicate evidence, distinct from the surrounding genuine HTTP sessions.
// Every denied call uses its actual minimum exposed role. Internal jobs use the
// same named database operator role as the installed scheduler.
export async function checkReceiptIsolation(connect) {
  const db = await connect();
  const targets = [
    ["authenticated", "public.booking_receipt_reserve('{}'::jsonb)"],
    [
      "service_role",
      "public.booking_receipt_finalize('{}'::jsonb,'{}'::jsonb)",
    ],
    ["authenticated", "public.booking_receipt_abandon(null::uuid)"],
    ["service_role", "public.booking_receipt_orphans(25)"],
    ["service_role", "public.booking_receipt_removed(null::uuid)"],
    ["service_role", "public.booking_notification_claim(25)"],
    [
      "service_role",
      "public.booking_notification_deliver(null::uuid,null::uuid)",
    ],
    ["postgres", "maw3ady_private.booking_expire(50)"],
    ["postgres", "maw3ady_private.booking_expire_uploads(25)"],
    ["postgres", "maw3ady_private.booking_deliver_notifications()"],
  ];
  try {
    for (const isolation of ["repeatable read", "serializable"])
      for (const [role, call] of targets) {
        await db.query(`begin isolation level ${isolation}`);
        try {
          await db.query(`set local role ${role}`);
          await assert.rejects(db.query(`select ${call}`), {
            code: "PT503",
            message: "temporarily_unavailable",
          });
        } finally {
          await db.query("rollback");
        }
      }
    return targets.length * 2;
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
