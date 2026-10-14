import { z } from "zod";

export const accessSchema = z.enum(["denied", "setup", "challenge", "ready"]);
export type AdminAccess = z.infer<typeof accessSchema>;
export const mfaInput = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("enroll") }).strict(),
  z
    .object({
      operation: z.literal("verify"),
      factorId: z.uuid(),
      code: z.string().regex(/^\d{6}$/),
    })
    .strict(),
]);
export type Factor = { id: string; factor_type: string; status: string };
export function permittedFactor(id: string, factors: Factor[], aal: unknown) {
  const factor = factors.find((f) => f.id === id && f.factor_type === "totp");
  if (!factor) return false;
  return (
    factor.status === "verified" ||
    (aal === "aal1" && factor.status === "unverified")
  );
}
export type MfaResult =
  | {
      status: "error";
      code:
        | "denied"
        | "invalid"
        | "csrf"
        | "rate"
        | "unavailable"
        | "code"
        | "capacity";
    }
  | { status: "enrolled"; factorId: string; qr: string; secret: string }
  | { status: "ready" };
