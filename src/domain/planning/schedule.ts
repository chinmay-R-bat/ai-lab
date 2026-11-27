import {
  FeasibilityWarningSchema,
  ItineraryActivitySchema,
  TripRequestSchema,
  isValidCalendarDate,
  isValidLocalTime,
  type FeasibilityWarning,
  type ItineraryActivity,
  type TripRequest,
} from "@/domain/planning/schemas";

export type ScheduledInterval = {
  activity: ItineraryActivity;
  startEpochMs: number;
  endEpochMs: number;
};

export type ScheduleValidation = {
  request: TripRequest | null;
  activities: ItineraryActivity[];
  intervals: ScheduledInterval[];
  warnings: FeasibilityWarning[];
};

export function validateSchedule(
  requestInput: unknown,
  activityInputs: unknown[],
): ScheduleValidation {
  const warnings: FeasibilityWarning[] = [];
  const requestResult = TripRequestSchema.safeParse(requestInput);
  const request = requestResult.success ? requestResult.data : null;
  if (!request) {
    warnings.push(
      warning(
        "invalid_request",
        "error",
        "Trip request is invalid; schedule validation cannot confirm its boundaries.",
        [],
      ),
    );
  }

  const activities: ItineraryActivity[] = [];
  const intervals: ScheduledInterval[] = [];
  for (const [index, input] of activityInputs.entries()) {
    const parsed = ItineraryActivitySchema.safeParse(input);
    if (!parsed.success) {
      const affectedId = readId(input) ?? `activity-${index + 1}`;
      const hasDurationIssue = parsed.error.issues.some((issue) =>
        issue.path.includes("durationMinutes"),
      );
      warnings.push(
        warning(
          hasDurationIssue ? "invalid_duration" : "invalid_local_time",
          "error",
          hasDurationIssue
            ? "Activity duration must be a positive whole number of minutes."
            : "Activity has invalid or incomplete local scheduling data.",
          [affectedId],
        ),
      );
      continue;
    }

    const activity = parsed.data;
    activities.push(activity);
    if (activity.dayNumber > (request?.durationDays ?? 366)) {
      warnings.push(
        warning(
          "date_boundary",
          "error",
          `Activity day ${activity.dayNumber} is outside the trip duration.`,
          [activity.id],
        ),
      );
      continue;
    }
    if (activity.status === "unavailable") {
      warnings.push(
        warning(
          "insufficient_data",
          "warning",
          "Activity details are marked unavailable.",
          [activity.id],
        ),
      );
    }
    if (
      !activity.localDate ||
      !activity.startLocal ||
      !activity.endLocal ||
      !activity.timeZone
    ) {
      continue;
    }

    if (!isValidCalendarDate(activity.localDate)) {
      warnings.push(
        warning(
          "date_boundary",
          "error",
          "Activity has an invalid local calendar date.",
          [activity.id],
        ),
      );
      continue;
    }

    if (
      request?.startDate &&
      request.endDate &&
      (activity.localDate < request.startDate ||
        activity.localDate >= request.endDate)
    ) {
      warnings.push(
        warning(
          "date_boundary",
          "error",
          "Activity date falls outside the trip's half-open date range.",
          [activity.id],
        ),
      );
      continue;
    }

    if (
      request?.startDate &&
      activity.dayNumber !==
        daysBetween(request.startDate, activity.localDate) + 1
    ) {
      warnings.push(
        warning(
          "date_boundary",
          "error",
          "Activity day number does not match its local date.",
          [activity.id],
        ),
      );
    }

    if (
      !isValidLocalTime(activity.startLocal) ||
      !isValidLocalTime(activity.endLocal)
    ) {
      warnings.push(
        warning(
          "invalid_local_time",
          "error",
          "Activity start or end is not a valid local wall-clock time.",
          [activity.id],
        ),
      );
      continue;
    }

    const start = localDateTimeToEpoch(
      activity.localDate,
      activity.startLocal,
      activity.timeZone,
      activity.startDisambiguation,
    );
    const end = localDateTimeToEpoch(
      activity.localDate,
      activity.endLocal,
      activity.timeZone,
      activity.endDisambiguation,
    );
    if (start.kind !== "valid" || end.kind !== "valid") {
      const kind = start.kind !== "valid" ? start.kind : end.kind;
      warnings.push(
        warning(
          kind === "ambiguous" ? "ambiguous_local_time" : "invalid_local_time",
          "error",
          kind === "ambiguous"
            ? "Local time occurs twice during a daylight-saving transition; choose earlier or later explicitly."
            : "Local time does not exist in this time zone on that date.",
          [activity.id],
        ),
      );
      continue;
    }

    const elapsedMinutes = (end.epochMs - start.epochMs) / 60_000;
    if (elapsedMinutes !== activity.durationMinutes) {
      warnings.push(
        warning(
          "duration_mismatch",
          "error",
          "Scheduled local start/end and duration do not describe the same elapsed time.",
          [activity.id],
        ),
      );
      continue;
    }
    intervals.push({
      activity,
      startEpochMs: start.epochMs,
      endEpochMs: end.epochMs,
    });
  }

  const orderedIntervals = [...intervals].sort(
    (left, right) =>
      left.startEpochMs - right.startEpochMs ||
      left.activity.id.localeCompare(right.activity.id),
  );
  for (let index = 0; index < orderedIntervals.length; index += 1) {
    const current = orderedIntervals[index];
    for (let nextIndex = index + 1; nextIndex < orderedIntervals.length; nextIndex += 1) {
      const next = orderedIntervals[nextIndex];
      if (next.startEpochMs >= current.endEpochMs) break;
      warnings.push(
        warning(
          "activity_overlap",
          "error",
          `"${next.activity.title}" overlaps "${current.activity.title}".`,
          [current.activity.id, next.activity.id],
          "Move one activity or adjust its local time.",
        ),
      );
    }
  }

  return {
    request,
    activities,
    intervals: orderedIntervals,
    warnings: deduplicateWarnings(warnings),
  };
}

