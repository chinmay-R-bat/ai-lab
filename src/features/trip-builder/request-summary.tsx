import { CalendarDays, Compass, MapPin, Users, Wallet } from "lucide-react";
import { demoDestinations, formatINR } from "@/data/demo";
import type { TripRequestDraft } from "@/features/trip-builder/types";

function formatBudget(value: string, currency: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return "Add a budget";

  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function RequestSummary({
  draft,
}: {
  draft: TripRequestDraft;
}) {
  const destination = demoDestinations.find(
    (place) => place.id === draft.destinationId,
  );
  const dateLabel =
    draft.dateMode === "dates" && draft.startDate && draft.endDate
      ? `${draft.startDate} – ${draft.endDate}`
      : draft.days
        ? `${draft.days} days · flexible dates`
        : "Add your timing";

  return (
    <aside className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-xl">Your trip, so far</h2>
        <Compass aria-hidden="true" className="size-5 text-primary" />
      </div>
      <p className="mt-1 text-sm text-text-muted">
        {draft.mode === "discover" ? "Destination discovery" : "Trip details"}
      </p>

      <dl className="mt-5 space-y-4">
        <div className="flex gap-3">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <dt className="text-xs text-text-muted">From · to</dt>
            <dd className="mt-0.5 text-sm font-medium">
              {draft.origin || "Starting point"}{" "}
              <span className="text-text-muted">→</span>{" "}
              {draft.mode === "discover"
                ? "Somewhere new"
                : destination?.name || "Your destination"}
            </dd>
          </div>
        </div>
        <div className="flex gap-3">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <dt className="text-xs text-text-muted">When</dt>
            <dd className="mt-0.5 text-sm font-medium tabular-nums">{dateLabel}</dd>
          </div>
        </div>
        <div className="flex gap-3">
          <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <dt className="text-xs text-text-muted">Travellers</dt>
            <dd className="mt-0.5 text-sm font-medium">
              {draft.travellers || "—"} people
            </dd>
          </div>
        </div>
        <div className="flex gap-3">
          <Wallet aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <dt className="text-xs text-text-muted">Budget</dt>
            <dd className="mt-0.5 text-sm font-medium tabular-nums">
              {formatBudget(draft.budget, draft.currency)}
              <span className="ml-1 text-xs font-normal text-text-muted">
                {draft.budgetScope === "per_person" ? "per person" : "total"}
              </span>
            </dd>
          </div>
        </div>
      </dl>

      <div className="mt-5 border-t border-border pt-4">
        <p className="text-xs leading-5 text-text-muted">
          Example destination budget:{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {destination ? formatINR(destination.exampleBudget) : "not selected"}
          </span>
          . Mock data only.
        </p>
        <p className="mt-2 text-xs leading-5 text-text-muted">
          Your starting-point travel is{" "}
          {draft.includeOriginTransport ? "included in the budget scope" : "not included"}.
        </p>
      </div>
    </aside>
  );
}
