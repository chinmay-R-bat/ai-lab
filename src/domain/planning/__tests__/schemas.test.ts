import { describe, expect, it } from "vitest";
import {
  BudgetItemSchema,
  CurrencyCodeSchema,
  ItineraryActivitySchema,
  MoneySchema,
  TripRequestSchema,
} from "@/domain/planning/schemas";
import { activity, money, tripRequest } from "./fixtures";

describe("domain schemas", () => {
  it("accepts supported uppercase ISO currencies and rejects unknown codes", () => {
    expect(CurrencyCodeSchema.safeParse("INR").success).toBe(true);
    expect(CurrencyCodeSchema.safeParse("USD").success).toBe(true);
    expect(CurrencyCodeSchema.safeParse("usd").success).toBe(false);
    expect(CurrencyCodeSchema.safeParse("ZZZ").success).toBe(false);
  });

  it("requires amounts to be decimal strings and status not unavailable", () => {
    expect(money("0.01").amount).toBe("0.01");
    expect(
      MoneySchema.safeParse({
        ...money("1"),
        amount: 1,
      }).success,
    ).toBe(false);
    expect(
      MoneySchema.safeParse({
        ...money("1"),
        amount: "1".repeat(129),
      }).success,
    ).toBe(false);
    expect(
      MoneySchema.safeParse({
        ...money("1"),
        status: "unavailable",
      }).success,
    ).toBe(false);
  });

  it("requires trip date ranges and duration to agree", () => {
    expect(tripRequest().durationDays).toBe(1);
    expect(
      TripRequestSchema.safeParse({
        ...tripRequest(),
        endDate: "2026-09-12",
      }).success,
    ).toBe(false);
  });

  it("validates calendar dates, duration and local schedule completeness", () => {
    expect(
      ItineraryActivitySchema.safeParse(
        { ...activity(), localDate: "2026-02-30" },
      ).success,
    ).toBe(false);
    expect(
      ItineraryActivitySchema.safeParse(
        { ...activity(), durationMinutes: 0 },
      ).success,
    ).toBe(false);
    expect(
      ItineraryActivitySchema.safeParse(
        { ...activity(), timeZone: null },
      ).success,
    ).toBe(false);
  });

  it("requires budget item status and amount status to agree", () => {
    expect(
      BudgetItemSchema.safeParse({
        id: "unknown",
        category: "food",
        label: "Unknown food costs",
        amount: null,
        status: "estimated",
        quantity: null,
        itineraryActivityId: null,
      }).success,
    ).toBe(false);
  });
});
