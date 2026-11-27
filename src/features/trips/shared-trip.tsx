"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock3, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DemoNote } from "@/components/shared/demo-note";
import { formatCurrency, formatINR, getDestination } from "@/data/demo";
import {
  readSharedTrip,
  type SharedTripSnapshot,
} from "@/data/local-shared-trip";

export function SharedTrip({ tripId }: { tripId: string }) {
  const [snapshot, setSnapshot] = useState<SharedTripSnapshot | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Read the local share snapshot after hydration to avoid mismatching server markup.
      setSnapshot(readSharedTrip(tripId));
    } catch {
      setError("This local shared preview could not be read from this browser.");
    } finally {
      setIsReady(true);
    }
  }, [tripId]);

  if (!isReady) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:py-16">
        <div aria-busy="true" className="space-y-5">
          <div className="h-72 animate-pulse rounded-3xl bg-surface-muted" />
          <div className="h-40 animate-pulse rounded-3xl bg-surface-muted" />
        </div>
      </main>
    );
  }

  if (!snapshot) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <Badge tone="warning">Local preview only</Badge>
        <h1 className="mt-4 font-serif text-3xl">This shared trip isn’t available.</h1>
        <p role={error ? "alert" : "status"} className="mt-3 leading-6 text-text-muted">
          {error ||
            "Shared trip previews are stored in the browser that created them. Ask the trip owner to open the preview on their device."}
        </p>
        <Link
          href="/trips"
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Explore demo trips
        </Link>
      </main>
    );
  }

  const destination = getDestination(snapshot.trip.destinationId);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-14">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        aria-label="Wayfinder home"
      >
        <span className="font-serif text-2xl font-semibold">wayfinder</span>
      </Link>

      <article className="mt-6 overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
        <div className="relative aspect-[16/8] max-h-[440px] bg-surface-muted">
          <Image
            src={snapshot.trip.image}
            alt={snapshot.trip.imageAlt}
            fill
            priority
            sizes="(max-width: 800px) 100vw, 800px"
            className="object-cover"
          />
          <Badge className="absolute left-5 top-5 bg-white/95 text-foreground">
            Read-only demo
          </Badge>
        </div>

        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-primary">
                {destination?.region ?? snapshot.trip.destinationId}
              </p>
              <h1 className="mt-2 text-balance font-serif text-3xl sm:text-4xl">
                {snapshot.title}
              </h1>
            </div>
            <DemoNote>Local sample</DemoNote>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 border-y border-border py-5 text-sm text-text-muted">
            <span className="inline-flex items-center gap-2">
              <CalendarDays aria-hidden="true" className="size-4" />
              {snapshot.dateLabel}
            </span>
            <span className="inline-flex items-center gap-2">
              <Users aria-hidden="true" className="size-4" />
              {snapshot.travellers} travellers
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {formatCurrency(snapshot.budget, snapshot.currency)}
              <span className="ml-1 font-normal text-text-muted">
                {snapshot.budgetScope === "per_person" ? "per person" : "planning limit"}
              </span>
            </span>
          </div>

          <section className="mt-7" aria-labelledby="shared-itinerary-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="shared-itinerary-heading" className="font-serif text-2xl">
                  A day to make your own
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  Flexible sample stops · times, routes and costs aren’t verified.
                </p>
              </div>
              <Badge tone="warning">{snapshot.activities.length} sample stops</Badge>
            </div>

            {snapshot.activities.length > 0 ? (
              <ol className="mt-5 space-y-3">
                {snapshot.activities.map((activity) => (
                  <li
                    key={activity.id}
                    className="grid gap-3 rounded-2xl border border-border p-4 sm:grid-cols-[76px_minmax(0,1fr)] sm:gap-4 sm:p-5"
                  >
                    <span className="text-sm font-semibold tabular-nums text-primary">
                      {activity.time}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <h3 className="font-semibold">{activity.title}</h3>
                        <span className="text-xs text-text-muted">{activity.category}</span>
                      </div>
                      <p className="mt-1 text-sm text-text-muted">{activity.place}</p>
                      <p className="mt-2 text-sm leading-6 text-text-muted">
                        {activity.note}
                      </p>
                      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 aria-hidden="true" className="size-3.5" />
                          {activity.duration} min · mock duration
                        </span>
                        <span>
                          {activity.cost === null
                            ? "Cost not estimated"
                            : activity.cost === 0
                              ? "No cost listed"
                              : `${formatINR(activity.cost)} · mock`}
                        </span>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-5 rounded-2xl border border-dashed border-border p-6 text-sm text-text-muted">
                No stops have been added to this sample itinerary yet.
              </p>
            )}
          </section>

          <p className="mt-7 rounded-2xl bg-surface-muted p-4 text-sm leading-6 text-text-muted">
            This is a local browser preview. It is not published to a server and
            may not open on another device or browser. No transport, booking,
            opening hours or current prices are verified.
          </p>
        </div>
      </article>
    </main>
  );
}
