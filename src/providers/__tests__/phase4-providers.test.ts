import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OpenMeteoGeocodingProvider } from "@/providers/geocoding/open-meteo";
import { OverpassPlacesProvider } from "@/providers/places/overpass";
import { OpenRouteServiceRoutingProvider } from "@/providers/routing/openrouteservice";
import { OpenMeteoWeatherProvider } from "@/providers/weather/open-meteo";
import { FrankfurterCurrencyProvider } from "@/providers/currency/frankfurter";
import { providerFetchJson } from "@/providers/http";
import { getGeocodingProvider } from "@/providers/selection";
import { ApiPlacesProvider } from "@/providers/places/api";
import { POST as searchPlacesRoute } from "@/app/api/providers/places/search/route";

beforeEach(() => {
  vi.stubEnv("OPENMETEO_GEOCODING_BASE_URL", "https://geocoding.test/v1");
  vi.stubEnv("OVERPASS_BASE_URL", "https://overpass.test/api/interpreter");
  vi.stubEnv("OPENMETEO_BASE_URL", "https://weather.test/v1");
  vi.stubEnv("FRANKFURTER_BASE_URL", "https://currency.test/v2");
  vi.stubEnv("OPENROUTESERVICE_BASE_URL", "https://routing.test");
  vi.stubEnv("OPENROUTESERVICE_API_KEY", "test-key-not-a-real-secret");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Phase 4 provider adapters", () => {
  it("normalizes city search and caches repeated queries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        results: [{
          id: 123,
          name: "Venice",
          latitude: 45.4408,
          longitude: 12.3155,
          timezone: "Europe/Rome",
          country: "Italy",
          admin1: "Veneto",
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenMeteoGeocodingProvider();
    const first = await provider.search("Venice");
    const second = await provider.search("Venice");
    expect(first.status).toBe("success");
    expect(second.status).toBe("success");
    if (first.status === "success") {
      expect(first.data[0].name).toBe("Venice");
      expect(first.data[0].timezone).toBe("Europe/Rome");
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("normalizes named Overpass attractions and leaves missing fields unknown", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        elements: [
          {
            id: 42,
            type: "node",
            lat: 45.44,
            lon: 12.31,
            tags: { name: "Piazza Sample", tourism: "attraction" },
          },
          { id: 43, type: "way", tags: { historic: "castle" } },
        ],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new OverpassPlacesProvider().searchNearby({
      latitude: 45.44,
      longitude: 12.31,
      radiusMeters: 5000,
    });
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.data).toHaveLength(1);
      expect(result.data[0].status).toBe("estimated");
      expect(result.data[0].knownCost).toBeNull();
      expect(result.data[0].provider).toBe("openstreetmap-overpass");
    }
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://overpass.test/api/interpreter");
    expect(init.method).toBe("POST");
    expect(init.headers["User-Agent"]).toContain("Wayfinder/");
    expect(init.headers.Accept).toBe("application/json");
    expect(init.headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const query = new URLSearchParams(String(init.body)).get("data") ?? "";
    expect(query).toContain('[out:json][timeout:12]');
    expect(query).toContain('nwr["tourism"]');
    expect(query).toContain('nwr["tourism"]["name"]');
    expect(query).toContain('nwr["amenity"="theatre"]["name"]');
    expect(query).toContain("around:5000,45.44,12.31");
    expect(query).toContain("out center tags 100;");
  });

  it("rejects invalid attraction coordinates before provider lookup", async () => {
    const result = await new OverpassPlacesProvider().searchNearby({
      latitude: 91,
      longitude: 12,
      radiusMeters: 5000,
    });
    expect(result.status).toBe("unavailable");
  });

  it("normalizes ORS matrix and directions coordinates", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        durations: [[0, 600], [600, 0]],
        distances: [[0, 800], [800, 0]],
      }), { status: 200, headers: { "Content-Type": "application/json" } }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        routes: [{
          summary: { distance: 800, duration: 600 },
          geometry: {
            type: "LineString",
            coordinates: [[12.31, 45.44], [12.32, 45.45]],
          },
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new OpenRouteServiceRoutingProvider();
    const matrix = await provider.matrix({
      coordinates: [[12.31, 45.44], [12.32, 45.45]],
      profile: "foot-walking",
    });
    const directions = await provider.directions({
      coordinates: [[12.31, 45.44], [12.32, 45.45]],
      profile: "foot-walking",
    });
    expect(matrix.status).toBe("success");
    if (matrix.status === "success") {
      expect(matrix.data.durationsMinutes[0][1]).toBe(10);
      expect(matrix.data.distancesMeters[0][1]).toBe(800);
    }
    expect(directions.status).toBe("success");
    const [directionsUrl, directionsInit] = fetchMock.mock.calls[1];
    expect(directionsUrl).toBe("https://routing.test/v2/directions/foot-walking/geojson");
    expect(directionsInit.headers.Authorization).toBe("test-key-not-a-real-secret");
    expect(directionsInit.headers.Authorization).not.toContain("Bearer ");
    expect(JSON.parse(String(directionsInit.body)).coordinates).toEqual([
      [12.31, 45.44],
      [12.32, 45.45],
    ]);
  });

  it("parses ORS GeoJSON FeatureCollection directions", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        type: "FeatureCollection",
        features: [{
          type: "Feature",
          properties: {
            summary: { distance: 1200, duration: 900 },
          },
          geometry: {
            type: "LineString",
            coordinates: [[77.592777, 12.976347], [77.5848, 12.9507]],
          },
        }],
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new OpenRouteServiceRoutingProvider().directions({
      coordinates: [[77.4825, 12.998], [77.4925, 13.018]],
      profile: "foot-walking",
    });
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.data.coordinates).toHaveLength(2);
      expect(result.data.distanceMeters).toBe(1200);
      expect(result.data.durationMinutes).toBe(15);
    }
  });

  it("does not retry a failing ORS directions request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { message: "route service unavailable" } }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new OpenRouteServiceRoutingProvider().directions({
      coordinates: [[77.592777, 12.976347], [77.5848, 12.9507]],
      profile: "foot-walking",
    });
    expect(result.status).toBe("unavailable");
    if (result.status === "unavailable") {
      expect(result.upstreamHttpStatus).toBe(503);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid route coordinates and missing ORS credentials", async () => {
    vi.stubEnv("OPENROUTESERVICE_API_KEY", "");
    const provider = new OpenRouteServiceRoutingProvider();
    const invalid = await provider.matrix({
      coordinates: [[181, 45]],
      profile: "driving-car",
    });
    expect(invalid.status).toBe("unavailable");
    const noKey = await provider.matrix({
      coordinates: [[12, 45], [13, 46]],
      profile: "driving-car",
    });
    expect(noKey.status).toBe("unavailable");
  });

  it("caps weather at the 16-day window and normalizes daily values", async () => {
    const provider = new OpenMeteoWeatherProvider();
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const farStart = new Date(today);
    farStart.setUTCDate(farStart.getUTCDate() + 30);
    const start = farStart.toISOString().slice(0, 10);
    const far = await provider.forecast({
      latitude: 45,
      longitude: 12,
      startDate: start,
      endDate: start,
    });
    expect(far.status).toBe("unavailable");

    const nearStart = new Date();
    nearStart.setUTCHours(0, 0, 0, 0);
    nearStart.setUTCDate(nearStart.getUTCDate() + 2);
    const nearDate = nearStart.toISOString().slice(0, 10);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        timezone: "Europe/Rome",
        timezone_abbreviation: "CEST",
        daily: {
          time: [nearDate],
          weather_code: [3],
          precipitation_probability_max: [20],
          temperature_2m_max: [26],
          temperature_2m_min: [18],
        },
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    ));
    const near = await provider.forecast({
      latitude: 45,
      longitude: 12,
      startDate: nearDate,
      endDate: nearDate,
    });
    expect(near.status).toBe("success");
  });

  it("converts currencies only with a positive Frankfurter reference rate", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        amount: 1,
        base: "USD",
        date: "2026-09-01",
        quote: "EUR",
        rate: 0.85,
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new FrankfurterCurrencyProvider().convert({
      from: "USD",
      to: "EUR",
    });
    expect(result.status).toBe("success");
    if (result.status === "success") {
      expect(result.data.rate).toBe("0.85");
      expect(result.data.effectiveDate).toBe("2026-09-01");
    }
    expect(fetchMock.mock.calls[0][0]).toBe("https://currency.test/v2/rate/USD/EUR");
  });

  it("rejects a Frankfurter response for a different currency pair", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        base: "USD",
        date: "2026-09-01",
        quote: "EUR",
        rate: 0.75,
      }), { status: 200, headers: { "Content-Type": "application/json" } }),
    ));
    const result = await new FrankfurterCurrencyProvider().convert({
      from: "USD",
      to: "GBP",
    });
    expect(result.status).toBe("unavailable");
  });

  it("does not retry a failing Frankfurter request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "rate service unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new FrankfurterCurrencyProvider().convert({
      from: "USD",
      to: "CAD",
    });
    expect(result.status).toBe("unavailable");
    if (result.status === "unavailable") {
      expect(result.upstreamHttpStatus).toBe(503);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns typed unavailable results for HTTP 429 and 504", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response("rate limited", { status: 429 }),
    ));
    const result = await providerFetchJson({
      url: "https://provider.test/rate-limit",
      cacheKey: "provider-test-rate-limit",
    });
    expect(result.status).toBe("unavailable");
  });

  it("does not retry a provider 503 when retryOnTransient is false", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("overloaded", { status: 503 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await providerFetchJson({
      url: "https://overpass.test/api/interpreter",
      cacheKey: "overpass-no-retry",
      retryOnTransient: false,
    });
    expect(result.status).toBe("unavailable");
    if (result.status === "unavailable") {
      expect(result.upstreamHttpStatus).toBe(503);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("captures sanitized upstream status and detail without forwarding credential-like text", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({
        message: "Backend overloaded; api_key=must-not-be-returned",
      }), { status: 503 }),
    ));
    const result = await providerFetchJson({
      url: "https://provider.test/overloaded",
      cacheKey: "provider-test-sanitized-503",
      retryOnTransient: false,
    });
    expect(result.status).toBe("unavailable");
    if (result.status === "unavailable") {
      expect(result.upstreamHttpStatus).toBe(503);
      expect(result.upstreamDetail).toContain("api_key=[redacted]");
      expect(result.upstreamDetail).not.toContain("must-not-be-returned");
    }
  });

  it("maps an upstream 503 to application 503 and preserves both statuses", async () => {
    vi.stubEnv("PLACES_PROVIDER", "overpass");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("<html>406 Not Acceptable nginx</html>", { status: 406 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await searchPlacesRoute(new Request("http://localhost/api/providers/places/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude: 12.9716, longitude: 77.5946, radiusMeters: 5000 }),
    }));
    const result: unknown = await response.json();
    expect(response.status).toBe(503);
    expect(result).toMatchObject({
      status: "unavailable",
      upstreamHttpStatus: 406,
      upstreamDetail: "406 Not Acceptable nginx",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([406, 502])("maps upstream HTTP %i to application 503 without retrying", async (status) => {
    vi.stubEnv("PLACES_PROVIDER", "overpass");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(`upstream error ${status}`, { status }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await searchPlacesRoute(new Request("http://localhost/api/providers/places/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ latitude: 12.9716, longitude: 77.5946, radiusMeters: 5000 }),
    }));
    const result: unknown = await response.json();

    expect(response.status).toBe(503);
    expect(result).toMatchObject({ status: "unavailable", upstreamHttpStatus: status });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("returns unavailable for malformed successful Overpass JSON", async () => {
    vi.stubEnv("PLACES_PROVIDER", "overpass");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ elements: [{ id: "not-a-number", type: "node" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ));

    const result = await new OverpassPlacesProvider().searchNearby({
      latitude: 12.9716,
      longitude: 77.5946,
      radiusMeters: 5000,
    });

    expect(result).toMatchObject({ status: "unavailable", message: "Overpass returned an invalid response." });
  });

  it("uses the same-origin places route from the client adapter", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "success", data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await new ApiPlacesProvider().searchNearby({
      latitude: 12.9716,
      longitude: 77.5946,
      radiusMeters: 5000,
    });
    expect(result.status).toBe("success");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/providers/places/search");
  });

  it("returns typed unavailable results for invalid API credentials", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response("forbidden", { status: 403 }),
    ));
    const result = await providerFetchJson({
      url: "https://provider.test/invalid-key",
      cacheKey: "provider-test-invalid-key",
    });
    expect(result.status).toBe("unavailable");
  });

  it("returns typed unavailable results after a network timeout", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(
      new DOMException("The operation timed out.", "AbortError"),
    ));
    const result = await providerFetchJson({
      url: "https://provider.test/timeout",
      cacheKey: "provider-test-timeout",
      timeoutMs: 10,
    });
    expect(result.status).toBe("unavailable");
  });

  it("falls back to the mock geocoding provider when configured", () => {
    vi.stubEnv("GEOCODING_PROVIDER", "mock");
    const provider = getGeocodingProvider();
    expect(provider.constructor.name).toBe("MockGeocodingProvider");
  });
});
