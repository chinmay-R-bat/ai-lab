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
import { ImportLocalTrips } from "@/features/trips/import-local-trips";
import { LocalTripRepository } from "@/repositories/trip-repository";
import { createTripRepositoryClient } from "@/repositories/trip-repository-client";
import type { StructuredTripDraft } from "@/services/planning-service";
import { structuredTripToDemoTrip } from "@/services/trip-presenter";
import type { AppMode } from "@/lib/config/app-mode";

type TripFilter = "all" | "ready" | "draft";

export function MyTrips({
  mode = "demo",
  initialStructuredTrips = [],
  cloudError = "",
}: {
  mode?: AppMode;
  initialStructuredTrips?: StructuredTripDraft[];
  cloudError?: string;
}) {
  const initialCloudTrips = initialStructuredTrips.map(structuredTripToDemoTrip);
  const [trips, setTrips] = useState<DemoTrip[]>(mode === "supabase" ? initialCloudTrips : demoTrips);
  const [structuredById, setStructuredById] = useState<Record<string, StructuredTripDraft>>(
    Object.fromEntries(initialStructuredTrips.map((trip) => [trip.id, trip])),
  );
  const [localState, setLocalState] = useState<LocalDemoState>({
    addedTrips: [],
    removedTripIds: [],
  });
  const [isReady, setIsReady] = useState(mode === "supabase");
  const [storageError, setStorageError] = useState(cloudError);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TripFilter>("all");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (mode === "supabase") return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return null;
      const state = readLocalDemoState();
      return new LocalTripRepository().list().then((storedTrips) => ({ state, storedTrips }));
    }).then((loaded) => {
      if (!loaded || cancelled) return;
      const { state, storedTrips } = loaded;
      const structuredTrips = storedTrips
        .map(structuredTripToDemoTrip);
      const structuredIds = new Set(structuredTrips.map((trip) => trip.id));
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
      setTrips([...new Map(merged.map((trip) => [trip.id, trip])).values()]);
    }).catch(() => {
      if (cancelled) return;
      setStorageError(
        "Saved local demo changes could not be read. Showing the included sample trips instead.",
      );
    }).finally(() => { if (!cancelled) setIsReady(true); });
    return () => { cancelled = true; };
  }, [mode]);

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

  async function duplicateTrip(trip: DemoTrip) {
    if (mode === "supabase") {
      const source = structuredById[trip.id];
      if (!source) {
        setStorageError("This trip is not available to duplicate. Reload the account trip list and try again.");
        return;
      }
      try {
        const now = new Date().toISOString();
        const duplicate = await createTripRepositoryClient(mode).save({
          ...source,
          id: `local-${Date.now()}`,
          title: `Copy of ${source.title}`,
          status: "modified",
          createdAt: now,
          updatedAt: now,
        }, { changeMetadata: { action: "duplicate" } });
        setStructuredById((current) => ({ ...current, [duplicate.id]: duplicate }));
        setTrips((current) => [structuredTripToDemoTrip(duplicate), ...current]);
        setMessage("A separate account trip was created. The original was not changed.");
        setStorageError("");
      } catch {
        setStorageError("The trip could not be duplicated. The original remains unchanged.");
      }
      return;
    }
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

  async function deleteTrip(trip: DemoTrip) {
    const confirmed = window.confirm(
      mode === "supabase"
        ? `Delete “${trip.title}” from this Wayfinder account? Its revisions and share links will also be removed.`
        : `Remove “${trip.title}” from this browser's demo trips? This does not affect an account or server.`,
    );
    if (!confirmed) return;

    if (mode === "supabase") {
      try {
        await createTripRepositoryClient(mode).delete(trip.id);
        setStructuredById((current) => {
          const next = { ...current };
          delete next[trip.id];
          return next;
        });
        setTrips((current) => current.filter((item) => item.id !== trip.id));
        setMessage("Trip deleted from this account.");
        setStorageError("");
      } catch {
        setStorageError("This trip could not be deleted. Reload the page and try again.");
      }
      return;
    }

    if (await new LocalTripRepository().get(trip.id)) {
      await new LocalTripRepository().delete(trip.id);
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
          eyebrow={mode === "supabase" ? "Your account workspace" : "Your local workspace"}
          title="My trips"
          description={mode === "supabase" ? "Your saved trips belong to your account. Imported browser trips remain on this device as a recovery copy." : "Pick up where you left off, or start a fresh idea. These sample trips and edits stay on this device only."}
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
        {mode === "supabase" && !cloudError ? (
          <ImportLocalTrips onImported={(trip) => {
            setStructuredById((current) => ({ ...current, [trip.id]: trip }));
            setTrips((current) => [structuredTripToDemoTrip(trip), ...current.filter((item) => item.id !== trip.id)]);
            setMessage("Local trip imported. The browser copy remains available.");
          }} />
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
                isCloud={mode === "supabase"}
                onDuplicate={duplicateTrip}
                onDelete={deleteTrip}
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title={mode === "supabase" ? "Your account is ready for a first trip." : "Your next story starts here."}
              description={mode === "supabase" ? "Create a trip or import a structured trip saved in this browser." : "There are no demo trips in this browser right now. Start a trip to create your first local plan."}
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

        {mode === "demo" ? (
          <div className="mt-7 rounded-2xl bg-surface-muted p-4 text-sm leading-6 text-text-muted">
            Demo mode is active. Duplicate and delete changes are stored only in
            this browser; no account or cloud storage is connected.
          </div>
        ) : null}
      </main>
    </WorkspaceLayout>
  );
}
