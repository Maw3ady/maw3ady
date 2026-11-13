import assert from "node:assert/strict";

export async function verifyReceiptPrivileges(db) {
  const signature = "maw3ady_private.service_text(text,integer,integer)";
  for (const role of ["anon", "authenticated", "service_role"])
    assert.equal(
      (
        await db.query(
          "select has_function_privilege($1,$2,'execute') allowed",
          [role, signature],
        )
      ).rows[0].allowed,
      false,
      `${role} cannot execute the private text validator`,
    );
  // Membership is temporary, inside the caller's rollback-only transaction.
  await db.query(
    "grant maw3ady_booking_receipt to postgres with inherit false,set true",
  );
  await db.query("set local role maw3ady_booking_receipt");
  try {
    assert.deepEqual(
      (
        await db.query(
          "select maw3ady_private.service_text('Fictional receipt note',1,1000) valid,maw3ady_private.service_text('',1,1000) empty,maw3ady_private.service_text(repeat('x',1001),1,1000) oversized",
        )
      ).rows,
      [{ valid: true, empty: false, oversized: false }],
    );
  } finally {
    // A failing query aborts the transaction; its caller must roll back.
    await db.query("reset role").catch(() => {});
  }
  return [
    "receipt role executes the appointment text constraint validator; empty/oversized text remains invalid and anonymous/authenticated/service API roles remain denied",
  ];
}

export async function run(connect) {
  const db = await connect();
  try {
    await db.query("begin");
    return await verifyReceiptPrivileges(db);
  } finally {
    await db.query("rollback");
    await db.end();
  }
}
