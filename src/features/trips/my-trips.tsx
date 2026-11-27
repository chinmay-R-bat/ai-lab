"use client";

import { useEffect, useMemo, useState } from "react";
import { BriefcaseBusiness, Search } from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeading } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import type { DemoTrip } from "@/data/demo";
import { demoTrips } from "@/data/demo";
import {
  readLocalDemoState,
  saveLocalDemoState,
  type LocalDemoState,
} from "@/data/local-demo";
import { TripCard } from "@/features/trips/trip-card";
import { LocalTripRepository } from "@/repositories/trip-repository";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";

type TripFilter = "all" | "ready" | "draft";

export function MyTrips() {
  const [trips, setTrips] = useState<DemoTrip[]>(demoTrips);
  const [localState, setLocalState] = useState<LocalDemoState>({
    addedTrips: [],
    removedTripIds: [],
  });
  const [isReady, setIsReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TripFilter>("all");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const state = readLocalDemoState();
      const structuredTrips = new LocalTripRepository()
        .list()
        .map(structuredTripToDemoTrip);
      const structuredIds = new Set(structuredTrips.map((trip) => trip.id));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrate browser-local trip edits after server rendering.
      setLocalState(state);
      const merged = [
        ...demoTrips.filter(
          (trip) =>
            !state.removedTripIds.includes(trip.id) &&
            !structuredIds.has(trip.id),
        ),
        ...state.addedTrips,
        ...structuredTrips,
      ];
      setTrips([
        ...new Map(merged.map((trip) => [trip.id, trip])).values(),
      ]);
    } catch {
      setStorageError(
        "Saved local demo changes could not be read. Showing the included sample trips instead.",
      );
      setTrips(demoTrips);
    } finally {
      setIsReady(true);
    }
  }, []);

  const visibleTrips = useMemo(() => {
    const normalized = search.trim().toLowerCase();

    return trips.filter((trip) => {
      const matchesSearch =
        !normalized ||
        `${trip.title} ${trip.destinationId} ${trip.dateLabel}`
          .toLowerCase()
          .includes(normalized);
      const matchesFilter =
        filter === "all" ||
        (filter === "ready" && trip.status === "Ready to explore") ||
        (filter === "draft" && trip.status === "Draft");
      return matchesSearch && matchesFilter;
    });
  }, [filter, search, trips]);

  function persist(next: LocalDemoState, nextTrips: DemoTrip[], notice: string) {
    setLocalState(next);
    setTrips(nextTrips);
    setMessage(notice);
    try {
      saveLocalDemoState(next);
      setStorageError("");
    } catch {
      setStorageError(
        "This change is visible now, but browser storage could not save it for your next visit.",
      );
    }
  }

  function duplicateTrip(trip: DemoTrip) {
    const copy: DemoTrip = {
      ...trip,
      id: `local-${Date.now()}`,
      title: `Copy of ${trip.title}`,
      dateLabel: "Dates to be decided",
      updatedLabel: "Draft · Just now",
      status: "Draft",
      activities: trip.activities.map((activity) => ({ ...activity })),
    };
    const next = {
      ...localState,
      addedTrips: [...localState.addedTrips, copy],
    };
    persist(next, [...trips, copy], "A local draft copy was added to My Trips.");
  }

  function deleteTrip(trip: DemoTrip) {
    const confirmed = window.confirm(
      `Remove “${trip.title}” from this browser's demo trips? This does not affect an account or server.`,
    );
    if (!confirmed) return;

    if (new LocalTripRepository().get(trip.id)) {
      new LocalTripRepository().delete(trip.id);
    }

    const isLocalTrip = localState.addedTrips.some((item) => item.id === trip.id);
    const next: LocalDemoState = {
      addedTrips: isLocalTrip
        ? localState.addedTrips.filter((item) => item.id !== trip.id)
        : localState.addedTrips,
      removedTripIds: isLocalTrip
        ? localState.removedTripIds
        : [...new Set([...localState.removedTripIds, trip.id])],
    };
    persist(
      next,
      trips.filter((item) => item.id !== trip.id),
      "Trip removed from this browser's demo list.",
    );
  }

  return (
    <WorkspaceLayout activePath="/trips">
      <main>
        <SectionHeading
          headingLevel="h1"
          eyebrow="Your local workspace"
          title="My trips"
          description="Pick up where you left off, or start a fresh idea. These sample trips and edits stay on this device only."
          action={<ButtonLink href="/plan/new">Plan a trip</ButtonLink>}
        />

        <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Filter trips">
          {[
            { value: "all" as const, label: "All trips" },
            { value: "ready" as const, label: "Ready to explore" },
            { value: "draft" as const, label: "Drafts" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                filter === item.value
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-surface text-text-muted hover:border-primary"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="relative mt-5 block max-w-lg">
          <span className="sr-only">Search trips</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by trip or destination"
            className="min-h-12 w-full rounded-xl border border-border bg-surface pl-10 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          />
        </label>

        {storageError ? (
          <p role="status" className="mt-4 rounded-xl bg-warning/10 p-3 text-sm text-warning">
            {storageError}
          </p>
        ) : null}
        {message ? (
          <p role="status" className="mt-4 rounded-xl bg-primary/10 p-3 text-sm text-primary">
            {message}
          </p>
        ) : null}

        {!isReady ? (
          <div aria-busy="true" className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="h-80 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-80 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : visibleTrips.length > 0 ? (
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {visibleTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onDuplicate={duplicateTrip}
                onDelete={deleteTrip}
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Your next story starts here."
              description="There are no demo trips in this browser right now. Start a trip to create your first local plan."
              actionLabel="Plan a trip"
              actionHref="/plan/new"
            >
              <BriefcaseBusiness aria-hidden="true" className="mx-auto mb-4 size-8 text-primary" />
            </EmptyState>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
            <h2 className="font-serif text-2xl">No trips match this search.</h2>
            <p className="mt-2 text-sm text-text-muted">
              Try a different destination or clear your search.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setFilter("all");
              }}
              className="mt-4 inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Show all trips
            </button>
          </div>
        )}

        <div className="mt-7 rounded-2xl bg-surface-muted p-4 text-sm leading-6 text-text-muted">
          Demo mode is active. Duplicate and delete changes are stored only in
          this browser; no account or cloud storage is connected.
        </div>
      </main>
    </WorkspaceLayout>
  );
}
