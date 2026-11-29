import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TripBuilder } from "@/features/trip-builder/trip-builder";
import { getDestination } from "@/data/demo";
import { getAppMode, getSupabasePublicConfig } from "@/lib/config/app-mode";
import { createSupabaseServerClient, getAuthenticatedUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Plan a trip",
  description: "Shape a travel request using the Wayfinder local demo.",
};

export default function NewTripPage({
  searchParams,
}: PageProps<"/plan/new">) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
          <div aria-busy="true" className="h-[34rem] animate-pulse rounded-3xl bg-surface-muted" />
        </main>
      }
    >
      <NewTripContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewTripContent({
  searchParams,
}: Pick<PageProps<"/plan/new">, "searchParams">) {
  if (getAppMode() === "supabase" && getSupabasePublicConfig()) {
    const client = await createSupabaseServerClient();
    const user = await getAuthenticatedUser(client);
    if (!user) redirect("/auth/sign-in?next=%2Fplan%2Fnew");
  }
  const { destination, days, destinationName, latitude, longitude, timezone } = await searchParams;
  const firstDestination = Array.isArray(destination) ? destination[0] : destination;
  const initialDays = Array.isArray(days) ? days[0] : days;
  const initialDestination = getDestination(firstDestination ?? "")?.id;
  const firstDestinationName = Array.isArray(destinationName)
    ? destinationName[0]
    : destinationName;
  const initialLatitude = Array.isArray(latitude) ? latitude[0] : latitude;
  const initialLongitude = Array.isArray(longitude) ? longitude[0] : longitude;
  const initialTimezone = Array.isArray(timezone) ? timezone[0] : timezone;

  return (
    <TripBuilder
      initialDestination={initialDestination}
      initialDays={initialDays}
      initialDestinationName={firstDestinationName}
      initialLatitude={initialLatitude}
      initialLongitude={initialLongitude}
      initialTimezone={initialTimezone}
    />
  );
}
