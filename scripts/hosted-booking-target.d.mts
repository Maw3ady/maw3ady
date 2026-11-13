export interface HostedTarget {
  readonly manifest: Readonly<Record<string, unknown>>;
  readonly credentials: Readonly<{
    apiUrl: string;
    publishableKey: string;
    secretKey: string;
    databaseUrl: string;
    databaseCa?: string;
  }>;
  readonly apiUrl: string;
  readonly appUrl: string;
  readonly expires: number;
}
export const persistentProject: string;
export const isolatedProject: string;
export const acceptanceOrganization: string;
export function authorizeHostedTarget(
  manifest: unknown,
  credentials: unknown,
  now?: number,
): HostedTarget;
export function authorizeDiagnosticTarget(
  manifest: unknown,
  credentials: unknown,
  approval: unknown,
  now?: number,
  creationLease?: object,
): HostedTarget;
export function authorizeDiagnosticDisposal(
  manifest: unknown,
  credentials: unknown,
  approval: unknown,
  now?: number,
): HostedTarget;
export function authorizeCreationDisposal(
  proof: unknown,
  approval: unknown,
): Omit<HostedTarget, "credentials">;
export function authorizeReceiptDisposal(
  manifest: unknown,
  approval: unknown,
): Omit<HostedTarget, "credentials">;
export function assertDiagnosticTarget(
  target: unknown,
): Omit<HostedTarget, "credentials">;
export function quarantineDiagnosticTarget(target: unknown): void;
export function assertHostedTarget(
  target: unknown,
  operation?: string,
  now?: number,
): HostedTarget;
export function assertHostedOptions(
  options: unknown,
  operation?: string,
): HostedTarget;
export interface DatabaseOptions {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: { rejectUnauthorized: true; ca?: string };
  connectionTimeoutMillis: number;
  application_name: string;
}
export interface FixtureClient {
  connect(): Promise<unknown>;
  query(...args: unknown[]): Promise<unknown>;
  on?(event: "error", listener: (error: { code?: unknown }) => void): unknown;
}
export interface HostedConnect {
  (): Promise<FixtureClient>;
  failures(): { code: string | null; message: string }[];
  assertHealthy(): void;
  closeOwned(): Promise<void>;
}
export function databaseOptions(target: unknown): DatabaseOptions;
export function guardedConnect(
  target: unknown,
  makeClient: (options: DatabaseOptions) => FixtureClient,
): HostedConnect;
export function assertHostedConnect(target: unknown, connect: unknown): void;
export function guardedHostedFetch(
  target: unknown,
  transport?: typeof fetch,
): typeof fetch;
export function hostedRequest(
  target: unknown,
  route: string,
  options?: RequestInit,
  transport?: typeof fetch,
): Promise<Response>;
