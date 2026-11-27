import { ArrowLeft, CircleAlert } from "lucide-react";
import { DemoNote } from "@/components/shared/demo-note";
import { Button } from "@/components/ui/button";
import { demoDestinations, formatINR } from "@/data/demo";
import type { TripRequestDraft } from "@/features/trip-builder/types";

export function RequestReview({
  draft,
  isSubmitting,
  error,
  liveAIRequested,
  onBack,
  onSubmit,
}: {
  draft: TripRequestDraft;
  isSubmitting: boolean;
  error: string;
  liveAIRequested: boolean;
  onBack: () => void;
  onSubmit: () => void;
}) {
  const destination = demoDestinations.find(
    (place) => place.id === draft.destinationId,
  );
  const budget =
    Number(draft.budget) > 0
      ? new Intl.NumberFormat("en", {
          style: "currency",
          currency: draft.currency,
          maximumFractionDigits: 0,
        }).format(Number(draft.budget))
      : "Not set";

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-balance font-serif text-3xl">A quick look before we begin</h2>
        <p className="mt-2 text-pretty leading-6 text-text-muted">
          Check your details. You can go back and change anything.
        </p>
      </div>

      <DemoNote>
        {liveAIRequested
          ? "OpenRouter selected · request remains subject to server gates"
          : "Mock AI · no external inference"}
      </DemoNote>

      <dl className="mt-6 grid gap-3 sm:grid-cols-2">
        {[
          {
            label: "Route",
            value: `${draft.origin} → ${destination?.name ?? "Destination discovery"}`,
          },
          {
            label: "Dates or duration",
            value:
              draft.dateMode === "dates"
                ? `${draft.startDate} – ${draft.endDate}`
                : `${draft.days} days · flexible dates`,
          },
          { label: "Travellers", value: `${draft.travellers} people` },
          {
            label: "Budget",
            value: `${budget} · ${
              draft.budgetScope === "per_person" ? "per person" : "total"
            }`,
          },
          {
            label: "Travel from origin",
            value: draft.includeOriginTransport ? "Include in budget scope" : "Exclude",
          },
          {
            label: "Pace & stay",
            value: `${draft.pace} · ${draft.accommodation.toLowerCase()} preference`,
          },
          { label: "Transport preference", value: draft.transport },
          {
            label: "Interests",
            value: [...draft.interests, draft.customInterests.trim()]
              .filter(Boolean)
              .join(", ") || "Open to ideas",
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-xs font-medium text-text-muted">{item.label}</dt>
            <dd className="mt-1 text-sm font-semibold">{item.value}</dd>
          </div>
        ))}
      </dl>

      {draft.notes || draft.accessibility || draft.dietary || draft.mustSee || draft.avoid ? (
        <details className="mt-4 rounded-xl border border-border bg-surface p-4">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            Optional notes and constraints
          </summary>
          <dl className="mt-3 space-y-3">
            {[
              ["Accessibility", draft.accessibility],
              ["Dietary", draft.dietary],
              ["Must-see", draft.mustSee],
              ["Avoid", draft.avoid],
              ["Notes", draft.notes],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-text-muted">{label}</dt>
                  <dd className="mt-1 text-sm leading-6">{value}</dd>
                </div>
              ))}
          </dl>
        </details>
      ) : null}

      <div className="mt-6 rounded-xl border border-warning/30 bg-warning/5 p-4">
        <p className="flex items-start gap-2 text-sm font-semibold text-foreground">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          A few things to know
        </p>
        <ul className="mt-2 space-y-1 pl-6 text-sm leading-6 text-text-muted">
          <li>Prices are illustrative mock estimates, not quotes or a budget guarantee.</li>
          <li>Opening hours, route times, weather and availability are not connected.</li>
          <li>
            The destination catalog uses example budget envelopes such as{" "}
            {destination ? formatINR(destination.exampleBudget) : "unpriced examples"}.
          </li>
        </ul>
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="mt-7 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" onClick={onBack}>
          <ArrowLeft aria-hidden="true" className="size-4" />
          Edit details
        </Button>
        <Button type="button" disabled={isSubmitting} onClick={onSubmit}>
          {isSubmitting
            ? "Preparing your itinerary…"
            : draft.mode === "discover"
              ? "Explore places"
              : liveAIRequested
                ? "Request OpenRouter itinerary"
                : "Build mock AI itinerary"}
        </Button>
      </div>
    </div>
  );
}
