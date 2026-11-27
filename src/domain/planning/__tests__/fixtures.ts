import {
  BudgetItemSchema,
  ItineraryActivitySchema,
  MoneySchema,
  PlaceSchema,
  TransportLegSchema,
  TripRequestSchema,
  type BudgetItem,
  type ItineraryActivity,
  type Money,
  type Place,
  type TransportLeg,
  type TripRequest,
} from "@/domain/planning/schemas";

export function money(
  amount: string,
  options: Partial<Money> = {},
): Money {
  return MoneySchema.parse({
    amount,
    currency: "INR",
    basis: "whole_group",
    status: "verified",
    ...options,
  });
}

export function tripRequest(
  overrides: Partial<TripRequest> = {},
): TripRequest {
  return TripRequestSchema.parse({
    mode: "known",
    originName: "Mumbai",
    destinationId: "venice",
    startDate: "2026-09-10",
    endDate: "2026-09-11",
    durationDays: 1,
    destinationTimeZone: "Europe/Rome",
    travellerCount: 2,
    budget: money("1000", { status: "user_provided" }),
    pace: "balanced",
    interests: [],
    mustSee: [],
    avoid: [],
    ...overrides,
  });
}

export function activity(
  overrides: Partial<ItineraryActivity> = {},
): ItineraryActivity {
  return ItineraryActivitySchema.parse({
    id: "activity-a",
    dayNumber: 1,
    sequence: 0,
    type: "activity",
    placeId: "place-a",
    title: "Sample visit",
    localDate: "2026-09-10",
    startLocal: "09:00",
    endLocal: "10:00",
    timeZone: "Europe/Rome",
    durationMinutes: 60,
    estimatedCost: null,
    status: "mock",
    ...overrides,
  });
}

export function place(overrides: Partial<Place> = {}): Place {
  return PlaceSchema.parse({
    id: "place-a",
    provider: "test-fixture",
    providerId: "test-place-a",
    name: "Sample place",
    category: "attraction",
    coordinates: { latitude: 45.44, longitude: 12.33 },
    status: "mock",
    ...overrides,
  });
}

export function budgetItem(
  overrides: Partial<BudgetItem> = {},
): BudgetItem {
  const amount = overrides.amount ?? money("100");
  return BudgetItemSchema.parse({
    id: "budget-a",
    category: "activity",
    label: "Illustrative activity",
    amount,
    status: amount.status,
    quantity: null,
    itineraryActivityId: null,
    ...overrides,
  });
}

export function transportLeg(
  overrides: Partial<TransportLeg> = {},
): TransportLeg {
  return TransportLegSchema.parse({
    id: "leg-a-b",
    fromActivityId: "activity-a",
    toActivityId: "activity-b",
    fromPlaceId: "place-a",
    toPlaceId: "place-b",
    mode: "walk",
    distanceMeters: null,
    durationMinutes: 30,
    estimatedCost: null,
    status: "mock",
    source: "Synthetic test fixture (not travel data)",
    ...overrides,
  });
}
