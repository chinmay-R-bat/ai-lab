import { NextResponse, type NextRequest } from "next/server";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { safeRedirectPath } from "@/lib/supabase/redirect";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const next = safeRedirectPath(url.searchParams.get("next"), "/trips");
  const code = url.searchParams.get("code");
  if (getAppMode() !== "supabase" || !getSupabasePublicConfig() || !code) {
    return NextResponse.redirect(new URL("/auth/sign-in?status=callback-failed", url));
  }

  try {
    const client = await createSupabaseServerClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (error) throw error;
    const user = await getAuthenticatedUser(client);
    if (user) {
      await client.from("profiles").upsert({ id: user.id }, { onConflict: "id", ignoreDuplicates: true });
    }
    return NextResponse.redirect(new URL(next, url));
  } catch {
    return NextResponse.redirect(new URL("/auth/sign-in?status=callback-failed", url));
  }
}
