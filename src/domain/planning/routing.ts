import { z } from "zod";
import {
  FeasibilityWarningSchema,
  TransportLegSchema,
  TransportModeSchema,
  type FeasibilityWarning,
  type ItineraryActivity,
  type TransportLeg,
} from "@/domain/planning/schemas";

export const RouteMatrixEntrySchema = z.object({
  fromPlaceId: z.string().trim().min(1).max(200),
  toPlaceId: z.string().trim().min(1).max(200),
  mode: TransportModeSchema,
  durationMinutes: z.number().int().positive().max(10_080),
  status: z.enum(["verified", "estimated", "mock", "stale", "user_provided"]),
  source: z.string().trim().min(1).max(300),
  fetchedAt: z.string().datetime({ offset: true }).optional(),
});

export const RouteDurationMatrixSchema = z.object({
  entries: z.array(RouteMatrixEntrySchema).max(20_000),
});

export type RouteMatrixEntry = z.infer<typeof RouteMatrixEntrySchema>;
export type RouteDurationMatrix = z.infer<typeof RouteDurationMatrixSchema>;

export type MissingRouteTransition = {
  fromActivityId: string;
  toActivityId: string;
  fromPlaceId: string | null;
  toPlaceId: string | null;
};

export type RouteSequenceResult = {
  orderedActivityIds: string[];
  legs: TransportLeg[];
  missingTransitions: MissingRouteTransition[];
  warnings: FeasibilityWarning[];
  method: "greedy-duration-heuristic";
  optimalityGuaranteed: false;
};

export function sequenceDayByRoute(
  activities: ItineraryActivity[],
  matrixInput: RouteDurationMatrix,
  options: {
    mode: z.infer<typeof TransportModeSchema>;
    startPlaceId?: string | null;
  },
): RouteSequenceResult {
  const matrix = RouteDurationMatrixSchema.parse(matrixInput);
  if (
    activities.some(
      (activity) => activity.dayNumber !== activities[0]?.dayNumber,
    )
  ) {
    throw new Error("Route sequencing accepts activities from one day at a time.");
  }
  const remaining = activities
    .map((activity, index) => ({ activity, index }))
    .sort(
      (left, right) =>
        left.activity.sequence - right.activity.sequence ||
        left.activity.id.localeCompare(right.activity.id) ||
        left.index - right.index,
    );
  const ordered: ItineraryActivity[] = [];
  const legs: TransportLeg[] = [];
  const missingTransitions: MissingRouteTransition[] = [];
  const warnings: FeasibilityWarning[] = [];
  let currentPlaceId = options.startPlaceId ?? null;

  if (!currentPlaceId && remaining.length > 0) {
    const first = remaining.shift()!;
    ordered.push(first.activity);
    currentPlaceId = first.activity.placeId;
  }

  while (remaining.length > 0) {
    const candidates = remaining.map((candidate) => {
      const placeId = candidate.activity.placeId;
      if (!currentPlaceId || !placeId || placeId === currentPlaceId) {
        return { ...candidate, route: null as RouteMatrixEntry | null, samePlace: placeId === currentPlaceId };
      }
      const route = matrix.entries.find(
        (entry) =>
          entry.fromPlaceId === currentPlaceId &&
          entry.toPlaceId === placeId &&
          entry.mode === options.mode,
      );
      return { ...candidate, route: route ?? null, samePlace: false };
    });

    const reachable = candidates
      .filter((candidate) => candidate.samePlace || candidate.route !== null)
      .sort((left, right) => {
        const leftDuration = left.samePlace ? 0 : left.route!.durationMinutes;
        const rightDuration = right.samePlace ? 0 : right.route!.durationMinutes;
        return (
          leftDuration - rightDuration ||
          left.activity.sequence - right.activity.sequence ||
          left.activity.id.localeCompare(right.activity.id) ||
          left.index - right.index
        );
      });

    let selected = reachable[0];
    if (!selected) {
      selected = candidates.sort(
        (left, right) =>
          left.activity.sequence - right.activity.sequence ||
          left.activity.id.localeCompare(right.activity.id) ||
          left.index - right.index,
      )[0];
      if (selected && currentPlaceId && !selected.activity.placeId) {
        missingTransitions.push({
          fromActivityId: ordered.at(-1)?.id ?? `origin:${currentPlaceId}`,
          toActivityId: selected.activity.id,
          fromPlaceId: currentPlaceId,
          toPlaceId: null,
        });
        warnings.push(
          FeasibilityWarningSchema.parse({
            code: "insufficient_data",
            severity: "warning",
            message: "The next activity has no place ID, so its route transition cannot be identified.",
            affectedEntityIds: [selected.activity.id],
            suggestedResolution:
              "Resolve the activity to a place or keep the transition explicitly unavailable.",
          }),
        );
      } else if (
        selected &&
        currentPlaceId &&
        selected.activity.placeId &&
        selected.activity.placeId !== currentPlaceId
      ) {
        const otherModeAvailable = matrix.entries.some(
          (entry) =>
            entry.fromPlaceId === currentPlaceId &&
            entry.toPlaceId === selected.activity.placeId,
        );
        missingTransitions.push({
          fromActivityId: ordered.at(-1)?.id ?? `origin:${currentPlaceId}`,
          toActivityId: selected.activity.id,
          fromPlaceId: currentPlaceId,
          toPlaceId: selected.activity.placeId,
        });
        warnings.push(
          FeasibilityWarningSchema.parse({
            code: otherModeAvailable
              ? "unsupported_route_mode"
              : "missing_route_leg",
            severity: "warning",
            message: otherModeAvailable
              ? `No route duration is available for requested mode "${options.mode}" on this transition.`
              : "No route duration is available for this transition.",
            affectedEntityIds: [selected.activity.id],
            suggestedResolution:
              "Provide a route duration for the requested mode or leave travel time unavailable.",
          }),
        );
      }
    }

    if (!selected) break;
    if (
      selected.route &&
      currentPlaceId &&
      selected.activity.placeId &&
      currentPlaceId !== selected.activity.placeId
    ) {
      legs.push(
        TransportLegSchema.parse({
          id: `route:${ordered.at(-1)?.id ?? `origin-${currentPlaceId}`}:${selected.activity.id}`,
          fromActivityId: ordered.at(-1)?.id ?? `origin:${currentPlaceId}`,
          toActivityId: selected.activity.id,
          fromPlaceId: currentPlaceId,
          toPlaceId: selected.activity.placeId,
          mode: selected.route.mode,
          distanceMeters: null,
          durationMinutes: selected.route.durationMinutes,
          estimatedCost: null,
          status: selected.route.status,
          source: selected.route.source,
          fetchedAt: selected.route.fetchedAt,
        }),
      );
    }
    ordered.push(selected.activity);
    currentPlaceId = selected.activity.placeId ?? currentPlaceId;
    remaining.splice(
      remaining.findIndex((candidate) => candidate.activity.id === selected.activity.id),
      1,
    );
  }

  return {
    orderedActivityIds: ordered.map((activity) => activity.id),
    legs,
    missingTransitions,
    warnings,
    method: "greedy-duration-heuristic",
    optimalityGuaranteed: false,
  };
}
