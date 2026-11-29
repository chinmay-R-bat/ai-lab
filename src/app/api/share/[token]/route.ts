import { NextResponse, type NextRequest } from "next/server";
import { getAppMode } from "@/lib/config/app-mode";
import { resolveShareToken } from "@/services/trip-sharing-service";
import { checkAIRateLimit } from "@/lib/server/ai-request-guard";

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const rate = checkAIRateLimit("public-share-resolution", request, 30);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Too many share checks. Try again shortly." }, {
      status: 429,
      headers: { "Retry-After": String(rate.retryAfterSeconds), "Cache-Control": "no-store" },
    });
  }
  if (getAppMode() !== "supabase") {
    return NextResponse.json({ error: "This cloud share is unavailable in demo mode." }, { status: 404 });
  }
  const { token } = await context.params;
  const projection = await resolveShareToken(token);
  if (!projection) {
    return NextResponse.json({ error: "This share link is invalid, expired, or revoked." }, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return NextResponse.json({ trip: projection }, { headers: { "Cache-Control": "no-store" } });
}
