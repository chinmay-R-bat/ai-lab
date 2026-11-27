import { describe, expect, it } from "vitest";
import {
  validateFeasibility,
  type FeasibilityInput,
} from "@/domain/planning/feasibility";
import {
  type BudgetCategory,
} from "@/domain/planning/schemas";
import { activity, budgetItem, place, transportLeg, tripRequest } from "./fixtures";

function validInput(overrides: Partial<FeasibilityInput> = {}) {
  return {
    request: tripRequest({
      budget: {
        amount: "1000",
        currency: "INR",
        basis: "whole_group",
        status: "user_provided",
      },
    }),
    places: [
      place({ id: "place-a", providerId: "fixture-a" }),
      place({ id: "place-b", providerId: "fixture-b" }),
    ],
    activities: [
      activity({
        id: "activity-a",
        placeId: "place-a",
        startLocal: "09:00",
        endLocal: "10:00",
        sequence: 0,
      }),
      activity({
        id: "activity-b",
        placeId: "place-b",
        startLocal: "10:30",
        endLocal: "11:30",
        sequence: 1,
      }),
    ],
    transportLegs: [transportLeg()],
    budgetItems: [
      budgetItem({ id: "food", category: "food" }),
      budgetItem({ id: "activity", category: "activity" }),
    ],
    maxDailyWorkloadMinutes: 180,
    requiredBudgetCategories: ["food", "activity"] as BudgetCategory[],
    ...overrides,
  };
}

describe("feasibility validation", () => {
  it("returns feasible for valid dates, schedule, route and covered verified costs", () => {
    const input = validInput({
      budgetItems: [
        budgetItem({ id: "food", category: "food" }),
        budgetItem({ id: "activity", category: "activity" }),
      ],
      requiredBudgetCategories: ["food", "activity"],
    });
    const result = validateFeasibility(input);
    expect(result.status).toBe("feasible");
    expect(result.budget?.status).toBe("within_budget");
    expect(result.warnings).toHaveLength(0);
  });

  it("reports missing route transitions as not enough data", () => {
    const result = validateFeasibility(
      validInput({ transportLegs: [] }),
    );
    expect(result.status).toBe("not_enough_data");
    expect(result.warnings.some((item) => item.code === "missing_route_leg")).toBe(true);
  });

  it("rejects a transition that cannot fit before the next activity", () => {
    const result = validateFeasibility(
      validInput({
        transportLegs: [transportLeg({ durationMinutes: 60 })],
      }),
    );
    expect(result.status).toBe("infeasible");
    expect(
      result.warnings.some((item) => item.code === "impossible_transition"),
    ).toBe(true);
  });

  it("reports daily activity and travel workload over the configured limit", () => {
    const result = validateFeasibility(
      validInput({ maxDailyWorkloadMinutes: 120 }),
    );
    expect(result.status).toBe("partially_feasible");
    expect(
      result.warnings.some((item) => item.code === "daily_workload_exceeded"),
    ).toBe(true);
  });

  it("makes known over-budget costs infeasible without counting unknown costs", () => {
    const result = validateFeasibility(
      validInput({
        budgetItems: [
          budgetItem({ id: "expensive", category: "activity", amount: {
            amount: "1200",
            currency: "INR",
            basis: "whole_group",
            status: "verified",
          } }),
          {
            id: "unknown-food",
            category: "food",
            label: "Food cost not supplied",
            amount: null,
            status: "unavailable",
            quantity: null,
            itineraryActivityId: null,
          },
        ],
      }),
    );
    expect(result.status).toBe("infeasible");
    expect(result.budget?.status).toBe("over_budget");
    expect(result.warnings.some((item) => item.code === "budget_over_budget")).toBe(true);
  });

  it("reports invalid coordinates and unavailable provider data", () => {
    const result = validateFeasibility(
      validInput({
        places: [
          { ...place({ id: "place-a", providerId: "a" }), coordinates: { latitude: 91, longitude: 0 } },
          place({ id: "place-b", providerId: "b", coordinates: null }),
        ],
      }),
    );
    expect(result.status).toBe("infeasible");
    expect(result.warnings.some((item) => item.code === "invalid_coordinate")).toBe(true);
    expect(result.warnings.some((item) => item.code === "insufficient_data")).toBe(true);
  });

  it("flags absent required categories as incomplete instead of within budget", () => {
    const result = validateFeasibility(
      validInput({
        budgetItems: [budgetItem({ id: "activity", category: "activity" })],
        requiredBudgetCategories: ["food", "activity"],
      }),
    );
    expect(result.budget?.status).toBe("incomplete");
    expect(result.status).toBe("not_enough_data");
  });

  it("does not claim budget feasibility without explicitly required categories", () => {
    const result = validateFeasibility(
      validInput({ requiredBudgetCategories: [] }),
    );
    expect(result.budget).toBeNull();
    expect(result.status).toBe("not_enough_data");
    expect(result.warnings.some((item) => item.code === "budget_incomplete")).toBe(true);
  });

  it("rejects invalid trip requests and invalid activity durations", () => {
    const result = validateFeasibility(
      validInput({
        request: { mode: "known", durationDays: 0 },
        activities: [{ ...activity(), durationMinutes: 0 }],
      }),
    );
    expect(result.status).toBe("infeasible");
    expect(result.warnings.some((item) => item.code === "invalid_request")).toBe(true);
    expect(result.warnings.some((item) => item.code === "invalid_duration")).toBe(true);
  });

  it("flags route mode mismatch rather than silently accepting another mode", () => {
    const result = validateFeasibility(
      validInput({
        transportLegs: [transportLeg({ mode: "drive" })],
        requiredRouteMode: "walk",
      }),
    );
    expect(
      result.warnings.some((item) => item.code === "unsupported_route_mode"),
    ).toBe(true);
  });
});
