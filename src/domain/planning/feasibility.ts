import {
  BudgetItemSchema,
  FeasibilityWarningSchema,
  PlaceSchema,
  TransportLegSchema,
  type BudgetCategory,
  type BudgetItem,
  type FeasibilityWarning,
  type ItineraryActivity,
  type Place,
  type TransportLeg,
} from "@/domain/planning/schemas";
import { assessBudget, type BudgetAssessment } from "@/domain/planning/budget";
import { validateSchedule } from "@/domain/planning/schedule";

export type FeasibilityStatus =
  | "feasible"
  | "partially_feasible"
  | "infeasible"
  | "not_enough_data";

export type FeasibilityResult = {
  status: FeasibilityStatus;
  warnings: FeasibilityWarning[];
  schedule: ReturnType<typeof validateSchedule>;
  budget: BudgetAssessment | null;
};

export type FeasibilityInput = {
  request: unknown;
  places: unknown[];
  activities: unknown[];
  transportLegs: unknown[];
  budgetItems: unknown[];
  maxDailyWorkloadMinutes: number;
  requiredBudgetCategories: BudgetCategory[];
  requiredRouteMode?: TransportLeg["mode"];
};

export function validateFeasibility(input: FeasibilityInput): FeasibilityResult {
  const warnings: FeasibilityWarning[] = [];
  const schedule = validateSchedule(input.request, input.activities);
  warnings.push(...schedule.warnings);
  const request = schedule.request;
  const places: Place[] = [];
  const activityIds = new Set(schedule.activities.map((activity) => activity.id));

  if (!Number.isSafeInteger(input.maxDailyWorkloadMinutes) || input.maxDailyWorkloadMinutes <= 0) {
    warnings.push(
      makeWarning(
        "invalid_request",
        "error",
        "Daily workload limit must be a positive whole number of minutes.",
        [],
      ),
    );
  }

  const duplicateIds = findDuplicates(schedule.activities.map((activity) => activity.id));
  for (const id of duplicateIds) {
    warnings.push(
      makeWarning(
        "invalid_request",
        "error",
        "Activity IDs must be unique within a trip.",
        [id],
      ),
    );
  }

  for (const [index, inputPlace] of input.places.entries()) {
    const parsed = PlaceSchema.safeParse(inputPlace);
    if (!parsed.success) {
      const id = readId(inputPlace) ?? `place-${index + 1}`;
      const invalidCoordinates = parsed.error.issues.some((issue) =>
        issue.path.includes("coordinates"),
      );
      warnings.push(
        makeWarning(
          invalidCoordinates ? "invalid_coordinate" : "insufficient_data",
          "error",
          invalidCoordinates
            ? "Place coordinates are outside valid latitude/longitude ranges."
            : "Place data does not match the domain schema.",
          [id],
        ),
      );
      continue;
    }
    places.push(parsed.data);
    if (!parsed.data.coordinates) {
      warnings.push(
        makeWarning(
          "insufficient_data",
          "warning",
          "Place coordinates are unavailable; geometry-dependent routing cannot be validated.",
          [parsed.data.id],
        ),
      );
    }
    if (parsed.data.status === "unavailable") {
      warnings.push(
        makeWarning(
          "insufficient_data",
          "warning",
          "Place information is marked unavailable.",
          [parsed.data.id],
        ),
      );
    }
  }

  const validLegs: TransportLeg[] = [];
  for (const [index, inputLeg] of input.transportLegs.entries()) {
    const parsed = TransportLegSchema.safeParse(inputLeg);
    if (!parsed.success) {
      warnings.push(
        makeWarning(
          "insufficient_data",
          "warning",
          "A transport leg is invalid and cannot be used to validate a transition.",
          [readId(inputLeg) ?? `leg-${index + 1}`],
        ),
      );
      continue;
    }
    const leg = parsed.data;
    validLegs.push(leg);
    if (leg.status === "unavailable") {
      warnings.push(
        makeWarning(
          "insufficient_data",
          "warning",
          "Transport duration is marked unavailable.",
          [leg.id],
        ),
      );
    }
    if (
      !activityIds.has(leg.fromActivityId) &&
      !leg.fromActivityId.startsWith("origin:")
    ) {
      warnings.push(
        makeWarning(
          "missing_route_leg",
          "error",
          "Transport leg references a departure activity that is not in this itinerary.",
          [leg.id, leg.fromActivityId],
        ),
      );
    }
    if (!activityIds.has(leg.toActivityId)) {
      warnings.push(
        makeWarning(
          "missing_route_leg",
          "error",
          "Transport leg references an arrival activity that is not in this itinerary.",
          [leg.id, leg.toActivityId],
        ),
      );
    }
    if (
      input.requiredRouteMode &&
      leg.mode !== input.requiredRouteMode &&
      leg.mode !== "unknown"
    ) {
      warnings.push(
        makeWarning(
          "unsupported_route_mode",
          "warning",
          `Leg mode "${leg.mode}" does not match requested mode "${input.requiredRouteMode}".`,
          [leg.id],
        ),
      );
    }
    if (leg.mode === "unknown") {
      warnings.push(
        makeWarning(
          "unsupported_route_mode",
          "warning",
          "Transport mode is unknown; no mode-specific travel claim can be validated.",
          [leg.id],
        ),
      );
    }
  }

  validateTransitions(schedule.activities, schedule.intervals, validLegs, warnings);
  validateDailyWorkload(
    schedule.activities,
    validLegs,
    input.maxDailyWorkloadMinutes,
    warnings,
  );

  let budget: BudgetAssessment | null = null;
  if (request) {
    if (input.requiredBudgetCategories.length === 0) {
      warnings.push(
        makeWarning(
          "budget_incomplete",
          "warning",
          "Budget feasibility requires at least one explicitly selected required cost category.",
          [],
          "Select the cost categories that apply to this trip before assessing budget completeness.",
        ),
      );
    } else {
      const parsedBudgetItems: BudgetItem[] = [];
      for (const [index, item] of input.budgetItems.entries()) {
        const parsed = BudgetItemSchema.safeParse(item);
        if (parsed.success) {
          parsedBudgetItems.push(parsed.data);
        } else {
          warnings.push(
            makeWarning(
              "budget_incomplete",
              "warning",
              "A budget item is invalid and cannot be included in the known subtotal.",
              [readId(item) ?? `budget-item-${index + 1}`],
            ),
          );
        }
      }
      try {
        budget = assessBudget(request.budget, parsedBudgetItems, {
          travellerCount: request.travellerCount,
          durationDays: request.durationDays,
          requiredCategories: input.requiredBudgetCategories,
        });
        if (budget.status === "over_budget") {
          warnings.push(
            makeWarning(
              "budget_over_budget",
              "error",
              "Known group costs exceed the requested budget. Unknown costs are not included.",
              budget.items.map((item) => item.id),
              "Reduce known costs or explicitly revise the budget.",
            ),
          );
        } else if (budget.status === "incomplete") {
          warnings.push(
            makeWarning(
              "budget_incomplete",
              "warning",
              "Required or listed budget categories have unknown amounts.",
              budget.missingRequiredCategories,
              "Supply comparable amounts or keep the total explicitly incomplete.",
            ),
          );
        } else if (budget.status === "at_risk") {
          warnings.push(
            makeWarning(
              "budget_at_risk",
              "warning",
              "The budget is near its limit or includes estimated, stale, or mock amounts.",
              [],
              "Review uncertain categories and preserve a buffer.",
            ),
          );
        }
      } catch (error) {
        warnings.push(
          makeWarning(
            "budget_incomplete",
            "warning",
            error instanceof Error
              ? error.message
              : "Budget cannot be compared with the supplied amounts.",
            [],
            "Convert currencies with a dated, identified rate and provide required quantities.",
          ),
        );
      }
    }
  } else {
    warnings.push(
      makeWarning(
        "insufficient_data",
        "warning",
        "Budget assessment was skipped because the trip request is invalid.",
        [],
      ),
    );
  }

  for (const activity of schedule.activities) {
    if (activity.placeId && !places.some((place) => place.id === activity.placeId)) {
      warnings.push(
        makeWarning(
          "insufficient_data",
          "warning",
          "Activity references a place without validated place data.",
          [activity.id, activity.placeId],
        ),
      );
    }
  }

  return {
    status: determineStatus(warnings),
    warnings: deduplicateWarnings(warnings),
    schedule,
    budget,
  };
}

