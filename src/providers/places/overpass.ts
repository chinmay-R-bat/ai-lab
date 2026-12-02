import { z } from "zod";
import type { Place } from "@/domain/planning/schemas";
import type { PlacesProvider, ProviderResult } from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";
import { logOverpassDiagnostic, safeOverpassHostname, sanitizeOverpassBody } from "@/providers/overpass-diagnostics";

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

const OVERPASS_QUERY_TIMEOUT_SECONDS = 12;
const OVERPASS_REQUEST_TIMEOUT_MS = 15_000;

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
    // The UI discards unnamed elements, so filter them upstream to avoid
    // retrieving and serializing records that cannot become attraction cards.
    const around = `(around:${radius},${input.latitude},${input.longitude})`;
    const query = `[out:json][timeout:${OVERPASS_QUERY_TIMEOUT_SECONDS}];(nwr["tourism"]["name"]${around};nwr["historic"]["name"]${around};nwr["leisure"]["name"]${around};nwr["amenity"="theatre"]["name"]${around};);out center tags 100;`;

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
      timeoutMs: OVERPASS_REQUEST_TIMEOUT_MS,
      retryOnTransient: false,
      onDiagnostic: ({ outcome, response, body }) => logOverpassDiagnostic({
        endpointHostname: safeOverpassHostname(baseUrl),
        outcome,
        ...(response ? {
          status: response.status,
          contentType: response.headers.get("content-type")?.slice(0, 100) ?? undefined,
          server: response.headers.get("server")?.slice(0, 100) ?? undefined,
          via: response.headers.get("via")?.slice(0, 100) ?? undefined,
          responseDate: response.headers.get("date")?.slice(0, 80) ?? undefined,
          requestId: (response.headers.get("x-request-id") ?? response.headers.get("request-id"))?.slice(0, 120) ?? undefined,
        } : {}),
        ...(body ? { responseBody: sanitizeOverpassBody(body) } : {}),
      }),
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
