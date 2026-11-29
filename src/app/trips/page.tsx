import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MyTrips } from "@/features/trips/my-trips";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";

export const metadata: Metadata = {
  title: "My trips",
  description: "Browse your Wayfinder trips.",
};

export default async function MyTripsPage() {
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