function localDateTimeToEpoch(
  date: string,
  time: string,
  timeZone: string,
  disambiguation?: "earlier" | "later",
):
  | { kind: "valid"; epochMs: number }
  | { kind: "invalid" | "ambiguous" } {
  if (!isValidCalendarDate(date) || !isValidLocalTime(time)) {
    return { kind: "invalid" };
  }
  const [year, month, day] = date.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  const localAsUtc = Date.UTC(year, month - 1, day, hours, minutes);
  const offsets = new Set<number>();
  const windowMs = 36 * 60 * 60 * 1000;
  const sampleStepMs = 3 * 60 * 60 * 1000;

  try {
    for (let sample = localAsUtc - windowMs; sample <= localAsUtc + windowMs; sample += sampleStepMs) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        calendar: "gregory",
        numberingSystem: "latn",
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
        .formatToParts(new Date(sample))
        .reduce<Record<string, string>>((result, part) => {
          result[part.type] = part.value;
          return result;
        }, {});
      const representedAsUtc = Date.UTC(
        Number(parts.year),
        Number(parts.month) - 1,
        Number(parts.day),
        Number(parts.hour),
        Number(parts.minute),
      );
      offsets.add(representedAsUtc - Math.floor(sample / 60_000) * 60_000);
    }
  } catch {
    return { kind: "invalid" };
  }

  const candidates = [...offsets]
    .map((offset) => localAsUtc - offset)
    .filter((candidate) => {
      const formatted = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        calendar: "gregory",
        numberingSystem: "latn",
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
        .formatToParts(new Date(candidate))
        .reduce<Record<string, string>>((result, part) => {
          result[part.type] = part.value;
          return result;
        }, {});
      return (
        Number(formatted.year) === year &&
        Number(formatted.month) === month &&
        Number(formatted.day) === day &&
        Number(formatted.hour) === hours &&
        Number(formatted.minute) === minutes
      );
    })
    .sort((left, right) => left - right);

  if (candidates.length === 0) return { kind: "invalid" };
  if (candidates.length > 1 && !disambiguation) {
    return { kind: "ambiguous" };
  }
  const epochMs =
    candidates.length === 1 || disambiguation === "earlier"
      ? candidates[0]
      : candidates[candidates.length - 1];
  return { kind: "valid", epochMs };
}

function daysBetween(startDate: string, endDate: string) {
  return (
    (Date.parse(`${endDate}T00:00:00Z`) -
      Date.parse(`${startDate}T00:00:00Z`)) /
    86_400_000
  );
}

function readId(value: unknown) {
  if (value && typeof value === "object" && "id" in value) {
    return typeof value.id === "string" ? value.id : null;
  }
  return null;
}

function warning(
  code: FeasibilityWarning["code"],
  severity: FeasibilityWarning["severity"],
  message: string,
  affectedEntityIds: string[],
  suggestedResolution?: string,
): FeasibilityWarning {
  return FeasibilityWarningSchema.parse({
    code,
    severity,
    message,
    affectedEntityIds,
    suggestedResolution,
  });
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
