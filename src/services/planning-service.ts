import { mockAttractions, mockDestinations } from "@/data/catalog";
import type { CatalogAttraction, CatalogDestination } from "@/data/catalog";
import {
  assessBudget,
  type BudgetAssessment,
} from "@/domain/planning/budget";
import { validateFeasibility, type FeasibilityResult } from "@/domain/planning/feasibility";
import { sequenceDayByRoute } from "@/domain/planning/routing";
import {
  ItineraryActivitySchema,
  TripRequestSchema,
  type ItineraryActivity,
  type BudgetItem,
  type Place,
  type TransportLeg,
  type TripRequest,
} from "@/domain/planning/schemas";
import type {
  AttractionLookupProvider,
  CostEstimateProvider,
  PlacesProvider,
  TravelTimeMatrixProvider,
} from "@/providers/contracts";

export type StructuredTripDraft = {
  id: string;
  title: string;
  request: TripRequest;
  destination: CatalogDestination;
  places: Place[];
  activities: ItineraryActivity[];
  transportLegs: TransportLeg[];
  budgetItems: BudgetItem[];
  budget: BudgetAssessment | null;
  feasibility: FeasibilityResult;
  status: "generated" | "modified";
  createdAt: string;
  updatedAt: string;
  providerStatus: {
    places: "live" | "mock" | "unavailable";
    routing: "live" | "mock" | "unavailable";
  };
  providerErrors?: {
    places?: string;
  };
};

export type StructuredTripRevalidationInput = Omit<
  StructuredTripDraft,
  "budget" | "transportLegs" | "feasibility"
>;

export type PlanningProviders = {
  attractions: AttractionLookupProvider;
  routing: TravelTimeMatrixProvider;
  costs: CostEstimateProvider;
  places?: PlacesProvider;
};

export function normalizeTripRequest(input: {
  originName: string;
  destinationId: string | null;
  mode: "known" | "discover";
  startDate: string | null;
  endDate: string | null;
  durationDays: number;
  travellerCount: number;
  budgetAmount: string;
  budgetCurrency: TripRequest["budget"]["currency"];
  budgetScope: "whole_group" | "per_person";
  pace: TripRequest["pace"];
  interests: string[];
  mustSee: string[];
  avoid: string[];
  destinationTimeZone: string;
}) {
  return TripRequestSchema.parse({
    mode: input.mode,
    originName: input.originName,
    destinationId: input.destinationId,
    startDate: input.startDate,
    endDate: input.endDate,
    durationDays: input.durationDays,
    destinationTimeZone: input.destinationTimeZone,
    travellerCount: input.travellerCount,
    budget: {
      amount: input.budgetAmount,
      currency: input.budgetCurrency,
      basis: input.budgetScope,
      status: "user_provided",
      source: "User-entered planning limit",
    },
    pace: input.pace,
    interests: input.interests,
    mustSee: input.mustSee,
    avoid: input.avoid,
  });
}

