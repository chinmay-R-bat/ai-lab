"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { useState } from "react";
import { demoDestinations } from "@/data/demo";
import { Button } from "@/components/ui/button";
import { CitySearch, type CitySearchResult } from "@/components/forms/city-search";

export function HomePlanner() {
  const router = useRouter();
  const [destination, setDestination] = useState(demoDestinations[0].id);
  const [destinationName, setDestinationName] = useState(demoDestinations[0].name);
  const [resolvedCity, setResolvedCity] = useState<CitySearchResult | null>(null);
  const [days, setDays] = useState("5");

  function startPlanning() {
    const query = new URLSearchParams({ destination, days });
    if (resolvedCity) {
      query.set("destinationName", resolvedCity.name);
      query.set("latitude", String(resolvedCity.latitude));
      query.set("longitude", String(resolvedCity.longitude));
      if (resolvedCity.timezone) query.set("timezone", resolvedCity.timezone);
    }
    router.push(`/plan/new?${query.toString()}`);
  }

  return (
    <form
      className="grid gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_auto] sm:items-end sm:p-5"
      onSubmit={(event) => {
        event.preventDefault();
        startPlanning();
      }}
    >
      <label className="block">
        <span className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-text-muted">
          <MapPin aria-hidden="true" className="size-3.5 text-primary" />
          Where to?
        </span>
        <CitySearch
          id="home-destination"
          label="Search a real city"
          value={destinationName}
          onChange={(value) => {
            setDestinationName(value);
            setResolvedCity(null);
          }}
          onSelect={(result) => {
            setDestination(result.id);
            setDestinationName(result.name);
            setResolvedCity(result);
          }}
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase text-text-muted">
          Number of days
        </span>
        <input
          type="number"
          min={1}
          max={30}
          value={days}
          onChange={(event) => setDays(event.target.value)}
          className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        />
      </label>
      <Button type="submit" className="w-full sm:w-auto">
        Start a plan
        <ArrowRight aria-hidden="true" className="size-4" />
      </Button>
    </form>
  );
}
