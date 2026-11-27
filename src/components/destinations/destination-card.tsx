"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Bookmark, Clock3, MapPin } from "lucide-react";
import { useState } from "react";
import type { Destination } from "@/data/demo";
import { formatINR } from "@/data/demo";
import { Badge } from "@/components/ui/badge";

export function DestinationCard({
  destination,
  saved = false,
  onToggleSaved,
  matchScore,
  matchReasons,
}: {
  destination: Destination;
  saved?: boolean;
  onToggleSaved?: (id: string) => void;
  matchScore?: number;
  matchReasons?: string[];
}) {
  const [ideaOpen, setIdeaOpen] = useState(false);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted">
        <Image
          src={destination.image}
          alt={destination.imageAlt}
          fill
          sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
          className="object-cover"
        />
        <Badge className="absolute left-4 top-4 bg-white/95 text-foreground">
          Demo destination
        </Badge>
        {onToggleSaved ? (
          <button
            type="button"
            aria-label={saved ? `Remove ${destination.name} from saved places` : `Save ${destination.name}`}
            aria-pressed={saved}
            className="absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-white text-foreground shadow-sm hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            onClick={() => onToggleSaved(destination.id)}
          >
            <Bookmark aria-hidden="true" className="size-4" fill={saved ? "currentColor" : "none"} />
          </button>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs text-text-muted">
              <MapPin aria-hidden="true" className="size-3.5" />
              {destination.region}
            </p>
            <h3 className="mt-2 font-serif text-2xl leading-tight text-foreground">
              {destination.name}
            </h3>
          </div>
          <p className="shrink-0 rounded-full bg-surface-muted px-3 py-1.5 text-xs font-medium tabular-nums text-foreground">
            {destination.duration} days
          </p>
        </div>

        <p className="mt-3 flex-1 text-sm leading-6 text-text-muted">
          {destination.description}
        </p>

        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Trip highlights">
          {destination.bestFor.slice(0, 3).map((tag) => (
            <li key={tag}>
              <Badge>{tag}</Badge>
            </li>
          ))}
        </ul>
        {matchReasons && matchReasons.length > 0 ? (
          <div className="mt-4 rounded-xl bg-primary/5 p-3">
            <p className="text-xs font-semibold text-primary">
              Match score {matchScore ?? 0} · why it fits
            </p>
            <ul className="mt-2 space-y-1 text-xs leading-5 text-text-muted">
              {matchReasons.slice(0, 3).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-5 border-t border-border pt-4">
          <p className="text-xs text-text-muted">Illustrative planning budget</p>
          <p className="mt-1 text-sm font-semibold tabular-nums">
            {formatINR(destination.exampleBudget)}
            <span className="ml-1 font-normal text-text-muted">· mock estimate</span>
          </p>
          <p className="mt-1 text-xs leading-5 text-text-muted">
            Does not confirm transport, stay, or current prices.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Link
            href={`/plan/new?destination=${destination.id}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Plan this place
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:border-primary hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            aria-expanded={ideaOpen}
            aria-controls={`idea-${destination.id}`}
            onClick={() => setIdeaOpen((open) => !open)}
            aria-label={`View idea for ${destination.name}`}
          >
            <Clock3 aria-hidden="true" className="size-4" />
            {ideaOpen ? "Close idea" : "Trip idea"}
          </button>
        </div>
        {ideaOpen ? (
          <div
            id={`idea-${destination.id}`}
            className="mt-4 rounded-xl bg-surface-muted p-4"
          >
            <p className="text-sm font-semibold">A {destination.duration}-day starting point</p>
            <p className="mt-1 text-sm leading-6 text-text-muted">
              {destination.editorialNote}
            </p>
            <Link
              href={`/plan/new?destination=${destination.id}`}
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:text-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Shape your own plan
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        ) : null}
      </div>
    </article>
  );
}
