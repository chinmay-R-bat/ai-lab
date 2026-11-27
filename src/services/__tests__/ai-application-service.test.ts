import { describe, expect, it } from "vitest";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import { mockDestinations } from "@/data/catalog";
import {
  MockAIProvider,
} from "@/providers/ai/mock";
import type {
  AIProvider,
  AIProviderResult,
  StructuredAIRequest,
} from "@/providers/ai/contracts";
import type { PlacesProvider } from "@/providers/contracts";
import {
  AIApplicationService,
  type RevalidationTrip,
} from "@/services/ai-application-service";
import { normalizeTripRequest } from "@/services/planning-service";

const planningProviders = {
  attractions: new MockAttractionLookupProvider(),
  routing: new MockTravelTimeMatrixProvider(),
  costs: new MockCostEstimateProvider(),
};

const fastRoutingProviders = {
  ...planningProviders,
  routing: {
    buildMatrix: ({ placeIds }: { placeIds: string[] }) => ({
      status: "success" as const,
      data: {
        entries: placeIds.flatMap((fromPlaceId) =>
          placeIds
            .filter((toPlaceId) => toPlaceId !== fromPlaceId)
            .map((toPlaceId) => ({
              fromPlaceId,
              toPlaceId,
              mode: "walk" as const,
              durationMinutes: 1,
              status: "mock" as const,
              source: "Test-only route matrix",
            })),
        ),
      },
    }),
  },
};

function request(budgetAmount = "74000") {
  return normalizeTripRequest({
    originName: "Bengaluru",
    destinationId: "venice",
    mode: "known",
    startDate: "2026-09-10",
    endDate: "2026-09-12",
    durationDays: 2,
    travellerCount: 2,
    budgetAmount,
    budgetCurrency: "INR",
    budgetScope: "whole_group",
    pace: "balanced",
    interests: ["Art", "Food"],
    mustSee: [],
    avoid: [],
    destinationTimeZone: "Europe/Rome",
  });
}

function revalidationSnapshot(trip: RevalidationTrip) {
  return {
    id: trip.id,
    title: trip.title,
    request: trip.request,
    destination: trip.destination,
    places: trip.places,
    activities: trip.activities,
    budgetItems: trip.budgetItems,
    status: trip.status,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    providerStatus: trip.providerStatus,
    ...(trip.providerErrors ? { providerErrors: trip.providerErrors } : {}),
  };
}

