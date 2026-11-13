export interface ProjectIdentity {
  ref: string;
  organizationSlug: string;
  name: string;
  region: string;
  createdAt: string;
}
export interface CreatedProject extends ProjectIdentity {
  status: string;
}
export interface ProjectDetail extends CreatedProject {
  database: {
    host: string;
    version: string;
    postgres_engine: string;
    release_channel: string;
  };
}
export const consumedDiagnosticProject: string;
export function approvalCheck(approval: unknown, now: number): void;
export function creationLeaseRemaining(
  lease: object,
  proof: unknown,
  approval: unknown,
): number;
export function surrenderCreationLease(lease: object): Promise<void>;
export function creationDisposalClock(lease: object): {
  elapsedMs: number | null;
  beforeDeadline: boolean | null;
};
export function normalizeProjectReference(body: unknown): string;
export function normalizeProjectIdentity(body: unknown): ProjectIdentity;
export function normalizeCreateProject(body: unknown): CreatedProject;
export function normalizeProjectDetail(body: unknown): ProjectDetail;
export function safeCreationFailure(error: unknown): {
  code: string;
  stage: string;
  operation: string;
  fields: readonly { field: string; expected?: string; actual: string }[];
};
export function ensureEvidenceDirectory(
  root: string,
  directory: string,
  exclusive?: boolean,
): Promise<string>;
export function validateCreationProof(
  proof: unknown,
  approval: unknown,
): {
  project: CreatedProject;
  anchor: number;
  workBy: number;
  deleteBy: number;
};
export const validateCreationReceipt: typeof validateCreationProof;
export function prepareDiagnosticCreation(options: {
  root: string;
  directory: string;
  approval: unknown;
  databasePassword: string;
  request: (input: {
    method: "GET" | "POST";
    route: string;
    body?: unknown;
  }) => Promise<{ status: number; body: unknown; requestId?: string }>;
  wallNow?: () => number;
  monotonicNow?: () => number;
}): Promise<{ proof: unknown; lease: object }>;
export function consumeCreationLease(
  lease: object,
  proof: unknown,
  approval: unknown,
): () => void;
