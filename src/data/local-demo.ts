import type { DemoTrip } from "@/data/demo";

export type LocalDemoState = {
  addedTrips: DemoTrip[];
  removedTripIds: string[];
};

const storageKey = "wayfinder:local-demo-state";

function isDemoTrip(value: unknown): value is DemoTrip {
  if (!value || typeof value !== "object") return false;
  const trip = value as Partial<DemoTrip>;

  return (
    typeof trip.id === "string" &&
    typeof trip.destinationId === "string" &&
    typeof trip.title === "string" &&
    typeof trip.dateLabel === "string" &&
    typeof trip.updatedLabel === "string" &&
    typeof trip.travellers === "number" &&
    typeof trip.budget === "number" &&
    typeof trip.currency === "string" &&
    typeof trip.duration === "number" &&
    (trip.status === "Draft" || trip.status === "Ready to explore") &&
    typeof trip.image === "string" &&
    typeof trip.imageAlt === "string" &&
    Array.isArray(trip.activities)
  );
}

export function readLocalDemoState(): LocalDemoState {
  const stored = window.localStorage.getItem(storageKey);
  if (!stored) return { addedTrips: [], removedTripIds: [] };

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("Local demo trip data could not be read.");
  }

  if (!value || typeof value !== "object") {
    throw new Error("Local demo trip data has an unexpected format.");
  }

  const state = value as Partial<LocalDemoState>;
  if (
    !Array.isArray(state.addedTrips) ||
    !state.addedTrips.every(isDemoTrip) ||
    !Array.isArray(state.removedTripIds) ||
    !state.removedTripIds.every((id) => typeof id === "string")
  ) {
    throw new Error("Local demo trip data has an unexpected format.");
  }

  return {
    addedTrips: state.addedTrips,
    removedTripIds: state.removedTripIds,
  };
}

export function saveLocalDemoState(state: LocalDemoState) {
  window.localStorage.setItem(storageKey, JSON.stringify(state));
}
