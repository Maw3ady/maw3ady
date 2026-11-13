export interface HostedSample {
  beforeNs: bigint;
  afterNs: bigint;
  beforeMs: number;
  afterMs: number;
  value: {
    backend_pid: number;
    database_name: string;
    current_user: string;
    postmaster_started: string;
    transaction_us: string;
    transaction_read_only: string;
    clock_us: string;
  };
}
export function assessHostedToken(
  value: { iat: number; exp: number },
  before: number,
  after: number,
): void;
export function assessHostedSample(
  first: HostedSample,
  previous: HostedSample | undefined,
  current: HostedSample,
): { lowerNs: string; upperNs: string; elapsedNs: string }[];
export function intersectHostedOffset(
  previous: { lowerNs: bigint; upperNs: bigint } | undefined,
  sample: HostedSample,
): { lowerNs: bigint; upperNs: bigint };
export function assessAuthDate(
  sample: HostedSample,
  beforeNs: bigint,
  afterNs: bigint,
  dateMs: number,
): {
  databaseLowerNs: string;
  databaseUpperNs: string;
  httpDateLowerNs: string;
  httpDateUpperNs: string;
};