function validateTransitions(
  activities: ItineraryActivity[],
  intervals: ReturnType<typeof validateSchedule>["intervals"],
  legs: TransportLeg[],
  warnings: FeasibilityWarning[],
) {
  const intervalById = new Map(
    intervals.map((interval) => [interval.activity.id, interval]),
  );
  const orderedByDay = groupByDay(activities);
  for (const dayActivities of orderedByDay.values()) {
    const ordered = [...dayActivities].sort(
      (left, right) =>
        left.sequence - right.sequence || left.id.localeCompare(right.id),
    );
    for (let index = 1; index < ordered.length; index += 1) {
      const from = ordered[index - 1];
      const to = ordered[index];
      if (!from.placeId || !to.placeId) {
        warnings.push(
          makeWarning(
            "insufficient_data",
            "warning",
            "A location is missing, so the transition cannot be validated.",
            [from.id, to.id],
          ),
        );
        continue;
      }
      if (from.placeId === to.placeId) continue;

      const leg = legs.find(
        (candidate) =>
          candidate.fromActivityId === from.id &&
          candidate.toActivityId === to.id,
      );
      if (!leg) {
        warnings.push(
          makeWarning(
            "missing_route_leg",
            "warning",
            "No route leg connects these consecutive, distinct locations.",
            [from.id, to.id],
            "Keep travel time unknown or provide a route estimate with its source and status.",
          ),
        );
        continue;
      }
      const fromInterval = intervalById.get(from.id);
      const toInterval = intervalById.get(to.id);
      if (
        leg.durationMinutes !== null &&
        fromInterval &&
        toInterval &&
        fromInterval.endEpochMs + leg.durationMinutes * 60_000 >
          toInterval.startEpochMs
      ) {
        warnings.push(
          makeWarning(
            "impossible_transition",
            "error",
            "The next activity starts before the previous activity and route duration can finish.",
            [from.id, leg.id, to.id],
            "Move the next activity later or choose a route with a supported duration.",
          ),
        );
      }
    }
  }
}

