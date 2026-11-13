import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

export function isHostedExecutableSource(file) {
  return /^(scripts\/|tests\/|app\/|lib\/|components\/|types\/|supabase\/(?:migrations\/|(?:hosted-)?config\.toml$)|(?:package(?:-lock)?\.json|tsconfig\.json|.*\.config\.(?:ts|mjs)|middleware\.ts|next-env\.d\.ts|\.nvmrc|\.node-version)$)/.test(
    file,
  );
}

export async function snapshotHostedSources(root, files) {
  return Object.fromEntries(
    await Promise.all(
      [...new Set(files)].sort().map(async (file) => {
        try {
          const bytes = await fs.readFile(path.join(root, file));
          return [file, createHash("sha256").update(bytes).digest("hex")];
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
          return [file, null]; // Tracked deletion, not an omitted input.
        }
      }),
    ),
  );
}

export function assertHostedSourcesUnchanged(original, current, relevant) {
  const inputs = (values) =>
    Object.fromEntries(
      Object.entries(values).filter(([file]) => relevant(file)),
    );
  assert.deepEqual(
    inputs(current),
    inputs(original),
    "Acceptance executable inputs changed during the attempt",
  );
}
