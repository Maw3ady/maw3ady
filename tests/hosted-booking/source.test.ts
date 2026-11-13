import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import {
  snapshotHostedSources,
  assertHostedSourcesUnchanged,
  isHostedExecutableSource,
} from "../../scripts/hosted-booking-source.mjs";

it("retains tracked deletions and detects their recreation, source edits and new executable inputs", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "maw3ady-source-"));
  try {
    const files = ["page.tsx", "loading.tsx", "notes.md"];
    await fs.writeFile(path.join(root, "page.tsx"), "original");
    await fs.writeFile(path.join(root, "notes.md"), "before");
    const original = await snapshotHostedSources(root, files);
    expect(original["loading.tsx"]).toBeNull();
    const relevant = (file: string) => file.endsWith(".tsx");
    await fs.writeFile(path.join(root, "notes.md"), "after");
    expect(() =>
      assertHostedSourcesUnchanged(
        original,
        { ...original, "notes.md": "changed" },
        relevant,
      ),
    ).not.toThrow();
    await fs.writeFile(path.join(root, "loading.tsx"), "restored");
    const restored = await snapshotHostedSources(root, files);
    expect(() =>
      assertHostedSourcesUnchanged(original, restored, relevant),
    ).toThrow();
    expect(() =>
      assertHostedSourcesUnchanged(
        original,
        { ...original, "page.tsx": "changed" },
        relevant,
      ),
    ).toThrow();
    expect(() =>
      assertHostedSourcesUnchanged(
        original,
        { ...original, "new.tsx": "added" },
        relevant,
      ),
    ).toThrow();
  } finally {
    for (const file of await fs.readdir(root))
      await fs.unlink(path.join(root, file));
    await fs.rmdir(root);
  }
});

it("rejects changes to runtime/build configuration while allowing documentation updates", () => {
  for (const file of [
    "tsconfig.json",
    "next.config.ts",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "eslint.config.mjs",
    "package.json",
    "package-lock.json",
    "middleware.ts",
    "next-env.d.ts",
    ".nvmrc",
    ".node-version",
    "supabase/config.toml",
    "supabase/hosted-config.toml",
  ]) {
    expect(
      () =>
        assertHostedSourcesUnchanged(
          { [file]: "before", "README.md": "before" },
          { [file]: "after", "README.md": "after" },
          isHostedExecutableSource,
        ),
      file,
    ).toThrow("Acceptance executable inputs changed");
  }
  expect(() =>
    assertHostedSourcesUnchanged(
      { "tsconfig.json": "same", "README.md": "before" },
      { "tsconfig.json": "same", "README.md": "after" },
      isHostedExecutableSource,
    ),
  ).not.toThrow();
});
