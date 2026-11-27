import type { Activity, DemoTrip } from "@/data/demo";

export type SharedTripSnapshot = {
  trip: DemoTrip;
  activities: Activity[];
  title: string;
  dateLabel: string;
  budget: number;
  currency: string;
  budgetScope: "whole_trip" | "per_person";
  travellers: number;
};

function isActivity(value: unknown): value is Activity {
  if (!value || typeof value !== "object") return false;
  const activity = value as Partial<Activity>;
  return (
    typeof activity.id === "string" &&
    typeof activity.time === "string" &&
    typeof activity.title === "string" &&
    typeof activity.place === "string" &&
    typeof activity.category === "string" &&
    typeof activity.duration === "number" &&
    (activity.cost === null || typeof activity.cost === "number") &&
    typeof activity.note === "string"
  );
}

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
    Array.isArray(trip.activities) &&
    trip.activities.every(isActivity)
  );
}

function isSharedTripSnapshot(value: unknown): value is SharedTripSnapshot {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as Partial<SharedTripSnapshot>;
  return (
    isDemoTrip(snapshot.trip) &&
    Array.isArray(snapshot.activities) &&
    snapshot.activities.every(isActivity) &&
    typeof snapshot.title === "string" &&
    typeof snapshot.dateLabel === "string" &&
    typeof snapshot.budget === "number" &&
    typeof snapshot.currency === "string" &&
    (snapshot.budgetScope === "whole_trip" ||
      snapshot.budgetScope === "per_person") &&
    typeof snapshot.travellers === "number"
  );
}

function storageKey(tripId: string) {
  return `wayfinder:shared-trip:${tripId}`;
}

export function saveSharedTrip(snapshot: SharedTripSnapshot) {
  window.localStorage.setItem(
    storageKey(snapshot.trip.id),
    JSON.stringify(snapshot),
  );
}

export function readSharedTrip(tripId: string): SharedTripSnapshot | null {
  const stored = window.localStorage.getItem(storageKey(tripId));
  if (!stored) return null;

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error("The shared demo trip could not be read.");
  }
  if (!isSharedTripSnapshot(value) || value.trip.id !== tripId) {
    throw new Error("The shared demo trip has an unexpected format.");
  }
  return value;
}
