import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import {
  SupabaseTripRepository,
  TripConflictError,
} from "@/repositories/supabase-trip-repository";

type RouteContext = { params: Promise<{ tripId: string }> };
const updateBodySchema = z.strictObject({
  trip: StructuredTripDraftSchema,
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  changeMetadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  if (!z.string().uuid().safeParse(tripId).success) return jsonError("Trip not found.", 404);
  try {
    const trip = await new SupabaseTripRepository(auth.client).get(tripId);
    return trip
      ? NextResponse.json({ trip }, { headers: { "Cache-Control": "no-store" } })
      : jsonError("Trip not found.", 404);
  } catch {
    return jsonError("This trip could not be loaded. Try again.", 503);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = updateBodySchema.safeParse(body);
  if (!z.string().uuid().safeParse(tripId).success || !parsed.success || parsed.data.trip.id !== tripId) {
    return jsonError("The trip update did not pass validation.", 400);
  }

  const repository = new SupabaseTripRepository(auth.client);
  try {
    const current = await repository.get(tripId);
    if (!current) return jsonError("Trip not found.", 404);
    const saved = await repository.save(parsed.data.trip, {
      expectedUpdatedAt: parsed.data.expectedUpdatedAt,
      changeMetadata: parsed.data.changeMetadata ?? { action: "update" },
    });
    return NextResponse.json({ trip: saved }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TripConflictError) return jsonError(error.message, 409);
    return jsonError("The trip could not be saved. Your latest confirmed version remains available.", 503);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  if (!z.string().uuid().safeParse(tripId).success) return jsonError("Trip not found.", 404);
  const repository = new SupabaseTripRepository(auth.client);
  try {
    if (!(await repository.get(tripId))) return jsonError("Trip not found.", 404);
    await repository.delete(tripId);
    return new NextResponse(null, { status: 204 });
  } catch {
    return jsonError("The trip could not be deleted. Try again.", 503);
  }
}
