import { CircleHelp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DemoNote } from "@/components/shared/demo-note";
import {
  demoBudgetItems,
  formatCurrency,
  formatINR,
} from "@/data/demo";
import type { StructuredTripDraft } from "@/services/planning-service";

export function BudgetPanel({
  budget,
  currency,
  budgetScope,
  exampleBudget,
  structured,
  currencyMessage,
}: {
  budget: number;
  currency: string;
  budgetScope: "whole_trip" | "per_person";
  exampleBudget: number | undefined;
  structured?: StructuredTripDraft | null;
  currencyMessage?: string;
}) {
  const baseTotal = demoBudgetItems.reduce((sum, item) => sum + item.amount, 0);
  const targetTotal = exampleBudget ?? baseTotal;
  const scaledAmounts = demoBudgetItems.map((item) =>
    Math.round((item.amount / baseTotal) * targetTotal),
  );
  const scaledTotal = scaledAmounts.reduce((sum, amount) => sum + amount, 0);
  const budgetItems = demoBudgetItems.map((item, index) => ({
    ...item,
    amount:
      index === demoBudgetItems.length - 1
        ? targetTotal - scaledTotal + scaledAmounts[index]
        : scaledAmounts[index],
  }));
  const planned = structured?.budget
    ? Number(structured.budget.knownSubtotal.amount)
    : budgetItems.reduce((sum, item) => sum + item.amount, 0);
  const comparable = currency === "INR" && budgetScope === "whole_trip";
  const remaining = comparable ? budget - planned : null;
  const denominator = Math.max(planned, 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-primary">Budget, with the unknowns in view</p>
          <h2 className="mt-2 font-serif text-3xl">The shape of your spend</h2>
          <p className="mt-2 text-sm text-text-muted">
            Every line below is an illustrative, seeded INR amount.
          </p>
        </div>
        <DemoNote>Mock budget</DemoNote>
      </div>

      {structured ? (
        <p role="status" className="rounded-xl border border-border bg-surface p-4 text-sm text-text-muted">
          Deterministic budget status:{" "}
          <span className="font-semibold text-foreground">
            {structured.budget?.status.replaceAll("_", " ") ?? "incomplete"}
          </span>
          . No missing amount is treated as zero.
        </p>
      ) : null}
      {currencyMessage ? (
        <p role="status" className="rounded-xl bg-surface-muted p-3 text-xs text-text-muted">
          {currencyMessage}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: budgetScope === "per_person" ? "Limit per person" : "Your limit",
            value: formatCurrency(budget, currency),
          },
          { label: "Example categories", value: formatINR(planned) },
          {
            label:
              remaining === null
                ? "Separate totals"
                : remaining >= 0
                  ? "Unallocated"
                  : "Over limit",
            value:
              remaining === null
                ? "Not compared"
                : `${remaining < 0 ? "−" : ""}${formatINR(Math.abs(remaining))}`,
          },
        ].map((item) => (
          <article key={item.label} className="rounded-2xl border border-border bg-surface p-5">
            <p className="text-sm text-text-muted">{item.label}</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <div className="flex items-center gap-2">
          <Wallet aria-hidden="true" className="size-4 text-primary" />
          <h3 className="font-semibold">Example breakdown</h3>
        </div>
        <div className="mt-5 space-y-5">
          {budgetItems.map((item) => {
            const percentage = Math.min((item.amount / denominator) * 100, 100);

            return (
              <div key={item.label} className="grid gap-2 sm:grid-cols-[140px_1fr_auto] sm:items-center">
                <div>
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-0.5 text-xs text-text-muted">Mock · INR</p>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-surface-muted"
                  role="img"
                  aria-label={`${item.label}: ${percentage.toFixed(0)} percent of example category total`}
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <p className="text-sm font-semibold tabular-nums sm:text-right">
                  {formatINR(item.amount)}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <div className="flex items-start gap-2">
            <CircleHelp aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="text-sm leading-6 text-text-muted">
              <p className="font-semibold text-foreground">
                Important costs remain unknown.
              </p>
              <p className="mt-1">
                Transport from your stated origin,
                accommodation quotes, current meal prices, tickets and exchange
                rates are not connected. Do not treat this sample as a cost
                forecast or affordability guarantee.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Badge tone="warning">Not estimated: intercity travel</Badge>
            <Badge tone="warning">Not estimated: current stay prices</Badge>
            <Badge tone="neutral">
              Example categories in INR · budget in {currency}
            </Badge>
          </div>
        </div>
      </section>
    </div>
  );
}
