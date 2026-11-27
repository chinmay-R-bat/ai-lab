import { Suspense } from "react";
import type { Metadata } from "next";
import { getTrip } from "@/data/demo";
import { TripAssistant } from "@/features/assistant/trip-assistant";

export const metadata: Metadata = {
  title: "Trip assistant",
  description: "Ask for a local demo suggestion about your sample itinerary.",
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

  return (
    <TripAssistant
      key={tripId}
      initialTrip={getTrip(tripId) ?? null}
      tripId={tripId}
    />
  );
}
