import {
  mockAttractions,
  mockDestinations,
  type CatalogDestination,
} from "@/data/catalog";
import type { BudgetItem, Money, Place } from "@/domain/planning/schemas";
import type { TripRequest } from "@/domain/planning/schemas";
import type {
  AttractionLookupProvider,
  CostEstimateProvider,
  DestinationDiscoveryProvider,
  ProviderResult,
  TravelTimeMatrixProvider,
} from "@/providers/contracts";

export class MockDestinationDiscoveryProvider implements DestinationDiscoveryProvider {
  list(): ProviderResult<CatalogDestination[]> {
    return { status: "success", data: mockDestinations };
  }
}

export class MockAttractionLookupProvider implements AttractionLookupProvider {
  listForDestination(destinationId: string): ProviderResult<Place[]> {
    const places = mockAttractions
      .filter((place) => place.destinationId === destinationId)
      .map((place): Place => ({
        id: place.id,
        provider: place.provider,
        providerId: place.providerId,
        name: place.name,
        category: place.category,
        coordinates: place.coordinates,
        address: place.address,
        knownCost: place.knownCost,
        status: place.status,
        source: place.source,
        sourceUrl: place.sourceUrl,
        fetchedAt: place.fetchedAt,
      }));
    return { status: "success", data: places };
  }

  findPlace(placeId: string): ProviderResult<Place> {
    const place = mockAttractions.find((item) => item.id === placeId);
    if (!place) return { status: "unavailable", message: "Place is not in the mock catalog." };
    return {
      status: "success",
      data: {
        id: place.id,
        provider: place.provider,
        providerId: place.providerId,
        name: place.name,
        category: place.category,
        coordinates: place.coordinates,
        address: place.address,
        knownCost: place.knownCost,
        status: place.status,
        source: place.source,
        sourceUrl: place.sourceUrl,
        fetchedAt: place.fetchedAt,
      },
    };
  }
}

export class MockTravelTimeMatrixProvider implements TravelTimeMatrixProvider {
  buildMatrix(input: {
    destinationId: string;
    placeIds: string[];
    mode: "walk" | "bicycle" | "drive" | "transit";
  }): ProviderResult<{ entries: Array<{
    fromPlaceId: string;
    toPlaceId: string;
    mode: "walk" | "bicycle" | "drive" | "transit";
    durationMinutes: number;
    status: "mock";
    source: string;
  }> }> {
    const entries = [];
    for (const fromPlaceId of input.placeIds) {
      for (const toPlaceId of input.placeIds) {
        if (fromPlaceId === toPlaceId) continue;
        const pair = `${fromPlaceId}:${toPlaceId}`;
        const hash = [...pair].reduce((total, character) => total + character.charCodeAt(0), 0);
        entries.push({
          fromPlaceId,
          toPlaceId,
          mode: input.mode,
          durationMinutes: 10 + (hash % 31),
          status: "mock" as const,
          source: "Wayfinder synthetic travel-duration matrix",
        });
      }
    }
    return { status: "success", data: { entries } };
  }
}

export class MockCostEstimateProvider implements CostEstimateProvider {
  estimateTrip(input: {
    request: TripRequest;
    activities: Array<{ id: string; placeId: string | null }>;
  }): ProviderResult<BudgetItem[]> {
    const currency = input.request.budget.currency;
    const item = (id: string, category: BudgetItem["category"], label: string, amount: string): BudgetItem => ({
      id,
      category,
      label,
      amount: {
        amount,
        currency,
        basis: "whole_group",
        status: "mock",
        source: "Wayfinder synthetic demo cost envelope",
      },
      status: "mock",
      quantity: null,
      itineraryActivityId: null,
      notes: "Synthetic planning estimate; not a quote.",
    });
    const days = input.request.durationDays;
    return {
      status: "success",
      data: [
        item("mock-accommodation", "accommodation", "Demo accommodation envelope", String(Math.max(1500, 2400 * days))),
        item("mock-food", "food", "Demo food envelope", String(900 * days)),
        item("mock-local", "local_transport", "Demo local transport envelope", String(500 * days)),
        item("mock-activity", "activity", "Demo activity envelope", "1200"),
      ],
    };
  }

  estimateCategory(): ProviderResult<Money | null> {
    return { status: "success", data: null };
  }
}
