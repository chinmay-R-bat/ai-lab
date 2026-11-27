import { Suspense } from "react";
import type { Metadata } from "next";
import { getTrip } from "@/data/demo";
import { TripWorkspace } from "@/features/trip-workspace/trip-workspace";

export const metadata: Metadata = {
  title: "Trip workspace",
  description: "Review and edit a locally seeded Wayfinder demo itinerary.",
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
  const trip = getTrip(tripId) ?? null;
  const initialView = Array.isArray(view) ? view[0] : view;

  return (
    <TripWorkspace
      key={tripId}
      initialTrip={trip}
      tripId={tripId}
      newTrip={newTrip === "1"}
      initialView={initialView}
    />
  );
}
