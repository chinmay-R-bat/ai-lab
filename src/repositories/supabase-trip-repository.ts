import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import type { StructuredTripDraft } from "@/services/planning-service";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { TripSaveOptions } from "@/repositories/trip-repository";
import { logTripSnapshotRpcFailure } from "@/lib/supabase/error-diagnostics";

export class TripConflictError extends Error {
  constructor(message = "This trip changed in another session. Reload it before saving again.") {
    super(message);
    this.name = "TripConflictError";
  }
}

export class TripNotFoundError extends Error {
  constructor() {
    super("This trip is unavailable or is not owned by this account.");
    this.name = "TripNotFoundError";
  }
}

export type TripRevisionSummary = {
  id: string;
  revisionNumber: number;
  createdAt: string;
  changeMetadata: Json;
};

export class SupabaseTripRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async list(): Promise<StructuredTripDraft[]> {
    const { data, error } = await this.client
      .from("trips")
      .select("current_snapshot")
      .order("updated_at", { ascending: false });
    if (error) throw new Error("Saved trips could not be loaded. Try again.");
    return (data ?? []).map((row) => parseSnapshot(row.current_snapshot));
  }

  async get(tripId: string): Promise<StructuredTripDraft | null> {
    const { data, error } = await this.client
      .from("trips")
      .select("current_snapshot")
      .eq("id", tripId)
      .maybeSingle();
    if (error) throw new Error("This trip could not be loaded. Try again.");
    return data ? parseSnapshot(data.current_snapshot) : null;
  }

  async save(
    trip: StructuredTripDraft,
    options: TripSaveOptions = {},
  ): Promise<StructuredTripDraft> {
    const validated = StructuredTripDraftSchema.parse(trip);
    const tripId = validated.id;
    const { data, error } = await this.client.rpc("save_trip_snapshot", {
      p_trip_id: tripId,
      p_snapshot: validated as unknown as Json,
      p_expected_updated_at: options.expectedUpdatedAt ?? null,
      p_legacy_local_id: options.legacyLocalId ?? null,
      p_change_metadata: (options.changeMetadata ?? { action: "save" }) as Json,
    });

    if (error) logTripSnapshotRpcFailure(error);
    if (error?.code === "40001") throw new TripConflictError();
    if (error?.code === "P0002") throw new TripNotFoundError();
    if (error) throw new Error("The trip could not be saved. Your current version is unchanged.");
    const row = data?.[0];
    if (!row) throw new Error("The trip save did not return a saved version.");
    if (row.trip_id !== tripId) throw new Error("The trip save returned an unexpected trip ID.");
    return parseSnapshot({
      ...validated,
      updatedAt: row.updated_at,
    } as unknown as Json);
  }

  async importLocalTrip(
    legacyLocalId: string,
    trip: StructuredTripDraft,
  ): Promise<{ trip: StructuredTripDraft; imported: boolean }> {
    const validated = StructuredTripDraftSchema.parse(trip);
    const { data, error } = await this.client.rpc("import_trip_snapshot", {
      p_legacy_local_id: legacyLocalId,
      p_snapshot: validated as unknown as Json,
    });
    if (error) {
      if (error.code === "23505") {
        throw new TripConflictError("This local trip already has an import in progress. Retry to check its status.");
      }
      throw new Error("This local trip could not be imported. The local copy is unchanged.");
    }
    const result = data?.[0];
    if (!result) throw new Error("The import did not return a trip.");
    const saved = await this.get(result.trip_id);
    if (!saved) throw new TripNotFoundError();
    return { trip: saved, imported: result.imported };
  }

  async delete(tripId: string): Promise<void> {
    const { data, error } = await this.client
      .from("trips")
      .delete()
      .eq("id", tripId)
      .select("id");
    if (error) throw new Error("This trip could not be deleted. Try again.");
    if (!data?.length) throw new TripNotFoundError();
  }

  async listRevisions(tripId: string): Promise<TripRevisionSummary[]> {
    const { data, error } = await this.client
      .from("trip_revisions")
      .select("id,revision_number,created_at,change_metadata")
      .eq("trip_id", tripId)
      .order("revision_number", { ascending: false })
      .limit(20);
    if (error) throw new Error("Trip history could not be loaded. Try again.");
    return (data ?? []).map((row) => ({
      id: row.id,
      revisionNumber: row.revision_number,
      createdAt: row.created_at,
      changeMetadata: row.change_metadata,
    }));
  }

  async restoreRevision(
    tripId: string,
    revisionId: string,
    expectedUpdatedAt: string,
  ): Promise<StructuredTripDraft> {
    const { data, error } = await this.client
      .from("trip_revisions")
      .select("snapshot")
      .eq("id", revisionId)
      .eq("trip_id", tripId)
      .maybeSingle();
    if (error) throw new Error("Trip history could not be loaded. Try again.");
    if (!data) throw new TripNotFoundError();
    const snapshot = parseSnapshot(data.snapshot);
    return this.save(snapshot, {
      expectedUpdatedAt,
      changeMetadata: { action: "restore_revision", revisionId },
    });
  }
}

function parseSnapshot(value: Json): StructuredTripDraft {
  const snapshot = normalizeDatabaseTimestamps(value);
  const result = StructuredTripDraftSchema.safeParse(snapshot);
  if (!result.success) throw new Error("Saved trip data needs repair before it can be opened.");
  return result.data;
}

function normalizeDatabaseTimestamps(value: Json): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return value;
  return {
    ...value,
    createdAt: normalizeTimestamptz(value.createdAt),
    updatedAt: normalizeTimestamptz(value.updatedAt),
  };
}

function normalizeTimestamptz(value: Json | undefined): Json | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?[+-]\d{2}(?::?\d{2})?$/.test(value)) {
    return value;
  }
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? value : timestamp.toISOString();
}
