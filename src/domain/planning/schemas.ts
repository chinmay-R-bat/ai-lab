import { z } from "zod";

export const DATA_STATUSES = [
  "verified",
  "estimated",
  "mock",
  "stale",
  "unavailable",
  "user_provided",
] as const;
export const DataStatusSchema = z.enum(DATA_STATUSES);

export const MoneyBasisSchema = z.enum([
  "whole_group",
  "per_person",
  "per_day",
  "per_item",
]);
export const BudgetScopeSchema = z.enum(["whole_group", "per_person"]);
export const DecimalStringSchema = z
  .string()
  .max(128)
  .regex(/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/, "Enter a plain decimal value.");

const CURRENCY_CODES = new Set(
  Intl.supportedValuesOf("currency").map((currency) => currency.toUpperCase()),
);

export const CurrencyCodeSchema = z
  .string()
  .length(3)
  .regex(/^[A-Z]{3}$/, "Use an uppercase ISO 4217 currency code.")
  .refine((currency) => CURRENCY_CODES.has(currency), {
    message: "Currency code is not recognized by the current ISO currency data.",
  });

export const DataProvenanceSchema = z.object({
  status: DataStatusSchema,
  source: z.string().trim().min(1).max(300).optional(),
  sourceUrl: z.string().url().max(2048).optional(),
  fetchedAt: z.string().datetime({ offset: true }).optional(),
});

export const MoneySchema = DataProvenanceSchema.extend({
  amount: DecimalStringSchema,
  currency: CurrencyCodeSchema,
  basis: MoneyBasisSchema,
}).superRefine((money, context) => {
  if (money.status === "unavailable") {
    context.addIssue({
      code: "custom",
      path: ["status"],
      message: "Unavailable values must be represented without an amount.",
    });
  }
});

export const CurrencyConversionSchema = z.object({
  fromCurrency: CurrencyCodeSchema,
  toCurrency: CurrencyCodeSchema,
  rate: DecimalStringSchema,
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source: z.string().trim().min(1).max(300),
  status: z.enum(["verified", "estimated", "mock", "stale", "user_provided"]),
  fetchedAt: z.string().datetime({ offset: true }).optional(),
}).superRefine((conversion, context) => {
  if (conversion.fromCurrency === conversion.toCurrency) {
    context.addIssue({
      code: "custom",
      path: ["toCurrency"],
      message: "A currency conversion must change currency.",
    });
  }
  if (!isValidCalendarDate(conversion.effectiveDate)) {
    context.addIssue({
      code: "custom",
      path: ["effectiveDate"],
      message: "Enter a valid calendar date.",
    });
  }
  if (!isPositiveDecimal(conversion.rate)) {
    context.addIssue({
      code: "custom",
      path: ["rate"],
      message: "Conversion rate must be greater than zero.",
    });
  }
});

export const CoordinateSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
});

export const PlaceSchema = DataProvenanceSchema.extend({
  id: z.string().trim().min(1).max(160),
  provider: z.string().trim().min(1).max(100),
  providerId: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(300),
  category: z.string().trim().min(1).max(100),
  coordinates: CoordinateSchema.nullable(),
  address: z.string().trim().max(500).optional(),
  knownCost: MoneySchema.nullable().optional(),
});

