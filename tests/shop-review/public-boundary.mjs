import assert from "node:assert/strict";

// Publication denial must reach the HTTP boundary before rendering starts.
// A not-found-looking streamed HTTP 200 is still a failed denial response.
export function assertUnpublishedBookingSurface({
  status,
  html,
  denial,
  privateValues,
}) {
  assert.equal(denial.status, 404, "Unpublished profile RPC must return 404");
  const error = denial.data;
  assert(
    error?.code === "PT404" &&
      error.message === "unavailable" &&
      error.details === null &&
      error.hint === null,
    "Exact unpublished profile denial required",
  );
  assert.deepEqual(Object.keys(error).sort(), [
    "code",
    "details",
    "hint",
    "message",
  ]);
  assert.equal(status, 404, "Unpublished document must return HTTP 404");
  assert(/<h1\b[^>]*>Page not found<\/h1>/.test(html), "Not-found UI required");
  assert(
    /<meta\b[^>]*name="robots"[^>]*content="noindex"[^>]*>/.test(html),
    "Not-found noindex marker required",
  );
  assert(
    !/<form\b/i.test(html),
    "Unpublished shop must expose no booking form",
  );
  for (const value of privateValues.filter(Boolean))
    assert(!html.includes(value), "Unpublished shop private value disclosed");
}
