import { createHmac } from "node:crypto";

// Test-only RFC 6238 SHA-1 implementation. Never used by application code.
export function totp(secret, milliseconds = Date.now()) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of secret.replace(/=+$/, "").toUpperCase()) {
    const n = alphabet.indexOf(c);
    if (n < 0) throw new Error("Invalid test TOTP material");
    bits += n.toString(2).padStart(5, "0");
  }
  const key = Buffer.from(
    (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)),
  );
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(milliseconds / 30000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  const offset = mac[19] & 15;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(
    6,
    "0",
  );
}
export async function nextTotp(secret) {
  await new Promise((resolve) =>
    setTimeout(resolve, 30000 - (Date.now() % 30000) + 200),
  );
  return totp(secret);
}
