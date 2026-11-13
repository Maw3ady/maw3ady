// Acceptance diagnostics only. One dispatch, the caller's unchanged signal, and
// no retries. Never retain URLs, headers, payloads, error messages or stacks.
const errorNames = new Set([
  "AbortError",
  "TimeoutError",
  "TypeError",
  "SyntaxError",
  "Error",
]);
const errorCodes = new Set([20, 23, "ABORT_ERR", "ECONNRESET", "ETIMEDOUT"]);
const safeName = (error) =>
  errorNames.has(error?.name) ? error.name : "Other";
const safeCode = (error) => (errorCodes.has(error?.code) ? error.code : null);

export async function observedJson(
  dispatch,
  { signal, observe, emptyBodyAsNull = false },
) {
  const began = performance.now();
  const observation = {
    startedAt: new Date().toISOString(),
    dispatchCalls: 1,
    phase: "headers",
    headersMs: null,
    elapsedMs: null,
    status: null,
    code: null,
    requestId: null,
    signalAborted: false,
    errorName: null,
    errorCode: null,
    abortName: null,
  };
  try {
    const response = await dispatch();
    observation.headersMs = performance.now() - began;
    observation.status = response.status;
    const requestId = response.headers.get("sb-request-id");
    observation.requestId =
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestId ?? "")
        ? requestId
        : null;
    observation.phase = "body";
    const text = await response.text();
    observation.phase = "parse";
    const data = text === "" && emptyBodyAsNull ? null : JSON.parse(text);
    const code = data?.error_code ?? data?.code;
    observation.code =
      typeof code === "string" &&
      /^(?:PT\d{3}|PGRST\d{3}|[0-9A-Z]{5}|[a-z]+(?:_[a-z]+){1,5})$/.test(
        code,
      ) &&
      code.length <= 64
        ? code
        : null;
    observation.phase = "complete";
    return { status: response.status, data };
  } catch (error) {
    observation.errorName = safeName(error);
    observation.errorCode = safeCode(error);
    throw error;
  } finally {
    observation.elapsedMs = performance.now() - began;
    observation.signalAborted = signal?.aborted ?? false;
    observation.abortName = signal?.aborted ? safeName(signal.reason) : null;
    try {
      observe(observation);
    } catch {
      // An observer cannot replace the original transport outcome/exception.
    }
  }
}
