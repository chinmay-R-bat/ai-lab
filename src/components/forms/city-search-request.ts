import { z } from "zod";

const CitySearchResultSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  country: z.string().nullable(),
  admin1: z.string().nullable(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  timezone: z.string().nullable(),
  status: z.enum(["verified", "mock"]),
  provider: z.literal("open-meteo"),
  fetchedAt: z.string().min(1),
});

const CitySearchResponseSchema = z.object({
  status: z.literal("success"),
  data: z.array(CitySearchResultSchema),
});

const CitySearchUnavailableSchema = z.object({
  status: z.literal("unavailable"),
  upstreamHttpStatus: z.number().int().optional(),
});

export type CitySearchResult = z.infer<typeof CitySearchResultSchema>;

export type CitySearchOutcome =
  | { status: "success"; data: CitySearchResult[] }
  | { status: "empty" }
  | { status: "unavailable"; message: string }
  | { status: "timeout"; message: string }
  | { status: "error"; message: string }
  | { status: "aborted" };

export async function searchCities(
  query: string,
  signal: AbortSignal,
  timeoutMs = 30_000,
): Promise<CitySearchOutcome> {
  if (signal.aborted) return { status: "aborted" };

  const controller = new AbortController();
  const abortRequest = () => controller.abort();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  signal.addEventListener("abort", abortRequest, { once: true });

  try {
    const response = await fetch("/api/providers/geocoding/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal: controller.signal,
    });
    const payload: unknown = await response.json();

    if (signal.aborted) return { status: "aborted" };
    if (timedOut) {
      return {
        status: "timeout",
        message: "City search timed out. Retry or use the demo destinations.",
      };
    }

    const unavailable = CitySearchUnavailableSchema.safeParse(payload);
    if (!response.ok && unavailable.success) {
      const upstreamStatus = unavailable.data.upstreamHttpStatus
        ? `, upstream HTTP ${unavailable.data.upstreamHttpStatus}`
        : "";
      return {
        status: "unavailable",
        message: `City search is unavailable (application HTTP ${response.status}${upstreamStatus}). Retry or use the demo destinations.`,
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        message: `City search failed (application HTTP ${response.status}). Retry.`,
      };
    }

    if (unavailable.success) {
      return {
        status: "error",
        message: "City search returned an invalid response. Retry.",
      };
    }

    const result = CitySearchResponseSchema.safeParse(payload);
    if (!result.success) {
      return {
        status: "error",
        message: "City search returned an invalid response. Retry.",
      };
    }

    return result.data.data.length > 0
      ? { status: "success", data: result.data.data }
      : { status: "empty" };
  } catch {
    if (signal.aborted) return { status: "aborted" };
    if (timedOut) {
      return {
        status: "timeout",
        message: "City search timed out. Retry or use the demo destinations.",
      };
    }
    return {
      status: "error",
      message: "City search could not be completed. Retry.",
    };
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", abortRequest);
  }
}