export async function generateStructuredTrip(input: {
  request: unknown;
  providers: PlanningProviders;
  now?: string;
  destinationOverride?: CatalogDestination;
}): Promise<StructuredTripDraft> {
  const request = TripRequestSchema.parse(input.request);
  if (!request.destinationId) {
    throw new Error("A known-destination trip requires a destination ID.");
  }
  const destination = input.destinationOverride ??
    mockDestinations.find((item) => item.id === request.destinationId);
  if (!destination) throw new Error("Destination is not in the mock catalog.");

  let places: Place[] = [];
  let catalogAttractions: CatalogAttraction[] = [];
  let useRealPlaces = false;
  let placeProviderStatus: "live" | "mock" | "unavailable" = "mock";
  let placeProviderError: string | undefined;
  if (input.providers.places && input.destinationOverride) {
    const placeResult = await input.providers.places.searchNearby({
      latitude: destination.coordinates.latitude,
      longitude: destination.coordinates.longitude,
      radiusMeters: 5000,
    });
    if (placeResult.status === "success") {
      places = placeResult.data;
      if (places.length > 0) {
        useRealPlaces = true;
        placeProviderStatus = "live";
      } else {
        placeProviderStatus = "unavailable";
        placeProviderError = "No mapped attractions were returned for this area.";
      }
    } else {
      placeProviderStatus = "unavailable";
      placeProviderError = [
        placeResult.message,
        placeResult.upstreamHttpStatus === undefined
          ? null
          : `Upstream HTTP ${placeResult.upstreamHttpStatus}.`,
        placeResult.upstreamDetail,
      ].filter(Boolean).join(" ");
    }
  }
  if (places.length === 0) {
    const attractionResult = input.providers.attractions.listForDestination(destination.id);
    if (attractionResult.status !== "success") {
      throw new Error(attractionResult.message);
    }
    places = attractionResult.data;
  }
  catalogAttractions = mockAttractions.filter((place) => place.destinationId === destination.id);

  const activities = useRealPlaces
    ? createActivitiesFromPlaces(request, places)
    : createActivities(request, catalogAttractions);
  const placeIds = [...new Set(activities.map((activity) => activity.placeId).filter((id): id is string => Boolean(id)))];
  const mode = "walk";
  const matrixResult = input.providers.routing.buildMatrix({
    destinationId: destination.id,
    placeIds,
    mode,
  });
  const matrix = matrixResult.status === "success"
    ? matrixResult.data
    : { entries: [] };

  const transportLegs: TransportLeg[] = [];
  for (let dayNumber = 1; dayNumber <= request.durationDays; dayNumber += 1) {
    const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
    if (dayActivities.length === 0) continue;
    const route = sequenceDayByRoute(dayActivities, matrix, { mode });
    transportLegs.push(...route.legs);
  }

  const costResult = input.providers.costs.estimateTrip({
    request,
    activities: activities.map((activity) => ({
      id: activity.id,
      placeId: activity.placeId,
    })),
  });
  const budgetItems = costResult.status === "success"
    ? costResult.data
    : [];

  const budget = assessBudget(request.budget, budgetItems, {
    travellerCount: request.travellerCount,
    durationDays: request.durationDays,
  });
  const requiredCategories: Array<BudgetItem["category"]> = [
    "accommodation",
    "food",
    "local_transport",
    "activity",
  ];
  const feasibility = validateFeasibility({
    request,
    places,
    activities,
    transportLegs,
    budgetItems,
    maxDailyWorkloadMinutes: dailyWorkloadLimit(request.pace),
    requiredBudgetCategories: requiredCategories,
  });
  const timestamp = input.now ?? new Date().toISOString();

  return {
    id: `trip-${createStableId(request)}`,
    title: `A trip to ${destination.name}`,
    request,
    destination,
    places,
    activities,
    transportLegs,
    budgetItems,
    budget,
    feasibility,
    status: "generated",
    createdAt: timestamp,
    updatedAt: timestamp,
    providerStatus: {
      places: placeProviderStatus,
      routing: "mock",
    },
    providerErrors: placeProviderError
      ? { places: placeProviderError }
      : undefined,
  };
}

export function revalidateStructuredTrip(
  trip: StructuredTripRevalidationInput,
  activities: ItineraryActivity[],
  providers: PlanningProviders,
): StructuredTripDraft {
  const placeIds = [...new Set(activities.map((activity) => activity.placeId).filter((id): id is string => Boolean(id)))];
  const matrixResult = providers.routing.buildMatrix({
    destinationId: trip.destination.id,
    placeIds,
    mode: "walk",
  });
  const matrix = matrixResult.status === "success"
    ? matrixResult.data
    : { entries: [] };
  const transportLegs: TransportLeg[] = [];
  for (let dayNumber = 1; dayNumber <= trip.request.durationDays; dayNumber += 1) {
    const dayActivities = activities.filter((activity) => activity.dayNumber === dayNumber);
    if (dayActivities.length === 0) continue;
    transportLegs.push(
      ...sequenceDayByRoute(dayActivities, matrix, { mode: "walk" }).legs,
    );
  }
  const costResult = providers.costs.estimateTrip({
    request: trip.request,
    activities: activities.map((activity) => ({
      id: activity.id,
      placeId: activity.placeId,
    })),
  });
  const budgetItems = costResult.status === "success" ? costResult.data : trip.budgetItems;
  const budget = assessBudget(trip.request.budget, budgetItems, {
    travellerCount: trip.request.travellerCount,
    durationDays: trip.request.durationDays,
  });
  const feasibility = validateFeasibility({
    request: trip.request,
    places: trip.places,
    activities,
    transportLegs,
    budgetItems,
    maxDailyWorkloadMinutes: dailyWorkloadLimit(trip.request.pace),
    requiredBudgetCategories: [
      "accommodation",
      "food",
      "local_transport",
      "activity",
    ],
  });
  return {
    ...trip,
    activities,
    transportLegs,
    budgetItems,
    budget,
    feasibility,
    status: "modified",
    updatedAt: new Date().toISOString(),
  };
}

