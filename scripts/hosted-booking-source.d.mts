export function isHostedExecutableSource(file: string): boolean;
export function snapshotHostedSources(
  root: string,
  files: string[],
): Promise<Record<string, string | null>>;
export function assertHostedSourcesUnchanged(
  original: Record<string, string | null>,
  current: Record<string, string | null>,
  relevant: (file: string) => boolean,
): void;
