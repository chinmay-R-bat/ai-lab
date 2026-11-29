import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { createShareToken, hashShareToken, isCloudShareToken } from "@/domain/sharing/share-token";
import { SharedTripProjectionSchema } from "@/domain/sharing/share-schema";

describe("cloud share token security", () => {
  it("creates high-entropy URL-safe tokens and stores a one-way hash", () => {
    const token = createShareToken();
    expect(isCloudShareToken(token)).toBe(true);
    expect(token).toHaveLength(46);
    expect(createShareToken()).not.toBe(token);
    expect(hashShareToken(token)).toBe(createHash("sha256").update(token).digest("hex"));
    expect(hashShareToken(token)).not.toContain(token);
  });

  it("rejects malformed tokens before resolution", () => {
    expect(isCloudShareToken("wf_short")).toBe(false);
    expect(isCloudShareToken("https://example.com/wf_token")).toBe(false);
  });

  it("strips owner and private metadata from the shared projection", () => {
    const parsed = SharedTripProjectionSchema.parse({
      title: "Venice",
      destination: { name: "Venice", country: "Italy", region: "Veneto", timezone: "Europe/Rome", privateNotes: "hide" },
      startDate: null,
      endDate: null,
      durationDays: 1,
      travellerCount: 2,
      activities: [],
      transportLegs: [],
      budget: null,
      budgetItems: [],
      feasibilityStatus: "feasible",
      includeBudget: false,
      ownerEmail: "private@example.invalid",
      privateNotes: "hide",
    });
    expect(parsed).not.toHaveProperty("ownerEmail");
    expect(parsed).not.toHaveProperty("privateNotes");
    expect(parsed.destination).not.toHaveProperty("privateNotes");
  });
});
