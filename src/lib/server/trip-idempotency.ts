import { createHash } from "node:crypto";

/** Stable, per-owner UUID for retries of one source trip creation request. */
export function createCloudTripId(ownerId: string, sourceTripId: string): string {
  const bytes = createHash("sha256")
    .update("wayfinder-cloud-trip\0")
    .update(ownerId)
    .update("\0")
    .update(sourceTripId)
    .digest()
    .subarray(0, 16);
  // RFC 9562 UUID version 8 (application-defined deterministic UUID).
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
