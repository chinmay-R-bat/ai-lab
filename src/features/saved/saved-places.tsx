"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, Search } from "lucide-react";
import { WorkspaceLayout } from "@/components/layout/workspace-layout";
import { DestinationCard } from "@/components/destinations/destination-card";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeading } from "@/components/shared/section-heading";
import type { Destination } from "@/data/demo";
import { demoDestinations } from "@/data/demo";
import { readSavedPlaces, saveSavedPlaces } from "@/data/local-preferences";

export function SavedPlaces() {
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Read browser storage only after hydration to avoid mismatching server markup.
      setSavedIds(readSavedPlaces());
    } catch {
      setError("Saved places could not be read from this browser.");
    } finally {
      setIsReady(true);
    }
  }, []);

  const savedDestinations = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return demoDestinations.filter(
      (destination) =>
        savedIds.includes(destination.id) &&
        `${destination.name} ${destination.country}`
          .toLowerCase()
          .includes(normalized),
    );
  }, [query, savedIds]);

  function removeSaved(destination: Destination) {
    const next = savedIds.filter((id) => id !== destination.id);
    setSavedIds(next);
    setNotice(`${destination.name} removed from saved places.`);
    try {
      saveSavedPlaces(next);
      setError("");
    } catch {
      setError(
        "The change is visible for now, but this browser could not save it.",
      );
    }
  }

  return (
    <WorkspaceLayout activePath="/saved">
      <main>
        <SectionHeading
          headingLevel="h1"
          eyebrow="Keep a few ideas close"
          title="Saved places"
          description="A short list of destinations you have bookmarked from the local demo catalog."
        />
        {error ? (
          <p role="status" className="mt-5 rounded-xl bg-warning/10 p-3 text-sm text-warning">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="mt-5 rounded-xl bg-primary/10 p-3 text-sm text-primary">
            {notice}
          </p>
        ) : null}

        {!isReady ? (
          <div aria-busy="true" className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="h-80 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-80 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : savedIds.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="Your shortlist starts with a spark."
              description="Bookmark a place while you explore. Saved places stay in this browser only."
              actionLabel="Explore destinations"
              actionHref="/discover"
            >
              <Bookmark aria-hidden="true" className="mx-auto mb-4 size-8 text-primary" />
            </EmptyState>
          </div>
        ) : savedDestinations.length > 0 ? (
          <>
            <label className="relative mt-6 block max-w-md">
              <span className="sr-only">Search saved places</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-3.5 size-4 text-text-muted"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your saved places"
                className="min-h-12 w-full rounded-xl border border-border bg-surface pl-10 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              />
            </label>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {savedDestinations.map((destination) => (
                <DestinationCard
                  key={destination.id}
                  destination={destination}
                  saved
                  onToggleSaved={() => removeSaved(destination)}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
            <h2 className="font-serif text-2xl">No saved places match.</h2>
            <p className="mt-2 text-sm text-text-muted">
              Search another name or clear the search field.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 min-h-11 rounded-lg px-3 text-sm font-semibold text-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Show saved places
            </button>
          </div>
        )}

        <p className="mt-7 rounded-2xl bg-surface-muted p-4 text-sm leading-6 text-text-muted">
          Saved destinations contain no account data. Their photos are locally
          stored demo assets and their budget figures are illustrative only.
        </p>
      </main>
    </WorkspaceLayout>
  );
}
