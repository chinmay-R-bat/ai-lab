import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import { SupabaseTripRepository, TripConflictError } from "@/repositories/supabase-trip-repository";

type RouteContext = { params: Promise<{ tripId: string }> };
const restoreSchema = z.strictObject({
  revisionId: z.string().uuid(),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
});

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  const repository = new SupabaseTripRepository(auth.client);
  try {
    if (!(await repository.get(tripId))) return jsonError("Trip not found.", 404);
    const revisions = await repository.listRevisions(tripId);
    return NextResponse.json({
      revisions: revisions.map((revision) => ({
        id: revision.id,
        revisionNumber: revision.revisionNumber,
        createdAt: revision.createdAt,
        action:
          typeof revision.changeMetadata === "object" &&
          revision.changeMetadata !== null &&
          !Array.isArray(revision.changeMetadata) &&
          typeof revision.changeMetadata.action === "string"
            ? revision.changeMetadata.action
            : "saved",
      })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Trip history could not be loaded. Try again.", 503);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = restoreSchema.safeParse(body);
  if (!parsed.success) return jsonError("The revision request did not pass validation.", 400);
  const repository = new SupabaseTripRepository(auth.client);
  try {
    if (!(await repository.get(tripId))) return jsonError("Trip not found.", 404);
    const trip = await repository.restoreRevision(
      tripId,
      parsed.data.revisionId,
      parsed.data.expectedUpdatedAt,
    );
    return NextResponse.json({ trip }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof TripConflictError) return jsonError(error.message, 409);
    return jsonError("The revision could not be restored. The current trip remains available.", 503);
  }
}
