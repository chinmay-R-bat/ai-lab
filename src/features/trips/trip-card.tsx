import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Copy, Users } from "lucide-react";
import type { DemoTrip } from "@/data/demo";
import { formatCurrency } from "@/data/demo";
import { Badge } from "@/components/ui/badge";

export function TripCard({
  trip,
  isCloud = false,
  onDuplicate,
  onDelete,
}: {
  trip: DemoTrip;
  isCloud?: boolean;
  onDuplicate: (trip: DemoTrip) => void;
  onDelete: (trip: DemoTrip) => void;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-surface">
      <Link
        href={`/trips/${trip.id}`}
        className="group relative block aspect-[16/8] overflow-hidden bg-surface-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        aria-label={`Open ${trip.title}`}
      >
        <Image
          src={trip.image}
          alt={trip.imageAlt}
          fill
          sizes="(max-width: 700px) 100vw, 50vw"
          className="object-cover"
        />
        <span className="absolute left-4 top-4">
          <Badge className="bg-white/95 text-foreground">
            {trip.status === "Draft" ? "Draft" : isCloud ? "Account trip" : "Demo trip"}
          </Badge>
        </span>
      </Link>

      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-muted">{trip.updatedLabel}</p>
            <h2 className="mt-1 font-serif text-2xl">
              <Link
                href={`/trips/${trip.id}`}
                className="rounded-sm hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                {trip.title}
              </Link>
            </h2>
          </div>
          <p className="text-right text-sm font-semibold tabular-nums">
            {formatCurrency(trip.budget, trip.currency)}
            <span className="mt-1 block text-xs font-normal text-text-muted">
              mock planning envelope
            </span>
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-muted">
          <span className="inline-flex items-center gap-2">
            <CalendarDays aria-hidden="true" className="size-4" />
            {trip.dateLabel}
          </span>
          <span className="inline-flex items-center gap-2">
            <Users aria-hidden="true" className="size-4" />
            {trip.travellers} travellers
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Link
            href={`/trips/${trip.id}`}
            className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Open trip
          </Link>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onDuplicate(trip)}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-text-muted hover:bg-surface-muted hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Copy aria-hidden="true" className="size-4" />
              Duplicate
            </button>
            <button
              type="button"
              onClick={() => onDelete(trip)}
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-danger hover:bg-danger/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-danger"
            >
              Delete
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
