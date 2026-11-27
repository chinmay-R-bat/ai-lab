import type {
  CurrencyProvider,
  GeocodingProvider,
  PlacesProvider,
  RoutingProvider,
  WeatherProvider,
} from "@/providers/contracts";
import { OpenMeteoGeocodingProvider } from "@/providers/geocoding/open-meteo";
import { OverpassPlacesProvider } from "@/providers/places/overpass";
import { OpenRouteServiceRoutingProvider } from "@/providers/routing/openrouteservice";
import { OpenMeteoWeatherProvider } from "@/providers/weather/open-meteo";
import { FrankfurterCurrencyProvider } from "@/providers/currency/frankfurter";
import {
  MockCurrencyProvider,
  MockGeocodingProvider,
  MockPlacesProvider,
  MockRoutingProvider,
  MockWeatherProvider,
} from "@/providers/mock/mock-phase4";

export function getGeocodingProvider(): GeocodingProvider {
  return (process.env.GEOCODING_PROVIDER ?? "mock").toLowerCase() === "openmeteo"
    ? new OpenMeteoGeocodingProvider()
    : new MockGeocodingProvider();
}

export function getPlacesProvider(): PlacesProvider {
  return (process.env.PLACES_PROVIDER ?? "mock").toLowerCase() === "overpass"
    ? new OverpassPlacesProvider()
    : new MockPlacesProvider();
}

export function getRoutingProvider(): RoutingProvider {
  return (process.env.ROUTING_PROVIDER ?? "mock").toLowerCase() === "openrouteservice"
    ? new OpenRouteServiceRoutingProvider()
    : new MockRoutingProvider();
}

export function getWeatherProvider(): WeatherProvider {
  return (process.env.WEATHER_PROVIDER ?? "mock").toLowerCase() === "openmeteo"
    ? new OpenMeteoWeatherProvider()
    : new MockWeatherProvider();
}

export function getCurrencyProvider(): CurrencyProvider {
  return (process.env.CURRENCY_PROVIDER ?? "mock").toLowerCase() === "frankfurter"
    ? new FrankfurterCurrencyProvider()
    : new MockCurrencyProvider();
}
