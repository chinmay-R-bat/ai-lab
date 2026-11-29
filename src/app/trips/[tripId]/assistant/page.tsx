import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTrip } from "@/data/demo";
import { TripAssistant } from "@/features/assistant/trip-assistant";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";
import { SupabaseTripRepository } from "@/repositories/supabase-trip-repository";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";

export const metadata: Metadata = {
  title: "Trip assistant",
  description: "Ask for a validated suggestion about your trip itinerary.",
};

export default function AssistantPage({
  params,
}: PageProps<"/trips/[tripId]/assistant">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <AssistantPageContent params={params} />
    </Suspense>
  );
}

async function AssistantPageContent({
  params,
}: Pick<PageProps<"/trips/[tripId]/assistant">, "params">) {
  const { tripId } = await params;

  if (getAppMode() === "supabase") {
    if (!getSupabasePublicConfig()) {
      return (
        <TripAssistant
          key={tripId}
          initialTrip={null}
          initialStructuredTrip={null}
          tripId={tripId}
          mode="supabase"
          unavailableMessage="Cloud mode needs the Supabase URL and publishable key configured on this server."
        />
      );
    }
    const client = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) redirect(`/auth/sign-in?next=${encodeURIComponent(`/trips/${tripId}/assistant`)}`);
    const structured = await new SupabaseTripRepository(client).get(tripId);
    if (!structured) notFound();
    return (
      <TripAssistant
        key={tripId}
        initialTrip={structuredTripToDemoTrip(structured)}
        initialStructuredTrip={structured}
        tripId={tripId}
        mode="supabase"
      />
    );
  }

  return (
    <TripAssistant
      key={tripId}
      initialTrip={getTrip(tripId) ?? null}
      initialStructuredTrip={null}
      tripId={tripId}
      mode="demo"
    />
  );
}
