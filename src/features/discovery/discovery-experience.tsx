"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Compass, Search, SlidersHorizontal, X } from "lucide-react";
import { DestinationCard } from "@/components/destinations/destination-card";
import { DemoNote } from "@/components/shared/demo-note";
import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  demoDestinations,
  formatINR,
  getDestination,
} from "@/data/demo";
import { readSavedPlaces, saveSavedPlaces } from "@/data/local-preferences";
import { mockDestinations } from "@/data/catalog";
import { rankDestinations } from "@/domain/planning/discovery";
import { CitySearch, type CitySearchResult } from "@/components/forms/city-search";
import { MapLibreTripMap } from "@/components/maps/maplibre-trip-map";
import { PlaceSchema, type Place } from "@/domain/planning/schemas";

const interestOptions = ["Nature", "Food", "History", "Art", "Photography", "Beaches"];
const PlacesResponseSchema = z.object({
  status: z.literal("success"),
  data: z.array(PlaceSchema),
});
const PlacesUnavailableSchema = z.object({
  status: z.literal("unavailable"),
  upstreamHttpStatus: z.number().int().optional(),
});

export function DiscoveryExperience({
  initialDestination,
  initialBudget,
  initialDays,
  initialCurrency,
  initialScope,
}: {
  initialDestination?: string;
  initialBudget?: string;
  initialDays?: string;
  initialCurrency?: string;
  initialScope?: "whole_group" | "per_person";
}) {
  const [query, setQuery] = useState(
    getDestination(initialDestination ?? "")?.name ?? initialDestination ?? "",
  );
  const [budget, setBudget] = useState(
    initialCurrency && initialCurrency !== "INR" ? "" : initialBudget ?? "",
  );
  const [days, setDays] = useState(initialDays ?? "");
  const [interests, setInterests] = useState<string[]>([]);
  const [sort, setSort] = useState("recommended");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedError, setSavedError] = useState("");
  const [selectedCity, setSelectedCity] = useState<CitySearchResult | null>(null);
  const [realPlaces, setRealPlaces] = useState<Place[]>([]);
  const [realPlacesMessage, setRealPlacesMessage] = useState("");
  const placesControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(false);
  const selectedCityCenter = useMemo(
    () => selectedCity
      ? { latitude: selectedCity.latitude, longitude: selectedCity.longitude }
      : undefined,
    [selectedCity],
  );

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Read browser storage only after hydration to avoid mismatching server markup.
      setSavedIds(readSavedPlaces());
    } catch {
      setSavedError(
        "Saved places could not be loaded from this browser. You can still explore the catalog.",
      );
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      placesControllerRef.current?.abort();
    };
  }, []);

  const filteredDestinations = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const maxBudget = Number(budget);
    const minDays = Number(days);

    const ranked = rankDestinations({
      destinations: mockDestinations,
      durationDays: Number.isFinite(minDays) && minDays > 0 ? minDays : 4,
      budget: {
        amount: maxBudget > 0 ? String(maxBudget) : "0",
        currency: (initialCurrency ?? "INR") as "INR" | "USD" | "EUR" | "GBP",
        basis: initialScope ?? "whole_group",
        status: "mock",
        source: "Synthetic discovery planning envelope",
      },
      budgetScope: initialScope ?? "whole_group",
      interests,
      travellerCount: 2,
    });
    const scoreById = new Map(ranked.map((item) => [item.destination.id, item]));

    return demoDestinations
      .filter((destination) => {
        const matchesQuery =
          !normalizedQuery ||
          `${destination.name} ${destination.country} ${destination.region}`
            .toLowerCase()
            .includes(normalizedQuery) ||
          destination.id === normalizedQuery;
        const matchesBudget =
          !budget ||
          (initialCurrency ?? "INR") !== "INR" ||
          destination.exampleBudget <= maxBudget;
        const matchesDays = !days || destination.duration <= minDays;
        const matchesInterests =
          interests.length === 0 ||
          interests.some((interest) =>
            destination.interests.some(
              (destinationInterest) =>
                destinationInterest.toLowerCase() === interest.toLowerCase(),
            ),
          );

        return matchesQuery && matchesBudget && matchesDays && matchesInterests;
      })
      .sort((a, b) => {
        if (sort === "cost") return a.exampleBudget - b.exampleBudget;
        if (sort === "duration") return a.duration - b.duration;
        return (
          (scoreById.get(b.id)?.matchScore ?? 0) -
          (scoreById.get(a.id)?.matchScore ?? 0)
        );
      });
  }, [budget, days, initialCurrency, initialScope, interests, query, sort]);

  const rankedMatches = useMemo(() => {
    const maxBudget = Number(budget);
    const minDays = Number(days);
    return rankDestinations({
      destinations: mockDestinations,
      durationDays: Number.isFinite(minDays) && minDays > 0 ? minDays : 4,
      budget: {
        amount: maxBudget > 0 ? String(maxBudget) : "0",
        currency: (initialCurrency ?? "INR") as "INR" | "USD" | "EUR" | "GBP",
        basis: initialScope ?? "whole_group",
        status: "mock",
        source: "Synthetic discovery planning envelope",
      },
      budgetScope: initialScope ?? "whole_group",
      interests,
      travellerCount: 2,
    });
  }, [budget, days, initialCurrency, initialScope, interests]);

  function toggleInterest(interest: string) {
    setInterests((current) =>
      current.includes(interest)
        ? current.filter((value) => value !== interest)
        : [...current, interest],
    );
  }

  function toggleSaved(destinationId: string) {
    const next = savedIds.includes(destinationId)
      ? savedIds.filter((id) => id !== destinationId)
      : [...savedIds, destinationId];
    setSavedIds(next);
    try {
      saveSavedPlaces(next);
      setSavedError("");
    } catch {
      setSavedError(
        "This place is saved for now, but browser storage could not keep the change.",
      );
    }
  }

  function clearFilters() {
    setQuery("");
    setBudget("");
    setDays("");
    setInterests([]);
    setSort("recommended");
  }

  async function handleCitySelected(city: CitySearchResult) {
    placesControllerRef.current?.abort();
    const controller = new AbortController();
    placesControllerRef.current = controller;
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 30_000);

    setSelectedCity(city);
    setRealPlaces([]);
    setRealPlacesMessage("Finding mapped attractions…");
    try {
      const response = await fetch("/api/providers/places/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          latitude: city.latitude,
          longitude: city.longitude,
          radiusMeters: 5000,
        }),
        signal: controller.signal,
      });
      if (!mountedRef.current || placesControllerRef.current !== controller) return;
      if (timedOut) {
        setRealPlacesMessage(
          "Attraction discovery timed out; demo destinations remain usable.",
        );
        return;
      }

      let value: unknown;
      try {
        value = await response.json();
      } catch {
        if (!mountedRef.current || placesControllerRef.current !== controller) return;
        setRealPlacesMessage(
          timedOut
            ? "Attraction discovery timed out; demo destinations remain usable."
            : `Attraction discovery returned an invalid response (application HTTP ${response.status}); demo destinations remain usable.`,
        );
        return;
      }
      if (!mountedRef.current || placesControllerRef.current !== controller) return;

      const places = PlacesResponseSchema.safeParse(value);
      if (response.ok && places.success) {
        setRealPlaces(places.data.data);
        setRealPlacesMessage(
          places.data.data.length === 0
            ? "No mapped attractions were returned for this city; the basemap remains available."
            : "",
        );
      } else {
        if (response.ok && !PlacesUnavailableSchema.safeParse(value).success) {
          setRealPlacesMessage(
            "Attraction discovery returned invalid data (application HTTP 200); demo destinations remain usable.",
          );
          return;
        }
        const unavailable = PlacesUnavailableSchema.safeParse(value);
        const upstreamStatus = unavailable.success && unavailable.data.upstreamHttpStatus
          ? `, upstream HTTP ${unavailable.data.upstreamHttpStatus}`
          : "";
        setRealPlacesMessage(
          `Attraction discovery unavailable (application HTTP ${response.status}${upstreamStatus}); demo destination results below are separate from live attractions.`,
        );
      }
    } catch {
      if (!mountedRef.current || placesControllerRef.current !== controller) return;
      setRealPlacesMessage(
        timedOut
          ? "Attraction discovery timed out; demo destinations remain usable."
          : "Attraction discovery could not be completed; demo destinations remain usable.",
      );
    } finally {
      window.clearTimeout(timeout);
      if (placesControllerRef.current === controller) {
        placesControllerRef.current = null;
      }
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14 lg:px-10">
      <SectionHeading
        headingLevel="h1"
        eyebrow="Explore the demo collection"
        title="Find a place that feels like you."
        description="A little inspiration from the local catalog. Filter by what matters, then make the idea your own."
        action={
          <Badge tone="warning">
            <Compass aria-hidden="true" className="size-3.5" />
            Demo destinations
          </Badge>
        }
      />

      {savedError ? (
        <p role="status" className="mt-5 rounded-xl bg-warning/10 p-3 text-sm text-warning">
          {savedError}
        </p>
      ) : null}
      {initialCurrency && initialCurrency !== "INR" ? (
        <p role="status" className="mt-5 rounded-xl bg-warning/10 p-3 text-sm text-warning">
          Budget filtering was skipped because your request uses {initialCurrency}, while local example budgets use INR. No conversion was performed.
        </p>
      ) : null}

      <div className="mt-8 grid gap-8 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold">
              <SlidersHorizontal aria-hidden="true" className="size-4 text-primary" />
              Shape your search
            </h2>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Reset
            </button>
          </div>

          <div className="mt-5 space-y-5">
            <CitySearch
              id="discovery-city"
              label="Search a real city"
              value={query}
              onChange={setQuery}
              onSelect={(city) => void handleCitySelected(city)}
            />
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Search a place</span>
              <span className="relative block">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-3 size-4 text-text-muted"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="City, country, region"
                  className="min-h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                />
              </span>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">
                Example budget up to (INR)
              </span>
              <input
                type="number"
                min={1}
                value={budget}
                onChange={(event) => setBudget(event.target.value)}
                placeholder="Any budget"
                disabled={Boolean(initialCurrency && initialCurrency !== "INR")}
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
              />
              <span className="mt-1 block text-xs text-text-muted">
                {initialCurrency && initialCurrency !== "INR"
                  ? `Your ${initialCurrency} request is not converted; mock examples are in INR.`
                  : "Demo planning envelope only · no currency conversion."}
              </span>
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-medium">
                Days available
              </span>
              <input
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(event) => setDays(event.target.value)}
                placeholder="Any duration"
                className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              />
            </label>

            <fieldset>
              <legend className="mb-3 text-sm font-medium">What sounds good?</legend>
              <div className="flex flex-wrap gap-2">
                {interestOptions.map((interest) => {
                  const checked = interests.includes(interest);

                  return (
                    <button
                      key={interest}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggleInterest(interest)}
                      className={`min-h-10 rounded-full border px-3 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                        checked
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-surface text-text-muted hover:border-primary"
                      }`}
                    >
                      {interest}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="mt-6 rounded-xl bg-surface-muted p-4">
            <p className="text-sm font-semibold">A note on the numbers</p>
            <p className="mt-2 text-xs leading-5 text-text-muted">
              Example budgets are locally seeded mock data. Flights, stays,
              current prices and availability are not verified.
            </p>
          </div>
        </aside>

        <section aria-labelledby="results-heading" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="results-heading" className="font-serif text-2xl">
                Places to consider
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                {filteredDestinations.length}{" "}
                {filteredDestinations.length === 1 ? "place" : "places"} in the
                current demo collection
              </p>
            </div>
            <label className="flex min-h-11 items-center gap-2 text-sm text-text-muted">
              Sort by
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="min-h-11 rounded-lg border border-border bg-surface px-3 font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="recommended">A little inspiration</option>
                <option value="cost">Lowest mock estimate</option>
                <option value="duration">Shortest sample stay</option>
              </select>
            </label>
          </div>

          {selectedCity ? (
            <section className="mt-5 rounded-2xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-primary">Real city search</p>
                  <h3 className="mt-1 font-serif text-xl">
                    {selectedCity.name}
                    {selectedCity.country ? `, ${selectedCity.country}` : ""}
                  </h3>
                </div>
                <Badge tone="neutral">Open-Meteo geocoding</Badge>
              </div>
              {realPlacesMessage ? (
                <p role="status" className="mt-3 text-sm text-text-muted">{realPlacesMessage}</p>
              ) : null}
              <div className="mt-4 overflow-hidden rounded-xl border border-border">
                <MapLibreTripMap
                  places={realPlaces}
                  center={selectedCityCenter}
                  showRoute={false}
                  emptyAttractionsLabel={`Map loaded for ${selectedCity.name}; no mapped attractions available`}
                />
              </div>
              {realPlaces.length > 0 ? (
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {realPlaces.slice(0, 12).map((place) => (
                    <li key={place.id} className="rounded-xl bg-surface-muted p-4">
                      <p className="font-semibold">{place.name}</p>
                      <p className="mt-1 text-xs text-text-muted">
                        {place.category} · OpenStreetMap · estimated
                      </p>
                      {place.knownCost ? (
                        <p className="mt-2 text-xs text-text-muted">
                          Cost data: {place.knownCost.amount} {place.knownCost.currency}
                        </p>
                      ) : (
                        <p className="mt-2 text-xs text-text-muted">Cost unknown; not treated as zero.</p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-4 text-xs text-text-muted">
                © OpenStreetMap contributors · Opening hours and admission prices remain unavailable unless supplied.
              </p>
            </section>
          ) : null}

          {filteredDestinations.length > 0 ? (
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              {filteredDestinations.map((destination) => {
                const match = rankedMatches.find(
                  (item) => item.destination.id === destination.id,
                );
                return (
                  <DestinationCard
                    key={destination.id}
                    destination={destination}
                    saved={savedIds.includes(destination.id)}
                    onToggleSaved={toggleSaved}
                    matchScore={match?.matchScore}
                    matchReasons={match?.reasons}
                  />
                );
              })}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
              <h3 className="font-serif text-2xl">No places fit these filters.</h3>
              <p className="mx-auto mt-3 max-w-md leading-6 text-text-muted">
                The demo catalog is intentionally small. Try a broader budget,
                more days, or fewer interests.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={clearFilters}
              >
                <X aria-hidden="true" className="size-4" />
                Clear filters
              </Button>
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <DemoNote>Local catalog</DemoNote>
            <p className="text-xs text-text-muted">
              Example per-trip budget range:{" "}
              <span className="font-semibold tabular-nums">
                {filteredDestinations.length > 0
                  ? `${formatINR(
                      Math.min(
                        ...filteredDestinations.map(
                          (destination) => destination.exampleBudget,
                        ),
                      ),
                    )}–${formatINR(
                      Math.max(
                        ...filteredDestinations.map(
                          (destination) => destination.exampleBudget,
                        ),
                      ),
                    )}`
                  : "Not available"}
              </span>{" "}
              in mock data only.
            </p>
          </div>
        </section>
      </div>

      <div className="sr-only" aria-live="polite">
        {filteredDestinations.length} destinations match your filters
      </div>
    </div>
  );
}
