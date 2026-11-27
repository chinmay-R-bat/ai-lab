import { describe, expect, it } from "vitest";
import { assessBudget } from "@/domain/planning/budget";
import { BudgetItemSchema } from "@/domain/planning/schemas";
import { budgetItem, money } from "./fixtures";

describe("budget assessment", () => {
  const context = {
    travellerCount: 2,
    durationDays: 3,
  };

  it("sums group and per-person items into the group budget basis", () => {
    const result = assessBudget(
      money("1000", { basis: "per_person", status: "user_provided" }),
      [
        budgetItem({ amount: money("0.1") }),
        budgetItem({
          id: "per-person",
          amount: money("0.2", { basis: "per_person" }),
          status: "verified",
        }),
      ],
      context,
    );
    expect(result.budgetGroupLimit.amount).toBe("2000");
    expect(result.knownSubtotal.amount).toBe("0.5");
    expect(result.status).toBe("within_budget");
  });

  it("returns at_risk near the configured threshold", () => {
    const result = assessBudget(money("100"), [budgetItem({
      amount: money("90", { status: "verified" }),
    })], {
      travellerCount: 1,
      durationDays: 1,
      atRiskThreshold: "0.9",
    });
    expect(result.status).toBe("at_risk");
  });

  it("marks mock costs at risk even when far below the limit", () => {
    const result = assessBudget(
      money("1000"),
      [budgetItem({ amount: money("100", { status: "mock" }), status: "mock" })],
      { travellerCount: 1, durationDays: 1 },
    );
    expect(result.status).toBe("at_risk");
  });

  it("marks unknown cost amounts incomplete and keeps a known subtotal", () => {
    const unknown = BudgetItemSchema.parse({
      id: "unknown-food",
      category: "food",
      label: "Food costs not supplied",
      amount: null,
      status: "unavailable",
      quantity: null,
      itineraryActivityId: null,
    });
    const result = assessBudget(
      money("1000"),
      [budgetItem({ amount: money("100") }), unknown],
      { travellerCount: 2, durationDays: 3, requiredCategories: ["food"] },
    );
    expect(result.status).toBe("incomplete");
    expect(result.knownSubtotal.amount).toBe("100");
    expect(result.missingRequiredCategories).toContain("food");
  });

  it("keeps over_budget precedence when remaining categories are unknown", () => {
    const unknown = BudgetItemSchema.parse({
      id: "unknown-food",
      category: "food",
      label: "Food costs not supplied",
      amount: null,
      status: "unavailable",
      quantity: null,
      itineraryActivityId: null,
    });
    const result = assessBudget(
      money("100"),
      [budgetItem({ amount: money("101") }), unknown],
      { travellerCount: 1, durationDays: 1 },
    );
    expect(result.status).toBe("over_budget");
  });

  it("marks required but omitted categories incomplete", () => {
    const result = assessBudget(
      money("1000"),
      [budgetItem()],
      { travellerCount: 1, durationDays: 1, requiredCategories: ["food"] },
    );
    expect(result.status).toBe("incomplete");
    expect(result.missingRequiredCategories).toEqual(["food"]);
  });

  it("rejects mixed currencies and missing per-item quantities", () => {
    expect(() =>
      assessBudget(
        money("1000"),
        [budgetItem({ amount: money("10", { currency: "USD" }) })],
        { travellerCount: 1, durationDays: 1 },
      ),
    ).toThrow(/convert it explicitly/);

    const perItem = budgetItem({
      amount: money("10", { basis: "per_item" }),
    });
    expect(
      assessBudget(money("1000"), [perItem], {
        travellerCount: 1,
        durationDays: 1,
      }).status,
    ).toBe("incomplete");
  });

  it("does not multiply whole-group expenses by traveller count", () => {
    const result = assessBudget(
      money("1000"),
      [budgetItem({ amount: money("100") })],
      { travellerCount: 8, durationDays: 1 },
    );
    expect(result.knownSubtotal.amount).toBe("100");
  });
});
