"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { LngLatBoundsLike, LngLatLike } from "maplibre-gl";

maplibregl.setWorkerUrl(
  new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString(),
);

export function MapLibreTripMap({
  places,
  center,
  emptyAttractionsLabel,
  showRoute = true,
}: {
  places: Array<{
    id: string;
    name: string;
    category: string;
    coordinates: { latitude: number; longitude: number } | null;
    status?: "verified" | "estimated" | "mock" | "stale" | "unavailable" | "user_provided";
  }>;
  center?: { latitude: number; longitude: number };
  emptyAttractionsLabel?: string;
  showRoute?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [status, setStatus] = useState("Loading map…");

  useEffect(() => {
    if (!containerRef.current) return;
    const styleUrl =
      process.env.NEXT_PUBLIC_MAP_STYLE_URL ??
      "https://tiles.openfreemap.org/styles/liberty";
    const mappedPlaces = places.filter(
      (place): place is typeof place & { coordinates: { latitude: number; longitude: number } } =>
        place.coordinates !== null,
    );
    const livePlaces = mappedPlaces.filter(
      (place) => place.status === "verified" || place.status === "estimated",
    );
    let cancelled = false;
    let styleLoaded = false;
    let map: maplibregl.Map | null = null;
    let routeController: AbortController | null = null;
    try {
      const instance = new maplibregl.Map({
        container: containerRef.current,
        style: styleUrl,
        attributionControl: { compact: true },
        center: livePlaces[0]
          ? [livePlaces[0].coordinates.longitude, livePlaces[0].coordinates.latitude]
          : center
            ? [center.longitude, center.latitude]
            : [0, 20],
        zoom: livePlaces.length > 0 ? 11 : center ? 11 : 2,
      });
      map = instance;
      mapRef.current = instance;
      instance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
      instance.on("style.load", async () => {
        if (cancelled) return;
        styleLoaded = true;
        mappedPlaces.forEach((place) => {
          if (place.status !== "verified" && place.status !== "estimated") return;
          const popup = new maplibregl.Popup({ offset: 16 }).setHTML(
            `<strong>${escapeHtml(place.name)}</strong><br/><span>${escapeHtml(place.category)}</span>`,
          );
          new maplibregl.Marker({ color: "#176B5B" })
            .setLngLat([place.coordinates.longitude, place.coordinates.latitude])
            .setPopup(popup)
            .addTo(instance);
        });
        if (livePlaces.length > 1) {
          const bounds = livePlaces.reduce(
            (current, place) =>
              current.extend([
                place.coordinates.longitude,
                place.coordinates.latitude,
              ] as LngLatLike),
            new maplibregl.LngLatBounds(
              [livePlaces[0].coordinates.longitude, livePlaces[0].coordinates.latitude],
              [livePlaces[0].coordinates.longitude, livePlaces[0].coordinates.latitude],
            ),
          );
          instance.fitBounds(bounds as LngLatBoundsLike, { padding: 48, maxZoom: 13 });
        }
        const coordinates = livePlaces
          .slice(0, 50)
          .map((place) => [place.coordinates.longitude, place.coordinates.latitude] as [number, number]);
        if (showRoute && coordinates.length >= 2) {
          try {
            routeController = new AbortController();
            const response = await fetch("/api/providers/routing/directions", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ coordinates, profile: "foot-walking" }),
              signal: routeController.signal,
            });
            const result: unknown = await response.json();
            if (cancelled) return;
            if (
              response.ok &&
              result &&
              typeof result === "object" &&
              "status" in result &&
              result.status === "success" &&
              "data" in result &&
              result.data &&
              typeof result.data === "object" &&
              "coordinates" in result.data &&
              Array.isArray(result.data.coordinates)
            ) {
              instance.addSource("wayfinder-route", {
                type: "geojson",
                data: {
                  type: "Feature",
                  properties: {},
                  geometry: {
                    type: "LineString",
                    coordinates: result.data.coordinates,
                  },
                },
              });
              instance.addLayer({
                id: "wayfinder-route",
                type: "line",
                source: "wayfinder-route",
                paint: {
                  "line-color": "#176B5B",
                  "line-width": 4,
                  "line-opacity": 0.85,
                },
              });
              setStatus("Live route geometry and attraction markers");
              return;
            }
          } catch {
            if (cancelled) return;
          }
        }
        setStatus(
          livePlaces.length > 0 && !showRoute
            ? "Live/estimated attraction markers; route geometry was not requested"
            : livePlaces.length > 0
              ? "Live/estimated markers available; route geometry unavailable"
              : mappedPlaces.length > 0
                ? "No live attractions available. Demo markers are not shown as live data."
                : emptyAttractionsLabel ?? "Map loaded; no live attractions available",
        );
      });
      instance.on("error", () => {
        if (!cancelled && !styleLoaded) {
          setStatus("Map style unavailable; the city search and demo destinations remain usable.");
        }
      });
    } catch {
      window.setTimeout(() => {
        if (!cancelled) {
          setStatus(
            "Map could not be initialized; the city search and demo destinations remain usable.",
          );
        }
      }, 0);
    }
    return () => {
      cancelled = true;
      routeController?.abort();
      map?.remove();
      if (mapRef.current === map) mapRef.current = null;
    };
  }, [center, emptyAttractionsLabel, places, showRoute]);

  return (
    <div className="relative h-64 min-w-0 w-full sm:h-80">
      <div ref={containerRef} className="absolute inset-0 h-full w-full" />
      <p role="status" aria-live="polite" className="absolute bottom-3 left-3 z-[1] max-w-[calc(100%-1.5rem)] rounded-lg bg-white/95 px-3 py-2 text-xs text-foreground shadow">
        {status}
      </p>
      <p className="absolute left-3 top-3 z-[1] rounded-lg bg-white/95 px-2 py-1 text-[10px] text-foreground shadow">
        Map tiles: OpenFreeMap · Map data: © OpenStreetMap contributors
      </p>
    </div>
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
