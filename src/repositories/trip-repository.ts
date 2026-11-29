import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import type { StructuredTripDraft } from "@/services/planning-service";

export type TripSaveOptions = {
  expectedUpdatedAt?: string;
  legacyLocalId?: string;
  changeMetadata?: Record<string, string | number | boolean | null>;
};

export interface AsyncTripRepository {
  list(): Promise<StructuredTripDraft[]>;
  get(tripId: string): Promise<StructuredTripDraft | null>;
  save(trip: StructuredTripDraft, options?: TripSaveOptions): Promise<StructuredTripDraft>;
  delete(tripId: string): Promise<void>;
}

const storageKey = "wayfinder:structured-trips";

export class LocalTripRepository implements AsyncTripRepository {
  async list(): Promise<StructuredTripDraft[]> {
    if (typeof window === "undefined") return [];
    return readTrips();
  }

  async get(tripId: string): Promise<StructuredTripDraft | null> {
    return (await this.list()).find((trip) => trip.id === tripId) ?? null;
  }

  async save(trip: StructuredTripDraft): Promise<StructuredTripDraft> {
    const validated = StructuredTripDraftSchema.parse(trip);
    if (typeof window === "undefined") return validated;
    const trips = readTrips();
    const next = [validated, ...trips.filter((item) => item.id !== validated.id)];
    window.localStorage.setItem(storageKey, JSON.stringify(next));
    return validated;
  }

  async delete(tripId: string): Promise<void> {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      storageKey,
      JSON.stringify(readTrips().filter((trip) => trip.id !== tripId)),
    );
  }
}

export type LocalTripImportCandidate = {
  key: string;
  legacyLocalId: string;
  title: string;
  trip: StructuredTripDraft | null;
  issue: string | null;
};

/** Reads without mutating the original key. Invalid entries remain available for recovery. */
export function readLocalTripImportCandidates(): LocalTripImportCandidate[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(storageKey);
  if (!raw) return [];

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [{
      key: "unreadable-storage",
      legacyLocalId: "unreadable-storage",
      title: "Saved local trips",
      trip: null,
      issue: "The local trip list is not valid JSON. Its browser storage was left untouched.",
    }];
  }
  if (!Array.isArray(value)) {
    return [{
      key: "unexpected-storage",
      legacyLocalId: "unexpected-storage",
      title: "Saved local trips",
      trip: null,
      issue: "The local trip list has an unexpected format. Its browser storage was left untouched.",
    }];
  }

  return value.map((entry: unknown, index: number) => {
    const hasId =
      typeof entry === "object" &&
      entry !== null &&
      "id" in entry &&
      typeof entry.id === "string" &&
      entry.id.length > 0 &&
      entry.id.length <= 160;
    const legacyLocalId =
      hasId && typeof entry.id === "string"
        ? entry.id
        : `invalid-local-trip-${index + 1}`;
    const parsed = StructuredTripDraftSchema.safeParse(entry);
    const title =
      typeof entry === "object" &&
      entry !== null &&
      "title" in entry &&
      typeof entry.title === "string"
        ? entry.title.slice(0, 200)
        : `Saved trip ${index + 1}`;
    return {
      key: `${legacyLocalId}:${index}`,
      legacyLocalId,
      title,
      trip: parsed.success ? parsed.data : null,
      issue: parsed.success
        ? null
        : parsed.error.issues[0]?.message ?? "This trip does not match the current trip format.",
    };
  });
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
  return StructuredTripDraftSchema.safeParse(value).success;
}
