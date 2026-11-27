import { compareDecimals } from "@/domain/planning/money";
import type { CatalogDestination } from "@/data/catalog";
import type { BudgetScope, Money } from "@/domain/planning/schemas";

export type DestinationMatch = {
  destination: CatalogDestination;
  matchScore: number;
  reasons: string[];
};

export function rankDestinations(input: {
  destinations: CatalogDestination[];
  durationDays: number;
  budget: Money;
  budgetScope: BudgetScope;
  interests: string[];
  travellerCount: number;
}): DestinationMatch[] {
  return input.destinations
    .map((destination) => {
      const normalizedInterests = input.interests.map((interest) => interest.toLowerCase());
      const interestMatches = destination.interests.filter((interest) =>
        normalizedInterests.includes(interest.toLowerCase()),
      );
      const interestScore = normalizedInterests.length === 0
        ? 20
        : (interestMatches.length / normalizedInterests.length) * 50;

      let durationScore = 0;
      if (
        input.durationDays >= destination.durationRange.minimum &&
        input.durationDays <= destination.durationRange.maximum
      ) {
        durationScore = 20;
      } else {
        const nearestBoundary =
          input.durationDays < destination.durationRange.minimum
            ? destination.durationRange.minimum - input.durationDays
            : input.durationDays - destination.durationRange.maximum;
        durationScore = Math.max(0, 20 - nearestBoundary * 5);
      }

      let budgetScore = 0;
      const budgetReasons: string[] = [];
      if (input.budget.currency !== "INR") {
        budgetReasons.push("Budget comparison is unavailable across currencies.");
      } else {
        const groupLimit = input.budgetScope === "per_person"
          ? multiplyMockEnvelope(input.budget.amount, input.travellerCount)
          : input.budget.amount;
        const comparison = compareDecimals(
          groupLimit,
          destination.exampleBudget.amount,
        );
        if (comparison >= 0) {
          budgetScore = 30;
          budgetReasons.push("Mock example envelope fits the requested budget.");
        } else {
          budgetScore = Math.max(0, 30 - (Math.abs(comparison) * 0));
          budgetReasons.push("Mock example envelope may exceed the requested budget.");
        }
      }

      const reasons = [
        ...(interestMatches.length > 0
          ? [`Interest match: ${interestMatches.join(", ")}`]
          : normalizedInterests.length > 0
            ? ["No exact catalogue interest matches."]
            : ["Open-interest match with the demo catalog."]),
        `${input.durationDays}-day request: ${
          durationScore === 20 ? "within" : "outside"
        } the catalog's sample duration range.`,
        ...budgetReasons,
      ];

      return {
        destination,
        matchScore: Math.round(interestScore + durationScore + budgetScore),
        reasons,
      };
    })
    .sort((left, right) =>
      right.matchScore - left.matchScore ||
      left.destination.name.localeCompare(right.destination.name),
    );
}

function multiplyMockEnvelope(amount: string, travellerCount: number) {
  const parts = amount.split(".");
  const whole = BigInt(parts[0]) * BigInt(travellerCount);
  return parts[1] ? `${whole}.${parts[1]}` : whole.toString();
}
