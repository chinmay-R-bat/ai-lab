import { Suspense } from "react";
import type { Metadata } from "next";
import { SharedTrip } from "@/features/trips/shared-trip";
import { CloudSharedTripLoader } from "@/features/trips/cloud-shared-trip";
import { getAppMode } from "@/lib/config/app-mode";
import { isCloudShareToken } from "@/services/trip-sharing-service";

export const metadata: Metadata = {
  title: "Shared trip",
  description: "A read-only Wayfinder itinerary shared by its owner.",
};

export default function SharedTripPage({
  params,
}: PageProps<"/share/[tripId]">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-16">
          <div aria-busy="true" className="h-96 animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <SharedTripContent params={params} />
    </Suspense>
  );
}

async function SharedTripContent({
  params,
}: Pick<PageProps<"/share/[tripId]">, "params">) {
  const { tripId } = await params;
  if (getAppMode() === "supabase" && isCloudShareToken(tripId)) {
    return <CloudSharedTripLoader token={tripId} />;
  }
  return <SharedTrip tripId={tripId} />;
}
