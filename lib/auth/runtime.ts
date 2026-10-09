import "server-only";
import { createHmac } from "node:crypto";
import { LocalRateLimiter } from "./policy";
import { authConfig } from "./config";

type LocalRuntime = { limiter: LocalRateLimiter; grants: Map<string, number> };
const processScope = globalThis as typeof globalThis & {
  maw3adyAuthRuntime?: LocalRuntime;
};
const runtime = (processScope.maw3adyAuthRuntime ??= {
  limiter: new LocalRateLimiter(),
  grants: new Map(),
});

export function permitAttempt(
  operation: string,
  identity: string,
  maximum: number,
  windowMs: number,
  cooldownMs = 0,
) {
  const key = createHmac("sha256", authConfig().secret)
    .update(`${operation}:${identity}`)
    .digest("hex");
  return (
    runtime.limiter.take("global", 500, 900_000) &&
    runtime.limiter.take(key, maximum, windowMs, cooldownMs)
  );
}

function expireGrants() {
  for (const [key, expires] of runtime.grants)
    if (expires <= Date.now()) runtime.grants.delete(key);
}

export function issueGrant(nonce: string, expires: number) {
  expireGrants();
  if (runtime.grants.size >= 4096) return false;
  runtime.grants.set(nonce, expires);
  return true;
}

export function hasGrant(nonce: string) {
  expireGrants();
  return runtime.grants.has(nonce);
}

export function consumeGrant(nonce: string) {
  expireGrants();
  // Delete synchronously before the provider request: concurrent/replayed reset
  // actions cannot consume the same server-issued recovery grant twice.
  return runtime.grants.delete(nonce);
}
