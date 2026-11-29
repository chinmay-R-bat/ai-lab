import type { Metadata } from "next";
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const mode = getAppMode();
  const cloudConfigured = getSupabasePublicConfig() !== null;
  let userEmail: string | null = null;
  if (mode === "supabase" && cloudConfigured) {
    const client = await createSupabaseServerClient();
    userEmail = (await getAuthenticatedUser(client))?.email ?? null;
  }

  return (
    <html lang="en" data-app-mode={mode}>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader mode={mode} userEmail={userEmail} cloudConfigured={cloudConfigured} />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
