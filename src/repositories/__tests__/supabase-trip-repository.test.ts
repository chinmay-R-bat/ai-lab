import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import { generateStructuredTrip, normalizeTripRequest } from "@/services/planning-service";
import {
  MockAttractionLookupProvider,
  MockCostEstimateProvider,
  MockTravelTimeMatrixProvider,
} from "@/providers/mock/mock-providers";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

async function createTrip() {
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

function createClient(snapshot: Json, rpcError: unknown = null) {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    maybeSingle: vi.fn(),
  };
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.maybeSingle.mockResolvedValue({ data: { current_snapshot: snapshot }, error: null });

  const rpc = vi.fn().mockResolvedValue({
    data: [{
      trip_id: typeof snapshot === "object" && snapshot !== null && !Array.isArray(snapshot) ? snapshot.id : "",
      updated_at: "2026-11-29T15:41:26.125+00:00",
      revision_number: 1,
    }],
    error: rpcError,
  });
  const client = {
    rpc,
    from: vi.fn(() => query),
  } as unknown as SupabaseClient<Database>;

  return { client, rpc, query };
}

function withPostgresTimestamps(trip: Awaited<ReturnType<typeof createTrip>>) {
  return {
    ...trip,
    createdAt: "2026-11-29 15:41:25.027+00",
    updatedAt: "2026-11-29 15:41:26.125+00",
  } as unknown as Json;
}

describe("SupabaseTripRepository save and post-save retrieval", () => {
  it("returns the committed RPC snapshot without a follow-up read that can falsely fail", async () => {
    const trip = await createTrip();
    const snapshot = withPostgresTimestamps(trip);
    const { client, rpc, query } = createClient(snapshot);
    const repository = new SupabaseTripRepository(client);

    const saved = await repository.save(trip);

    expect(rpc).toHaveBeenCalledOnce();
    expect(rpc.mock.calls[0]?.[0]).toBe("save_trip_snapshot");
    expect(query.select).not.toHaveBeenCalled();
    expect(query.eq).not.toHaveBeenCalled();
    expect(saved.id).toBe(trip.id);
    expect(saved.createdAt).toBe(trip.createdAt);
    expect(saved.updatedAt).toBe("2026-11-29T15:41:26.125+00:00");
  });

  it("retrieves committed PostgreSQL timestamptz text as valid ISO timestamps", async () => {
    const trip = await createTrip();
    const { client, query } = createClient(withPostgresTimestamps(trip));
    const repository = new SupabaseTripRepository(client);

    expect(StructuredTripDraftSchema.safeParse(withPostgresTimestamps(trip)).success).toBe(false);

    const loaded = await repository.get(trip.id);

    expect(query.eq).toHaveBeenCalledWith("id", trip.id);
    expect(loaded?.title).toBe(trip.title);
    expect(loaded?.createdAt).toBe("2026-11-29T15:41:25.027Z");
    expect(loaded?.updatedAt).toBe("2026-11-29T15:41:26.125Z");
  });

  it("preserves genuine RPC failure behavior", async () => {
    const trip = await createTrip();
    const { client } = createClient(trip as unknown as Json, {
      code: "42501",
      name: "PostgrestError",
      message: "permission denied",
      details: null,
      hint: null,
    });
    const repository = new SupabaseTripRepository(client);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    await expect(repository.save(trip)).rejects.toThrow(
      "The trip could not be saved. Your current version is unchanged.",
    );
  });
});