function validateDailyWorkload(
  activities: ItineraryActivity[],
  legs: TransportLeg[],
  maxDailyWorkloadMinutes: number,
  warnings: FeasibilityWarning[],
) {
  if (!Number.isSafeInteger(maxDailyWorkloadMinutes) || maxDailyWorkloadMinutes <= 0) {
    return;
  }
  const totals = new Map<number, number>();
  const activityById = new Map(activities.map((activity) => [activity.id, activity]));
  for (const activity of activities) {
    totals.set(
      activity.dayNumber,
      (totals.get(activity.dayNumber) ?? 0) + activity.durationMinutes,
    );
  }
  for (const leg of legs) {
    const from = activityById.get(leg.fromActivityId);
    const to = activityById.get(leg.toActivityId);
    if (
      leg.durationMinutes !== null &&
      from &&
      to &&
      from.dayNumber === to.dayNumber
    ) {
      totals.set(
        from.dayNumber,
        (totals.get(from.dayNumber) ?? 0) + leg.durationMinutes,
      );
    }
  }
  for (const [dayNumber, total] of totals) {
    if (total > maxDailyWorkloadMinutes) {
      warnings.push(
        makeWarning(
          "daily_workload_exceeded",
          "warning",
          `Day ${dayNumber} includes ${total} planned activity and route minutes, above the configured ${maxDailyWorkloadMinutes}-minute limit.`,
          activities
            .filter((activity) => activity.dayNumber === dayNumber)
            .map((activity) => activity.id),
          "Reduce the number or duration of stops, or set a limit that reflects the traveller's chosen pace.",
        ),
      );
    }
  }
}

function groupByDay(activities: ItineraryActivity[]) {
  const groups = new Map<number, ItineraryActivity[]>();
  for (const activity of activities) {
    const current = groups.get(activity.dayNumber) ?? [];
    current.push(activity);
    groups.set(activity.dayNumber, current);
  }
  return groups;
}

function determineStatus(warnings: FeasibilityWarning[]): FeasibilityStatus {
  if (warnings.some((item) => item.severity === "error")) return "infeasible";
  if (
    warnings.some((item) =>
      [
        "insufficient_data",
        "missing_route_leg",
        "invalid_coordinate",
        "budget_incomplete",
      ].includes(item.code),
    )
  ) {
    return "not_enough_data";
  }
  return warnings.length > 0 ? "partially_feasible" : "feasible";
}

function makeWarning(
  code: FeasibilityWarning["code"],
  severity: FeasibilityWarning["severity"],
  message: string,
  affectedEntityIds: string[],
  suggestedResolution?: string,
) {
  return FeasibilityWarningSchema.parse({
    code,
    severity,
    message,
    affectedEntityIds: [...new Set(affectedEntityIds)],
    suggestedResolution,
  });
}

function readId(value: unknown) {
  if (value && typeof value === "object" && "id" in value) {
    return typeof value.id === "string" ? value.id : null;
  }
  return null;
}

function findDuplicates(values: string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return [...duplicates];
}

function deduplicateWarnings(warnings: FeasibilityWarning[]) {
  const seen = new Set<string>();
  return warnings.filter((item) => {
    const key = `${item.code}:${item.affectedEntityIds.join(",")}:${item.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
