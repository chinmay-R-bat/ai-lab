import { afterEach, describe, expect, it } from "vitest";
import { normalizeTripRequest, generateStructuredTrip } from "@/services/planning-service";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import { LocalTripRepository, readLocalTripImportCandidates } from "@/repositories/trip-repository";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
const storage = new Map<string, string>();

function installBrowserStorage() {
  storage.clear();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => { storage.set(key, value); },
      },
    },
  });
}

afterEach(() => {
  storage.clear();
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

async function createStructuredTrip() {
  const request = normalizeTripRequest({
    originName: "Mumbai",
    destinationId: "venice",
    mode: "known",
    startDate: "2026-09-10",
    endDate: "2026-09-11",
    durationDays: 1,
    travellerCount: 2,
    budgetAmount: "10000",
    budgetCurrency: "INR",
    budgetScope: "whole_group",
    pace: "balanced",
    interests: ["Art"],
    mustSee: [],
    avoid: [],
    destinationTimeZone: "Europe/Rome",
  });
  return generateStructuredTrip({
    request,
    providers: {
      attractions: new MockAttractionLookupProvider(),
      routing: new MockTravelTimeMatrixProvider(),
      costs: new MockCostEstimateProvider(),
    },
  });
}

describe("local trip repository and import preview", () => {
  it("keeps validated structured trips compatible with async local CRUD", async () => {
    installBrowserStorage();
    const trip = await createStructuredTrip();
    const repository = new LocalTripRepository();
    expect(await repository.save(trip)).toEqual(trip);
    expect(await repository.get(trip.id)).toEqual(trip);
    expect(await repository.list()).toHaveLength(1);
    await repository.delete(trip.id);
    expect(await repository.get(trip.id)).toBeNull();
  });

  it("previews only valid structured trips and leaves local storage untouched", async () => {
    installBrowserStorage();
    const trip = await createStructuredTrip();
    const raw = JSON.stringify([trip, { id: "incomplete-seeded-summary", title: "Seeded" }]);
    storage.set("wayfinder:structured-trips", raw);

    const candidates = readLocalTripImportCandidates();
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toMatchObject({ legacyLocalId: trip.id, title: trip.title, issue: null });
    expect(candidates[1]).toMatchObject({ legacyLocalId: "incomplete-seeded-summary", trip: null });
    expect(storage.get("wayfinder:structured-trips")).toBe(raw);
  });
});
