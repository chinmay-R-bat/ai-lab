import { describe, expect, it } from "vitest";
import {
  AI_DISCLOSURE_VERSION,
  canActivateOpenRouter,
  aiActivationRequest,
  clearAILocalConsent,
  readAILocalConsent,
  saveAILocalConsent,
  type ConsentStorage,
} from "@/features/ai/consent";

function memoryStorage(): ConsentStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

describe("local AI disclosure acknowledgement", () => {
  it("saves a versioned local acknowledgement without implying live activation", () => {
    const storage = memoryStorage();
    saveAILocalConsent(storage, "2026-11-27T00:00:00.000Z");
    expect(readAILocalConsent(storage)).toEqual({
      status: "accepted",
      acceptedAt: "2026-11-27T00:00:00.000Z",
    });
    expect(AI_DISCLOSURE_VERSION).toBe("2026-11-v1");
  });

  it("requires a fresh acknowledgement when the disclosure version differs", () => {
    const storage = memoryStorage();
    storage.setItem(
      "wayfinder:ai-provider-disclosure",
      JSON.stringify({
        version: "older-version",
        acceptedAt: "2026-11-01T00:00:00.000Z",
      }),
    );
    expect(readAILocalConsent(storage)).toEqual({ status: "outdated" });
  });

  it("removes the local acknowledgement on request", () => {
    const storage = memoryStorage();
    saveAILocalConsent(storage);
    clearAILocalConsent(storage);
    expect(readAILocalConsent(storage)).toEqual({ status: "missing" });
  });

  it("only sends the current acknowledgement version with an explicit live choice", () => {
    const storage = memoryStorage();
    expect(aiActivationRequest(false, storage)).toEqual({ useLiveAI: false });
    expect(() => aiActivationRequest(true, storage)).toThrow(/acknowledge/i);
    saveAILocalConsent(storage, "2026-11-27T00:00:00.000Z");
    expect(aiActivationRequest(true, storage)).toEqual({
      useLiveAI: true,
      disclosureVersion: AI_DISCLOSURE_VERSION,
    });
  });

  it("requires every explicit live-provider gate", () => {
    const complete = {
      explicitlyEnabled: true,
      disclosureVersion: AI_DISCLOSURE_VERSION,
      downstreamPolicyReviewed: true,
      serverKeyAvailable: true,
      featureEnabled: true,
    };
    expect(canActivateOpenRouter(complete)).toBe(true);
    for (const condition of [
      { ...complete, explicitlyEnabled: false },
      { ...complete, disclosureVersion: "older-version" },
      { ...complete, downstreamPolicyReviewed: false },
      { ...complete, serverKeyAvailable: false },
      { ...complete, featureEnabled: false },
    ]) {
      expect(canActivateOpenRouter(condition)).toBe(false);
    }
  });
});
