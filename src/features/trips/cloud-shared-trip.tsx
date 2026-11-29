"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { SharedTripProjectionSchema, type SharedTripProjection } from "@/domain/sharing/share-schema";

function amount(value: { amount: string; currency: string; status: string } | null | undefined) {
  if (!value) return "Not estimated";
  return `${value.amount} ${value.currency} · ${value.status.replaceAll("_", " ")}`;
}

export function CloudSharedTrip({ trip }: { trip: SharedTripProjection }) {
  const dates = trip.startDate && trip.endDate
    ? `${trip.startDate} – ${trip.endDate}`
    : `${trip.durationDays} days · flexible dates`;

  return (
    <WorkspaceLayout activePath="/share">
      <main className="mx-auto max-w-4xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Shared itinerary · read only</p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl">{trip.title}</h1>
            <p className="mt-2 text-text-muted">{trip.destination.name}, {trip.destination.country}</p>
          </div>
          <Badge>{trip.feasibilityStatus.replaceAll("_", " ")}</Badge>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-surface p-4 text-sm text-text-muted">
          <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" className="size-4" />{dates}</span>
          <span className="inline-flex items-center gap-2"><Users aria-hidden="true" className="size-4" />{trip.travellerCount} travellers</span>
          <span>{trip.destination.timezone}</span>
        </div>

        {trip.activities.length ? (
          <ol className="mt-6 space-y-3">
            {trip.activities.map((activity, index) => (
              <li key={`${activity.dayNumber}-${activity.sequence}-${index}`} className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-primary">Day {activity.dayNumber}{activity.localDate ? ` · ${activity.localDate}` : ""}</p>
                    <h2 className="mt-1 font-semibold">{activity.title}</h2>
                    <p className="mt-1 text-sm text-text-muted">
                      {activity.startLocal && activity.endLocal ? `${activity.startLocal}–${activity.endLocal} · ` : ""}
                      {activity.durationMinutes} min · {activity.status.replaceAll("_", " ")}
                    </p>
                  </div>
                  <p className="text-right text-sm text-text-muted">{trip.includeBudget ? amount(activity.estimatedCost) : "Budget hidden"}</p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-6 rounded-2xl bg-surface p-5 text-sm text-text-muted">No itinerary activities are included in this share.</p>
        )}

        {trip.transportLegs.length ? (
          <section className="mt-6 rounded-2xl bg-surface p-5">
            <h2 className="font-serif text-xl">Route notes</h2>
            <ul className="mt-3 space-y-2 text-sm text-text-muted">
              {trip.transportLegs.map((leg, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-2">
                  <span>{leg.mode} · {leg.status.replaceAll("_", " ")}</span>
                  <span>{leg.durationMinutes ? `${leg.durationMinutes} min` : "Duration unavailable"}{leg.distanceMeters ? ` · ${Math.round(leg.distanceMeters / 100) / 10} km` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {trip.includeBudget ? (
          <section className="mt-6 rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-serif text-xl">Budget · {trip.budget?.status.replaceAll("_", " ") ?? "details unavailable"}</h2>
            {trip.budget ? (
              <dl className="mt-4 grid gap-3 sm:grid-cols-3">
                <div><dt className="text-xs text-text-muted">Planning limit</dt><dd className="mt-1 text-sm font-semibold">{amount(trip.budget.budgetGroupLimit)}</dd></div>
                <div><dt className="text-xs text-text-muted">Known subtotal</dt><dd className="mt-1 text-sm font-semibold">{amount(trip.budget.knownSubtotal)}</dd></div>
                <div><dt className="text-xs text-text-muted">Remaining known budget</dt><dd className="mt-1 text-sm font-semibold">{amount(trip.budget.remainingKnownBudget)}</dd></div>
              </dl>
            ) : null}
            {trip.budgetItems.length ? (
              <ul className="mt-4 divide-y divide-border border-t border-border">
                {trip.budgetItems.map((item, index) => (
                  <li key={`${item.category}-${index}`} className="flex justify-between gap-3 py-3 text-sm">
                    <span>{item.label} <span className="text-xs text-text-muted">· {item.status.replaceAll("_", " ")}</span></span>
                    <span className="shrink-0">{amount(item.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : (
          <p className="mt-6 rounded-xl bg-surface-muted p-4 text-sm text-text-muted">The owner chose not to include budget details.</p>
        )}

        <p className="mt-6 text-xs leading-5 text-text-muted">Shared plans contain estimates and source status as recorded by the owner. Verify provider details before travel.</p>
      </main>
    </WorkspaceLayout>
  );
}

export function CloudSharedTripLoader({ token }: { token: string }) {
  const [trip, setTrip] = useState<SharedTripProjection | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" });
        const body: unknown = await response.json().catch(() => null);
        if (!response.ok || typeof body !== "object" || body === null || !("trip" in body)) {
          throw new Error("The share link is unavailable.");
        }
        const projection = SharedTripProjectionSchema.parse(body.trip);
        if (!cancelled) setTrip(projection);
      } catch {
        if (!cancelled) setError("This share link is invalid, expired, revoked, or temporarily unavailable.");
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [token]);

  if (trip) return <CloudSharedTrip trip={trip} />;
  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-10">
        <section className="rounded-2xl border border-border bg-surface p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Shared itinerary</p>
          <h1 className="mt-3 font-serif text-3xl">This share link is unavailable.</h1>
          <p className="mt-3 text-sm leading-6 text-text-muted">{error} Ask the trip owner for a current link.</p>
        </section>
      </main>
    );
  }
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-10">
      <section aria-busy="true" className="rounded-2xl border border-border bg-surface p-6">
        <p className="text-sm text-text-muted">Verifying shared itinerary…</p>
        <div className="mt-4 h-40 animate-pulse rounded-xl bg-surface-muted" />
      </section>
    </main>
  );
}
