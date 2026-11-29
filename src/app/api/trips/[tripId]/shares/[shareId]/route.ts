import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

type RouteContext = { params: Promise<{ tripId: string; shareId: string }> };

export async function DELETE(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId, shareId } = await context.params;
  if (!z.string().uuid().safeParse(tripId).success || !z.string().uuid().safeParse(shareId).success) {
    return jsonError("Share link not found.", 404);
  }
  try {
    if (!(await new SupabaseTripRepository(auth.client).get(tripId))) return jsonError("Trip not found.", 404);
    const { data, error } = await auth.client
      .from("share_links")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", shareId)
      .eq("trip_id", tripId)
      .is("revoked_at", null)
      .select("id");
    if (error) throw error;
    if (!data?.length) return jsonError("Share link not found or already revoked.", 404);
    return new NextResponse(null, { status: 204 });
  } catch {
    return jsonError("The share link could not be revoked. Try again.", 503);
  }
}
