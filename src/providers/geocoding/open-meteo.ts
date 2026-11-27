import { z } from "zod";
import type {
  GeocodingProvider,
  GeocodingResult,
  ProviderResult,
} from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";

const OpenMeteoGeocodingSchema = z.object({
  results: z.array(z.object({
    id: z.number().int(),
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    timezone: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    admin1: z.string().nullable().optional(),
  })).optional(),
});

export class OpenMeteoGeocodingProvider implements GeocodingProvider {
  async search(query: string): Promise<ProviderResult<GeocodingResult[]>> {
    const normalized = query.trim();
    if (normalized.length < 2 || normalized.length > 100) {
      return { status: "unavailable", message: "Enter a city name between 2 and 100 characters." };
    }
    const baseUrl = (
      process.env.OPENMETEO_GEOCODING_BASE_URL ??
      "https://geocoding-api.open-meteo.com/v1"
    ).replace(/\/$/, "");
    const url = new URL(`${baseUrl}/search`);
    url.searchParams.set("name", normalized);
    url.searchParams.set("count", "8");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const response = await providerFetchJson({
      url: url.toString(),
      cacheKey: `open-meteo-geocoding:${normalized.toLowerCase()}`,
      cacheTtlMs: 60 * 60 * 1000,
    });
    if (response.status === "unavailable") return response;
    const parsed = OpenMeteoGeocodingSchema.safeParse(response.data);
    if (!parsed.success) {
      return { status: "unavailable", message: "Open-Meteo returned an invalid geocoding response." };
    }
    const fetchedAt = new Date().toISOString();
    return {
      status: "success",
      data: (parsed.data.results ?? []).map((result) => ({
        id: `open-meteo:${result.id}`,
        name: result.name,
        country: result.country ?? null,
        admin1: result.admin1 ?? null,
        latitude: result.latitude,
        longitude: result.longitude,
        timezone: result.timezone ?? null,
        status: "verified",
        provider: "open-meteo",
        fetchedAt,
      })),
    };
  }
}
