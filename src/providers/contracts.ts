import type {
  BudgetCategory,
  BudgetItem,
  Money,
  Place,
  TripRequest,
} from "@/domain/planning/schemas";
import type { RouteDurationMatrix } from "@/domain/planning/routing";
import type { CatalogDestination } from "@/data/catalog";

export type ProviderResult<T> =
  | { status: "success"; data: T }
  | {
      status: "unavailable";
      message: string;
      upstreamHttpStatus?: number;
      upstreamDetail?: string;
    };

export type GeocodingResult = {
  id: string;
  name: string;
  country: string | null;
  admin1: string | null;
  latitude: number;
  longitude: number;
  timezone: string | null;
  status: "verified" | "mock";
  provider: "open-meteo";
  fetchedAt: string;
};

export type WeatherResult = {
  timezone: string;
  timezoneAbbreviation: string | null;
  daily: Array<{
    date: string;
    weatherCode: number | null;
    precipitationProbabilityMax: number | null;
    temperatureMax: number | null;
    temperatureMin: number | null;
  }>;
  status: "verified" | "mock";
  provider: "open-meteo";
  fetchedAt: string;
};

export type CurrencyResult = {
  base: string;
  quote: string;
  rate: string;
  effectiveDate: string;
  status: "verified" | "mock";
  provider: "frankfurter";
  fetchedAt: string;
};

export type RouteGeometryResult = {
  coordinates: [number, number][];
  distanceMeters: number;
  durationMinutes: number;
  profile: "driving-car" | "cycling-regular" | "foot-walking";
  status: "verified" | "mock";
  provider: "openrouteservice";
  fetchedAt: string;
};

export interface GeocodingProvider {
  search(query: string): Promise<ProviderResult<GeocodingResult[]>>;
}

export interface PlacesProvider {
  searchNearby(input: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
  }): Promise<ProviderResult<Place[]>>;
}

export interface RoutingProvider {
  matrix(input: {
    coordinates: [number, number][];
    profile: "driving-car" | "cycling-regular" | "foot-walking";
  }): Promise<ProviderResult<{
    durationsMinutes: (number | null)[][];
    distancesMeters: (number | null)[][];
    status: "verified" | "mock";
    provider: "openrouteservice";
    fetchedAt: string;
  }>>;
  directions(input: {
    coordinates: [number, number][];
    profile: "driving-car" | "cycling-regular" | "foot-walking";
  }): Promise<ProviderResult<RouteGeometryResult>>;
}

export interface WeatherProvider {
  forecast(input: {
    latitude: number;
    longitude: number;
    startDate: string;
    endDate: string;
  }): Promise<ProviderResult<WeatherResult>>;
}

export interface CurrencyProvider {
  convert(input: {
    from: string;
    to: string;
  }): Promise<ProviderResult<CurrencyResult>>;
}

export interface DestinationDiscoveryProvider {
  list(input: {
    budget: Money;
    durationDays: number;
    interests: string[];
  }): ProviderResult<CatalogDestination[]>;
}

export interface AttractionLookupProvider {
  listForDestination(destinationId: string): ProviderResult<Place[]>;
  findPlace(placeId: string): ProviderResult<Place>;
}

export interface TravelTimeMatrixProvider {
  buildMatrix(input: {
    destinationId: string;
    placeIds: string[];
    mode: "walk" | "bicycle" | "drive" | "transit";
  }): ProviderResult<RouteDurationMatrix>;
}

export interface CostEstimateProvider {
  estimateTrip(input: {
    request: TripRequest;
    activities: Array<{ id: string; placeId: string | null }>;
  }): ProviderResult<BudgetItem[]>;
  estimateCategory(category: BudgetCategory): ProviderResult<Money | null>;
}
