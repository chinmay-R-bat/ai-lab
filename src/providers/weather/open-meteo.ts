import { z } from "zod";
import type { ProviderResult, WeatherProvider, WeatherResult } from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";

const WeatherSchema = z.object({
  timezone: z.string(),
  timezone_abbreviation: z.string().nullable().optional(),
  daily: z.object({
    time: z.array(z.string()),
    weather_code: z.array(z.number().int().nullable()).optional(),
    precipitation_probability_max: z.array(z.number().nullable()).optional(),
    temperature_2m_max: z.array(z.number().nullable()).optional(),
    temperature_2m_min: z.array(z.number().nullable()).optional(),
  }),
});

export class OpenMeteoWeatherProvider implements WeatherProvider {
  async forecast(input: {
    latitude: number;
    longitude: number;
    startDate: string;
    endDate: string;
  }): Promise<ProviderResult<WeatherResult>> {
    if (
      !isValidDate(input.startDate) ||
      !isValidDate(input.endDate) ||
      input.endDate < input.startDate
    ) {
      return { status: "unavailable", message: "Weather dates are invalid." };
    }
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const start = new Date(`${input.startDate}T00:00:00Z`);
    const horizonEnd = new Date(today);
    horizonEnd.setUTCDate(horizonEnd.getUTCDate() + 16);
    if (start < today) {
      return {
        status: "unavailable",
        message: "Weather forecast is unavailable for past trip dates.",
      };
    }
    if (start > horizonEnd) {
      return {
        status: "unavailable",
        message: "Weather forecast is unavailable beyond Open-Meteo's 16-day forecast window.",
      };
    }
    if (
      input.latitude < -90 ||
      input.latitude > 90 ||
      input.longitude < -180 ||
      input.longitude > 180
    ) {
      return { status: "unavailable", message: "Weather coordinates are invalid." };
    }
    const effectiveEnd = input.endDate > horizonEnd.toISOString().slice(0, 10)
      ? horizonEnd.toISOString().slice(0, 10)
      : input.endDate;
    const baseUrl = (process.env.OPENMETEO_BASE_URL ?? "https://api.open-meteo.com/v1").replace(/\/$/, "");
    const url = new URL(`${baseUrl}/forecast`);
    url.searchParams.set("latitude", String(input.latitude));
    url.searchParams.set("longitude", String(input.longitude));
    url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("start_date", input.startDate);
    url.searchParams.set("end_date", effectiveEnd);

    const response = await providerFetchJson({
      url: url.toString(),
      cacheKey: `open-meteo-weather:${input.latitude.toFixed(4)}:${input.longitude.toFixed(4)}:${input.startDate}:${effectiveEnd}`,
      cacheTtlMs: 30 * 60 * 1000,
    });
    if (response.status === "unavailable") return response;
    const parsed = WeatherSchema.safeParse(response.data);
    if (!parsed.success) {
      return { status: "unavailable", message: "Open-Meteo returned an invalid forecast response." };
    }
    const fetchedAt = new Date().toISOString();
    return {
      status: "success",
      data: {
        timezone: parsed.data.timezone,
        timezoneAbbreviation: parsed.data.timezone_abbreviation ?? null,
        daily: parsed.data.daily.time.map((date, index) => ({
          date,
          weatherCode: parsed.data.daily.weather_code?.[index] ?? null,
          precipitationProbabilityMax: parsed.data.daily.precipitation_probability_max?.[index] ?? null,
          temperatureMax: parsed.data.daily.temperature_2m_max?.[index] ?? null,
          temperatureMin: parsed.data.daily.temperature_2m_min?.[index] ?? null,
        })),
        status: "verified",
        provider: "open-meteo",
        fetchedAt,
      },
    };
  }
}

function isValidDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`));
}
