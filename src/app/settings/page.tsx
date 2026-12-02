import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LocalSettings } from "@/features/settings/local-settings";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Wayfinder planning preferences.",
};

export default function SettingsPage() {
  const mode = getAppMode();
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-[28rem] animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <SettingsContent mode={mode} />
    </Suspense>
  );
}

async function SettingsContent({ mode }: { mode: ReturnType<typeof getAppMode> }) {
  if (mode === "supabase" && getSupabasePublicConfig()) {
    const client = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) redirect("/auth/sign-in?next=%2Fsettings");
  }
  return <LocalSettings mode={mode} />;
}
