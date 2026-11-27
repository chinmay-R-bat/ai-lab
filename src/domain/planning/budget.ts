import {
  BudgetCategorySchema,
  BudgetItemSchema,
  BudgetScopeSchema,
  MoneySchema,
  DecimalStringSchema,
  type BudgetCategory,
  type BudgetItem,
  type BudgetScope,
  type DataStatus,
  type Money,
} from "@/domain/planning/schemas";
import {
  addMoney,
  compareDecimals,
  compareMoney,
  addDecimals,
  multiplyDecimals,
  normalizeMoneyToGroup,
} from "@/domain/planning/money";

export type BudgetStatus =
  | "within_budget"
  | "at_risk"
  | "over_budget"
  | "incomplete";

export type BudgetBreakdownItem = {
  id: string;
  category: BudgetCategory;
  label: string;
  amount: Money | null;
  status: DataStatus;
  notes?: string;
};

export type BudgetAssessment = {
  currency: string;
  budgetScope: BudgetScope;
  budgetGroupLimit: Money;
  knownSubtotal: Money;
  remainingKnownBudget: Money;
  items: BudgetBreakdownItem[];
  missingRequiredCategories: BudgetCategory[];
  status: BudgetStatus;
};

export type BudgetAssessmentOptions = {
  travellerCount: number;
  durationDays: number;
  requiredCategories?: BudgetCategory[];
  atRiskThreshold?: string;
};

export function assessBudget(
  budget: Money,
  items: BudgetItem[],
  options: BudgetAssessmentOptions,
): BudgetAssessment {
  const parsedBudget = MoneySchema.parse(budget);
  const parsedItems = items.map((item) => BudgetItemSchema.parse(item));
  const travellerCount = requirePositiveCount(options.travellerCount, "travellerCount");
  const durationDays = requirePositiveCount(options.durationDays, "durationDays");
  const requiredCategories = (
    options.requiredCategories ?? []
  ).map((category) => BudgetCategorySchema.parse(category));
  const threshold = options.atRiskThreshold ?? "0.9";
  const parsedThreshold = DecimalStringSchema.safeParse(threshold);
  if (
    !parsedThreshold.success ||
    compareDecimals(threshold, "0") <= 0 ||
    compareDecimals(threshold, "1") > 0
  ) {
    throw new Error("atRiskThreshold must be greater than zero and at most one.");
  }
  if (!["whole_group", "per_person"].includes(parsedBudget.basis)) {
    throw new Error("Budget limit must be whole-group or per-person.");
  }
  const budgetScope = BudgetScopeSchema.parse(parsedBudget.basis);

  const budgetGroupLimit = normalizeMoneyToGroup(parsedBudget, {
    travellerCount,
    durationDays,
  });
  let knownSubtotal: Money = MoneySchema.parse({
    amount: "0",
    currency: parsedBudget.currency,
    basis: "whole_group",
    status: parsedBudget.status,
    source: "Calculated known subtotal",
  });
  let hasUncertainAmount = ["estimated", "mock", "stale"].includes(
    budgetGroupLimit.status,
  );
  const availableCategories = new Set<BudgetCategory>();
  const missingCategories = new Set<BudgetCategory>();
  const normalizedItems: BudgetBreakdownItem[] = parsedItems.map((item) => {
    availableCategories.add(item.category);
    if (item.amount === null) {
      missingCategories.add(item.category);
      return {
        id: item.id,
        category: item.category,
        label: item.label,
        amount: null,
        status: "unavailable",
        notes: item.notes,
      };
    }

    if (item.amount.currency !== parsedBudget.currency) {
      throw new Error(
        `Budget item "${item.id}" uses ${item.amount.currency}; convert it explicitly to ${parsedBudget.currency} first.`,
      );
    }

    let groupAmount: Money;
    try {
      groupAmount = normalizeMoneyToGroup(item.amount, {
        travellerCount,
        durationDays,
        quantity: item.quantity,
      });
    } catch (error) {
      missingCategories.add(item.category);
      return {
        id: item.id,
        category: item.category,
        label: item.label,
        amount: null,
        status: "unavailable",
        notes: `${item.notes ? `${item.notes} ` : ""}${error instanceof Error ? error.message : "The amount could not be normalized."}`,
      };
    }

    knownSubtotal = addMoney(knownSubtotal, groupAmount);
    hasUncertainAmount ||= ["estimated", "mock", "stale"].includes(
      groupAmount.status,
    );
    return {
      id: item.id,
      category: item.category,
      label: item.label,
      amount: groupAmount,
      status: groupAmount.status,
      notes: item.notes,
    };
  });

  for (const category of requiredCategories) {
    if (!availableCategories.has(category) || missingCategories.has(category)) {
      missingCategories.add(category);
    }
  }

  const remainingKnownBudget: Money = MoneySchema.parse({
    ...budgetGroupLimit,
    amount: addDecimals(budgetGroupLimit.amount, `-${knownSubtotal.amount}`),
    basis: "whole_group",
    source: "Calculated remaining known budget",
  });
  const status = determineBudgetStatus({
    knownSubtotal,
    budgetGroupLimit,
    missingRequiredCategories: [...missingCategories],
    hasUncertainAmount,
    atRiskThreshold: threshold,
  });

  return {
    currency: parsedBudget.currency,
    budgetScope,
    budgetGroupLimit,
    knownSubtotal,
    remainingKnownBudget,
    items: normalizedItems,
    missingRequiredCategories: [...missingCategories],
    status,
  };
}

function determineBudgetStatus(input: {
  knownSubtotal: Money;
  budgetGroupLimit: Money;
  missingRequiredCategories: BudgetCategory[];
  hasUncertainAmount: boolean;
  atRiskThreshold: string;
}): BudgetStatus {
  if (compareMoney(input.knownSubtotal, input.budgetGroupLimit) > 0) {
    return "over_budget";
  }
  if (input.missingRequiredCategories.length > 0) return "incomplete";

  const nearLimit = compareMoney(
    input.knownSubtotal,
    MoneySchema.parse({
      ...input.budgetGroupLimit,
      amount: multiplyDecimals(
        input.budgetGroupLimit.amount,
        input.atRiskThreshold,
      ),
    }),
  ) >= 0;
  if (input.hasUncertainAmount || nearLimit) return "at_risk";
  return "within_budget";
}

function requirePositiveCount(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive safe integer.`);
  }
  return value;
}
