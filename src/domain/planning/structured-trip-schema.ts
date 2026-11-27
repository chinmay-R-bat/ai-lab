import { z } from "zod";
import {
  BudgetCategorySchema,
  BudgetItemSchema,
  BudgetScopeSchema,
  CurrencyCodeSchema,
  FeasibilityWarningSchema,
  ItineraryActivitySchema,
  MoneySchema,
  PlaceSchema,
  TripRequestSchema,
  TransportLegSchema,
} from "@/domain/planning/schemas";
import type { StructuredTripDraft } from "@/services/planning-service";

const DestinationSchema = z.strictObject({
  id: z.string().min(1).max(160),
  name: z.string().min(1).max(120),
  country: z.string().min(1).max(100),
  region: z.string().min(1).max(120),
  timezone: z.string().min(1).max(100),
  coordinates: z.strictObject({
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
  }),
  interests: z.array(z.string().min(1).max(80)).max(30),
  image: z.string().max(500),
  imageAlt: z.string().max(300),
  durationRange: z.strictObject({
    minimum: z.number().int().min(1).max(366),
    maximum: z.number().int().min(1).max(366),
  }),
  exampleBudget: z.strictObject({
    amount: z.string().max(128),
    currency: z.literal("INR"),
  }),
});

const BudgetAssessmentSchema = z.strictObject({
  currency: CurrencyCodeSchema,
  budgetScope: BudgetScopeSchema,
  budgetGroupLimit: MoneySchema,
  knownSubtotal: MoneySchema,
  remainingKnownBudget: MoneySchema,
  items: z.array(z.strictObject({
    id: z.string().min(1).max(160),
    category: BudgetCategorySchema,
    label: z.string().min(1).max(200),
    amount: MoneySchema.nullable(),
    status: z.enum(["verified", "estimated", "mock", "stale", "unavailable", "user_provided"]),
    notes: z.string().max(1_000).optional(),
  })),
  missingRequiredCategories: z.array(BudgetCategorySchema),
  status: z.enum(["within_budget", "at_risk", "over_budget", "incomplete"]),
});

const FeasibilityResultSchema = z.strictObject({
  status: z.enum(["feasible", "partially_feasible", "infeasible", "not_enough_data"]),
  warnings: z.array(FeasibilityWarningSchema),
  schedule: z.strictObject({
    request: TripRequestSchema.nullable(),
    activities: z.array(ItineraryActivitySchema),
    intervals: z.array(z.strictObject({
      activity: ItineraryActivitySchema,
      startEpochMs: z.number().finite(),
      endEpochMs: z.number().finite(),
    })),
    warnings: z.array(FeasibilityWarningSchema),
  }),
  budget: BudgetAssessmentSchema.nullable(),
});

export const StructuredTripDraftSchema = z.strictObject({
  id: z.string().min(1).max(160),
  title: z.string().min(1).max(200),
  request: TripRequestSchema,
  destination: DestinationSchema,
  places: z.array(PlaceSchema),
  activities: z.array(ItineraryActivitySchema),
  transportLegs: z.array(TransportLegSchema),
  budgetItems: z.array(BudgetItemSchema),
  budget: BudgetAssessmentSchema.nullable(),
  feasibility: FeasibilityResultSchema,
  status: z.enum(["generated", "modified"]),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
  providerStatus: z.strictObject({
    places: z.enum(["live", "mock", "unavailable"]),
    routing: z.enum(["live", "mock", "unavailable"]),
  }),
  providerErrors: z.strictObject({
    places: z.string().max(2_000).optional(),
  }).optional(),
}).transform((value): StructuredTripDraft => value);
