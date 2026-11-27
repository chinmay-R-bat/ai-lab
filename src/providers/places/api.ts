import { z } from "zod";
import { PlaceSchema } from "@/domain/planning/schemas";
import type { Place } from "@/domain/planning/schemas";
import type { PlacesProvider, ProviderResult } from "@/providers/contracts";

const PlacesResponseSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("success"), data: z.array(PlaceSchema) }),
  z.object({
    status: z.literal("unavailable"),
    message: z.string(),
    upstreamHttpStatus: z.number().int().optional(),
    upstreamDetail: z.string().optional(),
  }),
]);

export class ApiPlacesProvider implements PlacesProvider {
  async searchNearby(input: {
    latitude: number;
    longitude: number;
    radiusMeters: number;
  }): Promise<ProviderResult<Place[]>> {
    let response: Response;
    try {
      response = await fetch("/api/providers/places/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
    } catch {
      return { status: "unavailable", message: "The Wayfinder places endpoint could not be reached." };
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      return { status: "unavailable", message: "The Wayfinder places endpoint returned invalid JSON." };
    }
    const parsed = PlacesResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return { status: "unavailable", message: "The Wayfinder places endpoint returned an invalid response." };
    }
    if (parsed.data.status === "unavailable") return parsed.data;
    if (!response.ok) {
      return { status: "unavailable", message: `The Wayfinder places endpoint returned HTTP ${response.status}.` };
    }
    return parsed.data;
  }
}
