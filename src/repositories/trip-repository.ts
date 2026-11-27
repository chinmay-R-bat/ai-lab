import type { StructuredTripDraft } from "@/services/planning-service";

export interface TripRepository {
  list(): StructuredTripDraft[];
  get(tripId: string): StructuredTripDraft | null;
  save(trip: StructuredTripDraft): void;
  delete(tripId: string): void;
}

const storageKey = "wayfinder:structured-trips";

export class LocalTripRepository implements TripRepository {
  list(): StructuredTripDraft[] {
    if (typeof window === "undefined") return [];
    return readTrips();
  }

  get(tripId: string): StructuredTripDraft | null {
    return this.list().find((trip) => trip.id === tripId) ?? null;
  }

  save(trip: StructuredTripDraft): void {
    if (typeof window === "undefined") return;
    const trips = readTrips();
    const next = [trip, ...trips.filter((item) => item.id !== trip.id)];
    window.localStorage.setItem(storageKey, JSON.stringify(next));
  }

  delete(tripId: string): void {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(readTrips().filter((trip) => trip.id !== tripId)),
    );
  }
}

function readTrips(): StructuredTripDraft[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(isStructuredTripDraft);
  } catch {
    return [];
  }
}

function isStructuredTripDraft(value: unknown): value is StructuredTripDraft {
  if (!value || typeof value !== "object") return false;
  const trip = value as Partial<StructuredTripDraft>;
  return (
    typeof trip.id === "string" &&
    typeof trip.title === "string" &&
    !!trip.request &&
    !!trip.destination &&
    Array.isArray(trip.activities) &&
    Array.isArray(trip.transportLegs) &&
    Array.isArray(trip.budgetItems) &&
    !!trip.feasibility
  );
}
