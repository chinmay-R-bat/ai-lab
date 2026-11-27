import { describe, expect, it } from "vitest";
import { rankDestinations } from "@/domain/planning/discovery";
import { applyItineraryPatchOperations } from "@/domain/planning/patches";
import { mockDestinations } from "@/data/catalog";
import {
  generateStructuredTrip,
  normalizeTripRequest,
  revalidateStructuredTrip,
} from "@/services/planning-service";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import type { PlacesProvider } from "@/providers/contracts";

const providers = {
  attractions: new MockAttractionLookupProvider(),
  routing: new MockTravelTimeMatrixProvider(),
  costs: new MockCostEstimateProvider(),
};

function veniceRequest(overrides: Record<string, unknown> = {}) {
  return normalizeTripRequest({
    originName: "Mumbai",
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
    interests: ["Art", "Food"],
    mustSee: [],
    avoid: [],
    destinationTimeZone: "Europe/Rome",
    ...overrides,
  });
}

describe("mock planning pipeline", () => {
  it("generates a structured Venice trip through catalog, routing, budget and feasibility", async () => {
    const trip = await generateStructuredTrip({
      request: veniceRequest(),
      providers,
    });
    expect(trip.destination.id).toBe("venice");
    expect(trip.activities.length).toBeGreaterThan(0);
    expect(trip.activities.every((activity) => activity.status === "mock")).toBe(true);
    expect(trip.transportLegs.every((leg) => leg.status === "mock")).toBe(true);
    expect(trip.budget?.currency).toBe("INR");
    expect(trip.feasibility.status).toBeOneOf([
      "feasible",
      "partially_feasible",
      "infeasible",
      "not_enough_data",
    ]);
  });

  it("recalculates an edited itinerary after removal and reorder", async () => {
    const trip = await generateStructuredTrip({
      request: veniceRequest(),
      providers,
    });
    const first = trip.activities[0];
    const remainder = trip.activities.filter((activity) => activity.id !== first.id);
    const revalidated = revalidateStructuredTrip(trip, remainder, providers);
    expect(revalidated.status).toBe("modified");
    expect(revalidated.activities).toHaveLength(remainder.length);
    expect(revalidated.updatedAt).toBeTruthy();
  });

  it("preserves unavailable places status and labels mock fallback data after provider failure", async () => {
    const failingPlaces: PlacesProvider = {
      async searchNearby() {
        return {
          status: "unavailable",
          message: "Provider returned HTTP 503.",
          upstreamHttpStatus: 503,
          upstreamDetail: "Upstream is overloaded.",
        };
      },
    };
    const trip = await generateStructuredTrip({
      request: veniceRequest(),
      providers: { ...providers, places: failingPlaces },
      destinationOverride: mockDestinations.find((destination) => destination.id === "venice"),
    });
    expect(trip.providerStatus.places).toBe("unavailable");
    expect(trip.providerErrors?.places).toContain("Upstream HTTP 503.");
    expect(trip.providerErrors?.places).toContain("Upstream is overloaded.");
    expect(trip.places.length).toBeGreaterThan(0);
    expect(trip.places.every((place) => place.status === "mock")).toBe(true);
    expect(trip.activities.length).toBeGreaterThan(0);
    expect(trip.activities.every((activity) => activity.status === "mock")).toBe(true);
  });

  it("keeps an existing itinerary when routing and cost refreshes are unavailable", async () => {
    const trip = await generateStructuredTrip({
      request: veniceRequest(),
      providers,
    });
    const existingIds = trip.activities.map((activity) => activity.id);
    const unavailableProviders = {
      ...providers,
      routing: {
        buildMatrix: () => ({ status: "unavailable" as const, message: "Routing unavailable." }),
      },
      costs: {
        estimateTrip: () => ({ status: "unavailable" as const, message: "Costs unavailable." }),
        estimateCategory: () => ({ status: "unavailable" as const, message: "Costs unavailable." }),
      },
    };
    const updated = revalidateStructuredTrip(trip, trip.activities, unavailableProviders);
    expect(updated.activities.map((activity) => activity.id)).toEqual(existingIds);
    expect(updated.budgetItems).toEqual(trip.budgetItems);
  });

  it("applies typed add, remove, replace and reorder operations without deleting unrelated items", async () => {
    const trip = await generateStructuredTrip({
      request: veniceRequest(),
      providers,
    });
    const first = trip.activities[0];
    const second = trip.activities[1];
    const patched = applyItineraryPatchOperations(
      trip.activities,
      [
        { type: "remove_item", activityId: first.id },
        { type: "move_item", activityId: second.id, direction: "down" },
        { type: "replace_item", activityId: second.id, placeId: "venice-canal" },
        { type: "update_duration", activityId: second.id, durationMinutes: 45 },
      ],
      (placeId) => {
        const place = trip.places.find((item) => item.id === placeId);
        return place ?? null;
      },
    );
    expect(patched.some((activity) => activity.id === first.id)).toBe(false);
    expect(patched.some((activity) => activity.id === second.id)).toBe(true);
    expect(patched.find((activity) => activity.id === second.id)?.durationMinutes).toBe(45);
  });

  it("ranks destinations with explicit interest, duration and mock-budget reasons", () => {
    const matches = rankDestinations({
      destinations: mockDestinations,
      durationDays: 5,
      budget: {
        amount: "100000",
        currency: "INR",
        basis: "whole_group",
        status: "mock",
        source: "Synthetic test",
      },
      budgetScope: "whole_group",
      interests: ["Photography", "Food"],
      travellerCount: 2,
    });
    expect(matches[0].matchScore).toBeGreaterThan(0);
    expect(matches[0].reasons.length).toBeGreaterThanOrEqual(3);
  });
});
