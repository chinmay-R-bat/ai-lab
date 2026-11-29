import "server-only";

import { createClient } from "@supabase/supabase-js";
import { SharedTripProjectionSchema } from "@/domain/sharing/share-schema";
import { getSupabasePublicConfig } from "@/lib/config/app-mode";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { SharedTripProjection } from "@/domain/sharing/share-schema";
import { hashShareToken, isCloudShareToken } from "@/domain/sharing/share-token";

export { isCloudShareToken } from "@/domain/sharing/share-token";

export async function resolveShareToken(token: string): Promise<SharedTripProjection | null> {
  if (!isCloudShareToken(token)) return null;
  const config = getSupabasePublicConfig();
  if (!config) return null;
  const client = createClient<Database>(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  const { data, error } = await client.rpc("resolve_trip_share", {
    p_token_hash: hashShareToken(token),
  });
  if (error || data === null) return null;
  const parsed = SharedTripProjectionSchema.safeParse(data as Json);
  return parsed.success ? parsed.data : null;
}
