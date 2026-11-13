export function compareHostedTypes(
  committed: string,
  generated: string,
): {
  schemaTypesMatch: boolean;
  metadataDifference: null | {
    field: string;
    committed: string;
    isolated: string;
  };
};
