import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { StructuredTripDraftSchema } from "@/domain/planning/structured-trip-schema";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

const importSchema = z.strictObject({
  legacyLocalId: z.string().min(1).max(160),
  trip: StructuredTripDraftSchema,
});

export async function POST(request: NextRequest) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const body: unknown = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success || parsed.data.trip.id !== parsed.data.legacyLocalId) {
    return jsonError("The local trip did not pass validation.", 400);
  }

  try {
    const result = await new SupabaseTripRepository(auth.client).importLocalTrip(
      parsed.data.legacyLocalId,
      parsed.data.trip,
    );
    return NextResponse.json({
      trip: result.trip,
      status: result.imported ? "imported" : "skipped",
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("This trip could not be imported. Its local copy was left untouched.", 503);
  }
}