function createActivities(
  request: TripRequest,
  catalog: CatalogAttraction[],
): ItineraryActivity[] {
  const selected = [...catalog].sort((left, right) => {
    const leftScore = left.interests.filter((interest) => request.interests.includes(interest)).length;
    const rightScore = right.interests.filter((interest) => request.interests.includes(interest)).length;
    return rightScore - leftScore || left.name.localeCompare(right.name);
  });
  const perDay = request.pace === "relaxed" ? 2 : request.pace === "packed" ? 4 : 3;
  const activities: ItineraryActivity[] = [];
  let cursor = 0;

  for (let dayNumber = 1; dayNumber <= request.durationDays; dayNumber += 1) {
    const localDate = request.startDate
      ? addLocalDate(request.startDate, dayNumber - 1)
      : null;
    let minutes = 9 * 60;
    for (let index = 0; index < perDay; index += 1) {
      const place = selected[cursor % selected.length];
      if (!place) break;
      const duration = place.durationMinutes;
      const start = minutesToLocalTime(minutes);
      minutes += duration;
      const end = minutesToLocalTime(Math.min(minutes, 23 * 60 + 59));
      if (minutes > 23 * 60) break;
      activities.push(
        ItineraryActivitySchema.parse({
          id: `activity-day-${dayNumber}-${cursor + 1}`,
          dayNumber,
          sequence: index,
          type: "activity",
          placeId: place.id,
          title: place.name,
          rationale: "Selected from the synthetic catalog using requested interests.",
          localDate,
          startLocal: localDate ? start : null,
          endLocal: localDate ? end : null,
          timeZone: localDate ? request.destinationTimeZone : null,
          durationMinutes: duration,
          estimatedCost: null,
          status: "mock",
          source: "Wayfinder synthetic demo catalog",
        }),
      );
      cursor += 1;
      minutes += 30;
    }
  }
  return activities;
}

function createActivitiesFromPlaces(
  request: TripRequest,
  places: Place[],
): ItineraryActivity[] {
  const perDay = request.pace === "relaxed" ? 2 : request.pace === "packed" ? 4 : 3;
  const activities: ItineraryActivity[] = [];
  let cursor = 0;
  for (let dayNumber = 1; dayNumber <= request.durationDays; dayNumber += 1) {
    const localDate = request.startDate
      ? addLocalDate(request.startDate, dayNumber - 1)
      : null;
    let minutes = 9 * 60;
    for (let index = 0; index < perDay; index += 1) {
      const place = places[cursor % places.length];
      if (!place) break;
      const duration = 75;
      const start = minutesToLocalTime(minutes);
      minutes += duration;
      const end = minutesToLocalTime(Math.min(minutes, 23 * 60 + 59));
      if (minutes > 23 * 60) break;
      activities.push(
        ItineraryActivitySchema.parse({
          id: `activity-real-day-${dayNumber}-${cursor + 1}`,
          dayNumber,
          sequence: index,
          type: "activity",
          placeId: place.id,
          title: place.name,
          rationale: "Selected from current OpenStreetMap data returned by Overpass.",
          localDate,
          startLocal: localDate ? start : null,
          endLocal: localDate ? end : null,
          timeZone: localDate ? request.destinationTimeZone : null,
          durationMinutes: duration,
          estimatedCost: null,
          status: "estimated",
          source: "OpenStreetMap Overpass",
          sourceUrl: place.sourceUrl,
        }),
      );
      cursor += 1;
      minutes += 30;
    }
  }
  return activities;
}

function dailyWorkloadLimit(pace: TripRequest["pace"]) {
  if (pace === "relaxed") return 360;
  if (pace === "packed") return 720;
  return 540;
}

function minutesToLocalTime(minutes: number) {
  const clamped = Math.max(0, Math.min(minutes, 23 * 60 + 59));
  const hours = Math.floor(clamped / 60);
  const remainder = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function addLocalDate(startDate: string, offset: number) {
  const date = new Date(`${startDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function createStableId(request: TripRequest) {
  const source = [
    request.destinationId,
    request.startDate ?? request.durationDays,
    request.travellerCount,
  ].join("-");
  let hash = 0;
  for (const character of source) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash.toString(36);
}
