import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as itineraryPOST } from "@/app/api/ai/itinerary/route";
import { POST as assistantPOST } from "@/app/api/ai/assistant/route";
import { normalizeTripRequest } from "@/services/planning-service";
import { ItineraryProposalResponseSchema } from "@/features/ai/api";
import { AI_DISCLOSURE_VERSION } from "@/providers/ai/activation";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function jsonRequest(path: string, value: unknown, key: string) {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": key,
    },
    body: JSON.stringify(value),
  });
}

function validRequest() {
  return normalizeTripRequest({
    originName: "Bengaluru",
    destinationId: "venice",
    mode: "known",
    startDate: "2026-09-10",
    endDate: "2026-09-12",
    durationDays: 2,
    travellerCount: 2,
    budgetAmount: "74000",
    budgetCurrency: "INR",
    budgetScope: "whole_group",
    pace: "balanced",
    interests: ["Art"],
    mustSee: [],
    avoid: [],
    destinationTimeZone: "Europe/Rome",
  });
}

function enableLiveAI() {
  vi.stubEnv("AI_PROVIDER", "openrouter");
  vi.stubEnv("OPENROUTER_LIVE_ENABLED", "true");
  vi.stubEnv("OPENROUTER_POLICY_REVIEWED", "true");
  vi.stubEnv("OPENROUTER_API_KEY", "test-key-not-a-real-secret");
  vi.stubEnv("OPENROUTER_MODEL", "test/model");
  vi.stubEnv("OPENROUTER_BASE_URL", "https://openrouter.test/api/v1");
}