export const PaceSchema = z.enum(["relaxed", "balanced", "packed"]);
export const TripRequestSchema = z
  .object({
    mode: z.enum(["known", "discover"]),
    originName: z.string().trim().min(1).max(200),
    destinationId: z.string().trim().min(1).max(160).nullable(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    durationDays: z.number().int().min(1).max(366),
    destinationTimeZone: z.string().min(1).max(100),
    travellerCount: z.number().int().min(1).max(20),
    budget: MoneySchema,
    pace: PaceSchema,
    interests: z.array(z.string().trim().min(1).max(80)).max(30),
    mustSee: z.array(z.string().trim().min(1).max(200)).max(50),
    avoid: z.array(z.string().trim().min(1).max(200)).max(50),
  })
  .superRefine((request, context) => {
    if (request.mode === "known" && !request.destinationId) {
      context.addIssue({
        code: "custom",
        path: ["destinationId"],
        message: "Known-destination requests require a destination ID.",
      });
    }
    if (
      (request.startDate === null) !==
      (request.endDate === null)
    ) {
      context.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "Provide both dates or leave both flexible.",
      });
    }
    if (request.startDate && request.endDate) {
      if (
        !isValidCalendarDate(request.startDate) ||
        !isValidCalendarDate(request.endDate) ||
        request.endDate <= request.startDate
      ) {
        context.addIssue({
          code: "custom",
          path: ["endDate"],
          message: "End date must be a valid date after the start date.",
        });
      } else {
        const spanDays =
          (Date.parse(`${request.endDate}T00:00:00Z`) -
            Date.parse(`${request.startDate}T00:00:00Z`)) /
          86_400_000;
        if (spanDays !== request.durationDays) {
          context.addIssue({
            code: "custom",
            path: ["durationDays"],
            message: "Duration must match the half-open date range.",
          });
        }
      }
    }
    if (!isValidTimeZone(request.destinationTimeZone)) {
      context.addIssue({
        code: "custom",
        path: ["destinationTimeZone"],
        message: "Use a valid IANA time zone.",
      });
    }
    if (!["whole_group", "per_person"].includes(request.budget.basis)) {
      context.addIssue({
        code: "custom",
        path: ["budget", "basis"],
        message: "Trip budget basis must be whole-group or per-person.",
      });
    }
    if (!isPositiveDecimal(request.budget.amount)) {
      context.addIssue({
        code: "custom",
        path: ["budget", "amount"],
        message: "Trip budget must be greater than zero.",
      });
    }
  });

export const ActivityTypeSchema = z.enum([
  "activity",
  "meal",
  "rest",
  "free_time",
  "transfer",
  "custom",
]);

export const ItineraryActivitySchema = z
  .object({
    id: z.string().trim().min(1).max(160),
    dayNumber: z.number().int().min(1).max(366),
    sequence: z.number().int().min(0).max(10_000),
    type: ActivityTypeSchema,
    placeId: z.string().trim().min(1).max(200).nullable(),
    title: z.string().trim().min(1).max(300),
    rationale: z.string().trim().max(2_000).optional(),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    startLocal: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    endLocal: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    timeZone: z.string().min(1).max(100).nullable(),
    startDisambiguation: z.enum(["earlier", "later"]).optional(),
    endDisambiguation: z.enum(["earlier", "later"]).optional(),
    durationMinutes: z.number().int().min(1).max(1_440),
    estimatedCost: MoneySchema.nullable(),
    ...DataProvenanceSchema.shape,
  })
  .superRefine((activity, context) => {
    const scheduleFields = [
      activity.localDate,
      activity.startLocal,
      activity.endLocal,
      activity.timeZone,
    ];
    const providedCount = scheduleFields.filter((field) => field !== null).length;
    if (providedCount !== 0 && providedCount !== scheduleFields.length) {
      context.addIssue({
        code: "custom",
        path: ["localDate"],
        message: "A scheduled activity requires date, start, end and time zone.",
      });
    }
    if (
      activity.localDate &&
      !isValidCalendarDate(activity.localDate)
    ) {
      context.addIssue({
        code: "custom",
        path: ["localDate"],
        message: "Enter a valid calendar date.",
      });
    }
    if (
      activity.startLocal &&
      activity.endLocal &&
      (!isValidLocalTime(activity.startLocal) ||
        !isValidLocalTime(activity.endLocal) ||
        activity.endLocal <= activity.startLocal)
    ) {
      context.addIssue({
        code: "custom",
        path: ["endLocal"],
        message: "End time must be after start time on the same local date.",
      });
    }
    if (activity.timeZone && !isValidTimeZone(activity.timeZone)) {
      context.addIssue({
        code: "custom",
        path: ["timeZone"],
        message: "Use a valid IANA time zone.",
      });
    }
  });

