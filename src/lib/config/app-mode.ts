import { z } from "zod";

export const AppModeSchema = z.enum(["demo", "supabase"]);
export type AppMode = z.infer<typeof AppModeSchema>;

const SupabasePublicConfigSchema = z.object({
  url: z.string().url(),
  publishableKey: z.string().min(1),
});

export type SupabasePublicConfig = z.infer<typeof SupabasePublicConfigSchema>;

export function parseAppMode(value: string | undefined): AppMode {
  if (value === undefined || value.trim() === "") return "demo";
  return AppModeSchema.parse(value.trim());
}

export function getAppMode(): AppMode {
  return parseAppMode(process.env.APP_MODE);
}

export function parseSupabasePublicConfig(input: {
  url: string | undefined;
  publishableKey: string | undefined;
}): SupabasePublicConfig | null {
  if (!input.url || !input.publishableKey) return null;
  const result = SupabasePublicConfigSchema.safeParse({
    url: input.url,
    publishableKey: input.publishableKey,
  });
  return result.success ? result.data : null;
}

export function getSupabasePublicConfig(): SupabasePublicConfig | null {
  return parseSupabasePublicConfig({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
}

export function getCloudAvailability() {
  const mode = getAppMode();
  const configured = getSupabasePublicConfig() !== null;
  return {
    mode,
    configured,
    available: mode === "supabase" && configured,
  } as const;
}
