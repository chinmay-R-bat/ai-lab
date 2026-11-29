import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, requireCloudContext } from "@/lib/server/cloud-context";

const profileColumns = "id,display_name,locale,preferred_currency,default_travel_pace,default_traveller_count,created_at,updated_at" as const;
const preferencesSchema = z.strictObject({
  currency: z.enum(["INR", "USD", "EUR", "GBP"]),
  pace: z.enum(["relaxed", "balanced", "packed"]),
  travellers: z.number().int().min(1).max(20),
});
const patchSchema = z.strictObject({
  displayName: z.string().trim().max(120).nullable().optional(),
  preferences: preferencesSchema.optional(),
  onlyIfEmpty: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  try {
    let { data, error } = await auth.client
      .from("profiles")
      .select(profileColumns)
      .eq("id", auth.user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) {
      const inserted = await auth.client.from("profiles").insert({ id: auth.user.id }).select(profileColumns).single();
      data = inserted.data;
      error = inserted.error;
      if (error || !data) throw error;
    }
    return NextResponse.json({ profile: data }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Account preferences could not be loaded. Try again.", 503);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireCloudContext(request);
  if (!auth.ok) return auth.response;
  const body: unknown = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success || (!parsed.data.preferences && parsed.data.displayName === undefined)) {
    return jsonError("The profile update did not pass validation.", 400);
  }

  try {
    let result;
    if (parsed.data.preferences && parsed.data.onlyIfEmpty) {
      const { data, error } = await auth.client.rpc("merge_profile_preferences", {
        p_preferred_currency: parsed.data.preferences.currency,
        p_default_travel_pace: parsed.data.preferences.pace,
        p_default_traveller_count: parsed.data.preferences.travellers,
      });
      if (error) throw error;
      result = data?.[0] ?? null;
    } else {
      const update: {
        display_name?: string | null;
        preferred_currency?: string;
        default_travel_pace?: string;
        default_traveller_count?: number;
      } = {};
      if (parsed.data.displayName !== undefined) update.display_name = parsed.data.displayName;
      if (parsed.data.preferences) {
        update.preferred_currency = parsed.data.preferences.currency;
        update.default_travel_pace = parsed.data.preferences.pace;
        update.default_traveller_count = parsed.data.preferences.travellers;
      }
      const { data, error } = await auth.client
        .from("profiles")
        .update(update)
        .eq("id", auth.user.id)
        .select(profileColumns)
        .maybeSingle();
      if (error) throw error;
      result = data;
    }
    if (!result) return jsonError("The account profile is unavailable.", 404);
    return NextResponse.json({ profile: result }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return jsonError("Account preferences could not be saved. Try again.", 503);
  }
}