export const TransportModeSchema = z.enum([
  "walk",
  "bicycle",
  "drive",
  "transit",
  "rail",
  "flight",
  "ferry",
  "unknown",
]);
export const TransportLegSchema = z
  .object({
    id: z.string().trim().min(1).max(160),
    fromActivityId: z.string().trim().min(1).max(160),
    toActivityId: z.string().trim().min(1).max(160),
    fromPlaceId: z.string().trim().min(1).max(200),
    toPlaceId: z.string().trim().min(1).max(200),
    mode: TransportModeSchema,
    distanceMeters: z.number().finite().nonnegative().nullable(),
    durationMinutes: z.number().int().min(1).max(10_080).nullable(),
    estimatedCost: MoneySchema.nullable(),
    ...DataProvenanceSchema.shape,
  })
  .superRefine((leg, context) => {
    if (leg.fromActivityId === leg.toActivityId) {
      context.addIssue({
        code: "custom",
        path: ["toActivityId"],
        message: "A route leg must connect two different activities.",
      });
    }
    if (
      leg.status !== "unavailable" &&
      leg.durationMinutes === null
    ) {
      context.addIssue({
        code: "custom",
        path: ["durationMinutes"],
        message: "A route with a usable status requires a duration.",
      });
    }
  });

export const BudgetCategorySchema = z.enum([
  "origin_transport",
  "intercity_transport",
  "local_transport",
  "accommodation",
  "food",
  "activity",
  "fees",
  "other",
  "contingency",
]);
export const BudgetItemSchema = z
  .object({
    id: z.string().trim().min(1).max(160),
    category: BudgetCategorySchema,
    label: z.string().trim().min(1).max(200),
    amount: MoneySchema.nullable(),
    status: DataStatusSchema,
    quantity: z.number().int().positive().max(100_000).nullable(),
    itineraryActivityId: z.string().trim().min(1).max(160).nullable(),
    notes: z.string().trim().max(1_000).optional(),
  })
  .superRefine((item, context) => {
    if (item.amount === null && item.status !== "unavailable") {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "An item without an amount must be marked unavailable.",
      });
    }
    if (item.amount !== null && item.amount.status !== item.status) {
      context.addIssue({
        code: "custom",
        path: ["status"],
        message: "Budget item and money statuses must match.",
      });
    }
    if (item.amount === null && item.quantity !== null) {
      context.addIssue({
        code: "custom",
        path: ["quantity"],
        message: "Unknown amounts cannot be scaled by quantity.",
      });
    }
    if (item.amount !== null && isNegativeDecimal(item.amount.amount)) {
      context.addIssue({
        code: "custom",
        path: ["amount", "amount"],
        message: "Budget amounts cannot be negative.",
      });
    }
  });

export const WarningCodeSchema = z.enum([
  "invalid_request",
  "invalid_coordinate",
  "invalid_duration",
  "date_boundary",
  "invalid_local_time",
  "ambiguous_local_time",
  "duration_mismatch",
  "activity_overlap",
  "missing_route_leg",
  "impossible_transition",
  "daily_workload_exceeded",
  "budget_incomplete",
  "budget_at_risk",
  "budget_over_budget",
  "insufficient_data",
  "unsupported_route_mode",
]);
export const FeasibilityWarningSchema = z.object({
  code: WarningCodeSchema,
  severity: z.enum(["info", "warning", "error"]),
  message: z.string().trim().min(1).max(1_000),
  affectedEntityIds: z.array(z.string().trim().min(1).max(160)).max(100),
  suggestedResolution: z.string().trim().max(500).optional(),
});

export type DataStatus = z.infer<typeof DataStatusSchema>;
export type MoneyBasis = z.infer<typeof MoneyBasisSchema>;
export type BudgetScope = z.infer<typeof BudgetScopeSchema>;
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;
export type Money = z.infer<typeof MoneySchema>;
export type CurrencyConversion = z.infer<typeof CurrencyConversionSchema>;
export type Coordinates = z.infer<typeof CoordinateSchema>;
export type Place = z.infer<typeof PlaceSchema>;
export type TripRequest = z.infer<typeof TripRequestSchema>;
export type ItineraryActivity = z.infer<typeof ItineraryActivitySchema>;
export type TransportLeg = z.infer<typeof TransportLegSchema>;
export type BudgetCategory = z.infer<typeof BudgetCategorySchema>;
export type BudgetItem = z.infer<typeof BudgetItemSchema>;
export type FeasibilityWarning = z.infer<typeof FeasibilityWarningSchema>;

export function isValidCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidLocalTime(value: string) {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hours, minutes] = value.split(":").map(Number);
  return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function isValidTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isPositiveDecimal(value: string) {
  return (
    /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) &&
    BigInt(value.replace(".", "")) > 0n
  );
}

function isNegativeDecimal(value: string) {
  return (
    value.startsWith("-") &&
    BigInt(value.slice(1).replace(".", "")) > 0n
  );
}
