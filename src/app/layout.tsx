import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Wayfinder — thoughtful travel planning",
    template: "%s · Wayfinder",
  },
  description:
    "Discover a place, shape a thoughtful itinerary, and keep every travel detail in view.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const mode = getAppMode();
  const cloudConfigured = getSupabasePublicConfig() !== null;

  return (
    <html lang="en" data-app-mode={mode}>
      <body className="flex min-h-dvh flex-col">
        <Suspense
          fallback={
            <SiteHeader mode={mode} userEmail={null} cloudConfigured={cloudConfigured} />
          }
        >
          <AuthenticatedSiteHeader mode={mode} cloudConfigured={cloudConfigured} />
        </Suspense>
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}

async function AuthenticatedSiteHeader({
  mode,
  cloudConfigured,
}: {
  mode: ReturnType<typeof getAppMode>;
  cloudConfigured: boolean;
}) {
  let userEmail: string | null = null;
  if (mode === "supabase" && cloudConfigured) {
    const client = await createSupabaseServerClient();
    userEmail = (await getAuthenticatedUser(client))?.email ?? null;
  }

  return (
    <SiteHeader mode={mode} userEmail={userEmail} cloudConfigured={cloudConfigured} />
  );
}
