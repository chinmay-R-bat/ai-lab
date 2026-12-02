import { describe, expect, it } from "vitest";
import { createCloudTripId } from "@/lib/server/trip-idempotency";

describe("cloud trip creation idempotency", () => {
  it("reuses the same UUID for retries by the same owner and source trip", () => {
    const first = createCloudTripId("owner-a", "local-trip-17");
    expect(createCloudTripId("owner-a", "local-trip-17")).toBe(first);
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(createCloudTripId("owner-b", "local-trip-17")).not.toBe(first);
    expect(createCloudTripId("owner-a", "local-trip-18")).not.toBe(first);
  });
});
