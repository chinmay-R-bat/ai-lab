import { NextResponse, type NextRequest } from "next/server";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { requireAuthenticatedUser } from "@/lib/supabase/server";

export async function requireCloudContext(request?: NextRequest) {
  if (request && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return { ok: false as const, response: NextResponse.json({ error: "This request could not be verified." }, { status: 403 }) };
    }
  }
  if (getAppMode() !== "supabase") {
    return { ok: false as const, response: NextResponse.json({ error: "Cloud accounts are disabled in demo mode." }, { status: 404 }) };
  }
  if (!getSupabasePublicConfig()) {
    return { ok: false as const, response: NextResponse.json({ error: "Supabase cloud mode is not configured on this app." }, { status: 503 }) };
  }
  const context = await requireAuthenticatedUser();
  if (!context) {
    return { ok: false as const, response: NextResponse.json({ error: "Sign in to continue." }, { status: 401 }) };
  }
  return { ok: true as const, ...context };
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
