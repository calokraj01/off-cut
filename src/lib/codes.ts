import { randomBytes, randomInt } from "node:crypto";

/** Unambiguous alphabet: no 0/O, 1/I/L. */
export const PICKUP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generatePickupCode(): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += PICKUP_ALPHABET[randomInt(PICKUP_ALPHABET.length)];
  return out;
}

/** Opaque token for the QR code. Carries no personal information. */
export function generateQrToken(): string {
  return randomBytes(24).toString("base64url");
}
