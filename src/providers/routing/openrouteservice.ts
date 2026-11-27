import { z } from "zod";
import type { ProviderResult, RouteGeometryResult, RoutingProvider } from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";

const MatrixSchema = z.object({
  durations: z.array(z.array(z.number().nullable())).optional(),
  distances: z.array(z.array(z.number().nullable())).optional(),
});

const DirectionsSchema = z.object({
  type: z.literal("FeatureCollection").optional(),
  features: z.array(z.object({
    geometry: z.object({
      type: z.literal("LineString"),
      coordinates: z.array(z.tuple([z.number(), z.number()])),
    }),
    properties: z.object({
      summary: z.object({
        distance: z.number(),
        duration: z.number(),
      }).optional(),
    }).optional(),
  })).optional(),
  routes: z.array(z.object({
    summary: z.object({
      distance: z.number(),
      duration: z.number(),
    }).optional(),
    geometry: z.union([
      z.object({
        type: z.literal("LineString"),
        coordinates: z.array(z.tuple([z.number(), z.number()])),
      }),
      z.string(),
    ]),
  })).optional(),
});

export class OpenRouteServiceRoutingProvider implements RoutingProvider {
  async matrix(input: {
    coordinates: [number, number][];
    profile: "driving-car" | "cycling-regular" | "foot-walking";
  }): Promise<ProviderResult<{
    durationsMinutes: (number | null)[][];
    distancesMeters: (number | null)[][];
    status: "verified";
    provider: "openrouteservice";
    fetchedAt: string;
  }>> {
    const coordinateCheck = validateCoordinates(input.coordinates);
    if (coordinateCheck) return coordinateCheck;
    const key = process.env.OPENROUTESERVICE_API_KEY?.trim();
    if (!key) {
      return { status: "unavailable", message: "OpenRouteService is not configured." };
    }
    const baseUrl = (process.env.OPENROUTESERVICE_BASE_URL ?? "https://api.heigit.org/openrouteservice").replace(/\/$/, "");
    const url = `${baseUrl}/v2/matrix/${input.profile}`;
    const response = await providerFetchJson({
      url,
      init: {
        method: "POST",
        headers: {
          Authorization: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          locations: input.coordinates,
          metrics: ["duration", "distance"],
          units: "m",
        }),
      },
      cacheKey: `ors-matrix:${input.profile}:${JSON.stringify(input.coordinates)}`,
      cacheTtlMs: 24 * 60 * 60 * 1000,
    });
    if (response.status === "unavailable") return response;
    const parsed = MatrixSchema.safeParse(response.data);
    if (!parsed.success) {
      return { status: "unavailable", message: "OpenRouteService returned an invalid matrix response." };
    }
    const durations = parsed.data.durations;
    const distances = parsed.data.distances;
    if (!durations || !distances) {
      return { status: "unavailable", message: "OpenRouteService did not return both route durations and distances." };
    }
    const fetchedAt = new Date().toISOString();
    return {
      status: "success",
      data: {
        durationsMinutes: durations.map((row) => row.map((value) => value === null ? null : value / 60)),
        distancesMeters: distances,
        status: "verified",
        provider: "openrouteservice",
        fetchedAt,
      },
    };
  }

  async directions(input: {
    coordinates: [number, number][];
    profile: "driving-car" | "cycling-regular" | "foot-walking";
  }): Promise<ProviderResult<RouteGeometryResult>> {
    const coordinateCheck = validateCoordinates(input.coordinates);
    if (coordinateCheck) return coordinateCheck;
    const key = process.env.OPENROUTESERVICE_API_KEY?.trim();
    if (!key) {
      return { status: "unavailable", message: "OpenRouteService is not configured." };
    }
    const baseUrl = (process.env.OPENROUTESERVICE_BASE_URL ?? "https://api.heigit.org/openrouteservice").replace(/\/$/, "");
    const url = `${baseUrl}/v2/directions/${input.profile}/geojson`;
    const response = await providerFetchJson({
      url,
      init: {
        method: "POST",
        headers: {
          Authorization: key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          coordinates: input.coordinates,
          instructions: false,
        }),
      },
      cacheKey: `ors-directions:${input.profile}:${JSON.stringify(input.coordinates)}`,
      cacheTtlMs: 24 * 60 * 60 * 1000,
      retryOnTransient: false,
    });
    if (response.status === "unavailable") return response;
    const parsed = DirectionsSchema.safeParse(response.data);
    if (!parsed.success) {
      return { status: "unavailable", message: "OpenRouteService returned an invalid directions response." };
    }
    const feature = parsed.data.features?.[0];
    const route = parsed.data.routes?.[0];
    if (!feature && !route) {
      return { status: "unavailable", message: "OpenRouteService returned no route geometry." };
    }
    const geometryCoordinates =
      feature?.geometry.coordinates ??
      (route && typeof route.geometry !== "string" ? route.geometry.coordinates : null);
    const distanceMeters =
      feature?.properties?.summary?.distance ?? route?.summary?.distance;
    const durationSeconds =
      feature?.properties?.summary?.duration ?? route?.summary?.duration;
    if (!geometryCoordinates) {
      return { status: "unavailable", message: "OpenRouteService returned an encoded or unsupported route geometry." };
    }
    if (distanceMeters === undefined || durationSeconds === undefined) {
      return { status: "unavailable", message: "OpenRouteService directions omitted distance or duration." };
    }
    return {
      status: "success",
      data: {
        coordinates: geometryCoordinates,
        distanceMeters,
        durationMinutes: durationSeconds / 60,
        profile: input.profile,
        status: "verified",
        provider: "openrouteservice",
        fetchedAt: new Date().toISOString(),
      },
    };
  }
}

function validateCoordinates(coordinates: [number, number][]) {
  if (coordinates.length < 2 || coordinates.length > 50) {
    return { status: "unavailable" as const, message: "A route requires between 2 and 50 coordinates." };
  }
  if (
    coordinates.some(
      ([longitude, latitude]) =>
        !Number.isFinite(longitude) ||
        !Number.isFinite(latitude) ||
        longitude < -180 ||
        longitude > 180 ||
        latitude < -90 ||
        latitude > 90,
    )
  ) {
    return { status: "unavailable" as const, message: "A route contains invalid longitude or latitude values." };
  }
  return null;
}