describe("AI application routes", () => {
  it("generates a structured itinerary using mock AI even when live AI is requested by environment", async () => {
    vi.stubEnv("AI_PROVIDER", "openrouter");
    vi.stubEnv("PLACES_PROVIDER", "mock");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await itineraryPOST(jsonRequest(
      "/api/ai/itinerary",
      { request: validRequest() },
      "itinerary-test-1",
    ));
    if (!response) throw new Error("The itinerary route returned no response.");
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: "success",
      provider: "mock",
      model: "wayfinder/mock-ai",
      data: { trip: { destination: { id: "venice" } } },
    });
    expect(ItineraryProposalResponseSchema.safeParse(body).success).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns an explicit validation error for malformed assistant context", async () => {
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      { context: { originAddress: "private" }, question: "Can you help?" },
      "assistant-test-1",
    ));
    if (!response) throw new Error("The assistant route returned no response.");
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toMatchObject({
      status: "unavailable",
      code: "invalid_request",
    });
  });

  it("returns a labelled mock assistant response without making external requests", async () => {
    vi.stubEnv("AI_PROVIDER", "openrouter");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: {
          destination: { city: "Bengaluru", country: "India" },
          durationDays: 3,
          activities: [{
            key: "activity-0",
            dayNumber: 1,
            sequence: 0,
            title: "Sample stop",
            durationMinutes: 60,
          }],
        },
        question: "What should I know?",
      },
      "assistant-test-2",
    ));
    if (!response) throw new Error("The assistant route returned no response.");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: "success",
      provider: "mock",
      data: { message: expect.stringContaining("local mock") },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires disclosure acknowledgement before any live-provider request", async () => {
    enableLiveAI();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "Can you help?",
        useLiveAI: true,
      },
      "assistant-live-consent-missing",
    ));
    if (!response) throw new Error("The assistant route returned no response.");

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      code: "consent_required",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requires the server live gate and key, without attempting an external request", async () => {
    enableLiveAI();
    vi.stubEnv("OPENROUTER_LIVE_ENABLED", "false");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "Can you help?",
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "assistant-live-gate-closed",
    ));
    if (!response) throw new Error("The assistant route returned no response.");

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      code: "live_disabled",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not call OpenRouter when its server-side key is absent", async () => {
    enableLiveAI();
    vi.stubEnv("OPENROUTER_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "Can you help?",
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "assistant-live-no-key",
    ));
    if (!response) throw new Error("The assistant route returned no response.");

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      code: "not_configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a dynamic OpenRouter router alias until a specific model is reviewed", async () => {
    enableLiveAI();
    vi.stubEnv("OPENROUTER_MODEL", "openrouter/free");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "Can you help?",
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "assistant-live-router-alias",
    ));
    if (!response) throw new Error("The assistant route returned no response.");

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      status: "unavailable",
      code: "live_disabled",
      message: expect.stringContaining("specific model slug"),
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("builds a real-provider assistant request with a mocked HTTP response", async () => {
    enableLiveAI();
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      model: "actual/model-slug",
      provider: "downstream/provider",
      choices: [{
        finish_reason: "stop",
        message: { content: '{"message":"A tested answer.","proposalAvailable":false}' },
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "What should I know?",
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "assistant-live-success",
    ));
    if (!response) throw new Error("The assistant route returned no response.");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: "success",
      provider: "openrouter",
      model: "actual/model-slug",
      downstreamProvider: "downstream/provider",
      data: { message: "A tested answer." },
    });
    expect(JSON.stringify(body)).not.toContain("test-key-not-a-real-secret");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://openrouter.test/api/v1/chat/completions");
    expect(init.headers.get("Authorization")).toBe("Bearer test-key-not-a-real-secret");
    expect(JSON.parse(init.body).provider).toEqual({ data_collection: "deny" });
  });

  it("uses an explicitly labelled local fallback after an upstream authentication failure", async () => {
    enableLiveAI();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ error: { message: "private authentication diagnostic" } }),
      { status: 401 },
    )));
    const response = await assistantPOST(jsonRequest(
      "/api/ai/assistant",
      {
        context: { destination: { city: "Bengaluru", country: "India" } },
        question: "What should I know?",
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "assistant-live-auth-failure",
    ));
    if (!response) throw new Error("The assistant route returned no response.");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      provider: "mock",
      model: "wayfinder/mock-ai",
      fallbackFrom: {
        code: "authentication_failed",
        upstreamHttpStatus: 401,
      },
    });
    expect(JSON.stringify(body)).not.toContain("private authentication diagnostic");
    expect(JSON.stringify(body)).not.toContain("test-key-not-a-real-secret");
  });

  it("uses OpenRouter-selected attraction keys and validates the result without sending private trip fields", async () => {
    enableLiveAI();
    const fetchMock = vi.fn().mockImplementation(() => {
      return Promise.resolve(new Response(JSON.stringify({
        model: "actual/itinerary-model",
        choices: [{
          finish_reason: "stop",
          message: {
            content: '{"selections":[{"placeKey":"place-0","dayNumber":1,"sequence":0}]}',
          },
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }));
    });
    vi.stubGlobal("fetch", fetchMock);
    const response = await itineraryPOST(jsonRequest(
      "/api/ai/itinerary",
      {
        request: validRequest(),
        useLiveAI: true,
        disclosureVersion: AI_DISCLOSURE_VERSION,
      },
      "itinerary-live-success",
    ));
    if (!response) throw new Error("The itinerary route returned no response.");
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      status: "success",
      provider: "openrouter",
      model: "actual/itinerary-model",
      data: {
        generationMode: "live_ai",
        trip: { activities: [{ dayNumber: 1 }] },
      },
    });
    expect(ItineraryProposalResponseSchema.safeParse(body).success).toBe(true);
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    const requestContext = JSON.parse(requestBody.messages[1].content);
    const context = requestContext.context;
    expect(context).toHaveProperty("candidatePlaces");
    expect(context.candidatePlaces.length).toBeGreaterThan(0);
    expect(context.candidatePlaces[0].key).toBe("place-0");
    expect(context).not.toHaveProperty("originName");
    expect(context).not.toHaveProperty("budget");
    expect(JSON.stringify(context)).not.toContain("Bengaluru");
  });
});
