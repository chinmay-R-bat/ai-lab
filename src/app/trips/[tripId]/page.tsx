import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTrip } from "@/data/demo";
import { TripWorkspace } from "@/features/trip-workspace/trip-workspace";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";

export const metadata: Metadata = {
  title: "Trip workspace",
  description: "Review and edit a Wayfinder itinerary.",
};

export default function TripPage({
  params,
  searchParams,
}: PageProps<"/trips/[tripId]">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <TripPageContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function TripPageContent({
  params,
  searchParams,
}: Pick<PageProps<"/trips/[tripId]">, "params" | "searchParams">) {
  const [{ tripId }, { newTrip, view }] = await Promise.all([
    params,
    searchParams,
  ]);
  const initialView = Array.isArray(view) ? view[0] : view;

  if (getAppMode() === "supabase") {
    if (!getSupabasePublicConfig()) {
      return (
        <TripWorkspace
          key={tripId}
          initialTrip={null}
          initialStructuredTrip={null}
          tripId={tripId}
          newTrip={false}
          initialView={initialView}
          mode="supabase"
          cloudError="Cloud mode needs the Supabase URL and publishable key configured on this server."
        />
      );
    }
    const client = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) redirect(`/auth/sign-in?next=${encodeURIComponent(`/trips/${tripId}`)}`);
    const structured = await new SupabaseTripRepository(client).get(tripId);
    if (!structured) notFound();
    return (
      <TripWorkspace
        key={tripId}
        initialTrip={structuredTripToDemoTrip(structured)}
        initialStructuredTrip={structured}
        tripId={tripId}
        newTrip={false}
        initialView={initialView}
        mode="supabase"
      />
    );
  }

  const trip = getTrip(tripId) ?? null;

  return (
    <TripWorkspace
      key={tripId}
      initialTrip={trip}
      initialStructuredTrip={null}
      tripId={tripId}
      newTrip={newTrip === "1"}
      initialView={initialView}
      mode="demo"
    />
  );
}
