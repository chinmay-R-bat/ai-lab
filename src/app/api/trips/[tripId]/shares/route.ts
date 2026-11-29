import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";
import { createShareToken, hashShareToken } from "@/domain/sharing/share-token";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

type RouteContext = { params: Promise<{ tripId: string }> };
const createShareSchema = z.strictObject({
  includeBudget: z.boolean(),
  expiresInDays: z.union([z.literal(null), z.literal(1), z.literal(7), z.literal(30), z.literal(90)]),
});

export async function GET(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  try {
    if (!(await new SupabaseTripRepository(auth.client).get(tripId))) return jsonError("Trip not found.", 404);
    const { data, error } = await auth.client
      .from("share_links")
      .select("id,include_budget,expires_at,revoked_at,created_at")
      .eq("trip_id", tripId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ shares: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Sharing details could not be loaded. Try again.", 503);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const { tripId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const parsed = createShareSchema.safeParse(body);
  if (!parsed.success) return jsonError("Sharing options did not pass validation.", 400);

  try {
    if (!(await new SupabaseTripRepository(auth.client).get(tripId))) return jsonError("Trip not found.", 404);
    const token = createShareToken();
    const expiresAt = parsed.data.expiresInDays === null
      ? null
      : new Date(Date.now() + parsed.data.expiresInDays * 86_400_000).toISOString();
    const { data, error } = await auth.client
      .from("share_links")
      .insert({
        trip_id: tripId,
        owner_id: auth.user.id,
        token_hash: hashShareToken(token),
        include_budget: parsed.data.includeBudget,
        expires_at: expiresAt,
      })
      .select("id,include_budget,expires_at,revoked_at,created_at")
      .single();
    if (error || !data) throw error;
    return NextResponse.json({
      share: data,
      sharePath: `/share/${token}`,
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("The share link could not be created. Try again.", 503);
  }
}
