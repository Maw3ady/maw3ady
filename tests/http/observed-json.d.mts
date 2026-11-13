export type HttpObservation = {
  startedAt: string;
  dispatchCalls: 1;
  phase: "headers" | "body" | "parse" | "complete";
  headersMs: number | null;
  elapsedMs: number;
  status: number | null;
  code: string | null;
  requestId: string | null;
  signalAborted: boolean;
  errorName: string | null;
  errorCode: string | number | null;
  abortName: string | null;
};
export function observedJson(
  dispatch: () => Promise<Response>,
  options: {
    signal?: AbortSignal;
    observe: (observation: HttpObservation) => void;
    emptyBodyAsNull?: boolean;
  },
): Promise<{ status: number; data: unknown }>;
