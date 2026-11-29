import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "@/lib/config/app-mode";
import type { Database } from "@/lib/supabase/database.types";

export async function createSupabaseServerClient() {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Supabase cloud mode is not configured.");

  const cookieStore = await cookies();
  return createServerClient<Database>(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies; proxy.ts refreshes sessions.
        }
      },
    },
  });
}

export type AuthenticatedUser = {
  id: string;
  email: string | null;
};

export async function getAuthenticatedUser(
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<AuthenticatedUser | null> {
  const { data, error } = await client.auth.getClaims();
  const subject = data?.claims?.sub;
  if (error || !data || typeof subject !== "string") return null;
  return {
    id: subject,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
  };
}

export async function requireAuthenticatedUser() {
  const client = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(client);
  return user ? { client, user } : null;
}
