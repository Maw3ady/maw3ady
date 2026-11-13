export function disposeUnpreparedCreation(options: {
  root: string;
  creationDirectory: string;
  disposalDirectory: string;
  approval: unknown;
  accessToken: string;
  transport: (url: string, init: RequestInit) => Promise<Response>;
  verifyExternalEvidence?: () => Promise<void>;
  disposalClock?: () => {
    elapsedMs: number | null;
    beforeDeadline: boolean | null;
  };
  observationDirectory?: string;
}): Promise<{
  projectRef: string;
  deleted: boolean;
  workloadAuthorized: false;
  disposal: unknown;
}>;
