export function disposeUnpreparedCreation(options: {
  root: string;
  creationDirectory: string;
  disposalDirectory: string;
  approval: unknown;
  accessToken: string;
  transport: (url: string, init: RequestInit) => Promise<Response>;
}): Promise<{
  projectRef: string;
  deleted: boolean;
  workloadAuthorized: false;
}>;
