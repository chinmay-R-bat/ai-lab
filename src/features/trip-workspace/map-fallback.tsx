import Image from "next/image";
import { Map, MapPinOff } from "lucide-react";
import type { Activity, DemoTrip } from "@/data/demo";
import { DemoNote } from "@/components/shared/demo-note";
import type { StructuredTripDraft } from "@/services/planning-service";
import { MapLibreTripMap } from "@/components/maps/maplibre-trip-map";

export function MapFallback({
  trip,
  activities,
  structured,
}: {
  trip: DemoTrip;
  activities: Activity[];
  structured?: StructuredTripDraft | null;
}) {
  return (
    <section aria-labelledby="map-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">A sense of place</p>
          <h2 id="map-heading" className="mt-2 font-serif text-3xl">
            {structured ? "Your places on a map" : "Your places, without a map"}
          </h2>
        </div>
        <DemoNote>MapLibre · OpenFreeMap</DemoNote>
      </div>

      <div className="grid overflow-hidden rounded-2xl border border-border bg-surface lg:grid-cols-[1.1fr_0.9fr]">
        <div className="relative min-h-64 bg-surface-muted sm:min-h-80">
          {structured?.places ? (
            <MapLibreTripMap
              places={structured.places}
              center={structured.destination.coordinates}
              emptyAttractionsLabel="Map loaded; Overpass attractions unavailable"
            />
          ) : (
            <div className="absolute inset-0">
              <Image
                src={trip.image}
                alt={trip.imageAlt}
                fill
                sizes="(max-width: 1000px) 100vw, 55vw"
                className="object-cover"
              />
              <div className="absolute inset-0 flex items-end bg-foreground/30 p-5 sm:p-7">
                <div className="max-w-sm rounded-2xl bg-white/95 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Map aria-hidden="true" className="size-4 text-primary" />
                    A destination image, not a route map
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="p-5 sm:p-7">
          <h3 className="font-serif text-2xl">Places in this sample</h3>
          {activities.length > 0 ? (
            <ol className="mt-5 space-y-4">
              {activities.map((activity, index) => (
                <li key={activity.id} className="flex items-start gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary tabular-nums">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{activity.place}</p>
                    <p className="mt-1 text-sm text-text-muted">{activity.title}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="mt-5 rounded-xl bg-surface-muted p-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <MapPinOff aria-hidden="true" className="size-4 text-text-muted" />
                No sample stops yet
              </p>
              <p className="mt-1 text-sm text-text-muted">
                Add an activity from the itinerary view to see it here.
              </p>
            </div>
          )}
          <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-text-muted">
            {structured
              ? `${structured.transportLegs.length} synthetic route ${structured.transportLegs.length === 1 ? "leg" : "legs"} are associated with this plan; no travel claim is live or mathematically optimal.`
              : "Route order is a user-editable sample sequence. Travel distance and duration are unknown."}
          </p>
          {structured?.providerErrors?.places ? (
            <p role="status" className="mt-3 rounded-xl bg-warning/10 p-3 text-xs leading-5 text-warning">
              Live attraction data unavailable: {structured.providerErrors.places} Demo attraction placeholders remain clearly labelled; no live attraction is implied.
            </p>
          ) : structured?.providerStatus.places === "live" ? (
            <p className="mt-3 text-xs text-text-muted">
              Attraction markers use live Overpass data with estimated provenance.
            </p>
          ) : structured?.providerStatus.places === "mock" ? (
            <p className="mt-3 text-xs text-text-muted">
              Attraction markers and itinerary stops are demo/mock placeholders.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
