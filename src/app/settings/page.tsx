import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LocalSettings } from "@/features/settings/local-settings";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Wayfinder planning preferences.",
};

export default async function SettingsPage() {
  const mode = getAppMode();
  if (mode === "supabase" && getSupabasePublicConfig()) {
    const client = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) redirect("/auth/sign-in?next=%2Fsettings");
  }
  return <LocalSettings mode={mode} />;
}
