import assert from "node:assert/strict";

export async function bounded(action, milliseconds = 17000) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(action),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(Error("owned fixture cleanup deadline")),
          milliseconds,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function closeFixtureClient(client) {
  if (!client) return;
  try {
    await bounded(() => client.end(), 6000);
  } finally {
    // A stuck close must not retain locks on this owned disposable connection.
    if (client.connection?.stream && !client.connection.stream.destroyed)
      client.connection.stream.destroy();
  }
}

export async function fixtureCleanup(steps, primaryFailure, timeout = 17000) {
  const failures = [];
  for (const [label, action] of steps) {
    try {
      await bounded(action, timeout);
    } catch {
      failures.push(label);
    }
  }
  if (!failures.length) return;
  const message = "Owned fixture cleanup failures: " + failures.join(", ");
  if (primaryFailure) {
    primaryFailure.message += "; " + message;
    return; // Preserve the already-thrown primary error and its original stack.
  }
  throw Error(message);
}

if (process.argv.includes("--selftest")) {
  const order = [],
    primary = Error("original assertion"),
    original = primary.message;
  await fixtureCleanup(
    [
      [
        "release failed",
        async () => {
          order.push("release");
          throw Error("fixture failure");
        },
      ],
      ["settle timed out", () => new Promise(() => {})],
      [
        "restore",
        async () => {
          order.push("restore");
        },
      ],
      [
        "close",
        async () => {
          order.push("close");
        },
      ],
    ],
    primary,
    20,
  );
  assert.deepEqual(order, ["release", "restore", "close"]);
  assert(primary.message.startsWith(original));
  assert(primary.message.includes("release failed, settle timed out"));
  await assert.rejects(
    fixtureCleanup(
      [
        [
          "restore",
          async () => {
            throw Error();
          },
        ],
      ],
      null,
    ),
    /restore/,
  );
  console.log(
    "Fixture cleanup: independent attempts, bounded wait, original failure preserved, standalone cleanup failure fails acceptance",
  );
}
