import { z } from "zod";
import {
  BudgetCategorySchema,
  BudgetScopeSchema,
  CurrencyCodeSchema,
  DataStatusSchema,
  MoneySchema,
} from "@/domain/planning/schemas";

const SharedBudgetSummarySchema = z.object({
  currency: CurrencyCodeSchema,
  budgetScope: BudgetScopeSchema,
  budgetGroupLimit: MoneySchema,
  knownSubtotal: MoneySchema,
  remainingKnownBudget: MoneySchema,
  missingRequiredCategories: z.array(BudgetCategorySchema),
  status: z.enum(["within_budget", "at_risk", "over_budget", "incomplete"]),
});

export const SharedTripProjectionSchema = z.object({
  title: z.string().min(1).max(200),
  destination: z.object({
    name: z.string().min(1).max(120),
    country: z.string().min(1).max(100),
    region: z.string().min(1).max(120),
    timezone: z.string().min(1).max(100),
  }),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  durationDays: z.number().int().min(1).max(366),
  travellerCount: z.number().int().min(1).max(20),
  activities: z.array(z.object({
    dayNumber: z.number().int().min(1).max(366),
    sequence: z.number().int().min(0).max(10_000),
    type: z.enum(["activity", "meal", "rest", "free_time", "transfer", "custom"]),
    title: z.string().min(1).max(300),
    localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    startLocal: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
    endLocal: z.string().regex(/^\d{2}:\d{2}$/).nullable().optional(),
    timeZone: z.string().max(100).nullable().optional(),
    durationMinutes: z.number().int().min(1).max(1440),
    status: DataStatusSchema,
    source: z.string().max(300).optional(),
    estimatedCost: MoneySchema.nullable().optional(),
  })),
  transportLegs: z.array(z.object({
    mode: z.enum(["walk", "bicycle", "drive", "transit", "rail", "flight", "ferry", "unknown"]),
    distanceMeters: z.number().nonnegative().nullable().optional(),
    durationMinutes: z.number().int().positive().nullable().optional(),
    status: DataStatusSchema,
    source: z.string().max(300).optional(),
    estimatedCost: MoneySchema.nullable().optional(),
  })),
  budget: SharedBudgetSummarySchema.nullable(),
  budgetItems: z.array(z.object({
    category: BudgetCategorySchema,
    label: z.string().min(1).max(200),
    amount: MoneySchema.nullable().optional(),
    status: DataStatusSchema,
    source: z.string().max(300).optional(),
    sourceUrl: z.string().url().max(2048).optional(),
    quantity: z.number().int().positive().max(100_000).nullable().optional(),
  })),
  feasibilityStatus: z.enum(["feasible", "partially_feasible", "infeasible", "not_enough_data"]),
  includeBudget: z.boolean(),
});

export type SharedTripProjection = z.infer<typeof SharedTripProjectionSchema>;