describe("AI application service", () => {
  it("generates an explicitly mock itinerary proposal through the deterministic planner", async () => {
    const service = new AIApplicationService(new MockAIProvider(), planningProviders);
    const result = await service.generateItineraryProposal({ request: request() });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.provider).toBe("mock");
    expect(result.model).toBe("wayfinder/mock-ai");
    expect(result.data.generationMode).toBe("mock_ai");
    expect(result.data.trip.activities.length).toBeGreaterThan(0);
    expect(result.data.trip.activities.every((activity) => activity.status === "mock")).toBe(true);
    expect(result.data.trip.activities.every((activity) => activity.rationale?.length)).toBe(true);
    expect(result.data.trip.budget).not.toBeNull();
    expect(result.data.summary).toContain("provider-supplied attraction candidates");
    expect(result.data.trip.feasibility).toBeDefined();
  });

  it("sends only minimized trip context to the injected AI provider", async () => {
    let captured: unknown;
    const recorder: AIProvider = {
      async generateStructured<T>(
        input: StructuredAIRequest<T>,
      ): Promise<AIProviderResult<T>> {
        captured = input;
        return {
          status: "success",
          data: input.outputSchema.parse({
            selections: [{ placeKey: "place-0", dayNumber: 1, sequence: 0 }],
          }),
          provider: "mock",
          model: "test/recorder",
        };
      },
    };
    const service = new AIApplicationService(recorder, planningProviders);
    const result = await service.generateItineraryProposal({ request: request() });

    expect(result.status).toBe("success");
    expect(captured).toBeDefined();
    const serialized = JSON.stringify(captured);
    expect(serialized).toContain("Venice");
    expect(serialized).not.toContain("Bengaluru");
    expect(serialized).not.toContain("74000");
    expect(serialized).not.toContain("travellerCount");
    expect(serialized).not.toContain("startDate");
  });

  it("uses a clearly labelled local fallback for an assistant provider failure", async () => {
    const failingProvider: AIProvider = {
      async generateStructured<T>(): Promise<AIProviderResult<T>> {
        return {
          status: "unavailable",
          code: "provider_error",
          message: "Mock provider failed.",
        };
      },
    };
    const service = new AIApplicationService(failingProvider, planningProviders);
    const result = await service.answerAssistant({
      context: { destination: { city: "Bengaluru", country: "India" } },
      question: "Can you help?",
    });

    expect(result).toMatchObject({
      status: "success",
      provider: "mock",
      model: "wayfinder/mock-ai",
      fallbackFrom: {
        code: "provider_error",
        message: "Mock provider failed.",
      },
      data: {
        message: expect.stringContaining("local mock"),
      },
    });
  });

  it("rejects unknown AI attraction keys and keeps the deterministic itinerary", async () => {
    const invalidProvider: AIProvider = {
      async generateStructured<T>(
        input: StructuredAIRequest<T>,
      ): Promise<AIProviderResult<T>> {
        return {
          status: "success",
          data: input.outputSchema.parse({
            selections: [{ placeKey: "place-999", dayNumber: 1, sequence: 0 }],
          }),
          provider: "openrouter",
          model: "test/model",
        };
      },
    };
    const service = new AIApplicationService(invalidProvider, planningProviders);
    const result = await service.generateItineraryProposal({ request: request() });

    expect(result).toMatchObject({
      status: "success",
      provider: "mock",
      model: "wayfinder/deterministic-planner",
      fallbackFrom: { code: "invalid_response" },
      data: { generationMode: "deterministic_fallback" },
    });
    if (result.status !== "success") return;
    expect(result.data.trip.activities.length).toBeGreaterThan(0);
    expect(result.data.trip.activities.every((activity) =>
      result.data.trip.places.some((place) => place.id === activity.placeId),
    )).toBe(true);
  });

  it("uses AI-selected provider candidates and recalculates the itinerary deterministically", async () => {
    const selectingProvider: AIProvider = {
      async generateStructured<T>(
        input: StructuredAIRequest<T>,
      ): Promise<AIProviderResult<T>> {
        return {
          status: "success",
          data: input.outputSchema.parse({
            selections: [{ placeKey: "place-0", dayNumber: 2, sequence: 0 }],
          }),
          provider: "openrouter",
          model: "test/model",
          downstreamProvider: "test/provider",
        };
      },
    };
    const service = new AIApplicationService(selectingProvider, planningProviders);
    const result = await service.generateItineraryProposal({ request: request() });

    expect(result).toMatchObject({
      status: "success",
      provider: "openrouter",
      model: "test/model",
      downstreamProvider: "test/provider",
      data: { generationMode: "live_ai" },
    });
    if (result.status !== "success") return;
    expect(result.data.trip.activities).toHaveLength(1);
    expect(result.data.trip.activities[0].dayNumber).toBe(2);
    expect(result.data.trip.activities[0].rationale).toContain("matches your interest");
    expect(result.data.trip.budget).not.toBeNull();
    expect(result.data.trip.feasibility).toBeDefined();
  });

  it("preserves a failed places-provider status while using explicitly mock-labelled fallback data", async () => {
    const failingPlaces: PlacesProvider = {
      async searchNearby() {
        return {
          status: "unavailable",
          message: "Places provider unavailable.",
          upstreamHttpStatus: 503,
        };
      },
    };
    const service = new AIApplicationService(
      new MockAIProvider(),
      { ...planningProviders, places: failingPlaces },
    );
    const result = await service.generateItineraryProposal({
      request: request(),
      destinationOverride: mockDestinations.find((destination) => destination.id === "venice"),
    });

    expect(result.status).toBe("success");
    if (result.status !== "success") return;
    expect(result.provider).toBe("mock");
    expect(result.data.trip.providerStatus.places).toBe("unavailable");
    expect(result.data.trip.providerErrors?.places).toContain("Upstream HTTP 503.");
    expect(result.data.trip.places.every((place) => place.status === "mock")).toBe(true);
    expect(result.data.trip.activities.every((activity) => activity.status === "mock")).toBe(true);
  });

  it("returns a validated mock change proposal and recalculates the itinerary on apply", async () => {
    const service = new AIApplicationService(new MockAIProvider(), fastRoutingProviders);
    const generated = await service.generateItineraryProposal({ request: request("200000") });
    expect(generated.status).toBe("success");
    if (generated.status !== "success") return;
    const trip = generated.data.trip;
    const snapshot = revalidationSnapshot(trip);
    const snapshotBeforeProposal = JSON.stringify(snapshot);

    const proposal = await service.proposeAssistantChanges({
      trip: snapshot,
      question: "Make the day feel more relaxed",
    });
    expect(proposal.status).toBe("success");
    if (proposal.status !== "success") return;
    expect(proposal.provider).toBe("mock");
    expect(proposal.data.preview.canApply).toBe(true);
    expect(proposal.data.operations).toEqual([
      { type: "remove_item", activityId: trip.activities.at(-1)?.id },
    ]);
    expect(proposal.data.preview.activitiesAfter).toBe(trip.activities.length - 1);
    expect(trip.activities).toHaveLength(proposal.data.preview.activitiesBefore);
    expect(JSON.stringify(snapshot)).toBe(snapshotBeforeProposal);

    const applied = service.applyAssistantChanges({
      trip: snapshot,
      operations: proposal.data.operations,
    });
    expect(applied.status).toBe("success");
    if (applied.status !== "success") return;
    expect(applied.data.trip.status).toBe("modified");
    expect(applied.data.trip.activities).toHaveLength(trip.activities.length - 1);
    expect(applied.data.trip.budget).not.toBeNull();
    expect(applied.data.trip.transportLegs.length).toBeLessThan(trip.transportLegs.length);
    expect(applied.data.trip.budget?.currency).toBe("INR");
    expect(applied.data.trip.feasibility).toBeDefined();
  });

  it("shows a blocked preview and refuses to apply a proposal that breaks feasibility", async () => {
    const service = new AIApplicationService(new MockAIProvider(), planningProviders);
    const generated = await service.generateItineraryProposal({ request: request("200000") });
    expect(generated.status).toBe("success");
    if (generated.status !== "success") return;
    const trip = generated.data.trip;

    const conflictingProvider: AIProvider = {
      async generateStructured<T>(
        input: StructuredAIRequest<T>,
      ): Promise<AIProviderResult<T>> {
        return {
          status: "success",
          data: input.outputSchema.parse({
            summary: "Move the first activity later.",
            operations: [{
              type: "update_time",
              activityKey: "activity-0",
              startLocal: "11:00",
            }],
          }),
          provider: "openrouter",
          model: "test/model",
        };
      },
    };
    const editingService = new AIApplicationService(conflictingProvider, planningProviders);
    const proposal = await editingService.proposeAssistantChanges({
      trip: revalidationSnapshot(trip),
      question: "Move the first activity later",
    });
    expect(proposal.status).toBe("success");
    if (proposal.status !== "success") return;
    expect(proposal.data.preview.canApply).toBe(false);
    expect(proposal.data.preview.blockingIssues.some((issue) =>
      issue.toLowerCase().includes("overlap") ||
      issue.includes("next activity starts before"),
    )).toBe(true);
    const applied = editingService.applyAssistantChanges({
      trip: revalidationSnapshot(trip),
      operations: proposal.data.operations,
    });
    expect(applied).toMatchObject({
      status: "unavailable",
      code: "invalid_request",
    });
  });

  it("rejects a stale proposal reference without changing the trip", async () => {
    const service = new AIApplicationService(new MockAIProvider(), planningProviders);
    const generated = await service.generateItineraryProposal({ request: request() });
    expect(generated.status).toBe("success");
    if (generated.status !== "success") return;
    const trip = generated.data.trip;
    const before = JSON.stringify(trip.activities);

    const result = service.applyAssistantChanges({
      trip: revalidationSnapshot(trip),
      operations: [{ type: "remove_item", activityId: "deleted-activity" }],
    });

    expect(result).toMatchObject({ status: "unavailable", code: "invalid_request" });
    expect(JSON.stringify(trip.activities)).toBe(before);
  });

  it("applies an older proposal to the latest snapshot without deleting unrelated user edits", async () => {
    const service = new AIApplicationService(new MockAIProvider(), fastRoutingProviders);
    const generated = await service.generateItineraryProposal({ request: request("200000") });
    expect(generated.status).toBe("success");
    if (generated.status !== "success") return;
    const trip = generated.data.trip;
    const proposal = await service.proposeAssistantChanges({
      trip: revalidationSnapshot(trip),
      question: "Make the day feel more relaxed",
    });
    expect(proposal.status).toBe("success");
    if (proposal.status !== "success") return;

    const userEdit = {
      ...trip.activities[0],
      id: "user-added-free-time",
      title: "My saved free-time block",
      type: "free_time" as const,
      placeId: null,
      localDate: null,
      startLocal: null,
      endLocal: null,
      timeZone: null,
      estimatedCost: null,
      status: "user_provided" as const,
      source: "User-provided itinerary edit",
      sequence: 10_000,
    };
    const latestSnapshot = {
      ...revalidationSnapshot(trip),
      activities: [...trip.activities, userEdit],
    };
    const applied = service.applyAssistantChanges({
      trip: latestSnapshot,
      operations: proposal.data.operations,
    });

    expect(applied.status).toBe("success");
    if (applied.status !== "success") return;
    expect(applied.data.trip.activities.some((activity) => activity.id === userEdit.id)).toBe(true);
    expect(applied.data.trip.activities.some((activity) => activity.id === trip.activities.at(-1)?.id)).toBe(false);
  });
});
