import assert from "node:assert/strict";

// These exact managed PostgREST versions were observed on the existing and
// temporary projects. This is generator transport metadata, not an SQL type.
// Retain both raw outputs; no other byte difference is accepted.
export function compareHostedTypes(committed, generated) {
  const baseline = committed.replaceAll("\r\n", "\n");
  const actual = generated.replaceAll("\r\n", "\n");
  if (actual === baseline)
    return { schemaTypesMatch: true, metadataDifference: null };
  const old = '    PostgrestVersion: "14.5";',
    replacement = '    PostgrestVersion: "14.18";';
  assert.equal(
    baseline.split(old).length,
    2,
    "Expected original PostgREST metadata once",
  );
  assert.equal(
    actual.split(replacement).length,
    2,
    "Expected isolated PostgREST metadata once",
  );
  assert(
    actual === baseline.replace(old, replacement),
    "Generated SQL types differ beyond the recorded PostgREST metadata",
  );
  return {
    schemaTypesMatch: true,
    metadataDifference: {
      field: "__InternalSupabase.PostgrestVersion",
      committed: "14.5",
      isolated: "14.18",
    },
  };
}
