import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MyTrips } from "@/features/trips/my-trips";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

export const metadata: Metadata = {
  title: "My trips",
  description: "Browse your Wayfinder trips.",
};

export default function MyTripsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-[28rem] animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <MyTripsContent />
    </Suspense>
  );
}

async function MyTripsContent() {
  if (getAppMode() !== "supabase") return <MyTrips />;
  if (!getSupabasePublicConfig()) {
    return <MyTrips mode="supabase" cloudError="Cloud mode needs the Supabase URL and publishable key configured on this server." />;
  }

  const client = await createSupabaseServerClient();
  const user = await getAuthenticatedUser(client);
  if (!user) redirect("/auth/sign-in?next=%2Ftrips");

  let initialStructuredTrips;
  try {
    initialStructuredTrips = await new SupabaseTripRepository(client).list();
  } catch {
    return <MyTrips mode="supabase" cloudError="Saved account trips could not be loaded. Retry after checking the connection." />;
  }
  return <MyTrips mode="supabase" initialStructuredTrips={initialStructuredTrips} />;
}
