"use client";

import { z } from "zod";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import type { StructuredTripDraft } from "@/services/planning-service";
import type {
  AsyncTripRepository,
  TripSaveOptions,
} from "@/repositories/trip-repository";
import { LocalTripRepository } from "@/repositories/trip-repository";
import type { AppMode } from "@/lib/config/app-mode";

const TripResponseSchema = z.object({ trip: StructuredTripDraftSchema });
const TripListResponseSchema = z.object({ trips: z.array(StructuredTripDraftSchema) });
const ImportResponseSchema = z.object({
  trip: StructuredTripDraftSchema,
  status: z.enum(["imported", "skipped"]),
});
const RevisionListResponseSchema = z.object({
  revisions: z.array(z.object({
    id: z.string().uuid(),
    revisionNumber: z.number().int().positive(),
    createdAt: z.string().datetime({ offset: true }),
    action: z.string().max(80),
  })),
});

export type ClientTripRevision = z.infer<
  typeof RevisionListResponseSchema
>["revisions"][number];

export class SupabaseTripRepositoryClient implements AsyncTripRepository {
  async list(): Promise<StructuredTripDraft[]> {
    const response = await request("/api/trips");
    return TripListResponseSchema.parse(response).trips;
  }

  async get(tripId: string): Promise<StructuredTripDraft | null> {
    const response = await request(`/api/trips/${encodeURIComponent(tripId)}`, {}, true);
    if (response === null) return null;
    return TripResponseSchema.parse(response).trip;
  }

  async save(
    trip: StructuredTripDraft,
    options: TripSaveOptions = {},
  ): Promise<StructuredTripDraft> {
    const validated = StructuredTripDraftSchema.parse(trip);
    const isCloudId = z.string().uuid().safeParse(validated.id).success;
    const response = isCloudId
      ? await request(`/api/trips/${encodeURIComponent(validated.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            trip: validated,
            expectedUpdatedAt: options.expectedUpdatedAt ?? validated.updatedAt,
            changeMetadata: options.changeMetadata ?? { action: "save" },
          }),
        })
      : await request("/api/trips", {
          method: "POST",
          body: JSON.stringify({ trip: validated }),
        });
    return TripResponseSchema.parse(response).trip;
  }

  async delete(tripId: string): Promise<void> {
    await request(`/api/trips/${encodeURIComponent(tripId)}`, { method: "DELETE" });
  }

  async importLocalTrip(
    legacyLocalId: string,
    trip: StructuredTripDraft,
  ): Promise<{ trip: StructuredTripDraft; status: "imported" | "skipped" }> {
    const response = await request("/api/trips/import", {
      method: "POST",
      body: JSON.stringify({ legacyLocalId, trip }),
    });
    return ImportResponseSchema.parse(response);
  }

  async listRevisions(tripId: string): Promise<ClientTripRevision[]> {
    const response = await request(
      `/api/trips/${encodeURIComponent(tripId)}/revisions`,
    );
    return RevisionListResponseSchema.parse(response).revisions;
  }

  async restoreRevision(
    tripId: string,
    revisionId: string,
    expectedUpdatedAt: string,
  ): Promise<StructuredTripDraft> {
    const response = await request(
      `/api/trips/${encodeURIComponent(tripId)}/revisions`,
      {
        method: "POST",
        body: JSON.stringify({ revisionId, expectedUpdatedAt }),
      },
    );
    return TripResponseSchema.parse(response).trip;
  }
}

export function createTripRepositoryClient(mode?: AppMode): AsyncTripRepository {
  const selectedMode =
    mode ??
    (typeof document !== "undefined" &&
    document.documentElement.dataset.appMode === "supabase"
      ? "supabase"
      : "demo");
  return selectedMode === "supabase"
    ? new SupabaseTripRepositoryClient()
    : new LocalTripRepository();
}

async function request(
  path: string,
  init: RequestInit = {},
  allowNotFound = false,
): Promise<unknown | null> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      cache: "no-store",
    });
  } catch {
    throw new Error("Wayfinder could not reach its cloud services. Retry when the connection is available.");
  }

  const body: unknown = await response.json().catch(() => null);
  if (allowNotFound && response.status === 404) return null;
  if (!response.ok) {
    const message =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
        ? body.error
        : "The cloud operation could not be completed. Try again.";
    throw new Error(message);
  }
  return body;
}
