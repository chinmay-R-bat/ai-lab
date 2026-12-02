import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import { createCloudTripId } from "@/lib/server/trip-idempotency";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

export async function GET(request: NextRequest) {
  const context = await requireCloudContext(request);
  if (!context.ok) return context.response;
  try {
    const trips = await new SupabaseTripRepository(context.client).list();
    return NextResponse.json({ trips }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Saved trips could not be loaded. Try again.", 503);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireCloudContext(request);
  if (!context.ok) return context.response;
  const body: unknown = await request.json().catch(() => null);
  const parsed = createBodySchema.safeParse(body);
  if (!parsed.success) return jsonError("The trip did not pass validation.", 400);

  try {
    const sourceTripId = parsed.data.trip.id;
    const trip = {
      ...parsed.data.trip,
      id: createCloudTripId(context.user.id, sourceTripId),
      updatedAt: new Date().toISOString(),
    };
    const saved = await new SupabaseTripRepository(context.client).save(trip, {
      legacyLocalId: sourceTripId,
      changeMetadata: { action: "create" },
    });
    return NextResponse.json({ trip: saved }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("The trip could not be saved. Your local itinerary remains available.", 503);
  }
}

const createBodySchema = z.strictObject({
  trip: StructuredTripDraftSchema,
});
