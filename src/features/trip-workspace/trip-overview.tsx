import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleAlert, MapPin, Sparkles } from "lucide-react";
import type { Activity, DemoTrip } from "@/data/demo";
import { formatCurrency, formatINR, getDestination } from "@/data/demo";
import { DemoNote } from "@/components/shared/demo-note";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import type { StructuredTripDraft } from "@/services/planning-service";

export function TripOverview({
  trip,
  activities,
  budget,
  currency,
  budgetScope,
  travellers,
  structured,
  weatherMessage,
  currencyMessage,
}: {
  trip: DemoTrip;
  activities: Activity[];
  budget: number;
  currency: string;
  budgetScope: "whole_trip" | "per_person";
  travellers: number;
  structured?: StructuredTripDraft | null;
  weatherMessage?: string;
  currencyMessage?: string;
}) {
  const routeMinutes = structured?.transportLegs.reduce(
    (total, leg) => total + (leg.durationMinutes ?? 0),
    0,
  );
  const totalKnown = structured?.budget?.knownSubtotal.amount;
  const feasibilityStatus = structured?.feasibility.status;
  const destination = getDestination(trip.destinationId);
  const totalExample = destination?.exampleBudget ?? null;
  const comparable =
    totalExample !== null &&
    currency === "INR" &&
    budgetScope === "whole_trip";
  const budgetLeft =
    comparable && totalExample !== null ? budget - totalExample : null;

  return (
    <div className="space-y-7">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Days", value: String(trip.duration), note: "sample duration" },
          { label: "Travellers", value: String(travellers), note: "your request" },
          {
            label: "Illustrative budget",
            value: formatCurrency(budget, currency),
            note: budgetScope === "per_person" ? "per person · your limit" : "your group limit",
          },
          {
            label: "Travel time",
            value: routeMinutes === undefined
              ? "Not available"
              : routeMinutes === 0
                ? "No mock legs"
                : `${routeMinutes} min`,
            note: routeMinutes === undefined
              ? "no routing provider"
              : "synthetic route estimate",
          },
        ].map((item) => (
          <article key={item.label} className="rounded-2xl border border-border bg-surface p-4">
            <p className="text-xs font-medium text-text-muted">{item.label}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-text-muted">{item.note}</p>
          </article>
        ))}
      </div>

      <div className="rounded-2xl border border-warning/30 bg-warning/5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
          <div>
            <h2 className="font-semibold">This is a planning sketch, not a confirmed itinerary.</h2>
            <p className="mt-1 text-sm leading-6 text-text-muted">
              {structured
                ? `Deterministic feasibility: ${feasibilityStatus?.replaceAll("_", " ")}. `
                : ""}
              {totalKnown !== undefined
                ? `Known mock subtotal: ${formatCurrency(Number(totalKnown), currency)}. `
                : ""}
              {weatherMessage ? `${weatherMessage} ` : ""}
              {currencyMessage ? `${currencyMessage} ` : ""}
              {totalExample === null
                ? "No destination-specific example budget is available in this local catalog. "
                : `The ${formatINR(totalExample)} destination example is local mock data. `}{" "}
              {budgetLeft === null
                ? totalExample === null
                  ? "There is no destination example to compare with your budget."
                  : "It is not compared to your budget because the currency or budget scope differs."
                : budgetLeft >= 0
                  ? `${formatINR(budgetLeft)} remains against your group limit before unknown costs.`
                  : `${formatINR(Math.abs(budgetLeft))} over your group limit before unknown costs.`}{" "}
              Flights, stays, transfers and live activity prices are not verified.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="relative aspect-[16/8] bg-surface-muted">
            <Image
              src={trip.image}
              alt={trip.imageAlt}
              fill
              sizes="(max-width: 1000px) 100vw, 55vw"
              className="object-cover"
            />
            <Badge className="absolute left-4 top-4 bg-white/95 text-foreground">
              Local demo image
            </Badge>
          </div>
          <div className="p-5 sm:p-6">
            <h2 className="font-serif text-2xl">A place to come back to</h2>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              A locally seeded {trip.duration}-day example in {destination?.name ?? "your chosen destination"}.
              Dates and sample activities can be edited in this browser session.
            </p>
            <Link
              href={`/trips/${trip.id}?view=itinerary`}
              className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Make it your own
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-primary">First day</p>
                <h2 className="mt-2 font-serif text-2xl">A gentle beginning</h2>
              </div>
              <MapPin aria-hidden="true" className="size-5 text-primary" />
            </div>
            {activities.length > 0 ? (
              <ol className="mt-5 space-y-4">
                {activities.slice(0, 3).map((activity, index) => (
                  <li key={activity.id} className="flex gap-3">
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{activity.title}</p>
                      <p className="mt-1 text-xs text-text-muted">
                        {activity.time} · {activity.place}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-4 text-sm text-text-muted">
                No activities yet. Add a few ideas when you open the itinerary.
              </p>
            )}
            <ButtonLink
              href={`/trips/${trip.id}?view=itinerary`}
              variant="outline"
              className="mt-5 w-full"
            >
              Open the day plan
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Sparkles aria-hidden="true" className="size-4 text-primary" />
              <h2 className="font-semibold">An idea, not an instruction</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-text-muted">
              Leave a little unscheduled time between neighbourhoods. Local
              transport times and opening hours are not available in this demo.
            </p>
            <DemoNote>Sample suggestion</DemoNote>
          </section>
        </div>
      </div>
    </div>
  );
}
