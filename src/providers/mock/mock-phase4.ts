import type { Place } from "@/domain/planning/schemas";
import type {
  CurrencyProvider,
  CurrencyResult,
  GeocodingProvider,
  GeocodingResult,
  PlacesProvider,
  ProviderResult,
  RouteGeometryResult,
  RoutingProvider,
  WeatherProvider,
  WeatherResult,
} from "@/providers/contracts";

export class MockGeocodingProvider implements GeocodingProvider {
  async search(query: string): Promise<ProviderResult<GeocodingResult[]>> {
    const normalized = query.trim().toLowerCase();
    const fallback = [
      { name: "Venice", country: "Italy", admin1: "Veneto", latitude: 45.4408, longitude: 12.3155, timezone: "Europe/Rome" },
      { name: "Dubai", country: "United Arab Emirates", admin1: "Dubai", latitude: 25.2048, longitude: 55.2708, timezone: "Asia/Dubai" },
    ].filter((item) => item.name.toLowerCase().includes(normalized));
    return {
      status: "success",
      data: fallback.map((item, index) => ({
        id: `mock:${index}:${item.name}`,
        ...item,
        status: "mock",
        provider: "open-meteo",
        fetchedAt: new Date().toISOString(),
      })),
    };
  }
}

export class MockPlacesProvider implements PlacesProvider {
  async searchNearby(): Promise<ProviderResult<Place[]>> {
    return { status: "success", data: [] };
  }
}

export class MockRoutingProvider implements RoutingProvider {
  async matrix(input: {
    coordinates: [number, number][];
  }): Promise<ProviderResult<{
    durationsMinutes: (number | null)[][];
    distancesMeters: (number | null)[][];
    status: "mock";
    provider: "openrouteservice";
    fetchedAt: string;
  }>> {
    const size = input.coordinates.length;
    const durations = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null as number | null),
    );
    const distances = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => null as number | null),
    );
    return {
      status: "success",
      data: {
        durationsMinutes: durations,
        distancesMeters: distances,
        status: "mock",
        provider: "openrouteservice",
        fetchedAt: new Date().toISOString(),
      },
    };
  }

  async directions(): Promise<ProviderResult<RouteGeometryResult>> {
    return {
      status: "unavailable",
      message: "Mock routing does not provide route geometry.",
    };
  }
}

export class MockWeatherProvider implements WeatherProvider {
  async forecast(): Promise<ProviderResult<WeatherResult>> {
    return {
      status: "success",
      data: {
        timezone: "Etc/UTC",
        timezoneAbbreviation: null,
        daily: [],
        status: "mock",
        provider: "open-meteo",
        fetchedAt: new Date().toISOString(),
      },
    };
  }
}

export class MockCurrencyProvider implements CurrencyProvider {
  async convert(input: {
    from: string;
    to: string;
  }): Promise<ProviderResult<CurrencyResult>> {
    return {
      status: "success",
      data: {
        base: input.from,
        quote: input.to,
        rate: "1",
        effectiveDate: new Date().toISOString().slice(0, 10),
        status: "mock",
        provider: "frankfurter",
        fetchedAt: new Date().toISOString(),
      },
    };
  }
}
