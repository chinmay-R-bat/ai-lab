import { z } from "zod";
import type { Place } from "@/domain/planning/schemas";
import type { PlacesProvider, ProviderResult } from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";

const OverpassSchema = z.object({
  elements: z.array(z.object({
    id: z.number(),
    type: z.enum(["node", "way", "relation"]),
    lat: z.number().optional(),
    lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(),
    tags: z.record(z.string(), z.string()).optional(),
  })).default([]),
});

export class OverpassPlacesProvider implements PlacesProvider {
  async searchNearby(input: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
  }): Promise<ProviderResult<Place[]>> {
    if (
      !Number.isFinite(input.latitude) ||
      !Number.isFinite(input.longitude) ||
      input.latitude < -90 ||
      input.latitude > 90 ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      return { status: "unavailable", message: "Invalid latitude or longitude." };
    }
    const radius = Math.max(500, Math.min(15_000, Math.round(input.radiusMeters)));
    const baseUrl = (
      process.env.OVERPASS_BASE_URL ??
      "https://overpass-api.de/api/interpreter"
    ).replace(/\/$/, "");
    const query = `[out:json][timeout:20];(nwr["tourism"](around:${radius},${input.latitude},${input.longitude});nwr["historic"](around:${radius},${input.latitude},${input.longitude});nwr["leisure"](around:${radius},${input.latitude},${input.longitude});nwr["amenity"="theatre"](around:${radius},${input.latitude},${input.longitude}););out center tags 100;`;

    const response = await providerFetchJson({
      url: baseUrl,
      init: {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "Wayfinder/0.1.0 (local travel-planning prototype)",
        },
        body: new URLSearchParams({ data: query }).toString(),
      },
      cacheKey: `overpass:${input.latitude.toFixed(4)}:${input.longitude.toFixed(4)}:${radius}`,
      cacheTtlMs: 24 * 60 * 60 * 1000,
      timeoutMs: 25_000,
      retryOnTransient: false,
    });
    if (response.status === "unavailable") return response;
    const parsed = OverpassSchema.safeParse(response.data);
    if (!parsed.success) {
      return { status: "unavailable", message: "Overpass returned an invalid response." };
    }
    const fetchedAt = new Date().toISOString();
    const places = parsed.data.elements
      .map((element): Place | null => {
        const name = element.tags?.name?.trim();
        const latitude = element.lat ?? element.center?.lat;
        const longitude = element.lon ?? element.center?.lon;
        if (!name || latitude === undefined || longitude === undefined) return null;
        const category =
          element.tags?.tourism ??
          element.tags?.historic ??
          element.tags?.leisure ??
          element.tags?.amenity ??
          "point_of_interest";
        return {
          id: `osm:${element.type}:${element.id}`,
          provider: "openstreetmap-overpass",
          providerId: `${element.type}/${element.id}`,
          name,
          category,
          coordinates: { latitude, longitude },
          address: [
            element.tags?.["addr:housenumber"],
            element.tags?.["addr:street"],
            element.tags?.["addr:city"],
          ].filter(Boolean).join(" ") || undefined,
          knownCost: null,
          status: "estimated",
          source: "OpenStreetMap Overpass",
          sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
          fetchedAt,
        };
      })
      .filter((place): place is Place => place !== null);
    return { status: "success", data: places };
  }
}
