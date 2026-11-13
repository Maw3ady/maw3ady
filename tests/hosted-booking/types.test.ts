import { expect, it } from "vitest";
import { compareHostedTypes } from "../../scripts/hosted-booking-types.mjs";
const original =
  '  __InternalSupabase: {\n    PostgrestVersion: "14.5";\n  };\n  public: { Tables: { bookings: { id: string } } };';
it("permits only the exact observed transport metadata difference", () => {
  const current = original.replace('"14.5"', '"14.18"');
  expect(compareHostedTypes(original, original).metadataDifference).toBeNull();
  expect(compareHostedTypes(original, current).schemaTypesMatch).toBe(true);
  expect(() =>
    compareHostedTypes(original, current.replace("id: string", "id: number")),
  ).toThrow();
  expect(() =>
    compareHostedTypes(original, current.replace("14.18", "14.19")),
  ).toThrow();
  expect(() =>
    compareHostedTypes(original, current + '\n    PostgrestVersion: "14.18";'),
  ).toThrow();
});
